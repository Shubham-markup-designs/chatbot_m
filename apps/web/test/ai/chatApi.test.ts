import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import {
  getCleanPrompt,
  ChatRequestError,
  sendChatMessage,
  toApiChatMessages,
  type ApiChatMessage,
} from '../../src/features/chatbot/ai/chatApi.ts';
import { findFaqAnswer } from '../../src/features/chatbot/faq/faqKnowledge.ts';
import { findSupportAnswer } from '../../src/features/chatbot/support/supportKnowledge.ts';
import {
  AI_GREETING,
  boundApiConversation,
  ChatRequestLifecycle,
  createNewConversationState,
  getAiMessageLengthError,
  MAX_AI_HISTORY_CHARACTERS,
  MAX_AI_MESSAGE_CHARACTERS,
  MAX_AI_HISTORY_MESSAGES,
  prepareApiConversation,
} from '../../src/features/chatbot/ai/conversation.ts';

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
});

test('submits alternating user and assistant turns to POST /api/chat', async () => {
  const conversation = toApiChatMessages([
    { text: 'What time do you open?', sender: 'user' },
    { text: 'We open at 9.', sender: 'bot' },
    { text: 'And on weekends?', sender: 'user' },
  ]);
  let requestedUrl = '';
  let requestedInit: RequestInit | undefined;
  globalThis.fetch = async (input, init) => {
    requestedUrl = String(input);
    requestedInit = init;
    return Response.json({
      success: true,
      message: { role: 'assistant', content: 'We are closed on weekends.' },
      metadata: { provider: 'gemini', model: 'test-model' },
    });
  };

  const reply = await sendChatMessage(conversation, new AbortController().signal);

  assert.equal(reply, 'We are closed on weekends.');
  assert.match(requestedUrl, /\/api\/chat$/);
  assert.equal(requestedInit?.method, 'POST');
  assert.equal(requestedInit?.headers && (requestedInit.headers as Record<string, string>)['Content-Type'], 'application/json');
  assert.deepEqual(JSON.parse(String(requestedInit?.body)), {
    messages: [
      { role: 'user', content: 'What time do you open?' },
      { role: 'assistant', content: 'We open at 9.' },
      { role: 'user', content: 'And on weekends?' },
    ],
  });
});

test('surfaces structured backend validation errors', async () => {
  globalThis.fetch = async () => Response.json({
    error: { code: 'VALIDATION_ERROR', message: 'Request validation failed' },
  }, { status: 400 });

  await assert.rejects(
    sendChatMessage([{ role: 'user', content: 'Hello' }], new AbortController().signal),
    /review your message/,
  );
});

test('maps known API failures to sanitized messages and distinguishes 429 codes', async () => {
  const cases = [
    ['AI_PROVIDER_ERROR', 502, /could not complete/],
    ['AI_PROVIDER_TIMEOUT', 504, /timed out/],
    ['AI_PROVIDER_UNAVAILABLE', 503, /temporarily unavailable/],
    ['AI_RATE_LIMIT_EXCEEDED', 429, /wait 7 seconds/],
    ['AI_CONCURRENCY_LIMIT_EXCEEDED', 429, /busy.*wait 7 seconds/],
    ['INTERNAL_SERVER_ERROR', 500, /server encountered/],
    ['PAYLOAD_TOO_LARGE', 413, /conversation is too large/],
  ] as const;

  for (const [code, status, message] of cases) {
    globalThis.fetch = async () => Response.json({
      error: { code, message: 'synthetic raw server detail and secret' },
    }, { status, headers: { 'Retry-After': '7' } });
    await assert.rejects(
      sendChatMessage([{ role: 'user', content: 'Hello' }], new AbortController().signal),
      (error: unknown) => {
        assert.ok(error instanceof ChatRequestError);
        assert.match(error.message, message);
        assert.equal(error.message.includes('synthetic'), false);
        assert.equal(error.retryAfterSeconds, 7);
        return true;
      },
    );
  }
});

test('network failures use a distinct understandable and retryable error', async () => {
  globalThis.fetch = async () => { throw new TypeError('secret network detail'); };
  await assert.rejects(
    sendChatMessage([{ role: 'user', content: 'Hello' }], new AbortController().signal),
    (error: unknown) => {
      assert.ok(error instanceof ChatRequestError);
      assert.equal(error.code, 'NETWORK_ERROR');
      assert.equal(error.retryable, true);
      assert.match(error.message, /Check your connection/);
      assert.equal(error.message.includes('secret'), false);
      return true;
    },
  );
});

test('reports network failures without retrying automatically', async () => {
  let calls = 0;
  globalThis.fetch = async () => {
    calls += 1;
    throw new TypeError('offline');
  };

  await assert.rejects(
    sendChatMessage([{ role: 'user', content: 'Hello' }], new AbortController().signal),
    /Could not reach the chat server/,
  );
  assert.equal(calls, 1);
});

test('rejects malformed successful responses', async () => {
  globalThis.fetch = async () => Response.json({ success: true, message: { content: '' } });

  await assert.rejects(
    sendChatMessage([{ role: 'user', content: 'Hello' }], new AbortController().signal),
    /invalid response/,
  );
});

test('preserves request cancellation', async () => {
  const controller = new AbortController();
  controller.abort();
  globalThis.fetch = async (_input, init) => {
    assert.equal(init?.signal, controller.signal);
    throw new DOMException('Aborted', 'AbortError');
  };

  await assert.rejects(
    sendChatMessage([{ role: 'user', content: 'Hello' }], controller.signal),
    { name: 'AbortError' },
  );
});

test('maps chat bubbles into backend roles and content', () => {
  const messages: ApiChatMessage[] = toApiChatMessages([
    { text: 'question', sender: 'user' },
    { text: 'answer', sender: 'bot' },
  ]);
  assert.deepEqual(messages, [
    { role: 'user', content: 'question' },
    { role: 'assistant', content: 'answer' },
  ]);
});

test('new conversation state restores the greeting and excludes it from API history', () => {
  const freshState = createNewConversationState();
  const initialMessages = freshState.messages;
  assert.deepEqual(initialMessages, [{ text: AI_GREETING, sender: 'bot' }]);
  assert.equal(freshState.prompt, '');
  assert.equal(freshState.loading, false);
  assert.equal(freshState.errorMessage, null);
  assert.equal(freshState.historyTruncated, false);

  const prepared = prepareApiConversation([
    ...initialMessages,
    { text: 'Hello there', sender: 'user' },
  ]);
  assert.deepEqual(prepared.messages, [{ role: 'user', content: 'Hello there' }]);
  assert.equal(prepared.removedMessageCount, 0);
});

test('reset aborts an active request and prevents its response from committing', async () => {
  const lifecycle = new ChatRequestLifecycle();
  const activeRequest = lifecycle.start();
  assert.ok(activeRequest);

  let resolveOldResponse!: (response: string) => void;
  const oldResponse = new Promise<string>((resolve) => { resolveOldResponse = resolve; });
  const visibleMessages: string[] = [];
  const applyingOldResponse = oldResponse.then((response) => {
    lifecycle.runIfCurrent(activeRequest.id, () => visibleMessages.push(response));
  });

  lifecycle.reset();
  assert.equal(activeRequest.signal.aborted, true);
  assert.equal(lifecycle.isActive, false);
  resolveOldResponse('stale answer');
  await applyingOldResponse;
  assert.deepEqual(visibleMessages, []);

  const nextRequest = lifecycle.start();
  assert.ok(nextRequest);
  assert.notEqual(nextRequest.id, activeRequest.id);
  lifecycle.reset();
});

test('history cap removes oldest complete pairs and preserves the latest user turn', () => {
  const conversation: ApiChatMessage[] = [];
  for (let index = 0; index < 12; index += 1) {
    conversation.push(
      { role: 'user', content: `Question ${index}` },
      { role: 'assistant', content: `Answer ${index}` },
    );
  }
  conversation.push({ role: 'user', content: 'Latest question' });

  const bounded = boundApiConversation(conversation);

  assert.equal(MAX_AI_HISTORY_MESSAGES, 21);
  assert.equal(bounded.messages.length, 21);
  assert.equal(bounded.removedMessageCount, 4);
  assert.deepEqual(bounded.messages.slice(0, 2), [
    { role: 'user', content: 'Question 2' },
    { role: 'assistant', content: 'Answer 2' },
  ]);
  assert.deepEqual(bounded.messages.at(-1), { role: 'user', content: 'Latest question' });
  assert.equal(bounded.messages[0]?.role, 'user');
  assert.equal(bounded.messages.at(-1)?.role, 'user');
  for (let index = 1; index < bounded.messages.length; index += 1) {
    assert.notEqual(bounded.messages[index]?.role, bounded.messages[index - 1]?.role);
  }
});

test('character budget removes oldest complete pairs before truncating latest context', () => {
  const conversation: ApiChatMessage[] = [
    { role: 'user', content: 'old1' },
    { role: 'assistant', content: 'ans1' },
    { role: 'user', content: 'old2' },
    { role: 'assistant', content: 'ans2' },
    { role: 'user', content: 'new' },
  ];
  const bounded = boundApiConversation(conversation, {
    maxMessages: MAX_AI_HISTORY_MESSAGES,
    maxCharacters: 15,
  });

  assert.equal(MAX_AI_HISTORY_CHARACTERS, 24_000);
  assert.equal(bounded.removedMessageCount, 2);
  assert.deepEqual(bounded.messages, conversation.slice(2));
  assert.equal(bounded.exceedsBudget, false);
  assert.equal(bounded.messages.at(-1)?.content, 'new');
  for (let index = 1; index < bounded.messages.length; index += 1) {
    assert.notEqual(bounded.messages[index]?.role, bounded.messages[index - 1]?.role);
  }
});

test('latest user message exceeding the context budget is preserved and flagged', () => {
  const conversation: ApiChatMessage[] = [
    { role: 'user', content: 'old question' },
    { role: 'assistant', content: 'old answer' },
    { role: 'user', content: 'latest question' },
  ];
  const bounded = boundApiConversation(conversation, { maxCharacters: 5 });

  assert.equal(bounded.latestUserExceedsBudget, true);
  assert.equal(bounded.exceedsBudget, true);
  assert.equal(bounded.removedMessageCount, 0);
  assert.deepEqual(bounded.messages, conversation);
});

test('message length validation accepts the maximum and rejects longer drafts', () => {
  assert.equal(getAiMessageLengthError('x'.repeat(MAX_AI_MESSAGE_CHARACTERS)), null);
  assert.match(
    getAiMessageLengthError('x'.repeat(MAX_AI_MESSAGE_CHARACTERS + 1)) ?? '',
    /10,000 characters/,
  );
  assert.equal(getAiMessageLengthError(`  ${'x'.repeat(MAX_AI_MESSAGE_CHARACTERS)}  `), null);
});

test('completed history is trimmed by whole pairs and reports truncation once', () => {
  const conversation: ApiChatMessage[] = [];
  for (let index = 0; index < 12; index += 1) {
    conversation.push(
      { role: 'user', content: `Question ${index}` },
      { role: 'assistant', content: `Answer ${index}` },
    );
  }

  const bounded = boundApiConversation(conversation);

  assert.equal(bounded.messages.length, 20);
  assert.equal(bounded.removedMessageCount, 4);
  assert.equal(bounded.messages.at(-1)?.role, 'assistant');
  assert.deepEqual(bounded.messages.slice(0, 2), [
    { role: 'user', content: 'Question 2' },
    { role: 'assistant', content: 'Answer 2' },
  ]);
  assert.ok(bounded.removedMessageCount > 0);
});

test('rejects blank prompts after trimming whitespace', () => {
  assert.equal(getCleanPrompt('  \n  '), null);
  assert.equal(getCleanPrompt('  hello  '), 'hello');
});

test('allows a user initiated retry with the same conversation after failure', async () => {
  let calls = 0;
  globalThis.fetch = async () => {
    calls += 1;
    return calls === 1
      ? Response.json({ error: { message: 'Temporary failure' } }, { status: 502 })
      : Response.json({
        success: true,
        message: { role: 'assistant', content: 'Recovered.' },
        metadata: { provider: 'gemini', model: 'test-model' },
      });
  };
  const conversation = [{ role: 'user', content: 'Try again' }] as const;

  await assert.rejects(sendChatMessage(conversation, new AbortController().signal));
  assert.equal(await sendChatMessage(conversation, new AbortController().signal), 'Recovered.');
  assert.equal(calls, 2);
});

test('FAQ and support answer helpers remain independent and functional', () => {
  assert.match(findFaqAnswer('Where is my delivery?'), /2–3 working days/);
  assert.match(findSupportAnswer('What are your opening hours?'), /9 AM to 5 PM/);
});

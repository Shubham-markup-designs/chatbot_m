import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import {
  getCleanPrompt,
  sendChatMessage,
  toApiChatMessages,
  type ApiChatMessage,
} from '../../src/features/chatbot/ai/chatApi.ts';
import { findFaqAnswer } from '../../src/features/chatbot/faq/faqKnowledge.ts';
import { findSupportAnswer } from '../../src/features/chatbot/support/supportKnowledge.ts';

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
});

test('submits all previous user and assistant turns to POST /api/chat', async () => {
  const conversation = toApiChatMessages([
    { text: 'Hello!', sender: 'bot' },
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
      { role: 'assistant', content: 'Hello!' },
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
    /Request validation failed/,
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

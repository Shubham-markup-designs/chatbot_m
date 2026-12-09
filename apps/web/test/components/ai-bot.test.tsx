import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { ChatRequestError, type ApiChatMessage } from '../../src/features/chatbot/ai/chatApi';
import { AI_GREETING } from '../../src/features/chatbot/ai/conversation';
import AiBot from '../../src/features/chatbot/ai/AiBot';

const { sendChatMessage } = vi.hoisted(() => ({
  sendChatMessage: vi.fn(),
}));

vi.mock('../../src/features/chatbot/ai/chatApi', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/chatbot/ai/chatApi')>();
  return { ...actual, sendChatMessage };
});

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, resolve, reject };
}

describe('AiBot', () => {
  beforeEach(() => {
    sendChatMessage.mockReset();
  });

  test('renders the greeting and accessible message controls without treating the greeting as history', async () => {
    const user = userEvent.setup();
    const response = deferred<string>();
    sendChatMessage.mockReturnValue(response.promise);
    render(<AiBot />);

    expect(screen.getByText(AI_GREETING)).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Ask the AI assistant' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Send message' })).toBeDisabled();

    await user.type(screen.getByRole('textbox', { name: 'Ask the AI assistant' }), 'Hello there');
    await user.click(screen.getByRole('button', { name: 'Send message' }));

    expect(sendChatMessage).toHaveBeenCalledWith(
      [{ role: 'user', content: 'Hello there' }],
      expect.any(AbortSignal),
    );
    response.resolve('Hi!');
    expect(await screen.findByText('Hi!')).toBeInTheDocument();
  });

  test('submits the user message as conversation history and renders a successful reply', async () => {
    const user = userEvent.setup();
    const response = deferred<string>();
    sendChatMessage.mockReturnValue(response.promise);
    render(<AiBot />);

    await user.type(screen.getByRole('textbox', { name: 'Ask the AI assistant' }), 'What is GlassChat?');
    await user.click(screen.getByRole('button', { name: 'Send message' }));

    expect(sendChatMessage).toHaveBeenCalledTimes(1);
    expect(sendChatMessage).toHaveBeenCalledWith(
      [{ role: 'user', content: 'What is GlassChat?' }] satisfies ApiChatMessage[],
      expect.any(AbortSignal),
    );

    response.resolve('GlassChat is a helpful assistant.');
    expect(await screen.findByText('GlassChat is a helpful assistant.')).toBeInTheDocument();
  });

  test('shows a pending state and prevents submission while the request is loading', async () => {
    const user = userEvent.setup();
    const response = deferred<string>();
    sendChatMessage.mockReturnValue(response.promise);
    render(<AiBot />);

    await user.type(screen.getByRole('textbox', { name: 'Ask the AI assistant' }), 'First message');
    await user.click(screen.getByRole('button', { name: 'Send message' }));

    expect(screen.getByRole('status', { name: 'Gemini is responding' })).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Ask the AI assistant' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Send message' })).toBeDisabled();
    expect(sendChatMessage).toHaveBeenCalledTimes(1);

    response.resolve('First response');
    expect(await screen.findByText('First response')).toBeInTheDocument();
  });

  test('ignores duplicate submissions while the first request is pending', async () => {
    const user = userEvent.setup();
    const firstResponse = deferred<string>();
    sendChatMessage.mockReturnValue(firstResponse.promise);
    render(<AiBot />);

    await user.type(screen.getByRole('textbox', { name: 'Ask the AI assistant' }), 'One request only');
    await user.click(screen.getByRole('button', { name: 'Send message' }));
    expect(screen.getByRole('button', { name: 'Send message' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Send message' }));

    expect(sendChatMessage).toHaveBeenCalledTimes(1);
    firstResponse.resolve('The single response');
    expect(await screen.findByText('The single response')).toBeInTheDocument();
    expect(screen.getByText(AI_GREETING)).toBeInTheDocument();
  });

  test('shows a sanitized API error, restores the draft, and keeps the submitted turn', async () => {
    const user = userEvent.setup();
    const response = deferred<string>();
    sendChatMessage.mockReturnValue(response.promise);
    render(<AiBot />);

    await user.type(screen.getByRole('textbox', { name: 'Ask the AI assistant' }), 'Please explain this error');
    await user.click(screen.getByRole('button', { name: 'Send message' }));
    response.reject(new ChatRequestError(
      'AI_PROVIDER_ERROR',
      'The AI could not complete that request. Please try again.',
      502,
    ));

    expect(await screen.findByRole('alert')).toHaveTextContent('The AI could not complete that request. Please try again.');
    expect(screen.queryByText('raw upstream secret')).not.toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Ask the AI assistant' })).toHaveValue('Please explain this error');
    expect(within(document.querySelector('.message-list')!).getByText('Please explain this error')).toBeInTheDocument();
    expect(screen.getByText(AI_GREETING)).toBeInTheDocument();
  });

  test('offers manual retry for retryable errors and renders the retried response', async () => {
    const user = userEvent.setup();
    const failedResponse = deferred<string>();
    const retriedResponse = deferred<string>();
    sendChatMessage.mockReturnValueOnce(failedResponse.promise).mockReturnValueOnce(retriedResponse.promise);
    render(<AiBot />);

    await user.type(screen.getByRole('textbox', { name: 'Ask the AI assistant' }), 'Retry this question');
    await user.click(screen.getByRole('button', { name: 'Send message' }));
    failedResponse.reject(new ChatRequestError('NETWORK_ERROR', 'Network unavailable'));
    const retryButton = await screen.findByRole('button', { name: 'Retry' });
    await user.click(retryButton);

    expect(sendChatMessage).toHaveBeenCalledTimes(2);
    expect(sendChatMessage).toHaveBeenLastCalledWith(
      [{ role: 'user', content: 'Retry this question' }] satisfies ApiChatMessage[],
      expect.any(AbortSignal),
    );
    retriedResponse.resolve('Retry succeeded');
    expect(await screen.findByText('Retry succeeded')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Retry' })).not.toBeInTheDocument();
  });

  test('does not offer retry for a non-retryable API error', async () => {
    const user = userEvent.setup();
    const response = deferred<string>();
    sendChatMessage.mockReturnValue(response.promise);
    render(<AiBot />);

    await user.type(screen.getByRole('textbox', { name: 'Ask the AI assistant' }), 'Invalid request');
    await user.click(screen.getByRole('button', { name: 'Send message' }));
    response.reject(new ChatRequestError('VALIDATION_ERROR', 'Please review your message.', 400, undefined, false));

    expect(await screen.findByRole('alert')).toHaveTextContent('Please review your message.');
    expect(screen.queryByRole('button', { name: 'Retry' })).not.toBeInTheDocument();
  });

  test('New Chat clears a completed conversation and an unsent draft', async () => {
    const user = userEvent.setup();
    const response = deferred<string>();
    sendChatMessage.mockReturnValue(response.promise);
    render(<AiBot />);

    await user.type(screen.getByRole('textbox', { name: 'Ask the AI assistant' }), 'Old conversation');
    await user.click(screen.getByRole('button', { name: 'Send message' }));
    response.resolve('Old answer');
    expect(await screen.findByText('Old answer')).toBeInTheDocument();
    await user.type(screen.getByRole('textbox', { name: 'Ask the AI assistant' }), 'Unsent draft');
    await user.click(screen.getByRole('button', { name: 'New chat' }));

    expect(screen.getByText(AI_GREETING)).toBeInTheDocument();
    expect(screen.queryByText('Old conversation')).not.toBeInTheDocument();
    expect(screen.queryByText('Old answer')).not.toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Ask the AI assistant' })).toHaveValue('');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Retry' })).not.toBeInTheDocument();
  });

  test('New Chat aborts a pending request and ignores its later response', async () => {
    const user = userEvent.setup();
    const response = deferred<string>();
    sendChatMessage.mockReturnValue(response.promise);
    render(<AiBot />);

    await user.type(screen.getByRole('textbox', { name: 'Ask the AI assistant' }), 'Obsolete question');
    await user.click(screen.getByRole('button', { name: 'Send message' }));
    const signal = sendChatMessage.mock.calls[0]?.[1] as AbortSignal;
    expect(signal).toBeDefined();
    expect(signal.aborted).toBe(false);

    await user.click(screen.getByRole('button', { name: 'New chat' }));
    expect(signal.aborted).toBe(true);
    response.resolve('Stale answer');

    expect(screen.getByText(AI_GREETING)).toBeInTheDocument();
    expect(screen.queryByText('Obsolete question')).not.toBeInTheDocument();
    expect(screen.queryByText('Stale answer')).not.toBeInTheDocument();
    expect(screen.queryByRole('status', { name: 'Gemini is responding' })).not.toBeInTheDocument();
  });

  test('aborts the pending request on unmount and safely ignores its later rejection', async () => {
    const user = userEvent.setup();
    const response = deferred<string>();
    sendChatMessage.mockReturnValue(response.promise);
    const view = render(<AiBot />);

    await user.type(screen.getByRole('textbox', { name: 'Ask the AI assistant' }), 'Unmount during request');
    await user.click(screen.getByRole('button', { name: 'Send message' }));
    const signal = sendChatMessage.mock.calls[0]?.[1] as AbortSignal;
    expect(signal).toBeDefined();
    view.unmount();

    expect(signal.aborted).toBe(true);
    response.reject(new Error('Late transport rejection after abort'));
    await response.promise.catch(() => undefined);
  });
});

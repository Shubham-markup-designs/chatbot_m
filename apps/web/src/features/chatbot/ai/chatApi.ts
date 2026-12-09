import type { ChatSender } from '../../../shared/types/chat';

export type ApiChatMessage = {
  role: 'user' | 'assistant';
  content: string;
};

type ChatApiResponse = {
  success: true;
  message: { role: 'assistant'; content: string };
  metadata: { provider: string; model: string };
};

type ChatApiError = {
  error?: { code?: unknown };
};

export type ChatApiErrorCode =
  | 'AI_PROVIDER_ERROR'
  | 'AI_PROVIDER_TIMEOUT'
  | 'AI_PROVIDER_UNAVAILABLE'
  | 'AI_RATE_LIMIT_EXCEEDED'
  | 'AI_CONCURRENCY_LIMIT_EXCEEDED'
  | 'INTERNAL_SERVER_ERROR'
  | 'NOT_FOUND'
  | 'PAYLOAD_TOO_LARGE'
  | 'REQUEST_ERROR'
  | 'VALIDATION_ERROR'
  | 'NETWORK_ERROR'
  | 'INVALID_RESPONSE';

export class ChatRequestError extends Error {
  constructor(
    public readonly code: ChatApiErrorCode,
    message: string,
    public readonly status?: number,
    public readonly retryAfterSeconds?: number,
    public readonly retryable = true,
  ) {
    super(message);
    this.name = 'ChatRequestError';
  }
}

const DEFAULT_API_BASE_URL = 'http://127.0.0.1:3000';

export function getApiBaseUrl(): string {
  const configuredUrl = import.meta.env?.VITE_API_BASE_URL?.trim();
  return (configuredUrl || DEFAULT_API_BASE_URL).replace(/\/+$/, '');
}

export function toApiChatMessages(
  messages: readonly { text: string; sender: ChatSender }[],
): ApiChatMessage[] {
  return messages.map(({ text, sender }) => ({
    role: sender === 'user' ? 'user' : 'assistant',
    content: text,
  }));
}

export function getCleanPrompt(prompt: string): string | null {
  const cleanPrompt = prompt.trim();
  return cleanPrompt || null;
}

export async function sendChatMessage(
  messages: readonly ApiChatMessage[],
  signal: AbortSignal,
): Promise<string> {
  let response: Response;
  try {
    response = await fetch(`${getApiBaseUrl()}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages }),
      signal,
    });
  } catch (error: unknown) {
    if (signal.aborted) throw error;
    throw new ChatRequestError(
      'NETWORK_ERROR',
      'Could not reach the chat server. Check your connection and try again.',
    );
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new ChatRequestError(
      'INVALID_RESPONSE',
      'The chat server returned an invalid response. Please try again.',
      response.status,
    );
  }

  if (!response.ok) {
    const apiError = payload as ChatApiError;
    const code = isChatApiErrorCode(apiError?.error?.code)
      ? apiError.error.code
      : 'REQUEST_ERROR';
    const retryAfterSeconds = parseRetryAfter(response.headers.get('Retry-After'));
    throw createChatRequestError(
      code,
      response.status,
      retryAfterSeconds,
    );
  }

  if (!isChatApiResponse(payload)) {
    throw new ChatRequestError(
      'INVALID_RESPONSE',
      'The chat server returned an invalid response. Please try again.',
      response.status,
    );
  }

  return payload.message.content.trim();
}

function createChatRequestError(
  code: ChatApiErrorCode,
  status: number,
  retryAfterSeconds?: number,
): ChatRequestError {
  const retryDelayMessage = retryAfterSeconds !== undefined
    ? `You've sent several chat requests. Please wait ${retryAfterSeconds} second${retryAfterSeconds === 1 ? '' : 's'} before trying again.`
    : 'Please wait a moment before trying again.';
  const rateLimitMessage = retryAfterSeconds === undefined
    ? 'You have reached the chat request limit. Please wait before trying again.'
    : retryDelayMessage;
  const messages: Record<ChatApiErrorCode, string> = {
    AI_PROVIDER_ERROR: 'The AI could not complete that request. Please try again.',
    AI_PROVIDER_TIMEOUT: 'The AI request timed out. You can try again.',
    AI_PROVIDER_UNAVAILABLE: 'The AI service is temporarily unavailable. Please try again later.',
    AI_RATE_LIMIT_EXCEEDED: rateLimitMessage,
    AI_CONCURRENCY_LIMIT_EXCEEDED: `The AI service is busy. ${retryDelayMessage}`,
    INTERNAL_SERVER_ERROR: 'The server encountered a problem. Please try again.',
    NOT_FOUND: 'The requested chat service was not found.',
    PAYLOAD_TOO_LARGE: 'This conversation is too large to send. Start a new chat or shorten it.',
    REQUEST_ERROR: 'The chat request could not be processed. Please review it and try again.',
    VALIDATION_ERROR: 'This conversation could not be submitted. Please review your message and try again.',
    NETWORK_ERROR: 'Could not reach the chat server. Check your connection and try again.',
    INVALID_RESPONSE: 'The chat server returned an invalid response. Please try again.',
  };
  const retryable = !['NOT_FOUND', 'PAYLOAD_TOO_LARGE', 'REQUEST_ERROR', 'VALIDATION_ERROR'].includes(code);
  return new ChatRequestError(code, messages[code], status, retryAfterSeconds, retryable);
}

function isChatApiErrorCode(code: unknown): code is ChatApiErrorCode {
  return typeof code === 'string' && [
    'AI_PROVIDER_ERROR',
    'AI_PROVIDER_TIMEOUT',
    'AI_PROVIDER_UNAVAILABLE',
    'AI_RATE_LIMIT_EXCEEDED',
    'AI_CONCURRENCY_LIMIT_EXCEEDED',
    'INTERNAL_SERVER_ERROR',
    'NOT_FOUND',
    'PAYLOAD_TOO_LARGE',
    'REQUEST_ERROR',
    'VALIDATION_ERROR',
  ].includes(code);
}

function parseRetryAfter(value: string | null): number | undefined {
  if (!value) return undefined;
  const seconds = Number(value);
  if (Number.isFinite(seconds) && seconds >= 0) return Math.ceil(seconds);

  const retryAt = Date.parse(value);
  if (!Number.isFinite(retryAt)) return undefined;
  return Math.max(0, Math.ceil((retryAt - Date.now()) / 1_000));
}

function isChatApiResponse(payload: unknown): payload is ChatApiResponse {
  if (typeof payload !== 'object' || payload === null) return false;
  const result = payload as Partial<ChatApiResponse>;
  return result.success === true
    && result.message?.role === 'assistant'
    && typeof result.message.content === 'string'
    && result.message.content.trim().length > 0
    && typeof result.metadata?.provider === 'string'
    && typeof result.metadata.model === 'string';
}

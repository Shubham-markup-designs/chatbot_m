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
  error?: { code?: unknown; message?: unknown };
};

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
    throw new Error(
      'Could not reach the chat server. Check your connection and try again.',
      { cause: error },
    );
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new Error('The chat server returned an invalid response. Please try again.');
  }

  if (!response.ok) {
    const apiError = payload as ChatApiError;
    const message = apiError?.error?.message;
    throw new Error(
      typeof message === 'string' && message.trim()
        ? message
        : `The chat request failed (HTTP ${response.status}). Please try again.`,
    );
  }

  if (!isChatApiResponse(payload)) {
    throw new Error('The chat server returned an invalid response. Please try again.');
  }

  return payload.message.content.trim();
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

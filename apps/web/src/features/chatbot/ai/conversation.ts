import type { ChatMessage } from '../../../shared/types/chat';
import { toApiChatMessages, type ApiChatMessage } from './chatApi';

export const AI_GREETING = 'Hello! I’m your AI assistant. What would you like to know?';
// Leaves nine slots below the API's 30-message ceiling and accommodates a pending user turn.
export const MAX_AI_HISTORY_MESSAGES = 21;
// Character count is an approximate budget, not a token count; 24,000 leaves 20% below the API limit.
export const MAX_AI_HISTORY_CHARACTERS = 24_000;
export const MAX_AI_MESSAGE_CHARACTERS = 10_000;

export function getAiMessageLengthError(message: string): string | null {
  return message.trim().length > MAX_AI_MESSAGE_CHARACTERS
    ? `Messages can be up to ${MAX_AI_MESSAGE_CHARACTERS.toLocaleString('en-US')} characters. Shorten your message to continue.`
    : null;
}

export function createInitialAiMessages(): ChatMessage[] {
  return [{ text: AI_GREETING, sender: 'bot' }];
}

export function createNewConversationState() {
  return {
    messages: createInitialAiMessages(),
    prompt: '',
    loading: false,
    errorMessage: null,
    historyTruncated: false,
  } as const;
}

export function boundApiConversation(
  messages: readonly ApiChatMessage[],
  options: {
    maxMessages?: number;
    maxCharacters?: number;
  } = {},
): {
  messages: ApiChatMessage[];
  removedMessageCount: number;
  latestUserExceedsBudget: boolean;
  exceedsBudget: boolean;
} {
  const maxMessages = options.maxMessages ?? MAX_AI_HISTORY_MESSAGES;
  const maxCharacters = options.maxCharacters ?? MAX_AI_HISTORY_CHARACTERS;
  const latestUserMessage = [...messages].reverse().find(({ role }) => role === 'user');
  const latestUserExceedsBudget = (latestUserMessage?.content.length ?? 0) > maxCharacters;
  if (latestUserExceedsBudget) {
    return {
      messages: [...messages],
      removedMessageCount: 0,
      latestUserExceedsBudget: true,
      exceedsBudget: true,
    };
  }

  let removedMessageCount = 0;
  let totalCharacters = messages.reduce((total, message) => total + message.content.length, 0);
  while (
    messages.length - removedMessageCount > maxMessages
    || totalCharacters > maxCharacters
  ) {
    const first = messages[removedMessageCount];
    const second = messages[removedMessageCount + 1];
    const remainingMessages = messages.length - removedMessageCount;
    if (
      remainingMessages <= 2
      || first?.role !== 'user'
      || second?.role !== 'assistant'
    ) break;
    totalCharacters -= first.content.length + second.content.length;
    removedMessageCount += 2;
  }

  const boundedMessages = messages.slice(removedMessageCount);
  return {
    messages: boundedMessages,
    removedMessageCount,
    latestUserExceedsBudget: false,
    exceedsBudget: boundedMessages.reduce((total, message) => total + message.content.length, 0) > maxCharacters,
  };
}

export function prepareApiConversation(
  uiMessages: readonly ChatMessage[],
  options?: { maxMessages?: number; maxCharacters?: number },
): ReturnType<typeof boundApiConversation> {
  return boundApiConversation(toApiChatMessages(uiMessages.slice(1)), options);
}

export function toChatMessages(messages: readonly ApiChatMessage[]): ChatMessage[] {
  return messages.map(({ role, content }) => ({
    text: content,
    sender: role === 'user' ? 'user' : 'bot',
  }));
}

export interface ActiveChatRequest {
  id: number;
  signal: AbortSignal;
}

export class ChatRequestLifecycle {
  private requestId = 0;
  private controller: AbortController | null = null;

  get isActive(): boolean {
    return this.controller !== null;
  }

  start(): ActiveChatRequest | null {
    if (this.controller) return null;
    const controller = new AbortController();
    this.controller = controller;
    const id = ++this.requestId;
    return { id, signal: controller.signal };
  }

  isCurrent(id: number): boolean {
    return id === this.requestId;
  }

  runIfCurrent(id: number, action: () => void): boolean {
    if (!this.isCurrent(id)) return false;
    action();
    return true;
  }

  finish(id: number): boolean {
    if (!this.isCurrent(id)) return false;
    this.controller = null;
    return true;
  }

  reset(): void {
    this.requestId += 1;
    this.controller?.abort();
    this.controller = null;
  }
}

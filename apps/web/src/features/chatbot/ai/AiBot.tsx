import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import type { ChatMessage } from '../../../shared/types/chat';
import BotIcon from '../../../shared/components/BotIcon';
import { ChatRequestError, getCleanPrompt, sendChatMessage, type ApiChatMessage } from './chatApi';
import {
  boundApiConversation,
  ChatRequestLifecycle,
  createInitialAiMessages,
  createNewConversationState,
  getAiMessageLengthError,
  prepareApiConversation,
  toChatMessages,
} from './conversation';

export default function AiBot() {
  const [prompt, setPrompt] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>(createInitialAiMessages);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [canRetry, setCanRetry] = useState(false);
  const [inputError, setInputError] = useState<string | null>(null);
  const [historyTruncated, setHistoryTruncated] = useState(false);
  const requestLifecycleRef = useRef(new ChatRequestLifecycle());
  const retryMessagesRef = useRef<ApiChatMessage[] | null>(null);
  const messageListRef = useRef<HTMLDivElement>(null);

  useEffect(() => () => requestLifecycleRef.current.reset(), []);

  useEffect(() => {
    messageListRef.current?.scrollTo({ top: messageListRef.current.scrollHeight });
  }, [messages, loading, errorMessage]);

  async function requestReply(conversation: ApiChatMessage[], wasTruncated: boolean, submittedPrompt: string) {
    const request = requestLifecycleRef.current.start();
    if (!request) return;

    setLoading(true);
    setErrorMessage(null);
    setCanRetry(false);

    try {
      const reply = await sendChatMessage(conversation, request.signal);
      requestLifecycleRef.current.runIfCurrent(request.id, () => {
        retryMessagesRef.current = null;
        setCanRetry(false);
        setPrompt('');
        const completedHistory = boundApiConversation([
          ...conversation,
          { role: 'assistant', content: reply },
        ]);
        setMessages([
          ...createInitialAiMessages(),
          ...toChatMessages(completedHistory.messages),
        ]);
        if (wasTruncated || completedHistory.removedMessageCount > 0) {
          setHistoryTruncated(true);
        }
      });
    } catch (error: unknown) {
      if (!requestLifecycleRef.current.isCurrent(request.id) || request.signal.aborted) return;
      const chatError = error instanceof ChatRequestError ? error : null;
      setPrompt(submittedPrompt);
      retryMessagesRef.current = chatError?.retryable ? conversation : null;
      setCanRetry(Boolean(chatError?.retryable));
      setErrorMessage(chatError?.message ?? 'The chat request failed. Please try again.');
    } finally {
      if (requestLifecycleRef.current.finish(request.id)) {
        setLoading(false);
      }
    }
  }

  function startNewChat() {
    requestLifecycleRef.current.reset();
    retryMessagesRef.current = null;
    setCanRetry(false);
    const freshState = createNewConversationState();
    setMessages(freshState.messages);
    setPrompt(freshState.prompt);
    setLoading(freshState.loading);
    setErrorMessage(freshState.errorMessage);
    setInputError(null);
    setHistoryTruncated(freshState.historyTruncated);
  }

  function handleAsk(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const question = getCleanPrompt(prompt);
    if (!question || requestLifecycleRef.current.isActive) return;
    const messageLengthError = getAiMessageLengthError(question);
    if (messageLengthError) {
      setInputError(messageLengthError);
      return;
    }

    const committedMessages = messages.at(-1)?.sender === 'user' ? messages.slice(0, -1) : messages;
    const nextMessages = [...committedMessages, { text: question, sender: 'user' as const }];
    const requestHistory = prepareApiConversation(nextMessages);
    if (requestHistory.latestUserExceedsBudget || requestHistory.exceedsBudget) {
      setInputError(requestHistory.latestUserExceedsBudget
        ? 'Your latest message exceeds the available conversation context. Shorten it before sending.'
        : 'This conversation no longer fits within the available context. Start a new chat to continue.');
      return;
    }
    setMessages([
      ...createInitialAiMessages(),
      ...toChatMessages(requestHistory.messages),
    ]);
    if (requestHistory.removedMessageCount > 0) setHistoryTruncated(true);
    setInputError(null);
    void requestReply(
      requestHistory.messages,
      requestHistory.removedMessageCount > 0,
      question,
    );
  }

  function handleInputKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      event.currentTarget.form?.requestSubmit();
    }
  }

  function retry() {
    if (retryMessagesRef.current) void requestReply(retryMessagesRef.current, false, prompt);
  }

  return (
    <div className="chat-view">
      <div className="chat-heading">
        <span className="bot-avatar bot-avatar--ai"><BotIcon bot="ai" /></span>
        <div>
          <strong>AI assistant</strong>
          <small><i /> Powered by Gemini</small>
        </div>
        <button className="ai-new-chat" type="button" onClick={startNewChat}>
          <span aria-hidden="true">＋</span> New chat
        </button>
      </div>
      {historyTruncated && (
        <p className="ai-history-notice" role="status">
          Older conversation context was removed to keep this chat concise.
        </p>
      )}
      <div className="message-list" aria-live="polite" ref={messageListRef}>
        {messages.map((message, index) => (
          <div
            key={`${index}-${message.sender}`}
            className={`message-row ${message.sender}`}
          >
            <p>{message.text}</p>
          </div>
        ))}
        {loading && (
          <div className="message-row bot" role="status" aria-label="Gemini is responding">
            <p className="thinking">Thinking<span>…</span></p>
          </div>
        )}
      </div>
      {errorMessage && (
        <div className="ai-error" role="alert">
          <span>{errorMessage}</span>
          {canRetry && <button type="button" onClick={retry} disabled={loading}>Retry</button>}
        </div>
      )}
      <form className="chat-form" onSubmit={handleAsk}>
        <textarea
          value={prompt}
          onChange={(event) => {
            const nextPrompt = event.target.value;
            setPrompt(nextPrompt);
            setInputError(getAiMessageLengthError(nextPrompt));
            if (errorMessage) {
              setErrorMessage(null);
              setCanRetry(false);
              retryMessagesRef.current = null;
            }
          }}
          onKeyDown={handleInputKeyDown}
          placeholder="Ask anything…"
          aria-label="Ask the AI assistant"
          rows={1}
          disabled={loading}
        />
        <button
          type="submit"
          disabled={loading || !prompt.trim()}
          aria-label="Send message"
        >
          {loading ? '…' : '↑'}
        </button>
      </form>
      {inputError && <p className="ai-input-error" role="alert">{inputError}</p>}
      <p className="ai-note">AI responses may not always be accurate.</p>
    </div>
  );
}

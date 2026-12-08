import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import type { ChatMessage } from '../../../shared/types/chat';
import { getCleanPrompt, sendChatMessage, toApiChatMessages, type ApiChatMessage } from './chatApi';

const GREETING = 'Hello! I’m your AI assistant. What would you like to know?';

export default function AiBot() {
  const [prompt, setPrompt] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([
    { text: GREETING, sender: 'bot' },
  ]);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const controllerRef = useRef<AbortController | null>(null);
  const requestIdRef = useRef(0);
  const loadingRef = useRef(false);
  const retryMessagesRef = useRef<ApiChatMessage[] | null>(null);
  const messageListRef = useRef<HTMLDivElement>(null);

  useEffect(() => () => {
    requestIdRef.current += 1;
    controllerRef.current?.abort();
  }, []);

  useEffect(() => {
    messageListRef.current?.scrollTo({ top: messageListRef.current.scrollHeight });
  }, [messages, loading, errorMessage]);

  async function requestReply(conversation: ApiChatMessage[]) {
    if (loadingRef.current) return;

    loadingRef.current = true;
    setLoading(true);
    setErrorMessage(null);
    const controller = new AbortController();
    controllerRef.current = controller;
    const requestId = ++requestIdRef.current;

    try {
      const reply = await sendChatMessage(conversation, controller.signal);
      if (requestId !== requestIdRef.current) return;
      retryMessagesRef.current = null;
      setMessages((current) => [...current, { text: reply, sender: 'bot' }]);
    } catch (error: unknown) {
      if (requestId !== requestIdRef.current || controller.signal.aborted) return;
      retryMessagesRef.current = conversation;
      setErrorMessage(error instanceof Error
        ? error.message
        : 'The chat request failed. Please try again.');
    } finally {
      if (requestId === requestIdRef.current) {
        controllerRef.current = null;
        loadingRef.current = false;
        setLoading(false);
      }
    }
  }

  function handleAsk(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const question = getCleanPrompt(prompt);
    if (!question || loadingRef.current) return;

    const nextMessages = [...messages, { text: question, sender: 'user' as const }];
    setMessages(nextMessages);
    setPrompt('');
    void requestReply(toApiChatMessages(nextMessages));
  }

  function handleInputKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      event.currentTarget.form?.requestSubmit();
    }
  }

  function retry() {
    if (retryMessagesRef.current) void requestReply(retryMessagesRef.current);
  }

  return (
    <div className="chat-view">
      <div className="chat-heading">
        <span className="bot-avatar ai-avatar">✦</span>
        <div>
          <strong>AI assistant</strong>
          <small><i /> Powered by Gemini</small>
        </div>
      </div>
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
          <button type="button" onClick={retry} disabled={loading}>Retry</button>
        </div>
      )}
      <form className="chat-form" onSubmit={handleAsk}>
        <textarea
          value={prompt}
          onChange={(event) => setPrompt(event.target.value)}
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
      <p className="ai-note">AI responses may not always be accurate.</p>
    </div>
  );
}

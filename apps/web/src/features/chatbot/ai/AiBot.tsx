import { useState, type FormEvent } from 'react';
import type { ChatMessage } from '../../../shared/types/chat';
import { askPuter } from './puterChatService';

export default function AiBot() {
  const [prompt, setPrompt] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([
    { text: 'Hello! I’m your AI assistant. What would you like to know?', sender: 'bot' },
  ]);
  const [loading, setLoading] = useState(false);

  async function handleAsk(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const question = prompt.trim();
    if (!question || loading) return;

    setMessages((current) => [...current, { text: question, sender: 'user' }]);
    setPrompt('');
    setLoading(true);

    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 30000);

    try {
      const result = await askPuter(question, controller.signal);
      if (!result.ok) {
        console.error('AI chat request failed', result.error);
      }
      setMessages((current) => [...current, {
        text: result.ok ? result.content : result.message,
        sender: 'bot',
      }]);
    } finally {
      window.clearTimeout(timeout);
      setLoading(false);
    }
  }

  return (
    <div className="chat-view">
      <div className="chat-heading">
        <span className="bot-avatar ai-avatar">✦</span>
        <div>
          <strong>AI assistant</strong>
          <small><i /> Powered by Puter</small>
        </div>
      </div>
      <div className="message-list" aria-live="polite">
        {messages.map((message, index) => (
          <div
            key={`${index}-${message.sender}`}
            className={`message-row ${message.sender}`}
          >
            <p>{message.text}</p>
          </div>
        ))}
        {loading && (
          <div className="message-row bot">
            <p className="thinking">Thinking<span>…</span></p>
          </div>
        )}
      </div>
      <form className="chat-form" onSubmit={handleAsk}>
        <input
          value={prompt}
          onChange={(event) => setPrompt(event.target.value)}
          placeholder="Ask anything…"
          aria-label="Ask the AI assistant"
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

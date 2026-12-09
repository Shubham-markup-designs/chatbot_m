import { useState, type FormEvent } from 'react';
import type { ChatMessage } from '../../../shared/types/chat';
import { findFaqAnswer } from './faqKnowledge';
import BotIcon from '../../../shared/components/BotIcon';

export default function FaqBot() {
  const [messages, setMessages] = useState<ChatMessage[]>([
    { text: 'Hello! Ask me about delivery or support.', sender: 'bot' },
  ]);
  const [draft, setDraft] = useState('');

  const send = (text: string) => {
    const clean = text.trim();
    if (!clean) return;

    setMessages((current) => [
      ...current,
      { text: clean, sender: 'user' },
      { text: findFaqAnswer(clean), sender: 'bot' },
    ]);
    setDraft('');
  };

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    send(draft);
  };

  return (
    <div className="chat-view">
      <div className="chat-heading">
        <span className="bot-avatar bot-avatar--faq"><BotIcon bot="faq" /></span>
        <div>
          <strong>FAQ assistant</strong>
          <small><i /> Usually replies instantly</small>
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
      </div>
      <div className="suggestions">
        {['Delivery', 'Contact', 'Hello'].map((item) => (
          <button key={item} type="button" onClick={() => send(item)}>{item}</button>
        ))}
      </div>
      <form className="chat-form" onSubmit={onSubmit}>
        <input
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder="Write a message…"
          aria-label="Message the FAQ assistant"
        />
        <button type="submit" disabled={!draft.trim()} aria-label="Send message">↑</button>
      </form>
    </div>
  );
}

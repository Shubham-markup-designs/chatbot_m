import { useState, type FormEvent } from 'react';
import type { ChatMessage } from '../../../shared/types/chat';
import { findSupportAnswer } from './supportKnowledge';
import BotIcon from '../../../shared/components/BotIcon';

export default function SupportBot() {
  const [messages, setMessages] = useState<ChatMessage[]>([
    { text: 'Hello, I’m a support bot. Ask about our hours or contact details.', sender: 'bot' },
  ]);
  const [draft, setDraft] = useState('');

  const send = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const clean = draft.trim();
    if (!clean) return;

    setMessages((current) => [
      ...current,
      { text: clean, sender: 'user' },
      { text: findSupportAnswer(clean), sender: 'bot' },
    ]);
    setDraft('');
  };

  const sendSuggestion = (text: string) => {
    setMessages((current) => [
      ...current,
      { text, sender: 'user' },
      { text: findSupportAnswer(text), sender: 'bot' },
    ]);
  };

  return (
    <div className="chat-view">
      <div className="chat-heading">
        <span className="bot-avatar bot-avatar--diy"><BotIcon bot="diy" /></span>
        <div>
          <strong>Support assistant</strong>
          <small><i /> Here to help</small>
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
        {['Opening hours', 'Contact support'].map((item) => (
          <button key={item} type="button" onClick={() => sendSuggestion(item)}>{item}</button>
        ))}
      </div>
      <form className="chat-form" onSubmit={send}>
        <input
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder="Write a message…"
          aria-label="Message the support assistant"
        />
        <button type="submit" disabled={!draft.trim()} aria-label="Send message">↑</button>
      </form>
    </div>
  );
}

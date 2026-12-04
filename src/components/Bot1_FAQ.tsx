import { useState, type FormEvent } from 'react';

type Message = { text: string; sender: 'bot' | 'user' };
const answers: { terms: string[]; text: string }[] = [
  { terms: ['hello', 'hi', 'hey'], text: 'Hi there! What can I help you with today?' },
  { terms: ['delivery', 'shipping', 'arrive', 'order'], text: 'Orders usually arrive in 2–3 working days.' },
  { terms: ['contact', 'help', 'support', 'email'], text: 'You can email us at support@example.com.' },
];

export default function Bot1FAQ() {
  const [messages, setMessages] = useState<Message[]>([{ text: 'Hello! Ask me about delivery or support.', sender: 'bot' }]);
  const [draft, setDraft] = useState('');
  const send = (text: string) => {
    const clean = text.trim(); if (!clean) return;
    const lower = clean.toLowerCase();
    const answer = answers.find((item) => item.terms.some((term) => lower.includes(term)))?.text ?? 'I’m not sure. Try asking about delivery or support.';
    setMessages((current) => [...current, { text: clean, sender: 'user' }, { text: answer, sender: 'bot' }]); setDraft('');
  };
  const onSubmit = (event: FormEvent<HTMLFormElement>) => { event.preventDefault(); send(draft); };
  return <div className="chat-view"><div className="chat-heading"><span className="bot-avatar">F</span><div><strong>FAQ assistant</strong><small><i /> Usually replies instantly</small></div></div>
    <div className="message-list" aria-live="polite">{messages.map((message, index) => <div key={`${index}-${message.sender}`} className={`message-row ${message.sender}`}><p>{message.text}</p></div>)}</div>
    <div className="suggestions">{['Delivery', 'Contact', 'Hello'].map((item) => <button key={item} type="button" onClick={() => send(item)}>{item}</button>)}</div>
    <form className="chat-form" onSubmit={onSubmit}><input value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Write a message…" aria-label="Message the FAQ assistant"/><button type="submit" disabled={!draft.trim()} aria-label="Send message">↑</button></form>
  </div>;
}

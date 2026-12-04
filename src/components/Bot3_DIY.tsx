import { useState, type FormEvent } from 'react';

type Message = { message: string; sender: 'bot' | 'user' };
const knowledge: [string[], string][] = [
  [['hello', 'hi', 'hey'], 'Hi there! How can I help you today?'],
  [['hours', 'open', 'time'], 'We are open from 9 AM to 5 PM, Monday through Friday.'],
  [['contact', 'email', 'support'], 'You can email us at help@example.com.'],
];

export default function Bot3DIY() {
  const [messages, setMessages] = useState<Message[]>([{ message: 'Hello, I’m a support bot. Ask about our hours or contact details.', sender: 'bot' }]);
  const [draft, setDraft] = useState('');
  const send = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); const clean = draft.trim(); if (!clean) return;
    const lower = clean.toLowerCase(); const answer = knowledge.find(([words]) => words.some((word) => lower.includes(word)))?.[1] ?? 'I’m not sure yet. Try asking about our hours or how to contact support.';
    setMessages((current) => [...current, { message: clean, sender: 'user' }, { message: answer, sender: 'bot' }]); setDraft('');
  };
  return <div className="chat-view"><div className="chat-heading"><span className="bot-avatar diy-avatar">S</span><div><strong>Support assistant</strong><small><i /> Here to help</small></div></div>
    <div className="message-list" aria-live="polite">{messages.map((message, index) => <div key={`${index}-${message.sender}`} className={`message-row ${message.sender}`}><p>{message.message}</p></div>)}</div>
    <div className="suggestions">{['Opening hours', 'Contact support'].map((item) => <button key={item} type="button" onClick={() => { const lower = item.toLowerCase(); const answer = knowledge.find(([words]) => words.some((word) => lower.includes(word)))?.[1] ?? ''; setMessages((current) => [...current, { message: item, sender: 'user' }, { message: answer, sender: 'bot' }]); }}>{item}</button>)}</div>
    <form className="chat-form" onSubmit={send}><input value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Write a message…" aria-label="Message the support assistant"/><button type="submit" disabled={!draft.trim()} aria-label="Send message">↑</button></form>
  </div>;
}

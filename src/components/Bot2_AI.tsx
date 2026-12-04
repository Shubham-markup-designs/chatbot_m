import { useState, type FormEvent } from 'react';

export default function Bot2AI() {
  const [prompt, setPrompt] = useState('');
  const [messages, setMessages] = useState<{ text: string; sender: 'bot' | 'user' }[]>([{ text: 'Hello! I’m your AI assistant. What would you like to know?', sender: 'bot' }]);
  const [loading, setLoading] = useState(false);
  async function handleAsk(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const question = prompt.trim(); if (!question || loading) return;
    setMessages((current) => [...current, { text: question, sender: 'user' }]); setPrompt(''); setLoading(true);
    const controller = new AbortController(); const timeout = window.setTimeout(() => controller.abort(), 30000);
    try {
      const { default: puter } = await import('@heyputer/puter.js');
      if (!puter.auth.isSignedIn()) {
        const auth = await puter.auth.signIn();
        if (!auth.success) throw new Error('sign-in-cancelled');
      }
      const reply = await puter.ai.chat(question, { model: 'gpt-5.4-nano', normalize: true, signal: controller.signal });
      const content = reply?.message?.content;
      if (typeof content !== 'string' || !content.trim()) throw new Error('The AI service returned no text response.');
      setMessages((current) => [...current, { text: content, sender: 'bot' }]);
    } catch (error) {
      const message = controller.signal.aborted
        ? 'The request timed out. Please try again.'
        : error instanceof Error && error.message === 'sign-in-cancelled'
          ? 'Sign-in is required to use the AI assistant. Please try again and complete sign-in.'
          : 'I couldn’t reach the AI service. Check your connection or sign-in, then try again.';
      setMessages((current) => [...current, { text: message, sender: 'bot' }]);
      console.error('AI chat request failed', error);
    } finally { window.clearTimeout(timeout); setLoading(false); }
  }
  return <div className="chat-view"><div className="chat-heading"><span className="bot-avatar ai-avatar">✦</span><div><strong>AI assistant</strong><small><i /> Powered by Puter</small></div></div>
    <div className="message-list" aria-live="polite">{messages.map((message, index) => <div key={`${index}-${message.sender}`} className={`message-row ${message.sender}`}><p>{message.text}</p></div>)}{loading && <div className="message-row bot"><p className="thinking">Thinking<span>…</span></p></div>}</div>
    <form className="chat-form" onSubmit={handleAsk}><input value={prompt} onChange={(event) => setPrompt(event.target.value)} placeholder="Ask anything…" aria-label="Ask the AI assistant"/><button type="submit" disabled={loading || !prompt.trim()} aria-label="Send message">{loading ? '…' : '↑'}</button></form>
    <p className="ai-note">AI responses may not always be accurate.</p>
  </div>;
}

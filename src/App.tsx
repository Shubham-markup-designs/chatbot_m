import { useState } from 'react';
import Modal from './components/Portal';
import Bot1FAQ from './components/Bot1_FAQ';
import Bot2AI from './components/Bot2_AI';
import Bot3DIY from './components/Bot3_DIY';
// @ts-expect-error CSS side-effect imports are handled by the bundler.
import './App.css';

type BotKey = 'faq' | 'ai' | 'diy';

const bots: { id: BotKey; label: string; title: string; description: string; icon: string }[] = [
  { id: 'faq', label: 'FAQ Bot', title: 'Quick answers', description: 'A simple bot for common questions.', icon: '01' },
  { id: 'ai', label: 'AI Bot', title: 'Ask anything', description: 'An AI assistant powered by Puter.', icon: '02' },
  { id: 'diy', label: 'DIY Bot', title: 'Support chat', description: 'A lightweight customer support flow.', icon: '03' },
];

export default function App() {
  const [activeBot, setActiveBot] = useState<BotKey | null>(null);
  const active = bots.find((bot) => bot.id === activeBot);

  return (
    <main className="playground-container">
      <header className="topbar"><a className="brand" href="#home" aria-label="Glass Chat home"><span className="brand-mark">✳</span> glass<span>chat</span></a><span className="topbar-note"><i /> Interactive demo</span></header>
      <section className="glass-hero" id="home" aria-labelledby="page-title">
        <div className="eyebrow"><span className="eyebrow-dot" /> A better way to connect</div>
        <h1 className="playground-title" id="page-title">Conversations,<br /><span>beautifully simple.</span></h1>
        <p className="playground-subtitle">Three chat experiences. One calm, clear interface.<br className="desktop-break" /> Choose a bot to see how it feels.</p>
        <div className="launcher-grid">
          {bots.map((bot) => <button className="bot-card" key={bot.id} type="button" onClick={() => setActiveBot(bot.id)}>
            <span className="bot-card-icon">{bot.icon}</span><div className="bot-card-copy"><strong>{bot.label}</strong><small>{bot.description}</small></div><div className="bot-card-arrow" aria-hidden="true">Open Chat <span className="card-arrow" aria-hidden="true">↗</span></div>
          </button>)}
        </div>
        <div className="hero-footnote"><span className="sparkle">✦</span> Thoughtfully designed for every conversation</div>
      </section>
      <footer className="page-footer"><span>GLASSCHAT <span className="footer-separator">/</span> CHATBOT PLAYGROUND</span><span>Made for better conversations <span className="footer-heart">♥</span></span></footer>
      <Modal isOpen={Boolean(active)} onClose={() => setActiveBot(null)} title={active?.title ?? ''}>
        {active && <><nav className="bot-switcher" aria-label="Choose a chatbot">{bots.map((bot) => <button className="bot-tab" key={bot.id} type="button" aria-pressed={activeBot === bot.id} onClick={() => setActiveBot(bot.id)}>{bot.label}</button>)}</nav>
          <div className="bot-shell">{active.id === 'faq' ? <Bot1FAQ /> : active.id === 'ai' ? <Bot2AI /> : <Bot3DIY />}</div></>}
      </Modal>
    </main>
  );
}

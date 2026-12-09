import { useState } from 'react';
import ChatModal from '../features/modal/ChatModal';
import FaqBot from '../features/chatbot/faq/FaqBot';
import AiBot from '../features/chatbot/ai/AiBot';
import SupportBot from '../features/chatbot/support/SupportBot';
import { bots } from '../shared/config/bots';
import type { BotKey } from '../shared/types/bots';
import BotIcon from '../shared/components/BotIcon';
import './App.css';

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
            <span className={`bot-card-icon bot-card-icon--${bot.id}`}><BotIcon bot={bot.id} /></span><div className="bot-card-copy"><strong>{bot.label}</strong><small>{bot.description}</small></div><div className="bot-card-arrow" aria-hidden="true">Open Chat <span className="card-arrow" aria-hidden="true">↗</span></div>
          </button>)}
        </div>
        <div className="hero-footnote"><span className="sparkle">✦</span> Thoughtfully designed for every conversation</div>
      </section>
      <footer className="page-footer"><span>GLASSCHAT <span className="footer-separator">/</span> CHATBOT PLAYGROUND</span><span>Made for better conversations <span className="footer-heart">♥</span></span></footer>
      <ChatModal isOpen={Boolean(active)} onClose={() => setActiveBot(null)} title={active?.title ?? ''}>
        {active && <><nav className="bot-switcher" aria-label="Choose a chatbot">{bots.map((bot) => <button className="bot-tab" key={bot.id} type="button" aria-pressed={activeBot === bot.id} onClick={() => setActiveBot(bot.id)}><BotIcon bot={bot.id} />{bot.label}</button>)}</nav>
          <div className="bot-shell">{active.id === 'faq' ? <FaqBot /> : active.id === 'ai' ? <AiBot /> : <SupportBot />}</div></>}
      </ChatModal>
    </main>
  );
}

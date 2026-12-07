import type { BotConfig } from '../types/bots';

export const bots: readonly BotConfig[] = [
  {
    id: 'faq',
    label: 'FAQ Bot',
    title: 'Quick answers',
    description: 'A simple bot for common questions.',
    icon: '01',
  },
  {
    id: 'ai',
    label: 'AI Bot',
    title: 'Ask anything',
    description: 'An AI assistant powered by Puter.',
    icon: '02',
  },
  {
    id: 'diy',
    label: 'DIY Bot',
    title: 'Support chat',
    description: 'A lightweight customer support flow.',
    icon: '03',
  },
];

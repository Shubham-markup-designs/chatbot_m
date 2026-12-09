export type BotKey = 'faq' | 'ai' | 'diy';

export type BotConfig = {
  id: BotKey;
  label: string;
  title: string;
  description: string;
};

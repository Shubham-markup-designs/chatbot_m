export type ChatSender = 'bot' | 'user';

export type ChatMessage = {
  text: string;
  sender: ChatSender;
};

export type BotKey = 'faq' | 'ai' | 'diy';

export type BotConfig = {
  id: BotKey;
  label: string;
  title: string;
  description: string;
  icon: string;
};

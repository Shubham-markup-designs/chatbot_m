export type ChatSender = 'bot' | 'user';

export type ChatMessage = {
  text: string;
  sender: ChatSender;
};

export type SupportKnowledge = readonly [terms: readonly string[], answer: string];

export const supportKnowledge: readonly SupportKnowledge[] = [
  [['hello', 'hi', 'hey'], 'Hi there! How can I help you today?'],
  [['hours', 'open', 'time'], 'We are open from 9 AM to 5 PM, Monday through Friday.'],
  [['contact', 'email', 'support'], 'You can email us at help@example.com.'],
];

export function findSupportAnswer(text: string): string {
  const lower = text.toLowerCase();
  return supportKnowledge.find(([terms]) => terms.some((term) => lower.includes(term)))?.[1]
    ?? 'I’m not sure yet. Try asking about our hours or how to contact support.';
}

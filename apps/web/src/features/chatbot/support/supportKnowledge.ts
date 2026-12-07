import type { KeywordKnowledgeEntry } from '../../../shared/types/keywordKnowledge';

export const supportKnowledge: readonly KeywordKnowledgeEntry[] = [
  { terms: ['hello', 'hi', 'hey'], answer: 'Hi there! How can I help you today?' },
  { terms: ['hours', 'open', 'time'], answer: 'We are open from 9 AM to 5 PM, Monday through Friday.' },
  { terms: ['contact', 'email', 'support'], answer: 'You can email us at help@example.com.' },
];

export function findSupportAnswer(text: string): string {
  const lower = text.toLowerCase();
  return supportKnowledge.find(({ terms }) => terms.some((term) => lower.includes(term)))?.answer
    ?? 'I’m not sure yet. Try asking about our hours or how to contact support.';
}

import type { KeywordKnowledgeEntry } from '../../../shared/types/keywordKnowledge';

export const faqAnswers: readonly KeywordKnowledgeEntry[] = [
  { terms: ['hello', 'hi', 'hey'], answer: 'Hi there! What can I help you with today?' },
  { terms: ['delivery', 'shipping', 'arrive', 'order'], answer: 'Orders usually arrive in 2–3 working days.' },
  { terms: ['contact', 'help', 'support', 'email'], answer: 'You can email us at support@example.com.' },
];

export function findFaqAnswer(text: string): string {
  const lower = text.toLowerCase();
  return faqAnswers.find((item) => item.terms.some((term) => lower.includes(term)))?.answer
    ?? 'I’m not sure. Try asking about delivery or support.';
}

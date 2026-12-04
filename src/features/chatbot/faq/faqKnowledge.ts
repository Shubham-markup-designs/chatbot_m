export type FaqAnswer = {
  terms: readonly string[];
  text: string;
};

export const faqAnswers: readonly FaqAnswer[] = [
  { terms: ['hello', 'hi', 'hey'], text: 'Hi there! What can I help you with today?' },
  { terms: ['delivery', 'shipping', 'arrive', 'order'], text: 'Orders usually arrive in 2–3 working days.' },
  { terms: ['contact', 'help', 'support', 'email'], text: 'You can email us at support@example.com.' },
];

export function findFaqAnswer(text: string): string {
  const lower = text.toLowerCase();
  return faqAnswers.find((item) => item.terms.some((term) => lower.includes(term)))?.text
    ?? 'I’m not sure. Try asking about delivery or support.';
}

import type { BotKey } from '../types/bots';

type BotIconProps = {
  bot: BotKey;
  className?: string;
};

/** Small, consistent line icons; adjacent bot labels provide their accessible names. */
export default function BotIcon({ bot, className }: BotIconProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {bot === 'faq' && <>
        <path d="M20 11.2a7.2 7.2 0 0 1-7.2 7.2H7l-3.5 2v-5A7.2 7.2 0 1 1 20 11.2Z" />
        <path d="M8 10h8M8 13.5h5" />
      </>}
      {bot === 'ai' && <>
        <path d="m12 3 1.6 5.4L19 10l-5.4 1.6L12 17l-1.6-5.4L5 10l5.4-1.6L12 3Z" />
        <path d="m18.5 15 .7 2.3 2.3.7-2.3.7-.7 2.3-.7-2.3-2.3-.7 2.3-.7.7-2.3Z" />
        <path d="M5 3.5v3M3.5 5h3" />
      </>}
      {bot === 'diy' && <>
        <path d="M4 13v-1a8 8 0 0 1 16 0v1" />
        <rect x="3" y="12" width="4" height="7" rx="2" />
        <rect x="17" y="12" width="4" height="7" rx="2" />
        <path d="M17 19a3 3 0 0 1-3 2h-2" />
        <circle cx="11" cy="21" r="1" />
      </>}
    </svg>
  );
}

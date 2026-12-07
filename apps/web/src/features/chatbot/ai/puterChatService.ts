export type PuterChatResult =
  | { ok: true; content: string }
  | { ok: false; message: string; error: unknown };

export async function askPuter(question: string, signal: AbortSignal): Promise<PuterChatResult> {
  try {
    const { default: puter } = await import('@heyputer/puter.js');

    if (!puter.auth.isSignedIn()) {
      const auth = await puter.auth.signIn();
      if (!auth.success) {
        return {
          ok: false,
          message: 'Sign-in is required to use the AI assistant. Please try again and complete sign-in.',
          error: new Error('sign-in-cancelled'),
        };
      }
    }

    const reply = await puter.ai.chat(question, {
      model: 'gpt-5.4-nano',
      normalize: true,
      signal,
    });
    const content = reply?.message?.content;

    if (typeof content !== 'string' || !content.trim()) {
      throw new Error('The AI service returned no text response.');
    }

    return { ok: true, content };
  } catch (error: unknown) {
    const message = signal.aborted
      ? 'The request timed out. Please try again.'
      : 'I couldn’t reach the AI service. Check your connection or sign-in, then try again.';

    return { ok: false, message, error };
  }
}

export interface ChatRequestProtectionOptions {
  rateLimitMax: number;
  rateLimitWindowMs: number;
  maxConcurrentRequests: number;
  now?: () => number;
}

export interface RateLimitResult {
  allowed: boolean;
  retryAfterSeconds: number;
}

export interface ChatRequestProtection {
  checkRateLimit(clientIp: string): RateLimitResult;
  tryAcquireConcurrencySlot(): (() => void) | null;
}

export function createChatRequestProtection(
  options: ChatRequestProtectionOptions,
): ChatRequestProtection {
  const now = options.now ?? Date.now;
  const windows = new Map<string, { startedAt: number; count: number }>();
  let activeRequests = 0;

  return {
    checkRateLimit(clientIp) {
      const currentTime = now();
      for (const [ip, window] of windows) {
        if (currentTime - window.startedAt >= options.rateLimitWindowMs) {
          windows.delete(ip);
        }
      }

      let window = windows.get(clientIp);
      if (!window || currentTime - window.startedAt >= options.rateLimitWindowMs) {
        window = { startedAt: currentTime, count: 0 };
        windows.set(clientIp, window);
      }

      if (window.count >= options.rateLimitMax) {
        const remainingMs = options.rateLimitWindowMs - (currentTime - window.startedAt);
        return {
          allowed: false,
          retryAfterSeconds: Math.max(1, Math.ceil(remainingMs / 1_000)),
        };
      }

      window.count += 1;
      return { allowed: true, retryAfterSeconds: 0 };
    },
    tryAcquireConcurrencySlot() {
      if (activeRequests >= options.maxConcurrentRequests) return null;

      activeRequests += 1;
      let released = false;
      return () => {
        if (released) return;
        released = true;
        activeRequests -= 1;
      };
    },
  };
}

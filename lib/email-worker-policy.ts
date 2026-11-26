const RETRYABLE_STATUSES = new Set([408, 425, 429, 500, 502, 503, 504]);

export function classifyProviderStatus(status: number) {
  if (status >= 200 && status < 300) return "sent" as const;
  return RETRYABLE_STATUSES.has(status) ? "retryable" as const : "permanent" as const;
}

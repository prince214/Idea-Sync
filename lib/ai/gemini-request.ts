const RETRYABLE = new Set([429, 503, 502, 504]);

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function isRetryableStatus(status: number): boolean {
  return RETRYABLE.has(status);
}
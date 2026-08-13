import { normalizeError, type ReliabilityError } from "./errors.js";

export interface RetryPolicy {
  maxAttempts: number;
  baseDelayMs: number;
  maxDelayMs: number;
  jitterRatio: number;
}

export const defaultRetryPolicy: RetryPolicy = {
  maxAttempts: 3,
  baseDelayMs: 500,
  maxDelayMs: 5_000,
  jitterRatio: 0.2,
};

function delay(policy: RetryPolicy, attempt: number): number {
  const base = Math.min(policy.baseDelayMs * 2 ** (attempt - 1), policy.maxDelayMs);
  const spread = base * policy.jitterRatio;
  return Math.max(0, Math.round(base - spread + Math.random() * spread * 2));
}

export async function retryOperation<T>(
  operationName: string,
  operation: (attempt: number) => Promise<T>,
  policy: RetryPolicy = defaultRetryPolicy,
  options?: {
    canRetry?: (error: ReliabilityError) => boolean;
    onRetry?: (info: {
      operationName: string;
      attempt: number;
      nextAttempt: number;
      delayMs: number;
      error: ReliabilityError;
    }) => void;
  },
): Promise<T> {
  for (let attempt = 1; attempt <= policy.maxAttempts; attempt += 1) {
    try {
      return await operation(attempt);
    } catch (error) {
      const normalized = normalizeError(error);
      const canRetry = options?.canRetry?.(normalized) ?? normalized.retryable;
      if (!canRetry || attempt >= policy.maxAttempts) throw normalized;
      const delayMs = delay(policy, attempt);
      options?.onRetry?.({ operationName, attempt, nextAttempt: attempt + 1, delayMs, error: normalized });
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
  throw new Error("Unreachable retry state");
}

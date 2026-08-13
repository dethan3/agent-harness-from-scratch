export type ErrorCategory =
  | "timeout"
  | "rate_limit"
  | "network"
  | "server_error"
  | "validation"
  | "permission"
  | "not_found"
  | "conflict"
  | "unknown";

export class ReliabilityError extends Error {
  constructor(
    public readonly category: ErrorCategory,
    public readonly retryable: boolean,
    message: string,
    public readonly cause?: unknown,
  ) {
    super(message);
    this.name = "ReliabilityError";
  }
}

interface ErrorLike {
  name?: unknown;
  message?: unknown;
  status?: unknown;
  code?: unknown;
}

export function normalizeError(error: unknown): ReliabilityError {
  if (error instanceof ReliabilityError) return error;
  const value = error as ErrorLike;
  const message = typeof value?.message === "string" ? value.message : String(error);
  const status = typeof value?.status === "number" ? value.status : undefined;
  const code = typeof value?.code === "string" ? value.code : undefined;

  if (value?.name === "AbortError" || code === "ETIMEDOUT")
    return new ReliabilityError("timeout", true, message, error);
  if (status === 429) return new ReliabilityError("rate_limit", true, message, error);
  if (status !== undefined && status >= 500 && status <= 599)
    return new ReliabilityError("server_error", true, message, error);
  if (["ECONNRESET", "ECONNREFUSED", "EAI_AGAIN", "ENETUNREACH"].includes(code ?? ""))
    return new ReliabilityError("network", true, message, error);
  if (status === 401 || status === 403)
    return new ReliabilityError("permission", false, message, error);
  if (status === 400 || status === 422)
    return new ReliabilityError("validation", false, message, error);
  if (status === 409) return new ReliabilityError("conflict", false, message, error);
  if (code === "ENOENT") return new ReliabilityError("not_found", false, message, error);
  return new ReliabilityError("unknown", false, message, error);
}

import type OpenAI from "openai";

import type { ExecutionController } from "../execution.js";
import { defaultRetryPolicy, retryOperation } from "./retry.js";

export function callModelWithRetry(
  operation: () => Promise<OpenAI.Responses.Response>,
  execution: ExecutionController,
): Promise<OpenAI.Responses.Response> {
  return retryOperation("model.call", async () => {
    execution.beforeModelCall();
    return operation();
  }, defaultRetryPolicy, {
    onRetry(info) {
      execution.recordRetry();
      console.warn(`[retry] ${info.operationName} next=${info.nextAttempt} category=${info.error.category} delay=${info.delayMs}ms`);
    },
  });
}

export interface ExecutionPolicy {
  maxSteps: number;
  maxModelCalls: number;
  maxToolCalls: number;
  maxToolAttempts: number;
  timeoutMs: number;
}

export interface ExecutionUsage {
  steps: number;
  modelCalls: number;
  toolCalls: number;
  toolAttempts: number;
  retries: number;
}

export type ExecutionStopReason =
  | "max_steps"
  | "max_model_calls"
  | "max_tool_calls"
  | "max_tool_attempts"
  | "timeout"
  | "cancelled";

export interface CompletedRun {
  status: "completed";
  output: string;
  usage: ExecutionUsage;
}

export interface StoppedRun {
  status: "stopped";
  reason: ExecutionStopReason;
  message: string;
  usage: ExecutionUsage;
}

export interface FailedRun {
  status: "failed";
  message: string;
  usage: ExecutionUsage;
}

export interface SuspendedRun {
  status: "waiting_for_approval";
  approvalId: string;
  message: string;
  usage: ExecutionUsage;
}

export type AgentRunResult = CompletedRun | StoppedRun | FailedRun | SuspendedRun;

export const defaultExecutionPolicy: ExecutionPolicy = {
  maxSteps: 20,
  maxModelCalls: 30,
  maxToolCalls: 30,
  maxToolAttempts: 45,
  timeoutMs: 2 * 60 * 1000,
};

export class ExecutionLimitError extends Error {
  constructor(
    public readonly reason: ExecutionStopReason,
    message: string,
  ) {
    super(message);
    this.name = "ExecutionLimitError";
  }
}

export class ExecutionController {
  private readonly usageValue: ExecutionUsage;
  private readonly processStartedAt = Date.now();
  private cancelled = false;

  constructor(
    private readonly policy: ExecutionPolicy,
    initialUsage?: ExecutionUsage,
  ) {
    this.usageValue = {
      steps: initialUsage?.steps ?? 0,
      modelCalls: initialUsage?.modelCalls ?? 0,
      toolCalls: initialUsage?.toolCalls ?? 0,
      toolAttempts: initialUsage?.toolAttempts ?? 0,
      retries: initialUsage?.retries ?? 0,
    };
  }

  get usage(): ExecutionUsage {
    return { ...this.usageValue };
  }

  cancel(): void {
    this.cancelled = true;
  }

  private assertNotCancelled(): void {
    if (this.cancelled) {
      throw new ExecutionLimitError("cancelled", "Execution was cancelled");
    }
  }

  private assertWithinDeadline(): void {
    const elapsed = Date.now() - this.processStartedAt;

    if (elapsed >= this.policy.timeoutMs) {
      throw new ExecutionLimitError(
        "timeout",
        `Execution timed out after ${elapsed}ms`,
      );
    }
  }

  assertCanContinue(): void {
    this.assertNotCancelled();
    this.assertWithinDeadline();
  }

  beginStep(): void {
    this.assertCanContinue();

    if (this.usageValue.steps >= this.policy.maxSteps) {
      throw new ExecutionLimitError(
        "max_steps",
        `Maximum steps reached: ${this.policy.maxSteps}`,
      );
    }

    this.usageValue.steps += 1;
  }

  beforeModelCall(): void {
    this.assertCanContinue();

    if (this.usageValue.modelCalls >= this.policy.maxModelCalls) {
      throw new ExecutionLimitError(
        "max_model_calls",
        `Maximum model calls reached: ${this.policy.maxModelCalls}`,
      );
    }

    this.usageValue.modelCalls += 1;
  }

  beforeToolCall(): void {
    this.assertCanContinue();

    if (this.usageValue.toolCalls >= this.policy.maxToolCalls) {
      throw new ExecutionLimitError(
        "max_tool_calls",
        `Maximum tool calls reached: ${this.policy.maxToolCalls}`,
      );
    }

    this.usageValue.toolCalls += 1;
  }

  beforeToolAttempt(): void {
    this.assertCanContinue();
    if (this.usageValue.toolAttempts >= this.policy.maxToolAttempts) {
      throw new ExecutionLimitError(
        "max_tool_attempts",
        `Maximum tool attempts reached: ${this.policy.maxToolAttempts}`,
      );
    }
    this.usageValue.toolAttempts += 1;
  }

  recordRetry(): void {
    this.usageValue.retries += 1;
  }
}

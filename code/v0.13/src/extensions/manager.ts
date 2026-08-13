import type {
  AgentExtension,
  ContextContribution,
  ContextProviderContext,
  ExtensionCommand,
  TaskCompleteHookContext,
} from "./types.js";
import type { ToolSpec } from "../tools/runtime.js";

export interface ExtensionError {
  extension: string;
  contribution: string;
  message: string;
}

export class ExtensionManager {
  readonly errors: ExtensionError[] = [];

  constructor(private readonly extensions: AgentExtension[]) {
    this.validate();
  }

  get tools(): ToolSpec[] {
    return this.extensions.flatMap((extension) => extension.tools ?? []);
  }

  get commands(): ExtensionCommand[] {
    return this.extensions.flatMap((extension) => extension.commands ?? []);
  }

  metadata(): Array<{ name: string; version: string }> {
    return this.extensions.map(({ name, version }) => ({ name, version }));
  }

  async collectContext(
    context: ContextProviderContext,
    maxCharacters = 2_000,
  ): Promise<ContextContribution[]> {
    const contributions: ContextContribution[] = [];
    for (const extension of this.extensions) {
      for (const provider of extension.contextProviders ?? []) {
        try {
          contributions.push(...(await provider.provide(context)));
        } catch (error) {
          this.recordError(extension.name, provider.id, error);
          if (provider.failureMode === "critical") throw error;
        }
      }
    }

    let remaining = maxCharacters;
    const selected: ContextContribution[] = [];
    for (const item of contributions.sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0))) {
      if (remaining <= 0) break;
      const content = item.content.slice(0, remaining);
      if (content) selected.push({ ...item, content });
      remaining -= content.length;
    }
    return selected;
  }

  async runTaskCompleteHooks(context: TaskCompleteHookContext): Promise<void> {
    for (const extension of this.extensions) {
      const hook = extension.hooks?.taskComplete;
      if (!hook) continue;
      try {
        await hook.run(context);
      } catch (error) {
        this.recordError(extension.name, "taskComplete", error);
        if (hook.failureMode === "critical") throw error;
      }
    }
  }

  private recordError(extension: string, contribution: string, error: unknown): void {
    this.errors.push({
      extension,
      contribution,
      message: error instanceof Error ? error.message : String(error),
    });
  }

  private validate(): void {
    const extensionNames = new Set<string>();
    const toolNames = new Set<string>();
    const providerIds = new Set<string>();
    const commandNames = new Set<string>();
    for (const extension of this.extensions) {
      if (extension.apiVersion !== 1) throw new Error(`Unsupported extension API: ${extension.apiVersion}`);
      if (extensionNames.has(extension.name)) throw new Error(`Duplicate extension: ${extension.name}`);
      extensionNames.add(extension.name);
      for (const tool of extension.tools ?? []) {
        const name = tool.definition.name;
        if (toolNames.has(name)) throw new Error(`Duplicate extension tool: ${name}`);
        toolNames.add(name);
      }
      for (const provider of extension.contextProviders ?? []) {
        if (providerIds.has(provider.id)) throw new Error(`Duplicate context provider: ${provider.id}`);
        providerIds.add(provider.id);
      }
      for (const command of extension.commands ?? []) {
        if (commandNames.has(command.name)) throw new Error(`Duplicate extension command: ${command.name}`);
        commandNames.add(command.name);
      }
    }
  }
}

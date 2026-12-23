import crypto from "node:crypto";
import type { StackFrame } from "../modules/events/events.types.js";

export interface PulseOpsConfig {
  endpoint: string;
  apiKey: string;
  environment?: string;
  release?: string;
  serviceName?: string;
  timeoutMs?: number;
}

export interface CaptureOptions {
  level?: "DEBUG" | "INFO" | "WARNING" | "ERROR" | "FATAL";
  tags?: Record<string, string | number | boolean>;
  context?: Record<string, unknown>;
}

export function parseStackTrace(stack?: string): StackFrame[] {
  if (!stack) return [];
  const lines = stack.split("\n").slice(1);
  const frames: StackFrame[] = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed.startsWith("at ")) continue;

    // Match "at fnName (file:line:col)" or "at file:line:col"
    const match = trimmed.match(/^at\s+(?:(.+?)\s+\()?(.+?):(\d+):(\d+)\)?$/);
    if (!match) continue;

    const [, fnName, filename, lineno, colno] = match;
    const inApp = !filename.includes("node_modules") && !filename.startsWith("node:");

    frames.push({
      function: fnName || "<anonymous>",
      filename,
      lineno: Number.parseInt(lineno, 10),
      colno: Number.parseInt(colno, 10),
      inApp,
    });
  }

  return frames;
}

export class PulseOpsClient {
  private readonly config: Required<Pick<PulseOpsConfig, "endpoint" | "apiKey" | "timeoutMs">> &
    Omit<PulseOpsConfig, "endpoint" | "apiKey" | "timeoutMs">;

  constructor(config: PulseOpsConfig) {
    this.config = {
      ...config,
      endpoint: config.endpoint.replace(/\/+$/, ""),
      timeoutMs: config.timeoutMs ?? 3000,
    };
  }

  async captureException(error: unknown, options: CaptureOptions = {}): Promise<boolean> {
    const err = error instanceof Error ? error : new Error(String(error));
    const payload = {
      eventId: crypto.randomUUID(),
      level: options.level ?? "ERROR",
      exceptionType: err.name || "Error",
      message: err.message || "Unknown error",
      stacktrace: parseStackTrace(err.stack),
      environment: this.config.environment,
      release: this.config.release,
      serviceName: this.config.serviceName,
      timestamp: new Date().toISOString(),
      tags: options.tags,
      context: options.context,
    };

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.config.timeoutMs);

    try {
      const res = await fetch(`${this.config.endpoint}/api/v1/events`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-pulseops-key": this.config.apiKey,
        },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      return res.ok;
    } catch {
      // Never crash or block the host application if ingestion is unavailable
      return false;
    } finally {
      clearTimeout(timer);
    }
  }
}

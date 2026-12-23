import crypto from "node:crypto";
import type { StackFrame } from "./events.types.js";

/**
 * Normalizes dynamic values (UUIDs, numbers, emails, IPs) in an error message
 * so that identical errors differing only by user/request IDs group together.
 */
export function normalizeMessage(message: string): string {
  return message
    .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, "<uuid>")
    .replace(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, "<email>")
    .replace(/\b\d{1,3}(?:\.\d{1,3}){3}\b/g, "<ip>")
    .replace(/\b0x[0-9a-f]+\b/gi, "<hex>")
    .replace(/\b\d+\b/g, "<num>")
    .trim()
    .slice(0, 512);
}

/**
 * Extracts and normalizes relevant stack frames for stable fingerprinting.
 * Prefers `inApp` frames; falls back to the top 5 frames if none are marked `inApp`.
 */
export function normalizeStackFrames(stacktrace?: StackFrame[]): string {
  if (!stacktrace || stacktrace.length === 0) {
    return "";
  }

  const inAppFrames = stacktrace.filter((frame) => frame.inApp === true);
  const relevantFrames = (inAppFrames.length > 0 ? inAppFrames : stacktrace).slice(0, 5);

  return relevantFrames
    .map((frame) => {
      const file = (frame.filename ?? "<unknown>").split("?")[0];
      const fn = frame.function ?? "<anonymous>";
      const line = frame.lineno ?? 0;
      return `${file}:${fn}:${line}`;
    })
    .join("|");
}

export function computeFingerprint(
  projectId: string,
  exceptionType: string,
  message: string,
  stacktrace?: StackFrame[],
): string {
  const normalizedMsg = normalizeMessage(message);
  const normalizedFrames = normalizeStackFrames(stacktrace);
  const raw = `${projectId}\n${exceptionType.trim()}\n${normalizedMsg}\n${normalizedFrames}`;
  return crypto.createHash("sha256").update(raw).digest("hex");
}

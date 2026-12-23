import type { EventLevel } from "@prisma/client";

export interface StackFrame {
  filename?: string;
  function?: string;
  lineno?: number;
  colno?: number;
  inApp?: boolean;
}

export interface IngestEventInput {
  eventId?: string;
  level?: EventLevel;
  exceptionType: string;
  message: string;
  stacktrace?: StackFrame[];
  environment?: string;
  release?: string;
  serviceName?: string;
  timestamp?: string;
  tags?: Record<string, string | number | boolean>;
  context?: Record<string, unknown>;
}

export interface ApiKeyContext {
  apiKeyId: string;
  projectId: string;
  environmentId: string | null;
  organizationId: string;
}

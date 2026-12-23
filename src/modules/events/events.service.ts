import crypto from "node:crypto";
import type { Prisma } from "@prisma/client";
import { evaluateAlertRulesForEvent } from "../alert-rules/alert-rules.service.js";
import { computeFingerprint } from "./events.fingerprint.js";
import {
  findEnvironmentIdBySlug,
  findExistingEvent,
  upsertIssueAndCreateEvent,
} from "./events.repository.js";
import { sanitizeContext, sanitizeString } from "./events.sanitizer.js";
import type { ApiKeyContext, IngestEventInput } from "./events.types.js";

export async function ingestEvent(
  apiKeyContext: ApiKeyContext,
  input: IngestEventInput,
) {
  const eventId = input.eventId ?? crypto.randomUUID();

  // Idempotency check: avoid duplicate processing for retried eventIds
  const existing = await findExistingEvent(apiKeyContext.projectId, eventId);
  if (existing) {
    return {
      eventId: existing.eventId,
      id: existing.id,
      issueId: existing.issueId,
      receivedAt: existing.receivedAt,
      deduplicated: true,
    };
  }

  let environmentId = apiKeyContext.environmentId;
  if (!environmentId && input.environment) {
    environmentId = await findEnvironmentIdBySlug(
      apiKeyContext.projectId,
      input.environment,
    );
  }

  const sanitizedMessage = sanitizeString(input.message);
  const sanitizedContext = sanitizeContext(input.context);
  const fingerprint = computeFingerprint(
    apiKeyContext.projectId,
    input.exceptionType,
    sanitizedMessage,
    input.stacktrace,
  );

  const title = `${input.exceptionType}: ${sanitizedMessage}`.slice(0, 255);
  const timestamp = input.timestamp ? new Date(input.timestamp) : new Date();

  const { event, issue } = await upsertIssueAndCreateEvent({
    eventId,
    projectId: apiKeyContext.projectId,
    environmentId,
    fingerprint,
    title,
    level: input.level ?? "ERROR",
    exceptionType: input.exceptionType,
    message: sanitizedMessage,
    stacktrace: input.stacktrace as Prisma.InputJsonValue | undefined,
    release: input.release,
    serviceName: input.serviceName,
    tags: input.tags as Prisma.InputJsonValue | undefined,
    context: sanitizedContext as Prisma.InputJsonValue | undefined,
    timestamp,
  });

  await evaluateAlertRulesForEvent({
    projectId: apiKeyContext.projectId,
    environmentId,
    issueId: issue.id,
    issueTitle: title,
    level: input.level ?? "ERROR",
  });

  await evaluateAlertRulesForEvent({
    projectId: apiKeyContext.projectId,
    environmentId,
    issueId: issue.id,
    issueTitle: title,
    level: input.level ?? "ERROR",
  });

  return {
    id: event.id,
    eventId: event.eventId,
    issueId: issue.id,
    fingerprint: issue.fingerprint,
    receivedAt: event.receivedAt,
    deduplicated: false,
  };
}

import { describe, expect, it } from "vitest";
import { createAlertRuleSchema } from "../src/modules/alert-rules/alert-rules.schema.js";
import {
  addIncidentCommentSchema,
  assignIncidentSchema,
  listIncidentsSchema,
} from "../src/modules/incidents/incidents.schema.js";

describe("Phase 3 — Alert Rules & Incidents Validation", () => {
  it("validates alert rule creation with defaults", () => {
    const parsed = createAlertRuleSchema.body.parse({
      name: "High Checkout Error Rate",
    });

    expect(parsed).toEqual({
      name: "High Checkout Error Rate",
      isActive: true,
      minEvents: 5,
      windowMinutes: 5,
      cooldownMinutes: 15,
      severity: "HIGH",
    });
  });

  it("rejects invalid alert rule thresholds", () => {
    const result = createAlertRuleSchema.body.safeParse({
      name: "Invalid Rule",
      minEvents: 0,
      windowMinutes: 2000,
    });
    expect(result.success).toBe(false);
  });

  it("validates incident list query filters and pagination defaults", () => {
    const parsed = listIncidentsSchema.query.parse({
      status: "TRIGGERED",
      severity: "CRITICAL",
    });
    expect(parsed).toEqual({
      status: "TRIGGERED",
      severity: "CRITICAL",
      page: 1,
      limit: 20,
    });
  });

  it("validates incident assignment and comment payloads", () => {
    const assign = assignIncidentSchema.body.parse({ assigneeId: null });
    expect(assign.assigneeId).toBeNull();

    const comment = addIncidentCommentSchema.body.parse({
      message: "Investigating database connection pool saturation",
    });
    expect(comment.message).toBe("Investigating database connection pool saturation");
  });
});

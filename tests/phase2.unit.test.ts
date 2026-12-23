import { describe, expect, it } from "vitest";
import {
  computeFingerprint,
  normalizeMessage,
  normalizeStackFrames,
} from "../src/modules/events/events.fingerprint.js";
import { sanitizeContext, sanitizeString } from "../src/modules/events/events.sanitizer.js";
import { parseStackTrace } from "../src/sdk/pulseops.js";

describe("Phase 2 — Event Sanitization & Fingerprinting", () => {
  it("redacts sensitive keys recursively in context", () => {
    const sanitized = sanitizeContext({
      headers: {
        authorization: "Bearer secret-jwt-token",
        cookie: "session=abc123",
        "x-custom": "safe-value",
      },
      user: {
        id: "user_1",
        password: "my-password",
      },
      payment: {
        card_number: "4111-1111-1111-1111",
      },
    });

    expect(sanitized).toEqual({
      headers: {
        authorization: "[REDACTED]",
        cookie: "[REDACTED]",
        "x-custom": "safe-value",
      },
      user: {
        id: "user_1",
        password: "[REDACTED]",
      },
      payment: {
        card_number: "[REDACTED]",
      },
    });
  });

  it("redacts Bearer tokens and JWTs in strings", () => {
    const input = "Failed with Bearer abc.def.ghi and eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.sig";
    const output = sanitizeString(input);
    expect(output).not.toContain("abc.def.ghi");
    expect(output).not.toContain("eyJhbGciOiJIUzI1NiJ9");
    expect(output).toContain("[REDACTED]");
  });

  it("normalizes dynamic values in messages so similar errors group together", () => {
    const msg1 = normalizeMessage(
      "Checkout failed for user 550e8400-e29b-41d4-a716-446655440000 at 192.168.1.10 order 12345",
    );
    const msg2 = normalizeMessage(
      "Checkout failed for user 123e4567-e89b-12d3-a456-426614174000 at 10.0.0.5 order 99999",
    );
    expect(msg1).toBe(msg2);
    expect(msg1).toBe("Checkout failed for user <uuid> at <ip> order <num>");
  });

  it("computes identical fingerprints for equivalent errors across different users", () => {
    const frames = [
      { filename: "src/checkout.ts", function: "createOrder", lineno: 42, inApp: true },
      { filename: "node_modules/express/index.js", function: "handle", lineno: 10, inApp: false },
    ];

    const fp1 = computeFingerprint(
      "proj-1",
      "DatabaseTimeoutError",
      "Timeout for user 1001",
      frames,
    );
    const fp2 = computeFingerprint(
      "proj-1",
      "DatabaseTimeoutError",
      "Timeout for user 9999",
      frames,
    );

    expect(fp1).toBe(fp2);
    expect(fp1).toHaveLength(64);
  });

  it("normalizes stack frames preferring inApp frames", () => {
    const normalized = normalizeStackFrames([
      { filename: "node_modules/pkg/a.js", function: "libFn", lineno: 1, inApp: false },
      { filename: "src/app.ts?v=123", function: "handler", lineno: 88, inApp: true },
    ]);
    expect(normalized).toBe("src/app.ts:handler:88");
  });

  it("parses Node.js stack traces into structured frames", () => {
    const stack = [
      "Error: Checkout failed",
      "    at createOrder (C:\\app\\src\\checkout.ts:42:15)",
      "    at Layer.handle (C:\\app\\node_modules\\express\\lib\\router\\layer.js:95:5)",
    ].join("\n");

    const frames = parseStackTrace(stack);
    expect(frames).toHaveLength(2);
    expect(frames[0]).toEqual({
      function: "createOrder",
      filename: "C:\\app\\src\\checkout.ts",
      lineno: 42,
      colno: 15,
      inApp: true,
    });
    expect(frames[1]?.inApp).toBe(false);
  });
});

import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import type { ApiKeyType } from "@prisma/client";
import { env } from "../config/env.js";

export async function hashPassword(password: string): Promise<string> {
  const rounds = env.NODE_ENV === "test" ? 4 : env.BCRYPT_ROUNDS;
  return bcrypt.hash(password, rounds);
}

export async function verifyPassword(
  password: string,
  passwordHash: string,
): Promise<boolean> {
  return bcrypt.compare(password, passwordHash);
}

export function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export function timingSafeEqualHex(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "hex");
  const bufB = Buffer.from(b, "hex");
  if (bufA.length !== bufB.length) {
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

export interface GeneratedApiKey {
  rawKey: string;
  keyPrefix: string;
  keyHash: string;
}

export function generateApiKey(
  type: ApiKeyType,
  environmentSlug?: string | null,
): GeneratedApiKey {
  const typePrefix = type === "INGESTION" ? "pk" : "mk";
  const envTag =
    environmentSlug === "production"
      ? "live"
      : environmentSlug === "staging"
        ? "stg"
        : "test";

  const randomSecret = crypto.randomBytes(24).toString("hex");
  const rawKey = `${typePrefix}_${envTag}_${randomSecret}`;
  // Store a short identifiable prefix for display in UI/tables (never the full secret)
  const keyPrefix = rawKey.slice(0, 16);
  const keyHash = hashToken(rawKey);

  return { rawKey, keyPrefix, keyHash };
}

export function generateSlug(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
}

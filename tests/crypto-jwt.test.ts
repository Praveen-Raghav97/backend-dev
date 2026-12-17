import { describe, expect, it } from "vitest";
import {
  generateApiKey,
  generateSlug,
  hashPassword,
  hashToken,
  timingSafeEqualHex,
  verifyPassword,
} from "../src/lib/crypto.js";
import {
  signAccessToken,
  signRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
} from "../src/lib/jwt.js";

describe("crypto utilities", () => {
  it("hashes and verifies passwords with bcrypt", async () => {
    const hash = await hashPassword("StrongPass1");
    expect(hash).not.toBe("StrongPass1");
    await expect(verifyPassword("StrongPass1", hash)).resolves.toBe(true);
    await expect(verifyPassword("WrongPass1", hash)).resolves.toBe(false);
  });

  it("generates hashed ingestion and management API keys", () => {
    const prodKey = generateApiKey("INGESTION", "production");
    expect(prodKey.rawKey.startsWith("pk_live_")).toBe(true);
    expect(prodKey.keyPrefix).toBe(prodKey.rawKey.slice(0, 16));
    expect(prodKey.keyHash).toBe(hashToken(prodKey.rawKey));
    expect(prodKey.keyHash).not.toBe(prodKey.rawKey);

    const mgmtKey = generateApiKey("MANAGEMENT", "staging");
    expect(mgmtKey.rawKey.startsWith("mk_stg_")).toBe(true);
  });

  it("performs timing-safe hex comparison and slug generation", () => {
    const digest = hashToken("sample-token");
    expect(timingSafeEqualHex(digest, digest)).toBe(true);
    expect(timingSafeEqualHex(digest, hashToken("other"))).toBe(false);
    expect(generateSlug("  Checkout API v2! ")).toBe("checkout-api-v2");
  });
});

describe("jwt utilities", () => {
  it("signs and verifies access and refresh tokens", () => {
    const access = signAccessToken({
      id: "11111111-1111-4111-8111-111111111111",
      email: "dev@pulseops.io",
      name: "Dev",
    });
    const decodedAccess = verifyAccessToken(access);
    expect(decodedAccess.sub).toBe("11111111-1111-4111-8111-111111111111");
    expect(decodedAccess.email).toBe("dev@pulseops.io");

    const refresh = signRefreshToken(
      "11111111-1111-4111-8111-111111111111",
      "22222222-2222-4222-8222-222222222222",
    );
    const decodedRefresh = verifyRefreshToken(refresh);
    expect(decodedRefresh.jti).toBe("22222222-2222-4222-8222-222222222222");
  });

  it("rejects access token used as refresh token", () => {
    const access = signAccessToken({
      id: "11111111-1111-4111-8111-111111111111",
      email: "dev@pulseops.io",
      name: "Dev",
    });
    expect(() => verifyRefreshToken(access)).toThrow();
  });
});

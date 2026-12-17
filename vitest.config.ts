import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    env: {
      NODE_ENV: "test",
      LOG_LEVEL: "silent",
      JWT_ACCESS_SECRET: "test-pulseops-access-secret-key-at-least-32-chars",
      JWT_REFRESH_SECRET: "test-pulseops-refresh-secret-key-at-least-32-chars",
      DATABASE_URL: "postgresql://pulseops:pulseops@localhost:5432/pulseops_test",
    },
  },
});

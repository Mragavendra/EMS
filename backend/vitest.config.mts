import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    setupFiles: ["./tests/setup.ts"],
    env: {
      NODE_ENV: "test",
      JWT_SECRET: "test-secret-that-is-long-enough-for-hs256-signing",
      MONGODB_URI: "mongodb://placeholder",
      FRONTEND_URL: "http://localhost:3000",
      COMPANY_TIMEZONE: "Asia/Kolkata",
    },
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 180_000,
  },
});

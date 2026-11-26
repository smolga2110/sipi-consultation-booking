import { existsSync } from "node:fs";
import { loadEnvFile } from "node:process";
import { defineConfig } from "vitest/config";

for (const file of [".env.test.local", ".env"]) {
  if (existsSync(file)) loadEnvFile(file);
}
export default defineConfig({ test: { include: ["tests/**/*.test.ts"] } });

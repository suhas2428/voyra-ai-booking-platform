import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const root = fileURLToPath(new URL(".", import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      // "server-only" throws outside Next.js, so tests use an empty module.
      "server-only": `${root}tests/support/server-only.ts`,
      "@": root.replace(/\/$/, ""),
    },
  },
  test: {
    projects: [
      { extends: true, test: { name: "unit", include: ["tests/unit/**/*.test.ts"] } },
      {
        extends: true,
        test: {
          name: "integration", include: ["tests/integration/**/*.test.ts"],
          setupFiles: ["tests/support/load-env.ts"], testTimeout: 20_000,
        },
      },
    ],
  },
});

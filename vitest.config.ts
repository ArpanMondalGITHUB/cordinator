import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

export default defineConfig({
  test: {
    // Run tests in plain Node.js (no browser), because we test server code
    environment: "node",
    // Only look for tests inside the "tests" folder
    include: ["tests/**/*.test.ts"],
  },
  resolve: {
    alias: {
      // "@/lib/assignment" means "<project folder>/lib/assignment"
      "@": fileURLToPath(new URL("./", import.meta.url)),
    },
  },
});
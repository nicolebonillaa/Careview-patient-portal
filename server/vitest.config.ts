import { defineConfig } from "vitest/config";
import { TEST_ENV } from "./test/env.js";

export default defineConfig({
  test: {
    environment: "node",
    globalSetup: ["./test/globalSetup.ts"],
    setupFiles: ["./test/setup.ts"],
    fileParallelism: false, // test files share one database
    env: TEST_ENV,
  },
});
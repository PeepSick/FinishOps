import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  resolve: {
    // Mirrors tsconfig.json's "@/*" -> "./src/*" path mapping. Next.js
    // resolves this itself at build time, but Vitest does not — without
    // this alias any test importing a module that uses "@/..." internally
    // (e.g. src/lib/security/store.ts -> "@/db") fails to even load.
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  test: {
    environment: "node",
    globals: true,
    include: ["tests/**/*.test.ts"],
    // Fixture repositories under tests/fixtures are sample projects scanned by
    // tests; their own *.test.* files are data, not FinishOps test suites.
    exclude: ["tests/fixtures/**"],
    // Real-DB integration tests (release-db-integration, security-resolve-db-integration)
    // share one external Postgres (TEST_DATABASE_URL) and TRUNCATE it in
    // beforeAll/beforeEach. Running test files in parallel workers races
    // those resets/inserts against each other and produces flaky FK errors
    // ("violates foreign key constraint") — observed directly once a second
    // DB-touching test file existed. Sequential file execution is the honest
    // fix; the full suite still finishes in single-digit seconds.
    fileParallelism: false,
    coverage: {
      provider: "v8",
      reporter: ["text", "json", "html", "lcov"],
    },
  },
});

import "dotenv/config";
import { defineConfig } from "drizzle-kit";

// Single source of truth: DATABASE_URL from the environment (.env).
// No hardcoded credentials - the old postgres:postgres default is gone.
export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema.ts",
  dbCredentials: {
    url: process.env.DATABASE_URL ?? "",
  },
});

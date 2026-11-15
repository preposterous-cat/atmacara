import { config } from "dotenv";
import { defineConfig } from "prisma/config";

// The Prisma CLI does not read Next.js env files automatically, and plain
// `dotenv/config` only loads `.env`. Load `.env.local` first (real local
// secrets) and fall back to `.env`; without `override`, the first file that
// defines a key wins.
config({ path: [".env.local", ".env"], quiet: true });

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    // Prisma Migrate/introspection must use the DIRECT (non-pooled) connection.
    // Runtime queries use DATABASE_URL (Supavisor transaction pooler) via
    // @prisma/adapter-pg — see .env.example.
    url: process.env.DIRECT_URL ?? process.env.DATABASE_URL ?? "",
  },
});

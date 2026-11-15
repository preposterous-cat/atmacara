import "server-only";

import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/lib/generated/prisma/client";

/**
 * Prisma 7 runs on the JavaScript driver adapter (`pg`), not the Rust engine.
 * That means this file must only be imported from the Node.js runtime
 * (Server Components, Server Actions, Route Handlers, workers). It must never
 * be imported from `proxy.ts` or a Client Component.
 *
 * Connection strategy:
 * - `DATABASE_URL` points to Supavisor's TRANSACTION pooler (port 6543).
 * - Keep the per-instance pool small in serverless; Supavisor multiplexes.
 * - Prisma Migrate uses `DIRECT_URL` (port 5432) via prisma.config.ts.
 *
 * Initialization is lazy: importing this module must not require database
 * credentials (otherwise `next build` fails while collecting page data).
 */
const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

let prismaClient: PrismaClient | undefined = globalForPrisma.prisma;

function getPrismaClient(): PrismaClient {
  if (prismaClient) return prismaClient;

  const connectionString = process.env.DATABASE_URL;

  if (!connectionString) {
    throw new Error(
      "DATABASE_URL is not set. Copy .env.example to .env.local and configure Supabase.",
    );
  }

  const adapter = new PrismaPg({
    connectionString,
    // One connection per serverless instance is usually enough because
    // Supavisor does the real pooling. Raise only for long-lived Node servers.
    max: Number(process.env.DATABASE_POOL_MAX ?? 3),
  });

  prismaClient = new PrismaClient({
    adapter,
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });

  // Prevent hot-reload from creating a new pg Pool on every module refresh.
  if (process.env.NODE_ENV !== "production") {
    globalForPrisma.prisma = prismaClient;
  }

  return prismaClient;
}

/**
 * Lazy proxy so `prisma.user.findMany()` initializes the pool on first use.
 * Function-valued properties (e.g. `$transaction`) are bound to the real
 * client; model delegates work normally through property access.
 */
export const prisma = new Proxy({} as PrismaClient, {
  get(_target, property, receiver) {
    const client = getPrismaClient();
    const value = Reflect.get(client, property, receiver);
    return typeof value === "function" ? value.bind(client) : value;
  },
});

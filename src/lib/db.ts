import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
const globalDb = globalThis as unknown as { prisma?: PrismaClient };
export const db =
  globalDb.prisma ??
  new PrismaClient({
    // Keep timestamp columns, database defaults, triggers and raw clocks in UTC.
    adapter: new PrismaPg({
      connectionString: process.env.DATABASE_URL,
      options: "-c timezone=UTC",
    }),
  });
if (process.env.NODE_ENV !== "production") globalDb.prisma = db;

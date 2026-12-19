import { PrismaClient } from "@/lib/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { getDatabaseConnectionString } from "@/lib/db-error";

const globalForPrisma = globalThis as unknown as { prisma: PrismaClient | undefined };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    adapter: new PrismaPg({
      connectionString: getDatabaseConnectionString(),
      max: 5,
      connectionTimeoutMillis: 8000,
    }),
  });

globalForPrisma.prisma = prisma;


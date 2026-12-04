import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prismaV2: PrismaClient | undefined;
  pmsPrisma: PrismaClient | undefined;
  pmsPrismaUrl: string | undefined;
};

export const prisma =
  globalForPrisma.prismaV2 ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prismaV2 = prisma;

/**
 * PrismaClient untuk membaca database PMS (TerraPrime) apabila terpisah dari DATABASE_URL.
 * Jika PMS_DATABASE_URL tidak diset, otomatis fallback ke `prisma` (1 DB dengan schema terpisah).
 */
export function getPmsPrisma(): PrismaClient {
  const pmsUrl = process.env.PMS_DATABASE_URL?.trim();
  if (!pmsUrl) return prisma;

  if (globalForPrisma.pmsPrisma && globalForPrisma.pmsPrismaUrl === pmsUrl) {
    return globalForPrisma.pmsPrisma;
  }

  const client = new PrismaClient({
    datasources: {
      db: {
        url: pmsUrl,
      },
    },
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

  globalForPrisma.pmsPrisma = client;
  globalForPrisma.pmsPrismaUrl = pmsUrl;
  return client;
}

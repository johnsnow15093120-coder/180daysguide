import { PrismaClient } from "../generated/client";

export * from "../generated/client";

declare global {
  // eslint-disable-next-line no-var
  var __mailpilotPrisma: PrismaClient | undefined;
}

export function createPrismaClient() {
  return new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });
}

export const prisma: PrismaClient = globalThis.__mailpilotPrisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalThis.__mailpilotPrisma = prisma;
}

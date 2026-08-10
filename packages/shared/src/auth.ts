import bcrypt from "bcryptjs";
import { randomBytes, createHash } from "node:crypto";
import type { PrismaClient } from "@mailpilot/database";

const SESSION_DURATION_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function generateSessionToken(): string {
  return randomBytes(32).toString("hex");
}

export function hashSessionToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export async function createSession(
  db: PrismaClient,
  userId: string,
  meta?: { userAgent?: string; ipAddress?: string },
): Promise<{ token: string; expiresAt: Date }> {
  const token = generateSessionToken();
  const expiresAt = new Date(Date.now() + SESSION_DURATION_MS);
  await db.session.create({
    data: {
      id: hashSessionToken(token),
      userId,
      expiresAt,
      userAgent: meta?.userAgent,
      ipAddress: meta?.ipAddress,
    },
  });
  return { token, expiresAt };
}

export async function getSessionUser(db: PrismaClient, token: string | undefined | null) {
  if (!token) return null;
  const session = await db.session.findUnique({
    where: { id: hashSessionToken(token) },
    include: { user: true },
  });
  if (!session || session.expiresAt < new Date()) return null;
  return session.user;
}

export async function revokeSession(db: PrismaClient, token: string): Promise<void> {
  await db.session.deleteMany({ where: { id: hashSessionToken(token) } });
}

export const SESSION_COOKIE_NAME = "mailpilot_session";
export const SESSION_MAX_AGE_SECONDS = SESSION_DURATION_MS / 1000;

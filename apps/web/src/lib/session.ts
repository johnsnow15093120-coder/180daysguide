import "server-only";
import { cookies } from "next/headers";
import { prisma } from "@mailpilot/database";
import {
  SESSION_COOKIE_NAME,
  SESSION_MAX_AGE_SECONDS,
  createSession,
  getSessionUser,
  revokeSession,
} from "@mailpilot/shared";
import { getPrimaryWorkspace } from "@mailpilot/shared";

export async function getCurrentUser() {
  const token = cookies().get(SESSION_COOKIE_NAME)?.value;
  return getSessionUser(prisma, token);
}

export async function getCurrentUserAndWorkspace() {
  const user = await getCurrentUser();
  if (!user) return { user: null, workspace: null };
  const workspace = await getPrimaryWorkspace(prisma, user.id);
  return { user, workspace };
}

export async function startSession(userId: string, meta?: { userAgent?: string; ipAddress?: string }) {
  const { token, expiresAt } = await createSession(prisma, userId, meta);
  cookies().set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
    expires: expiresAt,
  });
}

export async function endSession() {
  const token = cookies().get(SESSION_COOKIE_NAME)?.value;
  if (token) {
    await revokeSession(prisma, token);
  }
  cookies().delete(SESSION_COOKIE_NAME);
}

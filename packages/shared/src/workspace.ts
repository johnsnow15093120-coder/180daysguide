import type { PrismaClient } from "@mailpilot/database";

export class ForbiddenError extends Error {
  constructor(message = "Forbidden") {
    super(message);
    this.name = "ForbiddenError";
  }
}

/**
 * Verifies the given user is a member of the given workspace. Never trust a
 * client-supplied workspaceId without this check — every API route must call it.
 */
export async function assertWorkspaceMember(
  db: PrismaClient,
  userId: string,
  workspaceId: string,
): Promise<void> {
  const membership = await db.workspaceMember.findUnique({
    where: { workspaceId_userId: { workspaceId, userId } },
  });
  if (!membership) {
    throw new ForbiddenError("You do not have access to this workspace.");
  }
}

export async function getPrimaryWorkspace(db: PrismaClient, userId: string) {
  const membership = await db.workspaceMember.findFirst({
    where: { userId },
    include: { workspace: true },
    orderBy: { createdAt: "asc" },
  });
  return membership?.workspace ?? null;
}

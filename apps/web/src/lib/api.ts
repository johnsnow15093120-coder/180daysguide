import "server-only";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@mailpilot/database";
import { SESSION_COOKIE_NAME, getSessionUser, assertWorkspaceMember, ForbiddenError, logger } from "@mailpilot/shared";
import { ZodError } from "zod";

const log = logger.child({ module: "api" });

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export type AuthContext = {
  user: { id: string; email: string; name: string };
  workspaceId: string;
};

/**
 * Resolves the authenticated user + workspace for an API request, enforcing that the
 * requested workspaceId (if provided) belongs to the user. Never trusts a client-supplied
 * workspaceId without this membership check.
 */
export async function requireAuthContext(req: NextRequest, workspaceId?: string): Promise<AuthContext> {
  const token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  const user = await getSessionUser(prisma, token);
  if (!user) throw new ApiError(401, "Authentication required");

  let resolvedWorkspaceId = workspaceId;
  if (!resolvedWorkspaceId) {
    const membership = await prisma.workspaceMember.findFirst({ where: { userId: user.id } });
    if (!membership) throw new ApiError(403, "No workspace access");
    resolvedWorkspaceId = membership.workspaceId;
  } else {
    await assertWorkspaceMember(prisma, user.id, resolvedWorkspaceId);
  }

  return { user: { id: user.id, email: user.email, name: user.name }, workspaceId: resolvedWorkspaceId };
}

export function handleApiError(error: unknown): NextResponse {
  // Next.js throws this internally (from cookies()/headers()) to signal a route must be
  // rendered dynamically. It must propagate uncaught, or Next may statically render an
  // auth-dependent route instead of always executing it per-request.
  if (error && typeof error === "object" && (error as { digest?: string }).digest === "DYNAMIC_SERVER_USAGE") {
    throw error;
  }
  if (error instanceof ApiError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  if (error instanceof ForbiddenError) {
    return NextResponse.json({ error: error.message }, { status: 403 });
  }
  if (error instanceof ZodError) {
    const summary = error.issues
      .map((issue) => `${issue.path.join(".") || "value"}: ${issue.message}`)
      .join("; ");
    return NextResponse.json({ error: summary || "Invalid request", issues: error.issues }, { status: 400 });
  }
  log.error({ err: error }, "Unhandled API error");
  const message = error instanceof Error ? error.message : "Internal server error";
  return NextResponse.json({ error: "Something went wrong. Please try again.", detail: process.env.NODE_ENV !== "production" ? message : undefined }, { status: 500 });
}

export function jsonOk(data: unknown, init?: number | ResponseInit) {
  return NextResponse.json(data, typeof init === "number" ? { status: init } : init);
}

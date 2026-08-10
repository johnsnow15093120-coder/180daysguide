import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@mailpilot/database";
import { verifyPassword, checkRateLimit, recordAuditLog, AuditActions } from "@mailpilot/shared";
import { startSession } from "@/lib/session";
import { handleApiError } from "@/lib/api";

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export async function POST(req: NextRequest) {
  try {
    const body = loginSchema.parse(await req.json());
    const email = body.email.trim().toLowerCase();

    const ip = req.headers.get("x-forwarded-for") ?? "unknown";
    const rateLimit = await checkRateLimit(`login:${ip}:${email}`, 10, 15 * 60).catch(() => ({ allowed: true }));
    if (!rateLimit.allowed) {
      return NextResponse.json(
        { error: "Too many login attempts. Please try again in a few minutes." },
        { status: 429 },
      );
    }

    const user = await prisma.user.findUnique({ where: { email } });
    const genericError = NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
    if (!user) return genericError;

    const valid = await verifyPassword(body.password, user.passwordHash);
    if (!valid) return genericError;

    await startSession(user.id, {
      userAgent: req.headers.get("user-agent") ?? undefined,
      ipAddress: ip,
    });

    const membership = await prisma.workspaceMember.findFirst({ where: { userId: user.id } });
    if (membership) {
      await recordAuditLog(prisma, {
        workspaceId: membership.workspaceId,
        userId: user.id,
        action: AuditActions.USER_LOGIN,
        entityType: "User",
        entityId: user.id,
      });
    }

    return NextResponse.json({ user: { id: user.id, email: user.email, name: user.name } });
  } catch (error) {
    return handleApiError(error);
  }
}

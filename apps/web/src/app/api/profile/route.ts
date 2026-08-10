import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@mailpilot/database";
import { hashPassword, verifyPassword } from "@mailpilot/shared";
import { requireAuthContext, handleApiError, ApiError } from "@/lib/api";

const updateSchema = z.object({
  name: z.string().min(1).max(120).optional(),
  currentPassword: z.string().optional(),
  newPassword: z.string().min(8).optional(),
});

export async function PATCH(req: NextRequest) {
  try {
    const { user } = await requireAuthContext(req);
    const body = updateSchema.parse(await req.json());

    const data: Record<string, unknown> = {};
    if (body.name) data.name = body.name;

    if (body.newPassword) {
      if (!body.currentPassword) throw new ApiError(400, "Current password is required to set a new password");
      const dbUser = await prisma.user.findUnique({ where: { id: user.id } });
      if (!dbUser || !(await verifyPassword(body.currentPassword, dbUser.passwordHash))) {
        throw new ApiError(401, "Current password is incorrect");
      }
      data.passwordHash = await hashPassword(body.newPassword);
    }

    const updated = await prisma.user.update({ where: { id: user.id }, data });
    return NextResponse.json({ user: { id: updated.id, name: updated.name, email: updated.email } });
  } catch (error) {
    return handleApiError(error);
  }
}

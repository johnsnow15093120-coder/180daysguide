import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@mailpilot/database";
import { suppressEmail } from "@mailpilot/shared";
import { requireAuthContext, handleApiError } from "@/lib/api";

const bulkSchema = z.object({
  ids: z.array(z.string().uuid()).min(1),
  action: z.enum(["delete", "addTag", "removeTag", "setStatus", "suppress"]),
  tag: z.string().optional(),
  status: z.string().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const { workspaceId } = await requireAuthContext(req);
    const body = bulkSchema.parse(await req.json());

    const leads = await prisma.lead.findMany({ where: { id: { in: body.ids }, workspaceId } });
    const ids = leads.map((l) => l.id);

    if (body.action === "delete") {
      await prisma.lead.deleteMany({ where: { id: { in: ids } } });
    } else if (body.action === "addTag" && body.tag) {
      for (const lead of leads) {
        await prisma.lead.update({
          where: { id: lead.id },
          data: { tags: Array.from(new Set([...lead.tags, body.tag])) },
        });
      }
    } else if (body.action === "removeTag" && body.tag) {
      for (const lead of leads) {
        await prisma.lead.update({
          where: { id: lead.id },
          data: { tags: lead.tags.filter((t) => t !== body.tag) },
        });
      }
    } else if (body.action === "setStatus" && body.status) {
      await prisma.lead.updateMany({ where: { id: { in: ids } }, data: { status: body.status as any } });
    } else if (body.action === "suppress") {
      for (const lead of leads) {
        await suppressEmail(prisma, { workspaceId, email: lead.email, reason: "MANUAL", source: "Bulk action" });
      }
    }

    return NextResponse.json({ success: true, affected: ids.length });
  } catch (error) {
    return handleApiError(error);
  }
}

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@mailpilot/database";
import { normalizeEmail, recordAuditLog, AuditActions } from "@mailpilot/shared";
import { requireAuthContext, handleApiError } from "@/lib/api";

const rowSchema = z.object({
  firstName: z.string().optional(),
  lastName: z.string().optional(),
  email: z.string(),
  company: z.string().optional(),
  jobTitle: z.string().optional(),
  website: z.string().optional(),
  linkedinUrl: z.string().optional(),
  industry: z.string().optional(),
  location: z.string().optional(),
  notes: z.string().optional(),
  source: z.string().optional(),
});

const importSchema = z.object({
  rows: z.array(rowSchema).max(20000),
  tags: z.array(z.string()).optional(),
});

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(req: NextRequest) {
  try {
    const { workspaceId, user } = await requireAuthContext(req);
    const body = importSchema.parse(await req.json());

    let created = 0;
    let skippedDuplicate = 0;
    let skippedInvalid = 0;
    const seenInBatch = new Set<string>();

    for (const row of body.rows) {
      const email = normalizeEmail(row.email || "");
      if (!email || !EMAIL_RE.test(email)) {
        skippedInvalid += 1;
        continue;
      }
      if (seenInBatch.has(email)) {
        skippedDuplicate += 1;
        continue;
      }
      seenInBatch.add(email);

      const existing = await prisma.lead.findUnique({ where: { workspaceId_email: { workspaceId, email } } });
      if (existing) {
        skippedDuplicate += 1;
        continue;
      }

      await prisma.lead.create({
        data: {
          workspaceId,
          email,
          firstName: row.firstName,
          lastName: row.lastName,
          company: row.company,
          jobTitle: row.jobTitle,
          website: row.website,
          linkedinUrl: row.linkedinUrl,
          industry: row.industry,
          location: row.location,
          notes: row.notes,
          source: row.source || "CSV Import",
          tags: body.tags ?? [],
        },
      });
      created += 1;
    }

    await recordAuditLog(prisma, {
      workspaceId,
      userId: user.id,
      action: AuditActions.LEAD_IMPORTED,
      entityType: "Lead",
      metadata: { created, skippedDuplicate, skippedInvalid },
    });

    return NextResponse.json({ created, skippedDuplicate, skippedInvalid });
  } catch (error) {
    return handleApiError(error);
  }
}

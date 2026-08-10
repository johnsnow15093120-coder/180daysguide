import { NextRequest } from "next/server";
import Papa from "papaparse";
import { prisma } from "@mailpilot/database";
import { requireAuthContext, handleApiError } from "@/lib/api";

export async function GET(req: NextRequest) {
  try {
    const { workspaceId } = await requireAuthContext(req);
    const leads = await prisma.lead.findMany({ where: { workspaceId }, orderBy: { createdAt: "desc" } });

    const rows = leads.map((l) => ({
      first_name: l.firstName ?? "",
      last_name: l.lastName ?? "",
      email: l.email,
      company: l.company ?? "",
      job_title: l.jobTitle ?? "",
      website: l.website ?? "",
      linkedin_url: l.linkedinUrl ?? "",
      industry: l.industry ?? "",
      location: l.location ?? "",
      status: l.status,
      tags: l.tags.join(";"),
      source: l.source ?? "",
      notes: l.notes ?? "",
    }));

    const csv = Papa.unparse(rows);

    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv",
        "Content-Disposition": `attachment; filename="mailpilot-leads-${new Date().toISOString().slice(0, 10)}.csv"`,
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}

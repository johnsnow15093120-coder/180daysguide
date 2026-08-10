import Link from "next/link";
import { Megaphone } from "lucide-react";
import { prisma } from "@mailpilot/database";
import { getCurrentUserAndWorkspace } from "@/lib/session";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/layout/empty-state";
import { Card, CardContent } from "@/components/ui/card";
import { StatusBadge } from "@/components/status-badge";
import { CampaignFormDialog } from "@/components/campaigns/campaign-form-dialog";
import { CampaignActions } from "@/components/campaigns/campaign-actions";

export default async function CampaignsPage() {
  const { workspace } = await getCurrentUserAndWorkspace();
  const campaigns = await prisma.campaign.findMany({
    where: { workspaceId: workspace!.id },
    include: {
      mailbox: { select: { name: true } },
      sequence: { select: { name: true } },
      _count: { select: { campaignLeads: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  const withStats = await Promise.all(
    campaigns.map(async (c) => {
      const sent = await prisma.emailMessage.count({ where: { campaignId: c.id, direction: "OUTBOUND", status: "SENT" } });
      const replies = await prisma.campaignLead.count({ where: { campaignId: c.id, status: "REPLIED" } });
      return { ...c, sent, replies };
    }),
  );

  return (
    <div>
      <PageHeader title="Campaigns" description="Outbound sequences running against your lead audience." actions={<CampaignFormDialog />} />

      {campaigns.length === 0 ? (
        <EmptyState icon={Megaphone} title="No campaigns yet" description="Create a campaign to start sending a sequence to your leads." action={<CampaignFormDialog />} />
      ) : (
        <div className="space-y-3">
          {withStats.map((c) => (
            <Card key={c.id} className="glass-panel-hover">
              <CardContent className="flex flex-wrap items-center gap-4 p-5">
                <div className="min-w-0 flex-1">
                  <Link href={`/campaigns/${c.id}`} className="font-medium hover:text-primary">{c.name}</Link>
                  <p className="text-xs text-muted-foreground">{c.sequence.name} · {c.mailbox.name} · {c._count.campaignLeads} leads</p>
                </div>
                <div className="flex items-center gap-6 text-sm">
                  <div className="text-center">
                    <p className="font-semibold">{c.sent}</p>
                    <p className="text-xs text-muted-foreground">sent</p>
                  </div>
                  <div className="text-center">
                    <p className="font-semibold">{c.replies}</p>
                    <p className="text-xs text-muted-foreground">replies</p>
                  </div>
                </div>
                <StatusBadge status={c.status} />
                <CampaignActions campaign={c} />
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

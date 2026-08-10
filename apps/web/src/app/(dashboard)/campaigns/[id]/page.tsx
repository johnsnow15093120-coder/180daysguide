import { notFound } from "next/navigation";
import { prisma } from "@mailpilot/database";
import { getCurrentUserAndWorkspace } from "@/lib/session";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { StatusBadge } from "@/components/status-badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { CampaignActions } from "@/components/campaigns/campaign-actions";
import { ApprovalQueue } from "@/components/campaigns/approval-queue";

export default async function CampaignDetailPage({ params }: { params: { id: string } }) {
  const { workspace } = await getCurrentUserAndWorkspace();
  const campaign = await prisma.campaign.findFirst({
    where: { id: params.id, workspaceId: workspace!.id },
    include: {
      mailbox: true,
      sequence: { include: { steps: { orderBy: { stepIndex: "asc" } } } },
      campaignLeads: { include: { lead: true }, orderBy: { createdAt: "desc" } },
    },
  });
  if (!campaign) notFound();

  const [sent, replies, positiveReplies, bounces] = await Promise.all([
    prisma.emailMessage.count({ where: { campaignId: campaign.id, direction: "OUTBOUND", status: "SENT" } }),
    prisma.campaignLead.count({ where: { campaignId: campaign.id, status: "REPLIED" } }),
    prisma.emailMessage.count({ where: { campaignId: campaign.id, classification: { in: ["INTERESTED", "POSITIVE"] } } }),
    prisma.emailMessage.count({ where: { campaignId: campaign.id, isBounce: true } }),
  ]);

  const stats = [
    { label: "Audience", value: campaign.campaignLeads.length },
    { label: "Sent", value: sent },
    { label: "Replies", value: replies },
    { label: "Positive replies", value: positiveReplies },
    { label: "Bounces", value: bounces },
  ];

  return (
    <div>
      <PageHeader
        title={campaign.name}
        description={campaign.description || undefined}
        actions={<CampaignActions campaign={campaign} size="default" />}
      />

      <div className="mb-6 flex flex-wrap items-center gap-3">
        <StatusBadge status={campaign.status} />
        <span className="text-xs text-muted-foreground">
          {campaign.mailbox.name} · {campaign.sequence.name} · {campaign.approvalMode} mode
        </span>
      </div>

      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-5">
        {stats.map((s) => (
          <Card key={s.label}>
            <CardContent className="p-4">
              <p className="text-2xl font-semibold">{s.value.toLocaleString()}</p>
              <p className="text-xs text-muted-foreground">{s.label}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Tabs defaultValue="approval">
        <TabsList>
          <TabsTrigger value="approval">Approval queue</TabsTrigger>
          <TabsTrigger value="audience">Audience ({campaign.campaignLeads.length})</TabsTrigger>
          <TabsTrigger value="sequence">Sequence</TabsTrigger>
        </TabsList>

        <TabsContent value="approval">
          <ApprovalQueue campaignId={campaign.id} />
        </TabsContent>

        <TabsContent value="audience">
          <div className="glass-panel rounded-xl">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Lead</TableHead>
                  <TableHead>Sequence status</TableHead>
                  <TableHead>Current step</TableHead>
                  <TableHead>Next send</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {campaign.campaignLeads.map((cl) => (
                  <TableRow key={cl.id}>
                    <TableCell>
                      <p className="font-medium">{[cl.lead.firstName, cl.lead.lastName].filter(Boolean).join(" ") || cl.lead.email}</p>
                      <p className="text-xs text-muted-foreground">{cl.lead.email}</p>
                    </TableCell>
                    <TableCell><StatusBadge status={cl.status} /></TableCell>
                    <TableCell>{cl.currentStep + 1} / {campaign.sequence.steps.length}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {cl.nextSendAt ? new Date(cl.nextSendAt).toLocaleString() : "—"}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </TabsContent>

        <TabsContent value="sequence">
          <div className="space-y-3">
            {campaign.sequence.steps.map((step, i) => (
              <Card key={step.id}>
                <CardContent className="p-4">
                  <p className="text-sm font-medium">{i + 1}. {step.name} {i > 0 && <span className="font-normal text-muted-foreground">— wait {step.delayDays}d {step.delayHours}h</span>}</p>
                  <p className="mt-1 text-sm text-foreground/80">{step.subject}</p>
                  <p className="mt-1 whitespace-pre-wrap text-xs text-muted-foreground">{step.body}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}

"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Send, Inbox as InboxIcon, ThumbsUp, ThumbsDown, AlertTriangle, XCircle,
  Megaphone, Clock, UserMinus, Activity,
} from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { StatCard } from "@/components/stat-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/status-badge";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/layout/empty-state";
import { SendingActivityChart } from "@/components/charts/sending-activity-chart";
import { ReplyRateChart } from "@/components/charts/reply-rate-chart";
import { relativeTime, formatDateTime } from "@/lib/utils";

export default function DashboardPage() {
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    fetch("/api/analytics/dashboard").then((r) => r.json()).then(setData);
  }, []);

  if (!data) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-64" />
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-24 w-full" />)}
        </div>
      </div>
    );
  }

  return (
    <div>
      <PageHeader title="Dashboard" description="Live view of your outreach performance and system status." />

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <StatCard label="Sent today" value={data.sentToday} icon={Send} />
        <StatCard label="Remaining today" value={data.remainingToday} icon={Clock} />
        <StatCard label="Replies" value={data.repliesTotal} icon={InboxIcon} />
        <StatCard label="Positive replies" value={data.positiveReplies} icon={ThumbsUp} accent="success" />
        <StatCard label="Negative replies" value={data.negativeReplies} icon={ThumbsDown} accent="warning" />
        <StatCard label="Bounces" value={data.bounces} icon={AlertTriangle} accent="destructive" />
        <StatCard label="Failed emails" value={data.failedEmails} icon={XCircle} accent="destructive" />
        <StatCard label="Active campaigns" value={data.activeCampaigns} icon={Megaphone} />
        <StatCard label="Scheduled" value={data.scheduledEmails} icon={Clock} />
        <StatCard label="Unsubscribes" value={data.unsubscribes} icon={UserMinus} />
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Sending activity (14 days)</CardTitle></CardHeader>
          <CardContent><SendingActivityChart data={data.sendingActivity} /></CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Reply activity (14 days)</CardTitle></CardHeader>
          <CardContent><ReplyRateChart data={data.replyActivity} /></CardContent>
        </Card>
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader><CardTitle>Campaign performance</CardTitle></CardHeader>
          <CardContent>
            {data.campaignPerformance.length === 0 ? (
              <EmptyState icon={Megaphone} title="No campaigns yet" description="Create a campaign to see performance here." />
            ) : (
              <div className="space-y-3">
                {data.campaignPerformance.map((c: any) => (
                  <div key={c.id} className="flex items-center justify-between gap-3 rounded-lg border border-white/[0.06] p-3">
                    <div className="min-w-0 flex-1">
                      <Link href={`/campaigns/${c.id}`} className="truncate text-sm font-medium hover:text-primary">{c.name}</Link>
                      <p className="text-xs text-muted-foreground">{c.sent} sent · {c.replies} replies · {c.replyRate}% reply rate</p>
                    </div>
                    <StatusBadge status={c.status} />
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><Activity className="h-4 w-4" />Recent activity</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {data.recentAudit.length === 0 ? (
              <p className="text-sm text-muted-foreground">No activity yet.</p>
            ) : (
              data.recentAudit.map((a: any) => (
                <div key={a.id} className="text-xs">
                  <p className="text-foreground/90">{a.action.replace(/_/g, " ").toLowerCase()}</p>
                  <p className="text-muted-foreground">{relativeTime(a.createdAt)}</p>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Upcoming sends</CardTitle></CardHeader>
          <CardContent>
            {data.upcomingSends.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nothing scheduled right now.</p>
            ) : (
              <div className="space-y-2">
                {data.upcomingSends.map((m: any) => (
                  <div key={m.id} className="flex items-center justify-between text-sm">
                    <span className="truncate">{m.subject} → {m.toAddress}</span>
                    <span className="shrink-0 text-xs text-muted-foreground">{formatDateTime(m.scheduledAt)}</span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Mailbox health</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {data.mailboxHealth.map((m: any) => (
              <div key={m.id} className="flex items-center justify-between text-sm">
                <span>{m.name}</span>
                <StatusBadge status={m.status} />
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

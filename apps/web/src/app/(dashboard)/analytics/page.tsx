"use client";
import { useEffect, useState } from "react";
import { BarChart3, Sparkles } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyState } from "@/components/layout/empty-state";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/components/ui/use-toast";

export default function AnalyticsPage() {
  const { toast } = useToast();
  const [campaigns, setCampaigns] = useState<any[]>([]);
  const [selected, setSelected] = useState("");
  const [steps, setSteps] = useState<any[]>([]);
  const [analysis, setAnalysis] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);

  useEffect(() => {
    fetch("/api/campaigns").then((r) => r.json()).then((d) => {
      setCampaigns(d.campaigns ?? []);
      if (d.campaigns?.length) setSelected(d.campaigns[0].id);
    });
  }, []);

  useEffect(() => {
    if (!selected) return;
    setAnalysis(null);
    fetch(`/api/analytics/sequence-steps?campaignId=${selected}`).then((r) => r.json()).then((d) => setSteps(d.steps ?? []));
  }, [selected]);

  async function runAnalysis() {
    if (!selected) return;
    setAnalyzing(true);
    try {
      const res = await fetch("/api/ai/analyze-campaign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ campaignId: selected }),
      });
      const data = await res.json();
      if (res.ok) setAnalysis(data.analysis);
      else toast({ variant: "destructive", title: "Analysis failed", description: data.error });
    } finally {
      setAnalyzing(false);
    }
  }

  return (
    <div>
      <PageHeader title="Analytics" description="Campaign and sequence-level performance across your workspace." />

      {campaigns.length === 0 ? (
        <EmptyState icon={BarChart3} title="No data yet" description="Analytics will populate once you launch your first campaign." />
      ) : (
        <>
          <Card className="mb-6">
            <CardHeader><CardTitle>All campaigns</CardTitle></CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Campaign</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Sent</TableHead>
                    <TableHead>Replies</TableHead>
                    <TableHead>Bounces</TableHead>
                    <TableHead>Audience</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {campaigns.map((c) => (
                    <TableRow key={c.id}>
                      <TableCell className="font-medium">{c.name}</TableCell>
                      <TableCell><StatusBadge status={c.status} /></TableCell>
                      <TableCell>{c.stats.sent}</TableCell>
                      <TableCell>{c.stats.replies}</TableCell>
                      <TableCell>{c.stats.bounces}</TableCell>
                      <TableCell>{c.stats.leadCount}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader className="flex-row items-center justify-between space-y-0">
                <CardTitle>Sequence step performance</CardTitle>
                <Select value={selected} onValueChange={setSelected}>
                  <SelectTrigger className="w-56"><SelectValue /></SelectTrigger>
                  <SelectContent>{campaigns.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
                </Select>
              </CardHeader>
              <CardContent className="space-y-4">
                {steps.map((s) => (
                  <div key={s.stepId}>
                    <div className="mb-1 flex items-center justify-between text-sm">
                      <span>{s.stepIndex + 1}. {s.name}</span>
                      <span className="text-xs text-muted-foreground">{s.sent} sent · {s.replied} replies</span>
                    </div>
                    <Progress value={s.sent > 0 ? (s.replied / s.sent) * 100 : 0} />
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle className="flex items-center gap-2"><Sparkles className="h-4 w-4 text-primary" />AI campaign analysis</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                <Button onClick={runAnalysis} disabled={analyzing}>{analyzing ? "Analyzing..." : "Analyze selected campaign"}</Button>
                {analysis && <p className="rounded-lg border border-white/[0.08] bg-white/[0.02] p-4 text-sm text-foreground/90">{analysis}</p>}
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}

"use client";
import { useCallback, useEffect, useState } from "react";
import { GitBranch, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/layout/empty-state";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { SequenceEditorDialog } from "@/components/sequences/sequence-editor-dialog";
import { useToast } from "@/components/ui/use-toast";

export default function SequencesPage() {
  const { toast } = useToast();
  const [sequences, setSequences] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetch("/api/sequences");
    const data = await res.json();
    setSequences(data.sequences ?? []);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  async function remove(id: string) {
    if (!confirm("Delete this sequence? Campaigns using it will be affected.")) return;
    const res = await fetch(`/api/sequences/${id}`, { method: "DELETE" });
    if (res.ok) {
      toast({ title: "Sequence deleted" });
      load();
    } else {
      const data = await res.json();
      toast({ variant: "destructive", title: "Could not delete", description: data.error });
    }
  }

  return (
    <div>
      <PageHeader title="Sequences" description="Multi-step follow-up flows used by your campaigns." actions={<SequenceEditorDialog onSaved={load} />} />

      {loading ? (
        <div className="grid gap-4 md:grid-cols-2">{Array.from({ length: 2 }).map((_, i) => <Skeleton key={i} className="h-40 w-full" />)}</div>
      ) : sequences.length === 0 ? (
        <EmptyState icon={GitBranch} title="No sequences yet" description="Create a multi-step outreach sequence with delays and AI personalization." action={<SequenceEditorDialog onSaved={load} />} />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {sequences.map((seq) => (
            <Card key={seq.id} className="glass-panel-hover">
              <CardContent className="p-5">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="font-medium">{seq.name}</p>
                    {seq.description && <p className="text-sm text-muted-foreground">{seq.description}</p>}
                  </div>
                  <Badge variant="secondary">{seq._count?.campaigns ?? 0} campaigns</Badge>
                </div>
                <div className="mt-4 space-y-1.5">
                  {seq.steps.map((step: any, i: number) => (
                    <div key={step.id} className="flex items-center gap-2 text-xs text-muted-foreground">
                      <span className="flex h-4 w-4 items-center justify-center rounded-full bg-white/[0.08] text-[10px]">{i + 1}</span>
                      <span className="text-foreground/80">{step.subject}</span>
                      {i > 0 && <span>· wait {step.delayDays}d {step.delayHours}h</span>}
                    </div>
                  ))}
                </div>
                <div className="mt-4 flex items-center gap-1">
                  <SequenceEditorDialog sequence={seq} onSaved={load} trigger={<Button size="sm" variant="ghost">Edit</Button>} />
                  <Button size="sm" variant="ghost" className="ml-auto text-destructive hover:text-destructive" onClick={() => remove(seq.id)}><Trash2 className="h-3.5 w-3.5" /></Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

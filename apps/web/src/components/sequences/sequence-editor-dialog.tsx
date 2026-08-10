"use client";
import { useState } from "react";
import { Plus, Trash2, ChevronUp, ChevronDown, Sparkles, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useToast } from "@/components/ui/use-toast";

type Step = {
  name: string;
  subject: string;
  body: string;
  delayDays: number;
  delayHours: number;
  aiPersonalize: boolean;
};

const emptyStep = (i: number): Step => ({
  name: `Step ${i + 1}`,
  subject: "",
  body: "",
  delayDays: i === 0 ? 0 : 3,
  delayHours: 0,
  aiPersonalize: true,
});

export function SequenceEditorDialog({
  sequence,
  onSaved,
  trigger,
}: {
  sequence?: any;
  onSaved: () => void;
  trigger?: React.ReactNode;
}) {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [name, setName] = useState(sequence?.name ?? "");
  const [description, setDescription] = useState(sequence?.description ?? "");
  const [steps, setSteps] = useState<Step[]>(
    sequence?.steps?.length
      ? sequence.steps.map((s: any) => ({
          name: s.name, subject: s.subject, body: s.body, delayDays: s.delayDays, delayHours: s.delayHours, aiPersonalize: s.aiPersonalize,
        }))
      : [emptyStep(0)],
  );

  function updateStep(i: number, patch: Partial<Step>) {
    setSteps((prev) => prev.map((s, idx) => (idx === i ? { ...s, ...patch } : s)));
  }
  function addStep() {
    setSteps((prev) => [...prev, emptyStep(prev.length)]);
  }
  function removeStep(i: number) {
    setSteps((prev) => prev.filter((_, idx) => idx !== i));
  }
  function moveStep(i: number, dir: -1 | 1) {
    setSteps((prev) => {
      const next = [...prev];
      const target = i + dir;
      if (target < 0 || target >= next.length) return prev;
      [next[i], next[target]] = [next[target], next[i]];
      return next;
    });
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch(sequence ? `/api/sequences/${sequence.id}` : "/api/sequences", {
        method: sequence ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, description, steps }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ variant: "destructive", title: "Could not save sequence", description: data.error });
        return;
      }
      toast({ title: sequence ? "Sequence updated" : "Sequence created" });
      setOpen(false);
      onSaved();
    } finally {
      setLoading(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger ?? <Button><Plus className="h-4 w-4" />New sequence</Button>}
      </DialogTrigger>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{sequence ? "Edit sequence" : "New sequence"}</DialogTitle>
          <DialogDescription>
            Build a multi-step follow-up flow. Steps never send to leads who have replied, unsubscribed, or bounced.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Sequence name</Label>
              <Input required value={name} onChange={(e) => setName(e.target.value)} placeholder="SaaS Finance Leaders — Cold Outreach" />
            </div>
            <div className="space-y-1.5">
              <Label>Description</Label>
              <Input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Optional" />
            </div>
          </div>

          <div className="space-y-3">
            {steps.map((step, i) => (
              <div key={i} className="rounded-lg border border-white/[0.08] bg-white/[0.02] p-4">
                <div className="mb-3 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/15 text-xs font-semibold text-primary">{i + 1}</span>
                    <Input className="h-8 w-48" value={step.name} onChange={(e) => updateStep(i, { name: e.target.value })} />
                  </div>
                  <div className="flex items-center gap-1">
                    <Button type="button" size="icon" variant="ghost" onClick={() => moveStep(i, -1)} disabled={i === 0}><ChevronUp className="h-4 w-4" /></Button>
                    <Button type="button" size="icon" variant="ghost" onClick={() => moveStep(i, 1)} disabled={i === steps.length - 1}><ChevronDown className="h-4 w-4" /></Button>
                    <Button type="button" size="icon" variant="ghost" className="text-destructive hover:text-destructive" onClick={() => removeStep(i)} disabled={steps.length === 1}><Trash2 className="h-4 w-4" /></Button>
                  </div>
                </div>

                {i > 0 && (
                  <div className="mb-3 flex items-center gap-2 text-xs text-muted-foreground">
                    <Clock className="h-3.5 w-3.5" />
                    Wait
                    <Input type="number" min={0} className="h-7 w-16" value={step.delayDays} onChange={(e) => updateStep(i, { delayDays: Number(e.target.value) })} />
                    days
                    <Input type="number" min={0} max={23} className="h-7 w-16" value={step.delayHours} onChange={(e) => updateStep(i, { delayHours: Number(e.target.value) })} />
                    hours after previous step
                  </div>
                )}

                <div className="space-y-2">
                  <Input placeholder="Subject" required value={step.subject} onChange={(e) => updateStep(i, { subject: e.target.value })} />
                  <Textarea placeholder="Email body — use {{first_name}}, {{company}}, {{job_title}}..." required rows={4} value={step.body} onChange={(e) => updateStep(i, { body: e.target.value })} />
                </div>

                <div className="mt-2 flex items-center gap-2">
                  <Switch checked={step.aiPersonalize} onCheckedChange={(v) => updateStep(i, { aiPersonalize: v })} />
                  <Sparkles className="h-3.5 w-3.5 text-primary" />
                  <span className="text-xs text-muted-foreground">AI personalization for this step</span>
                </div>
              </div>
            ))}
          </div>

          <Button type="button" variant="secondary" onClick={addStep}><Plus className="h-4 w-4" />Add step</Button>

          <DialogFooter>
            <Button type="submit" disabled={loading}>{loading ? "Saving..." : "Save sequence"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

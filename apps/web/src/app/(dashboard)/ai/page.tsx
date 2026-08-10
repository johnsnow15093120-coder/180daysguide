"use client";
import { useEffect, useState } from "react";
import { Sparkles, Wand2 } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/components/ui/use-toast";

const TONES = ["Professional", "Direct", "Friendly", "Conversational", "Executive"];

export default function AISettingsPage() {
  const { toast } = useToast();
  const [form, setForm] = useState<any>(null);
  const [saving, setSaving] = useState(false);

  const [leads, setLeads] = useState<any[]>([]);
  const [selectedLead, setSelectedLead] = useState("");
  const [goal, setGoal] = useState("Book a 15-minute intro call");
  const [draft, setDraft] = useState<{ subject: string; body: string } | null>(null);
  const [generating, setGenerating] = useState(false);

  useEffect(() => {
    fetch("/api/workspace").then((r) => r.json()).then((d) => setForm(d.workspace));
    fetch("/api/leads?pageSize=25").then((r) => r.json()).then((d) => setLeads(d.leads ?? []));
  }, []);

  async function save() {
    setSaving(true);
    try {
      const res = await fetch("/api/workspace", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (res.ok) toast({ title: "AI settings saved" });
    } finally {
      setSaving(false);
    }
  }

  async function generate() {
    if (!selectedLead) {
      toast({ variant: "destructive", title: "Select a lead first" });
      return;
    }
    setGenerating(true);
    try {
      const res = await fetch("/api/ai/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ leadId: selectedLead, goal }),
      });
      const data = await res.json();
      if (res.ok) setDraft(data.draft);
      else toast({ variant: "destructive", title: "Generation failed", description: data.error });
    } finally {
      setGenerating(false);
    }
  }

  if (!form) return null;

  return (
    <div>
      <PageHeader title="AI" description="Configure how Claude writes and reasons about your outreach, then preview a live generation." />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Voice &amp; positioning</CardTitle>
            <CardDescription>This context is sent to Claude for every generation — it never invents facts beyond what you provide here.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Tone</Label>
                <Select value={form.aiTone} onValueChange={(v) => setForm({ ...form, aiTone: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{TONES.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Writing style</Label>
                <Input value={form.aiWritingStyle} onChange={(e) => setForm({ ...form, aiWritingStyle: e.target.value })} placeholder="Direct, concise" />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Business description</Label>
              <Textarea rows={2} value={form.businessDescription} onChange={(e) => setForm({ ...form, businessDescription: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Target customer</Label>
              <Textarea rows={2} value={form.targetCustomer} onChange={(e) => setForm({ ...form, targetCustomer: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Value proposition</Label>
              <Textarea rows={2} value={form.valueProposition} onChange={(e) => setForm({ ...form, valueProposition: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Preferred call to action</Label>
              <Input value={form.preferredCTA} onChange={(e) => setForm({ ...form, preferredCTA: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Forbidden claims</Label>
              <Textarea rows={2} value={form.forbiddenClaims} onChange={(e) => setForm({ ...form, forbiddenClaims: e.target.value })} placeholder="e.g. never promise specific ROI numbers" />
            </div>
            <Button onClick={save} disabled={saving}>{saving ? "Saving..." : "Save AI settings"}</Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Wand2 className="h-4 w-4 text-primary" />Try a live generation</CardTitle>
            <CardDescription>Generates using your current settings above and real lead data — not a canned demo.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label>Lead</Label>
              <Select value={selectedLead} onValueChange={setSelectedLead}>
                <SelectTrigger><SelectValue placeholder="Select a lead" /></SelectTrigger>
                <SelectContent>
                  {leads.map((l) => <SelectItem key={l.id} value={l.id}>{[l.firstName, l.lastName].filter(Boolean).join(" ") || l.email}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Goal</Label>
              <Input value={goal} onChange={(e) => setGoal(e.target.value)} />
            </div>
            <Button onClick={generate} disabled={generating}>
              <Sparkles className="h-4 w-4" />{generating ? "Generating..." : "Generate email"}
            </Button>

            {draft && (
              <div className="rounded-lg border border-white/[0.08] bg-white/[0.02] p-4">
                <p className="text-sm font-medium">{draft.subject}</p>
                <p className="mt-2 whitespace-pre-wrap text-sm text-muted-foreground">{draft.body}</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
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

export function CampaignFormDialog() {
  const router = useRouter();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [mailboxes, setMailboxes] = useState<any[]>([]);
  const [sequences, setSequences] = useState<any[]>([]);
  const [leads, setLeads] = useState<any[]>([]);
  const [selectedLeadIds, setSelectedLeadIds] = useState<Set<string>>(new Set());
  const [form, setForm] = useState({
    name: "",
    description: "",
    mailboxId: "",
    sequenceId: "",
    approvalMode: "APPROVAL",
    sendingHoursStart: "09:00",
    sendingHoursEnd: "17:00",
    timezone: "America/New_York",
  });

  useEffect(() => {
    if (!open) return;
    fetch("/api/mailboxes").then((r) => r.json()).then((d) => setMailboxes(d.mailboxes ?? []));
    fetch("/api/sequences").then((r) => r.json()).then((d) => setSequences(d.sequences ?? []));
    fetch("/api/leads?pageSize=100&sort=createdAt:desc").then((r) => r.json()).then((d) => setLeads(d.leads ?? []));
  }, [open]);

  function toggleLead(id: string) {
    setSelectedLeadIds((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

  function selectAllEligible() {
    setSelectedLeadIds(new Set(leads.filter((l) => !["UNSUBSCRIBED", "SUPPRESSED", "BOUNCED"].includes(l.status)).map((l) => l.id)));
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (selectedLeadIds.size === 0) {
      toast({ variant: "destructive", title: "Select at least one lead for the audience" });
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/campaigns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, leadIds: Array.from(selectedLeadIds) }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ variant: "destructive", title: "Could not create campaign", description: data.error });
        return;
      }
      toast({ title: "Campaign created", description: `${data.audienceSize} leads added to the audience.` });
      setOpen(false);
      router.push(`/campaigns/${data.campaign.id}`);
    } finally {
      setLoading(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button><Plus className="h-4 w-4" />New campaign</Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>New campaign</DialogTitle>
          <DialogDescription>Campaigns start in Draft. Review the approval queue before sending unless Automatic mode is enabled.</DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Campaign name</Label>
              <Input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Description</Label>
              <Input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Optional" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Mailbox</Label>
              <Select required value={form.mailboxId} onValueChange={(v) => setForm({ ...form, mailboxId: v })}>
                <SelectTrigger><SelectValue placeholder="Select mailbox" /></SelectTrigger>
                <SelectContent>
                  {mailboxes.map((m) => <SelectItem key={m.id} value={m.id}>{m.name} ({m.status})</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Sequence</Label>
              <Select required value={form.sequenceId} onValueChange={(v) => setForm({ ...form, sequenceId: v })}>
                <SelectTrigger><SelectValue placeholder="Select sequence" /></SelectTrigger>
                <SelectContent>
                  {sequences.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <Label>Approval mode</Label>
              <Select value={form.approvalMode} onValueChange={(v) => setForm({ ...form, approvalMode: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="MANUAL">Manual (generate only)</SelectItem>
                  <SelectItem value="APPROVAL">Approval queue</SelectItem>
                  <SelectItem value="AUTOMATIC">Automatic</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Window start</Label>
              <Input type="time" value={form.sendingHoursStart} onChange={(e) => setForm({ ...form, sendingHoursStart: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Window end</Label>
              <Input type="time" value={form.sendingHoursEnd} onChange={(e) => setForm({ ...form, sendingHoursEnd: e.target.value })} />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label>Audience ({selectedLeadIds.size} selected)</Label>
              <button type="button" onClick={selectAllEligible} className="text-xs text-primary hover:underline">Select all eligible</button>
            </div>
            <div className="max-h-48 overflow-y-auto rounded-lg border border-white/[0.08] scrollbar-thin">
              {leads.length === 0 ? (
                <p className="p-4 text-sm text-muted-foreground">No leads yet — add leads first.</p>
              ) : (
                leads.map((lead) => {
                  const ineligible = ["UNSUBSCRIBED", "SUPPRESSED", "BOUNCED"].includes(lead.status);
                  return (
                    <label key={lead.id} className={`flex items-center gap-2 border-b border-white/[0.04] px-3 py-2 text-sm last:border-0 ${ineligible ? "opacity-40" : "hover:bg-white/[0.03]"}`}>
                      <input type="checkbox" disabled={ineligible} checked={selectedLeadIds.has(lead.id)} onChange={() => toggleLead(lead.id)} />
                      <span>{[lead.firstName, lead.lastName].filter(Boolean).join(" ") || lead.email}</span>
                      <span className="text-xs text-muted-foreground">{lead.email}</span>
                      {ineligible && <span className="ml-auto text-xs text-destructive">{lead.status}</span>}
                    </label>
                  );
                })
              )}
            </div>
          </div>

          <DialogFooter>
            <Button type="submit" disabled={loading}>{loading ? "Creating..." : "Create campaign"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

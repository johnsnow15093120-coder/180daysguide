"use client";
import { useCallback, useEffect, useState } from "react";
import { Check, X, Pencil, Sparkles } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/layout/empty-state";
import { useToast } from "@/components/ui/use-toast";

type Message = {
  id: string;
  subject: string;
  bodyText: string | null;
  toAddress: string;
  status: string;
  aiGenerated: boolean;
  lead: { firstName: string | null; lastName: string | null } | null;
};

export function ApprovalQueue({ campaignId }: { campaignId: string }) {
  const { toast } = useToast();
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editSubject, setEditSubject] = useState("");
  const [editBody, setEditBody] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetch(`/api/messages?campaignId=${campaignId}&status=APPROVAL_PENDING`);
    const data = await res.json();
    setMessages(data.messages ?? []);
    setLoading(false);
  }, [campaignId]);

  useEffect(() => { load(); }, [load]);

  async function approve(id: string) {
    const res = await fetch(`/api/messages/${id}/approve`, { method: "POST" });
    const data = await res.json();
    if (res.ok) {
      toast({ title: "Approved and scheduled" });
      load();
    } else {
      toast({ variant: "destructive", title: "Could not approve", description: data.error });
    }
  }

  async function reject(id: string) {
    await fetch(`/api/messages/${id}/reject`, { method: "POST" });
    toast({ title: "Draft rejected" });
    load();
  }

  function startEdit(m: Message) {
    setEditingId(m.id);
    setEditSubject(m.subject);
    setEditBody(m.bodyText ?? "");
  }

  async function saveEdit(id: string) {
    await fetch(`/api/messages/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ subject: editSubject, bodyText: editBody }),
    });
    setEditingId(null);
    toast({ title: "Draft updated" });
    load();
  }

  if (loading) return <div className="space-y-3">{Array.from({ length: 2 }).map((_, i) => <Skeleton key={i} className="h-32 w-full" />)}</div>;

  if (messages.length === 0) {
    return <EmptyState icon={Check} title="Nothing pending approval" description="AI-generated emails will appear here for review before they're sent." />;
  }

  return (
    <div className="space-y-3">
      {messages.map((m) => (
        <Card key={m.id}>
          <CardContent className="p-5">
            <div className="mb-2 flex items-center justify-between">
              <div>
                <p className="text-sm font-medium">
                  {[m.lead?.firstName, m.lead?.lastName].filter(Boolean).join(" ") || m.toAddress}
                </p>
                <p className="text-xs text-muted-foreground">{m.toAddress}</p>
              </div>
              {m.aiGenerated && (
                <span className="flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-xs text-primary">
                  <Sparkles className="h-3 w-3" />AI drafted
                </span>
              )}
            </div>

            {editingId === m.id ? (
              <div className="space-y-2">
                <Input value={editSubject} onChange={(e) => setEditSubject(e.target.value)} />
                <Textarea rows={6} value={editBody} onChange={(e) => setEditBody(e.target.value)} />
                <div className="flex gap-2">
                  <Button size="sm" onClick={() => saveEdit(m.id)}>Save</Button>
                  <Button size="sm" variant="ghost" onClick={() => setEditingId(null)}>Cancel</Button>
                </div>
              </div>
            ) : (
              <>
                <p className="text-sm font-medium text-foreground/90">{m.subject}</p>
                <p className="mt-1 whitespace-pre-wrap text-sm text-muted-foreground">{m.bodyText}</p>
                <div className="mt-3 flex gap-2">
                  <Button size="sm" onClick={() => approve(m.id)}><Check className="h-3.5 w-3.5" />Approve &amp; Send</Button>
                  <Button size="sm" variant="secondary" onClick={() => startEdit(m)}><Pencil className="h-3.5 w-3.5" />Edit</Button>
                  <Button size="sm" variant="ghost" className="text-destructive hover:text-destructive" onClick={() => reject(m.id)}><X className="h-3.5 w-3.5" />Reject</Button>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { PlugZap, Trash2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/status-badge";
import { MailboxFormDialog } from "@/components/mailboxes/mailbox-form-dialog";
import { useToast } from "@/components/ui/use-toast";

export function MailboxList({ mailboxes }: { mailboxes: any[] }) {
  const router = useRouter();
  const { toast } = useToast();
  const [testingId, setTestingId] = useState<string | null>(null);

  async function testConnection(id: string) {
    setTestingId(id);
    try {
      const res = await fetch(`/api/mailboxes/${id}/test`, { method: "POST" });
      const data = await res.json();
      if (data.status === "CONNECTED") {
        toast({ title: "Connection successful", description: "SMTP and IMAP are both reachable." });
      } else {
        toast({
          variant: "destructive",
          title: "Connection test failed",
          description: `SMTP: ${data.smtp?.message ?? "n/a"} — IMAP: ${data.imap?.message ?? "n/a"}`,
        });
      }
      router.refresh();
    } finally {
      setTestingId(null);
    }
  }

  async function deleteMailbox(id: string, force = false) {
    if (!confirm(force ? "This will permanently delete the mailbox AND everything listed above (campaigns, threads, messages). Continue?" : "Delete this mailbox?")) return;
    const res = await fetch(`/api/mailboxes/${id}${force ? "?force=true" : ""}`, { method: "DELETE" });
    if (res.ok) {
      toast({ title: "Mailbox deleted" });
      router.refresh();
      return;
    }
    const data = await res.json();
    if (res.status === 409) {
      // Blocked by dependent campaigns/threads/messages — offer to force-delete everything together.
      if (confirm(`${data.error}\n\nClick OK to permanently delete the mailbox along with all of that history, or Cancel to keep it.`)) {
        await deleteMailbox(id, true);
      }
      return;
    }
    toast({ variant: "destructive", title: "Could not delete mailbox", description: data.error });
  }

  return (
    <div className="grid gap-4 md:grid-cols-2">
      {mailboxes.map((mailbox) => (
        <Card key={mailbox.id} className="glass-panel-hover">
          <CardContent className="p-5">
            <div className="flex items-start justify-between">
              <div>
                <p className="font-medium">{mailbox.name}</p>
                <p className="text-sm text-muted-foreground">{mailbox.email}</p>
              </div>
              <StatusBadge status={mailbox.status} />
            </div>

            {mailbox.lastError && (
              <p className="mt-3 rounded-md border border-destructive/20 bg-destructive/[0.06] p-2 text-xs text-destructive">
                {mailbox.lastError}
              </p>
            )}

            <div className="mt-4 grid grid-cols-2 gap-3 text-xs text-muted-foreground">
              <div>
                <p className="text-foreground/70">SMTP</p>
                <p>{mailbox.smtpHost}:{mailbox.smtpPort}</p>
              </div>
              <div>
                <p className="text-foreground/70">IMAP</p>
                <p>{mailbox.imapHost}:{mailbox.imapPort}</p>
              </div>
              <div>
                <p className="text-foreground/70">Daily limit</p>
                <p>{mailbox.dailyLimit} / day · {mailbox.hourlyLimit} / hr</p>
              </div>
              <div>
                <p className="text-foreground/70">Sending window</p>
                <p>{mailbox.sendingWindowStart}–{mailbox.sendingWindowEnd} ({mailbox.sendingTimezone})</p>
              </div>
            </div>

            <div className="mt-4 flex items-center gap-2">
              <Button size="sm" variant="secondary" onClick={() => testConnection(mailbox.id)} disabled={testingId === mailbox.id}>
                <PlugZap className="h-4 w-4" />
                {testingId === mailbox.id ? "Testing..." : "Test connection"}
              </Button>
              <MailboxFormDialog mailbox={mailbox} />
              <Button size="sm" variant="ghost" className="ml-auto text-destructive hover:text-destructive" onClick={() => deleteMailbox(mailbox.id)}>
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

"use client";
import { useCallback, useEffect, useState } from "react";
import { Inbox as InboxIcon, Star, Archive, Ban, Sparkles, Send } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/layout/empty-state";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { StatusBadge } from "@/components/status-badge";
import { useToast } from "@/components/ui/use-toast";
import { cn, relativeTime } from "@/lib/utils";

export default function InboxPage() {
  const { toast } = useToast();
  const [filter, setFilter] = useState("all");
  const [threads, setThreads] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [thread, setThread] = useState<any>(null);
  const [replySubject, setReplySubject] = useState("");
  const [replyBody, setReplyBody] = useState("");
  const [sending, setSending] = useState(false);
  const [drafting, setDrafting] = useState(false);

  const loadThreads = useCallback(async () => {
    setLoading(true);
    const params = filter !== "all" ? `?filter=${filter}` : "";
    const res = await fetch(`/api/inbox${params}`);
    const data = await res.json();
    setThreads(data.threads ?? []);
    setLoading(false);
    if (!selectedId && data.threads?.length) setSelectedId(data.threads[0].id);
  }, [filter]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { loadThreads(); }, [loadThreads]);

  const loadThread = useCallback(async (id: string) => {
    const res = await fetch(`/api/threads/${id}`);
    const data = await res.json();
    setThread(data.thread);
    const lastInbound = [...(data.thread?.messages ?? [])].reverse().find((m: any) => m.direction === "INBOUND");
    setReplySubject(lastInbound ? `Re: ${lastInbound.subject.replace(/^Re:\s*/i, "")}` : "");
    setReplyBody("");
  }, []);

  useEffect(() => { if (selectedId) loadThread(selectedId); }, [selectedId, loadThread]);

  async function generateDraft(instruction?: string) {
    if (!selectedId) return;
    setDrafting(true);
    try {
      const res = await fetch("/api/ai/draft-followup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ threadId: selectedId, instruction }),
      });
      const data = await res.json();
      if (res.ok) {
        setReplySubject(data.draft.subject);
        setReplyBody(data.draft.body);
      } else {
        toast({ variant: "destructive", title: "AI draft failed", description: data.error });
      }
    } finally {
      setDrafting(false);
    }
  }

  async function sendReply() {
    if (!selectedId) return;
    setSending(true);
    try {
      const res = await fetch(`/api/threads/${selectedId}/reply`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subject: replySubject, body: replyBody }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ variant: "destructive", title: "Could not send reply", description: data.error });
        return;
      }
      toast({ title: "Reply queued for sending" });
      setReplyBody("");
      loadThreads();
      loadThread(selectedId);
    } finally {
      setSending(false);
    }
  }

  async function toggleStar() {
    if (!thread) return;
    await fetch(`/api/threads/${thread.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isStarred: !thread.isStarred }),
    });
    loadThread(thread.id);
    loadThreads();
  }

  async function archive() {
    if (!thread) return;
    await fetch(`/api/threads/${thread.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "ARCHIVED" }),
    });
    toast({ title: "Thread archived" });
    loadThreads();
  }

  async function unsubscribeLead() {
    if (!thread || !confirm("Suppress this lead? They will never receive another campaign email.")) return;
    await fetch(`/api/threads/${thread.id}/unsubscribe`, { method: "POST" });
    toast({ title: "Lead suppressed" });
    loadThread(thread.id);
  }

  return (
    <div>
      <PageHeader title="Inbox" description="Unified conversation view across all connected mailboxes." />

      <Tabs value={filter} onValueChange={setFilter} className="mb-4">
        <TabsList>
          <TabsTrigger value="all">All</TabsTrigger>
          <TabsTrigger value="unread">Unread</TabsTrigger>
          <TabsTrigger value="needsResponse">Needs response</TabsTrigger>
          <TabsTrigger value="starred">Starred</TabsTrigger>
        </TabsList>
      </Tabs>

      {loading ? (
        <div className="space-y-2">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-16 w-full" />)}</div>
      ) : threads.length === 0 ? (
        <EmptyState icon={InboxIcon} title="No conversations yet" description="Replies from your campaigns and mailboxes will show up here as soon as your IMAP sync detects them." />
      ) : (
        <div className="grid gap-4 lg:grid-cols-[360px_1fr]">
          <div className="glass-panel max-h-[calc(100vh-14rem)] overflow-y-auto rounded-xl scrollbar-thin">
            {threads.map((t) => (
              <button
                key={t.id}
                onClick={() => setSelectedId(t.id)}
                className={cn(
                  "flex w-full flex-col gap-1 border-b border-white/[0.05] p-4 text-left transition-colors hover:bg-white/[0.03]",
                  selectedId === t.id && "bg-white/[0.05]",
                  !t.isRead && "bg-primary/[0.04]",
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className={cn("truncate text-sm", !t.isRead && "font-semibold")}>
                    {[t.lead?.firstName, t.lead?.lastName].filter(Boolean).join(" ") || t.messages[0]?.fromAddress || "Unknown"}
                  </span>
                  <span className="shrink-0 text-[10px] text-muted-foreground">{relativeTime(t.lastMessageAt)}</span>
                </div>
                <p className="truncate text-xs text-muted-foreground">{t.subject}</p>
                <div className="flex items-center gap-1.5">
                  <StatusBadge status={t.status} />
                  {t.isStarred && <Star className="h-3 w-3 fill-warning text-warning" />}
                  {t.hasDraft && <span className="flex items-center gap-0.5 text-[10px] text-primary"><Sparkles className="h-2.5 w-2.5" />draft</span>}
                </div>
              </button>
            ))}
          </div>

          <div className="glass-panel flex flex-col rounded-xl">
            {!thread ? (
              <div className="flex flex-1 items-center justify-center p-10 text-sm text-muted-foreground">Select a conversation</div>
            ) : (
              <>
                <div className="flex items-center justify-between border-b border-white/[0.06] p-4">
                  <div>
                    <p className="font-medium">{[thread.lead?.firstName, thread.lead?.lastName].filter(Boolean).join(" ") || thread.subject}</p>
                    <p className="text-xs text-muted-foreground">{thread.lead?.email} {thread.campaign && `· ${thread.campaign.name}`}</p>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button size="icon" variant="ghost" onClick={toggleStar}><Star className={cn("h-4 w-4", thread.isStarred && "fill-warning text-warning")} /></Button>
                    <Button size="icon" variant="ghost" onClick={archive}><Archive className="h-4 w-4" /></Button>
                    <Button size="icon" variant="ghost" className="text-destructive hover:text-destructive" onClick={unsubscribeLead}><Ban className="h-4 w-4" /></Button>
                  </div>
                </div>

                <div className="max-h-[420px] flex-1 space-y-3 overflow-y-auto p-4 scrollbar-thin">
                  {thread.messages.map((m: any) => (
                    <div key={m.id} className={cn("max-w-[85%] rounded-lg p-3 text-sm", m.direction === "OUTBOUND" ? "ml-auto bg-primary/15" : "bg-white/[0.04]")}>
                      <p className="mb-1 text-xs text-muted-foreground">{m.direction === "OUTBOUND" ? "You" : m.fromAddress} · {relativeTime(m.createdAt)}</p>
                      <p className="font-medium">{m.subject}</p>
                      <p className="mt-1 whitespace-pre-wrap text-foreground/90">{m.bodyText}</p>
                      {m.classification && <StatusBadge status={m.classification} className="mt-2" />}
                    </div>
                  ))}
                </div>

                <div className="space-y-2 border-t border-white/[0.06] p-4">
                  <div className="flex items-center gap-2">
                    <Button size="sm" variant="secondary" onClick={() => generateDraft()} disabled={drafting}><Sparkles className="h-3.5 w-3.5" />{drafting ? "Drafting..." : "AI draft"}</Button>
                    <Button size="sm" variant="ghost" onClick={() => generateDraft("shorter")} disabled={drafting}>Shorter</Button>
                    <Button size="sm" variant="ghost" onClick={() => generateDraft("more_professional")} disabled={drafting}>More professional</Button>
                    <Button size="sm" variant="ghost" onClick={() => generateDraft("friendlier")} disabled={drafting}>Friendlier</Button>
                  </div>
                  <Input value={replySubject} onChange={(e) => setReplySubject(e.target.value)} placeholder="Subject" />
                  <Textarea rows={4} value={replyBody} onChange={(e) => setReplyBody(e.target.value)} placeholder="Write a reply..." />
                  <Button onClick={sendReply} disabled={sending || !replyBody}><Send className="h-4 w-4" />{sending ? "Sending..." : "Send reply"}</Button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

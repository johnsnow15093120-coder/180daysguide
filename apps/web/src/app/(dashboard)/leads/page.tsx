"use client";
import { useCallback, useEffect, useState } from "react";
import { Users, Download, Search, Tag, Trash2, Ban } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/layout/empty-state";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { LeadFormDialog } from "@/components/leads/lead-form-dialog";
import { ImportCsvDialog } from "@/components/leads/import-csv-dialog";
import { useToast } from "@/components/ui/use-toast";
import { formatDate } from "@/lib/utils";

const STATUS_OPTIONS = [
  "NEW", "QUEUED", "CONTACTED", "REPLIED", "INTERESTED", "NOT_INTERESTED",
  "MEETING_BOOKED", "CUSTOMER", "UNSUBSCRIBED", "BOUNCED", "SUPPRESSED",
];

type Lead = {
  id: string;
  firstName: string | null;
  lastName: string | null;
  email: string;
  company: string | null;
  jobTitle: string | null;
  status: string;
  tags: string[];
  createdAt: string;
};

export default function LeadsPage() {
  const { toast } = useToast();
  const [leads, setLeads] = useState<Lead[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<string>("all");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const pageSize = 25;

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
      if (query) params.set("query", query);
      if (status !== "all") params.set("status", status);
      const res = await fetch(`/api/leads?${params.toString()}`);
      const data = await res.json();
      setLeads(data.leads ?? []);
      setTotal(data.total ?? 0);
    } finally {
      setLoading(false);
    }
  }, [page, query, status]);

  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load]);

  function toggleSelect(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

  function toggleSelectAll() {
    setSelected((prev) => (prev.size === leads.length ? new Set() : new Set(leads.map((l) => l.id))));
  }

  async function bulkAction(action: string, extra?: Record<string, unknown>) {
    if (selected.size === 0) return;
    const res = await fetch("/api/leads/bulk", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids: Array.from(selected), action, ...extra }),
    });
    const data = await res.json();
    if (res.ok) {
      toast({ title: "Done", description: `${data.affected} leads updated.` });
      setSelected(new Set());
      load();
    } else {
      toast({ variant: "destructive", title: "Action failed", description: data.error });
    }
  }

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div>
      <PageHeader
        title="Leads"
        description={`${total.toLocaleString()} contacts in your workspace`}
        actions={
          <>
            <a href="/api/leads/export">
              <Button variant="secondary">
                <Download className="h-4 w-4" />
                Export CSV
              </Button>
            </a>
            <ImportCsvDialog onImported={load} />
            <LeadFormDialog onCreated={load} />
          </>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative w-full max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input className="pl-9" placeholder="Search name, email, company..." value={query} onChange={(e) => { setPage(1); setQuery(e.target.value); }} />
        </div>
        <Select value={status} onValueChange={(v) => { setPage(1); setStatus(v); }}>
          <SelectTrigger className="w-48"><SelectValue placeholder="All statuses" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            {STATUS_OPTIONS.map((s) => (
              <SelectItem key={s} value={s}>{s.replace(/_/g, " ")}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        {selected.size > 0 && (
          <div className="ml-auto flex items-center gap-2 rounded-lg border border-white/[0.1] bg-white/[0.03] px-3 py-1.5">
            <span className="text-xs text-muted-foreground">{selected.size} selected</span>
            <Button size="sm" variant="ghost" onClick={() => bulkAction("suppress")}>
              <Ban className="h-3.5 w-3.5" />
              Suppress
            </Button>
            <Button size="sm" variant="ghost" onClick={() => { const tag = prompt("Tag to add:"); if (tag) bulkAction("addTag", { tag }); }}>
              <Tag className="h-3.5 w-3.5" />
              Tag
            </Button>
            <Button size="sm" variant="ghost" className="text-destructive hover:text-destructive" onClick={() => { if (confirm(`Delete ${selected.size} leads?`)) bulkAction("delete"); }}>
              <Trash2 className="h-3.5 w-3.5" />
              Delete
            </Button>
          </div>
        )}
      </div>

      {loading ? (
        <div className="space-y-2">
          {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}
        </div>
      ) : leads.length === 0 ? (
        <EmptyState
          icon={Users}
          title={query || status !== "all" ? "No leads match your filters" : "No leads yet"}
          description={query || status !== "all" ? "Try a different search or clear your filters." : "Import a CSV or add your first lead to start building an outreach audience."}
          action={!query && status === "all" ? <LeadFormDialog onCreated={load} /> : undefined}
        />
      ) : (
        <div className="glass-panel rounded-xl">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-8">
                  <input type="checkbox" checked={selected.size === leads.length} onChange={toggleSelectAll} />
                </TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Company</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Tags</TableHead>
                <TableHead>Added</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {leads.map((lead) => (
                <TableRow key={lead.id}>
                  <TableCell><input type="checkbox" checked={selected.has(lead.id)} onChange={() => toggleSelect(lead.id)} /></TableCell>
                  <TableCell>
                    <p className="font-medium text-foreground">{[lead.firstName, lead.lastName].filter(Boolean).join(" ") || "—"}</p>
                    <p className="text-xs text-muted-foreground">{lead.email}</p>
                  </TableCell>
                  <TableCell>
                    <p>{lead.company || "—"}</p>
                    <p className="text-xs text-muted-foreground">{lead.jobTitle}</p>
                  </TableCell>
                  <TableCell><StatusBadge status={lead.status} /></TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1">
                      {lead.tags.slice(0, 3).map((t) => <Badge key={t} variant="outline">{t}</Badge>)}
                    </div>
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">{formatDate(lead.createdAt)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <div className="flex items-center justify-between border-t border-white/[0.06] px-4 py-3 text-xs text-muted-foreground">
            <span>Page {page} of {totalPages}</span>
            <div className="flex gap-2">
              <Button size="sm" variant="ghost" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</Button>
              <Button size="sm" variant="ghost" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>Next</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

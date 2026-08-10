"use client";
import { useCallback, useEffect, useState } from "react";
import { FileText, Copy, Trash2, Eye } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/layout/empty-state";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { TemplateFormDialog } from "@/components/templates/template-form-dialog";
import { useToast } from "@/components/ui/use-toast";

type Template = { id: string; name: string; subject: string; body: string; category: string | null; tags: string[] };

export default function TemplatesPage() {
  const { toast } = useToast();
  const [templates, setTemplates] = useState<Template[]>([]);
  const [loading, setLoading] = useState(true);
  const [previewing, setPreviewing] = useState<Template | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetch("/api/templates");
    const data = await res.json();
    setTemplates(data.templates ?? []);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  async function duplicate(t: Template) {
    await fetch("/api/templates", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: `${t.name} (copy)`, subject: t.subject, body: t.body, category: t.category ?? undefined }),
    });
    toast({ title: "Template duplicated" });
    load();
  }

  async function remove(id: string) {
    if (!confirm("Delete this template?")) return;
    await fetch(`/api/templates/${id}`, { method: "DELETE" });
    toast({ title: "Template deleted" });
    load();
  }

  return (
    <div>
      <PageHeader title="Templates" description="Reusable email templates with personalization variables." actions={<TemplateFormDialog onSaved={load} />} />

      {loading ? (
        <div className="grid gap-4 md:grid-cols-3">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-48 w-full" />)}</div>
      ) : templates.length === 0 ? (
        <EmptyState icon={FileText} title="No templates yet" description="Create reusable templates to speed up sequence and campaign creation." action={<TemplateFormDialog onSaved={load} />} />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {templates.map((t) => (
            <Card key={t.id} className="glass-panel-hover flex flex-col">
              <CardContent className="flex flex-1 flex-col p-5">
                <div className="mb-2 flex items-start justify-between gap-2">
                  <p className="font-medium">{t.name}</p>
                  {t.category && <Badge variant="outline">{t.category}</Badge>}
                </div>
                <p className="text-sm text-foreground/80 line-clamp-1">{t.subject}</p>
                <p className="mt-1 flex-1 text-xs text-muted-foreground line-clamp-4">{t.body}</p>
                <div className="mt-4 flex items-center gap-1">
                  <Button size="sm" variant="ghost" onClick={() => setPreviewing(t)}><Eye className="h-3.5 w-3.5" />Preview</Button>
                  <TemplateFormDialog template={t} onSaved={load} trigger={<Button size="sm" variant="ghost">Edit</Button>} />
                  <Button size="sm" variant="ghost" onClick={() => duplicate(t)}><Copy className="h-3.5 w-3.5" />Duplicate</Button>
                  <Button size="sm" variant="ghost" className="ml-auto text-destructive hover:text-destructive" onClick={() => remove(t.id)}><Trash2 className="h-3.5 w-3.5" /></Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={!!previewing} onOpenChange={(o) => !o && setPreviewing(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>{previewing?.subject}</DialogTitle></DialogHeader>
          <div className="whitespace-pre-wrap rounded-lg border border-white/[0.08] bg-white/[0.02] p-4 text-sm">{previewing?.body}</div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

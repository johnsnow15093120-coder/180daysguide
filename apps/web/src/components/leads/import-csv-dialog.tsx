"use client";
import { useRef, useState } from "react";
import Papa from "papaparse";
import { Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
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

const FIELD_ALIASES: Record<string, string> = {
  first_name: "firstName",
  firstname: "firstName",
  "first name": "firstName",
  last_name: "lastName",
  lastname: "lastName",
  "last name": "lastName",
  email: "email",
  "e-mail": "email",
  company: "company",
  organization: "company",
  job_title: "jobTitle",
  title: "jobTitle",
  "job title": "jobTitle",
  website: "website",
  linkedin_url: "linkedinUrl",
  linkedin: "linkedinUrl",
  industry: "industry",
  location: "location",
  notes: "notes",
  source: "source",
};

function normalizeHeader(header: string): string | null {
  const key = header.trim().toLowerCase();
  return FIELD_ALIASES[key] ?? null;
}

export function ImportCsvDialog({ onImported }: { onImported: () => void }) {
  const { toast } = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);
  const [parsedRows, setParsedRows] = useState<Record<string, string>[]>([]);

  function handleFile(file: File) {
    setFileName(file.name);
    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: true,
      transformHeader: (h) => normalizeHeader(h) ?? h,
      complete: (results) => {
        setParsedRows(results.data.filter((r) => r.email));
      },
    });
  }

  async function submit() {
    setLoading(true);
    try {
      const res = await fetch("/api/leads/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rows: parsedRows }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ variant: "destructive", title: "Import failed", description: data.error });
        return;
      }
      toast({
        title: "Import complete",
        description: `${data.created} leads created · ${data.skippedDuplicate} duplicates skipped · ${data.skippedInvalid} invalid rows skipped`,
      });
      setOpen(false);
      setParsedRows([]);
      setFileName(null);
      onImported();
    } finally {
      setLoading(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="secondary">
          <Upload className="h-4 w-4" />
          Import CSV
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Import leads from CSV</DialogTitle>
          <DialogDescription>
            Columns are matched automatically (email, first_name, last_name, company, job_title, website, linkedin_url,
            industry, location, notes). Duplicate emails within your workspace are skipped.
          </DialogDescription>
        </DialogHeader>
        <input
          ref={inputRef}
          type="file"
          accept=".csv"
          className="hidden"
          onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
        />
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-white/[0.15] px-4 py-10 text-sm text-muted-foreground hover:border-primary/40 hover:text-foreground"
        >
          <Upload className="h-6 w-6" />
          {fileName ? (
            <span>
              {fileName} — {parsedRows.length} valid rows detected
            </span>
          ) : (
            <span>Click to choose a .csv file</span>
          )}
        </button>
        <DialogFooter>
          <Button onClick={submit} disabled={loading || parsedRows.length === 0}>
            {loading ? "Importing..." : `Import ${parsedRows.length || ""} leads`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

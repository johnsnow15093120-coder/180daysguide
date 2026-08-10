"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Zap } from "lucide-react";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/use-toast";

const SPACEMAIL_DEFAULTS = {
  smtpHost: "mail.spacemail.com",
  smtpPort: "465",
  smtpSecure: "SSL_TLS",
  imapHost: "mail.spacemail.com",
  imapPort: "993",
  imapSecure: "SSL_TLS",
} as const;

const DAYS = [
  { value: 0, label: "Sun" },
  { value: 1, label: "Mon" },
  { value: 2, label: "Tue" },
  { value: 3, label: "Wed" },
  { value: 4, label: "Thu" },
  { value: 5, label: "Fri" },
  { value: 6, label: "Sat" },
];

const emptyForm = {
  name: "",
  email: "",
  smtpHost: "",
  smtpPort: "465",
  smtpUsername: "",
  smtpPassword: "",
  smtpSecure: "SSL_TLS",
  imapHost: "",
  imapPort: "993",
  imapUsername: "",
  imapPassword: "",
  imapSecure: "SSL_TLS",
  dailyLimit: "50",
  hourlyLimit: "10",
  sendingTimezone: "America/New_York",
  sendingWindowStart: "09:00",
  sendingWindowEnd: "17:00",
  minDelaySeconds: "30",
  maxDelaySeconds: "180",
};

export function MailboxFormDialog({ mailbox }: { mailbox?: any }) {
  const router = useRouter();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState(
    mailbox
      ? {
          ...emptyForm,
          name: mailbox.name,
          email: mailbox.email,
          smtpHost: mailbox.smtpHost,
          smtpPort: String(mailbox.smtpPort),
          smtpUsername: mailbox.smtpUsername,
          smtpSecure: mailbox.smtpSecure,
          imapHost: mailbox.imapHost,
          imapPort: String(mailbox.imapPort),
          imapUsername: mailbox.imapUsername,
          imapSecure: mailbox.imapSecure,
          dailyLimit: String(mailbox.dailyLimit),
          hourlyLimit: String(mailbox.hourlyLimit),
          sendingTimezone: mailbox.sendingTimezone,
          sendingWindowStart: mailbox.sendingWindowStart,
          sendingWindowEnd: mailbox.sendingWindowEnd,
          minDelaySeconds: String(mailbox.minDelaySeconds),
          maxDelaySeconds: String(mailbox.maxDelaySeconds),
          smtpPassword: "",
          imapPassword: "",
        }
      : emptyForm,
  );
  const [sendingDays, setSendingDays] = useState<number[]>(mailbox?.sendingDays ?? [1, 2, 3, 4, 5]);
  const [usernamesTouched, setUsernamesTouched] = useState(Boolean(mailbox));

  function toggleDay(d: number) {
    setSendingDays((prev) => (prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d].sort()));
  }

  function updateEmail(email: string) {
    setForm((prev) => ({
      ...prev,
      email,
      // Spacemail (and most providers) require the full mailbox address as the SMTP/IMAP
      // username — keep both in sync automatically until the user edits a username directly.
      smtpUsername: usernamesTouched ? prev.smtpUsername : email,
      imapUsername: usernamesTouched ? prev.imapUsername : email,
    }));
  }

  function applySpacemailDefaults() {
    setForm((prev) => ({
      ...prev,
      ...SPACEMAIL_DEFAULTS,
      smtpUsername: prev.email || prev.smtpUsername,
      imapUsername: prev.email || prev.imapUsername,
    }));
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const payload: Record<string, unknown> = {
        ...form,
        sendingDays,
      };
      if (mailbox && !payload.smtpPassword) delete payload.smtpPassword;
      if (mailbox && !payload.imapPassword) delete payload.imapPassword;

      const res = await fetch(mailbox ? `/api/mailboxes/${mailbox.id}` : "/api/mailboxes", {
        method: mailbox ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ variant: "destructive", title: "Could not save mailbox", description: data.error });
        return;
      }
      toast({ title: mailbox ? "Mailbox updated" : "Mailbox created", description: "Run a connection test to verify credentials." });
      setOpen(false);
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {mailbox ? (
          <Button variant="ghost" size="sm">
            Edit
          </Button>
        ) : (
          <Button>
            <Plus className="h-4 w-4" />
            Add mailbox
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{mailbox ? "Edit mailbox" : "Connect a mailbox"}</DialogTitle>
          <DialogDescription>
            Works with any standard SMTP/IMAP provider, including Spacemail. Credentials are encrypted at rest.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Mailbox name</Label>
              <Input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Primary Outbound" />
            </div>
            <div className="space-y-1.5">
              <Label>Email address</Label>
              <Input required type="email" value={form.email} onChange={(e) => updateEmail(e.target.value)} placeholder="you@yourdomain.com" />
            </div>
          </div>

          <div className="flex items-center justify-between rounded-lg border border-white/[0.08] bg-white/[0.02] px-3 py-2">
            <p className="text-xs text-muted-foreground">
              Using Spacemail? Fill in the standard <span className="text-foreground">mail.spacemail.com</span> host/port settings automatically.
            </p>
            <Button type="button" size="sm" variant="secondary" onClick={applySpacemailDefaults}>
              <Zap className="h-3.5 w-3.5" />
              Use Spacemail defaults
            </Button>
          </div>

          <Tabs defaultValue="smtp">
            <TabsList>
              <TabsTrigger value="smtp">SMTP (sending)</TabsTrigger>
              <TabsTrigger value="imap">IMAP (receiving)</TabsTrigger>
              <TabsTrigger value="limits">Limits &amp; window</TabsTrigger>
            </TabsList>

            <TabsContent value="smtp" className="space-y-3">
              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2 space-y-1.5">
                  <Label>SMTP host</Label>
                  <Input required value={form.smtpHost} onChange={(e) => setForm({ ...form, smtpHost: e.target.value })} placeholder="mail.spacemail.com" />
                </div>
                <div className="space-y-1.5">
                  <Label>Port</Label>
                  <Input required value={form.smtpPort} onChange={(e) => setForm({ ...form, smtpPort: e.target.value })} placeholder="465" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>SMTP username</Label>
                  <Input
                    required
                    value={form.smtpUsername}
                    onChange={(e) => { setUsernamesTouched(true); setForm({ ...form, smtpUsername: e.target.value }); }}
                  />
                  <p className="text-xs text-muted-foreground">Spacemail requires your full mailbox address as the username.</p>
                </div>
                <div className="space-y-1.5">
                  <Label>SMTP password</Label>
                  <Input
                    type="password"
                    required={!mailbox}
                    value={form.smtpPassword}
                    onChange={(e) => setForm({ ...form, smtpPassword: e.target.value })}
                    placeholder={mailbox ? "Leave blank to keep current" : ""}
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>Encryption</Label>
                <Select value={form.smtpSecure} onValueChange={(v) => setForm({ ...form, smtpSecure: v })}>
                  <SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="SSL_TLS">SSL/TLS</SelectItem>
                    <SelectItem value="STARTTLS">STARTTLS</SelectItem>
                    <SelectItem value="NONE">None</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </TabsContent>

            <TabsContent value="imap" className="space-y-3">
              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2 space-y-1.5">
                  <Label>IMAP host</Label>
                  <Input required value={form.imapHost} onChange={(e) => setForm({ ...form, imapHost: e.target.value })} placeholder="mail.spacemail.com" />
                </div>
                <div className="space-y-1.5">
                  <Label>Port</Label>
                  <Input required value={form.imapPort} onChange={(e) => setForm({ ...form, imapPort: e.target.value })} placeholder="993" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>IMAP username</Label>
                  <Input
                    required
                    value={form.imapUsername}
                    onChange={(e) => { setUsernamesTouched(true); setForm({ ...form, imapUsername: e.target.value }); }}
                  />
                  <p className="text-xs text-muted-foreground">Spacemail requires your full mailbox address as the username.</p>
                </div>
                <div className="space-y-1.5">
                  <Label>IMAP password</Label>
                  <Input
                    type="password"
                    required={!mailbox}
                    value={form.imapPassword}
                    onChange={(e) => setForm({ ...form, imapPassword: e.target.value })}
                    placeholder={mailbox ? "Leave blank to keep current" : ""}
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>Encryption</Label>
                <Select value={form.imapSecure} onValueChange={(v) => setForm({ ...form, imapSecure: v })}>
                  <SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="SSL_TLS">SSL/TLS</SelectItem>
                    <SelectItem value="STARTTLS">STARTTLS</SelectItem>
                    <SelectItem value="NONE">None</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </TabsContent>

            <TabsContent value="limits" className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Daily sending limit</Label>
                  <Input type="number" min={1} value={form.dailyLimit} onChange={(e) => setForm({ ...form, dailyLimit: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label>Hourly sending limit</Label>
                  <Input type="number" min={1} value={form.hourlyLimit} onChange={(e) => setForm({ ...form, hourlyLimit: e.target.value })} />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-1.5">
                  <Label>Timezone</Label>
                  <Input value={form.sendingTimezone} onChange={(e) => setForm({ ...form, sendingTimezone: e.target.value })} placeholder="America/New_York" />
                </div>
                <div className="space-y-1.5">
                  <Label>Window start</Label>
                  <Input type="time" value={form.sendingWindowStart} onChange={(e) => setForm({ ...form, sendingWindowStart: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label>Window end</Label>
                  <Input type="time" value={form.sendingWindowEnd} onChange={(e) => setForm({ ...form, sendingWindowEnd: e.target.value })} />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>Sending days</Label>
                <div className="flex gap-1.5">
                  {DAYS.map((d) => (
                    <button
                      type="button"
                      key={d.value}
                      onClick={() => toggleDay(d.value)}
                      className={`h-8 w-10 rounded-md border text-xs font-medium transition-colors ${
                        sendingDays.includes(d.value)
                          ? "border-primary/40 bg-primary/15 text-primary"
                          : "border-white/[0.1] bg-white/[0.02] text-muted-foreground"
                      }`}
                    >
                      {d.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Min delay between sends (sec)</Label>
                  <Input type="number" min={0} value={form.minDelaySeconds} onChange={(e) => setForm({ ...form, minDelaySeconds: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label>Max delay between sends (sec)</Label>
                  <Input type="number" min={0} value={form.maxDelaySeconds} onChange={(e) => setForm({ ...form, maxDelaySeconds: e.target.value })} />
                </div>
              </div>
              <p className="text-xs text-muted-foreground">
                Randomized delay spreads sends naturally within your window — it does not guarantee inbox placement or bypass provider limits.
              </p>
            </TabsContent>
          </Tabs>

          <DialogFooter>
            <Button type="submit" disabled={loading}>
              {loading ? "Saving..." : mailbox ? "Save changes" : "Create mailbox"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Database, Server, Mail, Sparkles, Cpu, Ban, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { StatusBadge } from "@/components/status-badge";
import { useToast } from "@/components/ui/use-toast";
import { formatDate } from "@/lib/utils";

function HealthRow({ icon: Icon, label, status }: { icon: any; label: string; status?: string }) {
  return (
    <div className="flex items-center justify-between border-b border-white/[0.05] py-3 last:border-0">
      <div className="flex items-center gap-2 text-sm">
        <Icon className="h-4 w-4 text-muted-foreground" />
        {label}
      </div>
      {status ? <StatusBadge status={status} /> : <div className="h-5 w-16 animate-pulse rounded-full bg-white/[0.06]" />}
    </div>
  );
}

export default function SettingsPage() {
  const { toast } = useToast();
  const [me, setMe] = useState<any>(null);
  const [workspace, setWorkspace] = useState<any>(null);
  const [health, setHealth] = useState<any>(null);
  const [suppressions, setSuppressions] = useState<any[]>([]);
  const [profileName, setProfileName] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newSuppressEmail, setNewSuppressEmail] = useState("");

  useEffect(() => {
    fetch("/api/auth/me").then((r) => r.json()).then((d) => { setMe(d.user); setProfileName(d.user?.name ?? ""); });
    fetch("/api/workspace").then((r) => r.json()).then((d) => setWorkspace(d.workspace));
    fetch("/api/health").then((r) => r.json()).then(setHealth);
    fetch("/api/suppressions").then((r) => r.json()).then((d) => setSuppressions(d.suppressions ?? []));
  }, []);

  async function saveProfile() {
    const res = await fetch("/api/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: profileName, currentPassword: currentPassword || undefined, newPassword: newPassword || undefined }),
    });
    const data = await res.json();
    if (res.ok) {
      toast({ title: "Profile updated" });
      setCurrentPassword("");
      setNewPassword("");
    } else {
      toast({ variant: "destructive", title: "Could not update profile", description: data.error });
    }
  }

  async function saveWorkspaceName() {
    const res = await fetch("/api/workspace", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: workspace.name }),
    });
    if (res.ok) toast({ title: "Workspace updated" });
  }

  async function addSuppression() {
    if (!newSuppressEmail) return;
    const res = await fetch("/api/suppressions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: newSuppressEmail }),
    });
    if (res.ok) {
      toast({ title: "Address suppressed" });
      setNewSuppressEmail("");
      fetch("/api/suppressions").then((r) => r.json()).then((d) => setSuppressions(d.suppressions ?? []));
    }
  }

  async function removeSuppression(id: string) {
    await fetch(`/api/suppressions/${id}`, { method: "DELETE" });
    setSuppressions((prev) => prev.filter((s) => s.id !== id));
    toast({ title: "Suppression removed" });
  }

  return (
    <div>
      <PageHeader title="Settings" description="Manage your workspace, profile, and system configuration." />

      <Tabs defaultValue="workspace">
        <TabsList>
          <TabsTrigger value="workspace">Workspace</TabsTrigger>
          <TabsTrigger value="profile">Profile</TabsTrigger>
          <TabsTrigger value="security">Security &amp; Suppression</TabsTrigger>
          <TabsTrigger value="health">System health</TabsTrigger>
        </TabsList>

        <TabsContent value="workspace">
          <Card className="max-w-xl">
            <CardHeader>
              <CardTitle>Workspace</CardTitle>
              <CardDescription>General workspace details. Sending limits live on each mailbox, and AI voice settings live on the AI page.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {workspace && (
                <>
                  <div className="space-y-1.5">
                    <Label>Workspace name</Label>
                    <Input value={workspace.name} onChange={(e) => setWorkspace({ ...workspace, name: e.target.value })} />
                  </div>
                  <Button onClick={saveWorkspaceName}>Save</Button>
                </>
              )}
              <div className="grid grid-cols-2 gap-3 pt-4">
                <Link href="/mailboxes" className="rounded-lg border border-white/[0.08] p-4 text-sm hover:border-primary/40"><Mail className="mb-2 h-4 w-4 text-primary" />Mailboxes &amp; sending limits</Link>
                <Link href="/ai" className="rounded-lg border border-white/[0.08] p-4 text-sm hover:border-primary/40"><Sparkles className="mb-2 h-4 w-4 text-primary" />AI voice &amp; positioning</Link>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="profile">
          <Card className="max-w-xl">
            <CardHeader>
              <CardTitle>Profile</CardTitle>
              <CardDescription>{me?.email}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <Label>Full name</Label>
                <Input value={profileName} onChange={(e) => setProfileName(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Current password</Label>
                <Input type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} placeholder="Required to change password" />
              </div>
              <div className="space-y-1.5">
                <Label>New password</Label>
                <Input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="Leave blank to keep current password" />
              </div>
              <Button onClick={saveProfile}>Save changes</Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="security">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><Ban className="h-4 w-4" />Suppression list</CardTitle>
              <CardDescription>Every send is checked against this list immediately before SMTP delivery. Suppressed addresses can never receive campaign email.</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="mb-4 flex gap-2">
                <Input placeholder="email@example.com" value={newSuppressEmail} onChange={(e) => setNewSuppressEmail(e.target.value)} className="max-w-xs" />
                <Button onClick={addSuppression}>Suppress</Button>
              </div>
              {suppressions.length === 0 ? (
                <p className="text-sm text-muted-foreground">No suppressed addresses yet.</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow><TableHead>Email</TableHead><TableHead>Reason</TableHead><TableHead>Source</TableHead><TableHead>Date</TableHead><TableHead /></TableRow>
                  </TableHeader>
                  <TableBody>
                    {suppressions.map((s) => (
                      <TableRow key={s.id}>
                        <TableCell>{s.email}</TableCell>
                        <TableCell><StatusBadge status={s.reason} /></TableCell>
                        <TableCell className="text-xs text-muted-foreground">{s.source}</TableCell>
                        <TableCell className="text-xs text-muted-foreground">{formatDate(s.createdAt)}</TableCell>
                        <TableCell><Button size="sm" variant="ghost" onClick={() => removeSuppression(s.id)}><Trash2 className="h-3.5 w-3.5" /></Button></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="health">
          <Card className="max-w-xl">
            <CardHeader>
              <CardTitle>System health</CardTitle>
              <CardDescription>Live status of infrastructure components.</CardDescription>
            </CardHeader>
            <CardContent>
              <HealthRow icon={Database} label="Database" status={health?.database} />
              <HealthRow icon={Server} label="Redis / Queue" status={health?.redis} />
              <HealthRow icon={Mail} label="SMTP" status={health?.smtp} />
              <HealthRow icon={Mail} label="IMAP" status={health?.imap} />
              <HealthRow icon={Sparkles} label="Claude API" status={health?.claude} />
              <HealthRow icon={Cpu} label="Background workers" status={health?.workers} />
              {health && !health.claudeConfigured && (
                <p className="mt-3 rounded-md border border-warning/30 bg-warning/[0.06] p-3 text-xs text-warning">
                  ANTHROPIC_API_KEY is not set — AI features are running in mock mode for development.
                </p>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

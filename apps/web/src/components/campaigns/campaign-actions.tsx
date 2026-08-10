"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Play, Pause, Square, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";

export function CampaignActions({ campaign, size = "sm" as const }: { campaign: { id: string; status: string }; size?: "sm" | "default" }) {
  const router = useRouter();
  const { toast } = useToast();
  const [loading, setLoading] = useState<string | null>(null);

  async function run(action: string) {
    setLoading(action);
    try {
      const res = await fetch(`/api/campaigns/${campaign.id}/${action}`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        toast({ variant: "destructive", title: `Could not ${action} campaign`, description: data.error });
        return;
      }
      toast({ title: `Campaign ${action === "start" ? "started" : action === "duplicate" ? "duplicated" : action + "d"}` });
      router.refresh();
      if (action === "duplicate" && data.campaign) router.push(`/campaigns/${data.campaign.id}`);
    } finally {
      setLoading(null);
    }
  }

  return (
    <div className="flex items-center gap-1">
      {["DRAFT", "PAUSED", "SCHEDULED"].includes(campaign.status) && (
        <Button size={size} variant="secondary" disabled={!!loading} onClick={() => run("start")}>
          <Play className="h-3.5 w-3.5" />{campaign.status === "PAUSED" ? "Resume" : "Start"}
        </Button>
      )}
      {campaign.status === "RUNNING" && (
        <Button size={size} variant="secondary" disabled={!!loading} onClick={() => run("pause")}>
          <Pause className="h-3.5 w-3.5" />Pause
        </Button>
      )}
      {["RUNNING", "PAUSED"].includes(campaign.status) && (
        <Button size={size} variant="ghost" className="text-destructive hover:text-destructive" disabled={!!loading} onClick={() => { if (confirm("Stop this campaign? This cannot be undone.")) run("stop"); }}>
          <Square className="h-3.5 w-3.5" />Stop
        </Button>
      )}
      <Button size={size} variant="ghost" disabled={!!loading} onClick={() => run("duplicate")}>
        <Copy className="h-3.5 w-3.5" />Duplicate
      </Button>
    </div>
  );
}

import { Badge } from "@/components/ui/badge";

const STATUS_MAP: Record<string, { label: string; variant: "default" | "secondary" | "success" | "warning" | "destructive" | "outline" }> = {
  CONNECTED: { label: "Connected", variant: "success" },
  AUTH_FAILED: { label: "Authentication failed", variant: "destructive" },
  CONNECTION_FAILED: { label: "Connection failed", variant: "destructive" },
  CONFIG_INCOMPLETE: { label: "Configuration incomplete", variant: "warning" },
  UNTESTED: { label: "Untested", variant: "secondary" },

  DRAFT: { label: "Draft", variant: "secondary" },
  SCHEDULED: { label: "Scheduled", variant: "outline" },
  RUNNING: { label: "Running", variant: "success" },
  PAUSED: { label: "Paused", variant: "warning" },
  COMPLETED: { label: "Completed", variant: "secondary" },
  STOPPED: { label: "Stopped", variant: "destructive" },

  NEW: { label: "New", variant: "outline" },
  QUEUED: { label: "Queued", variant: "secondary" },
  CONTACTED: { label: "Contacted", variant: "default" },
  REPLIED: { label: "Replied", variant: "success" },
  INTERESTED: { label: "Interested", variant: "success" },
  NOT_INTERESTED: { label: "Not interested", variant: "destructive" },
  MEETING_BOOKED: { label: "Meeting booked", variant: "success" },
  CUSTOMER: { label: "Customer", variant: "success" },
  UNSUBSCRIBED: { label: "Unsubscribed", variant: "destructive" },
  BOUNCED: { label: "Bounced", variant: "destructive" },
  SUPPRESSED: { label: "Suppressed", variant: "destructive" },

  ACTIVE: { label: "Active", variant: "success" },

  SENT: { label: "Sent", variant: "success" },
  FAILED: { label: "Failed", variant: "destructive" },
  SKIPPED: { label: "Skipped", variant: "secondary" },
  APPROVAL_PENDING: { label: "Needs approval", variant: "warning" },
  SENDING: { label: "Sending", variant: "outline" },

  Healthy: { label: "Healthy", variant: "success" },
  Degraded: { label: "Degraded", variant: "warning" },
  Offline: { label: "Offline", variant: "destructive" },
};

export function StatusBadge({ status, className }: { status: string; className?: string }) {
  const config = STATUS_MAP[status] ?? { label: status, variant: "secondary" as const };
  return (
    <Badge variant={config.variant} dot className={className}>
      {config.label}
    </Badge>
  );
}

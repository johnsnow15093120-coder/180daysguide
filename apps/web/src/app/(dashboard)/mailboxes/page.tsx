import { Mailbox } from "lucide-react";
import { prisma } from "@mailpilot/database";
import { getCurrentUserAndWorkspace } from "@/lib/session";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/layout/empty-state";
import { MailboxFormDialog } from "@/components/mailboxes/mailbox-form-dialog";
import { MailboxList } from "@/components/mailboxes/mailbox-list";
import { serializeMailbox } from "@/lib/serializers";

export default async function MailboxesPage() {
  const { workspace } = await getCurrentUserAndWorkspace();
  const mailboxes = await prisma.mailbox.findMany({
    where: { workspaceId: workspace!.id },
    orderBy: { createdAt: "asc" },
  });

  return (
    <div>
      <PageHeader
        title="Mailboxes"
        description="Connect the SMTP/IMAP inboxes your campaigns send from and monitor for replies."
        actions={<MailboxFormDialog />}
      />
      {mailboxes.length === 0 ? (
        <EmptyState
          icon={Mailbox}
          title="No mailboxes connected yet"
          description="Connect a mailbox using any standard SMTP/IMAP provider — including Spacemail — to start sending and receiving campaign emails."
          action={<MailboxFormDialog />}
        />
      ) : (
        <MailboxList mailboxes={mailboxes.map(serializeMailbox)} />
      )}
    </div>
  );
}

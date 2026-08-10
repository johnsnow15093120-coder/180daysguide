import { PrismaClient } from "../generated/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding MailPilot AI demo workspace...");

  const passwordHash = await bcrypt.hash("Demo1234!", 12);

  const user = await prisma.user.upsert({
    where: { email: "demo@mailpilot.ai" },
    update: {},
    create: {
      email: "demo@mailpilot.ai",
      passwordHash,
      name: "Jordan Blake",
    },
  });

  const workspace = await prisma.workspace.upsert({
    where: { slug: "acme-outbound" },
    update: {},
    create: {
      name: "Acme Outbound",
      slug: "acme-outbound",
      ownerId: user.id,
      businessDescription:
        "Acme Analytics builds usage-based billing infrastructure for B2B SaaS companies.",
      targetCustomer: "VP of Finance or Revenue Operations at Series A-C SaaS companies",
      valueProposition:
        "Cut billing engineering time by 80% with drop-in usage metering and invoicing.",
      forbiddenClaims: "Never claim specific ROI percentages or guaranteed results.",
      preferredCTA: "Ask for a 15-minute call this week.",
      aiTone: "Professional",
      aiWritingStyle: "Direct",
      members: {
        create: { userId: user.id, role: "OWNER" },
      },
    },
  });

  const mailbox = await prisma.mailbox.upsert({
    where: { id: "00000000-0000-0000-0000-000000000001" },
    update: {},
    create: {
      id: "00000000-0000-0000-0000-000000000001",
      workspaceId: workspace.id,
      name: "Primary Outbound (Spacemail)",
      email: "jordan@acme-outbound.example",
      smtpHost: "mail.spacemail.com",
      smtpPort: 465,
      smtpUsername: "jordan@acme-outbound.example",
      smtpPasswordEncrypted: "unset",
      smtpSecure: "SSL_TLS",
      imapHost: "mail.spacemail.com",
      imapPort: 993,
      imapUsername: "jordan@acme-outbound.example",
      imapPasswordEncrypted: "unset",
      imapSecure: "SSL_TLS",
      dailyLimit: 120,
      hourlyLimit: 20,
      sendingTimezone: "America/New_York",
      sendingWindowStart: "08:30",
      sendingWindowEnd: "17:30",
      status: "CONFIG_INCOMPLETE",
    },
  });

  const sequence = await prisma.sequence.create({
    data: {
      workspaceId: workspace.id,
      name: "SaaS Finance Leaders — Cold Outreach",
      description: "3-step introduction sequence for RevOps and Finance leaders.",
      steps: {
        create: [
          {
            stepIndex: 0,
            name: "Initial outreach",
            subject: "Quick question about billing at {{company}}",
            body: "Hi {{first_name}},\n\nI noticed {{company}} is scaling fast in {{industry}}. Most teams at this stage end up building usage-based billing in-house, which usually eats a full quarter of engineering time.\n\nWe built Acme Analytics so RevOps and engineering can ship metered pricing in days instead of months.\n\nWorth a quick look?\n\nBest,\nJordan",
            delayDays: 0,
            delayHours: 0,
            aiPersonalize: true,
          },
          {
            stepIndex: 1,
            name: "Follow-up",
            subject: "Re: Quick question about billing at {{company}}",
            body: "Hi {{first_name}},\n\nFollowing up in case this got buried. Happy to share how similar teams in {{industry}} handled usage-based billing without a big build.\n\nOpen to a 15-minute call this week?\n\nJordan",
            delayDays: 3,
            delayHours: 0,
            aiPersonalize: true,
          },
          {
            stepIndex: 2,
            name: "Final follow-up",
            subject: "Closing the loop, {{first_name}}",
            body: "Hi {{first_name}},\n\nI'll close the loop here — if billing infrastructure becomes a priority for {{company}} later this year, feel free to reach out any time.\n\nAll the best,\nJordan",
            delayDays: 4,
            delayHours: 0,
            aiPersonalize: true,
          },
        ],
      },
    },
  });

  const leadsData = [
    {
      firstName: "Sarah",
      lastName: "Chen",
      email: "sarah.chen@northstack.io",
      company: "NorthStack",
      jobTitle: "VP of Finance",
      website: "https://northstack.io",
      industry: "DevTools SaaS",
      location: "Austin, TX",
      source: "CSV Import",
      status: "NEW" as const,
      tags: ["priority", "series-b"],
    },
    {
      firstName: "Marcus",
      lastName: "Reyes",
      email: "marcus@fluxpay.com",
      company: "FluxPay",
      jobTitle: "Head of RevOps",
      website: "https://fluxpay.com",
      industry: "Fintech",
      location: "New York, NY",
      source: "Manual",
      status: "CONTACTED" as const,
      tags: ["warm"],
    },
    {
      firstName: "Priya",
      lastName: "Nair",
      email: "priya.nair@cloudledger.ai",
      company: "CloudLedger",
      jobTitle: "CFO",
      website: "https://cloudledger.ai",
      industry: "AI Infrastructure",
      location: "San Francisco, CA",
      source: "CSV Import",
      status: "REPLIED" as const,
      tags: ["hot", "series-a"],
    },
    {
      firstName: "Daniel",
      lastName: "Okafor",
      email: "d.okafor@ledgerbeam.com",
      company: "LedgerBeam",
      jobTitle: "VP Engineering",
      website: "https://ledgerbeam.com",
      industry: "B2B SaaS",
      location: "Chicago, IL",
      source: "Manual",
      status: "NEW" as const,
      tags: [],
    },
    {
      firstName: "Elena",
      lastName: "Petrova",
      email: "elena@usagemetric.com",
      company: "UsageMetric",
      jobTitle: "Director of Finance",
      website: "https://usagemetric.com",
      industry: "Analytics SaaS",
      location: "Boston, MA",
      source: "CSV Import",
      status: "UNSUBSCRIBED" as const,
      tags: [],
    },
  ];

  const leads = [];
  for (const data of leadsData) {
    const lead = await prisma.lead.upsert({
      where: { workspaceId_email: { workspaceId: workspace.id, email: data.email } },
      update: {},
      create: { workspaceId: workspace.id, ...data },
    });
    leads.push(lead);
  }

  await prisma.suppression.upsert({
    where: {
      workspaceId_email: { workspaceId: workspace.id, email: "elena@usagemetric.com" },
    },
    update: {},
    create: {
      workspaceId: workspace.id,
      email: "elena@usagemetric.com",
      reason: "UNSUBSCRIBE",
      source: "Reply detected via IMAP",
    },
  });

  const campaign = await prisma.campaign.create({
    data: {
      workspaceId: workspace.id,
      name: "Q3 RevOps Outreach — SaaS 50-500 employees",
      description: "Targeted outreach to finance & RevOps leaders at scaling SaaS companies.",
      mailboxId: mailbox.id,
      sequenceId: sequence.id,
      dailyLimit: 60,
      sendingHoursStart: "09:00",
      sendingHoursEnd: "17:00",
      timezone: "America/New_York",
      status: "RUNNING",
      approvalMode: "APPROVAL",
      startDate: new Date(),
      campaignLeads: {
        create: leads
          .filter((l) => l.status !== "UNSUBSCRIBED")
          .map((l, idx) => ({
            leadId: l.id,
            status: "ACTIVE" as const,
            currentStep: idx === 1 ? 1 : 0,
            nextSendAt: new Date(Date.now() + (idx + 1) * 3600_000),
          })),
      },
    },
  });

  await prisma.template.createMany({
    data: [
      {
        workspaceId: workspace.id,
        name: "Cold Intro — Usage Billing",
        subject: "Quick question about billing at {{company}}",
        body: "Hi {{first_name}},\n\nI noticed {{company}} is growing quickly...",
        category: "Cold Outreach",
        tags: ["intro", "billing"],
      },
      {
        workspaceId: workspace.id,
        name: "Post-Demo Follow-up",
        subject: "Following up on our chat",
        body: "Hi {{first_name}},\n\nGreat speaking with you about {{company}}'s billing setup...",
        category: "Follow-up",
        tags: ["demo"],
      },
      {
        workspaceId: workspace.id,
        name: "Re-engagement",
        subject: "Still relevant for {{company}}?",
        body: "Hi {{first_name}},\n\nIt's been a while — wanted to check if usage-based billing is still on your radar...",
        category: "Nurture",
        tags: ["reengagement"],
      },
    ],
  });

  const thread = await prisma.emailThread.create({
    data: {
      workspaceId: workspace.id,
      mailboxId: mailbox.id,
      leadId: leads[2].id,
      campaignId: campaign.id,
      subject: "Quick question about billing at CloudLedger",
      status: "NEEDS_RESPONSE",
      isRead: false,
      lastMessageAt: new Date(),
    },
  });

  await prisma.emailMessage.create({
    data: {
      workspaceId: workspace.id,
      threadId: thread.id,
      mailboxId: mailbox.id,
      leadId: leads[2].id,
      campaignId: campaign.id,
      direction: "OUTBOUND",
      messageId: `<seed-outbound-1@acme-outbound.example>`,
      fromAddress: mailbox.email,
      toAddress: leads[2].email,
      subject: "Quick question about billing at CloudLedger",
      bodyText: "Hi Priya,\n\nI noticed CloudLedger is scaling fast in AI Infrastructure...",
      status: "SENT",
      sentAt: new Date(Date.now() - 2 * 24 * 3600_000),
      aiGenerated: true,
    },
  });

  await prisma.emailMessage.create({
    data: {
      workspaceId: workspace.id,
      threadId: thread.id,
      mailboxId: mailbox.id,
      leadId: leads[2].id,
      campaignId: campaign.id,
      direction: "INBOUND",
      messageId: `<seed-inbound-1@cloudledger.ai>`,
      inReplyTo: `<seed-outbound-1@acme-outbound.example>`,
      fromAddress: leads[2].email,
      toAddress: mailbox.email,
      subject: "Re: Quick question about billing at CloudLedger",
      bodyText:
        "Hi Jordan,\n\nThis is timely, actually — we're evaluating options right now. Can you send over pricing and maybe grab 15 minutes next week?\n\nPriya",
      status: "SENT",
      sentAt: new Date(Date.now() - 3600_000 * 5),
      classification: "INTERESTED",
      classificationConfidence: 0.94,
      classificationReason: "Lead explicitly requests pricing and a meeting.",
    },
  });

  await prisma.notification.createMany({
    data: [
      {
        workspaceId: workspace.id,
        type: "POSITIVE_REPLY",
        title: "Positive reply from Priya Nair",
        message: "CloudLedger CFO requested pricing and a meeting.",
      },
      {
        workspaceId: workspace.id,
        type: "MAILBOX_DISCONNECTED",
        title: "Mailbox needs configuration",
        message: "Primary Outbound (Spacemail) is missing SMTP/IMAP credentials.",
      },
    ],
  });

  await prisma.auditLog.createMany({
    data: [
      {
        workspaceId: workspace.id,
        userId: user.id,
        action: "CAMPAIGN_CREATED",
        entityType: "Campaign",
        entityId: campaign.id,
        metadata: { name: campaign.name },
      },
      {
        workspaceId: workspace.id,
        userId: user.id,
        action: "CAMPAIGN_STARTED",
        entityType: "Campaign",
        entityId: campaign.id,
      },
      {
        workspaceId: workspace.id,
        userId: user.id,
        action: "LEAD_IMPORTED",
        entityType: "Lead",
        metadata: { count: leadsData.length },
      },
    ],
  });

  console.log("Seed complete.");
  console.log("Login: demo@mailpilot.ai / Demo1234!");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

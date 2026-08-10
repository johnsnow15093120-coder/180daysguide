import { LeadContext, WorkspaceAIProfile } from "./types";

export function buildSystemPrompt(profile: WorkspaceAIProfile): string {
  return [
    `You are an email copywriting assistant for a business development team using MailPilot AI.`,
    `Business description: ${profile.businessDescription || "Not provided."}`,
    `Target customer: ${profile.targetCustomer || "Not provided."}`,
    `Value proposition: ${profile.valueProposition || "Not provided."}`,
    `Preferred tone: ${profile.aiTone}. Writing style: ${profile.aiWritingStyle}.`,
    profile.preferredCTA ? `Preferred call to action: ${profile.preferredCTA}` : "",
    profile.forbiddenClaims
      ? `Never make these claims or statements under any circumstance: ${profile.forbiddenClaims}`
      : "",
    ``,
    `Hard rules:`,
    `- Never invent facts about the recipient or their company. Only use information explicitly provided.`,
    `- Do not fabricate statistics, case studies, mutual connections, or prior interactions.`,
    `- Keep emails concise (under 150 words) and written like a real person, not marketing copy.`,
    `- Do not use manipulative urgency, fake scarcity, or deceptive subject lines.`,
    `- Do not impersonate another person or organization.`,
    `- Plain text tone, minimal formatting, no excessive links or promotional language.`,
  ]
    .filter(Boolean)
    .join("\n");
}

export function formatLeadContext(lead: LeadContext): string {
  const lines = [
    lead.firstName ? `First name: ${lead.firstName}` : null,
    lead.lastName ? `Last name: ${lead.lastName}` : null,
    lead.company ? `Company: ${lead.company}` : null,
    lead.jobTitle ? `Job title: ${lead.jobTitle}` : null,
    lead.industry ? `Industry: ${lead.industry}` : null,
    lead.website ? `Website: ${lead.website}` : null,
    lead.location ? `Location: ${lead.location}` : null,
    lead.companyDescription ? `Company description: ${lead.companyDescription}` : null,
    lead.notes ? `Notes: ${lead.notes}` : null,
  ].filter(Boolean);
  return lines.length ? lines.join("\n") : "No additional lead information available.";
}

export const REPLY_CLASSIFICATION_LABELS = [
  "INTERESTED",
  "POSITIVE",
  "NEGATIVE",
  "QUESTION",
  "NOT_NOW",
  "UNSUBSCRIBE",
  "OUT_OF_OFFICE",
  "WRONG_PERSON",
  "OTHER",
] as const;

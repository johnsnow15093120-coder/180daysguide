import type {
  AIService,
  AnalyzeCampaignParams,
  ClassifyReplyParams,
  DraftFollowupParams,
  EmailDraft,
  GenerateEmailParams,
  GenerateSubjectParams,
  PersonalizeEmailParams,
  ReplyClassificationResult,
  RewriteEmailParams,
  SummarizeLeadParams,
} from "./types";

/**
 * Deterministic, isolated mock adapter used when ANTHROPIC_API_KEY is not configured
 * (local development / CI). Implements the exact same interface as ClaudeAIService so
 * it can be swapped for the real implementation without touching calling code.
 */
export class MockAIService implements AIService {
  async generateEmail(params: GenerateEmailParams): Promise<EmailDraft> {
    const name = params.lead.firstName || "there";
    const company = params.lead.company || "your company";
    return {
      subject: `Quick question about ${company}`,
      body: `Hi ${name},\n\nI noticed ${company} is growing in the ${params.lead.industry || "industry"} space. ${params.profile.valueProposition || "We help teams like yours move faster."}\n\n${params.profile.preferredCTA || "Open to a quick chat this week?"}\n\nBest,\nMailPilot AI (mock draft — configure ANTHROPIC_API_KEY for real generation)`,
    };
  }

  async personalizeEmail(params: PersonalizeEmailParams): Promise<EmailDraft> {
    const name = params.lead.firstName || "there";
    const company = params.lead.company || "your company";
    const body = params.body
      .replace(/\{\{\s*first_name\s*\}\}/gi, name)
      .replace(/\{\{\s*company\s*\}\}/gi, company);
    return { subject: params.subject.replace(/\{\{\s*company\s*\}\}/gi, company), body };
  }

  async generateSubject(params: GenerateSubjectParams): Promise<string> {
    return `Quick question about ${params.lead.company || "your team"}`;
  }

  async classifyReply(params: ClassifyReplyParams): Promise<ReplyClassificationResult> {
    const text = params.incomingBody.toLowerCase();
    if (/unsubscribe|remove me|stop emailing/.test(text)) {
      return { classification: "UNSUBSCRIBE", confidence: 0.95, reason: "Contains unsubscribe language." };
    }
    if (/out of office|on vacation|automatic reply/.test(text)) {
      return { classification: "OUT_OF_OFFICE", confidence: 0.9, reason: "Automatic reply detected." };
    }
    if (/not interested|no thanks|please remove/.test(text)) {
      return { classification: "NEGATIVE", confidence: 0.8, reason: "Expresses disinterest." };
    }
    if (/interested|tell me more|pricing|schedule|call|demo/.test(text)) {
      return { classification: "INTERESTED", confidence: 0.85, reason: "Requests more information or a meeting." };
    }
    if (/wrong person|not the right/.test(text)) {
      return { classification: "WRONG_PERSON", confidence: 0.75, reason: "Indicates wrong contact." };
    }
    if (text.includes("?")) {
      return { classification: "QUESTION", confidence: 0.6, reason: "Contains a question." };
    }
    return { classification: "OTHER", confidence: 0.5, reason: "No strong signal detected (mock classifier)." };
  }

  async draftFollowup(params: DraftFollowupParams): Promise<EmailDraft> {
    const name = params.lead.firstName || "there";
    return {
      subject: "Re: our conversation",
      body: `Hi ${name},\n\nThanks for the reply. Happy to continue the conversation — let me know what works best.\n\nBest,\nMailPilot AI (mock draft)`,
    };
  }

  async summarizeLead(params: SummarizeLeadParams): Promise<string> {
    const parts = [
      params.lead.firstName ? `${params.lead.firstName}${params.lead.lastName ? " " + params.lead.lastName : ""}` : null,
      params.lead.jobTitle && params.lead.company ? `is ${params.lead.jobTitle} at ${params.lead.company}` : null,
      params.lead.industry ? `in the ${params.lead.industry} industry` : null,
    ].filter(Boolean);
    return parts.length ? `${parts.join(" ")}.` : "Limited information available for this lead.";
  }

  async analyzeCampaign(params: AnalyzeCampaignParams): Promise<string> {
    const s = params.stats;
    const replyRate = s.sent > 0 ? ((s.replies / s.sent) * 100).toFixed(1) : "0";
    return `${params.campaignName} has sent ${s.sent} emails with a ${replyRate}% reply rate (${s.positiveReplies} positive, ${s.negativeReplies} negative, ${s.bounces} bounces). (mock analysis — configure ANTHROPIC_API_KEY for AI-generated insight)`;
  }

  async rewriteEmail(params: RewriteEmailParams): Promise<EmailDraft> {
    let body = params.body;
    if (params.instruction === "shorter") {
      body = body.split("\n").slice(0, Math.ceil(body.split("\n").length / 2)).join("\n");
    }
    return { subject: params.subject, body: `${body}\n\n(mock rewrite: ${params.instruction})` };
  }
}

import Anthropic from "@anthropic-ai/sdk";
import { logger } from "../logger";
import { buildSystemPrompt, formatLeadContext, REPLY_CLASSIFICATION_LABELS } from "./prompts";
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

const log = logger.child({ module: "ai.claude" });

function extractJson<T>(text: string): T {
  const match = text.match(/\{[\s\S]*\}/);
  if (!match) throw new Error("AI response did not contain JSON");
  return JSON.parse(match[0]) as T;
}

function extractEmailDraft(text: string): EmailDraft {
  const subjectMatch = text.match(/subject\s*:\s*(.+)/i);
  const bodyMatch = text.match(/body\s*:\s*([\s\S]+)/i);
  if (subjectMatch && bodyMatch) {
    return { subject: subjectMatch[1].trim(), body: bodyMatch[1].trim() };
  }
  const lines = text.trim().split("\n");
  return { subject: lines[0]?.replace(/^subject:\s*/i, "").trim() ?? "", body: lines.slice(1).join("\n").trim() };
}

export class ClaudeAIService implements AIService {
  private client: Anthropic;
  private model: string;

  constructor(apiKey: string, model: string) {
    this.client = new Anthropic({ apiKey });
    this.model = model;
  }

  private async complete(system: string, user: string, maxTokens = 700): Promise<string> {
    const response = await this.client.messages.create({
      model: this.model,
      max_tokens: maxTokens,
      system,
      messages: [{ role: "user", content: user }],
    });
    const block = response.content.find((c) => c.type === "text");
    if (!block || block.type !== "text") throw new Error("Claude returned no text content");
    return block.text;
  }

  async generateEmail(params: GenerateEmailParams): Promise<EmailDraft> {
    const system = buildSystemPrompt(params.profile);
    const user = [
      `Write a personalized cold outreach email.`,
      `Goal: ${params.goal}`,
      params.stepContext ? `Sequence context: ${params.stepContext}` : "",
      ``,
      `Recipient information:`,
      formatLeadContext(params.lead),
      ``,
      `Respond in exactly this format:`,
      `Subject: <subject line>`,
      `Body: <email body>`,
    ]
      .filter(Boolean)
      .join("\n");
    const text = await this.complete(system, user);
    return extractEmailDraft(text);
  }

  async personalizeEmail(params: PersonalizeEmailParams): Promise<EmailDraft> {
    const system = buildSystemPrompt(params.profile);
    const user = [
      `Personalize the following base email template for this specific recipient.`,
      `Keep the same core message and length. Only adjust details that make it feel personally written for this person.`,
      `Do not add facts that are not provided below.`,
      ``,
      `Recipient information:`,
      formatLeadContext(params.lead),
      ``,
      `Base subject: ${params.subject}`,
      `Base body:\n${params.body}`,
      ``,
      `Respond in exactly this format:`,
      `Subject: <subject line>`,
      `Body: <email body>`,
    ].join("\n");
    const text = await this.complete(system, user);
    return extractEmailDraft(text);
  }

  async generateSubject(params: GenerateSubjectParams): Promise<string> {
    const system = buildSystemPrompt(params.profile);
    const user = [
      `Write a single, concise, non-clickbait subject line (under 8 words) for the email below, personalized to the recipient.`,
      `Recipient information:`,
      formatLeadContext(params.lead),
      ``,
      `Email body:\n${params.body}`,
      ``,
      `Respond with only the subject line text, nothing else.`,
    ].join("\n");
    const text = await this.complete(system, user, 60);
    return text.trim().replace(/^["']|["']$/g, "");
  }

  async classifyReply(params: ClassifyReplyParams): Promise<ReplyClassificationResult> {
    const system = [
      `You classify inbound email replies to sales outreach.`,
      `Valid categories: ${REPLY_CLASSIFICATION_LABELS.join(", ")}.`,
      `Respond ONLY with JSON: {"classification": "...", "confidence": 0.0-1.0, "reason": "..."}`,
    ].join("\n");
    const user = [
      params.originalSubject ? `Original outbound subject: ${params.originalSubject}` : "",
      `Reply subject: ${params.incomingSubject}`,
      `Reply body:\n${params.incomingBody}`,
    ]
      .filter(Boolean)
      .join("\n");
    const text = await this.complete(system, user, 300);
    const parsed = extractJson<ReplyClassificationResult>(text);
    return parsed;
  }

  async draftFollowup(params: DraftFollowupParams): Promise<EmailDraft> {
    const system = buildSystemPrompt(params.profile);
    const instructionText = params.instruction
      ? {
          shorter: "Make the reply noticeably shorter.",
          more_professional: "Make the tone more professional and executive.",
          friendlier: "Make the tone warmer and more conversational.",
        }[params.instruction]
      : "";
    const history = params.threadHistory
      .map((m) => `${m.direction === "OUTBOUND" ? "Us" : "Them"}: ${m.body}`)
      .join("\n\n");
    const user = [
      `Draft a reply to continue this email conversation.`,
      instructionText,
      `Recipient information:`,
      formatLeadContext(params.lead),
      ``,
      `Conversation so far:`,
      history,
      ``,
      `Respond in exactly this format:`,
      `Subject: <subject line>`,
      `Body: <email body>`,
    ]
      .filter(Boolean)
      .join("\n");
    const text = await this.complete(system, user);
    return extractEmailDraft(text);
  }

  async summarizeLead(params: SummarizeLeadParams): Promise<string> {
    const system = `You summarize lead research for a sales rep in 2-3 concise sentences. Only use the facts given; never invent details.`;
    const user = `Lead information:\n${formatLeadContext(params.lead)}\n\nWrite a short research summary.`;
    return (await this.complete(system, user, 200)).trim();
  }

  async analyzeCampaign(params: AnalyzeCampaignParams): Promise<string> {
    const system = `You are a sales operations analyst. Give a concise, actionable analysis (3-5 sentences) of campaign performance. Be honest about weak metrics.`;
    const s = params.stats;
    const replyRate = s.sent > 0 ? ((s.replies / s.sent) * 100).toFixed(1) : "0";
    const positiveRate = s.sent > 0 ? ((s.positiveReplies / s.sent) * 100).toFixed(1) : "0";
    const bounceRate = s.sent > 0 ? ((s.bounces / s.sent) * 100).toFixed(1) : "0";
    const user = [
      `Campaign: ${params.campaignName}`,
      `Sent: ${s.sent}`,
      `Replies: ${s.replies} (${replyRate}%)`,
      `Positive replies: ${s.positiveReplies} (${positiveRate}%)`,
      `Negative replies: ${s.negativeReplies}`,
      `Bounces: ${s.bounces} (${bounceRate}%)`,
      `Unsubscribes: ${s.unsubscribes}`,
    ].join("\n");
    return (await this.complete(system, user, 300)).trim();
  }

  async rewriteEmail(params: RewriteEmailParams): Promise<EmailDraft> {
    const instructionMap: Record<string, string> = {
      shorter: "Make this noticeably shorter while keeping the core message.",
      more_professional: "Rewrite this in a more professional, executive tone.",
      friendlier: "Rewrite this in a warmer, friendlier, more conversational tone.",
      rewrite: "Rewrite this email to be clearer and more compelling while keeping the same intent.",
    };
    const system = `You rewrite outreach emails. Do not add new facts or claims. Keep it concise.`;
    const user = [
      instructionMap[params.instruction],
      `Subject: ${params.subject}`,
      `Body:\n${params.body}`,
      ``,
      `Respond in exactly this format:`,
      `Subject: <subject line>`,
      `Body: <email body>`,
    ].join("\n");
    const text = await this.complete(system, user);
    return extractEmailDraft(text);
  }
}

export function createClaudeService(apiKey: string, model: string): AIService {
  log.info({ model }, "Initialized Claude AI service");
  return new ClaudeAIService(apiKey, model);
}

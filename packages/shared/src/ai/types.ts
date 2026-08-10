export type WorkspaceAIProfile = {
  aiTone: string;
  aiWritingStyle: string;
  businessDescription: string;
  targetCustomer: string;
  valueProposition: string;
  forbiddenClaims: string;
  preferredCTA: string;
};

export type LeadContext = {
  firstName?: string | null;
  lastName?: string | null;
  company?: string | null;
  jobTitle?: string | null;
  industry?: string | null;
  website?: string | null;
  location?: string | null;
  companyDescription?: string | null;
  notes?: string | null;
};

export type GenerateEmailParams = {
  profile: WorkspaceAIProfile;
  lead: LeadContext;
  goal: string;
  stepContext?: string;
};

export type PersonalizeEmailParams = {
  profile: WorkspaceAIProfile;
  lead: LeadContext;
  subject: string;
  body: string;
};

export type GenerateSubjectParams = {
  profile: WorkspaceAIProfile;
  lead: LeadContext;
  body: string;
};

export type ClassifyReplyParams = {
  incomingSubject: string;
  incomingBody: string;
  originalSubject?: string;
};

export type ReplyClassificationResult = {
  classification:
    | "INTERESTED"
    | "POSITIVE"
    | "NEGATIVE"
    | "QUESTION"
    | "NOT_NOW"
    | "UNSUBSCRIBE"
    | "OUT_OF_OFFICE"
    | "WRONG_PERSON"
    | "OTHER";
  confidence: number;
  reason: string;
};

export type DraftFollowupParams = {
  profile: WorkspaceAIProfile;
  lead: LeadContext;
  threadHistory: { direction: "OUTBOUND" | "INBOUND"; body: string }[];
  instruction?: "shorter" | "more_professional" | "friendlier" | undefined;
};

export type SummarizeLeadParams = {
  lead: LeadContext;
};

export type AnalyzeCampaignParams = {
  campaignName: string;
  stats: {
    sent: number;
    replies: number;
    positiveReplies: number;
    negativeReplies: number;
    bounces: number;
    unsubscribes: number;
  };
};

export type RewriteEmailParams = {
  subject: string;
  body: string;
  instruction: "shorter" | "more_professional" | "friendlier" | "rewrite";
};

export type EmailDraft = { subject: string; body: string };

export interface AIService {
  generateEmail(params: GenerateEmailParams): Promise<EmailDraft>;
  personalizeEmail(params: PersonalizeEmailParams): Promise<EmailDraft>;
  generateSubject(params: GenerateSubjectParams): Promise<string>;
  classifyReply(params: ClassifyReplyParams): Promise<ReplyClassificationResult>;
  draftFollowup(params: DraftFollowupParams): Promise<EmailDraft>;
  summarizeLead(params: SummarizeLeadParams): Promise<string>;
  analyzeCampaign(params: AnalyzeCampaignParams): Promise<string>;
  rewriteEmail(params: RewriteEmailParams): Promise<EmailDraft>;
}

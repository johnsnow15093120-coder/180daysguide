import { prisma, AIRequestType, PrismaClient } from "@mailpilot/database";
import { logger } from "../logger";
import { createClaudeService } from "./claudeService";
import { MockAIService } from "./mockService";
import type { AIService } from "./types";

export * from "./types";
export { buildSystemPrompt, formatLeadContext } from "./prompts";

const log = logger.child({ module: "ai.factory" });

let cachedService: AIService | null = null;

export function getAIService(): AIService {
  if (cachedService) return cachedService;
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (apiKey) {
    cachedService = createClaudeService(apiKey, process.env.ANTHROPIC_MODEL || "claude-sonnet-4-5");
  } else {
    log.warn("ANTHROPIC_API_KEY not set — using MockAIService (dev/test mode only)");
    cachedService = new MockAIService();
  }
  return cachedService;
}

export type AIRequestLogInput = {
  workspaceId: string;
  userId?: string | null;
  leadId?: string | null;
  campaignId?: string | null;
  type: AIRequestType;
  input: unknown;
};

/**
 * Wraps an AI call with AIRequest audit logging (section 25/32). Never throws due to
 * logging failures — a broken audit write must not block the AI feature itself.
 */
export async function withAIRequestLogging<T>(
  meta: AIRequestLogInput,
  fn: () => Promise<T>,
  db: PrismaClient = prisma,
): Promise<T> {
  const start = Date.now();
  try {
    const output = await fn();
    void db.aIRequest
      .create({
        data: {
          workspaceId: meta.workspaceId,
          userId: meta.userId ?? undefined,
          leadId: meta.leadId ?? undefined,
          campaignId: meta.campaignId ?? undefined,
          type: meta.type,
          model: process.env.ANTHROPIC_MODEL || "claude-sonnet-4-5",
          input: meta.input as any,
          output: output as any,
          durationMs: Date.now() - start,
        },
      })
      .catch((err) => log.error({ err }, "Failed to persist AIRequest log"));
    return output;
  } catch (error) {
    void db.aIRequest
      .create({
        data: {
          workspaceId: meta.workspaceId,
          userId: meta.userId ?? undefined,
          leadId: meta.leadId ?? undefined,
          campaignId: meta.campaignId ?? undefined,
          type: meta.type,
          model: process.env.ANTHROPIC_MODEL || "claude-sonnet-4-5",
          input: meta.input as any,
          error: error instanceof Error ? error.message : String(error),
          durationMs: Date.now() - start,
        },
      })
      .catch((err) => log.error({ err }, "Failed to persist AIRequest error log"));
    throw error;
  }
}

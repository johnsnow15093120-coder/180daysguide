import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@mailpilot/database";
import { normalizeEmail } from "../suppression";

describe("duplicate lead prevention", () => {
  let workspaceId: string;

  beforeAll(async () => {
    const owner = await prisma.user.create({
      data: { email: `dedupe-${randomUUID()}@test.local`, passwordHash: "x", name: "Test" },
    });
    const workspace = await prisma.workspace.create({
      data: { name: "Dedupe Test", slug: `dedupe-${randomUUID()}`, ownerId: owner.id },
    });
    workspaceId = workspace.id;
  });

  afterAll(async () => {
    await prisma.lead.deleteMany({ where: { workspaceId } });
    await prisma.workspace.delete({ where: { id: workspaceId } }).catch(() => undefined);
    await prisma.$disconnect();
  });

  it("enforces one lead per normalized email per workspace at the database level", async () => {
    const rawEmail = `Sarah.Chen+test@Example.COM`;
    await prisma.lead.create({ data: { workspaceId, email: normalizeEmail(rawEmail), firstName: "Sarah" } });

    // Same address with different casing/whitespace must normalize to the same key and collide.
    await expect(
      prisma.lead.create({ data: { workspaceId, email: normalizeEmail("  sarah.chen+test@example.com  "), firstName: "Duplicate" } }),
    ).rejects.toThrow();

    const count = await prisma.lead.count({ where: { workspaceId, email: normalizeEmail(rawEmail) } });
    expect(count).toBe(1);
  });
});

import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@mailpilot/database";
import { assertWorkspaceMember, ForbiddenError } from "../workspace";

describe("workspace authorization", () => {
  let workspaceId: string;
  let memberUserId: string;
  let outsiderUserId: string;

  beforeAll(async () => {
    const owner = await prisma.user.create({
      data: { email: `owner-${randomUUID()}@test.local`, passwordHash: "x", name: "Owner" },
    });
    const outsider = await prisma.user.create({
      data: { email: `outsider-${randomUUID()}@test.local`, passwordHash: "x", name: "Outsider" },
    });
    memberUserId = owner.id;
    outsiderUserId = outsider.id;

    const workspace = await prisma.workspace.create({
      data: {
        name: "Authz Test",
        slug: `authz-${randomUUID()}`,
        ownerId: owner.id,
        members: { create: { userId: owner.id, role: "OWNER" } },
      },
    });
    workspaceId = workspace.id;
  });

  afterAll(async () => {
    await prisma.workspaceMember.deleteMany({ where: { workspaceId } });
    await prisma.workspace.delete({ where: { id: workspaceId } }).catch(() => undefined);
    await prisma.user.delete({ where: { id: memberUserId } }).catch(() => undefined);
    await prisma.user.delete({ where: { id: outsiderUserId } }).catch(() => undefined);
    await prisma.$disconnect();
  });

  it("allows a workspace member through", async () => {
    await expect(assertWorkspaceMember(prisma, memberUserId, workspaceId)).resolves.toBeUndefined();
  });

  it("rejects a user who is not a member of the workspace, even with a valid-looking workspaceId", async () => {
    await expect(assertWorkspaceMember(prisma, outsiderUserId, workspaceId)).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("rejects a nonexistent workspaceId", async () => {
    await expect(assertWorkspaceMember(prisma, memberUserId, randomUUID())).rejects.toBeInstanceOf(ForbiddenError);
  });
});

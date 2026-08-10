import { describe, expect, it } from "vitest";
import { serializeMailbox } from "../serializers";

describe("serializeMailbox", () => {
  it("never includes encrypted credential fields in the API response", () => {
    const mailbox = {
      id: "1",
      name: "Primary",
      email: "a@b.com",
      smtpPasswordEncrypted: "iv:tag:ciphertext",
      imapPasswordEncrypted: "iv:tag:ciphertext",
      smtpHost: "smtp.example.com",
    } as any;

    const safe = serializeMailbox(mailbox);

    expect(safe).not.toHaveProperty("smtpPasswordEncrypted");
    expect(safe).not.toHaveProperty("imapPasswordEncrypted");
    expect(safe.smtpHost).toBe("smtp.example.com");
  });
});

import { describe, expect, it } from "vitest";
import { encryptSecret, decryptSecret, isEncryptedPayload } from "../crypto";

const KEY = "test-encryption-key-please-do-not-use-in-prod";

describe("credential encryption", () => {
  it("round-trips a plaintext secret", () => {
    const encrypted = encryptSecret("super-secret-smtp-password", KEY);
    expect(encrypted).not.toContain("super-secret-smtp-password");
    expect(decryptSecret(encrypted, KEY)).toBe("super-secret-smtp-password");
  });

  it("produces different ciphertext for the same input each time (random IV)", () => {
    const a = encryptSecret("same-password", KEY);
    const b = encryptSecret("same-password", KEY);
    expect(a).not.toBe(b);
  });

  it("fails to decrypt with the wrong key", () => {
    const encrypted = encryptSecret("secret", KEY);
    expect(() => decryptSecret(encrypted, "a-completely-different-key")).toThrow();
  });

  it("recognizes its own output format", () => {
    const encrypted = encryptSecret("secret", KEY);
    expect(isEncryptedPayload(encrypted)).toBe(true);
    expect(isEncryptedPayload("plaintext-placeholder")).toBe(false);
  });
});

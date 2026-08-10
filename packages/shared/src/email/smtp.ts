import nodemailer, { Transporter } from "nodemailer";
import { EncryptionType } from "@mailpilot/database";
import { logger } from "../logger";
import { redactSecretFromText } from "../crypto";

const log = logger.child({ module: "email.smtp" });

export type SmtpConfig = {
  host: string;
  port: number;
  username: string;
  password: string;
  secure: EncryptionType;
};

export type OutboundEmail = {
  from: string;
  to: string;
  subject: string;
  text?: string;
  html?: string;
  messageId: string;
  inReplyTo?: string;
  references?: string;
  headers?: Record<string, string>;
};

export type SmtpSendResult = {
  success: boolean;
  response?: string;
  errorCode?: "AUTH_FAILED" | "CONNECTION_FAILED" | "INVALID_RECIPIENT" | "UNKNOWN_ERROR";
  errorMessage?: string;
};

export type SmtpTestResult = {
  success: boolean;
  status: "CONNECTED" | "AUTH_FAILED" | "CONNECTION_FAILED";
  message: string;
};

function buildTransportOptions(config: SmtpConfig) {
  return {
    host: config.host,
    port: config.port,
    secure: config.secure === "SSL_TLS",
    requireTLS: config.secure === "STARTTLS",
    auth: { user: config.username, pass: config.password },
    connectionTimeout: 15_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
  };
}

export function createSmtpTransport(config: SmtpConfig): Transporter {
  return nodemailer.createTransport(buildTransportOptions(config));
}

export async function testSmtpConnection(config: SmtpConfig): Promise<SmtpTestResult> {
  const transporter = createSmtpTransport(config);
  try {
    await transporter.verify();
    return { success: true, status: "CONNECTED", message: "SMTP connection successful." };
  } catch (error) {
    const rawMessage = error instanceof Error ? error.message : String(error);
    const message = redactSecretFromText(rawMessage, config.password);
    log.warn({ err: message, host: config.host }, "SMTP test connection failed");
    const authFailed = /auth|credentials|invalid login|username|password/i.test(message);
    return {
      success: false,
      status: authFailed ? "AUTH_FAILED" : "CONNECTION_FAILED",
      message: authFailed
        ? "SMTP authentication failed. Check the username and password."
        : "Could not connect to the SMTP server. Check the host, port, and encryption settings.",
    };
  } finally {
    transporter.close();
  }
}

export async function sendMail(config: SmtpConfig, email: OutboundEmail): Promise<SmtpSendResult> {
  const transporter = createSmtpTransport(config);
  try {
    const info = await transporter.sendMail({
      from: email.from,
      to: email.to,
      subject: email.subject,
      text: email.text,
      html: email.html,
      messageId: email.messageId,
      inReplyTo: email.inReplyTo,
      references: email.references,
      headers: email.headers,
    });
    return { success: true, response: info.response };
  } catch (error) {
    const rawMessage = error instanceof Error ? error.message : String(error);
    const message = redactSecretFromText(rawMessage, config.password);
    log.error({ err: message, to: email.to }, "SMTP send failed");
    let errorCode: SmtpSendResult["errorCode"] = "UNKNOWN_ERROR";
    if (/auth|credentials|invalid login/i.test(message)) errorCode = "AUTH_FAILED";
    else if (/econnrefused|etimedout|enotfound|connect/i.test(message)) errorCode = "CONNECTION_FAILED";
    else if (/recipient|mailbox unavailable|user unknown|no such user/i.test(message)) {
      errorCode = "INVALID_RECIPIENT";
    }
    return { success: false, errorCode, errorMessage: message };
  } finally {
    transporter.close();
  }
}

import nodemailer, { Transporter } from "nodemailer";
import { config } from "../config/env";
import { logger } from "./logger";

let transporter: Transporter | null = null;

function getTransporter() {
  if (!config.smtp.host) return null;
  transporter ??= nodemailer.createTransport({
    host: config.smtp.host,
    port: config.smtp.port,
    secure: config.smtp.secure,
    auth: config.smtp.user ? { user: config.smtp.user, pass: config.smtp.pass } : undefined,
  });
  return transporter;
}

export interface Mail {
  to: string;
  subject: string;
  text: string;
}

/** Messages sent while no SMTP server is configured (useful in development and tests). */
export const outbox: Mail[] = [];

/**
 * Sends an email. Without SMTP settings the message is logged instead, so
 * local development works without a mail server. Failures never break the
 * request that triggered the email.
 */
export async function sendMail(mail: Mail) {
  const transport = getTransporter();
  if (!transport) {
    if (config.isTest) outbox.push(mail);
    // Bodies can contain password-reset links, so production logs never include them.
    else if (config.isProduction) logger.warn({ to: mail.to, subject: mail.subject }, "Email not sent: SMTP is not configured");
    else logger.info({ to: mail.to, subject: mail.subject, text: mail.text }, "Email (SMTP not configured)");
    return;
  }
  try {
    await transport.sendMail({ from: config.smtp.from, ...mail });
  } catch (error) {
    logger.error({ err: error, to: mail.to, subject: mail.subject }, "Failed to send email");
  }
}

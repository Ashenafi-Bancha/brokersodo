import "server-only";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import type { ReactElement } from "react";
import { render } from "@react-email/components";
import { Resend } from "resend";

/*
 * Sends one email through Resend (resend.com).
 *   RESEND_API_KEY  required to send; without it nothing is sent
 *   EMAIL_FROM      e.g. "BrokerSodo <noreply@brokersodo.com>" (the domain must be verified in Resend)
 * In development without a key, each email is saved to .email-outbox/ as an HTML file instead.
 * Never throws: an email problem must not break the form the visitor just sent.
 */
const DEFAULT_FROM = "BrokerSodo <noreply@brokersodo.com>";
let client: Resend | null = null;

export function emailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY);
}

export async function sendEmail(msg: { to: string[]; subject: string; react: ReactElement; replyTo?: string | null; tag: string }): Promise<void> {
  const to = [...new Set(msg.to.map((t) => t.trim().toLowerCase()).filter(Boolean))];
  if (!to.length) return;
  try {
    const [html, text] = await Promise.all([render(msg.react), render(msg.react, { plainText: true })]);
    if (!emailConfigured()) {
      if (process.env.NODE_ENV !== "production") await saveToOutbox(msg.tag, to, msg.subject, html);
      else console.warn(`[email] RESEND_API_KEY is not set; "${msg.subject}" was not sent.`);
      return;
    }
    client ??= new Resend(process.env.RESEND_API_KEY);
    const { error } = await client.emails.send({
      from: process.env.EMAIL_FROM || DEFAULT_FROM,
      to,
      subject: msg.subject,
      html,
      text,
      ...(msg.replyTo ? { replyTo: msg.replyTo } : {}),
      tags: [{ name: "type", value: msg.tag.replace(/[^a-zA-Z0-9_-]/g, "_") }],
    });
    if (error) console.error(`[email] ${msg.tag} not sent:`, error.name, error.message);
  } catch (e) {
    console.error(`[email] ${msg.tag} failed:`, e);
  }
}

async function saveToOutbox(tag: string, to: string[], subject: string, html: string) {
  const dir = path.join(process.cwd(), ".email-outbox");
  await mkdir(dir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const header = `<!-- To: ${to.join(", ")} | Subject: ${subject.replace(/--/g, "-")} -->\n`;
  await writeFile(path.join(dir, `${stamp}-${tag}.html`), header + html);
  console.info(`[email] saved to .email-outbox (${tag} → ${to.join(", ")})`);
}

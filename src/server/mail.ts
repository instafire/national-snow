import { createTransport } from "nodemailer";
import { db } from "./db";
import { CONTACT } from "../lib/brand";

const { SMTP_URL, MAIL_FROM, PUBLIC_URL, OFFICE_EMAIL } = process.env;
export const mailEnabled = Boolean(SMTP_URL && MAIL_FROM && PUBLIC_URL?.startsWith("https://"));
const transport = mailEnabled ? createTransport(SMTP_URL!) : null;
export const publicOrigin = PUBLIC_URL ? new URL(PUBLIC_URL).origin : null;

async function send(to: string, subject: string, text: string) {
  if (!transport) return false;
  try {
    await transport.sendMail({
      from: MAIL_FROM,
      to: { name: "", address: to },
      subject,
      text,
      disableFileAccess: true,
      disableUrlAccess: true,
    });
    return true;
  } catch {
    console.warn("[mail] Delivery failed. Check SMTP configuration and provider logs.");
    return false;
  }
}

// Reset links expire quickly. Never copy a reset token to the general outbox.
export function sendReset(to: string, url: string) {
  return send(
    to,
    "Reset your National Snow password",
    "Use this one-time link within an hour to choose a new password.\n\n" +
      url +
      "\n\nIf you didn't request this, you can ignore it or contact our office at " +
      CONTACT.phone +
      ".",
  );
}

export function notifyOffice(subject: string) {
  if (!mailEnabled) return;
  db.run("INSERT INTO mail_queue(recipient,subject,body) VALUES (?,?,?)", [
    OFFICE_EMAIL || CONTACT.email,
    subject,
    "Sign in to review this request at " + publicOrigin + "/admin",
  ]);
}

type Subscription = { id: number; email: string; unsubscribe_token: string };
export function queueAlert(alertId: number, title: string, body: string) {
  const subscribers = db.query("SELECT id,email,unsubscribe_token FROM subscribers").all() as Subscription[];
  const add = db.prepare(
    "INSERT INTO mail_queue(recipient,subject,body,subscriber_id,alert_id) VALUES(?,?,?,?,?)",
  );
  for (const s of subscribers) {
    add.run(
      s.email,
      title,
      body +
        "\n\nNational Snow Removal · " +
        CONTACT.yard +
        ", " +
        CONTACT.city +
        ", ON\n" +
        CONTACT.phone +
        "\nUnsubscribe: " +
        publicOrigin +
        "/unsubscribe?token=" +
        s.unsubscribe_token,
      s.id,
      alertId,
    );
  }
  return subscribers.length;
}

let sending = false;
export async function drainOutbox() {
  if (!mailEnabled || sending) return;
  sending = true;
  try {
    for (let i = 0; i < 20; i++) {
      const item = db
        .query("SELECT * FROM mail_queue WHERE next_attempt<=datetime('now') AND attempts<4 ORDER BY id LIMIT 1")
        .get() as { id: number; recipient: string; subject: string; body: string } | null;
      if (!item) break;
      if (await send(item.recipient, item.subject, item.body))
        db.run("DELETE FROM mail_queue WHERE id=? AND recipient=? AND body=? AND subject=?", [
          item.id,
          item.recipient,
          item.body,
          item.subject,
        ]);
      else
        db.run(
          "UPDATE mail_queue SET attempts=attempts+1, next_attempt=datetime('now','+10 minutes') WHERE id=? AND recipient=? AND body=? AND subject=?",
          [item.id, item.recipient, item.body, item.subject],
        );
    }
  } finally {
    sending = false;
  }
}

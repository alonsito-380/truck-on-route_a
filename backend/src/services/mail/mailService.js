import nodemailer from 'nodemailer';
import { env } from '../../config/env.js';

// SMTP from SMTP_* (Mailpit in development, Brevo in production; research.md R11). Tests use
// jsonTransport: nothing leaves the process and the messages are kept for assertions.
let transport = null;
const sentInTests = [];

function getTransport() {
  if (transport) return transport;
  if (env.NODE_ENV === 'test') {
    transport = nodemailer.createTransport({ jsonTransport: true });
  } else {
    transport = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_PORT === 465,
      auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASSWORD } : undefined,
    });
  }
  return transport;
}

/** Sends { to, subject, text, html } from MAIL_FROM. */
export async function sendMail({ to, subject, text, html }) {
  const info = await getTransport().sendMail({ from: env.MAIL_FROM, to, subject, text, html });
  if (env.NODE_ENV === 'test') sentInTests.push(JSON.parse(info.message));
  return info;
}

/** For tests: messages sent with jsonTransport, oldest first. */
export function getSentMail() {
  return [...sentInTests];
}

export function clearSentMail() {
  sentInTests.length = 0;
}

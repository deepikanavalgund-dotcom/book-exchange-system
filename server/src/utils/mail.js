import nodemailer from 'nodemailer';
import { config } from '../config.js';

const transport = config.smtp.host
  ? nodemailer.createTransport({
      host: config.smtp.host, port: config.smtp.port, secure: config.smtp.port === 465,
      auth: config.smtp.user ? { user: config.smtp.user, pass: config.smtp.pass } : undefined,
    })
  : null;

export async function sendMail({ to, subject, html, text }) {
  if (!transport) {
    // Development fallback: SMTP is not configured, so print the message instead of pretending it was sent.
    console.log(`\n[mail:not-configured] To: ${to}\nSubject: ${subject}\n${text || html}\n`);
    return { delivered: false };
  }
  await transport.sendMail({ from: config.smtp.from, to, subject, html, text });
  return { delivered: true };
}

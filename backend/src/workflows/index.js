import fetch from 'node-fetch';
import nodemailer from 'nodemailer';
import dotenv from 'dotenv';

dotenv.config();

const EMAIL_FROM = process.env.WORKFLOW_EMAIL_FROM;
const EMAIL_TO = process.env.WORKFLOW_EMAIL_TO;
const SMTP_URL = process.env.WORKFLOW_SMTP_URL; // e.g. smtp://user:pass@smtp.example.com:587
const WEBHOOK_URL = process.env.WORKFLOW_WEBHOOK_URL; // optional webhook to notify

let transporter = null;
if (SMTP_URL && EMAIL_FROM && EMAIL_TO) {
  try {
    transporter = nodemailer.createTransport(SMTP_URL);
  } catch (e) {
    console.error('Failed to create nodemailer transport:', e.message || e);
    transporter = null;
  }
}

export async function runWorkflow(event, data) {
  // Simple workflow: on product.created -> send email and POST webhook if configured
  if (event === 'product.created') {
    const subject = `Nuevo producto creado: ${data.nombre ?? data.name ?? data.id ?? ''}`;
    const text = `Se creó un nuevo producto:\n${JSON.stringify(data, null, 2)}`;

    const promises = [];

    if (transporter) {
      promises.push(sendEmail({ subject, text }));
    } else {
      console.log('Email not sent: transporter not configured (WORKFLOW_SMTP_URL / WORKFLOW_EMAIL_FROM / WORKFLOW_EMAIL_TO)');
    }

    if (WEBHOOK_URL) {
      promises.push(callWebhook(WEBHOOK_URL, { event, data }));
    } else {
      console.log('Webhook not configured: WORKFLOW_WEBHOOK_URL');
    }

    return Promise.allSettled(promises).then(results => ({ results }));
  }

  // default: no-op
  return { ok: true };
}

async function sendEmail({ subject, text }) {
  if (!transporter) throw new Error('No transporter configured');
  const info = await transporter.sendMail({ from: EMAIL_FROM, to: EMAIL_TO, subject, text });
  console.log('Workflow email sent:', info.response ?? info);
  return info;
}

async function callWebhook(url, body) {
  const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (!res.ok) throw new Error(`Webhook status ${res.status}`);
  const json = await res.json().catch(()=>null);
  console.log('Webhook called, status', res.status);
  return { status: res.status, body: json };
}

export default { runWorkflow };

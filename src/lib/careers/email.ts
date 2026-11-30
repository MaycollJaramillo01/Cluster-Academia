import { site } from '@/lib/site';
import { ownerEmails } from './auth';
import { careersWebhookUrl, previewEmailAllowed } from '@/lib/preview-safety';
import type { Application } from './types';

function asText(value: unknown) {
  return String(value ?? '').trim();
}

export function buildApplicationEmail(application: Application) {
  const files = application.files.length
    ? application.files.map((file) => `- ${file.originalName} (${file.field})`).join('\n')
    : '—';

  return [
    `Nueva postulación · ${application.jobSlug}`,
    '',
    `Nombre: ${application.name}`,
    `Email: ${application.email}`,
    `WhatsApp: ${application.whatsapp}`,
    `País: ${application.country}`,
    `Aspiración salarial (USD): ${application.salaryUsd}`,
    `Portafolio URL: ${application.portfolioUrl || '—'}`,
    `LinkedIn: ${application.linkedin || '—'}`,
    `Archivos:`,
    files,
    '',
    `Perfil: ${site.url}/postulaciones/${application.id}`,
  ].join('\n');
}

export async function sendCareersResetEmail(to: string, resetUrl: string) {
  const subject = 'Restablecer contraseña · Selección Cluster';
  const text = [
    'Hola,',
    '',
    'Pediste restablecer la contraseña del tablero de selección.',
    'Este enlace vale 1 hora:',
    resetUrl,
    '',
    'Si no lo pediste, ignorá este correo.',
  ].join('\n');
  const apiKey = process.env.RESEND_API_KEY;
  const webhook = careersWebhookUrl();

  if (webhook) {
    try {
      const response = await fetch(webhook, {
        method: 'POST',
        signal: AbortSignal.timeout(8_000),
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          source: 'cluster-website-careers-reset',
          to,
          subject,
          body: text,
          resetUrl,
        }),
      });
      if (!response.ok) throw new Error(`Webhook respondió ${response.status}`);
    } catch (error) {
      console.error('[careers] reset webhook error:', error);
    }
  }

  if (!apiKey || !previewEmailAllowed(to)) {
    console.info('[careers] reset email unavailable: RESEND_API_KEY is not configured');
    return;
  }

  const from = process.env.CONTACT_FROM_EMAIL || 'Cluster Media <onboarding@resend.dev>';
  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      signal: AbortSignal.timeout(8_000),
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ from, to: [to], subject, text }),
    });
    if (!response.ok) throw new Error(`Resend respondió ${response.status}`);
  } catch (error) {
    console.error('[careers] reset email error:', error);
  }
}

export async function notifyApplication(application: Application, deliveredChannels: { webhook: boolean; email: boolean }, recordDelivery: (channel: 'webhook' | 'email') => Promise<void>) {
  const subject = `Postulación · Editor de video · ${application.name}`;
  const body = buildApplicationEmail(application);
  const apiKey = process.env.RESEND_API_KEY;
  const webhook = careersWebhookUrl();
  let delivered = deliveredChannels.webhook || deliveredChannels.email;
  let failed = false;

  if (webhook && !deliveredChannels.webhook) {
    let accepted = false;
    try {
      const response = await fetch(webhook, {
        method: 'POST',
        signal: AbortSignal.timeout(8_000),
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          source: 'cluster-website-careers',
          to: site.email,
          subject,
          application,
          body,
        }),
      });
      if (!response.ok) throw new Error(`Webhook respondió ${response.status}`);
      accepted = true;
    } catch (error) {
      console.error('[careers] webhook error:', error);
      failed = true;
    }
    if (accepted) {
      await recordDelivery('webhook');
      delivered = true;
    }
  }

  if (!apiKey || deliveredChannels.email) return delivered && !failed;
  if (!previewEmailAllowed(site.email)) return false;

  const from = process.env.CONTACT_FROM_EMAIL || 'Cluster Media <onboarding@resend.dev>';
  let accepted = false;
  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      signal: AbortSignal.timeout(8_000),
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: [site.email],
        reply_to: asText(application.email) || undefined,
        subject,
        text: body,
      }),
    });
    if (!response.ok) throw new Error(`Resend respondió ${response.status}`);
    accepted = true;
  } catch (error) {
    console.error('[careers] email error:', error);
    failed = true;
  }
  if (accepted) {
    await recordDelivery('email');
    delivered = true;
  }
  return delivered && !failed;
}

async function sendTextEmail(to: string[], subject: string, text: string, source: string) {
  const webhook = careersWebhookUrl();
  const apiKey = process.env.RESEND_API_KEY;

  if (webhook) {
    try {
      const response = await fetch(webhook, {
        method: 'POST',
        signal: AbortSignal.timeout(8_000),
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ source, to, subject, body: text }),
      });
      if (!response.ok) throw new Error(`Webhook respondió ${response.status}`);
    } catch (error) {
      console.error(`[careers] ${source} webhook error:`, error);
    }
  }

  if (!apiKey || !previewEmailAllowed(to)) {
    console.info(`[careers] ${source}: RESEND_API_KEY no está configurada`);
    return;
  }

  const from = process.env.CONTACT_FROM_EMAIL || 'Cluster Media <onboarding@resend.dev>';
  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      signal: AbortSignal.timeout(8_000),
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ from, to, subject, text }),
    });
    if (!response.ok) throw new Error(`Resend respondió ${response.status}`);
  } catch (error) {
    console.error(`[careers] ${source} email error:`, error);
  }
}

export async function notifyUserSignup(input: { name: string; email: string }) {
  const boardUrl = `${site.url}/postulaciones/equipo`;
  const subject = `Nuevo acceso pendiente · ${input.name}`;
  const text = [
    'Hay un pedido de acceso al tablero de selección.',
    '',
    `Nombre: ${input.name}`,
    `Correo: ${input.email}`,
    '',
    `Revisalo acá: ${boardUrl}`,
  ].join('\n');
  await sendTextEmail(
    ownerEmails(),
    subject,
    text,
    'cluster-website-careers-signup',
  );
}

export async function notifyUserApproved(to: string, name: string) {
  const boardUrl = `${site.url}/postulaciones`;
  const subject = 'Ya podés entrar al tablero de selección · Cluster';
  const text = [
    `Hola ${name || ''},`.trim(),
    '',
    'Un admin de Cluster aprobó tu acceso al tablero de selección.',
    `Entrá con tu correo y contraseña: ${boardUrl}`,
  ].join('\n');
  await sendTextEmail([to], subject, text, 'cluster-website-careers-approved');
}

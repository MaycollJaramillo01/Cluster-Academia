export function previewEmailAllowed(recipients: string | string[]) {
  if (process.env.VERCEL_ENV !== 'preview') return true;
  const allowlist = new Set((process.env.PREVIEW_EMAIL_ALLOWLIST || '').split(',').map((email) => email.trim().toLowerCase()).filter(Boolean));
  const addresses = Array.isArray(recipients) ? recipients : [recipients];
  return addresses.length > 0 && addresses.every((email) => allowlist.has(email.trim().toLowerCase()));
}

export function careersWebhookUrl() {
  return (process.env.VERCEL_ENV === 'preview' ? process.env.QA_CONTACT_WEBHOOK_URL : process.env.CONTACT_WEBHOOK_URL)?.trim() || '';
}

import { createHmac, timingSafeEqual } from 'crypto';
import { cookies } from 'next/headers';
import { signingSecret } from '@/lib/crm/session';

export const ACADEMIA_COOKIE = 'cluster_academia';

export const academiaCookieOptions = {
  httpOnly: true,
  sameSite: 'lax' as const,
  path: '/',
  maxAge: 60 * 60 * 24 * 90,
  secure: process.env.NODE_ENV === 'production',
};

function sign(value: string) {
  return createHmac('sha256', signingSecret()).update(`academia:${value}`).digest('base64url');
}

function verified(value: string, sig: string) {
  const a = Buffer.from(sig);
  const b = Buffer.from(sign(value));
  return a.length === b.length && timingSafeEqual(a, b);
}

// La caducidad va firmada para que el servidor también la pueda comprobar.
export function academiaCookieValue(id: string) {
  const payload = `${id}.${Math.floor(Date.now() / 1000) + academiaCookieOptions.maxAge}`;
  return `${payload}.${sign(payload)}`;
}

export async function academiaPersonId() {
  const jar = await cookies();
  const raw = jar.get(ACADEMIA_COOKIE)?.value || '';
  const cut = raw.lastIndexOf('.');
  if (cut < 1) return '';
  const payload = raw.slice(0, cut);
  const expiryCut = payload.lastIndexOf('.');
  if (expiryCut < 1 || !verified(payload, raw.slice(cut + 1))) return '';
  const expires = payload.slice(expiryCut + 1);
  if (!/^\d+$/.test(expires) || Number(expires) <= Math.floor(Date.now() / 1000)) return '';
  return payload.slice(0, expiryCut);
}

export async function setAcademiaPerson(id: string) {
  const jar = await cookies();
  jar.set(ACADEMIA_COOKIE, academiaCookieValue(id), academiaCookieOptions);
}

export async function clearAcademiaPerson() {
  const jar = await cookies();
  jar.delete(ACADEMIA_COOKIE);
}

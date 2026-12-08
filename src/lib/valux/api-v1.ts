import { createHmac, timingSafeEqual } from 'node:crypto';
import { NextResponse } from 'next/server';
import { signingSecret } from '@/lib/crm/session';
import type { StaffRole } from '@/lib/crm/roles';
import type { ValuxPerson } from './data';
import { academiaPersonId } from './session';

const TOKEN_MS = 1000 * 60 * 60 * 24 * 30;

function sign(payload: string) {
  return createHmac('sha256', signingSecret()).update(`academia_api:${payload}`).digest('base64url');
}

export function issueApiToken(personId: string) {
  const payload = Buffer.from(JSON.stringify({ id: personId, exp: Date.now() + TOKEN_MS })).toString('base64url');
  return `${payload}.${sign(payload)}`;
}

export async function readAcademiaPersonId(request: Request) {
  return readApiPersonId(request) || (await academiaPersonId());
}

export function readApiPersonId(request: Request): string {
  const header = request.headers.get('authorization') || '';
  if (!header.startsWith('Bearer ')) return '';
  const token = header.slice(7).trim();
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return '';
  const expected = sign(payload);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return '';
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString()) as { id?: string; exp?: number };
    if (!data.id || typeof data.exp !== 'number' || data.exp < Date.now()) return '';
    return data.id;
  } catch {
    return '';
  }
}

export function corsHeaders(request: Request): Record<string, string> {
  const origin = request.headers.get('origin') || '';
  const allowed = new Set(
    [
      'http://localhost:8081',
      'http://localhost:19006',
      'http://localhost:3000',
      process.env.ACADEMIA_BASE_URL?.trim() || '',
      process.env.EXPO_PUBLIC_WEB_ORIGIN?.trim() || '',
    ].filter(Boolean),
  );
  const allowOrigin =
    origin && (allowed.has(origin) || process.env.NODE_ENV !== 'production')
      ? origin
      : process.env.NODE_ENV !== 'production'
        ? '*'
        : process.env.EXPO_PUBLIC_WEB_ORIGIN?.trim() || process.env.ACADEMIA_BASE_URL?.trim() || '';
  const headers: Record<string, string> = {
    'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Cache-Control': 'no-store',
    Vary: 'Origin',
  };
  if (allowOrigin) headers['Access-Control-Allow-Origin'] = allowOrigin;
  return headers;
}

export function optionsResponse(request: Request) {
  return new Response(null, { status: 204, headers: corsHeaders(request) });
}

export function jsonResponse(request: Request, body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: corsHeaders(request) });
}

export function withCors(request: Request, response: Response) {
  const headers = new Headers(response.headers);
  // Respeta el Cache-Control de la respuesta: las descargas privadas van con «private, no-store».
  for (const [key, value] of Object.entries(corsHeaders(request))) {
    if (key !== 'Cache-Control' || !headers.has(key)) headers.set(key, value);
  }
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

export function mapPersonDto(person: ValuxPerson & { phone?: string }, xp = 0, role: 'alumno' | StaffRole = 'alumno') {
  return {
    id: person.id,
    name: person.name,
    email: person.email,
    phone: person.phone || '',
    bio: person.bio,
    niche: person.niche,
    instagramUrl: person.instagram_url,
    portfolioUrl: person.portfolio_url,
    paypalEmail: person.paypal_email,
    consentEmail: person.consent_email,
    consentWhatsapp: person.consent_whatsapp,
    reminders: !person.reminders_off,
    photoUrl: person.photo_url || '',
    xp,
    role,
  };
}

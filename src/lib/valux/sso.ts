import { createHmac, createPublicKey, timingSafeEqual, verify } from 'node:crypto';
import { signingSecret } from '@/lib/crm/session';
import { getPersonByEmail } from '@/lib/valux/data';
import { ensurePerson } from '@/lib/valux/fulfill';
import { trackEvent } from '@/lib/valux/events';
import { academiaBase } from '@/lib/valux/api-checkout';

export class SsoError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

type Jwk = { kid?: string; kty?: string; n?: string; e?: string; alg?: string };
type Claims = { email: string; name: string; nonce: string };

const keyCache = new Map<string, { keys: Jwk[]; exp: number }>();

function audiences(names: string[]) {
  return [...new Set(names.map((item) => item.trim()).filter(Boolean))];
}

export function googleClientIds() {
  return audiences([
    process.env.GOOGLE_CLIENT_ID || '',
    process.env.GOOGLE_IOS_CLIENT_ID || '',
    process.env.GOOGLE_ANDROID_CLIENT_ID || '',
  ]);
}

export function appleClientIds() {
  return audiences([
    process.env.APPLE_SERVICE_ID || '',
    process.env.APPLE_BUNDLE_ID || 'marketing.cluster.academia',
  ]);
}

function sign(payload: string) {
  return createHmac('sha256', signingSecret()).update(payload).digest('base64url');
}

function same(a: string, b: string) {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

export function appleStartUrl(target: 'app' | 'web') {
  const clientId = (process.env.APPLE_SERVICE_ID || '').trim();
  if (!clientId) throw new SsoError('Falta el identificador de Apple para la web.', 503);
  const nonce = crypto.randomUUID();
  const state = packState({ target, nonce, exp: Date.now() + 10 * 60 * 1000 });
  const redirect = `${academiaBase()}/api/academia/v1/auth/apple/callback`;
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirect,
    response_type: 'code id_token',
    response_mode: 'form_post',
    scope: 'name email',
    state,
    nonce,
  });
  return `https://appleid.apple.com/auth/authorize?${params}`;
}

export function readAppleState(state: string) {
  const [body, sig] = state.split('.');
  if (!body || !sig || !same(sig, sign(`sso:${body}`))) throw new SsoError('La sesión de Apple no es válida.', 400);
  let data: { target?: string; nonce?: string; exp?: number };
  try {
    data = JSON.parse(Buffer.from(body, 'base64url').toString()) as typeof data;
  } catch {
    throw new SsoError('La sesión de Apple no es válida.', 400);
  }
  if ((data.target !== 'app' && data.target !== 'web') || !data.nonce || typeof data.exp !== 'number' || data.exp < Date.now()) {
    throw new SsoError('La sesión de Apple venció. Vuelve a intentar.', 400);
  }
  return { target: data.target as 'app' | 'web', nonce: data.nonce };
}

export function appleReturnUrl(target: 'app' | 'web', token: string) {
  if (target === 'app') return `cluster-academia://auth/confirm?t=${encodeURIComponent(token)}`;
  const raw = process.env.EXPO_PUBLIC_WEB_ORIGIN?.trim();
  if (!raw) throw new SsoError('Falta el origen de la web para volver desde Apple.', 503);
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new SsoError('El origen de la web no es válido.', 503);
  }
  if (url.username || url.password || (url.protocol !== 'https:' && url.protocol !== 'http:')) {
    throw new SsoError('El origen de la web no es válido.', 503);
  }
  url.pathname = '/auth/confirm';
  url.search = '';
  url.searchParams.set('t', token);
  return url.toString();
}

function packState(data: { target: 'app' | 'web'; nonce: string; exp: number }) {
  const body = Buffer.from(JSON.stringify(data)).toString('base64url');
  return `${body}.${sign(`sso:${body}`)}`;
}

async function providerKeys(url: string) {
  const cached = keyCache.get(url);
  if (cached && cached.exp > Date.now()) return cached.keys;
  const response = await fetch(url);
  if (!response.ok) throw new SsoError('No se pudo comprobar el proveedor.', 502);
  const body = (await response.json()) as { keys?: Jwk[] };
  const keys = body.keys || [];
  keyCache.set(url, { keys, exp: Date.now() + 60 * 60 * 1000 });
  return keys;
}

function readJwt(token: string, jwk: Jwk) {
  const [headerPart, payloadPart, signaturePart] = token.split('.');
  if (!headerPart || !payloadPart || !signaturePart) return null;
  let header: { alg?: string; kid?: string };
  try {
    header = JSON.parse(Buffer.from(headerPart, 'base64url').toString()) as { alg?: string; kid?: string };
  } catch {
    return null;
  }
  if (header.alg !== 'RS256' || !jwk.n || !jwk.e) return null;
  const key = createPublicKey({ key: { kty: 'RSA', n: jwk.n, e: jwk.e }, format: 'jwk' });
  const valid = verify('RSA-SHA256', Buffer.from(`${headerPart}.${payloadPart}`), key, Buffer.from(signaturePart, 'base64url'));
  if (!valid) return null;
  try {
    return JSON.parse(Buffer.from(payloadPart, 'base64url').toString()) as Record<string, unknown>;
  } catch {
    return null;
  }
}

async function verifyJwt(token: string, jwksUrl: string, issuers: string[], allowed: string[], nonce = '') {
  if (!allowed.length) throw new SsoError('Ese inicio de sesión no está configurado.', 503);
  const header = token.split('.')[0];
  let kid = '';
  try {
    kid = String((JSON.parse(Buffer.from(header, 'base64url').toString()) as { kid?: string }).kid || '');
  } catch {
    throw new SsoError('La identidad no es válida.', 401);
  }
  let keys = await providerKeys(jwksUrl);
  let jwk = keys.find((item) => item.kid === kid);
  if (!jwk) {
    keyCache.delete(jwksUrl);
    keys = await providerKeys(jwksUrl);
    jwk = keys.find((item) => item.kid === kid);
  }
  const payload = jwk ? readJwt(token, jwk) : null;
  if (!payload) throw new SsoError('La identidad no es válida.', 401);
  const iss = String(payload.iss || '');
  const aud = Array.isArray(payload.aud) ? payload.aud.map(String) : [String(payload.aud || '')];
  const exp = Number(payload.exp);
  const email = String(payload.email || '').trim().toLowerCase();
  const verified = payload.email_verified;
  if (!issuers.includes(iss) || !aud.some((item) => allowed.includes(item)) || !Number.isFinite(exp) || exp * 1000 < Date.now() - 60_000) {
    throw new SsoError('La identidad no corresponde a esta academia.', 401);
  }
  if (!email.includes('@') || (verified !== true && verified !== 'true')) {
    throw new SsoError('El proveedor no confirmó el correo.', 401);
  }
  if (nonce && String(payload.nonce || '') !== nonce) throw new SsoError('La identidad no corresponde a esta academia.', 401);
  return { email, name: String(payload.name || '').trim().slice(0, 80), nonce: String(payload.nonce || '') };
}

export async function googleIdentity(idToken: string): Promise<Claims> {
  return verifyJwt(idToken, 'https://www.googleapis.com/oauth2/v3/certs', ['https://accounts.google.com', 'accounts.google.com'], googleClientIds());
}

export async function googleAccessIdentity(accessToken: string): Promise<Claims> {
  const allowed = googleClientIds();
  if (!allowed.length) throw new SsoError('Ese inicio de sesión no está configurado.', 503);
  const response = await fetch(`https://oauth2.googleapis.com/tokeninfo?access_token=${encodeURIComponent(accessToken)}`);
  if (!response.ok) throw new SsoError('Google no confirmó la sesión.', 401);
  const payload = (await response.json()) as { aud?: string; email?: string; email_verified?: string | boolean; exp?: string };
  const email = String(payload.email || '').trim().toLowerCase();
  const exp = Number(payload.exp);
  if (!payload.aud || !allowed.includes(payload.aud) || !email.includes('@') || (payload.email_verified !== true && payload.email_verified !== 'true')) {
    throw new SsoError('Google no confirmó el correo.', 401);
  }
  if (Number.isFinite(exp) && exp * 1000 < Date.now() - 60_000) throw new SsoError('La sesión de Google venció.', 401);
  return { email, name: '', nonce: '' };
}

export async function appleIdentity(idToken: string, nonce = ''): Promise<Claims> {
  return verifyJwt(idToken, 'https://appleid.apple.com/auth/keys', ['https://appleid.apple.com'], appleClientIds(), nonce);
}

export async function accountForIdentity(email: string, name: string) {
  const existing = await getPersonByEmail(email);
  if (existing && !existing.is_active) throw new SsoError('Tu cuenta no está activa.', 403);
  const personId = await ensurePerson(email, existing?.name || name || email.split('@')[0] || 'Alumno');
  if (!existing) {
    await trackEvent('lead_created', { id: `lead_created:${personId}`, personId, email, data: { source: 'sso' } });
  }
  return personId;
}

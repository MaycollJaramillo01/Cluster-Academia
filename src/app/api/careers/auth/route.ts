import { NextResponse } from 'next/server';
import {
  clearSession,
  createResetToken,
  isAdminRequest,
  loginUser,
  lookupEmail,
  normalizeEmail,
  readAdminSession,
  registerUser,
  resetPassword,
  setupUserPassword,
  withSession,
} from '@/lib/careers/auth';
import { notifyUserSignup, sendCareersResetEmail } from '@/lib/careers/email';
import { createHash } from 'crypto';
import { crm } from '@/lib/crm/db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function clientIp(request: Request) {
  return (
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    request.headers.get('x-real-ip') ||
    'local'
  );
}

async function locked(ip: string, action: string, email: string) {
  const hash = (value: string) => createHash('sha256').update(value).digest('hex');
  const ipKey = `ip:${action}:${hash(ip)}`;
  const emailKey = `email:${action}:${hash(normalizeEmail(email))}`;
  const sql = await crm();
  const rows = await sql`
    INSERT INTO careers_auth_limits (key, attempts, window_end)
    SELECT ${ipKey}, 1, now() + interval '15 minutes'
    UNION ALL
    SELECT ${emailKey}, 1, now() + interval '15 minutes' WHERE ${Boolean(normalizeEmail(email))}::boolean
    ON CONFLICT (key) DO UPDATE SET
      attempts = CASE WHEN careers_auth_limits.window_end <= now() THEN 1 ELSE careers_auth_limits.attempts + 1 END,
      window_end = CASE WHEN careers_auth_limits.window_end <= now() THEN now() + interval '15 minutes' ELSE careers_auth_limits.window_end END
    RETURNING attempts
  `;
  return rows.some((row) => Number((row as { attempts: number }).attempts) > (action === 'lookup' ? 40 : 8));
}

type Body = {
  action?: string;
  email?: string;
  password?: string;
  token?: string;
  name?: string;
};

export async function GET() {
  const session = await readAdminSession();
  if (session) {
    return NextResponse.json({
      ok: true,
      authed: true,
      email: session.email,
      name: session.name,
      role: session.role,
      pendingCount: session.pendingCount,
    });
  }
  return NextResponse.json({ ok: false, authed: false });
}

export async function POST(request: Request) {
  const ip = clientIp(request);
  let body: Body;
  try {
    body = (await request.json()) as Body;
  } catch {
    return NextResponse.json({ ok: false, error: 'invalid_json' }, { status: 400 });
  }

  const action = String(body.action ?? 'login');
  const email = String(body.email ?? '');
  const password = String(body.password ?? '');
  const token = String(body.token ?? '');
  const name = String(body.name ?? '');
  if (!['lookup', 'register', 'setup', 'login', 'forgot', 'reset'].includes(action)) {
    return NextResponse.json({ ok: false, error: 'invalid_action' }, { status: 400 });
  }
  try {
    if (await locked(ip, action, email)) return NextResponse.json({ ok: false, error: 'locked' }, { status: 429 });
  } catch {
    return NextResponse.json({ ok: false, error: 'temporarily_unavailable' }, { status: 503 });
  }

  if (action === 'lookup') {
    const next = await lookupEmail(email);
    return NextResponse.json({ ok: true, next });
  }

  if (action === 'register') {
    const result = await registerUser({ email, password, name });
    if (!result.ok) {
      const status = result.error === 'already_registered' ? 409 : 400;
      return NextResponse.json({ ok: false, error: result.error }, { status });
    }
    if (result.authed) {
      return withSession(
        NextResponse.json({
          ok: true,
          authed: true,
          email: result.email,
          name: result.name,
          status: result.status,
        }),
        result.email,
      );
    }
    await notifyUserSignup({ name: result.name, email: result.email });
    return NextResponse.json({
      ok: true,
      authed: false,
      email: result.email,
      status: result.status,
    });
  }

  if (action === 'setup') {
    const result = await setupUserPassword(email, password, name);
    if (!result.ok) {
      return NextResponse.json({ ok: false, error: result.error }, { status: 400 });
    }
    return withSession(
      NextResponse.json({ ok: true, authed: true, email: result.email, name: result.name }),
      result.email,
    );
  }

  if (action === 'login') {
    const result = await loginUser(email, password);
    if (!result.ok) {
      const status =
        result.error === 'needs_setup' || result.error === 'pending' ? 400 : 401;
      return NextResponse.json({ ok: false, error: result.error }, { status });
    }
    return withSession(
      NextResponse.json({
        ok: true,
        authed: true,
        email: result.email,
        name: result.name,
        role: result.role,
      }),
      result.email,
    );
  }

  if (action === 'forgot') {
    const origin = new URL(request.url).origin;
    const result = await createResetToken(email);
    if (result.token) {
      const resetUrl = `${origin}/postulaciones?reset=${result.token}`;
      await sendCareersResetEmail(normalizeEmail(email), resetUrl);
    }
    return NextResponse.json({ ok: true, sent: true });
  }

  if (action === 'reset') {
    const result = await resetPassword(token, password);
    if (!result.ok) {
      return NextResponse.json({ ok: false, error: result.error }, { status: 400 });
    }
    return withSession(
      NextResponse.json({ ok: true, authed: true, email: result.email, name: result.name }),
      result.email,
    );
  }

  return NextResponse.json({ ok: false, error: 'invalid_action' }, { status: 400 });
}

export async function DELETE() {
  if (!(await isAdminRequest())) {
    return clearSession(NextResponse.json({ ok: true, authed: false }));
  }
  return clearSession(NextResponse.json({ ok: true, authed: false }));
}

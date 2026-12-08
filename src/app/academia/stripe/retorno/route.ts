import { NextResponse } from 'next/server';
import { appRedirect } from '@/lib/valux/app-return';
import { fulfillStripeSession } from '@/lib/valux/fulfill';
import { academiaLanding } from '@/lib/valux/landing';

export async function GET(request: Request) {
  const url = new URL(request.url);
  const sessionId = url.searchParams.get('session_id') || '';
  const surface = url.searchParams.get('web') === '1' ? 'web' : url.searchParams.get('app') === '1' ? 'app' : null;
  try {
    const result = sessionId ? await fulfillStripeSession(sessionId) : null;
    if (surface) {
      const back = appRedirect(result ? 'ok' : 'error', surface);
      if (back) return back;
    }
    return academiaLanding(result, url.origin);
  } catch {
    if (surface) {
      const back = appRedirect('error', surface);
      if (back) return back;
    }
    return NextResponse.redirect(new URL('/academia?error=pago', url.origin));
  }
}

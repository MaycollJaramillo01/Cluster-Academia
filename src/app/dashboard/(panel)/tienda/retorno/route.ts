import { NextResponse } from 'next/server';
import { fulfillCrmOrder } from '@/lib/crm/order-payment';

export async function GET(request: Request) {
  const url = new URL(request.url);
  const sessionId = url.searchParams.get('session_id') || '';
  const token = url.searchParams.get('token') || '';
  const gatewayId = sessionId || token;
  if (!gatewayId) return NextResponse.redirect(new URL('/dashboard/tienda?error=pago', url.origin));

  try {
    const result = await fulfillCrmOrder(gatewayId, sessionId ? 'stripe' : 'paypal');
    if (!result.paid) return NextResponse.redirect(new URL('/dashboard/tienda?error=pago', url.origin));
    return NextResponse.redirect(new URL('/dashboard/tienda?ok=1', url.origin));
  } catch {
    return NextResponse.redirect(new URL('/dashboard/tienda?error=pago', url.origin));
  }
}

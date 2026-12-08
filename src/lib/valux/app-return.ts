// Vuelta a la app después de Stripe. La URL sale del entorno, nunca del cliente.
export function appReturnUrl(status: string, surface: 'app' | 'web' = 'app') {
  const raw = (surface === 'web' ? process.env.EXPO_PUBLIC_WEB_ORIGIN : process.env.ACADEMIA_APP_URL)?.trim();
  if (!raw) return '';
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return '';
  }
  if (url.username || url.password) return '';
  if (!/^[a-z][a-z0-9+.-]*:$/i.test(url.protocol)) return '';
  if (/^(javascript|data|file|vbscript):$/i.test(url.protocol)) return '';
  if (surface === 'web' && url.protocol !== 'https:' && url.protocol !== 'http:') return '';
  url.searchParams.set('pago', status);
  return url.toString();
}

export function appRedirect(status: string, surface: 'app' | 'web' = 'app') {
  const target = appReturnUrl(status, surface);
  if (!target) return null;
  return new Response(null, {
    status: 302,
    headers: { Location: target, 'Cache-Control': 'private, no-store' },
  });
}

import { site } from '@/lib/site';
import { devLoginCode, startLogin } from '@/lib/valux/login';
import { jsonResponse, optionsResponse } from '@/lib/valux/api-v1';

export const runtime = 'nodejs';

export function OPTIONS(request: Request) {
  return optionsResponse(request);
}

export async function POST(request: Request) {
  let body: {
    email?: string;
    register?: boolean;
    name?: string;
    phone?: string;
    consentEmail?: boolean;
    consentWhatsapp?: boolean;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return jsonResponse(request, { error: 'Solicitud inválida.' }, 400);
  }

  const email = (body.email || '').trim().toLowerCase();
  const register = Boolean(body.register);
  const name = (body.name || '').trim();
  const phone = (body.phone || '').trim();
  if (!email.includes('@')) {
    return jsonResponse(request, { error: 'Escribe un correo válido.' }, 400);
  }

  try {
    const base = process.env.ACADEMIA_BASE_URL?.trim() || site.url;
    const loginId = await startLogin({
      email,
      name,
      phone,
      register,
      base,
      lead: register
        ? {
            source: 'app-native',
            utm: '',
            consentEmail: Boolean(body.consentEmail),
            consentWhatsapp: Boolean(body.consentWhatsapp),
          }
        : undefined,
    });
    const devCode = devLoginCode(loginId);
    return jsonResponse(request, { loginId, ...(devCode ? { devCode } : {}) });
  } catch {
    return jsonResponse(request, { error: 'No pudimos enviar el código en este momento.' }, 500);
  }
}

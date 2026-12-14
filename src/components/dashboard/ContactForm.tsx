'use client';

import { useState, type ReactNode } from 'react';

export function ContactForm({ action, children, className }: {
  action: (data: FormData) => Promise<{ error: string } | { path: string }>;
  children: ReactNode;
  className?: string;
}) {
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  return <form className={className} method="post" aria-busy={saving} onSubmit={async event => {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError('');
    try {
      const result = await action(new FormData(event.currentTarget));
      if ('path' in result) {
        if (result.path) window.location.assign(result.path);
        else window.location.reload();
        return;
      }
      setError(result.error);
    } catch {
      setError('No se pudo confirmar el cambio. Comprueba tu sesión antes de reintentar.');
    }
    setSaving(false);
  }}>
    {children}
    {saving && <p role="status" className="text-sm text-slate-600">Guardando…</p>}
    {error && <p role="alert" className="text-sm text-rose-800">{error}</p>}
  </form>;
}

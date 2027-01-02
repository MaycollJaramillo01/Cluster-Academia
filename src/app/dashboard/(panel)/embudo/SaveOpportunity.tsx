'use client';

import { useState, type ReactNode } from 'react';
import { primary as btn } from '@/components/dashboard/CrmKit';

type Props = {
  action: (data: FormData) => Promise<'datos' | 'revision' | 'guardado'>;
  label: string;
  onSaved?: (data: FormData) => void;
  className: string;
  children: ReactNode;
};

export function OpportunityForm({ action, label, className, children, onSaved }: Props) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  return (
    <form className={className} onSubmit={async event => {
      event.preventDefault();
      if (pending) return;
      setPending(true);
      setError('');
      try {
        const form = event.currentTarget;
        const data = new FormData(form);
        const result = await action(data);
        if (result === 'guardado') {
          if (onSaved) {
            onSaved(data);
            form.closest('dialog')?.close();
            setPending(false);
          } else window.location.replace('/dashboard/embudo?guardado=1');
          return;
        }
        setError(result === 'revision'
          ? 'La oportunidad cambió o ya no está asignada. Actualiza el tablero antes de editar.'
          : 'Revisa el contacto, el valor y el responsable.');
      } catch {
        setError('No se pudo confirmar el cambio. Actualiza el tablero para comprobar si se guardó.');
      }
      setPending(false);
    }} method="post">
      {children}
      <button className={btn} type="submit" disabled={pending} aria-busy={pending}>
        {pending ? 'Guardando…' : label}
      </button>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}

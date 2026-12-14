'use client';

import { useState } from 'react';
import { reviewCsv } from '@/lib/crm/contact-tools';
import { input, primary, secondary, muted } from '@/components/dashboard/CrmKit';

type Preview = Extract<Awaited<ReturnType<typeof reviewCsv>>, { preview: unknown }>['preview'];

export function CsvImport({ enabled }: { enabled: boolean }) {
  const [preview, setPreview] = useState<Preview>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  return <form className="mt-4 grid min-w-0 gap-3 text-sm" onSubmit={async event => {
    event.preventDefault();
    if (busy) return;
    const data = new FormData(event.currentTarget);
    setBusy(true);
    setError('');
    try {
      const result = await reviewCsv(data);
      if (result.path) return window.location.assign(result.path);
      setPreview(result.preview);
      setError(result.error || '');
    } catch {
      setError('No se pudo confirmar la operación. Revisa la lista antes de volver a intentar.');
      setPreview(undefined);
    } finally {
      setBusy(false);
    }
  }}>
    <p className={muted}>CSV en UTF-8, hasta 2 MB y 5000 filas. Separa etiquetas con |. Se omiten correos repetidos y filas inválidas.</p>
    <a className="w-fit text-emerald-800 underline" download="modelo-contactos.csv" href="data:text/csv;charset=utf-8,nombre,email,telefono,pais,membresia,etiquetas%0D%0A">Descargar modelo CSV</a>
    <input className={input} aria-label="Archivo CSV" name="file" type="file" accept=".csv,text/csv" required disabled={busy} onChange={() => { setPreview(undefined); setError(''); }}/>
    {preview && <section className="space-y-2 rounded-xl bg-slate-50 p-3">
      <input type="hidden" name="confirm" value={preview.digest}/>
      <p role="status"><strong>Altas previstas {preview.ready} de {preview.total}</strong> · Repetidos {preview.duplicates} · Inválidos {preview.invalid}</p>
      {!!preview.invalid && <p className="text-amber-900">Revisa {preview.invalid === 1 ? 'la fila' : 'las filas'} {preview.lines.join(', ')}{preview.invalid > 10 && '…'}</p>}
      {preview.sample.map(row => <p key={row.email} className="break-words">{row.name} · {row.email} · {row.tags.join(', ')}</p>)}
      {enabled && <label className="flex items-center gap-2"><input type="checkbox" name="flows"/>Inscribir nuevos contactos en los flujos activos con posibles envíos</label>}
      <p className={muted}>La membresía es informativa. Importar no concede acceso a cursos.</p>
    </section>}
    {error && <p role="alert" className="text-rose-800">{error}</p>}
    <button className={preview ? primary : secondary} disabled={busy || preview?.ready === 0}>{busy ? 'Procesando…' : preview ? 'Confirmar importación' : 'Revisar CSV'}</button>
  </form>;
}

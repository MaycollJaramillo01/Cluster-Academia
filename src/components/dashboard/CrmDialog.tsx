'use client';

import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Plus, Upload, SlidersHorizontal, Pencil, Trash2, CalendarClock, Check, List, X } from 'lucide-react';
import { heading, primary, secondary } from '@/components/dashboard/CrmKit';

const icons = { create: Plus, import: Upload, filters: SlidersHorizontal, edit: Pencil, remove: Trash2, schedule: CalendarClock, confirm: Check, list: List };

export function CrmDialog({ kind, label, title = label, initialOpen = false, children }: {
  kind: keyof typeof icons; label: string; title?: string; initialOpen?: boolean; children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const headingId = useId();
  const [active, setActive] = useState(initialOpen);
  const Icon = icons[kind];
  useEffect(() => {
    if (active && !dialog.current?.open) dialog.current?.showModal();
  }, [active]);
  return <>
    <button type="button" aria-haspopup="dialog" onClick={() => setActive(true)}
      className={(kind === 'create' ? primary : secondary) + ' w-fit max-w-full' + (kind === 'remove' ? ' text-rose-800' : '')}>
      <Icon size={16} aria-hidden />{label}
    </button>
    <dialog ref={dialog} aria-labelledby={headingId} onClose={() => setActive(false)}
      className="fixed inset-0 m-auto max-h-[90dvh] w-11/12 max-w-xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-0 text-ink shadow-xl backdrop:bg-slate-900/40">
      {active && <section className="p-5 sm:p-6">
        <header className="flex items-center justify-between gap-3 border-b border-slate-200 pb-3">
          <h2 id={headingId} className={heading}>{title}</h2>
          <button type="button" className={secondary} aria-label="Cerrar" onClick={() => dialog.current?.close()}>
            <X size={16} aria-hidden />
          </button>
        </header>
        {children}
      </section>}
    </dialog>
  </>;
}

import Link from '@/components/dashboard/CrmLink';
import { ArrowUpRight } from 'lucide-react';
import type { ReactNode } from 'react';

export const surface = 'min-w-0 rounded-2xl border border-slate-200 bg-white';
export const heading = 'font-sans text-base leading-snug font-semibold normal-case tracking-tight text-ink';
export const primary = 'inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-ink transition hover:brightness-95 disabled:opacity-60';
export const secondary = 'inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-ink hover:bg-slate-50';
export const input = 'block w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-ink focus:border-brand focus:ring-1 focus:ring-brand';
export const muted = 'text-sm text-slate-500';
export const stageColors = ['bg-sky-500', 'bg-indigo-500', 'bg-amber-500', 'bg-emerald-500', 'bg-rose-400'];

export function Title({ children, actions, subtitle }: { children: ReactNode; actions?: ReactNode; subtitle?: string }) {
  return <header className="flex flex-wrap items-center justify-between gap-3">
    <hgroup className="min-w-0">
      <h1 className="break-words font-sans text-2xl font-semibold normal-case leading-tight tracking-tight text-ink sm:text-3xl">{children}</h1>
      {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
    </hgroup>
    {actions}
  </header>;
}

export function BlockTitle({ children, href, label }: { children: ReactNode; href?: string; label?: string }) {
  return <header className="flex flex-wrap items-center justify-between gap-2">
    <h2 className={heading}>{children}</h2>
    {href && <Link className="inline-flex items-center gap-1 text-sm font-medium text-emerald-800 hover:underline" href={href}>{label || 'Ver todo'}<ArrowUpRight size={15} aria-hidden /></Link>}
  </header>;
}

export function Quiet({ children }: { children: ReactNode }) {
  return <p className="py-6 text-sm text-slate-500">{children}</p>;
}

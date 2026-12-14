'use client';

import { useState } from 'react';
import Link from '@/components/dashboard/CrmLink';
import { heading, surface } from './CrmKit';

type Point = { date: string; total: number; previous: number };
const dateLabel = (date: string) => new Date(date + 'T12:00:00Z').toLocaleDateString('es-HN', { day: 'numeric', month: 'short', timeZone: 'UTC' });

export function ContactChart({ trend }: { trend: Point[] }) {
  const [position, setPosition] = useState<number | null>(null);
  const selected = position === null ? null : trend[position];
  const max = Math.max(4, ...trend.flatMap(point => [point.total, point.previous]));
  const limit = Math.ceil(max / 4) * 4;
  const total = trend.reduce((sum, point) => sum + point.total, 0);
  const previous = trend.reduce((sum, point) => sum + point.previous, 0);
  const x = (i: number) => 100 * (i + 0.5) / trend.length;
  const y = (n: number) => 100 - 96 * n / limit;
  const line = (key: 'total' | 'previous') => trend.map((point, i) => [x(i), y(point[key])].join(',')).join(' ');
  const width = 90 / trend.length;
  return <section className={surface + ' p-5 sm:p-6'}>
    <header className="flex flex-wrap items-center justify-between gap-3">
      <h2 className={heading}>Nuevos contactos</h2>
      <nav className="flex rounded-lg bg-slate-100 p-1 text-xs" aria-label="Período de nuevos contactos">
        {[7,30,90].map(days => <Link key={days} href={`/dashboard?dias=${days}`} aria-current={days === trend.length ? 'page' : undefined}
          className={`rounded-md px-2 py-1.5 font-medium ${days === trend.length ? 'bg-white text-ink shadow-sm' : 'text-slate-600 hover:text-ink'}`}>{days} días</Link>)}
      </nav>
    </header>
    <p className="mt-4 flex flex-wrap items-baseline gap-x-3 tabular-nums">
      <strong className="text-3xl font-semibold tracking-tight">{total}</strong>
      <small className="text-sm text-slate-500">{previous} en los {trend.length} días anteriores</small>
    </p>
    <figure className="relative mt-4">
      <figcaption className="mb-3 flex min-h-6 flex-wrap items-center gap-x-4 text-xs text-slate-600">
        {selected ? <strong>{dateLabel(selected.date)} · {selected.total} nuevos · {selected.previous} en el período anterior</strong>
        : <><b className="flex items-center gap-2 font-medium"><i className="size-2 rounded-full bg-emerald-600"/>Período actual</b>
          <b className="flex items-center gap-2 font-medium"><i className="w-4 border-t-2 border-dashed border-slate-400"/>Período anterior</b></>}
      </figcaption>
      <section className="flex h-44 gap-2">
        <ol className="flex flex-col justify-between text-right text-xs text-slate-500">{[4,3,2,1,0].map(n => <li key={n}>{n * limit / 4}</li>)}</ol>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label="Altas diarias por período" className="my-2 min-w-0 flex-1 overflow-visible">
          <defs><linearGradient id="crm-growth" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="currentColor" className="text-brand" stopOpacity=".3"/>
            <stop offset="1" stopColor="currentColor" className="text-brand" stopOpacity=".02"/>
          </linearGradient></defs>
          {[0,1,2,3,4].map(n => <line key={n} x1="0" x2="100" y1={y(n * limit / 4)} y2={y(n * limit / 4)} vectorEffect="non-scaling-stroke" className="stroke-slate-200" />)}
          <polygon points={`${x(0)},100 ${line('total')} ${x(trend.length-1)},100`} fill="url(#crm-growth)" />
          <polyline points={line('previous')} fill="none" vectorEffect="non-scaling-stroke" strokeDasharray="4 5" strokeWidth="2" className="stroke-slate-400" />
          <polyline points={line('total')} fill="none" vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeWidth="3" className="stroke-emerald-600" />
          {trend.map((point,index) => <rect key={point.date} x={x(index)-width/2} y="0" height="100" width={width}
            className={position === index ? 'fill-brand/20' : 'fill-transparent'} onPointerEnter={() => setPosition(index)} onPointerLeave={() => setPosition(null)} />)}
        </svg>
      </section>
      <ol className="ml-5 mt-2 flex justify-between text-xs text-slate-500">{[0,1,2,3].map(i => <li key={i}>{dateLabel(trend[Math.round(i*(trend.length-1)/3)].date)}</li>)}</ol>
      <details className="mt-3 text-xs text-slate-600">
        <summary className="cursor-pointer hover:underline">Consultar cifras por día</summary>
        <ol className="mt-2 max-h-40 divide-y overflow-auto">{trend.map(point => <li key={point.date} className="flex justify-between py-1"><time>{dateLabel(point.date)}</time>{point.total} nuevos · {point.previous} anteriores</li>)}</ol>
      </details>
    </figure>
  </section>;
}

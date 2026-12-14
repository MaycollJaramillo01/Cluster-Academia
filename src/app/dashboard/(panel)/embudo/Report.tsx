import { VStack } from '@astryxdesign/core/VStack';
import Link from '@/components/dashboard/CrmLink';
import { Title, Quiet, primary, secondary, surface, muted } from '@/components/dashboard/CrmKit';
import { money } from '@/lib/crm/format';
import type { Opportunity } from '@/lib/crm/types';
import { performanceReport } from '@/lib/crm/sales';

export function Report({ items, team, today, period }: {
  items: Opportunity[]; team: { email: string; name: string }[]; today: string; period?: string;
}) {
  const days = ['7','30','90'].includes(period || '') ? Number(period) : 0;
  const from = new Date(Date.parse(today) - (days - 1) * 86400000).toISOString().slice(0,10);
  const rows = performanceReport(items, team, today, days ? from : '');
  const rate = (row: typeof rows[number]) => row.won + row.lost ? Math.round(100 * row.won / (row.won + row.lost)) + '%' : '—';
  const stats = [
    ['Valor ganado', money(rows.reduce((sum,row) => sum + row.revenue, 0))],
    ['Valor abierto', money(rows.reduce((sum,row) => sum + row.pipeline, 0))],
    ['Seguimientos vencidos', rows.reduce((sum,row) => sum + row.overdue, 0)],
  ];
  return <VStack gap={4}>
    <Title subtitle="Estado actual de las oportunidades creadas en el período, agrupadas por responsable actual. Importes en USD.">Rendimiento comercial</Title>
    <nav className="flex flex-wrap gap-2" aria-label="Fecha de creación">
      {[0,7,30,90].map(n => <Link key={n} href={'/dashboard/embudo?vista=reporte&dias='+n}
        aria-current={days === n ? 'page' : undefined} className={days === n ? primary : secondary}>{n ? n+' días' : 'Todo el historial'}</Link>)}
    </nav>
    <dl className={surface + ' grid gap-5 p-5 sm:grid-cols-3'}>
      {stats.map(([label,value]) => <section key={label}><dt className={muted}>{label}</dt>
        <dd className="mt-1 text-xl font-semibold tabular-nums">{value}</dd></section>)}
    </dl>
    {rows.length > 0 && <ul className={surface + ' divide-y divide-slate-100 xl:hidden'}>
      {rows.map(row => <li className="space-y-3 p-4" key={row.email}>
        <p className="break-words text-sm font-semibold">{row.name}{row.email !== row.name && <small className="block font-normal text-slate-500">{row.email}</small>}</p>
        <dl className="grid grid-cols-2 gap-3 text-sm tabular-nums">
          <section><dt className={muted}>Ganadas · {row.won}</dt><dd className="font-semibold text-emerald-800">{money(row.revenue)}</dd></section>
          <section><dt className={muted}>Abiertas · {row.open}</dt><dd>{money(row.pipeline)}</dd></section>
          <section><dt className={muted}>Perdidas</dt><dd>{row.lost}</dd></section>
          <section><dt className={muted}>Cierre</dt><dd>{rate(row)}</dd></section>
        </dl>
        <p className={muted}>Seguimientos vencidos · {row.overdue}</p>
      </li>)}
    </ul>}
    {rows.length ? <section className={surface + ' hidden overflow-x-auto xl:block'}>
      <table className="w-full whitespace-nowrap text-right text-sm tabular-nums">
        <caption className="sr-only">Oportunidades por vendedor</caption>
        <thead className="bg-slate-50 text-slate-600"><tr>
          {['Responsable','Abiertas','Valor abierto','Ganadas','Perdidas','Cierre','Valor ganado','Vencidos'].map(label =>
            <th className="p-4 font-medium first:text-left" key={label}>{label}</th>)}
        </tr></thead>
        <tbody className="divide-y divide-slate-100">{rows.map(row => <tr key={row.email}>
          <th scope="row" className="p-4 text-left font-semibold">{row.name}{row.email !== row.name && <small className="block font-normal text-slate-500">{row.email}</small>}</th>
          <td className="p-4">{row.open}</td><td className="p-4">{money(row.pipeline)}</td>
          <td className="p-4">{row.won}</td><td className="p-4">{row.lost}</td>
          <td className="p-4">{rate(row)}</td>
          <td className="p-4 font-semibold text-emerald-800">{money(row.revenue)}</td><td className="p-4">{row.overdue}</td>
        </tr>)}</tbody>
      </table>
    </section> : <Quiet>Sin oportunidades para este período.</Quiet>}
    <p className={muted}>Cierre = ganadas entre ganadas y perdidas. Vencidos cuenta los seguimientos de oportunidades abiertas con fecha anterior a hoy.</p>
  </VStack>;
}

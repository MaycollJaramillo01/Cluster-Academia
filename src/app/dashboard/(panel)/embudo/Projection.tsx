import { useState } from 'react';
import { Download, RotateCcw } from 'lucide-react';
import { BlockTitle, heading, input, muted, secondary, surface } from '@/components/dashboard/CrmKit';
import { money } from '@/lib/crm/format';
import { planCsv, scenario, type Priority, type Rates } from '@/lib/crm/planning';

function downloadCsv(rows: Priority[], rates: Rates, today: string) {
  const file = new Blob(['\uFEFF', planCsv(rows, rates)], { type: 'text/csv;charset=utf-8' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = 'proyeccion-' + today + '.csv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

export function Projection({ rows, admin, today, initial }: { initial: Rates; rows: Priority[]; admin: boolean; today: string }) {
  const [rates, setRates] = useState<Rates>(initial);
  const [target, setTarget] = useState('');
  const goal = Math.round(Number(target) * 100);
  const valid = !target || (/^\d+(\.\d{1,2})?$/.test(target) && Number.isSafeInteger(goal) && goal > 0);
  const { breakdown, total, estimate } = scenario(rows,rates);
  return <section className="space-y-4">
    <section className="grid items-start gap-4 lg:grid-cols-3">
      <section className={surface + ' p-5 lg:col-span-2'}>
        <header className="flex flex-wrap items-center justify-between gap-2">
          <h2 className={heading}>Probabilidad de cierre por etapa</h2>
          <button className={secondary} onClick={() => {setRates(initial); setTarget('');}}><RotateCcw size={15}/>Restablecer</button>
        </header>
        <p className={muted + ' mt-2'}>Los porcentajes iniciales se definen en Ajustes comerciales. Ajusta cada etapa para simular otro escenario.</p>
        <ul className="mt-3 divide-y divide-slate-100">
          {breakdown.map(({ id, label, count, percent, total, estimate }) =>
            <li key={id} className="grid items-center gap-2 py-4 text-sm sm:grid-cols-3 sm:gap-5">
              <label htmlFor={'rate-'+id} className="font-semibold">{label} · {count}
                <small className="block text-sm font-normal tabular-nums text-slate-500">{money(total)} abiertos</small>
              </label>
              <section className="flex items-center gap-3">
                <input className="h-8 min-w-0 flex-1 cursor-pointer accent-emerald-700" type="range" min="0" max="100"
                  id={'rate-'+id} name={id} value={percent} aria-label={'Probabilidad de '+label}
                  onChange={e => setRates({ ...rates, [id]: Number(e.target.value) })}/>
                <output htmlFor={'rate-'+id} className="w-11 text-right font-semibold tabular-nums">{percent}%</output>
              </section>
              <p className="flex flex-wrap items-center justify-between gap-1 sm:block sm:text-right">
                <small className="block text-xs text-slate-500">Ponderado</small>
                <strong className="tabular-nums text-emerald-800">{money(estimate)}</strong>
              </p>
            </li>)}
        </ul>
      </section>
      <aside className="min-w-0 space-y-4 rounded-2xl bg-brand-600 p-5 text-white">
        <hgroup>
          <h2 className="text-sm font-medium">Valor ponderado en USD</h2>
          <p aria-live="polite" className="mt-1 break-words text-3xl font-semibold tabular-nums text-brand">{money(estimate)}</p>
          <p className="mt-1 text-sm text-white/80">{money(total)} abiertos · {rows.length} oportunidades</p>
        </hgroup>
        <label className="block space-y-2 text-sm">Meta opcional en USD
          <input className={input + ' mt-2'} type="number" min="0.01" step="0.01" placeholder="Ej. 5000" value={target}
            aria-invalid={!valid} onChange={e => setTarget(e.target.value)}/>
        </label>
        {!valid ? <p role="alert" className="text-sm">Indica un importe positivo con hasta dos decimales.</p> :
          goal > 0 && <section className="space-y-1" role="status">
            <progress aria-label="Cobertura estimada de la meta" className="h-2 w-full accent-emerald-400" max={goal} value={Math.min(goal,estimate)}/>
            <p className="text-sm">{estimate >= goal ? 'Meta cubierta en este escenario' : 'Faltan ' + money(goal - estimate) + ' para la meta'}</p>
          </section>}
        {admin && <button className={secondary + ' w-full disabled:opacity-60'} disabled={!rows.length}
          onClick={() => downloadCsv(rows,rates,today)}><Download size={16}/>Exportar escenario CSV</button>}
      </aside>
    </section>
    <aside className={surface + ' space-y-2 p-5'}>
      <BlockTitle>Cómo se calcula</BlockTitle>
      <p className={muted}>Se multiplica el valor de cada oportunidad abierta por el porcentaje de su etapa. Se redondea a centavos y se suman los resultados de la selección. El cálculo no incluye ventas ganadas ni asigna una fecha de cobro.</p>
      <p className={muted}>La simulación dura hasta que recargues o salgas de la página. Puedes volver a la lista para cambiar los filtros sin perder tus ajustes.</p>
    </aside>
  </section>;
}

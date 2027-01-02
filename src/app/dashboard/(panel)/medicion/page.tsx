import { VStack } from '@astryxdesign/core/VStack';
import Link from '@/components/dashboard/CrmLink';
import { BlockTitle, muted, primary, Quiet, secondary, surface, Title } from '@/components/dashboard/CrmKit';
import { requireDashboard } from '@/lib/crm/session';
import { webMeasurement } from '@/lib/crm/site-events';

const periods = [7, 30, 90] as const;
const count = new Intl.NumberFormat('es-HN');

export default async function MedicionPage({ searchParams }: {
  searchParams: Promise<{ dias?: string }>;
}) {
  await requireDashboard();
  const { dias } = await searchParams;
  const days = periods.find(period => String(period) === dias) ?? 30;
  const data = await webMeasurement(days);

  return <VStack gap={4}>
    <Title subtitle="Actividad web registrada en el CRM.">
      Medición
    </Title>
    <nav aria-label="Período de medición" className="flex flex-wrap gap-2">
      {periods.map(period => <Link key={period} href={`/dashboard/medicion?dias=${period}`}
        aria-current={period === days ? 'page' : undefined} className={period === days ? primary : secondary}>
        {period} días
      </Link>)}
    </nav>
    <section aria-label="Indicadores de medición" className="grid gap-3 sm:grid-cols-3">
      {[
        { label: 'Formularios recibidos', total: data.submissions },
        { label: 'Eventos web recibidos', total: data.events },
        { label: 'Envíos con campaña registrada', total: data.attributed },
      ].map(metric => <VStack key={metric.label} className={surface + ' p-4'}>
        <p className={muted}>{metric.label}</p>
        <p className="mt-1 text-2xl font-semibold tabular-nums">{count.format(metric.total)}</p>
      </VStack>)}
    </section>
    <section className={surface + ' p-4 sm:p-5'}>
      <BlockTitle href="/dashboard/contactos/envios" label="Ver registros">Formularios por tipo</BlockTitle>
      {data.byForm.length ? <ul className="mt-2 divide-y divide-slate-100">
        {data.byForm.map(row => <li key={row.name} className="flex items-center justify-between gap-3 py-3 text-sm">
          <span className="break-all">{row.name || 'Sin tipo'}</span>
          <strong className="shrink-0 tabular-nums">{count.format(row.total)}</strong>
        </li>)}
      </ul> : <Quiet>Sin formularios en este período.</Quiet>}
    </section>
    <section className={surface + ' p-4 sm:p-5'}>
      <BlockTitle>Eventos por página y campaña</BlockTitle>
      {data.detail.length ? <ul className="mt-2 divide-y divide-slate-100">
        {data.detail.map(row => <li key={JSON.stringify([row.site, row.name, row.path, row.campaign])}
          className="flex items-start justify-between gap-3 py-3 text-sm">
          <p className="min-w-0 break-words">
            <strong className="block">{row.name === 'lead_submitted' ? 'Formulario enviado' : row.name}</strong>
            <span className={muted}>{row.site}{row.path} · {row.campaign || 'Sin campaña'}</span>
          </p>
          <strong className="shrink-0 tabular-nums">{count.format(row.total)}</strong>
        </li>)}
      </ul> : <Quiet>Sin eventos web en este período.</Quiet>}
      <p className={muted}>Los formularios importados pueden carecer de evento web o campaña. La tasa de conversión requiere datos de visitas.</p>
    </section>
    <nav aria-label="Más informes" className="flex flex-wrap gap-2">
      <Link className={secondary} href="/dashboard/embudo?vista=reporte">Rendimiento del embudo</Link>
      <Link className={secondary} href="/dashboard/cursos/analitica">Analítica de Academia</Link>
    </nav>
  </VStack>;
}

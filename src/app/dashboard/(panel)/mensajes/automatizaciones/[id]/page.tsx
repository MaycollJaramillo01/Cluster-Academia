import { notFound } from 'next/navigation';
import { VStack } from '@astryxdesign/core/VStack';
import Link from '@/components/dashboard/CrmLink';
import { Title, secondary } from '@/components/dashboard/CrmKit';
import { operationsEnabled } from '@/lib/crm/automations';
import { getAutomation, listTemplates } from '@/lib/crm/queries';
import { requireDashboard } from '@/lib/crm/session';
import { Flow } from './Flow';

export default async function AutomationPage({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<{ guardado?: string }>;
}) {
  await requireDashboard();
  const { id } = await params;
  const [automation, templates] = await Promise.all([getAutomation(id),listTemplates()]);
  if (!automation) notFound();
  return <VStack gap={4}>
    <Title subtitle={automation.goal || 'Flujo comercial'} actions={<Link className={secondary} href="/dashboard/mensajes/automatizaciones">Volver a flujos</Link>}>{automation.name}</Title>
    {(await searchParams).guardado && <p role="status" className="text-sm text-emerald-800">Flujo guardado.</p>}
    <Flow key={automation.revision} flow={automation} templates={templates.filter(t => t.body)} enabled={operationsEnabled()}/>
  </VStack>;
}

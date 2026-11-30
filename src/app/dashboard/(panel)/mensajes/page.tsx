import Link from 'next/link';
import { formatDate, rate } from '@/lib/crm/format';
import { listCampaigns, subscriberCount } from '@/lib/crm/queries';
import { PageTitle, Panel, Rate, btn } from '@/components/dashboard/ui';
import { VStack } from '@astryxdesign/core/VStack';
import { HStack } from '@astryxdesign/core/HStack';
import { crm } from '@/lib/crm/db';
import { requireDashboard } from '@/lib/crm/session';
import { confirmDeliveryReview, retryDeliveryReview } from '@/lib/crm/actions';

export default async function MessagingHome() {
  await requireDashboard('crm');
  const sql = await crm();
  const [campaigns, subscribers, reviews] = await Promise.all([
    listCampaigns(), subscriberCount(),
    sql`
      SELECT 'campana' AS kind, s.id, s.channel, s.recipient, c.name AS title
      FROM campaign_sends s JOIN campaigns c ON c.id = s.campaign_id WHERE s.status = 'revision'
      UNION ALL
      SELECT 'automatizacion' AS kind, j.id, d.channel, d.recipient, a.name AS title
      FROM automation_jobs j JOIN automation_deliveries d ON d.job_id = j.id AND d.step_index = j.step_index
      JOIN automations a ON a.id = j.automation_id WHERE j.delivery_state = 'revision' AND d.status = 'revision'
      UNION ALL
      SELECT 'postulacion' AS kind, j.application_id AS id, 'correo y webhook' AS channel,
        '' AS recipient, 'Postulación: ' || COALESCE(a.data->>'name', j.application_id) AS title
      FROM careers_notification_jobs j JOIN careers_applications a ON a.id = j.application_id WHERE j.status = 'revision'
      ORDER BY title LIMIT 50
    `,
  ]);
  const sent = campaigns.filter((campaign) => campaign.status === 'enviada').slice(0, 5);

  return (
    <div className="space-y-6">
      <PageTitle title="Campañas" action={<Link className={btn} href="/dashboard/mensajes/campanas">Crear campaña</Link>} />
      {reviews.length ? (
        <Panel className="p-5">
          <VStack gap={4}>
            <h2 className="font-display text-3xl">Envíos por revisar</h2>
            <p className="text-sm">La respuesta del proveedor no confirmó estos envíos. Comprueba cada caso en el proveedor antes de decidir; un reenvío podría duplicar el mensaje.</p>
            <ul>
              {reviews.map((raw) => {
                const item = raw as { kind: string; id: string; channel: string; recipient: string; title: string };
                return <li key={`${item.kind}:${item.id}`} className="border-t border-black/10 py-4">
                  <VStack gap={2}>
                    <p className="font-medium">{item.title} · {item.channel}{item.recipient ? ` · ${item.recipient}` : ''}</p>
                    {item.kind === 'postulacion' ? <p className="text-sm">Comprueba los canales configurados. El reenvío omite los envíos confirmados, pero podría duplicar un envío cuya respuesta se perdió.</p> : null}
                    <form>
                      <input type="hidden" name="kind" value={item.kind} />
                      <input type="hidden" name="id" value={item.id} />
                      <VStack gap={2}>
                        <label className="text-sm"><input type="checkbox" name="checked" required /> Verifiqué este envío con el proveedor.</label>
                        <HStack gap={2} wrap="wrap">
                          <button className={btn} formAction={confirmDeliveryReview} type="submit">Confirmar enviado</button>
                          <button className={btn} formAction={retryDeliveryReview} type="submit">Autorizar reenvío</button>
                        </HStack>
                      </VStack>
                    </form>
                  </VStack>
                </li>;
              })}
            </ul>
            {reviews.length === 50 ? <p className="text-sm">Se muestran 50 casos. Resuelve los anteriores para ver los siguientes.</p> : null}
          </VStack>
        </Panel>
      ) : null}
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_240px]">
        <Panel>
          <div className="border-b border-black/10 px-5 py-4">
            <h2 className="font-display text-3xl tracking-wide">Últimos envíos</h2>
          </div>
          {sent.length === 0 ? <p className="px-5 py-8 text-sm text-black/50">Todavía no hay campañas enviadas.</p> : (
            <ul>
              {sent.map((campaign) => (
                <li key={campaign.id} className="grid grid-cols-[minmax(0,1fr)_80px_90px] items-center gap-3 border-b border-black/5 px-5 py-4 last:border-0">
                  <div>
                    <Link href={`/dashboard/mensajes/campanas/${campaign.id}`} className="font-medium hover:text-brand">{campaign.name}</Link>
                    <p className="text-xs text-black/40">{campaign.sent_at ? formatDate(campaign.sent_at) : ''}</p>
                  </div>
                  <span className="text-sm text-black/60">{campaign.audience}</span>
                  <Rate value={campaign.opened_rate} />
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel className="p-5">
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-black/40">Suscriptores</p>
          <p className="mt-2 font-display text-6xl leading-none">{subscribers}</p>
          <p className="mt-6 font-mono text-[10px] uppercase tracking-[0.16em] text-black/40">Apertura media</p>
          <p className="mt-2 text-2xl">{sent.length ? rate(sent.reduce((sum, item) => sum + item.opened_rate, 0) / sent.length) : '0.0%'}</p>
          <Link href="/dashboard/mensajes/suscriptores" className={`${btn} mt-6`}>Ver listas</Link>
        </Panel>
      </div>
    </div>
  );
}

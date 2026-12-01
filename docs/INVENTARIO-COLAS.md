# Inventario de colas y tareas (AC-305)

Lectura del código de `3d5d988` del 30 de noviembre de 2026, actualizada con el cambio de AC-306 en el correo de la academia y los seguimientos. Cumple los pasos 1 y 2 del [apartado 6 del plan maestro](PLAN-MAESTRO-ACADEMIA.md#6-colas-cron-y-observabilidad-ac-305-a-ac-308): enumera cada punto que encola o ejecuta trabajo y qué controla cada variable de activación. El inventario no cambia variables, código ni datos. El valor de las variables en cada entorno no se consultó (AC-001). Los flujos de pago se detallan en el [mapa de pagos](MAPA-PAGOS.md).

## 1. Variables de activación

| Variable | Qué controla | Qué no controla |
|---|---|---|
| `CRM_OPERATIONS_ENABLED=true` | Que el cron ejecute sus tareas; con otro valor responde 204 ([route.ts:28](../src/app/api/cron/crm/route.ts#L28)). Que cada página del panel procese hasta 20 automatizaciones vencidas ([layout.tsx:19](../src/app/dashboard/%28panel%29/layout.tsx#L19)). Que un evento del sitio encole automatizaciones ([site-events.ts:37](../src/lib/crm/site-events.ts#L37)). | Webhooks, retornos de pago, aprobaciones, acciones del panel ni el primer intento de correos y avisos (apartado 2). |
| `CRON_SECRET` | Autoriza la llamada al cron, comparada en tiempo constante; sin ella, 401 ([route.ts:19](../src/app/api/cron/crm/route.ts#L19)). | — |
| Programación en [vercel.json](../vercel.json) | `/api/cron/crm` cada 5 minutos, con hasta 300 s por ejecución ([route.ts:16](../src/app/api/cron/crm/route.ts#L16)). | — |
| `VERCEL_ENV=preview` | SMS y WhatsApp no salen y el envío queda en revisión ([deliver.ts:51](../src/lib/crm/deliver.ts#L51)); el correo solo llega a `PREVIEW_EMAIL_ALLOWLIST` ([preview-safety.ts:1](../src/lib/preview-safety.ts#L1)); el webhook de Postulaciones usa `QA_CONTACT_WEBHOOK_URL` ([preview-safety.ts:8](../src/lib/preview-safety.ts#L8)); Stripe exige clave de prueba ([stripe.ts:5](../src/lib/valux/stripe.ts#L5)) y PayPal, sandbox ([paypal.ts:5](../src/lib/valux/paypal.ts#L5)). | — |
| Credenciales de proveedores | Sin `RESEND_API_KEY`, Twilio o WhatsApp no se envía nada por ese canal y las campañas no se encolan ([campaigns.ts:37](../src/lib/crm/campaigns.ts#L37)); sin Stripe, los reintentos de tarjeta y la conciliación se omiten. En desarrollo, sin `RESEND_API_KEY`, el correo de la academia se escribe en consola y cuenta como enviado ([mail.ts:14](../src/lib/valux/mail.ts#L14)). | — |
| `NODE_ENV=production` | Aviso por correo de cada error de servidor ([instrumentation.ts:7](../src/instrumentation.ts#L7)). | — |
| `ALERT_EMAIL` | Destino de las alertas; si falta, el correo del sitio ([alerts.ts:25](../src/lib/valux/alerts.ts#L25)). | — |

Con `CRM_OPERATIONS_ENABLED` distinto de `true` no corre ningún reintento: los pagos validados sin entregar, las transferencias aprobadas incompletas, los correos fallidos de la academia y las sincronizaciones pendientes esperan; las transferencias no vencen; no hay conciliación ni seguimientos; las automatizaciones solo avanzan cuando alguien crea o importa contactos, y una campaña envía solo los primeros 40 al pulsar "enviar".

## 2. Colas y ejecutores

| Cola o tarea | Quién encola | Quién ejecuta | Reserva | Resultado no confirmado | Reintento y revisión |
|---|---|---|---|---|---|
| Automatizaciones: `automation_jobs` y `automation_deliveries` ([db.ts:523](../src/lib/crm/db.ts#L523)) | Crear contacto ([actions.ts:101](../src/lib/crm/actions.ts#L101)), importar contactos ([actions.ts:210](../src/lib/crm/actions.ts#L210)) y eventos del sitio con la variable activa. `automation_runs` admite una entrada por contacto y flujo ([automations.ts:61](../src/lib/crm/automations.ts#L61)). | Cron, 200; páginas del panel, 20, con la variable activa; crear o importar contactos, 20, sin depender de ella ([automations.ts:79](../src/lib/crm/automations.ts#L79)). | Token por fila durante 15 minutos con `FOR UPDATE SKIP LOCKED`; los pasos se fijan al encolar. | Envío no confirmado, o reserva vencida en `enviando`, pasa a `revision` ([automations.ts:82](../src/lib/crm/automations.ts#L82)). | Solo manual en Mensajes: confirmar avanza el paso y reintentar lo repite, con auditoría en `crm_delivery_reviews` ([actions.ts:470](../src/lib/crm/actions.ts#L470)). Flujo inactivo o contacto sin correo: nuevo intento cada 15 minutos, sin límite. |
| Campañas: `campaign_sends` ([db.ts:491](../src/lib/crm/db.ts#L491)) | Enviar una campaña en el panel; el contenido se fija al primer encolado y hay un envío por destinatario ([campaigns.ts:35](../src/lib/crm/campaigns.ts#L35)). | La misma acción, 40 de esa campaña ([actions.ts:447](../src/lib/crm/actions.ts#L447)); el cron, tandas de 80 hasta 240 s ([route.ts:56](../src/app/api/cron/crm/route.ts#L56)). | Una fila a la vez pasa a `enviando`. | Sin confirmación, o `enviando` desde hace más de 15 minutos, pasa a `revision`; sin contenido, `fallido`; destinatario dado de baja, `omitido` ([campaigns.ts:90](../src/lib/crm/campaigns.ts#L90)). | Manual en Mensajes, como las automatizaciones. |
| Correo de la academia: `academia_mail_queue` ([db.ts:844](../src/lib/crm/db.ts#L844)) | Entrega de compras, alta de membresías, donaciones ([fulfill.ts:190](../src/lib/valux/fulfill.ts#L190)) y datos de transferencia ([transfers.ts:110](../src/lib/valux/transfers.ts#L110)). | Primer intento en línea; cron, 50 por pasada ([mail-queue.ts:32](../src/lib/valux/mail-queue.ts#L32)). | 5 minutos por fila. | Se reintenta con la misma clave de idempotencia de Resend, `queue:<id>` más el contenido ([mail-queue.ts:15](../src/lib/valux/mail-queue.ts#L15), [mail.ts:27](../src/lib/valux/mail.ts#L27)). | Cada 5 minutos, sin límite de intentos ni estado de revisión. |
| Avisos de Postulaciones: `careers_notification_jobs` ([db.ts:669](../src/lib/crm/db.ts#L669)) | Guardar una postulación, en la misma sentencia ([store.ts:133](../src/lib/careers/store.ts#L133)). | En línea, 1 ([route.ts:292](../src/app/api/careers/apply/route.ts#L292)); cron, 20 ([notification-queue.ts:6](../src/lib/careers/notification-queue.ts#L6)). | Token 5 minutos; marca por canal, webhook y correo, para no repetir el que ya salió. | Cualquier fallo, o reserva vencida, pasa a `revision`. | Manual en Mensajes ([page.tsx:38](../src/app/dashboard/%28panel%29/mensajes/page.tsx#L38)). |
| Seguimientos: `academia_followups` ([db.ts:837](../src/lib/crm/db.ts#L837)) | No hay cola: el cron calcula abandono, recordatorio y vencimiento ([followups.ts:201](../src/lib/valux/followups.ts#L201)); el webhook de Stripe, el aviso de cobro fallido ([followups.ts:184](../src/lib/valux/followups.ts#L184)). | Cron, hasta 50 por tipo; webhook. | Clave única por aviso, reservada 5 minutos. | El fallo borra la reserva ([followups.ts:33](../src/lib/valux/followups.ts#L33)). Sin respuesta o con un fallo general, la tanda se corta; desde AC-306, si Resend rechaza ese correo, se avisa al equipo y la tanda sigue ([followups.ts:44](../src/lib/valux/followups.ts#L44)). El aviso de cobro fallido responde 500 en ambos casos. | Automático en el cron siguiente o con el reintento de Stripe, sin límite. |
| Pagos con tarjeta validados: `valux_intents` | Retorno o webhook que valida el pago. | Cron, 25 ([reconcile.ts:5](../src/lib/valux/reconcile.ts#L5)). | `fulfillment_attempted_at`, 5 minutos, con `SKIP LOCKED`. | Entrega idempotente. | Sin límite; conciliación y alerta nocturnas. |
| Transferencias aprobadas: `valux_transfers` | Aprobación en el panel. | Cron, 25 ([transfer-fulfillment.ts:37](../src/lib/valux/transfer-fulfillment.ts#L37)). | `fulfillment_attempted_at`, 15 minutos, con `SKIP LOCKED`. | Entrega idempotente. | Sin límite. |
| Vencimiento de transferencias | — | Cron ([transfers.ts:150](../src/lib/valux/transfers.ts#L150)). | Una sola sentencia. | No aplica. | No aplica. |
| Sincronización de membresías: `subscription_sync_pending` ([db.ts:508](../src/lib/crm/db.ts#L508)) | Webhooks de Stripe y PayPal que llegan antes del alta. | Cron, 20; el alta de esa membresía, 1 ([subscription-sync.ts:74](../src/lib/valux/subscription-sync.ts#L74)). | Token 5 minutos; la generación conserva el aviso más reciente. | Lectura del estado vigente en el proveedor. | Cada 5 minutos, sin límite. |
| Conciliación nocturna: `crm_reconcile_runs` ([db.ts:689](../src/lib/crm/db.ts#L689)) | — | Cron, una vez al día desde las 3:00 de Tegucigalpa ([reconcile.ts:35](../src/lib/valux/reconcile.ts#L35)). | Token por día durante 15 minutos. | Con fallos, el día queda abierto. | A los 5 minutos; alerta con pagos sin entregar o eventos sin procesar. |
| Webhook de Stripe: `stripe_events` ([db.ts:793](../src/lib/crm/db.ts#L793)) | Stripe. | Cada entrega del evento. | Registro por ID de evento. | Responde 500 y guarda el error. | Reintenta Stripe; la conciliación cuenta los pendientes de 2 días. |
| Liquidaciones por PayPal: `valux_payouts` | Finanzas. | Acciones del panel; no hay cron. | Token 5 minutos y `sender_batch_id`. | Queda `en revisión` con una nota. | Manual: recuperar o registrar el lote ([mapa de pagos](MAPA-PAGOS.md#37-liquidación-a-docentes)). |
| Alertas: `crm_meta` con clave `alert:<tema>` | Cron, webhooks de pago y errores de servidor ([instrumentation.ts:2](../src/instrumentation.ts#L2)). | En línea ([alerts.ts:10](../src/lib/valux/alerts.ts#L10)). | Un correo por tema cada 60 minutos. | Si el correo falla, el tema se libera a los 5 minutos. | No aplica. |

Los webhooks de correo, SMS y WhatsApp entrantes solo guardan el mensaje con su ID de proveedor ([inbound.ts:42](../src/lib/crm/inbound.ts#L42)); no encolan trabajo.

## 3. Orden del cron

Cada tarea corre aislada: si falla, se alerta y sigue la siguiente; la respuesta es 500 con la lista de tareas fallidas ([route.ts:33](../src/app/api/cron/crm/route.ts#L33)). El orden es: automatizaciones, vencimiento de transferencias, entrega de pagos con tarjeta, entrega de transferencias, sincronización de membresías, avisos de Postulaciones, correo de la academia, conciliación nocturna con su alerta, seguimientos y, hasta los 240 s, tandas de campañas ([route.ts:41](../src/app/api/cron/crm/route.ts#L41)).

## 4. Estado frente a las pruebas de AC-306

Los envíos del CRM devuelven solo `true` o `false` ([deliver.ts:19](../src/lib/crm/deliver.ts#L19)); desde AC-306 el correo de la academia distingue enviado, rechazado y pendiente ([mail.ts:41](../src/lib/valux/mail.ts#L41)). Los envíos del CRM y de Postulaciones pasan el rechazo y la respuesta perdida a revisión manual, y la cola de correo de la academia reintenta ambos con la misma clave de idempotencia. Solo las tandas de seguimientos tratan distinto el rechazo: avisan al equipo y siguen con el resto.

| Cola | Dos ejecutores | Proceso caído tras reservar | Sin confirmación | Revisión o reintento | Suite |
|---|---|---|---|---|---|
| Automatizaciones | Probado | Probado | Probado | Probado, también dos revisiones simultáneas | [check-delivery-queues.ts](../scripts/check-delivery-queues.ts) |
| Campañas | Probado | Probado | Probado, también rechazo | Probado | [check-delivery-queues.ts](../scripts/check-delivery-queues.ts), [check-queue-recovery.ts](../scripts/check-queue-recovery.ts) |
| Avisos de Postulaciones | Probado | Probado | Probado, con entrega parcial | Probado | [check-careers-persistence.ts](../scripts/check-careers-persistence.ts), [check-delivery-queues.ts](../scripts/check-delivery-queues.ts) |
| Correo de la academia | Probado | Probado | Probado, también rechazo | Probado | [check-lms-security.ts](../scripts/check-lms-security.ts), [check-queue-recovery.ts](../scripts/check-queue-recovery.ts) |
| Seguimientos | Probado | Probado | Probado | Probado, también rechazo dentro de una tanda | [check-lms-security.ts](../scripts/check-lms-security.ts), [check-queue-recovery.ts](../scripts/check-queue-recovery.ts); [check-seguimiento.ts](../scripts/check-seguimiento.ts) prueba la selección de destinatarios |
| Conciliación nocturna | Probado | Probado | No aplica | Probado | [check-delivery-queues.ts](../scripts/check-delivery-queues.ts) |
| Pagos, transferencias y membresías | Ver el [mapa de pagos](MAPA-PAGOS.md#8-pruebas-que-ya-ejercitan-cada-flujo) | | | | |
| Cron completo | No aplica | No aplica | No aplica | Fallos aislados por tarea | [check-cron-isolation.ts](../scripts/check-cron-isolation.ts) |

Ninguna suite se ejecutó para este inventario. Los casos que cita [check-queue-recovery.ts](../scripts/check-queue-recovery.ts), añadida en AC-306, quedan pendientes de que esa suite pase en CI.

## 5. Observaciones para AC-306 y AC-307

Comportamiento vigente que no se cambia sin decisión:

1. `CRM_OPERATIONS_ENABLED` no detiene todas las ejecuciones: crear o importar contactos procesa hasta 20 automatizaciones vencidas de cualquier contacto, y enviar una campaña procesa 40 envíos. Desactivar la variable no basta para silenciar un entorno.
2. Con la variable activa, cualquier página del panel procesa automatizaciones al cargarse, incluso en una lectura.
3. El correo de la academia no tiene límite de intentos ni estado de revisión: un destinatario rechazado se reintenta cada 5 minutos para siempre.
4. Un seguimiento sin respuesta corta su tanda. Hasta AC-306 también la cortaba un rechazo, en cada ejecución mientras ese destinatario siguiera siendo candidato; ahora la tanda sigue, se avisa al equipo y el rechazado se repite en la pasada siguiente.
5. Los reintentos de pagos, transferencias y sincronizaciones no tienen límite ni estado de revisión; solo los pagos con tarjeta alertan, a través de la conciliación nocturna.
6. Las alertas se agrupan por tema durante una hora; un fallo repetido en distintas rutas genera un correo por ruta (N14, AC-307).

**Estado:** inventario completo de colas, ejecutores y variables (AC-305). AC-306 separó el rechazo en los seguimientos y fijó con pruebas el comportamiento de las demás colas; las opciones para la cola de correo y las del CRM están en su [registro](PLAN-PRUEBAS-Y-DECISIONES.md#30-de-noviembre-de-2026--ac-306) y esperan N14, igual que AC-307.

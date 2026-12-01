# Propuesta de alertas de operación (AC-307)

Propuesta sobre la revisión `c0d8e8c` del 1 de diciembre de 2026, sin implementar. Quién responde, por qué canal y con qué umbral lo decide N14 ([registro de decisiones](PLAN-PRUEBAS-Y-DECISIONES.md#1-decisiones-que-determinan-la-implementación)). Parte del [inventario de colas](INVENTARIO-COLAS.md) (AC-305) y del [mapa de pagos](MAPA-PAGOS.md) (AC-204).

Hoy solo avisan `alertTeam`, que manda un correo por tema como máximo cada hora a `ALERT_EMAIL` o al correo del sitio ([alerts.ts:10](../src/lib/valux/alerts.ts#L10)), y la conciliación nocturna, que lo llama si quedan pagos sin entregar o eventos de Stripe sin procesar ([route.ts:51](../src/app/api/cron/crm/route.ts#L51)). Las demás señales de esta propuesta solo se ven consultando la base o el panel.

Las consultas son de solo lectura y devuelven conteos y fechas, no datos personales; sus tablas y columnas se comprobaron contra la [línea base](../src/lib/crm/migrations/0000-linea-base.ts), entonces en `db.ts`, y [check-alert-queries.ts](../scripts/check-alert-queries.ts) las ejecuta sobre ese esquema en la suite aislada y pasa en el CI 46674246704. Ejecutarlas solo en un destino identificado, como pide el [plan maestro](PLAN-MAESTRO-ACADEMIA.md#13-inventario-de-datos-y-recuperación).

## 1. Señales

El **mínimo técnico** es el tiempo por debajo del cual la señal puede ser trabajo normal en curso, según las reservas del código y el cron cada 5 minutos de [vercel.json](../vercel.json). No es el umbral: el umbral lo fija N14 a partir de ese mínimo.

| Señal | Mínimo técnico | Aviso actual |
|---|---|---|
| Pago con tarjeta validado sin entregar | 10 minutos desde la validación | Solo en la conciliación nocturna |
| Transferencia aprobada sin entregar | 30 minutos desde la revisión | Ninguno |
| Membresía pendiente de sincronizar | 10 minutos desde el aviso del proveedor | Ninguno |
| Conciliación de un día anterior sin completar, o cron sin ejecutar | El día siguiente; la fila del día aparece en la primera pasada desde las 3:00 | Ninguno: `openDays` solo queda en `crm_meta` |
| Evento de Stripe sin procesar | 10 minutos desde la recepción | Solo en la conciliación nocturna |
| Envío en revisión en campañas, automatizaciones o Postulaciones | Cualquiera: la revisión es manual | Ninguno; se ven en Mensajes |
| Liquidación en revisión sin bloqueo vigente | Cualquiera | Ninguno; se ven en Liquidaciones |
| Correo de la academia sin enviar | 10 minutos desde su creación | Ninguno |
| Tarea del cron fallida o error de servidor | Cualquiera | Correo por tema, uno por hora |

### 1.1 Pago con tarjeta validado sin entregar

```sql
SELECT count(*) AS pendientes, min(payment_validated_at) AS desde
FROM valux_intents
WHERE payment_validated_at IS NOT NULL AND fulfilled_at IS NULL
  AND payment_validated_at < now() - interval '10 minutes';
```

Es la selección del reintento del cron sin su reserva ([reconcile.ts:5](../src/lib/valux/reconcile.ts#L5)). La entrega es idempotente: reintentar no cobra ni duplica. Si persiste, buscar en los logs el error de esa entrega. Un pago con importe o moneda distintos no se valida: aparece en la revisión de la conciliación (1.4), no aquí. Nunca pedir otro pago al comprador para resolverlo.

### 1.2 Transferencia aprobada sin entregar

La consulta es la selección de `retryApprovedTransfers` sin `LIMIT` ni `FOR UPDATE`, contando filas y `min(reviewed_at)` ([transfer-fulfillment.ts:37](../src/lib/valux/transfer-fulfillment.ts#L37)). No se copia aquí porque combina condiciones distintas por tipo de compra; al implementar la alerta hay que compartirla con el ejecutor para que no diverjan. La entrega también es idempotente y el cron la reintenta cada 15 minutos sin límite. Si persiste, revisar en el panel que la transferencia tenga referencia bancaria y no esté revocada ni reembolsada.

### 1.3 Membresía pendiente de sincronizar

```sql
SELECT provider, count(*) AS pendientes, min(created_at) AS desde
FROM subscription_sync_pending
WHERE created_at < now() - interval '10 minutes'
GROUP BY provider;
```

Son avisos de Stripe o PayPal que llegaron antes del alta local ([subscription-sync.ts:74](../src/lib/valux/subscription-sync.ts#L74)). El cron vuelve a leer el estado en el proveedor cada 5 minutos, sin límite. Una fila que no desaparece es una suscripción del proveedor sin membresía local: se revisa en el proveedor con su `gateway_id` antes de decidir.

### 1.4 Conciliación atrasada o cron detenido

```sql
SELECT run_day, completed_at IS NOT NULL AS completa,
  jsonb_array_length(COALESCE(progress->'retry', '[]'::jsonb)) AS por_reintentar,
  jsonb_array_length(COALESCE(progress->'review', '[]'::jsonb)) AS en_revision
FROM crm_reconcile_runs
ORDER BY run_day DESC
LIMIT 14;
```

Un día anterior con `completa` falsa no quedó revisado entero ([reconcile.ts:162](../src/lib/valux/reconcile.ts#L162)); la ejecución siguiente lo retoma desde su cursor. Si la fila más reciente no es la de hoy después de las 3:00 de Tegucigalpa, el cron no está corriendo, `CRM_OPERATIONS_ENABLED` no es `true` o la conciliación falla antes de empezar, lo que avisa como en 1.9. Los pagos en revisión se consultan por su ID de sesión en la base y en Stripe, sin copiarlos a chats ni tickets.

### 1.5 Evento de Stripe sin procesar

```sql
SELECT type, count(*) AS sin_procesar, min(received_at) AS desde
FROM stripe_events
WHERE processed_at IS NULL AND received_at < now() - interval '10 minutes'
GROUP BY type;
```

La conciliación cuenta los de los últimos 2 días ([reconcile.ts:159](../src/lib/valux/reconcile.ts#L159)). La columna `error` guarda el motivo. Stripe reintenta la entrega por su cuenta; si el error se repite, se corrige la causa y se reenvía el evento desde Stripe.

### 1.6 Envíos en revisión

```sql
SELECT 'campañas' AS cola, count(*) AS en_revision FROM campaign_sends WHERE status = 'revision'
UNION ALL SELECT 'automatizaciones', count(*) FROM automation_jobs WHERE delivery_state = 'revision'
UNION ALL SELECT 'postulaciones', count(*) FROM careers_notification_jobs WHERE status = 'revision';
```

Son envíos sin confirmación o rechazados. Se resuelven a mano en Mensajes ([page.tsx:38](../src/app/dashboard/%28panel%29/mensajes/page.tsx#L38)) después de comprobar en el proveedor si el mensaje salió; reenviar a ciegas puede duplicarlo.

### 1.7 Liquidación en revisión

```sql
SELECT count(*) AS en_revision, min(paypal_started_at) AS desde
FROM valux_payouts
WHERE status = 'en revisión' AND (paypal_lock_until IS NULL OR paypal_lock_until < now());
```

Con el bloqueo vencido, el envío a PayPal quedó sin confirmar. Se recupera el lote o se registra a mano como indica el [mapa de pagos](MAPA-PAGOS.md#37-liquidación-a-docentes); nunca se envía otro lote sin confirmar el primero.

### 1.8 Correo de la academia sin enviar

```sql
SELECT count(*) AS sin_enviar, min(created_at) AS desde
FROM academia_mail_queue
WHERE sent_at IS NULL AND created_at < now() - interval '10 minutes';
```

La cola reintenta cada 5 minutos, sin límite ni estado de revisión ([mail-queue.ts:32](../src/lib/valux/mail-queue.ts#L32)): un destinatario rechazado se repite para siempre. Las opciones para cambiarlo están en el [registro de AC-306](PLAN-PRUEBAS-Y-DECISIONES.md#30-de-noviembre-de-2026--ac-306).

### 1.9 Tarea del cron fallida o error de servidor

```sql
SELECT substr(key, 7) AS tema, value::timestamptz AS ultimo_aviso
FROM crm_meta
WHERE key LIKE 'alert:%' AND value::timestamptz > now() - interval '1 day'
ORDER BY ultimo_aviso DESC;
```

Cada tarea del cron que falla avisa con su nombre y no detiene las demás ([route.ts:33](../src/app/api/cron/crm/route.ts#L33)); los errores de servidor avisan por ruta ([instrumentation.ts:2](../src/instrumentation.ts#L2)). El detalle está en los logs de Vercel. Si Next no informa la ruta, el tema lleva la dirección pedida, que puede contener un identificador: no copiarlo fuera del panel.

## 2. Qué decide N14

- **Responsable y canal.** Hoy, un correo como máximo cada hora y tema al destino de `alertTeam`, sin guardia.
- **Umbral de cada señal**, a partir del mínimo técnico de la tabla.
- **Dónde se ven:** solo por correo, o también en un tablero del panel.
- **Límite de reintentos** de la cola de correo y de las entregas, que hoy reintentan sin fin (observaciones 3 y 5 del [inventario de colas](INVENTARIO-COLAS.md#5-observaciones-para-ac-306-y-ac-307)).

## 3. Implementación una vez decidida

Una función de solo lectura que ejecute estas consultas al final de cada pasada del cron y llame a `alertTeam` por cada señal que supere su umbral, con la señal como tema para heredar su límite de un aviso por hora. Si N14 pide tablero, la misma función alimenta una página del panel para `superadmin`. Una suite aislada crea una fila sintética por señal y comprueba que la señal aparece y desaparece al resolverla; la de transferencias, además, que coincide con la selección del ejecutor.

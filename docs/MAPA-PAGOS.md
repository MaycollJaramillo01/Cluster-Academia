# Mapa de pagos (AC-204)

Lectura del código de `08b98f1` del 30 de noviembre de 2026, actualizada con el cambio de AC-209 en la conciliación. Cumple el [apartado D1](PLAN-PAGOS-CONCILIACION.md#d1-mapa-por-proveedor) del plan de pagos: describe cada flujo vigente con sus IDs, claves y recuperación. No cambia pagos, proveedores ni datos. Devoluciones, monedas y liquidaciones quedaron decididas después en la [v1.0 del 2 de diciembre](PLAN-PRUEBAS-Y-DECISIONES.md#1-decisiones-que-determinan-la-implementación); este mapa describe el código anterior y no las implementa.

## 1. Alcance

| Canal | Proveedor | Moneda | Situación |
|---|---|---|---|
| Curso, recurso o donación | Stripe Checkout, pago único | HNL | Se ofrece como "Tarjeta" ([ui.tsx:116](../src/components/academia/ui.tsx#L116)). |
| Membresía mensual | Stripe Checkout en modo suscripción | HNL | Se ofrece. |
| Cualquiera de los anteriores | Transferencia bancaria con referencia | HNL | Se ofrece si hay datos bancarios ([actions.ts:89](../src/lib/valux/actions.ts#L89)). |
| Órdenes y suscripciones de PayPal de la academia | PayPal | USD | No se crean nuevas: `createPaypalSubscription` no tiene llamadas ([paypal.ts:163](../src/lib/valux/paypal.ts#L163)) y `createPaypalOrder` solo la usa la tienda. Se siguen procesando las existentes (apartado 3.8). |
| Liquidación a docentes | PayPal Payouts, o marca manual sin PayPal | Cálculo en HNL, envío en USD | Finanzas, desde el panel. |
| Tienda del CRM | PayPal si está configurado; si no, Stripe | USD | Panel; no concede acceso a la academia ([actions.ts:893](../src/lib/crm/actions.ts#L893)). |

## 2. Cobro con tarjeta

```mermaid
flowchart TD
  F["Formulario de compra"] --> C["checkout crea la sesión de Stripe"]
  C --> I["Guarda valux_intents con el ID cs_"]
  I --> S["La persona paga en Stripe"]
  S --> R["Retorno /academia/stripe/retorno"]
  S --> W["Webhook checkout.session.completed"]
  R --> V["fulfillStripeSession lee la sesión en la API"]
  W --> V
  V -->|"pagada, HNL y monto"| P["payment_validated_at"]
  P --> G["grantAccess: venta, acceso y correo en una transacción"]
  G --> D["fulfilled_at"]
  P -.->|"falla la entrega"| K["Cron cada 5 min: intenciones validadas"]
  K --> V
  S -.->|"no llegan webhook ni retorno"| N["Conciliación nocturna: sesiones pagadas de 48 h"]
  N --> V
```

La intención no tiene columna de estado: se crea al iniciar el pago, `payment_validated_at` marca la validación y `fulfilled_at` la entrega. No vence ([0000-linea-base.ts:427](../src/lib/crm/migrations/0000-linea-base.ts#L427), [0000-linea-base.ts:854](../src/lib/crm/migrations/0000-linea-base.ts#L854)).

## 3. Flujos

### 3.1 Compra individual con Stripe

| Campo | Comportamiento vigente |
|---|---|
| Actor | Comprador, con o sin sesión; el correo del formulario identifica a la persona. Cupón y *bump* se calculan en el servidor ([actions.ts:138](../src/lib/valux/actions.ts#L138)). Solo con sesión se comprueba si ya tiene el curso ([actions.ts:151](../src/lib/valux/actions.ts#L151)). |
| Inicio y webhook | Acción `checkout` ([actions.ts:51](../src/lib/valux/actions.ts#L51)). Retorno `/academia/stripe/retorno?session_id=` ([route.ts:5](../src/app/academia/stripe/retorno/route.ts#L5)). Webhook `POST /api/academia/stripe` con `checkout.session.completed` y `checkout.session.async_payment_succeeded` ([route.ts:49](../src/app/api/academia/stripe/route.ts#L49)). |
| Objeto e ID | Sesión `cs_…` en modo `payment`, con una segunda línea para el *bump* ([stripe.ts:28](../src/lib/valux/stripe.ts#L28)). Intención con el ID de la sesión en `paypal_order_id`, guardada antes de redirigir a Stripe ([actions.ts:122](../src/lib/valux/actions.ts#L122)). |
| Idempotencia propia | Intención única por sesión. La entrega toma bloqueos `academia:pago:<cs_…>` y `academia:curso:<curso>:<persona>` y escribe con `ON CONFLICT` sobre `valux_sales.paypal_order_id` y la matrícula ([fulfill.ts:147](../src/lib/valux/fulfill.ts#L147)). El *bump* es otra venta con ID `<cs_…>:bump` ([fulfill.ts:267](../src/lib/valux/fulfill.ts#L267)). La creación de la sesión no envía `Idempotency-Key`. |
| Datos firmados | Webhook con HMAC-SHA256 y 5 minutos de tolerancia; en preview se rechazan eventos reales ([stripe.ts:169](../src/lib/valux/stripe.ts#L169)). El retorno no está firmado: su ID solo sirve para leer la sesión en la API. Monto y artículo salen de la intención, no de la metadata. |
| Validación | En retorno, webhook o reintento: la API indica `paid`, moneda HNL y un monto no menor que el de la intención menos un centavo ([fulfill.ts:291](../src/lib/valux/fulfill.ts#L291)). |
| Cambios locales | Persona (por correo), venta con `entitlement_applied_at`, matrícula si es curso, uso del cupón y correo en cola, en una sola sentencia ([fulfill.ts:151](../src/lib/valux/fulfill.ts#L151)); después, envío del correo y eventos `payment_succeeded` y `purchase_completed`. La donación crea `valux_donations` en lugar de una venta ([fulfill.ts:95](../src/lib/valux/fulfill.ts#L95)). Al final, `fulfilled_at` ([fulfill.ts:325](../src/lib/valux/fulfill.ts#L325)). |
| Reintentos | Stripe reintenta si el webhook responde 500; el error queda en `stripe_events.error` ([route.ts:122](../src/app/api/academia/stripe/route.ts#L122)). Cron: intenciones validadas sin entregar, 25 por pasada y 5 minutos entre intentos ([reconcile.ts:5](../src/lib/valux/reconcile.ts#L5)). Conciliación nocturna (apartado 6). Recargar el retorno repite la entrega sin duplicarla. |
| Compensaciones | Devolución total o disputa (3.5 y 3.6). Una orden ya revocada no se entrega y redirige con `error=reembolso` ([fulfill.ts:204](../src/lib/valux/fulfill.ts#L204)). El sistema nunca reembolsa por sí mismo. |
| Política de acceso | Curso por matrícula; recurso por venta no reembolsada ([inventario de autorización](INVENTARIO-AUTORIZACION.md#3-matriz-vigente-de-la-academia)). Pagar no inicia sesión. |
| Conciliación | Por ID de sesión: intenciones pendientes y sesiones pagadas de las últimas 48 h. |

### 3.2 Membresía con Stripe: alta

| Campo | Comportamiento vigente |
|---|---|
| Actor | Comprador que elige un plan activo ([actions.ts:252](../src/lib/valux/actions.ts#L252)). |
| Inicio y webhook | Como 3.1, con la sesión en modo `subscription` y la metadata copiada a la suscripción ([stripe.ts:60](../src/lib/valux/stripe.ts#L60)). También `invoice.paid`. |
| Objeto e ID | Sesión `cs_…`, suscripción `sub_…` y primera factura `in_…`. Localmente: intención con `cs_…`, membresía con `gateway_id` y `paypal_order_id` iguales a `sub_…`, venta con `paypal_order_id` igual a `in_…`. |
| Idempotencia propia | Membresía única por `gateway_id` ([0000-linea-base.ts:498](../src/lib/crm/migrations/0000-linea-base.ts#L498)); bloqueos por `sub_…`, `cs_…` e `in_…`; una venta por factura, así que el alta y `invoice.paid` registran la misma factura una vez ([fulfill.ts:415](../src/lib/valux/fulfill.ts#L415)). |
| Datos firmados | Como 3.1; además se lee la suscripción en la API ([stripe.ts:101](../src/lib/valux/stripe.ts#L101)). |
| Validación | Sesión pagada en HNL por el monto; si la suscripción o su fin de periodo aún no existen, se lanza un error para reintentar ([fulfill.ts:301](../src/lib/valux/fulfill.ts#L301)). Queda activa solo con `active` o `trialing` y periodo futuro. |
| Cambios locales | Persona, membresía cuyo vencimiento solo avanza, correo y `subscription_started` si se creó activa, venta de la primera factura y `fulfilled_at`. Al terminar aplica una sincronización pendiente de esa suscripción ([fulfill.ts:367](../src/lib/valux/fulfill.ts#L367)). |
| Reintentos | Los de 3.1. |
| Compensaciones | Devolución total o disputa de una factura cancelan la membresía al momento, también en Stripe (3.5). |
| Política de acceso | `activa` y `no_renueva` dan acceso hasta `current_period_end`, con el nivel del plan. |
| Conciliación | La de 3.1, sobre la sesión de alta. |

### 3.3 Membresía con Stripe: renovación, cobro fallido y cambios

| Campo | Comportamiento vigente |
|---|---|
| Actor | Stripe cobra cada mes; el alumno o Finanzas cancelan. |
| Inicio y webhook | `invoice.paid`, `invoice.payment_failed` ([route.ts:66](../src/app/api/academia/stripe/route.ts#L66)) y `customer.subscription.updated`, `deleted`, `paused` y `resumed` ([route.ts:100](../src/app/api/academia/stripe/route.ts#L100)). Cancelación del alumno ([actions.ts:284](../src/lib/valux/actions.ts#L284)) o de Finanzas ([actions.ts:658](../src/lib/valux/actions.ts#L658)). |
| Objeto e ID | Factura `in_…` por cobro, que es el ID de la venta. |
| Idempotencia propia | `stripe_events` por ID de evento, marcado al terminar ([route.ts:43](../src/app/api/academia/stripe/route.ts#L43)); una venta por factura; el periodo solo avanza. La sincronización reserva la fila 5 minutos con un token para no aplicar lecturas en orden inverso ([subscription-sync.ts:19](../src/lib/valux/subscription-sync.ts#L19)). |
| Datos firmados | `invoice.paid` toma del evento firmado el monto, la moneda y el fin de periodo de la primera línea, sin releer la factura. Los cambios de suscripción releen la suscripción en la API. |
| Validación | La factura debe pertenecer a una suscripción de la academia, por metadata o por estar registrada, y estar en HNL ([route.ts:78](../src/app/api/academia/stripe/route.ts#L78)). |
| Cambios locales | `invoice.paid`: venta, nuevo fin de periodo y reactivación de una membresía `vencida`; eventos `payment_succeeded` y `subscription_renewed`. `invoice.payment_failed`: solo un correo con el enlace de pago, una vez por factura ([followups.ts:184](../src/lib/valux/followups.ts#L184)). Cambios: `cancel_at_period_end` pasa a `no_renueva`; `canceled` o `incomplete_expired`, a `vencida`; reactivada, a `activa`; `past_due`, `unpaid` y `paused` no cambian nada ([subscription-sync.ts:53](../src/lib/valux/subscription-sync.ts#L53)). |
| Reintentos | 500 si la factura llega antes que el alta o la fila está en sincronización; Stripe reintenta. Un cambio previo al alta se encola en `subscription_sync_pending` y se aplica al crear la membresía o en el cron ([subscription-sync.ts:11](../src/lib/valux/subscription-sync.ts#L11), [subscription-sync.ts:74](../src/lib/valux/subscription-sync.ts#L74)). |
| Compensaciones | El alumno cancela al final del periodo y queda `no_renueva`; el panel cancela en Stripe de inmediato y queda `cancelada` ([actions.ts:270](../src/lib/valux/actions.ts#L270)). |
| Política de acceso | Sin gracia; con `past_due` el acceso sigue hasta el fin del periodo pagado (N03). |
| Conciliación | Ninguna. Un `invoice.paid` que falla de forma permanente solo aparece en el conteo de eventos sin procesar de los últimos 2 días. |

```mermaid
stateDiagram-v2
  [*] --> activa: alta con periodo vigente
  [*] --> vencida: alta con periodo vencido
  activa --> no_renueva: el alumno cancela o el proveedor no renovará
  no_renueva --> activa: renovación reactivada
  activa --> vencida: el proveedor la cierra o el periodo venció al sincronizar
  no_renueva --> vencida: el proveedor la cierra o el periodo venció al sincronizar
  vencida --> activa: cobro con periodo nuevo
  activa --> cancelada: devolución, disputa o panel
  no_renueva --> cancelada: devolución, disputa o panel
  vencida --> cancelada: devolución, disputa o panel
```

`cancelada` solo cambia desde el panel, que también puede fijar `activa` o `vencida` a mano.

### 3.4 Transferencia bancaria

| Campo | Comportamiento vigente |
|---|---|
| Actor | El comprador la inicia; Finanzas la aprueba o rechaza tras ver el depósito. |
| Inicio y webhook | `checkout` con `metodo=transferencia` lleva a `/academia/transferencia/<referencia>`. Sin webhook. Panel: `/dashboard/cursos/transferencias` ([transfer-actions.ts:43](../src/lib/valux/transfer-actions.ts#L43)). |
| Objeto e ID | `valux_transfers` con referencia única `CL-` y 8 caracteres sin 0, O, 1 ni I, que vence a las 72 h ([transfers.ts:55](../src/lib/valux/transfers.ts#L55), [transfers.ts:75](../src/lib/valux/transfers.ts#L75)). Venta, donación o membresía con `paypal_order_id` igual a `tr_<referencia>`, y `tr_<referencia>:bump`. |
| Idempotencia propia | Referencia única. La aprobación toma un bloqueo por número de operación bancaria normalizado y rechaza uno ya usado en otra transferencia aprobada, en aprobación o reembolsada. La entrega es idempotente por `tr_<referencia>`. |
| Datos firmados | Ninguno: la evidencia es el número de operación (`bank_ref`) que anota Finanzas. El comprobante del comprador es privado y no da acceso ([transfer-actions.ts:20](../src/lib/valux/transfer-actions.ts#L20)). |
| Validación | Manual, al aprobar; también una transferencia `vencida` (pago tardío). El código no compara el monto con el depósito. |
| Cambios locales | `pendiente` → `aprobando` con `bank_ref` y `reviewed_at` → entrega con `grantAccess` y *bump*, con la fecha de aprobación como fecha de pago → `aprobada` ([transfer-fulfillment.ts:4](../src/lib/valux/transfer-fulfillment.ts#L4)). La membresía por transferencia dura un mes y no se renueva. |
| Reintentos | Cron: transferencias `aprobando`, o `aprobada` con un efecto faltante (venta, donación, membresía, matrícula o *bump*), 25 por pasada y 15 minutos entre intentos ([transfer-fulfillment.ts:37](../src/lib/valux/transfer-fulfillment.ts#L37)). Las `pendiente` vencidas pasan a `vencida` en el cron ([transfers.ts:153](../src/lib/valux/transfers.ts#L153)). |
| Compensaciones | Rechazo (`rechazada`) o devolución manual desde Ventas, que deja la transferencia `reembolsada` (3.5). El dinero se devuelve fuera del sistema. |
| Política de acceso | La de 3.1 o 3.2 según el tipo. |
| Conciliación | No hay conciliación con el banco; solo el reintento de entregas. |

```mermaid
stateDiagram-v2
  [*] --> pendiente: createTransfer
  pendiente --> vencida: cron pasadas 72 h
  pendiente --> rechazada: rejectTransfer
  vencida --> rechazada: rejectTransfer
  pendiente --> aprobando: approveTransfer con bank_ref
  vencida --> aprobando: approveTransfer con bank_ref
  aprobando --> aprobada: entrega completa
  aprobada --> aprobando: reintento por efecto faltante
  aprobando --> reembolsada: orden revocada
  aprobada --> reembolsada: devolución
```

### 3.5 Devolución

| Campo | Comportamiento vigente |
|---|---|
| Actor | Stripe, cuando se reembolsa en su panel, o Finanzas con el botón "Reembolsar" de Ventas. |
| Inicio y webhook | `charge.refunded` ([route.ts:114](../src/app/api/academia/stripe/route.ts#L114)); acción `refundSale` ([actions.ts:958](../src/lib/valux/actions.ts#L958)). |
| Objeto e ID | Cargo y `payment_intent` de Stripe, que la API traduce a sesión, factura y suscripción ([stripe.ts:134](../src/lib/valux/stripe.ts#L134)). En la devolución manual, el ID de la venta y su `paypal_order_id`. |
| Idempotencia propia | `valux_revoked_orders` con clave por orden y `refunded_at IS NULL` en la actualización; bloqueos de pago y de curso ([fulfill.ts:559](../src/lib/valux/fulfill.ts#L559)). |
| Datos firmados | Firma del webhook; `refunded` (devolución total) se toma del evento. |
| Validación | Solo devolución total; la parcial se ignora ([route.ts:115](../src/app/api/academia/stripe/route.ts#L115)). Un cargo que no corresponde a una venta, intención o membresía registradas se ignora, salvo que su factura sea de una suscripción de la academia ([route.ts:20](../src/app/api/academia/stripe/route.ts#L20)). |
| Cambios locales | Revoca la orden y su `:bump`; marca la venta con `refunded_at` y motivo; borra la matrícula salvo acceso manual u otra compra vigente del curso; cancela al momento la membresía ligada a esa orden y, si el aviso viene de Stripe, también la suscripción allí; deja la donación o la transferencia `reembolsada`; registra `refund_issued`. Una orden revocada no vuelve a entregarse. |
| Reintentos | Los del webhook de Stripe. |
| Compensaciones | Una devolución no se revierte. La manual no mueve dinero en Stripe, PayPal ni el banco. |
| Política de acceso | N04: la devolución total quita el acceso de esa fuente; la parcial no cambia nada. |
| Conciliación | Ninguna: un `charge.refunded` perdido no se detecta. |

### 3.6 Disputa con Stripe

| Campo | Comportamiento vigente |
|---|---|
| Actor | El titular de la tarjeta, mediante su banco; Stripe avisa. |
| Inicio y webhook | `charge.dispute.created` y `charge.dispute.closed` ([route.ts:118](../src/app/api/academia/stripe/route.ts#L118)). |
| Objeto e ID | Disputa sobre un `payment_intent`, traducido como en 3.5. |
| Idempotencia propia | La de 3.5. |
| Datos firmados | Firma del webhook. |
| Validación | Quita el acceso al abrirse la disputa, sin esperar su resultado. Lo devuelve si cierra como `won` o `warning_closed`. |
| Cambios locales | Los de 3.5 con motivo `disputa`; Ventas la muestra como "Disputa". |
| Reintentos | Los del webhook. |
| Compensaciones | Si se gana, `restoreDisputedSales` desbloquea la orden y su `:bump`, la venta vuelve a contar y el curso se abre con su vencimiento original. Un reembolso posterior a la disputa lo impide. La membresía sigue cancelada; el equipo recibe un correo por ella y por una liquidación del vendedor ya cerrada. |
| Política de acceso | N04. |
| Conciliación | Ninguna. |

### 3.7 Liquidación a docentes

| Campo | Comportamiento vigente |
|---|---|
| Actor | Finanzas. |
| Inicio y webhook | `/dashboard/cursos/liquidaciones`: calcular el mes ([actions.ts:682](../src/lib/valux/actions.ts#L682)) y pagar cada fila ([actions.ts:733](../src/lib/valux/actions.ts#L733)). Sin webhook. |
| Objeto e ID | `valux_payouts`, única por vendedor y mes ([0000-linea-base.ts:404](../src/lib/crm/migrations/0000-linea-base.ts#L404)). Con PayPal, un lote de Payouts cuyos `sender_batch_id` y `sender_item_id` son el ID de la liquidación ([paypal.ts:230](../src/lib/valux/paypal.ts#L230)). |
| Idempotencia propia | La fila pasa de `pendiente` a `en revisión` con un token y un bloqueo de 5 minutos, solo si no se inició antes ([actions.ts:750](../src/lib/valux/actions.ts#L750)). Ante un lote duplicado, el código sigue únicamente enlaces de PayPal para encontrar el original ([paypal.ts:255](../src/lib/valux/paypal.ts#L255)). Recalcular solo cambia filas `pendiente` o `sin saldo` ([fulfill.ts:543](../src/lib/valux/fulfill.ts#L543)). |
| Datos firmados | Respuesta de la API; un lote solo se acepta si su `sender_batch_id` y su único `sender_item_id` coinciden con la liquidación ([paypal.ts:273](../src/lib/valux/paypal.ts#L273)). |
| Validación | `transferida` solo cuando PayPal informa `SUCCESS`. Sin PayPal configurado, Finanzas la marca a mano. |
| Cambios locales | Importe en HNL; envío en USD redondeado con la tasa fija de 27; receptor, modo y huella de la cuenta PayPal se guardan para el reintento. |
| Reintentos | `recoverPaypalPayout`, con la misma cuenta y modo, sin bloqueo vigente y con lote conocido o iniciado hace menos de 29 días ([actions.ts:794](../src/lib/valux/actions.ts#L794)). `reconcilePayout`, con el ID del lote que escribe Finanzas ([actions.ts:814](../src/lib/valux/actions.ts#L814)). |
| Compensaciones | Una liquidación pagada no se revierte; las devoluciones posteriores se descuentan del mes en que ocurren si el contrato dice `descontar` (N04) y la venta está en `sale_ids`, las ventas que entraron en el importe. Las liquidaciones anteriores a esa columna descuentan todas las de su mes. |
| Política de acceso | No aplica. |
| Conciliación | Manual, lote por lote. |

```mermaid
stateDiagram-v2
  state "sin saldo" as sin_saldo
  state "en revisión" as en_revision
  [*] --> pendiente: cálculo con saldo
  [*] --> sin_saldo: cálculo sin saldo
  pendiente --> sin_saldo: recálculo
  sin_saldo --> pendiente: recálculo
  pendiente --> transferida: marca manual sin PayPal
  pendiente --> en_revision: envío por PayPal
  en_revision --> transferida: PayPal confirma SUCCESS
```

### 3.8 PayPal anterior de la academia

Retorno `/academia/paypal/retorno` ([route.ts:5](../src/app/academia/paypal/retorno/route.ts#L5)) y webhook `POST /api/academia/paypal` ([route.ts:21](../src/app/api/academia/paypal/route.ts#L21)), con firma verificada por la API de PayPal y `PAYPAL_WEBHOOK_ID` ([paypal.ts:211](../src/lib/valux/paypal.ts#L211)).

- **Orden:** `CHECKOUT.ORDER.APPROVED` o retorno con `token`. Si la orden no tiene venta, se lee, se exige USD y el equivalente exacto del monto en HNL, y se captura; si la captura falla porque ya se hizo, se relee ([paypal.ts:105](../src/lib/valux/paypal.ts#L105), [fulfill.ts:329](../src/lib/valux/fulfill.ts#L329)). La venta lleva el ID de la orden.
- **Suscripción `I-…`:** `BILLING.SUBSCRIPTION.ACTIVATED` o retorno con `subscription_id` dan de alta si PayPal dice `ACTIVE` o `APPROVED` e importan los cobros de 400 días ([fulfill.ts:340](../src/lib/valux/fulfill.ts#L340)). `PAYMENT.SALE.COMPLETED` registra una venta por cobro con el monto del evento convertido a HNL. `CANCELLED` y `SUSPENDED` dejan `no_renueva`; `EXPIRED`, `vencida` ([subscription-sync.ts:64](../src/lib/valux/subscription-sync.ts#L64)).
- No hay registro de eventos: una reentrega depende de la idempotencia de los efectos. No se procesan devoluciones ni disputas de PayPal, y la conciliación no consulta PayPal.

### 3.9 Tienda del CRM

| Campo | Comportamiento vigente |
|---|---|
| Actor | Equipo del panel, para un contacto. |
| Inicio y webhook | `createOrder` con PayPal o Stripe en USD ([actions.ts:929](../src/lib/crm/actions.ts#L929)); retorno `/dashboard/tienda/retorno` ([route.ts:4](../src/app/dashboard/%28panel%29/tienda/retorno/route.ts#L4)). Los webhooks de la academia prueban el pedido si no hay intención ([route.ts:51](../src/app/api/academia/stripe/route.ts#L51), [route.ts:37](../src/app/api/academia/paypal/route.ts#L37)). |
| Objeto e ID | `orders.gateway_id` con la sesión `cs_…` o la orden de PayPal; en Stripe, metadata `order_id`. |
| Idempotencia propia | `orders.gateway_id` no tiene índice único; la confirmación exige un solo pedido con esa referencia y actualiza con el monto esperado ([order-payment.ts:5](../src/lib/crm/order-payment.ts#L5)). |
| Datos firmados | Los de cada webhook; el estado se relee en la API. |
| Validación | Pagado, USD y monto exacto. |
| Cambios locales | `orders.status` pasa a `pagado`. No toca tablas `valux_*`. Sin pasarela o sin correo, el pedido queda `pendiente` sin referencia. |
| Reintentos | Los de cada webhook; Stripe recibe 500 mientras el pedido no exista. |
| Compensaciones | Ninguna: devoluciones y disputas no cambian el pedido. |
| Política de acceso | No aplica. |
| Conciliación | Ninguna: la conciliación nocturna recorre sus sesiones pero no las entrega. |

## 4. Qué guarda `paypal_order_id`

El nombre es histórico: la columna guarda IDs de varios proveedores y tipos, y su unicidad es global entre ellos.

| Columna | Valores según el origen | Restricción |
|---|---|---|
| `valux_intents.paypal_order_id` | Sesión `cs_…`; orden de PayPal o suscripción `I-…` anteriores | `NOT NULL UNIQUE` ([0000-linea-base.ts:429](../src/lib/crm/migrations/0000-linea-base.ts#L429)) |
| `valux_sales.paypal_order_id` | Pago único `cs_…` y `cs_…:bump`; factura `in_…`; orden de PayPal, `<orden>:bump` o venta de suscripción de PayPal; `tr_<referencia>` y `tr_<referencia>:bump`; `NULL` en ventas registradas a mano | `UNIQUE`, admite varios `NULL` ([0000-linea-base.ts:345](../src/lib/crm/migrations/0000-linea-base.ts#L345)) |
| `valux_donations.paypal_order_id` | `cs_…`, orden de PayPal o `tr_<referencia>` | `UNIQUE` ([0000-linea-base.ts:398](../src/lib/crm/migrations/0000-linea-base.ts#L398)) |
| `valux_subscriptions.paypal_order_id` | `sub_…` o `I-…`, igual que `gateway_id`; `tr_<referencia>`; `NULL` si es manual | Sin índice ([0000-linea-base.ts:389](../src/lib/crm/migrations/0000-linea-base.ts#L389)) |
| `valux_subscriptions.gateway_id` | `sub_…` o `I-…`; `NULL` por transferencia o manual | Índice único ([0000-linea-base.ts:498](../src/lib/crm/migrations/0000-linea-base.ts#L498)) |
| `valux_revoked_orders.order_id` | Cualquiera de los anteriores, su variante `:bump` y, en devoluciones manuales, el ID de la venta | Clave primaria ([0000-linea-base.ts:849](../src/lib/crm/migrations/0000-linea-base.ts#L849)) |
| `orders.gateway_id` | Sesión `cs_…` u orden de PayPal de la tienda | Sin índice ([0000-linea-base.ts:462](../src/lib/crm/migrations/0000-linea-base.ts#L462)) |
| `stripe_events.id` | Evento `evt_…` | Clave primaria ([0000-linea-base.ts:786](../src/lib/crm/migrations/0000-linea-base.ts#L786)) |

El código distingue por prefijo en tres sitios: `cs_%` en la conciliación ([reconcile.ts:123](../src/lib/valux/reconcile.ts#L123)), `tr_` en la devolución ([fulfill.ts:602](../src/lib/valux/fulfill.ts#L602)) e `I-`/`sub_` al cancelar ([actions.ts:272](../src/lib/valux/actions.ts#L272)). Las órdenes y ventas de PayPal no tienen prefijo fijo. Antes de sustituir la columna por proveedor y referencia hay que contar los valores por prefijo en cada base (AC-002, AC-301).

## 5. Claves de concurrencia

| Clave | Dónde | Evita |
|---|---|---|
| Bloqueo `academia:pago:<ID>` | Entrega, alta y cobro de membresía, devolución ([fulfill.ts:14](../src/lib/valux/fulfill.ts#L14)) | Cruce de dos entregas, o de entrega y devolución, de la misma orden. |
| Bloqueo `academia:curso:<curso>:<persona>` | Entrega y devolución de cursos | Matrícula y borrado simultáneos de la misma matrícula. |
| Bloqueo `transferencia-banco:<número>` | Aprobación de transferencias | Dos aprobaciones con el mismo número de operación. |
| `stripe_events.processed_at` | Webhook de Stripe | Reaplicar un evento ya terminado. |
| `sync_token` y `sync_locked_until` | Sincronización de membresías | Aplicar lecturas del proveedor en orden inverso. |
| `subscription_sync_pending` con `generation` y `claim_token` | Cambios previos al alta | Perder el aviso más reciente. |
| `fulfillment_attempted_at` con `FOR UPDATE SKIP LOCKED` | Reintentos de intenciones y transferencias | Que dos cron tomen la misma fila. |
| `crm_reconcile_runs` por día, con token y 15 minutos | Conciliación nocturna ([0000-linea-base.ts:682](../src/lib/crm/migrations/0000-linea-base.ts#L682)) | Dos ejecuciones el mismo día; una vencida se retoma. |
| `paypal_lock_token`, `paypal_lock_until` y `sender_batch_id` | Liquidaciones | Dos envíos de la misma liquidación. |
| `academia_events.id` (`payment_succeeded:<ID>` y otros) y `academia_followups.key` (`cobro:<factura>`) | Eventos y avisos | Contar o avisar dos veces el mismo pago. |

## 6. Tareas programadas y conciliación

El cron `/api/cron/crm` corre cada 5 minutos y solo actúa con `CRM_OPERATIONS_ENABLED=true` y `CRON_SECRET` ([route.ts:27](../src/app/api/cron/crm/route.ts#L27), [vercel.json](../vercel.json)). En pagos ejecuta, con fallos aislados por tarea: vencimiento de transferencias, entrega de pagos con tarjeta validados, entrega de transferencias aprobadas, sincronización de membresías pendientes y conciliación nocturna ([route.ts:41](../src/app/api/cron/crm/route.ts#L41)).

La conciliación corre una vez al día desde las 3:00 de Tegucigalpa ([reconcile.ts:54](../src/lib/valux/reconcile.ts#L54)):

1. Entrega las intenciones `cs_` validadas o con venta incompleta, sin límite de antigüedad, y las sesiones pagadas de la ventana de 48 h que fija la primera ejecución del día ([stripe.ts:69](../src/lib/valux/stripe.ts#L69)). Cada ejecución recorre hasta 10 páginas de 100 de cada lista y guarda el avance en `crm_reconcile_runs.progress` ([reconcile.ts:35](../src/lib/valux/reconcile.ts#L35)); la pasada siguiente del cron sigue desde ahí, también tras una interrupción.
2. Una sesión cuya entrega falla se repite en la ejecución siguiente. Un pago con intención que no se puede entregar (sin pagar, otra moneda o importe menor) queda en la lista de revisión del día y no impide cerrarlo.
3. Marca como inactivos a los miembros sin membresía vigente ([reconcile.ts:149](../src/lib/valux/reconcile.ts#L149)).
4. Guarda el resumen en `crm_meta.academia_reconcile`: ventana, si terminó, entregas, fallos, casos en revisión, eventos de Stripe sin procesar de los últimos 2 días y días anteriores sin terminar. Con fallos o eventos sin procesar alerta al equipo. Mientras falten páginas o reintentos, el día queda abierto y se retoma pasados 5 minutos.

No cubre PayPal, el banco, facturas de renovación, devoluciones, disputas ni liquidaciones, y no clasifica las sesiones pagadas sin intención, que pueden ser de la tienda del CRM ([D4 del plan de pagos](PLAN-PAGOS-CONCILIACION.md#d4-conciliación)).

## 7. Recuperación por punto de fallo

Los puntos son los de las [interrupciones del plan de pagos](PLAN-PAGOS-CONCILIACION.md#interrupciones), más dos propios de las membresías.

| Punto de fallo | Qué ocurre hoy | Recuperación |
|---|---|---|
| El proveedor confirma antes de guardar la intención | En la academia no ocurre: se redirige a Stripe después de guardarla. Un evento con metadata de la academia o de la tienda sin intención ni pedido responde 500 ([route.ts:59](../src/app/api/academia/stripe/route.ts#L59)). | Stripe reintenta. Si la intención nunca llega, el evento queda con error y la alerta nocturna lo cuenta durante 2 días; después, revisión manual. |
| Pago validado, antes de registrar la venta | Intención con `payment_validated_at` y sin `fulfilled_at`. | Automática: cron y conciliación nocturna. |
| Venta registrada, antes de conceder acceso | No hay estado intermedio: venta, matrícula, membresía y cupón van en una sentencia. Ventas antiguas sin `entitlement_applied_at` completan su entrega una vez. El *bump* va en otra sentencia. | Automática: la conciliación busca intenciones con venta principal y sin `:bump`, y el reintento de transferencias, *bumps* faltantes. |
| Acceso aplicado, antes de responder el webhook | Stripe no marca `processed_at` y reenvía; PayPal reenvía sin registro. Los efectos son idempotentes. | Automática. |
| Devolución antes que la venta local | Si existe la intención o la membresía es de la academia, la orden queda revocada y la entrega posterior no concede. Si nada la reconoce, se ignora y el evento se da por procesado. | Primer caso automático; el segundo no se detecta. |
| Dos aprobaciones de una transferencia | Bloqueo por número de operación y condición de estado; entrega idempotente por `tr_<referencia>`. Un número repetido se rechaza con `banco-duplicado`. | Automática. |
| PayPal acepta una liquidación y la respuesta se pierde | Queda `en revisión` con una nota y sin lote. | `recoverPaypalPayout` reutiliza el mismo ID, o Finanzas registra el lote con `reconcilePayout`. Pasados 29 días sin lote, revisión manual en PayPal. |
| `invoice.paid` antes del alta | Responde 500. | Automática mientras Stripe reintente. |
| Cambio de suscripción antes del alta | Se encola en `subscription_sync_pending`. | Se aplica al crear la membresía o en el cron. |

## 8. Pruebas que ya ejercitan cada flujo

Todas simulan al proveedor reemplazando `fetch` y corren con `npm run test:lms` ([check-lms-isolated.cjs](../scripts/check-lms-isolated.cjs)). Ninguna se ejecutó para este mapa.

| Flujo | Suites |
|---|---|
| Compra con Stripe | [check-lms-access-delivery.ts](../scripts/check-lms-access-delivery.ts), [check-academia-currency.ts](../scripts/check-academia-currency.ts), [check-payment-recovery.ts](../scripts/check-payment-recovery.ts) |
| Membresía con Stripe | [check-lms-access-delivery.ts](../scripts/check-lms-access-delivery.ts), [check-subscription-sync.ts](../scripts/check-subscription-sync.ts), [check-lms-cierre.ts](../scripts/check-lms-cierre.ts), [check-phase4-regressions.ts](../scripts/check-phase4-regressions.ts), [check-subscription-lifecycle.ts](../scripts/check-subscription-lifecycle.ts) |
| Transferencia | [check-lms-access-delivery.ts](../scripts/check-lms-access-delivery.ts), [check-lms-security.ts](../scripts/check-lms-security.ts), [check-cron-isolation.ts](../scripts/check-cron-isolation.ts) |
| Devolución y disputa | [check-academia.ts](../scripts/check-academia.ts), [check-lms-access-delivery.ts](../scripts/check-lms-access-delivery.ts), [check-lms-cierre.ts](../scripts/check-lms-cierre.ts), [check-payment-recovery.ts](../scripts/check-payment-recovery.ts), [check-independent-rights.ts](../scripts/check-independent-rights.ts) |
| Liquidación | [check-finance-regressions.ts](../scripts/check-finance-regressions.ts), [check-lms-cierre.ts](../scripts/check-lms-cierre.ts), [check-phase4-regressions.ts](../scripts/check-phase4-regressions.ts), [check-payout-calculation.ts](../scripts/check-payout-calculation.ts) |
| PayPal anterior y tienda | [check-finance-regressions.ts](../scripts/check-finance-regressions.ts), [check-subscription-sync.ts](../scripts/check-subscription-sync.ts), [check-subscription-lifecycle.ts](../scripts/check-subscription-lifecycle.ts) |
| Reintentos y conciliación | [check-lms-access-delivery.ts](../scripts/check-lms-access-delivery.ts), [check-lms-cierre.ts](../scripts/check-lms-cierre.ts), [check-delivery-queues.ts](../scripts/check-delivery-queues.ts), [check-cron-isolation.ts](../scripts/check-cron-isolation.ts), [check-payment-recovery.ts](../scripts/check-payment-recovery.ts), [check-reconcile-continuation.ts](../scripts/check-reconcile-continuation.ts) |

Sin prueba: `createOrder` de la tienda. La acción `refundSale` y el alta y los cobros de suscripciones de PayPal (`BILLING.SUBSCRIPTION.ACTIVATED`, `PAYMENT.SALE.COMPLETED`) tienen prueba desde AC-205 y AC-206.

## 9. Observaciones para AC-205 a AC-209 y AC-303

Comportamiento vigente que no se cambia sin decisión:

1. La devolución manual solo actúa en la base. La de una venta principal revoca también su *bump*. La de una venta de membresía con Stripe, PayPal o registrada a mano no cancela la membresía ni el cobro recurrente; solo la de transferencia lo hace, porque venta y membresía comparten `tr_<referencia>` (N04, AC-205, AC-210).
2. Una devolución parcial de Stripe no cambia el acceso ni registra el importe devuelto; la venta sigue contando completa en las liquidaciones (N04, AC-303).
3. Una disputa revoca al abrirse y se restituye si se gana, salvo la membresía, que queda a decisión del equipo (N04).
4. Stripe acepta un pago hasta un centavo menor que la intención o cualquier importe mayor; PayPal y la tienda exigen el importe exacto.
5. Sin sesión no se comprueba si el correo ya tiene el curso, y la sesión de Stripe se crea sin `Idempotency-Key`: dos pagos del mismo curso dejan dos ventas y una matrícula (AC-205).
6. La conciliación solo cubre Stripe. Hasta AC-209 tenía un tope de páginas sin cursor y 100 intenciones por noche sin continuación, y daba el día por terminado igual; ahora sigue por cursor y no lo cierra sin agotar la ventana. Renovaciones, devoluciones, PayPal, banco, liquidaciones y sesiones pagadas sin intención quedan fuera (D4).
7. `invoice.paid` y `PAYMENT.SALE.COMPLETED` toman el importe del evento sin releerlo en el proveedor; el de PayPal se convierte con la tasa fija (N05, AC-301).
8. PayPal anterior no tiene registro de eventos, devoluciones, disputas ni conciliación.
9. `setSubscriptionEnded` no tiene llamadas en `src/`; solo lo usan pruebas ([fulfill.ts:461](../src/lib/valux/fulfill.ts#L461)).
10. `orders.gateway_id` no tiene índice único y la tienda no tiene devoluciones ni conciliación.
11. Una factura de Stripe procesada después de la baja de la suscripción la reactiva hasta el fin del periodo cobrado; si la factura llega antes, la baja la deja vencida. El estado final depende del orden de los avisos (N03, AC-206).
12. Una venta registrada en un mes cuya liquidación ya está `en revisión` o `transferida` no se paga al docente. Pasa, por ejemplo, cuando un pago de fin de mes se entrega con retraso, porque el periodo sale de la fecha del pago (AC-303).
13. Pagar no recalcula. Si una venta se reembolsa en su mismo mes después del cálculo y la liquidación se transfiere sin recalcular, el docente cobra esa venta y no se descuenta después, porque solo se revisan los reembolsos de meses posteriores al de la venta. Calcular el mes otra vez justo antes de pagar lo evita (N04, AC-303).

**Estado:** mapa completo de los flujos vigentes, sin cambios de código ni pruebas ejecutadas. AC-205, AC-206 y AC-209 ya tienen la base que pedían; AC-207 necesita credenciales sandbox.

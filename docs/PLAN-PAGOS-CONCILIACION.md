# Implementación: pagos, accesos y conciliación

Propuesta para ejecutar después de inventariar el entorno; complementa [plan maestro](PLAN-MAESTRO-ACADEMIA.md) y [plan académico](PLAN-APRENDIZAJE-MARKETPLACE.md). No se han cambiado pagos, proveedores ni datos con este documento.

## Puntos de partida del código

- Inicio de compras y suscripciones: [acciones de academia](../src/lib/valux/actions.ts).
- Entrega y liquidaciones: [fulfill.ts](../src/lib/valux/fulfill.ts); transferencias: [transfer-fulfillment.ts](../src/lib/valux/transfer-fulfillment.ts).
- Cliente Stripe: [stripe.ts](../src/lib/valux/stripe.ts); sincronización: [subscription-sync.ts](../src/lib/valux/subscription-sync.ts).
- Pedidos CRM: [order-payment.ts](../src/lib/crm/order-payment.ts). Existen también las entidades de CRM `orders` y `products`; documentar su independencia o vínculos antes de intentar unificarlas.
- El historial de correcciones y límites conocidos está en [plan previo](PLAN-CORRECCIONES-BACKEND.md). Incluye recuperación de respuestas inciertas en PayPal, controles de referencias bancarias y política actual de cupones y suscripciones. Verificar su vigencia en la revisión exacta a desplegar.

## Invariantes del dominio

1. Un proveedor y su identificador estable identifican una sola operación del tipo correspondiente. Los IDs de evento, sesión, factura, cargo y reembolso no son intercambiables.
2. Una confirmación se valida contra estado del proveedor, modo, moneda, importe y objeto local esperado antes de conceder el derecho; cada comprobación debe corresponder al tipo de pago.
3. Una venta y su concesión pueden recuperarse tras una interrupción sin volver a cobrar ni crear efectos duplicados. El sistema debe detectar y mostrar el pago confirmado aún no aplicado.
4. El acceso deriva de derechos independientes. Reembolso o cancelación de uno no debe eliminar otro derecho válido; progreso y evidencias no se borran automáticamente.
5. Los eventos pueden repetirse o llegar fuera de orden; su recepción no equivale necesariamente a la finalización de sus efectos. La sincronización debe basarse en el estado aplicable del proveedor, además del evento.
6. Un importe histórico incluye moneda y precisión. No mezclar importes de distintas monedas ni recalcular retroactivamente con el tipo de cambio actual.
7. Un desembolso con respuesta incierta requiere consulta o un mecanismo idempotente compatible con el proveedor. No reenviar ciegamente.

## Máquina de estados conceptual

Las etiquetas siguientes son un contrato propuesto; no se afirma que las columnas actuales utilicen estos nombres.

| Entidad | Transiciones principales | Condición de seguridad |
|---|---|---|
| Intento | creado → pendiente → confirmado → aplicado; o expirado/fallido | Confirmado solo con evidencia válida; pago tardío de intento expirado necesita resolución explícita. |
| Evento | recibido → procesando → aplicado; o reintentable / revisión | Dedupe por proveedor + ID del evento; no marcar aplicado antes de completar o registrar una recuperación segura. |
| Concesión | pendiente → vigente → vencida/revocada | Conservar fuente, fechas y motivo; evaluar fuentes independientes. |
| Suscripción | pendiente → activa → vencida/cancelada; puede presentar cobro fallido | Priorizar periodo efectivamente pagado y estado confirmado; no ampliar con aviso de fallo. |
| Reembolso/disputa | iniciado → confirmado/rechazado; disputa abierta → resultado | Guardar identificación y monto acumulado; permitir múltiples reembolsos parciales sin superar el importe conciliado. |
| Liquidación | calculada → reservada → enviada/confirmada; incierta → revisión | Preservar solicitud y referencia; no mutar pagos cerrados sin movimiento de ajuste. |

### Interrupciones

| Punto de fallo | Resultado esperado |
|---|---|
| Proveedor confirma antes de persistir intento | Retener/reintentar el evento identificable; no perder ni procesar como compra ajena. |
| Pago validado, antes de registrar venta | Queda pendiente rastreable; reintento genera una venta. |
| Venta registrada, antes de conceder acceso | Recuperación aplica acceso una vez; se detecta la diferencia mientras tanto. |
| Acceso aplicado, antes de responder webhook | Reentrega reconoce el efecto y responde sin repetirlo. |
| Reembolso llega antes que venta local | Queda pendiente o se consulta estado canónico; no concede acceso incorrectamente. |
| Dos procesos aprueban transferencia | Solo una aplicación económica y una concesión; referencia repetida queda rechazada o en revisión según la política. |
| Proveedor acepta liquidación pero la respuesta se pierde | Consultar referencia o recuperar usando solicitud y clave compatibles; si no hay certeza, revisión manual. |

## D1. Mapa por proveedor

Para cada flujo documentar: actor; URL/ruta de inicio y webhook; objeto e ID creados; clave de idempotencia propia; datos firmados; momento de validación; cambios locales; reintentos; compensaciones; política de acceso; correlación con conciliación. Cubrir compra individual, suscripción inicial y recurrente, transferencia, devolución, disputa y liquidación, solo para proveedores ofrecidos.

Confirmar explícitamente el manejo de `paypal_order_id` en rutas de Stripe y PayPal. Si se decide sustituirlo por proveedor + referencia, mantener compatibilidad durante la migración y verificar colisiones en datos históricos. No reinterpretar una columna histórica sin un mapa verificable.

## D2. Idempotencia y concurrencia

1. Inventariar índices únicos actuales y transacciones reales; documentar el límite de atomicidad de cada llamada y operación externa.
2. Crear pruebas con dos solicitudes concurrentes por igual operación y con distintas operaciones para el mismo alumno. Comprobar importes, número de ventas, matrícula y comunicaciones.
3. Inyectar un fallo después de cada efecto persistente; reintentar desde evento y reconciliador. Verificar resultado final, no solo respuesta HTTP.
4. Probar eventos duplicados, inversos, retrasados y no propios; firma inválida, modo equivocado, importes y monedas inesperados.
5. Guardar errores sin datos sensibles, con contador, próxima revisión y correlación suficiente. Los eventos irreconciliables se ponen en revisión.

**Criterio:** para cada caso hay una sola consecuencia financiera válida, acceso acorde a la política y recuperación explícita de fallos.

## D3. Cupones y reservas

La política histórica declara que el límite de usos es orientativo durante pagos concurrentes. Si negocio necesita un límite estricto, implementar y probar un ciclo de reserva por intento:

1. Reservar atómicamente capacidad disponible al iniciar checkout; asociar vencimiento e identificador del intento. Repetir la solicitud no crea una segunda reserva.
2. Confirmar una sola vez cuando se confirma el pago. Expirar o liberar cuando el pago falla o vence; dejar trazabilidad.
3. Resolver confirmación posterior al vencimiento consultando estado del pago y política elegida: respetar pago, compensar o revisión. Nunca rechazar silenciosamente una transacción cobrada.
4. Probar dos compradores por el último cupo, abandono, expiración simultánea, webhook tardío, reintentos y uso de un mismo cupón en varios proveedores.

El plazo de reserva, los posibles rechazos y la compensación son decisiones de producto y dependen de los tiempos reales de los métodos de pago.

## D4. Conciliación

Diseñar una ejecución identificable con ventana temporal, cursor persistido, proveedor, estado y conteos. Consultar páginas hasta agotarlas o guardar cursor para continuación; no confundir un límite técnico con haber revisado el universo completo. Las comparaciones se hacen por ID externo y tipo, no solo por correo o importe.

Clasificar: pago confirmado sin intención, intención sin confirmación, pago sin venta, venta sin acceso, acceso sin fuente válida, devolución no reflejada, suscripción desincronizada y liquidación incierta. Separar hallazgos auto-reparables de casos con decisión humana. Toda reparación conserva evidencia y debe ser repetible.

**Aceptación:** ejecución interrumpida se reanuda desde cursor; dos ejecuciones simultáneas no aplican efectos dos veces; se informan ventanas no cubiertas, errores, retraso y casos pendientes.

## E. Modelo financiero evolutivo

1. Tomar una fotografía de las condiciones económicas al comprar: moneda, precio, descuento, comisión y vendedor. Mantener datos anteriores intactos.
2. Proponer movimientos vinculados a venta y operación de proveedor: venta, devolución, contracargo, comisión, ajuste y desembolso. Cada entrada registra moneda, unidades menores, referencia, fecha y motivo.
3. Definir cómo se distribuye un reembolso parcial y qué sucede con una comisión o un pago al docente ya efectuado. Resolver saldos negativos y periodos ya cerrados.
4. Ensayar migración con datos sintéticos y muestra autorizada; comparar por proveedor, moneda, periodo y vendedor antes de cualquier corrección real.
5. Emitir estado de cuenta que permita explicar cada importe; restringir modificación y auditar ajustes.

No se propone automatizar recuperación de dinero de docentes ni alterar saldos históricos antes de acordar reglas y conciliar con proveedores.

## Pruebas y evidencia

| Capa | Casos | Evidencia |
|---|---|---|
| Unitarias | conversiones, redondeo, estados y reglas | ejecución con revisión de código exacta |
| BD aislada | unicidad, concurrencia, fallos entre pasos y reintentos | conteos y resultados, sin datos reales |
| Proveedor simulado | fallos de red, respuestas inciertas, orden de eventos | trazas sintéticas y estado final |
| Sandbox | compra, renovación, cancelación, reembolso, webhook y recuperación | IDs de prueba y resultados sin secretos |
| Conciliación | múltiples páginas, interrupción, casos no emparejados | informe con cursor y diferencias |
| Operación | alerta, investigación y resolución de un caso incierto | registro de ejercicio y responsable |

El ejecutor existente [check-lms-isolated.cjs](../scripts/check-lms-isolated.cjs) está diseñado para esquemas desechables y bloquea llamadas directas a algunas pasarelas/correo durante las pruebas; verificar además el aislamiento de la conexión antes de ejecutarlo. Sandbox y producción son validaciones distintas.

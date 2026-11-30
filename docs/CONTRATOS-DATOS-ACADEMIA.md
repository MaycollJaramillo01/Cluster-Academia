# Contratos propuestos de datos y eventos

Diseño conceptual para las tareas del [backlog](BACKLOG-IMPLEMENTACION-ACADEMIA.md). Estos nombres no describen tablas existentes ni instrucciones SQL listas para aplicar. Las entidades se pueden implementar extendiendo las tablas actuales o agregando nuevas, tras inventario y decisiones comerciales.

## Principios comunes

- IDs internos estables y claves externas tipadas por proveedor y tipo de objeto. La misma cadena puede aparecer en dos proveedores; no mezclar IDs de sesión, evento, factura, pago o reembolso.
- Fechas en UTC, dinero entero en la unidad menor aceptada por la moneda, moneda explícita; validar los rangos y reglas de precisión para cada moneda aceptada.
- Estados con transiciones comprobadas, timestamps de creación y actualización, actor cuando corresponda y correlación de operación. No guardar información de tarjetas ni secretos.
- Unicidad en base para las invariantes que deban resistir concurrencia; controles de aplicación por sí solos no evitan carreras.
- Los registros financieros o certificados históricos requieren conservación y reglas de eliminación específicas; no aplicar cascadas generales.

## 1. Persona e identidad

| Entidad conceptual | Campos mínimos propuestos | Invariante |
|---|---|---|
| Persona | `person_id`, estado, fechas | ID inmutable; no inferir identidad por nombre. |
| Identidad autenticada | `identity_id`, `person_id`, proveedor, identificador del proveedor, verificación | Un identificador de proveedor corresponde a una persona activa según política; cambio verificado. |
| Vínculo CRM | contacto, persona, método de verificación, estado, fechas | Vincular solo tras evidencia; múltiples correspondencias dependen de política explícita. |
| Asignación de rol | persona, ámbito, rol, vigencia, actor | El permiso se concede en ámbito y periodo definidos. |

La integración actual conserva `contacts` y `valux_people`; la migración debe preservar ambos hasta resolver casos ambiguos.

## 2. Curso y aprendizaje

| Entidad conceptual | Campos mínimos | Invariante |
|---|---|---|
| Curso | ID, slug, estado, autor o relaciones de autor, fechas | Slug único dentro del ámbito publicado; retiro no borra historia financiera. |
| Versión de curso | ID, curso, número, estado, publicación, origen | Si se implementa, una versión publicada se conserva inmutable; unicidad por curso/número. |
| Sección/lección versionada | ID, versión, identidad estable, orden | Sección y lección comparten curso y versión; orden estable aun con valores repetidos. |
| Matrícula | persona, curso, fecha, estado | Regla de unicidad explícita; no sustituye la fuente del derecho. |
| Derecho de acceso | persona, curso o plan, fuente tipada e ID, inicio, vencimiento, revocación | Dos fuentes independientes coexisten; revocar una no borra otra. La combinación exacta de unicidad depende de si una fuente permite renovaciones. |
| Progreso | persona, identidad de lección o versión, estado, fechas | Idempotencia al completar; vínculo coherente con curso y política de versiones. |
| Intento | evaluación y versión, persona, número, inicio, entrega, resultado | Un intento conserva la definición aplicada y no se recalifica silenciosamente. |
| Respuesta/revisión | intento o entrega, pregunta/revisor, valor, fecha | Permisos estrictos; historial y retención según política académica. |
| Certificado | persona, curso, snapshot, fecha, identificador público opcional, estado | Emisión y verificación con reglas definidas; no exponer datos innecesarios. |

## 3. Pedido y cobro

| Entidad conceptual | Campos mínimos | Invariante |
|---|---|---|
| Pedido | ID, comprador, moneda, total, estado, fecha | Moneda y total quedan congelados al confirmar; descuentos e impuestos explicables. |
| Línea de pedido | pedido, objeto, cantidad, precio, descuento, condición comercial snapshot | Importe íntegro y moneda compatible con pedido; cambios de catálogo no reescriben historia. |
| Operación de proveedor | proveedor, modo, tipo de objeto, ID externo, pedido/intento, estado | Unicidad de `(proveedor, modo, tipo, id_externo)` según alcance real del proveedor. |
| Evento recibido | proveedor, modo, ID evento, tipo, fecha de recepción y estado | Duplicados no crean efectos; autenticación del webhook y modo comprobados. |
| Intento de procesamiento | evento, número, estado, inicio, fin, error seguro | Preservar fallos y distinción entre pendiente y efecto aplicado. |
| Reembolso/disputa | proveedor, ID externo, pago, importe, moneda, estado, motivo | Múltiples reembolsos admitidos si producto lo permite; suma conciliable con el pago y eventos. |
| Suscripción | proveedor, ID externo, persona, plan, estado, periodo pagado | Actualización basada en datos confirmados y eventos desordenados; una cancelación no borra historia. |

La transacción local debe coordinar cambios internos que puedan ser atómicos. Una API externa no forma parte de la transacción de PostgreSQL: ante respuesta incierta se consulta al proveedor o se usa idempotencia compatible antes de repetir.

## 4. Movimiento y liquidación

| Entidad conceptual | Campos mínimos | Invariante |
|---|---|---|
| Movimiento | ID, tipo, origen, fecha efectiva, moneda, importe, actor/motivo cuando aplique | No reescribir operaciones ya conciliadas; correcciones enlazadas. |
| Liquidación | beneficiario, periodo, moneda, estado, importe calculado, cierre | Evitar doble liquidación del mismo movimiento; periodos cerrados se ajustan con trazabilidad. |
| Línea de liquidación | liquidación, movimiento, importe asignado | Suma explicable; una regla explícita si se permite reparto parcial. |
| Transferencia al docente | liquidación, proveedor, ID de solicitud/lote, destinatario snapshot, estado | Reintentos seguros; respuestas inciertas no producen un segundo envío ciego. |

Estas entidades son un registro operativo propuesto. Diseñar contabilidad de partida doble, impuestos o cumplimiento requiere reglas y revisión especializada; no se garantiza con una tabla de movimientos por sí sola.

## 5. Cola y envío

| Campo conceptual | Requisito |
|---|---|
| Identificador de trabajo y tipo | Correlación estable con operación de origen. |
| Clave idempotente | Única para efecto deseado y destino, respetando reinicios legítimos. |
| Estado | Pendiente, reservado, completo, reintentable o revisión, según el flujo. |
| Bloqueo | Propietario y expiración; recuperar trabajo abandonado sin asumir que proveedor no recibió el envío. |
| Reintentos | Contador, próximo intento, límite y causa segura. |
| Resultado externo | Identificador y confirmación si existe; distinguir aceptación, entrega y error. |

Para correos y otros canales, una caída después de enviar puede dejar resultado ambiguo. Si el proveedor no ofrece consulta o idempotencia útil, el sistema conserva revisión manual en lugar de prometer exactamente una entrega.

## 6. Índices y restricciones candidatas

Estas son hipótesis a validar con cardinalidad, datos y planes de consulta:

- Claves únicas por referencia externa y tipo, matrícula por persona/curso, progreso por persona/lección y eventos por proveedor/ID.
- Índices parciales para pendientes y trabajos vencidos; ordenar por próximo intento y clave estable.
- Índices por curso y orden de contenido, por alumno y fecha de progreso y por vendedor/periodo/moneda para conciliación.
- Restricciones de rangos monetarios, fechas válidas y estados permitidos; no imponer importes no negativos a movimientos de ajuste si el diseño usa signos.
- Referencias compuestas para pertenencia de sección y lección al mismo curso/versión, con soporte de índices únicos requeridos por PostgreSQL.

Antes de crear cada índice: medir uso, duplicados, volumen, bloqueos y costo de escritura; escoger construcción y recuperación compatibles con el ejecutor de migraciones. Antes de validar una FK: corregir huérfanos y acordar política de baja.

## 7. Contrato de eventos de dominio

Un evento interno propuesto incluye ID, tipo y versión de esquema, objeto y versión, instante, correlación y datos mínimos necesarios. El consumidor registra ID y resultado para procesar repeticiones sin duplicar efectos. Si el productor registra el cambio y una salida para despacho en la misma transacción, debe existir además un proceso para publicar y recuperar esa salida; un registro aislado no garantiza entrega al proveedor.

Eventos útiles según implementación: pago confirmado, derecho concedido o revocado, suscripción actualizada, evaluación entregada, certificado emitido y liquidación confirmada. Evitar publicar información sensible o asumir orden global entre proveedores. Versionar cambios incompatibles.

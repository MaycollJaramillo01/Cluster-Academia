# Registro de decisiones y pruebas de Cluster Academia

Complemento del [plan maestro](PLAN-MAESTRO-ACADEMIA.md). Estado inicial: **propuesto**, sin decisiones adicionales asumidas ni pruebas nuevas ejecutadas al crear este archivo. El 2 de diciembre de 2026, Dirección de producto cerró N01–N15 en la versión 1.0. Esa política todavía no está implementada ni probada.

## 1. Decisiones que determinan la implementación

| ID | Decisión | Opciones o preguntas | Efecto técnico |
|---|---|---|---|
| N01 | Modelo de venta | ¿Compra individual, suscripción o ambos? | Fuentes de acceso independientes y conciliación. |
| N02 | Duración de compra | ¿Acceso indefinido, por plazo o mientras el curso exista? | Vigencia de concesiones y tratamiento de retiro de curso. |
| N03 | Fallo y cancelación | ¿Hasta cuándo se mantiene acceso? ¿Hay gracia? | Periodos de suscripción y notificaciones. Política actual Stripe `past_due`: hasta fin del periodo pagado. |
| N04 | Devolución y disputa | ¿Total o parcial? ¿Qué sucede con acceso, comisión y pago ya liquidado? | Estados financieros, ajustes y derechos independientes. |
| N05 | Países y moneda | ¿Dónde se vende y en qué moneda se liquida? | Proveedores, redondeo, impuestos, reportes y conservación de datos. |
| N06 | Cupón limitado | ¿Tope orientativo actual o estricto? | Reserva concurrente, vencimiento y manejo de pagos tardíos. |
| N07 | Instructores | ¿Un autor o varios? ¿Cuánto recibe cada uno y cuándo? | Roles por curso, distribución y snapshot de condiciones. |
| N08 | Cambios del curso | ¿Las actualizaciones afectan alumnos existentes? ¿Cómo cambia el progreso? | Versiones de contenido y reglas de finalización. |
| N09 | Evaluación | ¿Intentos ilimitados? ¿Nota mínima? ¿Se conserva cada respuesta? | Tablas de intentos y política de retención. |
| N10 | Constancia | ¿Qué la habilita? ¿Puede revocarse o reemitirse? | Evidencia de versión, estado y verificación. |
| N11 | Identidad | ¿Cómo se vincula una persona académica a un contacto CRM? | Identificador canónico, migración y revisión de conflictos. |
| N12 | Aislamiento | ¿Habrá empresas con datos y administradores completamente separados? | Modelo multiempresa, permisos y migración; distinguirlo de atribución de origen. |
| N13 | Servicio | ¿Qué soporte, moderación y apelación se ofrece? | Flujos de casos, permisos, auditoría y tiempos de atención. |
| N14 | Operación | ¿Quién responde a incidentes y cuáles son los objetivos de recuperación? | Alertas, guardias, respaldos y procedimientos. |
| N15 | Accesibilidad e idiomas | ¿Qué idiomas, subtítulos y estándares se prometen? | Medios, traducciones, controles y pruebas. |

No son preguntas que deban bloquear toda la ejecución: inventario, pruebas de integridad, reproducción de fallos y diseño compatible pueden avanzar en paralelo. Registrar decisión, responsable, fecha, justificación y versión en el registro siguiente.

| ID | Decisión adoptada | Responsable | Fecha | Enlace/evidencia |
|---|---|---|---|---|
| N01 | Modelo mixto: cursos y talleres sueltos, membresías por niveles, programas de certificación, productos digitales y donaciones. Un curso puede venderse solo, entrar en niveles elegidos o ambas cosas. Las fuentes de acceso siguen siendo independientes, incluidas las concesiones manuales. | Dirección de producto | 2 de diciembre de 2026 | v1.0. Sin pruebas de software nuevas. |
| N02 | La compra individual da acceso 12 meses desde la compra. El progreso y el historial se conservan al vencer. | Dirección de producto | 2 de diciembre de 2026 | v1.0. La migración de compras previas sin vencimiento no está aprobada. |
| N03 | La cancelación voluntaria mantiene el acceso hasta el fin del periodo pagado. | Dirección de producto | 2 de diciembre de 2026 | v1.0. La gracia de tres días es una propuesta, no una confirmación. |
| N04 | Devolución total: se retira el derecho asociado. Parcial: se conserva. Disputa: se suspende ese derecho y se restituye si procede. Los derechos independientes se conservan. No se revocan constancias por una devolución; aplica N10. | Dirección de producto | 2 de diciembre de 2026 | v1.0. La ventana, las excepciones y las condiciones legales no están definidas. |
| N05 | Lanzamiento en Honduras, precios en HNL, con arquitectura lista para USD y otras monedas. No se alteran ventas ni suscripciones históricas. Se elimina la dependencia del tipo fijo 27. | Dirección de producto | 2 de diciembre de 2026 | v1.0. Impuestos, liquidación bancaria y moneda de pago a docentes quedan por validar. |
| N06 | Límite estricto de usos del cupón. El cupo se reserva al iniciar el pago, se confirma al cobrar y se libera si expira o se cancela. El alcance sigue siendo solo cursos. | Dirección de producto | 2 de diciembre de 2026 | v1.0. Faltan la duración de la reserva y el pago tardío sin cupo. |
| N07 | Varios instructores por curso. Comisión general del 30 %, configurable incluso a 0 %; honorario fijo, porcentaje o ambos; reparto configurable. Liquidación mensual hasta el día 10 del mes siguiente. Las membresías no se reparten solas. | Dirección de producto | 2 de diciembre de 2026 | v1.0. Faltan la base de la comisión y quién paga. |
| N08 | Las actualizaciones son gratuitas mientras el acceso esté vigente. El progreso completado se conserva; las lecciones nuevas quedan pendientes. Un cambio significativo pide aprobación administrativa. Las constancias ya emitidas siguen válidas. No se exige una versión fija por alumno. | Dirección de producto | 2 de diciembre de 2026 | v1.0. Falta definir qué es un cambio significativo y cómo se retira una lección. |
| N09 | Nota mínima del 80 % por defecto, configurable por curso. Intentos ilimitados por defecto, con posibilidad de limitar. Cuestionarios automáticos, tareas con revisión manual, historial de intentos y cursos sin evaluación obligatoria. | Dirección de producto | 2 de diciembre de 2026 | v1.0. Faltan la retención de respuestas y quién puede ver el historial. |
| N10 | Constancias de finalización y certificados especializados son cosas distintas. Se emiten al cumplir requisitos, con QR e identificador público, PDF y opción de LinkedIn. Se pueden reemitir por corrección y revocar por fraude, con motivo. Siguen válidas aunque venza el acceso. La certificación puede ir incluida o con pago aparte. | Dirección de producto | 2 de diciembre de 2026 | v1.0. Falta qué datos se publican y si un enlace reemplazado se conserva. |
| N11 | Una persona, un identificador. El correo es la búsqueda principal y el teléfono, la secundaria. Cambiar datos exige verificación previa. Los duplicados ambiguos van a revisión; no se fusionan solos. | Dirección de producto | 2 de diciembre de 2026 | v1.0. Antes de migrar hay que comprobar si `lms_contact_identity_v1` corrió en producción. |
| N12 | Una organización, Cluster Aprende, preparada para una expansión futura. No se construye un SaaS multiempresa ahora. | Dirección de producto | 2 de diciembre de 2026 | v1.0. El diseño multiempresa queda fuera de alcance. |
| N13 | Agente de IA continuo, escalamiento humano, WhatsApp, correo y plataforma. El historial vive en el CRM. Una persona responde en un máximo de 24 horas hábiles. Hay moderación, apelaciones y avisos de estado. El compromiso es de respuesta, no de resolución. | Dirección de producto | 2 de diciembre de 2026 | v1.0. Faltan el horario hábil, las categorías y los responsables. |
| N14 | Monitoreo continuo, alertas críticas inmediatas, respaldo diario y recuperación a un punto anterior cuando se pueda. Objetivos: RTO de 4 horas y RPO de 15 minutos. No se reenvían solos los resultados inciertos. | Dirección de producto | 2 de diciembre de 2026 | v1.0. RTO y RPO no están verificados. Las opciones de cola no están confirmadas. |
| N15 | Lanzamiento en español, con arquitectura lista para otros idiomas. Subtítulos editables, transcripciones, móvil, redes lentas y avance hacia WCAG 2.2 AA. Otros idiomas no retrasan el lanzamiento. | Dirección de producto | 2 de diciembre de 2026 | v1.0. Faltan las fases y el mínimo de accesibilidad antes de publicar. |

Los criterios marcados abajo como propuesta o pendiente no son una aprobación más. No se cambian derechos históricos hasta que exista una política de migración aprobada.

| ID | Sigue sin aprobar |
|---|---|
| N02 | Cómo migrar las compras que hoy no vencen. Propuesta, no confirmada: ocultar del catálogo un curso retirado sin cortar el acceso ya pagado, salvo causa justificada. |
| N03 | Gracia de tres días y recordatorios por correo y WhatsApp o SMS. Se dio por aceptada al seguir la conversación; hace falta confirmarla. También la cadencia, el consentimiento y el canal alternativo. |
| N04 | Ventana de devolución, excepciones y condiciones legales o comerciales. Propuesta: aprobación administrativa con motivo y evidencia, para cobros duplicados, acceso no entregado o errores verificables. |
| N05 | Capacidades reales de Stripe, liquidación bancaria, impuestos y comisiones. Propuesta: liquidar a docentes en HNL o USD según el contrato. |
| N06 | Cuánto dura la reserva del cupo y qué pasa con un pago tardío cuando el cupo ya no existe. |
| N07 | Base de la comisión (impuestos, descuentos y costos), reparto de acuerdos especiales y responsable de los pagos. |
| N08 | Reglas para retirar lecciones y qué cuenta como cambio significativo. |
| N09 | Cuánto se guardan las respuestas y quién puede ver el historial. |
| N10 | Si una constancia reemplazada conserva el enlace anterior y qué datos muestra la verificación pública. |
| N11 | Comprobar en producción si corrió `lms_contact_identity_v1` antes de migrar. |
| N13 | Horario hábil, responsables, categorías y plazo de resolución. |
| N14 | Confirmar las colas: correo, opción C (espera creciente y tope); CRM y postulaciones, opción B (rechazo confirmado a fallido, incierto a revisión). También límites de reintento, responsables, guardias, costo y viabilidad del RTO y el RPO. |
| N15 | Fases y criterio mínimo de accesibilidad antes de publicar. |

### Comportamiento vigente en el código (AC-005)

Lectura de la revisión `3c8d7ab` del 30 de noviembre de 2026. Describe lo que hace el código hoy. La política aprobada es la tabla de arriba (v1.0, 2 de diciembre de 2026) y todavía no está implementada. Que una ruta aplique estas reglas no prueba que todas lo hagan; eso corresponde a AC-201.

| ID | Comportamiento vigente | Evidencia | Avanza sin la decisión |
|---|---|---|---|
| N01 | Coexisten compra de curso, compra de producto, membresía por niveles (Esencial 1, Pro 2, Premium 3) y donación. Se cobra con tarjeta (Stripe) o transferencia, con oferta adicional (*bump*) y posterior (*upsell*); PayPal ya no se ofrece, pero se procesan sus órdenes y suscripciones anteriores. Un curso entra en las membresías de nivel igual o mayor a su `plan_level`; con nivel 0 no entra en ninguna. | [fulfill.ts:12](../src/lib/valux/fulfill.ts#L12), [ui.tsx:116](../src/components/academia/ui.tsx#L116), [0000-linea-base.ts:574](../src/lib/crm/migrations/0000-linea-base.ts#L574), [data.ts:542](../src/lib/valux/data.ts#L542) | AC-201, AC-204 y AC-205 con las cuatro fuentes. |
| N02 | La compra no vence: la matrícula no tiene fecha de fin. Para leer se exige persona activa, acceso no pausado y curso publicado; al despublicar un curso sus páginas responden 404 también para quien lo compró. `canReadCourse` admite un curso gratuito sin comprobar la persona, salvo pausa. | [data.ts:541](../src/lib/valux/data.ts#L541), [data.ts:410](../src/lib/valux/data.ts#L410), [lección](../src/app/academia/%5Bslug%5D/%5Blesson%5D/page.tsx#L149) | Matriz de rutas de AC-201 con este comportamiento. |
| N03 | Estados locales `activa`, `no_renueva`, `vencida` y `cancelada`. Dan acceso `activa` y `no_renueva` hasta `current_period_end`, sin gracia posterior. En Stripe, `past_due`, `unpaid`, `incomplete` o `paused` no cambian el estado local ni el periodo, y `invoice.payment_failed` solo envía un aviso. En PayPal, `SUSPENDED` y `CANCELLED` pasan a `no_renueva`; `EXPIRED`, a `vencida`. | [data.ts:529](../src/lib/valux/data.ts#L529), [subscription-sync.ts:56](../src/lib/valux/subscription-sync.ts#L56), [webhook Stripe:79](../src/app/api/academia/stripe/route.ts#L79) | AC-206 sobre estas transiciones. |
| N04 | Un reembolso total o una disputa marcan la venta con `refunded_at`, borran la matrícula salvo acceso manual u otra compra vigente del curso, cancelan al momento la membresía ligada y bloquean la orden para entregas futuras. Un reembolso parcial de Stripe no cambia el acceso. Al docente se le descuenta un reembolso sobre una venta incluida en una liquidación ya transferida si su contrato dice `descontar`, que es el valor por defecto; el saldo negativo pasa al mes siguiente. Las constancias emitidas no se revocan. | [fulfill.ts:557](../src/lib/valux/fulfill.ts#L557), [webhook Stripe:114](../src/app/api/academia/stripe/route.ts#L114), [fulfill.ts:506](../src/lib/valux/fulfill.ts#L506) | AC-205 y AC-210 con estas reglas; AC-303 la necesita. |
| N05 | Moneda única HNL con tipo fijo en código de 27 HNL por USD. Stripe cobra en HNL y valida la moneda; PayPal cobra el equivalente en USD y la venta se guarda en HNL. Las liquidaciones se pagan por PayPal en USD. Los periodos usan la hora de Tegucigalpa. La conversión USD→HNL es una migración única de producción que guarda copia en `crm_meta` y se niega a correr si ya hay operaciones. | [money.ts:1](../src/lib/valux/money.ts#L1), [fulfill.ts:291](../src/lib/valux/fulfill.ts#L291), [fulfill.ts:333](../src/lib/valux/fulfill.ts#L333), [0001-moneda-hnl.ts:8](../src/lib/crm/migrations/0001-moneda-hnl.ts#L8) | AC-301 (inventario por moneda). |
| N06 | Tope orientativo: se valida al iniciar el pago y se cuenta al entregar. Dos compras simultáneas pueden superarlo y un pago confirmado no se rechaza. Los cupones solo aplican a cursos. | [coupons.ts:46](../src/lib/valux/coupons.ts#L46), [coupons.ts:62](../src/lib/valux/coupons.ts#L62), [fulfill.ts:186](../src/lib/valux/fulfill.ts#L186) | Todo salvo AC-208, que solo procede con tope estricto. |
| N07 | Un docente por curso (`teacher_id`), que es el vendedor. Contratos: `general` (comisión global, 30 % por defecto), `porcentaje` propio u `honorario` fijo mensual, en el que la academia retiene la venta. Las membresías no reparten ingresos a docentes. La liquidación es mensual, vence el día 10 del mes siguiente a las 23:59 de Honduras, y una liquidación transferida no se recalcula. | [0000-linea-base.ts:440](../src/lib/crm/migrations/0000-linea-base.ts#L440), [fulfill.ts:477](../src/lib/valux/fulfill.ts#L477), [fulfill.ts:429](../src/lib/valux/fulfill.ts#L429), [money.ts:37](../src/lib/valux/money.ts#L37) | AC-304 con el modelo actual de un autor. |
| N08 | Un curso publicado se cambia mediante un borrador revisado que, al publicarse, se aplica al mismo curso para todos. Conserva los ID de las lecciones y con ellos el progreso; puede borrar secciones y recursos, pero no lecciones existentes. No hay versión fija por alumno: una lección completada sigue completada aunque cambie su contenido o actividad. Dos revisiones en conflicto se detectan con `authoring_version`. | [course-revisions.ts:46](../src/lib/crm/course-revisions.ts#L46), [course-revisions.ts:53](../src/lib/crm/course-revisions.ts#L53), [actions.ts:851](../src/lib/valux/actions.ts#L851) | AC-402 sobre este comportamiento. |
| N09 | Cuestionario y lista de pasos se corrigen en el servidor y aprueban solo con todo correcto, con intentos ilimitados. Se guarda el XP de la aprobación y un evento con aciertos y total, no las respuestas. La tarea escrita tiene una fila por alumno y lección: el reenvío tras pedir cambios sobrescribe la respuesta e incrementa `attempt`. | [mission.ts:72](../src/lib/valux/mission.ts#L72), [actions.ts:878](../src/lib/valux/actions.ts#L878), [assignment-actions.ts:34](../src/lib/valux/assignment-actions.ts#L34) | Nada de AC-404 sin la decisión. |
| N10 | Se emite una vez por alumno y curso si la persona está activa, el curso está publicado y accesible, el nombre es válido y todas las lecciones están completadas con su actividad aprobada. Guarda copia del título, el nombre y el número de lecciones, y se verifica con `share_code`. No hay revocación ni reemisión. | [certificates.ts:47](../src/lib/valux/certificates.ts#L47), [0000-linea-base.ts:742](../src/lib/crm/migrations/0000-linea-base.ts#L742) | Pruebas de emisión simultánea de AC-405. |
| N11 | `contacts` (CRM) y `valux_people` (Academia) son tablas distintas. Cada compra localiza o crea a la persona por correo normalizado. La migración de producción `lms_contact_identity_v1` vincula matrículas y avance de contactos con personas por correo y los marca como acceso manual; no se ha comprobado si llegó a ejecutarse en la base real. | [fulfill.ts:44](../src/lib/valux/fulfill.ts#L44), [0002-matriculas-crm.ts:28](../src/lib/crm/migrations/0002-matriculas-crm.ts#L28), [db.ts:58](../src/lib/crm/db.ts#L58) | Conteos por identidad de AC-003; AC-106 la necesita. |
| N12 | Una sola organización: no hay columnas de empresa. Leads y eventos externos se distinguen por sitio de origen, con un token por hostname en `CRM_INGEST_KEYS`. | [ingest:16](../src/app/api/crm/ingest/route.ts#L16), [0000-linea-base.ts:763](../src/lib/crm/migrations/0000-linea-base.ts#L763) | Todo el plan, que supone una organización. |
| N13 | Existen moderación de comunidad, reseñas `pendiente`/`publicada`/`oculta`, preguntas por lección respondidas por el equipo y solicitudes de pausa o reanudación con motivo y revisión. No hay casos de soporte ni apelaciones. | [0000-linea-base.ts:176](../src/lib/crm/migrations/0000-linea-base.ts#L176), [0000-linea-base.ts:715](../src/lib/crm/migrations/0000-linea-base.ts#L715), [0000-linea-base.ts:281](../src/lib/crm/migrations/0000-linea-base.ts#L281) | Nada de AC-409 sin la decisión. |
| N14 | Cron cada cinco minutos, inactivo salvo con `CRM_OPERATIONS_ENABLED=true`, con fallos aislados por tarea. `alertTeam` envía un correo a `ALERT_EMAIL`, o al del sitio, como máximo una vez por hora y tema. No hay guardia, objetivos de recuperación ni responsable definidos. | [vercel.json](../vercel.json), [cron:28](../src/app/api/cron/crm/route.ts#L28), [alerts.ts:10](../src/lib/valux/alerts.ts#L10) | AC-305 (inventario de ejecutores). |
| N15 | La Academia está solo en español, con formato es-HN; los mensajes en español e inglés solo se usan en Postulaciones. El código no gestiona subtítulos de video ni declara un estándar de accesibilidad. | [money.ts:13](../src/lib/valux/money.ts#L13), [messages](../messages), [video.ts](../src/lib/valux/video.ts) | Nada de AC-406 sin la decisión. |

### Efecto de cada respuesta en el backlog

Revisión del 1 de diciembre de 2026 sobre `a24b731`, anterior a la respuesta de producto. Compara aprobar el código de entonces con adoptar otra regla. La regla ya elegida está en la tabla de decisiones y en el apartado siguiente.

| ID | Si se aprueba lo vigente | Si se adopta otra regla |
|---|---|---|
| N01 | AC-202 unifica la lectura sin cambiar accesos y AC-210 prueba las fuentes actuales. | Vender solo cursos sueltos o solo membresías obliga a decidir qué pasa con los accesos ya concedidos por la fuente que se retire. |
| N02 | La matrícula sigue sin fin y despublicar sigue cortando la lectura; las pruebas de AC-202 lo fijan. | Un plazo exige vigencia en cada concesión y migrar las existentes; mantener el acceso tras despublicar cambia el 404 actual. |
| N03 | Acceso hasta `current_period_end` sin gracia, como ya prueba AC-206. | Una gracia o un corte en `past_due` exigen estados locales y avisos nuevos. |
| N04 | El reembolso total y la disputa retiran el acceso salvo otra fuente; el parcial no lo cambia. AC-210 y AC-303 parten de ahí. | Dar efecto al reembolso parcial o cambiar el trato de comisión y pagos liquidados amplía AC-303. |
| N05 | AC-301 inventaría importes con moneda única HNL y tipo fijo. | Otra moneda o un tipo variable afectan proveedores, redondeo, reportes y la migración de importes. |
| N06 | AC-208 deja de hacer falta. | Un tope estricto requiere AC-208: reservas, vencimiento y pago tardío. |
| N07 | AC-408 deja de hacer falta; AC-303 y AC-304 parten de los contratos actuales. | La coautoría requiere AC-408: roles, reparto e historia. |
| N08 | AC-401 documenta la matriz actual y AC-403 deja de hacer falta. | Una versión fija por alumno requiere AC-403. |
| N09 | AC-404 se limita a documentar las reglas actuales. | Límite de intentos, nota mínima o guardar respuestas requieren diseñar intentos y retención en AC-404. |
| N10 | AC-405 prueba la emisión única actual. | Revocar o reemitir requiere estados y verificación nuevos en AC-405. |
| N11 | Se mantiene la búsqueda por correo normalizado, pero AC-106 sigue sin fusionar por correo de forma automática: la cola de ambigüedades hace falta igual. | Otro identificador canónico se diseña y migra en AC-106. |
| N12 | El plan no cambia. | Separar empresas exige columnas de empresa, permisos y migración en todo el esquema. |
| N13 | AC-409 se limita a documentar la moderación existente. | Casos de soporte o apelaciones requieren flujo, permisos e historial en AC-409. |
| N14 | AC-307 usa el aviso por correo actual, sin guardia ni objetivos de recuperación. | Responsable, guardia u objetivos de recuperación fijan umbrales y procedimientos en AC-307 y AC-308. |
| N15 | AC-406 se limita a inventario, ciclo de vida y pruebas por proveedor, sin subtítulos. | Subtítulos, otros idiomas o un estándar de accesibilidad amplían AC-406. |

### Consecuencia de la v1.0 para el backlog

Registrada el 7 de diciembre de 2026 sobre `2c52da4`. No implementa nada ni ejecuta pruebas. Separa lo que ya se puede estimar de lo que sigue cerrado.

| ID | Ya se puede estimar | Sigue cerrado |
|---|---|---|
| N01 | Fuentes independientes, catálogo, niveles y elegibilidad. Stripe y transferencia se conservan; PayPal solo para operaciones anteriores. AC-202 y AC-210 parten de esta regla. | Nada de esta decisión. |
| N02 | Vigencia de 12 meses por concesión, en todas las rutas, sin borrar progreso ni historial. | Migrar compras que hoy no vencen. No se tocan derechos históricos hasta esa política. |
| N03 | Cancelación voluntaria hasta el fin del periodo pagado. Estados de cancelación, mora, gracia y vencimiento, sin reactivar por un evento viejo. | Confirmar la gracia de tres días, la cadencia y el canal de los avisos. |
| N04 | Devolución total, parcial y disputa sobre el derecho asociado; ajuste proporcional de comisión; no revocar constancias. | Ventana, excepciones y condiciones legales. |
| N05 | Precios por mercado, importe y moneda originales, y dejar el tipo fijo 27. | Validar Stripe, banco, impuestos y la moneda de liquidación docente. |
| N06 | AC-208: reserva atómica, confirmación al pagar y liberación al expirar o cancelar. Solo cursos. | Duración de la reserva y pago tardío sin cupo. |
| N07 | AC-408: varios instructores, reparto guardado al vender y panel docente. El cierre de las 23:59 de Honduras sigue como referencia. | Base de la comisión y responsable de los pagos. |
| N08 | Actualización gratuita, progreso conservado y lecciones nuevas pendientes. AC-403 no hace falta: no hay versión fija por alumno. | Qué es un cambio significativo y cómo se retira una lección. |
| N09 | AC-404: umbral del 80 %, intentos, historial y cursos sin evaluación, calculados en el servidor. | Retención de respuestas y permisos del historial. |
| N10 | Emisión automática, QR, PDF, LinkedIn, reemisión y revocación con motivo. La validez no depende del acceso. | Datos públicos y enlace de una constancia reemplazada. |
| N11 | AC-106: identificador canónico, correo y teléfono, y cola de duplicados ambiguos. | Comprobar `lms_contact_identity_v1` en producción antes de migrar. |
| N12 | Seguir con una organización y permisos actuales. No hay trabajo de multiempresa. | El diseño multiempresa, que queda fuera. |
| N13 | AC-409: casos, moderación, apelaciones y respuesta humana en 24 horas hábiles. | Horario hábil, categorías y responsables. |
| N14 | Monitoreo, alertas críticas, respaldo diario y no reenviar resultados inciertos. El respaldo diario no alcanza un RPO de 15 minutos. | Confirmar las opciones de cola, los reintentos, la guardia y si el RTO y el RPO son viables. |
| N15 | AC-406 en español, con textos separables, móvil y avance hacia WCAG 2.2 AA. | Fases y mínimo de accesibilidad antes de publicar. Otros idiomas no bloquean el lanzamiento. |

## 2. Catálogo de pruebas por riesgo

| ID | Escenario | Resultado esperado | Prioridad |
|---|---|---|---|
| T01 | Instalación desde cero y actualización de base antigua | Estructura equivalente y datos preservados | P0 |
| T02 | Dos migradores y fallo intermedio | Exclusión y recuperación sin migración marcada a medias | P0 |
| T03 | Curso con sección ajena o inexistente | Se detecta y la escritura nueva se rechaza después de corregir datos | P0 |
| T04 | Matrícula con identidad ambigua | Se detecta y se deriva a revisión, sin fusión automática | P0 |
| T05 | Dos procesos confirman mismo pago | Una venta y aplicación de acceso por derecho | P0 |
| T06 | Pago validado antes de fallo de aplicación | Se recupera sin otro cobro ni duplicación | P0 |
| T07 | Webhook duplicado, tardío o inverso | Estado final consistente; anomalía irreconciliable visible | P0 |
| T08 | Firma inválida, importe o moneda distintos | No se concede acceso; queda registro seguro | P0 |
| T09 | Reembolso de una fuente con otro derecho válido | Se aplica política sin retirar derechos independientes | P0 |
| T10 | Suscripción `past_due` y vencimiento | No se amplía periodo pagado; acceso hasta vencimiento vigente | P0 |
| T11 | Dos compras por último cupón | Se cumple política acordada y se maneja pago tardío | P1 |
| T12 | Liquidación con respuesta incierta | Consulta/recuperación segura o revisión; sin reenvío ciego | P0 |
| T13 | Ajuste después de liquidación cerrada | Corrección visible y auditable sin reescritura silenciosa | P1 |
| T14 | Acceso directo a video/recurso por usuario ajeno | Denegado según política y configuración real del proveedor | P0 |
| T15 | Cron o cola interrumpida | Recuperación o revisión del envío incierto; sin duplicados automáticos | P1 |
| T16 | Conciliación de múltiples páginas e interrupción | Continuación completa o ventana pendiente señalada | P1 |
| T17 | Restauración de copia aislada | Se leen datos y se verifica integridad con tiempo registrado | P0 |
| T18 | Edición/publicación concurrente | Conflicto explícito y progreso preservado | P1 |
| T19 | Cambian preguntas durante un intento | Resultado refiere a la versión fijada, si se implementa versionado | P2 |
| T20 | Constancia repetida o compartición revocada | Emisión única conforme a política y verificación correcta | P1 |
| T21 | Roles cruzados en cada ruta | Permisos consistentes para anónimo, alumno, docente y admin | P0 |
| T22 | Archivo, video y correo sandbox | Acceso y entrega comprobados sin usar datos reales | P1 |

## 3. Cómo registrar cada ejecución

| Campo | Valor |
|---|---|
| Fecha y hora | Pendiente |
| Versión de código y migraciones | Pendiente |
| Entorno y base lógica, sin URL | Pendiente |
| Persona responsable | Pendiente |
| Casos ejecutados y resultado | Pendiente |
| IDs sintéticos de operación o evidencia segura | Pendiente |
| Fallos, excepciones y responsable | Pendiente |
| Limpieza de datos y esquemas de prueba | Pendiente |

Referencias existentes: [suite aislada](../scripts/check-lms-isolated.cjs), [regresiones financieras](../scripts/check-finance-regressions.ts), [seguridad LMS](../scripts/check-lms-security.ts), [estudiantes](../scripts/check-lms-student.ts), [certificados](../scripts/check-lms-certificates.ts), [sincronización de suscripciones](../scripts/check-subscription-sync.ts), [recuperación de pagos](../scripts/check-payment-recovery.ts), [ciclo de membresías](../scripts/check-subscription-lifecycle.ts), [colas](../scripts/check-delivery-queues.ts), [recuperación de colas](../scripts/check-queue-recovery.ts), [conciliación con continuación](../scripts/check-reconcile-continuation.ts), [matriz de acceso](../scripts/check-access-matrix.ts), [cálculo de liquidaciones](../scripts/check-payout-calculation.ts), [derechos independientes](../scripts/check-independent-rights.ts) y [cron](../scripts/check-cron-isolation.ts). La existencia de un archivo no implica que cubra todos los casos listados ni que haya pasado en el entorno actual.

## 4. Puertas de entrega

- **Lista para desarrollar:** riesgo y resultado esperado definidos; dependencias, tabla/ruta afectada y estrategia de compatibilidad identificadas.
- **Lista para revisión:** código y migración de prueba; pruebas pertinentes; datos históricos y posibles ambigüedades tratados; plan de despliegue y recuperación.
- **Lista para preview:** base aislada verificada, modo sandbox, correos limitados a destinatarios de prueba y ausencia de mensajes o cobros reales.
- **Lista para producción:** alcance y responsables acordados, respaldo restaurable demostrado, resultados de preview, secuencia de cambios y recuperación revisados, configuración real comprobada sin exponer secretos.
- **Terminada:** evidencia registrada y monitoreo observado; cualquier excepción documentada con responsable y fecha de revisión.

## 5. Ejercicio de incidente

Simular en entorno aislado: el proveedor confirma una compra, se interrumpe el proceso antes de completar el acceso y el evento se reentrega. Un operador debe poder encontrar la operación mediante IDs sintéticos, ver qué paso falta, reintentar de forma segura y confirmar una venta y un derecho válidos. Registrar tiempo, pasos y puntos donde el sistema no aporta información suficiente. Repetir para una liquidación de respuesta incierta sin enviar dinero real.

## 6. Registro de ejecuciones

### 30 de noviembre de 2026 · AC-001 a AC-005

```text
ID y alcance: AC-001 (rama, remoto, CI y producción); AC-002 a AC-004 (comprobación de bloqueos); AC-005 (comportamiento vigente de N01–N15). Solo documentación.
Revisión inicial y final: 3c8d7ab, igual a origin/main y sin cambios preparados. Final: 3c0c71f, que main incorporó en c7e09d6.
Archivos y entidades afectadas: este registro, BACKLOG-IMPLEMENTACION-ACADEMIA.md y PLAN-CORRECCIONES-BACKEND.md. Ninguna tabla ni ruta.
Comportamiento anterior y nuevo: sin cambios.
Migración y compatibilidad: no aplica.
Entorno y tipo de datos, sin secretos: estación local sin DATABASE_URL ni LMS_TEST_DATABASE_URL, sin conexión a ninguna base. CI público de GitHub y Vercel CLI, solo lectura.
Comandos, suites y resultado:
- git status, log, fetch y diff: sin divergencias con origin/main. Quedan fuera dos rutas ajenas sin seguimiento: .playwright-cli/ y docs/PENDIENTES-CRM-LMS.md.
- npx tsc --noEmit: correcto.
- CI 46535480041 (push de 3c8d7ab): tsc correcto; el paso de suites LMS terminó correcto en 194 s. La omisión por falta de secreto termina al instante, así que las suites se ejecutaron. CI 46461546454 (41dd9a8): 201 s, correcto. El log exige autenticación: no se leyeron el número de suites ni la limpieza de esquemas.
- vercel ls --environment production -m githubCommitSha=<sha>: 3c8d7ab y 1472736 tienen despliegue de producción en estado Ready; 41dd9a8 no aparece con ese metadato.
- npm run test:lms local: no ejecutado, porque no hay base aislada local.
Casos no probados y motivo: diferencias entre el esquema del código y cada base (AC-001), inventario (AC-002), diagnóstico (AC-003) y restauración (AC-004). Requieren una conexión de lectura confirmada por entorno y una copia restaurable; no se usaron credenciales de producción.
Riesgos, recuperación y responsable:
- Cada instancia nueva ejecuta en crm() las 194 sentencias de STATEMENTS de una en una por HTTP: 82 CREATE TABLE, 88 ADD COLUMN, 18 índices, 2 ALTER COLUMN, 2 INSERT de semilla y 2 UPDATE de datos. En producción ejecuta además dos migraciones DO. PostgreSQL toma ACCESS EXCLUSIVE en ALTER TABLE ... ADD COLUMN IF NOT EXISTS aunque la columna exista; el efecto no se midió. Refuerza la prioridad de AC-101 a AC-104.
- migrateAcademiaCurrency lanza una excepción si hay operaciones sin la marca academia_currency=HNL, y crm() falla entonces en cada solicitud. Importar el historial de origen, con importes en USD, exige resolver la conversión y la marca antes de cargar ventas.
- migrateCrmEnrollments vincula contactos y personas por correo. Choca con la regla de AC-106 de no unir por correo; falta comprobar si se ejecutó en la base real.
- Responsable: por asignar.
Estado: AC-001 en curso; AC-002, AC-003 y AC-004 bloqueados; AC-005 verificado como documento, con las quince decisiones pendientes.
```

### 30 de noviembre de 2026 · AC-201

```text
ID y alcance: AC-201, inventario de autorización de la academia y del panel, con resumen del CRM y Postulaciones. Solo documentación.
Revisión inicial y final: código de 3c8d7ab. Final: 08b98f1.
Archivos y entidades afectadas: INVENTARIO-AUTORIZACION.md, este registro y el backlog. Ninguna tabla ni ruta.
Comportamiento anterior y nuevo: sin cambios.
Migración y compatibilidad: no aplica.
Entorno y tipo de datos, sin secretos: estación local, solo lectura de código.
Comandos, suites y resultado:
- Revisión de todos los page.tsx, route.ts y archivos 'use server' de la academia y del panel con un script local que lista las comprobaciones de cada función. Las acciones sin comprobación directa se leyeron una a una: todas delegan en otra que la tiene.
- Enlaces relativos y git diff --check: correctos.
- Suites: no ejecutadas; el inventario no cambia código.
Casos no probados y motivo: no se reprodujo cada fila de la matriz con pruebas (AC-202, AC-210) ni se revisó la configuración de Bunny, Vercel Blob o enlaces externos (AC-203).
Riesgos, recuperación y responsable:
- La regla de lectura de cursos existe en TypeScript y en SQL; un cambio en una sola abriría o cerraría las reseñas de forma distinta a la lectura.
- La protección de videos y archivos externos depende del proveedor y no está verificada.
- canReadProduct no tiene prueba.
- Responsable: por asignar.
Estado: AC-201 verificado como documento.
```

### 30 de noviembre de 2026 · AC-204

```text
ID y alcance: AC-204, mapa de IDs, estados, claves y recuperación de Stripe, transferencias, PayPal anterior, liquidaciones y tienda del CRM. Solo documentación.
Revisión inicial y final: código de 08b98f1, igual en src/ a 3c8d7ab. Final: 3d5d988.
Archivos y entidades afectadas: MAPA-PAGOS.md, este registro, incluida la fila N01, y el backlog. Ninguna tabla ni ruta.
Comportamiento anterior y nuevo: sin cambios.
Migración y compatibilidad: no aplica.
Entorno y tipo de datos, sin secretos: estación local, solo lectura de código.
Comandos, suites y resultado:
- Lectura de acciones, webhooks, retornos, cron y tablas de pagos; búsqueda en src/ y scripts/ de las llamadas a cada función de pago.
- Script local que imprime la línea de cada enlace a código: todas apuntan a la función o sentencia citada.
- Enlaces relativos y git diff --check: correctos.
- Suites: no ejecutadas; el mapa no cambia código.
Casos no probados y motivo: los diagramas Mermaid no se renderizaron en local. Las observaciones 1 y 5 del mapa salen de leer el SQL y quedan para pruebas en AC-205.
Riesgos, recuperación y responsable:
- La devolución manual de una venta de membresía no cancela la membresía ni el cobro recurrente, salvo en transferencias.
- La conciliación solo cubre Stripe; renovaciones, devoluciones, PayPal y banco no se concilian.
- La fila N01 decía que la academia cobra con PayPal; se corrigió: PayPal ya no se ofrece para pagos nuevos.
- Responsable: por asignar.
Estado: AC-204 verificado como documento.
```

### 30 de noviembre de 2026 · AC-305

```text
ID y alcance: AC-305, inventario de colas, ejecutores y variables de activación del cron, el panel, las acciones y los webhooks. Solo documentación.
Revisión inicial y final: código de 3d5d988, igual en src/ a 3c8d7ab. Final: 05a1be0.
Archivos y entidades afectadas: INVENTARIO-COLAS.md, este registro y el backlog. Ninguna tabla, ruta ni variable.
Comportamiento anterior y nuevo: sin cambios.
Migración y compatibilidad: no aplica.
Entorno y tipo de datos, sin secretos: estación local, solo lectura de código. No se consultó el valor de las variables en ningún entorno.
Comandos, suites y resultado:
- Búsqueda en src/ de cada productor y ejecutor de colas, de los usos de CRM_OPERATIONS_ENABLED y de las rutas de api/; lectura de las suites de colas para la tabla de cobertura.
- Script local que imprime la línea de cada enlace a código: todas apuntan a la función o sentencia citada.
- Enlaces relativos y git diff --check: correctos.
- Suites: no ejecutadas; el inventario no cambia código.
Casos no probados y motivo: no se reprodujo ninguna cola; eso corresponde a AC-306, que necesita la base aislada de CI.
Riesgos, recuperación y responsable:
- CRM_OPERATIONS_ENABLED no silencia un entorno: crear o importar contactos y enviar campañas ejecutan envíos sin depender de ella.
- Ninguna cola distingue un rechazo confirmado de una respuesta perdida; el correo de la academia reintenta sin límite.
- Responsable: por asignar.
Estado: AC-305 verificado como documento.
```

### 30 de noviembre de 2026 · AC-205 y AC-206

```text
ID y alcance: AC-205 y AC-206, pruebas de fallos, solicitudes paralelas y ciclo de membresías con Stripe y PayPal simulados. Solo pruebas.
Revisión inicial y final: código de 05a1be0, igual en src/ a 3c8d7ab. Final: c280f05.
Archivos y entidades afectadas: scripts/check-payment-recovery.ts, scripts/check-subscription-lifecycle.ts, la lista de scripts/check-lms-isolated.cjs, el mapa de pagos, este registro y el backlog. Las suites escriben solo en el esquema temporal de su ejecución.
Comportamiento anterior y nuevo: la aplicación no cambia. Las pruebas fijan el comportamiento vigente, incluidas las observaciones 1, 5 y 11 del mapa de pagos.
Migración y compatibilidad: no aplica.
Entorno y tipo de datos, sin secretos: estación local sin base aislada. Datos ficticios con correos example.test; Stripe, PayPal y Resend se sustituyen en fetch con claves de prueba inventadas.
Comandos, suites y resultado:
- npx tsc --noEmit: sin errores.
- npx eslint sobre las dos suites y el ejecutor: sin avisos.
- npm run test:lms: pendiente; necesita LMS_TEST_DATABASE_URL, que solo existe en CI.
Casos cubiertos:
- T08: firma con otro secreto (400, sin registro); pago dos centavos menor (sin entrega en el retorno; 500 y evento sin procesar en el webhook); un centavo menor se acepta.
- T06: si falla la entrega del bump, el curso principal queda y el reenvío completa el bump sin duplicar la venta; la conciliación repone el bump de una intención antigua.
- T05 y T09: dos clics simultáneos en la devolución manual devuelven la venta y su bump una vez; devolver solo el bump conserva el curso principal; devolver a mano un cobro de membresía con Stripe deja la membresía activa.
- Observación 5: sin sesión se crean dos pagos del mismo curso, sin Idempotency-Key, que dejan dos ventas y una matrícula; con sesión se vuelve al curso sin cobrar.
- T07 y T10: alta por Checkout y primera factura con una venta y un aviso; renovación que extiende el periodo; factura reenviada; periodo vencido que reactiva la renovación tardía; baja seguida de factura y al revés; cancelación del alumno con fallo de Stripe y al fin del periodo; cancelación del panel que una factura tardía no reabre; PayPal anterior con ACTIVATED repetido, cobro antes del alta, renovación en HNL y vencimiento.
Casos no probados y motivo: captura concurrente de órdenes PayPal anteriores (ya no se crean), cierre de disputas y devolución parcial (sin decisión N04), cupones (N06) y proveedores reales en sandbox (AC-207).
Riesgos, recuperación y responsable:
- Hasta pasar en CI, las suites pueden fallar por un supuesto del entorno; un fallo detiene el ejecutor en esa suite.
- Una factura procesada después de la baja en Stripe reactiva la membresía; con el orden inverso queda vencida (N03).
- Las pruebas de las observaciones 1 y 5 cambiarán si una decisión cambia ese comportamiento.
- Responsable: por asignar.
Estado: AC-205 y AC-206 en curso hasta que las suites pasen en CI.
```

### 30 de noviembre de 2026 · AC-306

```text
ID y alcance: AC-306, recuperación de colas ante rechazo, proveedor caído, respuesta perdida, dos ejecutores y proceso interrumpido, con Resend simulado. Cambio de código en el correo de la academia y los seguimientos, y pruebas.
Revisión inicial y final: c280f05, igual en src/ a 3c8d7ab. Final: d65594b.
Archivos y entidades afectadas: src/lib/valux/mail.ts, src/lib/valux/followups.ts, scripts/check-queue-recovery.ts, la lista de scripts/check-lms-isolated.cjs, INVENTARIO-COLAS.md, un enlace de MAPA-PAGOS.md, este registro y el backlog. Tablas academia_followups y crm_meta, sin cambio de estructura.
Comportamiento anterior y nuevo:
- Antes, el envío de correo de la academia devolvía true o false, y un seguimiento que Resend rechazaba cortaba su tanda y los tipos siguientes en cada pasada del cron, mientras el destinatario siguiera siendo candidato.
- Ahora deliverAcademiaMail devuelve enviado, rechazado (dirección sin @, fuera de la lista permitida en preview, 400 o 422 de Resend) o pendiente (otro 4xx, 409, 429, 5xx, sin respuesta o sin RESEND_API_KEY fuera de desarrollo). Los reintentos dentro de un envío no cambian.
- En una tanda de seguimientos, un rechazo borra la reserva, avisa al equipo con alertTeam (un correo por hora) y la tanda sigue; el rechazado se repite en la pasada siguiente. Un envío pendiente sigue cortando la tanda.
- Sin cambios: sendAcademiaMail devuelve true solo si Resend aceptó, así que la cola de correo de la academia, la entrega de compras y las alertas se comportan igual. El aviso de cobro fallido responde 500 ante rechazo o caída para que Stripe reintente. Los envíos del CRM y de Postulaciones no cambian.
Migración y compatibilidad: no aplica; sin cambio de esquema.
Entorno y tipo de datos, sin secretos: estación local sin base aislada. Datos ficticios con correos example.test; Resend se sustituye en fetch con una clave inventada y las alertas van a una dirección ficticia.
Comandos, suites y resultado:
- npx tsc --noEmit: sin errores.
- npx eslint sobre los archivos cambiados y la suite: sin avisos.
- Script local que imprime la línea de cada enlace a código del inventario de colas y del mapa de pagos: todas apuntan a la función o sentencia citada.
- Enlaces relativos y git diff --check: correctos.
- npm run test:lms: pendiente; necesita LMS_TEST_DATABASE_URL, que solo existe en CI.
Casos cubiertos (T15):
- Correo de la academia: dos ejecutores sobre la misma fila y dos pasadas simultáneas del cron envían una vez cada fila; la reserva de un proceso caído espera a vencer y la fila sale una vez; tres respuestas perdidas dejan la fila pendiente y el reintento usa la misma llave, con un solo mensaje aceptado; un rechazo queda pendiente y se repite (observación 3 del inventario).
- Campañas: una respuesta perdida y un rechazo pasan los dos a revisión.
- Seguimientos: con Resend caído, la tanda se corta tras tres intentos sin dejar avisos marcados; con un destinatario rechazado, el otro recibe su aviso y el equipo una alerta, y la pasada siguiente solo repite el rechazado; el aviso de cobro fallido sigue fallando ante un rechazo.
Corrección: la tabla del apartado 4 del inventario de colas marcaba los seguimientos sin prueba, pero check-lms-security.ts ya probaba dos ejecutores, proceso caído, respuesta perdida y reintento con el aviso de cobro fallido. Se corrigió.
Opciones que esperan N14 (no se implementan sin decisión):
- Cola de correo de la academia: A) reintento sin límite, vigente; B) estado fallido tras un rechazo, con revisión manual en Mensajes; C) espera creciente con tope de intentos y después revisión.
- Envíos del CRM y de Postulaciones: A) todo a revisión, vigente; B) rechazo confirmado a fallido y respuesta incierta a revisión.
- Ninguna opción reemplaza la revisión por un reenvío automático (paso 2 del apartado 6 del plan maestro).
Casos no probados y motivo: rechazo en automatizaciones y Postulaciones, que lo pasan a revisión igual que una respuesta perdida, ya probada; proveedores reales en sandbox (AC-207).
Riesgos, recuperación y responsable:
- Resend conserva la llave de idempotencia unas 24 horas: un reintento posterior con la misma llave puede duplicar el mensaje.
- Un seguimiento rechazado se intenta en cada pasada mientras su destinatario siga siendo candidato; la alerta se agrupa por hora.
- En preview, un destinatario fuera de la lista permitida cuenta como rechazo y genera la alerta.
- Hasta pasar en CI, la suite puede fallar por un supuesto del entorno; un fallo detiene el ejecutor en esa suite.
- Responsable: por asignar.
Estado: AC-306 en curso hasta que la suite pase en CI. La distinción está hecha en los seguimientos; la cola de correo y las del CRM esperan N14.
```

### 30 de noviembre de 2026 · AC-209

```text
ID y alcance: AC-209, conciliación nocturna de Stripe con cursor, reanudación, resumen por ventana y casos en revisión. Cambio de código y pruebas.
Revisión inicial y final: d65594b. Final: 8225037.
Archivos y entidades afectadas: src/lib/valux/reconcile.ts, src/lib/valux/stripe.ts, src/lib/crm/db.ts, scripts/check-reconcile-continuation.ts, la lista de scripts/check-lms-isolated.cjs, MAPA-PAGOS.md, INVENTARIO-COLAS.md, un enlace de este registro y el backlog. Tablas crm_reconcile_runs y crm_meta.
Comportamiento anterior y nuevo:
- Antes, cada ejecución del día revisaba hasta 100 intenciones pendientes y hasta 10 páginas de las sesiones de las 48 h previas a ese momento, sin cursor, y cerraba el día si nada fallaba aunque quedaran intenciones o páginas. Un fallo dejaba el día abierto y la ejecución siguiente repetía todo.
- Ahora la primera ejecución fija la ventana de 48 h. Cada ejecución recorre hasta 10 páginas de 100 de intenciones pendientes, ordenadas por ID, y de sesiones, y guarda el cursor después de cada página. La siguiente sigue desde el cursor y repite solo las sesiones que fallaron. El día se cierra cuando las dos listas se agotan y no quedan reintentos.
- Un pago con intención que no se puede entregar (sin pagar, otra moneda o importe menor) se anota en la lista de revisión del día y no impide cerrarlo; antes la conciliación lo pasaba por alto.
- El resumen de crm_meta.academia_reconcile añade complete, review, from, to y openDays (días anteriores sin terminar).
- Sin cambios: la entrega, que es idempotente; la reserva del día; la alerta del cron con fallos o eventos sin procesar; la marca de miembros inactivos.
Migración y compatibilidad: ALTER TABLE crm_reconcile_runs ADD COLUMN IF NOT EXISTS progress JSONB, nula y al final de STATEMENTS. Una fila anterior sin progress empieza una ventana nueva al retomarse. listPaidStripeSessions no tiene otras llamadas.
Entorno y tipo de datos, sin secretos: estación local sin base aislada. Datos ficticios con correos example.test; Stripe y Resend se sustituyen en fetch con una clave de prueba inventada.
Comandos, suites y resultado:
- npx tsc --noEmit: sin errores.
- npx eslint sobre los archivos cambiados y la suite: sin avisos.
- Script local que imprime la línea de cada enlace a código del mapa de pagos y del inventario de colas: todas apuntan a la función o sentencia citada.
- Enlaces relativos y git diff --check: correctos.
- npm run test:lms: pendiente; necesita LMS_TEST_DATABASE_URL, que solo existe en CI.
Casos cubiertos (T16):
- 101 intenciones pendientes se recorren en dos páginas por cursor.
- Quince páginas de Stripe: la primera ejecución entrega la intención validada y las tres primeras páginas y falla en la cuarta; el cursor queda en la tercera.
- Dos ejecuciones simultáneas: una sola continúa desde la cuarta página, con diez como máximo. La sesión que falla queda para reintento, la de importe menor en revisión, el día abierto y un día anterior sin terminar, contado.
- La ejecución siguiente repite la sesión que falló, pide solo las dos últimas páginas y cierra el día. Todas las páginas usan la misma ventana y cada pago deja una venta.
Casos no probados y motivo: clasificación de sesiones pagadas sin intención, devoluciones, renovaciones, PayPal y banco (D4 del plan de pagos); Stripe real en sandbox (AC-207).
Riesgos, recuperación y responsable:
- Una sesión que falla siempre deja el día abierto y se repite en cada pasada, con la alerta agrupada por hora, como antes; ya no repite la ventana entera.
- Un día sin terminar no se retoma al día siguiente: queda contado en openDays, con su ventana y su cursor en su fila. La ventana del día siguiente cubre la mitad más reciente de la suya.
- La lista de revisión y openDays solo se ven en crm_meta, en la respuesta del cron y en la tabla; avisar de ellos corresponde a AC-307 (N14).
- Hasta pasar en CI, la suite puede fallar por un supuesto del entorno.
- Responsable: por asignar.
Estado: AC-209 en curso hasta que la suite pase en CI.
```

### 30 de noviembre de 2026 · Bloqueos vigentes

```text
ID y alcance: revisión de las dependencias de los paquetes pendientes del backlog y de los commits finales de este registro. Solo documentación.
Revisión inicial y final: 8225037. Final: el commit que añade esta entrada.
Archivos y entidades afectadas: BACKLOG-IMPLEMENTACION-ACADEMIA.md y este registro. Ninguna tabla ni ruta.
Comportamiento anterior y nuevo: sin cambios.
Migración y compatibilidad: no aplica.
Entorno y tipo de datos, sin secretos: estación local; git fetch de solo lectura del remoto.
Comandos, suites y resultado:
- Comparación de la columna Bloqueo de cada paquete con el estado registrado: ningún paquete pendiente tiene sus dependencias cumplidas. El backlog los agrupa por lo que falta, con las opciones de cada decisión.
- git log y git fetch: main incorporó 3c0c71f en c7e09d6. Los commits de AC-201 en adelante, desde 08b98f1, no están publicados. Las entradas anteriores anotan su commit final.
- Enlaces relativos y git diff --check: correctos.
- Suites: no ejecutadas; no cambia código.
Casos no probados y motivo: no aplica.
Riesgos, recuperación y responsable:
- Las suites de AC-205, AC-206, AC-209 y AC-306 no han corrido en CI porque sus commits no están publicados; AC-207 y AC-308 dependen de ellas.
- Responsable: por asignar.
Estado: todos los paquetes pendientes quedan bloqueados, cada uno con su causa y, si depende de una decisión, con sus opciones.
```

### 30 de noviembre de 2026 · CI de AC-205, AC-206, AC-209 y AC-306

```text
ID y alcance: ejecución en CI de las suites de AC-205, AC-206, AC-209 y AC-306, junto con el resto de suites aisladas.
Revisión inicial y final: ce37b08, publicada en origin/maycoll/plan-maestro-continuacion. Final: el commit que añade esta entrada, solo de documentación.
Archivos y entidades afectadas: este registro, el backlog e INVENTARIO-COLAS.md. Cada suite crea y borra su propio esquema lms_test_.
Comportamiento anterior y nuevo: sin cambios.
Migración y compatibilidad: no aplica.
Entorno y tipo de datos, sin secretos: GitHub Actions con la base del secreto LMS_TEST_DATABASE_URL; datos ficticios.
Comandos, suites y resultado:
- CI 46584302684 (push de ce37b08): correcto en 4 min 45 s; tsc correcto. El paso de suites LMS terminó correcto en 252 s, frente a unos 200 s con 21 suites. La omisión por falta de secreto termina al instante, así que las 25 suites corrieron; el ejecutor se detiene en la primera que falla, así que un paso correcto indica que pasaron todas.
- El log exige iniciar sesión en GitHub: no se leyeron las líneas de cada suite.
- Aviso de la ejecución: checkout y setup-node v4 usan Node.js 20, que GitHub da por obsoleto. No depende de estos cambios.
Casos no probados y motivo: los que anota la entrada de cada paquete.
Riesgos, recuperación y responsable:
- La evidencia de cada suite es indirecta (resultado y duración del paso) mientras no se lea el log con una sesión de GitHub.
- Responsable: por asignar.
Estado: AC-205, AC-206 y AC-209 verificados. AC-306 verificado en los seguimientos; la cola de correo de la academia y las del CRM esperan N14.
```

### 1 de diciembre de 2026 · Decisiones, accesos, AC-307 y AC-101

```text
ID y alcance: complemento de AC-005 y de los bloqueos vigentes (efecto de cada respuesta N01–N15 y forma de entregar cada acceso); AC-307 (propuesta de alertas); AC-101 (inventario del arranque del esquema y diseño del ejecutor). Solo documentación; AC-307 espera N14 y AC-101, AC-002.
Revisión inicial y final: a24b731 → 2b0f084 (decisiones y accesos), 6c3afbe (AC-307) y 5fa5544 (AC-101), en la rama local maycoll/plan-maestro-preparacion, sin publicar. Final: el commit que añade esta entrada.
Archivos y entidades afectadas: este registro, el backlog, PROPUESTA-ALERTAS-OPERACION.md y PLAN-MIGRACIONES-IDENTIDAD.md. Ninguna tabla ni ruta.
Comportamiento anterior y nuevo: sin cambios. No se recomienda ninguna regla de negocio ni se fijan responsables o umbrales.
Migración y compatibilidad: el diseño de AC-101 parte de que las 195 sentencias actuales se pueden repetir y propone una transición en dos pasos; no se aplica nada.
Entorno y tipo de datos, sin secretos: estación local sin base.
Comandos, suites y resultado:
- git diff --check y verificación de enlaces relativos, rangos de línea y anclas: correctos.
- Cada referencia por línea nueva se comprobó contra el código citado.
- Conteo de STATEMENTS por tipo de sentencia con un script que solo lee db.ts: 195 en total.
Casos no probados y motivo: las consultas de AC-307 no se ejecutaron contra datos reales (AC-002); el bloqueo de tablas que causa el arranque se mide en la copia de AC-004.
Riesgos, recuperación y responsable:
- La propuesta y el diseño pueden cambiar con N14 y con la comparación de AC-002.
- Responsable: por asignar.
Estado: decisiones N01–N15 pendientes; AC-307 propuesto; AC-101 diseñado, sin línea base.
```

### 1 de diciembre de 2026 · Suites de la matriz de acceso y de las consultas de alertas

```text
ID y alcance: prueba de la matriz vigente de AC-201 (check-access-matrix.ts) y validación de las consultas de AC-307 (check-alert-queries.ts). No cambian permisos ni comportamiento.
Revisión inicial y final: a24b731 → c0d8e8c y 6c3afbe, sin publicar. Final: el commit que añade esta entrada.
Archivos y entidades afectadas: las dos suites, el ejecutor aislado, INVENTARIO-AUTORIZACION.md y las referencias de este registro. Cada suite usa su propio esquema lms_test_.
Comportamiento anterior y nuevo: sin cambios. check-access-matrix.ts fija canReadProduct (gratuito sin persona; persona activa; junta o autor; cualquier membresía vigente sin mirar su nivel; venta sin reembolso), el orden de canReadCourse (pausa, gratuidad, persona, rol, matrícula y nivel, también leído de la base) y la descarga de productos (gratuito sin sesión, compra, reembolso, revisión y archivo). check-alert-queries.ts ejecuta las ocho consultas de la propuesta sobre el esquema de la aplicación.
Migración y compatibilidad: no aplica.
Entorno y tipo de datos, sin secretos: estación local sin base; datos ficticios con correos example.test.
Comandos, suites y resultado:
- npx tsc --noEmit: correcto.
- npx eslint sobre las suites: los mismos avisos no-require-imports que las suites existentes, por el require que sustituye módulos; CI no ejecuta eslint.
- npm run test:lms no se ejecutó: no hay base aislada local. Pendiente de CI.
Casos no probados y motivo: las páginas que llaman a estas funciones (la ruta de descargas sí se prueba) y la configuración real de Bunny y Vercel Blob (AC-203).
Riesgos, recuperación y responsable:
- Si un caso falla en CI, la diferencia indica una regla mal leída en el inventario o un cambio de comportamiento: se corrige el inventario o se investiga el cambio, sin ajustar la prueba a ciegas.
- Responsable: por asignar.
Estado: pendiente de CI.
```

### 1 de diciembre de 2026 · CI de la matriz de acceso y de las consultas de alertas

```text
ID y alcance: ejecución en CI de check-access-matrix.ts (AC-201) y check-alert-queries.ts (AC-307), junto con el resto de suites aisladas.
Revisión inicial y final: 24b7afd, publicada en origin/maycoll/plan-maestro-preparacion. Final: el commit que añade esta entrada, solo de documentación.
Archivos y entidades afectadas: este registro, el backlog, INVENTARIO-AUTORIZACION.md y PROPUESTA-ALERTAS-OPERACION.md. Cada suite crea y borra su propio esquema lms_test_.
Comportamiento anterior y nuevo: sin cambios.
Migración y compatibilidad: no aplica.
Entorno y tipo de datos, sin secretos: GitHub Actions con la base del secreto LMS_TEST_DATABASE_URL; datos ficticios.
Comandos, suites y resultado:
- CI 46674246704 (push de 24b7afd): correcto en 5 min 22 s; tsc correcto. El paso de suites LMS terminó correcto en 278 s, frente a 252 s con 25 suites, así que corrieron las 27. Las dos nuevas son las últimas de la lista y el ejecutor se detiene en la primera que falla: un paso correcto indica que pasaron todas.
- El log exige iniciar sesión en GitHub: no se leyeron las líneas de cada suite.
- Aviso de la ejecución: checkout y setup-node v4 apuntan a Node.js 20, que GitHub da por obsoleto y ejecuta con Node.js 24. No depende de estos cambios.
Casos no probados y motivo: los que anota la entrada anterior.
Riesgos, recuperación y responsable:
- La evidencia de cada suite es indirecta (resultado y duración del paso) mientras no se lea el log con una sesión de GitHub.
- Responsable: por asignar.
Estado: la regla vigente de lectura de productos y el orden de la de cursos quedan fijados por pruebas; las consultas de AC-307 son válidas sobre el esquema de la aplicación. AC-307 sigue propuesto, a la espera de N14.
```

### 1 de diciembre de 2026 · AC-304, AC-210, AC-402 y evidencia de CI

```text
ID y alcance: cálculo de liquidaciones con el modelo vigente (AC-304, con una corrección), derechos independientes con las reglas vigentes (AC-210), publicación simultánea (AC-402) y resumen de suites en CI. AC-405 se revisó y no necesitaba pruebas nuevas.
Revisión inicial y final: 3366f96. Final: el commit que añade esta entrada, sin publicar.
Archivos y entidades afectadas: computePayouts en fulfill.ts; valux_payouts.sale_ids en db.ts; check-payout-calculation.ts y check-independent-rights.ts (nuevas); check-lms-published-course.ts; el ejecutor aislado y ci.yml; README-LMS.md, MAPA-PAGOS.md, PLAN-MIGRACIONES-IDENTIDAD.md, el backlog y este registro.
Comportamiento anterior y nuevo:
- Antes, si una venta se reembolsaba en un mes posterior pero antes de calcular su liquidación, quedaba fuera del importe y además se descontaba en el mes del reembolso, porque solo se miraba si su mes estaba transferido. Al docente se le restaba una venta que nunca cobró, contra la regla escrita en README-LMS.md.
- Ahora cada cálculo guarda en sale_ids las ventas incluidas, leídas en la misma consulta que el importe, y solo se descuentan esas. No se comparan fechas: refunded_at toma la hora de inicio de la transacción, que puede ser anterior a la espera de sus bloqueos.
- AC-210 y AC-402 no cambian el comportamiento.
- El ejecutor publica cuántas suites pasaron, cuál falló y cuántos esquemas de la ejecución quedaron sin eliminar, y falla si queda alguno. En CI sale como anotación pública. Si falta la base de prueba, CI lo avisa con otra anotación.
Migración y compatibilidad: una columna nueva que admite NULL, añadida al final de STATEMENTS. En las liquidaciones con NULL (las cerradas antes y las abiertas que no se recalculen) se aplica el descuento anterior. El código anterior ignora la columna, pero si ambas versiones conviven y la anterior recalcula una liquidación abierta, deja sale_ids desactualizado: hay que recalcular con la versión nueva antes de pagar. Lo mismo aplica si se revierte el código y se vuelve a desplegar.
Entorno y tipo de datos, sin secretos: estación local sin base; datos ficticios con correos example.test.
Comandos, suites y resultado:
- npx tsc --noEmit: correcto.
- Ejecutor con un cliente de base simulado, sin conexiones: resumen y código de salida correctos con todo aprobado, con una suite fallida, con un esquema sin eliminar y fuera de CI. No prueba las suites.
- npm run test:lms no se ejecutó: no hay base aislada local. Las suites nuevas, la ampliada y la corrección están pendientes de CI.
- CI 46679911710 (push de 3366f96, solo documentación): correcto; el paso de suites LMS tardó 64 s.
Corrección de la evidencia anterior: las entradas de los CI 46584302684 y 46674246704 deducían cuántas suites corrieron por la duración del paso. Esa deducción no vale. Con las mismas 27 suites, el paso tardó 278 s y 64 s; entre las 22 ejecuciones más recientes varió de 44 a 300 s, y en 729406b tardó 174 s y 300 s. La duración solo descarta la omisión, que termina al instante. Que pasaran todas se apoya en el código del ejecutor, que recorre la lista fija y falla ante la primera suite fallida. Los estados del backlog no cambian. Desde este cambio, la evidencia es la anotación con el número de suites.
Casos no probados y motivo: PayPal Sandbox (AC-207); el historial real de liquidaciones, que necesita acceso de lectura (AC-302); en AC-402, editar mientras se publica.
Riesgos, recuperación y responsable:
- Las liquidaciones reales ya transferidas pueden incluir el doble descuento. No se corrigen solas: AC-302 debe buscar reembolsos descontados de ventas que no entraron en la liquidación de su mes. Como esas filas no tienen sale_ids, hay que contrastar el importe y el detalle guardados.
- Las observaciones 12 y 13 del mapa de pagos describen otros dos casos de importe incorrecto que no se cambian: dependen de AC-303.
- Responsable: por asignar.
Estado: en curso; pendiente de CI. Después, AC-304, AC-210 y AC-402 quedan verificados solo en la parte que no depende de decisiones.
```

### 1 de diciembre de 2026 · CI de AC-304, AC-210 y AC-402

```text
ID y alcance: ejecución en CI de la corrección de liquidaciones (AC-304), los derechos independientes (AC-210) y la publicación simultánea (AC-402), junto con el resto de suites aisladas.
Revisión inicial y final: fdc39b5, publicada en origin/maycoll/plan-maestro-preparacion. Final: el commit que añade esta entrada, solo de documentación.
Archivos y entidades afectadas: este registro y el backlog. Cada suite crea y borra su propio esquema lms_test_.
Comportamiento anterior y nuevo: sin cambios respecto a la entrada anterior.
Migración y compatibilidad: sale_ids se creó en los esquemas de prueba. No se comprobó en ninguna base existente.
Entorno y tipo de datos, sin secretos: GitHub Actions con la base del secreto LMS_TEST_DATABASE_URL; datos ficticios.
Comandos, suites y resultado:
- CI 46709681237 (push de fdc39b5): correcto; tsc correcto.
- Anotación pública «Suites LMS»: 29 de 29 suites pasaron; 0 esquemas de esta ejecución sin eliminar. Es la primera ejecución que muestra el número de suites. No se leyó la salida de cada una, porque el log exige iniciar sesión.
- La otra anotación avisa de que checkout y setup-node v4 usan Node.js 20, que GitHub da por obsoleto. No depende de estos cambios.
Casos no probados y motivo: los que anota la entrada anterior. La prueba nueva no se ejecutó contra el código sin corregir: que el error existía se dedujo leyendo la consulta anterior.
Riesgos, recuperación y responsable: los de la entrada anterior, incluida la revisión del historial (AC-302). Responsable: por asignar.
Estado: AC-304, AC-210 y AC-402 verificados en CI solo en la parte que no depende de decisiones; sin desplegar en producción.
```

### 1 de diciembre de 2026 · Lectura de las bases, esquema de QA e importación del historial

```text
ID y alcance: comparación del esquema (AC-001), inventario (AC-002), diagnóstico (AC-003) y monedas (AC-301) en Producción, QA y la base del proyecto anterior; dos columnas en QA; importación del historial a Producción.
Revisión inicial y final: e7383e1 (fusión del PR 9, desplegada en producción). Final: el commit que añade esta entrada, solo de documentación.
Archivos y entidades afectadas: este registro y el backlog. Escrituras: dos columnas en QA y 150 filas nuevas en Producción. La base anterior solo se leyó.
Autorización: la persona propietaria autorizó en el chat leer QA y Producción con las conexiones de Vercel y, después, modificar las bases para esta tarea. No cubre el corte, los webhooks, el cron, las cuentas ni los borrados.
Entorno y tipo de datos, sin secretos: las tres bases son PostgreSQL 18.7 en Neon. Antes de cada conexión se comprobó, sin imprimir direcciones, que el destino fuera el esperado: QA frente a Producción también por proyecto de Neon, y la base anterior frente a las otras dos por host y base. Lecturas en transacciones READ ONLY confirmadas por PostgreSQL; en Producción y en la base anterior, con límite de 15 s por consulta. Los roles usados pueden escribir: READ ONLY no equivale a un rol lector. Solo se mostraron estructura, conteos y totales. La importación comparó las filas en memoria, sin mostrarlas ni guardarlas en archivos.
Comandos, suites y resultado:
- CI 46715937985 (push de e7383e1): correcto; «Suites LMS»: 29 de 29 suites pasaron; 0 esquemas de esta ejecución sin eliminar.
- Producción: 82 tablas y 628 columnas, sin diferencias con STATEMENTS en tablas, columnas, tipos, nulabilidad, claves ni nombres, tablas y unicidad de los 18 índices. 125 índices en total y 7 CHECK, la misma cantidad que declara el código. sale_ids existe. 11 MB.
- QA frente a Producción: coinciden los valores por defecto, las definiciones de restricciones, con sus reglas de borrado, y las de índices. A QA le faltaban crm_reconcile_runs.progress y valux_payouts.sale_ids; se añadieron con las sentencias exactas de STATEMENTS, en una transacción. Le sobran cuatro columnas en automation_jobs (claimed_at, failed_at, first_attempt_at y needs_review), de e06453e, que está en dos ramas sin fusionar. La tabla está vacía y no se borraron.
- Base anterior: 69 tablas, 542 columnas y 13 MB. Le faltan 13 tablas y 25 columnas del código actual y no le sobra ninguna. Tiene las marcas academia_currency=HNL y lms_contact_identity_v1, así que no hizo falta convertir importes ni vincular matrículas.
- Diagnóstico: antes de importar, Producción y QA no tenían cursos, matrículas, progreso ni ventas, así que sus ceros no probaban nada. En las tablas importadas, el origen tenía 0 relaciones rotas en las comprobadas. Después de importar, diagnostico-integridad.sql da 0 huérfanos en Producción; las demás comprobaciones, 0 duplicados de matrícula o progreso por persona y 0 lecciones en una sección de otro curso. La matrícula y los 6 registros de progreso tienen persona y no contacto.
- AC-301: no hay ventas, liquidaciones, transferencias ni suscripciones en ninguna de las tres bases. Los importes del origen son precios en HNL y un intento de pago, que no se importó. No se consultó a ningún proveedor.
Importación:
- Ensayo: la misma transacción se ejecutó contra Producción, comprobó los conteos y terminó con un error provocado. Producción conservó sus conteos.
- Resultado: 4 personas, 8 contactos, 10 formularios, 5 cursos, 11 secciones, 32 lecciones, 9 recursos, 1 matrícula, 6 registros de progreso, 5 de XP, 56 eventos, 2 seguimientos y la lista de cursos destacados. La comparación campo a campo con el origen dio 0 diferencias. Una segunda ejecución se detuvo sin escribir.
- Fuera a propósito: crm_admins, crm_staff, crm_mfa y academia_logins, que dan acceso; valux_intents (1) y stripe_events (27), para no procesar dos veces un cobro; y las marcas internas. Los planes y los ajustes ya eran idénticos.
- Los 5 cursos estaban publicados en el origen y ahora son públicos en Producción; sus páginas responden 200. 24 de las 32 lecciones no tienen video, igual que en el origen.
- GET /api/cron/crm sin credenciales respondió 204 antes y después: el cron estaba apagado. Las colas revisadas seguían vacías.
Variables en Vercel: se revisaron los nombres del proyecto, no sus valores ni las variables compartidas del equipo. No aparecen los de Stripe, PayPal (salvo PAYPAL_MODE en Preview), Bunny, Blob, Twilio, WhatsApp y Google, ni RESEND_INBOUND_WEBHOOK_SECRET y CONTACT_WEBHOOK_URL. En Preview tampoco están RESEND_API_KEY, CONTACT_FROM_EMAIL, ACADEMIA_BASE_URL, PREVIEW_EMAIL_ALLOWLIST ni QA_CONTACT_WEBHOOK_URL.
Casos no probados y motivo: tamaños por tabla; definiciones de índices y valores por defecto frente al código (solo se compararon QA y Producción); una compra, el acceso de un alumno y el del equipo; las postulaciones anteriores, que no están en ninguna de las tres bases; la restauración (AC-004).
Riesgos, recuperación y responsable:
- El origen puede recibir datos nuevos hasta el corte. Antes hay que comparar otra vez e importar solo lo nuevo o modificado.
- No se creó un respaldo aparte de Producción. Las filas añadidas se identifican por sus claves en el origen, que no se debe borrar.
- El ensayo no prueba que la base se pueda restaurar.
- Responsable: por asignar.
Estado: AC-001 y AC-002 verificados en las dos bases del proyecto, con los límites anteriores; AC-003 y AC-301 verificados con los datos actuales. AC-302 sigue pendiente de contrastar con los proveedores, y AC-004, de una copia y un destino aislado.
```

### 1 de diciembre de 2026 · Migraciones, correcciones y comprobaciones previas al corte

```text
ID y alcance: ejecutor de migraciones (AC-101) y archivo de la línea base (parte de AC-102); dependencias, ESLint y CI; listados, indicadores, notificaciones, edición simultánea y suscripciones de la fase 4 del plan de correcciones; comprobaciones previas al corte, los accesos y AC-302.
Revisión inicial y final: 15dfdd2 → 6a56eed (dependencias, ESLint y CI) y 8750db5 (migraciones), en la rama local maycoll/cierre-backend, sin publicar. Final: los commits que añaden las correcciones y esta entrada.
Migración y compatibilidad: no hay cambios de esquema. Las 196 sentencias de STATEMENTS se movieron sin cambios a 0000-linea-base.ts. El SQL de las migraciones de moneda y matrículas pasó a 0001 y 0002; la tasa de la primera quedó fija en 27, su valor actual, para que no cambie el checksum. El arranque sigue igual. schema_migrations no existe en ninguna base real.
Entorno y tipo de datos, sin secretos: pruebas con datos ficticios en PGlite (PostgreSQL 19 en memoria), instalado fuera del repositorio. Un adaptador temporal recibe en el propio equipo las solicitudes HTTP del cliente de Neon y bloquea sus conexiones reales. Las comprobaciones del corte y los pagos fueron solo de lectura en el origen, Producción y la web pública.
Comportamiento anterior y nuevo:
- Dependencias de producción: npm audit --omit=dev pasa de 7 avisos (1 crítico) a 0, con cross-spawn 7.1.2 y versiones corregidas de zod en @vercel/cli-config y de postcss en Next. npm audit completo muestra 31 (1 crítico, 22 altos y 8 moderados). La mayoría está en la CLI de Vercel. La versión 68.1.0 también tenía 31, así que se descartó.
- ESLint pasa de 43 errores y 4 avisos a 0 y 4, y CI lo ejecuta. Las pruebas pueden usar require, porque sustituyen funciones de Next antes de cargar el código. Los archivos de tema generados y el enlace de descarga tienen excepciones. CI usa checkout y setup-node v7.
- Las correcciones de listados, avisos y suscripciones se detallan en la fase 4 del plan de correcciones.
Comandos, suites y resultado:
- npm ci con npm 10 y la versión local, tsc y next build sin base: correctos. ESLint: 0 errores y 4 avisos.
- 31 de 31 suites pasaron; código de salida 0; 0 esquemas sin eliminar. Un intento anterior se cortó en la novena porque se cerró el servidor de pruebas; no cuenta.
- check-listados-avisos.ts falla al restaurar el original de cada uno de los 6 archivos de src que corrige. En actions.ts se detuvo en el aviso doble, así que los otros tres casos de ese archivo no se comprobaron por separado contra el original.
- Los enlaces por línea se recalcularon para todos los archivos cambiados desde 15dfdd2. 460 enlaces relativos comprobados antes de añadir los de esta entrada, sin problemas.
Corte:
- Las 150 filas importadas siguen iguales en el origen y en Producción. No incluye las tablas excluidas y hay que repetirlo justo antes del corte. El proceso de importación no sirve para cambios posteriores: se detiene si ya existe alguna fila.
- El emisor hacia Academia está en maycoll/academia-crm-emitter (01beb36) del proyecto anterior, dos commits por delante de main y sin fusionar. No se comprobó qué commit está desplegado en la web comercial. Esa web responde y su cron contesta 401 sin credenciales, lo que no demuestra si se ejecuta: no tiene el interruptor CRM_OPERATIONS_ENABLED.
Accesos: en una base sin cuentas, el alta inicial solo se permite a la cuenta principal definida en el código, con CAREERS_ADMIN_PASSWORD. No se crearon cuentas ni se usaron contraseñas.
Pagos (AC-302):
- Los 27 eventos de Stripe del origen son del 23 al 30 de noviembre y figuran procesados sin error: 11 cambios de suscripción, 8 cobros fallidos, 4 facturas pagadas, 2 compras completadas y 2 suscripciones eliminadas. No hay ventas ni suscripciones relacionadas en la base; sin Stripe no se sabe si pertenecen a otra integración.
- El intento de pago, del 21 de noviembre, es de Stripe en modo real y corresponde a un curso existente. No consta como validado ni entregado. Sin Stripe no se sabe si se cobró. Ni el intento ni los eventos se importaron.
Casos no probados y motivo: las suites en Neon y PostgreSQL 18, que necesitan CI; la concurrencia real, porque PGlite atiende las transacciones de una en una; el ejecutor contra una copia de datos reales; el comando db:migrate contra una base (solo se comprobó que se detiene sin MIGRATION_DATABASE_URL); las acciones v7, hasta que se ejecute CI; y las pantallas y los proveedores.
Riesgos, recuperación y responsable:
- El desplazamiento de las sentencias y las correcciones se pueden revertir con Git, porque no cambian el esquema. Lo escrito después de desplegarlas no se deshace al volver atrás.
- Antes de activar el cron, hay que comprobar que el anterior esté apagado.
- Responsable: por asignar.
Estado: implementado y probado en local; pendiente de publicar la rama y de CI. No se ha hecho el corte ni se ha cambiado ninguna base en este bloque.
```

### 1 de diciembre de 2026 · CI y despliegue de las migraciones y correcciones

```text
ID y alcance: CI, fusión y despliegue de lo descrito en la entrada anterior, y tres comprobaciones locales posteriores. Esta entrada solo cambia la documentación.
Revisión inicial y final: 15dfdd2 → c25111a en maycoll/cierre-backend, fusionado en main como 9a4a9fc con el PR 10, sin diferencias de contenido entre ambos. Final: el commit que añade esta entrada.
Migración y compatibilidad: sin cambios de esquema; las sentencias del arranque son las mismas. El ejecutor no se ha usado en ninguna base real.
Entorno y tipo de datos, sin secretos: CI en esquemas aislados de la base de pruebas de Neon; comprobaciones locales con datos ficticios en PGlite. En Producción, solo consultas públicas, sin iniciar sesión ni enviar formularios.
Comportamiento anterior y nuevo: el descrito en la entrada anterior.
Comandos, suites y resultado:
- CI 46726184435 (push de c25111a), 46726899312 (PR 10, c25111a) y 46726939323 (push de 9a4a9fc en main): correctos, incluidos tsc y ESLint. En los tres, «Suites LMS»: 31 de 31 suites pasaron; 0 esquemas de esta ejecución sin eliminar. ESLint mantiene los 4 avisos conocidos y las acciones v7 funcionan.
- Las suites tardaron 210, 214 y 369 segundos. El CI del PR y el de main coincidieron unos cuatro minutos; no se comprobó si eso explica la diferencia.
- El SQL de 0001 y 0002 coincide, carácter por carácter, con el que ejecutaba 15dfdd2 (2.302 y 3.749 caracteres).
- npm run db:migrate en PGlite: 8 de 8 casos correctos. Son base vacía sin escribir, opción desconocida, aplicación, repetición, negativa sin la comparación, opción de comparación sin --apply, registro sin cambiar precios e historial alterado.
- check-listados-avisos.ts con la versión anterior de cada función de actions.ts, una por una, falla en su caso: reviewPost (línea 123), setApplicationStatus (133), createPerson (148) y cancelMySubscription (159). Con el código actual pasa. Así se completan los tres casos que faltaban en la entrada anterior.
- El PR se fusionó a las 19:29:41Z, antes de que terminaran sus dos CI. Producción ya estaba lista con 9a4a9fc a las 19:31:06Z, y el CI de main terminó a las 19:36:37Z: Vercel no lo espera. La vista previa de c25111a se construyó, pero no se abrió.
- Con el dominio en ese despliegue, responden 200 /academia, /academia/entrar, /academia/suscripcion, /academia/blog, /dashboard/login y los 5 cursos públicos, cada uno con su título. La portada redirige a /academia y un curso inexistente devuelve 404. El cron responde 204 sin credenciales: sigue apagado.
Casos no probados y motivo:
- Inicio de sesión, compras, acceso de alumnos y del equipo, formularios y proveedores: faltan las cuentas y las claves.
- El ejecutor y db:migrate con una copia de datos reales: depende de AC-004.
- Las pruebas con solicitudes simultáneas pasan en Neon, pero eso no garantiza que coincidan en el instante crítico. Tampoco se comprobó la versión de PostgreSQL de la base de CI.
Riesgos, recuperación y responsable:
- Como Vercel publica main sin esperar a CI, un cambio con una suite rota puede llegar a Producción. Exigir CI antes de fusionar reduce ese riesgo; no se cambió la configuración del repositorio.
- Se puede volver al despliegue anterior o revertir la fusión, porque no cambia el esquema. Lo que se escriba entretanto en la base no se deshace.
- Responsable: por asignar.
Estado: las correcciones están verificadas en CI y publicadas en Producción. AC-101 queda verificado en las pruebas 1 a 6, y AC-102, en la instalación vacía; el resto depende de AC-004. No se ha hecho el corte.
```

### 7 de diciembre de 2026 · Registro de las decisiones N01–N15

```text
ID y alcance: asentar la versión 1.0 de Dirección de producto (2 de diciembre de 2026) en este registro y en el backlog. Solo documentación. No implementa comportamiento ni ejecuta pruebas.
Revisión inicial: 2c52da4. Final: el commit que añada esta entrada, si se crea.
Archivos y entidades afectadas: este registro y BACKLOG-IMPLEMENTACION-ACADEMIA.md. Ninguna tabla ni ruta.
Comportamiento anterior y nuevo: sin cambios de software. Las decisiones describen el comportamiento deseado. El código sigue como lo describe AC-005.
Migración y compatibilidad: no aplica. No se modifican derechos históricos.
Entorno y tipo de datos, sin secretos: estación local, sin conexión a bases ni a proveedores.
Comandos, suites y resultado: no se ejecutaron suites. El documento de origen dice que el CI 46709681237 del 1 de diciembre aprobó 29 de 29 suites aisladas, y que AC-304, AC-210 y AC-402 solo se verificaron en la parte independiente de las decisiones.
Casos no probados y motivo: todo el comportamiento nuevo. No hay pruebas de software para este documento.
Riesgos, recuperación y responsable:
- Tratar una propuesta como si estuviera aprobada cambiaría acceso, cobros o avisos sin decisión. La tabla «Sigue sin aprobar» marca esas propuestas.
- La gracia de tres días, las opciones de cola y el RTO/RPO no están confirmados.
- Responsable de las decisiones: Dirección de producto. Responsables técnicos: por asignar.
Estado: N01–N15 registradas en v1.0. La implementación y la estimación siguen pendientes. Los criterios de la tabla «Sigue sin aprobar» no desbloquean trabajo.
```

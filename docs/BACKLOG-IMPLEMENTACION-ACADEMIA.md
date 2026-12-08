# Backlog ejecutable de Cluster Academia

Este backlog traduce el [plan maestro](PLAN-MAESTRO-ACADEMIA.md) en cambios revisables. Estado al crearlo: **propuesto**. No sustituye el historial del [plan previo](PLAN-CORRECCIONES-BACKEND.md); antes de iniciar cada tarea se vuelve a comprobar qué está implementado en la revisión concreta. Las tareas son unidades propuestas, no commits ya realizados ni estimaciones de tiempo.

## Reglas generales de entrega

- Cada cambio debe incluir riesgo, alcance, dependencias, compatibilidad y evidencia. Evitar mezclar migración de historia con una reescritura funcional.
- Para datos y pagos, probar con registros ficticios y base aislada. Revisar aislamiento antes de ejecutar; nunca colocar credenciales en Git o logs.
- Para cambios de servidor ejecutar las pruebas relevantes y `npx tsc --noEmit`; al terminar, `npm run test:lms` si existe una base de pruebas apropiada. Registrar las suites omitidas o imposibles.
- Un despliegue progresivo debe permitir que versiones antiguas y nuevas convivan durante el intervalo definido. Para volver atrás considerar escrituras realizadas con el esquema nuevo.
- Cada tarea marca sus decisiones y dependencias como pendientes hasta que exista evidencia. En producción seguir el procedimiento de la intervención concreta.

## Estado registrado

Actualizado el 7 de diciembre de 2026 sobre `2c52da4`. El 2 de diciembre, Dirección de producto cerró N01–N15 en la [versión 1.0](PLAN-PRUEBAS-Y-DECISIONES.md#1-decisiones-que-determinan-la-implementación). Esa política no está implementada. La evidencia de suites sigue en el [registro de ejecuciones](PLAN-PRUEBAS-Y-DECISIONES.md#6-registro-de-ejecuciones). Las tareas sin fila siguen pendientes.

| ID | Estado | Resumen |
|---|---|---|
| AC-001 | Verificado | `9a4a9fc` está en `main` y en producción ([registro](PLAN-PRUEBAS-Y-DECISIONES.md#1-de-diciembre-de-2026--ci-y-despliegue-de-las-migraciones-y-correcciones)). Las sentencias del arranque no han cambiado desde que se compararon las bases. El esquema de Producción coincide con el código en lo comparado; QA también, salvo cuatro columnas de más de dos ramas sin fusionar ([registro](PLAN-PRUEBAS-Y-DECISIONES.md#1-de-diciembre-de-2026--lectura-de-las-bases-esquema-de-qa-e-importación-del-historial)). |
| AC-002 | Verificado | Inventario de Producción y QA, y de la base anterior como origen, con conteos agregados. Del tamaño solo se midió el total de Producción, QA y el origen ([registro](PLAN-PRUEBAS-Y-DECISIONES.md#1-de-diciembre-de-2026--lectura-de-las-bases-esquema-de-qa-e-importación-del-historial)). |
| AC-003 | Verificado (datos actuales) | Tras importar el historial, Producción tiene 0 huérfanos, 0 duplicados de matrícula o progreso y 0 lecciones en una sección de otro curso. Hay que repetirlo con los datos nuevos del corte ([registro](PLAN-PRUEBAS-Y-DECISIONES.md#1-de-diciembre-de-2026--lectura-de-las-bases-esquema-de-qa-e-importación-del-historial)). |
| AC-004 | Bloqueado | Faltan una copia autorizada y un destino aislado. |
| AC-005 | Verificado (documento) | [Comportamiento vigente](PLAN-PRUEBAS-Y-DECISIONES.md#comportamiento-vigente-en-el-código-ac-005) y [decisiones v1.0](PLAN-PRUEBAS-Y-DECISIONES.md#1-decisiones-que-determinan-la-implementación) del 2 de diciembre de 2026. La política no está implementada. Varios criterios siguen sin aprobar. |
| AC-101 | Verificado (parcial) | [Ejecutor](../src/lib/crm/migrations/index.ts) con bloqueo en la transacción, tabla de control y checksums, según el [diseño](PLAN-MIGRACIONES-IDENTIDAD.md#diseño-del-ejecutor-para-neon-ac-101). [check-migrations.ts](../scripts/check-migrations.ts) cubre las pruebas 1 a 6 y pasa en el CI 46726184435. La prueba 7 necesita la copia de AC-004. No se ha ejecutado en ninguna base real ([registro](PLAN-PRUEBAS-Y-DECISIONES.md#1-de-diciembre-de-2026--ci-y-despliegue-de-las-migraciones-y-correcciones)). |
| AC-102 | Verificado (parcial) | La [línea base](../src/lib/crm/migrations/0000-linea-base.ts) está en su propio archivo y crea el mismo esquema que el arranque en una instalación vacía, junto con las dos migraciones de datos; pasa en el CI 46726184435. Falta compararla con una copia representativa, que depende de la copia de AC-004. |
| AC-201 | Verificado (documento) | [Inventario de autorización](INVENTARIO-AUTORIZACION.md): matriz vigente, permisos del panel y puntos de entrada; sin cambios de permisos. [check-access-matrix.ts](../scripts/check-access-matrix.ts) fija la regla de productos y el orden de la de cursos; pasa en el CI 46674246704. |
| AC-204 | Verificado (documento) | [Mapa de pagos](MAPA-PAGOS.md): flujos, IDs, claves de concurrencia y recuperación por punto de fallo; sin cambios de pagos. |
| AC-205 | Verificado | [Recuperación de pagos](../scripts/check-payment-recovery.ts): firma, importe, bump, devolución manual y compra repetida; pasa en el CI 46584302684. |
| AC-206 | Verificado | [Ciclo de membresías](../scripts/check-subscription-lifecycle.ts): alta, renovación, eventos inversos, cancelación y PayPal anterior; pasa en el CI 46584302684. |
| AC-209 | Verificado | [Conciliación con continuación](../scripts/check-reconcile-continuation.ts): ventana fija por día, cursores guardados, reanudación, reintento de lo que falla y lista de revisión; pasa en el CI 46584302684. |
| AC-210 | Verificado (parcial, reglas vigentes) | [check-independent-rights.ts](../scripts/check-independent-rights.ts) prueba que retirar una compra, una membresía o una de dos compras conserva las demás fuentes, el acceso manual y el avance; pasa en el CI 46709681237. N01 y N04 confirman esa independencia. La vigencia de 12 meses (N02) y la gracia (N03) todavía no están en esta prueba. |
| AC-304 | Verificado (parcial, modelo actual) | Corregido el doble descuento de reembolsos anteriores al cálculo: `valux_payouts.sale_ids` guarda las ventas incluidas. [check-payout-calculation.ts](../scripts/check-payout-calculation.ts) lo prueba junto con el cierre, la repetición y los cálculos simultáneos; pasa en el CI 46709681237. El envío y la respuesta incierta ya estaban cubiertos en [check-finance-regressions.ts](../scripts/check-finance-regressions.ts). Los movimientos y ajustes esperan AC-303. |
| AC-301 | Verificado (datos actuales) | Precios en HNL; sin ventas, liquidaciones, transferencias ni suscripciones en ninguna de las tres bases. Falta contrastar con los proveedores en AC-302 ([registro](PLAN-PRUEBAS-Y-DECISIONES.md#1-de-diciembre-de-2026--lectura-de-las-bases-esquema-de-qa-e-importación-del-historial)). |
| AC-305 | Verificado (documento) | [Inventario de colas](INVENTARIO-COLAS.md): ejecutores, variables de activación y pruebas existentes por cola; sin cambios. |
| AC-306 | Verificado (parcial) | [Recuperación de colas](../scripts/check-queue-recovery.ts): un correo de seguimiento rechazado ya no corta su tanda; dos ejecutores, reserva vencida, respuesta perdida y rechazo en el correo de la academia y las campañas; pasa en el CI 46584302684. N14 propone la opción C para el correo y la B para CRM y postulaciones, pero no las confirma. |
| AC-307 | Propuesto | [Propuesta de alertas](PROPUESTA-ALERTAS-OPERACION.md): nueve señales con consulta de diagnóstico, mínimo técnico y guía de respuesta; [check-alert-queries.ts](../scripts/check-alert-queries.ts) valida las consultas y pasa en el CI 46674246704. N14 fija monitoreo continuo y alertas críticas inmediatas. Responsable, guardia, umbrales y viabilidad del RTO/RPO siguen sin confirmar. |
| AC-402 | Verificado (parcial, comportamiento vigente) | [check-lms-published-course.ts](../scripts/check-lms-published-course.ts) ya rechazaba publicar una revisión desactualizada y comprobaba que se conserva el avance; ahora también prueba dos publicaciones simultáneas del mismo borrador; pasa en el CI 46709681237. Las reglas de evolución esperan AC-401 (N08, N10) y AC-105. |
| AC-405 | Verificado (parcial) | [check-lms-certificates.ts](../scripts/check-lms-certificates.ts) prueba la emisión única con solicitudes simultáneas, la copia estable de los datos y la compartición revocable. Ya formaba parte de las suites de los CI anteriores. N10 exige reemisión y revocación con motivo; eso falta implementar. También faltan los datos públicos. |

## Bloqueos vigentes

Revisión del 7 de diciembre de 2026. N01–N15 ya tienen responsable y fecha. Lo que sigue cerrado es lo que la v1.0 dejó como propuesta o pendiente, más el acceso a copias y proveedores. Una propuesta no desbloquea trabajo.

| Falta | Paquetes | Qué lo desbloquea |
|---|---|---|
| Acceso a los proveedores de pago | AC-302 | Consultar Stripe y PayPal y contrastar con ellos los registros de pago del origen. Las bases no tienen ventas ni liquidaciones. |
| Copia restaurable y destino aislado | AC-004 y el resto de AC-102; detrás, AC-103 y AC-104 | Una copia autorizada y una base aislada donde restaurarla. |
| Entorno aislado con proveedores en modo prueba | AC-203, AC-207 y AC-308; detrás, AC-406 | Preview con base aislada, claves sandbox y la configuración de Bunny y Vercel Blob, registradas solo por nombre. |
| Criterios que la v1.0 no aprobó | Migración de compras sin vencimiento (N02, resto de AC-210); gracia, cadencia y canal (N03); ventana de devolución (N04, parte de AC-303); moneda de liquidación docente (N05); duración de reserva y pago tardío (N06, parte de AC-208); base de comisión y quién paga (N07, parte de AC-303 y AC-304); cambio significativo y retiro de lecciones (N08, parte de AC-401); retención y permisos del historial (N09, parte de AC-404); datos públicos de la constancia (N10, parte de AC-405); comprobar `lms_contact_identity_v1` antes de migrar (N11, AC-106); horario, categorías y responsables (N13, parte de AC-409); confirmar colas, guardia y viabilidad de RTO/RPO (N14, resto de AC-306 y AC-307); mínimo de accesibilidad (N15, parte de AC-406) | Una confirmación expresa de Dirección de producto, con fecha, en el [registro](PLAN-PRUEBAS-Y-DECISIONES.md#1-decisiones-que-determinan-la-implementación). |
| Alcance del lanzamiento y oferta | AC-407 y AC-410 | Decidir qué entra en el lanzamiento. AC-108 sigue esperando las reglas de conservación financiera que no cubren N04, N05 y N07. |

Cómo entregar cada acceso sin pegar secretos en el chat; basta con decirme el nombre de la variable y a qué entorno apunta:

- **Conexión de lectura (para repetir AC-001 a AC-003):** una réplica de lectura de Neon o un rol con solo `SELECT`, por cada base. Su URL va en una variable nueva de `.env.local`, que git ignora, nunca en `DATABASE_URL`, que leen la aplicación y las pruebas.
- **Copia restaurable (AC-004):** una rama de Neon creada desde producción en un punto anterior restaura sin tocar la original. Contiene datos reales, así que hace falta tu autorización y decidir quién la elimina al terminar.
- **Proveedores en modo prueba (AC-203, AC-207, AC-308):** en Preview, `QA_DATABASE_URL` aislada, `STRIPE_SECRET_KEY` y `STRIPE_WEBHOOK_SECRET` de prueba, `PREVIEW_EMAIL_ALLOWLIST` con destinatarios de prueba, Bunny (`BUNNY_STREAM_LIBRARY_ID`, `BUNNY_STREAM_TOKEN_KEY`) y Vercel Blob (`ACADEMIA_PRIVATE_BLOB_READ_WRITE_TOKEN`) de prueba y, para las suscripciones PayPal anteriores, sus variables en modo sandbox. Confírmame cuáles están puestas, sin valores.

La regla adoptada y lo que sigue cerrado están en la [consecuencia de la v1.0](PLAN-PRUEBAS-Y-DECISIONES.md#consecuencia-de-la-v10-para-el-backlog). El análisis del 1 de diciembre, anterior a esa respuesta, sigue en el [efecto de cada respuesta](PLAN-PRUEBAS-Y-DECISIONES.md#efecto-de-cada-respuesta-en-el-backlog).

N06 adopta el tope estricto, así que AC-208 hace falta. N07 adopta varios instructores, así que AC-408 hace falta. N08 no pide versión fija por alumno, así que AC-403 no hace falta salvo un pedido posterior. Las opciones de cola del [registro de AC-306](PLAN-PRUEBAS-Y-DECISIONES.md#30-de-noviembre-de-2026--ac-306) siguen sin confirmar.

## Grupo 0: preparación

| ID | Trabajo | Entrega verificable | Bloqueo |
|---|---|---|---|
| AC-001 | Comparar estado de rama, main y despliegue | Referencias exactas y diferencias de esquema; no publicar secretos | Acceso de lectura |
| AC-002 | Inventario de catálogos y métricas agregadas | Informe por entorno con columnas, índices, restricciones, tamaños y conteos | Confirmar destinos |
| AC-003 | Diagnóstico de relaciones y anomalías | Conteos, clasificación y reglas sugeridas por tabla; ninguna escritura | AC-002 |
| AC-004 | Restauración en copia aislada | Resultado de restauración, validación y tiempo | Copia y destino aislado |
| AC-005 | Matriz de políticas de producto | Decisiones N01–N15 con responsable o estado pendiente | Ninguno para preparar |

## Grupo 1: migraciones e integridad

| ID | Trabajo | Entrega verificable | Bloqueo |
|---|---|---|---|
| AC-101 | Diseñar historial y ejecutor de migración | Exclusión segura para cliente elegido, checksums y prueba de fallos | AC-002 |
| AC-102 | Producir línea base | Instalación limpia y comparación con copia representativa | AC-101 |
| AC-103 | Actualizar pruebas aisladas para usar migraciones | Suites inicializan el mismo esquema que la aplicación; limpieza verificada | AC-102 |
| AC-104 | Retirar DDL del arranque de forma gradual | Despliegue de dos versiones compatible; permisos separados probados | AC-103, AC-004 |
| AC-105 | Corregir sección/curso/lección | Inventario, reparación y restricción con pruebas de consistencia | AC-003, AC-101 |
| AC-106 | Diseñar correspondencia persona-contacto | Mapa verificado y cola de ambigüedades, sin uniones por correo automáticas | AC-003. N11 registrada. Antes de migrar, comprobar `lms_contact_identity_v1` en producción |
| AC-107 | Limpiar matrícula y progreso | Conteos antes/después, duplicados resueltos y condiciones de identidad validadas | AC-106 |
| AC-108 | Revisar FKs de actores y finanzas | Reglas de conservación y validación progresiva, sin cascada destructiva | AC-003, decisiones financieras |

## Grupo 2: acceso y comercio

| ID | Trabajo | Entrega verificable | Bloqueo |
|---|---|---|---|
| AC-201 | Inventariar decisiones de autorización | Tabla de rutas y acciones con política aplicada | Ninguno |
| AC-202 | Unificar o adaptar política de lectura | Pruebas por rol, estado y ruta; conservar excepciones manuales existentes | AC-201. N01–N04 registradas. No cambiar compras históricas hasta la migración de N02 |
| AC-203 | Comparar y probar recursos privados | Pruebas de autorización de aplicación y configuración de proveedor | Entorno aislado |
| AC-204 | Mapear IDs y estados de Stripe/PayPal/transferencia | Diagrama de flujo, claves y pasos de recuperación | Ninguno |
| AC-205 | Pruebas de fallos y solicitudes paralelas | Una venta y concesión por derecho; recuperación desde cada punto | AC-204 |
| AC-206 | Probar suscripciones | Alta, renovación, `past_due`, vencimiento, cancelación y eventos inversos | AC-204, proveedores simulados |
| AC-207 | Probar compra/devolución sandbox | Evidencia por proveedor en modo prueba; errores y diferencias rastreables | AC-205, credenciales sandbox |
| AC-208 | Diseñar reservas de cupón | Reserva atómica, confirmación al pagar y liberación al expirar o cancelar. Solo cursos | N06 registrada. Faltan la duración de la reserva y el pago tardío sin cupo |
| AC-209 | Conciliación con continuación | Cursores, resumen por ventana, reanudación y casos en revisión | AC-204 |
| AC-210 | Validar derechos independientes | Devolución de una fuente no afecta otra concesión legítima. La vigencia de 12 meses es trabajo aparte | AC-202. N01 y N04 registradas. N02 y la gracia de N03 siguen abiertas |

## Grupo 3: finanzas y operación

| ID | Trabajo | Entrega verificable | Bloqueo |
|---|---|---|---|
| AC-301 | Inventario de monedas y equivalencias | Informe de importes por moneda y proveedor, sin modificaciones | AC-002 |
| AC-302 | Conciliar historia y liquidaciones | Propuesta antes/después por caso, separación de diferencias inciertas | AC-301, acceso al proveedor |
| AC-303 | Diseñar movimientos y ajustes | Contrato de datos y pruebas de devolución parcial, total, disputa y cierre | N04, N05 y N07 registradas. Faltan la ventana de devolución y la base de la comisión |
| AC-304 | Probar cálculo y pago a docentes | Reejecución y respuesta incierta sin transferencia duplicada | AC-303 |
| AC-305 | Inventariar todos los ejecutores de colas | Mapa de cron, panel y acciones con controles existentes | Ninguno |
| AC-306 | Comprobar recuperación de colas | Fallo confirmado e incierto tratados de forma diferente; prueba del estado actual | AC-305 |
| AC-307 | Tablero y alertas de operación | Eventos, umbrales, propietario y guía de respuesta acordados | AC-204, AC-305. N14 registrada en objetivos. Faltan responsables, guardia, umbrales y confirmar las colas |
| AC-308 | Simulacro de recuperación | Se recupera una compra interrumpida y se resuelve un pago incierto ficticios | AC-205, AC-306 |

## Grupo 4: aprendizaje y marketplace

| ID | Trabajo | Entrega verificable | Bloqueo |
|---|---|---|---|
| AC-401 | Definir reglas de evolución de curso | Matriz de cambios y efectos en progreso y certificados | N08 y N10 registradas. Falta qué es un cambio significativo y cómo se retira una lección |
| AC-402 | Protección de publicación concurrente | Conflicto visible y pruebas de progreso | AC-105, AC-401 |
| AC-403 | Diseñar versiones académicas | No hace falta para la v1.0: N08 no pide una versión fija por alumno | Solo si producto lo pide después |
| AC-404 | Diseñar historial de tareas/cuestionarios | Umbral del 80 %, intentos, historial y cursos sin evaluación; no inventar historia ausente | N09 registrada. AC-403 no aplica. Faltan retención y permisos del historial |
| AC-405 | Validar constancias | Emisión, QR, reemisión, revocación con motivo y validez aunque venza el acceso | N10 registrada. Faltan los datos públicos y el enlace de una constancia reemplazada |
| AC-406 | Plan de medios y subtítulos | Español primero, textos separables, subtítulos editables y avance hacia WCAG 2.2 AA. Otros idiomas no retrasan el lanzamiento | N15 registrada, AC-203. Falta el mínimo de accesibilidad antes de publicar |
| AC-407 | Catálogo estructurado | Campos, filtros y paginación con métricas reales | Decisión de oferta |
| AC-408 | Modelo de colaboradores y reparto | Varios instructores, reparto guardado al vender y panel docente. Las membresías no se reparten solas | N07 registrada, AC-303. Faltan la base de la comisión y quién paga |
| AC-409 | Casos de soporte y moderación | Casos, moderación, apelaciones y respuesta humana en 24 horas hábiles. El compromiso es de respuesta, no de resolución | N13 registrada. Faltan horario hábil, categorías y responsables |
| AC-410 | Preparación de lanzamiento | Evidencia por rol, proveedor y recuperación con excepciones registradas | Paquetes exigidos por alcance |

## Plantilla de tarea

- **ID y problema:**
- **Situación reproducida y revisión:**
- **Resultado esperado:**
- **Archivos/tablas/rutas:**
- **Dependencias y decisiones:**
- **Plan de compatibilidad y migración:**
- **Pruebas y resultados:**
- **Despliegue, observación y recuperación:**
- **Datos históricos afectados:**
- **Responsable y evidencia:**

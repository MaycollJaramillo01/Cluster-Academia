# Plan maestro de implementación para Codex

## 0. Contrato de ejecución

**Objetivo:** convertir Cluster Academia en una plataforma de cursos confiable y ampliable, priorizando integridad de datos, control de acceso, pagos y operación antes de ampliar el marketplace. La comparación con Udemy es una dirección de producto, no evidencia de que deban copiarse todas sus funciones.

**Referencia de este documento:** repositorio `Cluster-Academia`, revisión `1472736` de `main`, inspeccionada el 30 de noviembre de 2026. Es una fotografía, no una garantía de que producción use ese commit. Al iniciar cada tarea, comprobar la revisión real, el estado del árbol y el destino antes de actuar.

**Alcance:** este documento es un plan de trabajo, no una afirmación de que las tareas estén hechas. Distinguir siempre: implementado en código; probado en base aislada; probado en sandbox; configurado y verificado en producción. No trasladar automáticamente un resultado de un entorno a otro.

**Documentos complementarios:** [análisis y esquema](ANALISIS-BASE-DATOS-ACADEMIA.md), [correcciones históricas](PLAN-CORRECCIONES-BACKEND.md), [backlog y sus IDs AC](BACKLOG-IMPLEMENTACION-ACADEMIA.md), [migraciones e identidad](PLAN-MIGRACIONES-IDENTIDAD.md), [pagos y conciliación](PLAN-PAGOS-CONCILIACION.md), [aprendizaje y marketplace](PLAN-APRENDIZAJE-MARKETPLACE.md), [contratos propuestos](CONTRATOS-DATOS-ACADEMIA.md) y [registro de decisiones y pruebas](PLAN-PRUEBAS-Y-DECISIONES.md). Si este plan y otro documento discrepan sobre el estado, verificar código, configuración y evidencia, y actualizar ambos; no asumir que un documento antiguo describe el sistema actual.

### Reglas para cada sesión de Codex

1. Leer las instrucciones aplicables del usuario y `AGENTS.md`. Inspeccionar `git status --short --branch`, `git log -1 --oneline` y diferencias contra `origin/main`. No borrar ni sobrescribir cambios ajenos.
2. Usar el grafo de código del proyecto para localizar funciones y llamadas antes de búsquedas de archivos; si el grafo está desactualizado, reindexar o corroborar con código actual. Comprobar que archivos y líneas citados aquí sigan siendo válidos.
3. Elegir el primer paquete pendiente cuyas dependencias estén satisfechas. Antes de editar, leer la implementación y las pruebas existentes. Si una tarea ya está implementada, comprobar sus criterios, registrar evidencia y seguir; no duplicar funcionalidad.
4. Entregar cambios pequeños y revisables. Si una decisión comercial es indispensable y no se puede inferir, dejar esa parte bloqueada con las opciones y continuar el trabajo independiente. No inventar reglas de acceso, moneda o devolución.
5. Para cada cambio, registrar revisión, entorno, archivos, migración, comando, resultado y riesgos. Una prueba omitida, un mock y un sandbox deben identificarse como tales.
6. Trabajar con datos ficticios y servicios simulados o sandbox para pruebas. No imprimir credenciales, URL de conexión, datos personales, identificadores de pago reales ni payloads sensibles en logs o commits.
7. Respetar el alcance autorizado. Restauraciones, migración de datos reales, cambio de webhooks, activación de cron o transferencias son operaciones distintas del trabajo local: preparar destino, efectos, verificación y recuperación y seguir las instrucciones aplicables para la intervención concreta.
8. Si el usuario pide sincronizar con `main`, verificar remoto y divergencias, incorporar únicamente los cambios pertinentes, ejecutar las comprobaciones exigidas y usar un commit en español. Nunca forzar `push` ni sobrescribir historial remoto.

### Semáforo y dependencias

| Estado | Uso | Regla para avanzar |
|---|---|---|
| Pendiente | No existe evidencia suficiente. | Implementar o comprobar; no interpretar una casilla antigua como prueba actual. |
| En curso | Hay trabajo local incompleto. | Registrar qué falta y conservar cambios. |
| Bloqueado | Falta una decisión, acceso o condición externa específica. | Continuar tareas independientes; explicar el bloqueo exacto. |
| Verificado | Pasaron los criterios indicados en un entorno y revisión identificados. | Conservar evidencia; no extrapolar a otros entornos. |
| Desplegado | La versión y configuración fueron verificadas en el destino. | Registrar destino, fecha y controles posteriores. |

**Ruta crítica:** 1) inventario y respaldo → 2) migraciones e integridad → 3) autorización → 4) pagos y acceso → 5) conciliación, colas y operación → 6) aprendizaje y marketplace → 7) validación de lanzamiento. El diseño de paquetes posteriores puede adelantarse, pero no debe imponerse una migración basada en decisiones no adoptadas. Los IDs AC remiten al backlog; su estado no cambia solo por figurar aquí.

## 1. Preparación y pruebas: AC-001 a AC-005

### 1.1 Diagnóstico del repositorio

**Leer:** [package.json](../package.json), [workflow de CI](../.github/workflows/ci.yml), [ejecutor aislado](../scripts/check-lms-isolated.cjs), [esquema y conexión](../src/lib/crm/db.ts), [correcciones históricas](PLAN-CORRECCIONES-BACKEND.md).

**Ejecutar desde la raíz, sin modificar datos:**

```powershell
git status --short --branch
git log -1 --oneline
git fetch origin
git log --oneline --left-right origin/main...HEAD
git diff --stat
```

Inspeccionar también cambios preparados con `git diff --cached --stat`. Identificar cambios ajenos y no incluirlos por defecto en un commit. Si `main` remoto avanzó, integrar sin reescribir historia y resolver conflictos solo después de entender ambos lados.

### 1.2 Aislamiento de la base de prueba

El script `npm run test:lms` llama a `scripts/check-lms-isolated.cjs`: crea y elimina esquemas `lms_test_*` en la base indicada por **`DATABASE_URL`**. El workflow de CI asigna el secreto `LMS_TEST_DATABASE_URL` a `DATABASE_URL`; ejecutar el script localmente no establece automáticamente esa separación. Que los esquemas sean temporales **no convierte una base de producción en una base de pruebas**.

1. Seleccionar una base o rama de base dedicada y verificar su identidad por el panel o la conexión, sin mostrar la URL ni la contraseña. Confirmar que no es el destino de producción ni comparte datos reales que se vayan a modificar.
2. Comprobar que `DATABASE_URL` del proceso apunta al destino de prueba. No ejecutar si el destino es desconocido. Usar únicamente credenciales y permisos apropiados para ese entorno.
3. Con la conexión aislada verificada, ejecutar `npx tsc --noEmit` y `npm run test:lms`. El segundo comando necesita acceso a PostgreSQL y crea/elimina esquemas.
4. Para seleccionar una suite, usar `npm run test:lms -- check-finance-regressions.ts` o el nombre de un archivo existente bajo `scripts/`. Al cerrar una tarea de servidor, volver a ejecutar la suite completa si el entorno está disponible.
5. Comprobar mediante consulta de catálogo en la **base de prueba identificada** que no quedaron esquemas de la ejecución. Si hubo interrupción, investigar antes de retirar cualquier esquema: verificar nombre, propiedad, destino absoluto y ausencia de trabajos activos. No eliminar esquemas desconocidos.

**Criterio de cierre:** revisión, tipo de base, suite, resultado y limpieza registrados. Si no hay base aislada o credenciales, marcar la prueba como no ejecutada; no cambiar la URL a producción para desbloquearla.

### 1.3 Inventario de datos y recuperación

**Leer:** [diagnóstico-integridad.sql](diagnostico-integridad.sql), [migraciones e identidad](PLAN-MIGRACIONES-IDENTIDAD.md). El diagnóstico contiene consultas de lectura y conteos; verificar que las tablas/columnas existan en el entorno concreto antes de ejecutarlo.

1. Registrar nombre lógico de cada entorno, commit o despliegue identificado, proveedor/modo y responsable, sin valores de secretos.
2. En una conexión de lectura confirmada, inventariar versión de PostgreSQL, tablas, columnas, índices, claves, restricciones, extensiones y conteos agregados. Comparar con `STATEMENTS` y sus `ALTER TABLE` en `db.ts`; anotar divergencias sin copiar filas personales al informe.
3. Ejecutar el diagnóstico de integridad únicamente en el destino identificado y registrar conteos por relación. Añadir conteos de matrícula y progreso con persona, contacto, ambas o ninguna identidad; detectar lecciones asociadas a sección de otro curso. El resultado es una lista de casos a investigar, no autorización para eliminarlos.
4. En entorno aislado, restaurar una copia autorizada o una copia sintética representativa; comparar conteos, relaciones y un recorrido académico/financiero. Registrar punto de recuperación, tiempo y limitaciones; no sobrescribir una base existente.
5. Mantener pendientes las decisiones N01–N15 de [pruebas y decisiones](PLAN-PRUEBAS-Y-DECISIONES.md), señalando el trabajo que no depende de ellas.

**Criterio de cierre:** inventario con fecha y revisión, diagnóstico por conteos y restauración comprobada. Si alguna condición no se puede verificar, indicar exactamente cuál; el trabajo de lectura y diseño independiente puede continuar.

## 2. Migraciones e integridad: AC-101 a AC-108

### 2.1 Estado que hay que conservar

En la revisión de referencia, `crm()` llama a `ensureSchema()`; `migrate()` ejecuta `STATEMENTS` y en `NODE_ENV=production` también llama a migraciones de moneda y matrículas. El ejecutor aislado extrae `STATEMENTS` del código fuente. Esto debe verificarse de nuevo antes de mover archivos.

### 2.2 Entrega M1: línea base y ejecutor

**Puntos iniciales:** [db.ts](../src/lib/crm/db.ts), [lms-enrollment.ts](../src/lib/crm/lms-enrollment.ts), [ejecutor de pruebas](../scripts/check-lms-isolated.cjs), [workflow CI](../.github/workflows/ci.yml).

1. Construir una lista ordenada de DDL, inserciones iniciales y migraciones de datos ejecutadas hoy; clasificar cuáles son seguras de repetir y cuáles dependen de `NODE_ENV`. No ejecutar las de datos contra una base real durante el inventario.
2. Diseñar archivos de migración inmutables y una tabla de historial con identificador, checksum, fecha y estado verificable. Definir línea base tanto para base vacía como para base existente. La línea base de una instalación existente se marca solo después de contrastar estructura y datos necesarios.
3. Implementar ejecutor separado del arranque con exclusión y registro de aplicación. La garantía de bloqueo debe corresponder a la conexión real: una sesión HTTP sin afinidad no permite suponer que un bloqueo de sesión cubre consultas posteriores. Para operaciones transaccionales, probar bloqueo y escrituras en la misma transacción; para pasos no transaccionales, diseñar recuperación y exclusión explícitas.
4. Cambiar el ejecutor aislado para crear el esquema mediante las mismas migraciones que se desplegarían. Mantener compatibilidad durante la transición y evitar ejecutar a la vez dos caminos que alteren la estructura sin coordinación.
5. Con base aislada, comparar catálogo desde cero con catálogo actualizado desde una versión anterior representativa. Probar repetición, checksum modificado, dos ejecutores y fallo intermedio. Registrar qué pasa con pasos que no admiten transacción.
6. Solo después de validar el corte, retirar DDL del arranque y comprobar que el rol de aplicación puede operar sin permisos de creación/alteración. Preparar reversión de código y compatibilidad de datos; una reversión del código no revierte escrituras posteriores.

**Cierre M1:** catálogo equivalente en ambos caminos, pruebas de concurrencia y fallo superadas, prueba aislada usando el esquema nuevo y procedimiento de despliegue documentado.

### 2.3 Entrega M2: relaciones y datos existentes

1. Por cada relación, registrar: tabla/columna de origen, entidad destino, posibilidad de `NULL`, conteo de huérfanos, duplicados y política de baja. Prioridad: `lms_lessons.course_id/section_id`; `lms_enrollments.person_id/contact_id`; `lms_progress.person_id/contact_id`; docentes, ventas y suscripciones.
2. Revisar casos ambiguos en copia: sección de otro curso, registros con ambas identidades, sin identidad o con varias correspondencias. No fusionar cuentas solo por correo ni borrar progreso/ventas automáticamente.
3. Preparar corrección por lotes idempotente con conteos antes/después y reporte de excepciones. No añadir una FK financiera hasta definir qué pasa si se desactiva o elimina una persona.
4. En copia, añadir restricciones en orden compatible con el tamaño y los bloqueos medidos; considerar validación posterior y, si aplica, índices concurrentes fuera de transacción con procedimiento de recuperación.
5. Añadir pruebas de escritura inválida y conservación: sección ajena se rechaza; matrícula válida existente se conserva; borrar o desactivar un actor no destruye historia económica salvo política explícita.

**Cierre M2:** cero anomalías sin clasificar dentro del alcance de cada restricción; correcciones revisables, FK/índices aplicados y validados en copia; plan separado para cualquier intervención sobre datos reales.

## 3. Identidad y autorización: AC-201 a AC-203 y AC-210

**Puntos iniciales:** [data.ts](../src/lib/valux/data.ts), [lesson-progress.ts](../src/lib/valux/lesson-progress.ts), [course-access.ts](../src/lib/crm/course-access.ts), [solicitudes de acceso](../src/lib/crm/course-access-requests.ts), rutas de academia y descargas que el grafo identifique. La función `canReadCourse` no demuestra por sí sola que todas las rutas la utilicen.

1. Crear una matriz de filas: anónimo; alumno activo/inactivo; curso gratuito; compra válida/reembolsada; suscripción vigente/vencida/`past_due`; acceso manual; alumno pausado; docente propietario/ajeno; administrador. Columnas: catálogo, página de curso, lección, recurso, video, pregunta, reseña, tarea y certificado.
2. Para cada celda, anotar política **actual** y código que decide. Si existe desacuerdo entre dos rutas, reproducir con prueba antes de cambiar permisos. Mantener el comportamiento vigente mientras una política de negocio esté sin decidir.
3. Extraer o reutilizar una decisión de acceso común sin eliminar verificaciones específicas de edición, publicación y posesión de recursos. La denegación debe ser consistente tanto en página como en acción/API invocada directamente.
4. Probar fuentes independientes: suspender un derecho no debe eliminar otro válido ni borrar progreso. En `past_due` conservar la política documentada: el fallo no amplía el periodo pagado; contrastarla con código actual y pruebas.
5. Probar cambios entre consulta y escritura cuando la operación lo requiera, acceso a archivos privados y comportamiento de URL firmadas ya emitidas. Comprobar protección del proveedor por separado del control de aplicación.

**Pruebas iniciales:** `check-lms-security.ts`, `check-lms-access-delivery.ts`, `check-lms-student.ts`, `check-lms-certificates.ts`; agregar casos específicos faltantes, no duplicar suites sin propósito. **Cierre:** matriz completa para rutas afectadas, resultados por rol y ninguna modificación de política sin decisión registrada.

## 4. Pagos, suscripciones y accesos: AC-204 a AC-210

### 4.1 Mapear antes de cambiar

**Puntos iniciales:** [acciones de academia](../src/lib/valux/actions.ts), [fulfill.ts](../src/lib/valux/fulfill.ts), [stripe.ts](../src/lib/valux/stripe.ts), [paypal.ts](../src/lib/valux/paypal.ts), [transfer-fulfillment.ts](../src/lib/valux/transfer-fulfillment.ts), [subscription-sync.ts](../src/lib/valux/subscription-sync.ts), [order-payment.ts](../src/lib/crm/order-payment.ts). Localizar rutas webhook y consumidores con el grafo. Distinguir `orders` del CRM de `valux_sales` y `valux_intents` antes de proponer una unión.

Para Stripe, PayPal y transferencia que estén realmente habilitados, registrar: creación; IDs de evento, sesión, pago, factura y reembolso; validación de modo/importe/moneda; escritura local; concesión; reintento; devolución; conciliación. No tratar nombres históricos como `paypal_order_id` como prueba de que todos los IDs tienen la misma semántica.

### 4.2 Pruebas e implementación por caso

| Caso | Preparación | Verificar en la base aislada |
|---|---|---|
| Dos confirmaciones de un mismo pago | Ejecutar handlers concurrentemente con el mismo ID sintético. | Una venta y una aplicación de cada derecho correspondiente; dos respuestas no producen dos efectos. |
| Fallo tras validar pago | Interrumpir antes de registrar o aplicar el siguiente efecto; reintentar. | Operación recuperable, sin segundo cobro y con diferencia visible mientras está incompleta. |
| Evento duplicado/inverso/tardío | Enviar secuencias sintéticas al handler. | Estado final coherente o revisión explícita; no marcar aplicado antes de completar el efecto. |
| Firma, modo, importe o moneda incorrectos | Respuestas de proveedor simuladas y payload firmado/inválido. | No conceder acceso; registrar error sin datos sensibles. |
| Reembolso con otro derecho activo | Crear compra y suscripción válidas; reembolsar una fuente. | Aplicar política acordada sin retirar el derecho independiente. |
| Renovación, fallo, cancelación | Simular eventos con distintas fechas y orden. | Periodo pagado y estado de acceso se ajustan a la política documentada; no ampliar por fallo. |
| Transferencia aprobada dos veces | Solicitudes paralelas con referencia de prueba. | Una aprobación económica y un acceso; duplicado o incertidumbre visibles. |
| Último cupón | Dos compras concurrentes y pago tardío. | Mantener el límite orientativo vigente, o el límite estricto solo si se ha decidido e implementado reserva. |

**Pruebas existentes para revisar:** `check-finance-regressions.ts`, `check-subscription-sync.ts`, `check-lms-cierre.ts`, `check-phase4-regressions.ts`. Las pruebas simuladas no sustituyen la validación sandbox.

### 4.3 Sandbox y conciliación

1. Confirmar modo de prueba, base aislada, webhook y destinatarios de prueba; registrar solo nombres de configuración y estado, nunca valores.
2. Ejecutar compra, repetición de evento, cancelación/renovación y devolución disponibles en cada proveedor ofrecido; conciliar ID de proveedor con intención, venta y derecho.
3. Verificar que la conciliación continúe tras múltiples páginas e interrupciones. Si existe un límite por ejecución, guardar continuación o mostrar ventana no revisada; no declarar una conciliación completa cuando no se haya agotado.
4. Clasificar diferencias: pago sin intención; intención sin pago; pago sin venta; venta sin acceso; acceso sin fuente válida; devolución pendiente; suscripción desactualizada. Auto-reparar solo casos con reglas seguras e idempotentes; los demás van a revisión.

**Cierre:** cada escenario tiene resultado por entorno y evidencia; discrepancias o pruebas sin proveedor permanecen abiertas. Nunca afirmar que una integración de producción está verificada solo porque pasó con mocks o sandbox.

## 5. Finanzas y liquidaciones: AC-301 a AC-304

**Puntos iniciales:** `computePayouts` en [fulfill.ts](../src/lib/valux/fulfill.ts); `markPayout`, `reconcilePayout` y recuperación en [acciones](../src/lib/valux/actions.ts); [money.ts](../src/lib/valux/money.ts); [paypal.ts](../src/lib/valux/paypal.ts). La validación de periodos incorporada en `41dd9a8` ya dispone de prueba de regresión: preservarla y comprobar que continúa en la revisión de trabajo.

1. Inventariar importes y monedas por proveedor, periodo y docente mediante datos agregados. No mezclar monedas, recalcular conversiones históricas ni modificar registros al inventariar.
2. Reproducir cálculo del periodo, repetición, cambios después de cierre, saldo negativo, reembolso parcial y respuesta incierta de desembolso. Usar identificadores ficticios y proveedor simulado.
3. Antes de introducir movimientos o ajustes, documentar reglas de comisión, redondeo, devolución y responsabilidad posterior al pago. Modelar importes en unidades menores y conservar moneda y condiciones históricas.
4. Comprobar que una liquidación cerrada no cambia silenciosamente; si se necesita corrección, asociar un ajuste trazable. Ante respuesta incierta, consultar o recuperar con la identidad original del proveedor; no reenviar ciegamente.
5. Para historia real, generar informe de diferencias antes/después y plan de reconciliación; ensayar en copia y conservar respaldo verificable. La reparación real es un paso separado.

**Cierre:** el importe de cada liquidación de prueba se explica desde sus movimientos, periodo y moneda hasta el desembolso; las diferencias históricas reales quedan conciliadas o clasificadas como pendientes.

## 6. Colas, cron y observabilidad: AC-305 a AC-308

**Puntos iniciales:** [automations.ts](../src/lib/crm/automations.ts), tablas `automation_jobs`, `automation_deliveries`, `campaign_sends`, `academia_mail_queue` en [db.ts](../src/lib/crm/db.ts), rutas cron localizadas por el grafo, `check-delivery-queues.ts` y `check-cron-isolation.ts`.

1. Enumerar todos los puntos que ejecutan o encolan trabajo: cron, panel, acciones y webhooks. Registrar qué controla cada variable de activación, sin cambiarla.
2. Comprobar el código actual y el plan histórico: ya existen estados de revisión para resultados inciertos en varios envíos. No reemplazar ese comportamiento con reenvío automático.
3. Para cada cola probar: dos ejecutores, proceso caído tras reservar, fallo confirmado, proveedor que acepta pero corta la respuesta, reintento y operación manual de revisión. Registrar identificador de operación, estado, intentos y tiempo sin incluir contenido sensible.
4. Especificar alertas accionables para pagos sin acceso, conciliaciones atrasadas, suscripciones pendientes, trabajos en revisión y errores de cron. Cada alerta debe indicar consulta de diagnóstico, responsable y forma de resolver.
5. Ensayar un incidente con compra sintética interrumpida y otro con desembolso de respuesta incierta. No habilitar el cron compartido antes de inventariar todos los procesos que activa.

**Cierre:** un fallo recuperable se reanuda sin duplicar efectos y uno incierto se muestra para resolución segura; existe evidencia de detección y recuperación.

## 7. Aprendizaje y contenido: AC-401 a AC-406

**Puntos iniciales:** [mission.ts](../src/lib/valux/mission.ts), [assignment-actions.ts](../src/lib/valux/assignment-actions.ts), [lesson-progress.ts](../src/lib/valux/lesson-progress.ts), [certificate-actions.ts](../src/lib/valux/certificate-actions.ts), y funciones de edición/publicación localizadas por el grafo.

1. Crear matriz de cambios: editar texto/video, añadir, mover o retirar lección, cambiar preguntas y publicar borrador. Por fila registrar efecto esperado sobre alumno nuevo, alumno en curso, progreso, intento y certificado.
2. Probar publicación concurrente y curso/sección inconsistentes. Mantener los IDs o equivalencias necesarias para preservar el progreso; detectar conflictos de edición en vez de sobrescribir.
3. Si se decide versionado académico, diseñar versiones publicadas y un lector compatible con contenido anterior. Migrar misiones solo si el parser produce una conversión inequívoca; casos inválidos quedan en revisión. No fabricar respuestas históricas ausentes.
4. Si se necesita historial de tareas, separar intentos y revisiones manteniendo la vista vigente; probar doble envío, docente ajeno y lección sin acceso.
5. Documentar reglas para emitir y verificar constancias, reemisión y revocación si se adoptan. Probar solicitudes simultáneas y preservación de instantáneas existentes.
6. Inventariar videos/archivos, subtítulos y controles de acceso de cada proveedor; probar reproducción autorizada y rechazo, sin incluir enlaces privados en informes.

**Cierre:** un alumno puede consumir, evaluar y completar conforme a la política documentada; cambios de contenido no destruyen evidencia; capacidades no acordadas permanecen propuestas.

## 8. Marketplace y lanzamiento: AC-407 a AC-410

1. Definir campos y estados del catálogo: título, objetivos, idioma, nivel, autor, precio, moneda y publicación. Probar que un curso retirado no se presenta como comprable y que filtros/paginación tienen orden estable.
2. Si se decide coautoría, definir roles por curso, vigencia, reparto económico y tratamiento de ventas antiguas antes de agregar tablas o restricciones.
3. Definir flujo de soporte, moderación y apelación con permisos y auditoría. No copiar datos sensibles de pago al sistema de tickets.
4. Medir rendimiento con consultas y volumen representativos; agregar índices o infraestructura según resultados, no por anticipación. Definir idiomas, subtítulos y accesibilidad acordados.
5. Preparar evidencia de lanzamiento: versión, migración, base/destino identificados, copia restaurada, roles, compra y devolución sandbox, recursos, colas, monitoreo, responsables, ventana y retroceso. Verificar configuración del destino real por separado.

**Cierre:** todos los recorridos incluidos en el lanzamiento tienen pruebas y dueño; excepciones, límites y pendientes están documentados. No etiquetar la plataforma como equivalente a Udemy sin definir alcance y métricas.

## 9. Registro obligatorio al cerrar una entrega

Actualizar el backlog y el [registro de pruebas](PLAN-PRUEBAS-Y-DECISIONES.md) con:

```text
ID y alcance:
Revisión inicial y final:
Archivos y entidades afectadas:
Comportamiento anterior y nuevo:
Migración y compatibilidad:
Entorno y tipo de datos, sin secretos:
Comandos, suites y resultado:
Casos no probados y motivo:
Riesgos, recuperación y responsable:
Estado: pendiente | en curso | bloqueado | verificado | desplegado
```

Para cambios de servidor ejecutar `npx tsc --noEmit`, pruebas relevantes y, cuando exista base aislada verificada, `npm run test:lms`. Para solo documentación, comprobar enlaces y `git diff --check`. Ejecutar build, lint o pruebas de interfaz cuando el alcance y las instrucciones del proyecto lo requieran; no afirmar que pasaron si no se ejecutaron. `CI` puede omitir la suite LMS si falta el secreto de base de prueba, por lo que se debe comprobar el contenido del resultado y no solo el color verde.

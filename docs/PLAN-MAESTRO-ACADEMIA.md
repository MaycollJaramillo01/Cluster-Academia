# Plan maestro de implementación de Cluster Academia

Fecha de referencia: 30 de noviembre de 2026. Código local: `41dd9a8`, rama `codex/validar-periodos-liquidacion`. Este plan complementa [el análisis de la base](ANALISIS-BASE-DATOS-ACADEMIA.md) y [el plan de correcciones existente](PLAN-CORRECCIONES-BACKEND.md). No modifica ni reemplaza lo ya implementado. Los nombres de fases siguientes son nuevos y no implican que las fases históricas estén incompletas o se hayan repetido.

Documentos de trabajo: [backlog ejecutable](BACKLOG-IMPLEMENTACION-ACADEMIA.md), [contratos de datos y eventos](CONTRATOS-DATOS-ACADEMIA.md), [migraciones e identidad](PLAN-MIGRACIONES-IDENTIDAD.md), [pagos y conciliación](PLAN-PAGOS-CONCILIACION.md), [aprendizaje y marketplace](PLAN-APRENDIZAJE-MARKETPLACE.md), y [pruebas y decisiones](PLAN-PRUEBAS-Y-DECISIONES.md).

## Uso y alcance

El objetivo es construir una plataforma educativa confiable y luego ampliarla según el modelo comercial. Los resultados se registran por versión y entorno. Un elemento propuesto no cuenta como entregado hasta que tenga evidencia de pruebas y despliegue; una tarea previa marcada como terminada debe conservarse salvo evidencia nueva.

Clasificación: **P0** protege dinero, datos o acceso; **P1** permite operar y recuperar fallos; **P2** mejora aprendizaje, marketplace y crecimiento. Las dependencias son técnicas, no fechas prometidas. Las estimaciones requieren inventario real y capacidad del equipo.

| Paquete | Prioridad | Entrega | Depende de |
|---|---|---|---|
| A. Línea base y recuperación | P0 | Inventario de entornos, restauración ensayada y estado de integridad | Acceso de lectura y copia aislada |
| B. Migraciones e integridad | P0 | Migraciones versionadas y restricciones progresivas | A y decisiones de conservación |
| C. Identidad y autorización | P0 | Política común de acceso y trazabilidad de concesiones | A; B para restricciones nuevas |
| D. Pagos, acceso y conciliación | P0 | Pruebas de pasarela y recuperación verificables | A, C y credenciales sandbox |
| E. Finanzas y liquidaciones | P1 | Movimientos auditables y conciliación histórica | D y reglas comerciales |
| F. Trabajos y observabilidad | P1 | Recuperación, alertas y operación de incidentes | A; coordinación con D y E |
| G. Aprendizaje y contenido | P2 | Evolución segura de versiones, evaluaciones y certificados | C y decisiones académicas |
| H. Marketplace y crecimiento | P2 | Docentes, descubrimiento, accesibilidad y soporte | D, E, G y decisiones comerciales |
| I. Preparación de lanzamiento | P0 para lanzamiento | Evidencia integral y procedimiento de corte/reversión | Paquetes necesarios para el alcance del lanzamiento |

Los paquetes de producto G y H se pueden diseñar mientras se ejecutan los de seguridad; sus migraciones y despliegue no deben adelantarse a sus dependencias. Las decisiones sobre producción son intervenciones concretas y se ejecutan conforme al procedimiento operativo vigente.

## A. Línea base y recuperación

- **A1. Entornos y propietarios.** Documentar por entorno la revisión de código, destino lógico de base, versión de PostgreSQL, modo de proveedores y responsable. Nunca registrar secretos o cadenas de conexión. Confirmar el origen real del historial y el destino que consume cada aplicación.
- **A2. Catálogo y salud.** Inventariar tablas, columnas, tipos, restricciones, índices, roles, extensiones y tamaños; comparar con el esquema declarado. Ejecutar [diagnóstico de integridad](diagnostico-integridad.sql) solo tras verificar el destino y los permisos. Guardar conteos agregados y anomalías, sin datos personales.
- **A3. Recuperación.** Determinar respaldo y punto de recuperación disponibles, restaurar en entorno aislado, verificar relaciones y leer un recorrido académico y financiero de ejemplo. Registrar objetivo de pérdida y recuperación acordados, tiempo medido y responsable.
- **A4. Pruebas.** Identificar la base aislada de prueba y las suites, verificar que no apunten a datos reales, y confirmar limpieza de esquemas de ensayo.
- **Aceptación:** inventario con fecha y versión, diferencias clasificadas, restauración demostrada y tareas de corrección con responsable. Si una verificación no es posible, se registra explícitamente.

## B. Migraciones e integridad

El detalle técnico está en [migraciones e identidad](PLAN-MIGRACIONES-IDENTIDAD.md).

- **B1.** Crear línea base reproducible para instalaciones nuevas y existentes; comparar resultados estructurales. No marcar una migración como aplicada sin inspeccionar su contenido real.
- **B2.** Ejecutar migraciones desde un proceso separado del arranque, con exclusión entre ejecutores, auditoría y controles de compatibilidad de versiones. Mantener temporalmente compatibilidad con el mecanismo existente hasta demostrar el corte.
- **B3.** Corregir huérfanos y duplicados con reglas aprobadas; añadir y validar restricciones por lotes. Priorizar curso/sección/lección, persona/matrícula/progreso y referencias monetarias, según diagnóstico.
- **B4.** Probar instalación nueva, actualización desde una copia representativa, repetición, fallos intermedios, dos ejecutores y retroceso compatible. Examinar roles y reducir DDL en el usuario de aplicación una vez realizado el corte.
- **Aceptación:** misma estructura esperada en instalaciones nueva y actualizada; datos reconciliados; pipeline y procedimiento de recuperación documentados.

## C. Identidad y autorización

- **C1.** Inventariar rutas y acciones de alumno, docente y administrador; contrastar decisiones de `canReadCourse` y permisos específicos por recurso.
- **C2.** Definir una política única y comprobable para curso gratis, compra, membresía, docente, administrador, cuenta inactiva y pausa. Mantener la política actual de accesos manuales mientras no exista decisión para cambiarla.
- **C3.** Diseñar enlace verificable entre `contacts` y `valux_people`; no fusionar por similitud de nombres o correo sin un proceso de confianza. Conservar origen y un mapa de equivalencias auditable.
- **C4.** Reproducir la matriz de permisos contra páginas, acciones, API, descargas y certificados. Revisar concurrencia entre revocación y obtención de recurso; para archivos ya entregados considerar límites del proveedor.
- **Aceptación:** cada caso de la matriz tiene resultado esperado y prueba; compra o membresía revocada afecta rutas pertinentes sin borrar progreso.

## D. Pagos y acceso

Ver [plan de pagos y conciliación](PLAN-PAGOS-CONCILIACION.md).

- **D1.** Mapear por proveedor creación, confirmación, webhook, reintento, venta, concesión, renovación, devolución y disputa, incluidos identificadores y propietarios de cada estado.
- **D2.** Probar en base aislada interrupciones y concurrencia; verificar que una referencia de proveedor se aplique una sola vez, sin perder pago confirmado.
- **D3.** Completar prueba de Stripe y, si se ofrece, PayPal y transferencias en sandbox; comparar con el estado real del proveedor. Confirmar firmas, modo y secretos sin registrarlos.
- **D4.** Diseñar conciliación paginada y visible con límites explícitos, continuación y recuperación de errores. Preparar reservas de cupón si se decide que el límite sea estricto.
- **Aceptación:** evidencia por escenario, diferencias reconciliadas o en revisión, y ausencia de duplicados en pruebas. Las operaciones inciertas quedan visibles y no se vuelven a enviar automáticamente sin un criterio seguro.

## E. Finanzas y liquidaciones

- **E1.** Inventariar moneda, redondeo y equivalencias históricas. Conciliar muestras y totales por moneda y proveedor sin convertir ni corregir datos automáticamente.
- **E2.** Diseñar movimientos vinculados a venta, devolución, disputa, comisión, ajuste y transferencia; conservar condiciones al momento de la operación. Definir el tratamiento de ajustes después de pagar al docente.
- **E3.** Validar `computePayouts`, `markPayout`, `reconcilePayout` y recuperación de PayPal ante ejecución repetida, respuesta incierta y periodos cerrados.
- **E4.** Antes de corregir historia, preparar informe antes/después, respaldo, criterios de conciliación y autorización operativa concreta.
- **Aceptación:** por docente, periodo y moneda se explica el importe desde movimientos hasta el pago; una liquidación cerrada no cambia sin ajuste auditable.

## F. Trabajos, comunicaciones y observabilidad

- **F1.** Inventariar cron, colas y ejecuciones desde panel o acciones, incluso las que no dependan del cron. El plan histórico ya documenta estados de revisión y recuperación: comprobar comportamiento actual antes de volver a implementarlo.
- **F2.** Registrar operación, intento, bloqueo con vencimiento, resultado, próximo intento y correlación; distinguir fallo confirmado de respuesta incierta. En el último caso, usar deduplicación del proveedor o revisión humana.
- **F3.** Definir alertas de pago sin acceso, pagos y suscripciones pendientes, errores y antigüedad de trabajos, webhooks fallidos y respaldos. Evitar información personal en logs.
- **F4.** Crear guías de diagnóstico, responsables y ejercicios de recuperación; habilitar automatización solo tras revisar el alcance de la variable operativa.
- **Aceptación:** simulaciones de interrupción y reintento sin duplicados; alarma identificable y procedimiento para recuperar el estado.

## G. Aprendizaje y contenido

Ver [plan académico](PLAN-APRENDIZAJE-MARKETPLACE.md).

- **G1.** Definir conservación del progreso al publicar, editar o retirar clases; asegurar coherencia curso-sección-lección.
- **G2.** Evaluar versionado publicado y migración gradual de misiones de texto solo si se requiere reproducibilidad histórica. Mantener lectura de contenido heredado hasta verificar equivalencia.
- **G3.** Definir intentos, criterios de aprobación, retroalimentación y certificado. Conservar las constancias emitidas como evidencia histórica.
- **G4.** Probar bloqueo de respuestas, permisos de docente y alumno, concurrencia de entregas, recursos privados, accesibilidad y subtítulos según el alcance.
- **Aceptación:** alumno puede matricularse, estudiar, evaluar y obtener la constancia bajo reglas documentadas; editar contenido no destruye su evidencia.

## H. Marketplace y crecimiento

- **H1.** Fijar reglas de publicación, moderación y responsabilidad de docentes. Diseñar coautoría y reparto solo si el producto lo necesita.
- **H2.** Estructurar catálogo, categorías, filtros e idioma; medir consultas antes de escoger índices especializados o motores externos.
- **H3.** Definir atención de compras, devoluciones y reclamaciones con historial y permisos. Medir disponibilidad, errores, búsqueda y conversión con consentimiento aplicable.
- **H4.** Preparar medios, subtítulos, transcripciones y compatibilidad de dispositivos, además de protección de archivos en el proveedor.
- **Aceptación:** cada capacidad que se anuncie tiene flujo completo, permisos, soporte y métricas; las demás quedan explícitamente fuera del lanzamiento.

## I. Lanzamiento y evidencias

La lista final se deriva del alcance decidido: esquema y código desplegados, copia restaurada, accesos por rol, compra y reembolso sandbox, cron, conciliación, medios, alertas, responsables, dominio y ruta de retroceso. Registrar fecha, entorno, revisión, responsable, resultado y enlace a evidencia para cada comprobación. Una prueba de sandbox no certifica por sí sola configuración de producción; se requiere verificación específica de sus conexiones y modo antes del corte.

## Orden inicial recomendado

1. A1–A4 y matriz de decisiones. 2. B1–B2 en copia. 3. C1–C2 y pruebas de acceso. 4. D1–D3 con proveedores simulados y sandbox. 5. B3 y E1 con diagnóstico real. 6. F y mejoras de producto según riesgos y decisiones.

Sin fechas ni supuestos de personal: estimar cada entrega después del inventario y los resultados de integración. Mantener el [registro de decisiones y pruebas](PLAN-PRUEBAS-Y-DECISIONES.md).

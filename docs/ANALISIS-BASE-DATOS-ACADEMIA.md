# Análisis del backend y modelo de datos de Cluster Academia

Revisión estática del repositorio, 30 de noviembre de 2026. Referencia local: `41dd9a8`, rama `codex/validar-periodos-liquidacion`. La rama puede diferir de producción. El esquema está declarado principalmente en [`src/lib/crm/db.ts`](../src/lib/crm/db.ts), junto con alteraciones posteriores: las primeras sentencias `CREATE TABLE` no describen por sí solas la estructura final. Hay 82 declaraciones de tablas que abarcan CRM, academia y postulaciones.

**Límite del diagnóstico:** este documento describe el código revisado y las necesidades propuestas; no certifica el esquema, los datos, proveedores, configuración o carga actuales de producción. No se ejecutó aquí un inventario del catálogo de PostgreSQL ni el diagnóstico SQL contra producción. Algunas funcionalidades pueden existir en proveedores externos sin reflejarse completamente en este repositorio. «No identificado» significa eso, no que se haya demostrado su inexistencia fuera del código.

## 1. Conclusión ejecutiva

Ya existe una base de plataforma educativa: cursos, lecciones, matrículas, progreso, docentes, compras, suscripciones, transferencias, evaluaciones básicas, tareas, reseñas, certificados, comunicaciones y conciliación. Hay controles de unicidad y de procesamiento de eventos; no se parte de cero.

Para operar con una oferta y un volumen comparables a un marketplace de cursos hace falta cerrar, como mínimo, la trazabilidad entre pago y acceso, la identidad, las migraciones y restricciones de datos, las pruebas de proveedores y la operación de trabajos. Para una oferta comparable en amplitud también hacen falta capacidades adicionales de contenido, evaluación, búsqueda, pagos, docentes, soporte, analítica y accesibilidad. El alcance exacto depende de los países, métodos de pago, modelo comercial y requisitos de lanzamiento: no es posible demostrar «nivel Udemy» solamente a partir del esquema.

## 2. Modelo visual actual

Los diagramas son mapas lógicos simplificados, no un volcado de `pg_catalog`. Las etiquetas indican el tipo de relación. **«Lógica» no afirma que exista una clave foránea**; los campos y relaciones deben confirmarse en la base desplegada. Se omiten columnas para favorecer la lectura.

### Contenido y aprendizaje

```mermaid
erDiagram
    valux_people ||--o{ lms_courses : "docente, logica teacher_id"
    lms_courses ||--o{ lms_sections : "FK course_id"
    lms_courses ||--o{ lms_lessons : "FK course_id"
    lms_sections o|--o{ lms_lessons : "logica section_id"
    lms_lessons ||--o{ lms_resources : "FK lesson_id"
    lms_courses ||--o{ lms_enrollments : "FK course_id"
    valux_people o|--o{ lms_enrollments : "logica person_id"
    contacts o|--o{ lms_enrollments : "FK contact_id"
    lms_lessons ||--o{ lms_progress : "FK lesson_id"
    valux_people o|--o{ lms_progress : "logica person_id"
    contacts o|--o{ lms_progress : "FK contact_id"
    lms_lessons ||--o{ lms_assignment_submissions : "FK lesson_id"
    valux_people ||--o{ lms_assignment_submissions : "FK person_id"
    lms_courses ||--o{ lms_course_reviews : "FK course_id"
    valux_people ||--o{ lms_course_reviews : "FK person_id"
    lms_lessons ||--o{ lms_lesson_questions : "FK lesson_id"
    lms_lessons ||--o{ lms_lesson_notes : "FK lesson_id"
    valux_people ||--o{ lms_course_certificates : "FK person_id"
    lms_courses o|--o{ lms_course_certificates : "snapshot course_id, sin FK declarada"
```

`lms_courses` tiene además una relación de revisión `revision_of` hacia otro curso; el índice parcial limita a una revisión activa por curso. La matrícula y el progreso conservan columnas para dos identidades (`contact_id` y `person_id`), ambas potencialmente nulas tras las alteraciones; hay índices únicos parciales por persona. Esto requiere revisar los datos y definir una identidad canónica antes de añadir restricciones o migrar registros.

### Comercio y operación

```mermaid
erDiagram
    valux_people o|--o{ valux_intents : "comprador, vinculo indirecto"
    valux_intents o|--o| valux_sales : "orden proveedor, logica"
    valux_transfers o|--o| valux_sales : "aprobacion, logica"
    valux_people o|--o{ valux_sales : "comprador y vendedor, logica"
    lms_courses o|--o{ valux_sales : "course_id, logica"
    valux_people o|--o{ valux_subscriptions : "person_id, logica"
    valux_plans o|--o{ valux_subscriptions : "plan, logica"
    valux_people o|--o{ valux_payouts : "seller_id, logica"
    valux_coupons o|--o{ valux_intents : "codigo, logica"
    valux_coupons o|--o{ valux_sales : "codigo, logica"
    stripe_events }o--o{ valux_intents : "procesamiento por eventos"
    valux_sales }o--o{ lms_enrollments : "derecho de acceso, logica"
```

El CRM también contiene `products` y `orders`, diferentes de `valux_products` y `valux_sales`. Su coexistencia no demuestra por sí sola duplicidad defectuosa: primero hay que documentar qué sistema es propietario de cada operación y cómo se conectan. Algunos campos de orden se llaman `paypal_order_id` aunque el sistema también integra Stripe; el nombre dificulta expresar proveedor y referencia de forma inequívoca.

## 3. Inventario de tablas declaradas

Este inventario refleja nombres declarados en código, no comprueba si cada tabla está en uso o presente en la base real.

| Área | Tablas |
|---|---|
| Identidad y CRM | `crm_meta`, `contacts`, `tags`, `contact_tags`, `memberships`, `notes`, `property_defs`, `operators`, `crm_admins`, `crm_staff`, `crm_mfa`, `crm_password_attempts` |
| Formularios y comercial | `form_submits`, `booking_events`, `services`, `bookings`, `sites`, `products`, `orders`, `opportunities`, `messages`, `crm_site_events` |
| Marketing y comunidad | `campaigns`, `automations`, `subscribers`, `email_templates`, `system_emails`, `sending_domains`, `brand`, `circles`, `circle_members`, `community_posts`, `community_settings`, `campaign_sends`, `automation_runs`, `automation_jobs`, `automation_deliveries`, `crm_delivery_reviews` |
| Academia: contenidos y acceso | `lms_courses`, `lms_sections`, `lms_lessons`, `lms_resources`, `lms_enrollments`, `lms_progress`, `lms_course_access_requests`, `valux_people`, `academia_logins` |
| Academia: aprendizaje | `lms_xp`, `lms_assignment_submissions`, `lms_course_reviews`, `lms_lesson_questions`, `lms_lesson_notes`, `lms_course_certificates`, `lms_challenges`, `lms_challenge_claims`, `academia_events` |
| Comercio y pagos | `valux_products`, `valux_sales`, `valux_subscriptions`, `valux_donations`, `valux_payouts`, `valux_settings`, `valux_intents`, `valux_transfers`, `valux_plans`, `valux_coupons`, `valux_revoked_orders`, `stripe_events`, `subscription_sync_pending`, `crm_reconcile_runs` |
| Comunicación y contenidos | `valux_posts`, `valux_applications`, `valux_newsletter`, `academia_followups`, `academia_mail_queue` |
| Postulaciones | `careers_auth_limits`, `careers_reset_tokens`, `careers_password_overrides`, `careers_applications`, `careers_notification_jobs`, `careers_jobs`, `careers_users` |

## 4. Hallazgos priorizados

### P0: antes de cobrar o migrar datos reales

1. **Esquema creado al iniciar la aplicación.** `crm()` ejecuta declaraciones y alteraciones, además de migraciones de datos en producción. Falta un historial de migraciones versionadas, control de concurrencia y procedimiento de reversión verificado. Riesgo: despliegues simultáneos, permisos DDL en la aplicación y cambios incompatibles con datos existentes. Separar migraciones de arranque, ensayarlas en copia y desplegarlas con un rol específico. [Código](../src/lib/crm/db.ts)
2. **Integridad referencial incompleta en relaciones importantes.** El esquema declara `teacher_id`, `section_id` y algunas referencias de matrícula, progreso, ventas, suscripciones o liquidaciones como texto sin FK en las declaraciones revisadas. Antes de agregar restricciones, detectar huérfanos, duplicados y valores heredados, definir comportamiento de baja y corregir datos; no aplicar borrado en cascada a históricos financieros por defecto. Los certificados conservan datos históricos y su `course_id` sin FK puede ser deliberado. [Diagnóstico de solo lectura](diagnostico-integridad.sql)
3. **Pago y acceso deben reconciliarse como un único recorrido.** Ya hay registro de eventos Stripe, unicidad de referencias, marcas de validación y de aplicación de acceso y mecanismos de recuperación. Falta demostrar de extremo a extremo en sandbox todos los casos: eventos duplicados y desordenados, confirmación tardía, fallos entre pago y matrícula, devolución, disputa, renovaciones y reintentos. Conciliar proveedor, intento, venta, acceso y devolución; alertar sobre inconsistencias. No interpretar esta necesidad de validación como prueba de que los controles existentes fallen.
4. **Identidades y permisos con más de un origen.** Contactos CRM y personas de academia coexisten; el acceso puede proceder de matrícula, membresía, rol o una excepción manual. Documentar precedencia y fuente; centralizar la decisión de autorización y probarla para todas las rutas de video, archivos, preguntas, reseñas y certificados. Diseñar la migración de identidad con resolución de duplicados, sin fusionar cuentas únicamente por correo sin verificación.
5. **Seguridad y operación de proveedores pendientes de comprobación real.** Verificar en un entorno aislado Stripe/PayPal según uso, secretos y webhooks, almacenamiento privado, Bunny y correo; comprobar acceso autorizado y denegado. El código admite enlaces de video o archivos externos que pueden quedar sujetos a la seguridad del proveedor. No hay evidencia en esta revisión de la configuración efectiva de esos servicios.
6. **Corte e historial.** El [plan de correcciones previo](PLAN-CORRECCIONES-BACKEND.md) registra pendientes operativos e históricos que deben volver a comprobarse. Antes de un corte, inventariar conexiones y datos actuales, ensayar importación y restauración, preservar IDs y archivos, establecer escritor único y conciliar. No asumir que el historial ya está migrado o que continúa pendiente sin comprobarlo.

### P1: confiabilidad de la operación y precisión económica

7. **Cupones limitados con pagos concurrentes.** Revisar reserva, expiración, confirmación y liberación de usos frente a compras paralelas y webhooks tardíos; verificar que el límite no se exceda. Añadir prueba de concurrencia con pagos simulados y reconciliación de reservas abandonadas.
8. **Reembolsos, disputas y liquidaciones.** El ciclo financiero necesita representar ajustes parciales, comisiones, moneda, estado y procedencia de cada movimiento, incluidos eventos posteriores al pago al docente. Preservar liquidaciones cerradas; registrar correcciones como ajustes auditables, en lugar de reescribir historia. Verificar las reglas de disputas y reembolsos reales antes de automatizar cobros o retiros.
9. **Colas y trabajos.** Revisar toma, ejecución, reintento y registro atómico; utilizar claves idempotentes, expiración de bloqueo, límite de intentos, errores visibles y recuperación. Confirmar que solo exista el número previsto de ejecutores y vigilar trabajos atrasados. El documento histórico menciona una incidencia concreta de automatizaciones; su vigencia debe comprobarse en el código actual.
10. **Moneda y exactitud.** Mantener importes en unidades menores con moneda ISO explícita, sin sumar monedas diferentes. Conservar moneda, precio, descuentos, impuestos y comisiones de la transacción histórica. Definir redondeos y reconciliar conversiones heredadas antes de cambiarlas.
11. **Observabilidad y recuperación.** Medir errores y retraso de webhooks, compras sin acceso, accesos sin pago válido, colas, reintentos, liquidaciones y respaldos. Establecer responsables, umbrales, retención y ensayo periódico de restauración. Verificar límites de paginación de conciliación con el volumen real.
12. **Integridad de curso y sección.** Asegurar que la sección de una lección pertenezca al mismo curso, además de proteger su existencia; una FK simple a sección no comprueba esa correspondencia. Revisar orden, movimientos y publicación simultánea. Para inscripciones y progreso, decidir si la fila exige exactamente una identidad o una identidad canónica migrada.

### P2: experiencia educativa y capacidad de crecimiento

13. **Evaluaciones.** Las misiones actuales utilizan texto y la entrega de tareas guarda el estado vigente por alumno y lección, con contador de intentos. Para cuestionarios avanzados y auditoría se necesitan definiciones y versiones de preguntas, opciones, reglas, intentos, respuestas y resultados históricos; conservar rúbricas y revisiones de tareas cuando el producto lo requiera. Evitar exponer respuestas correctas al cliente antes de tiempo.
14. **Versionado del contenido.** Existe un borrador de revisión, pero no se identificó un historial inmutable completo de versiones publicadas. Definir qué ocurre con progreso, evaluaciones, certificados y alumnos existentes al cambiar, mover o retirar lecciones. Incorporar versiones inmutables si se requiere reproducir qué cursó cada alumno.
15. **Docentes y marketplace.** El curso dispone de un `teacher_id`; si habrá coautores, asistentes o regalías compartidas, modelar participantes, roles, porcentajes y periodos efectivos. Añadir procesos de verificación, publicación, moderación, contratos y seguimiento solo conforme al modelo comercial escogido.
16. **Catálogo y descubrimiento.** Definir categorías, etiquetas, idioma, nivel, duración, objetivos, requisitos, búsqueda y filtros, ordenación y métricas confiables. Usar índices y paginación basados en consultas y volumen medidos; recomendaciones personalizadas y motor externo son decisiones posteriores, no prerrequisitos automáticos.
17. **Recursos y accesibilidad.** Gestionar ciclo de vida de medios, subtítulos y transcripciones, localización, procesamiento, acceso temporal y eliminación. Definir límites y reproducción en diferentes dispositivos; una URL protegida por aplicación no garantiza que el proveedor también impida compartir el recurso.
18. **Reseñas, preguntas y certificados.** Existen reseñas moderadas, preguntas y certificados con instantánea. Decidir reglas de elegibilidad, moderación, apelación, conservación, reemisión y revocación. Validar coherencia entre los permisos de lectura y escritura y documentar qué evidencia conserva cada certificado.
19. **Privacidad y soporte.** Inventariar datos personales, consentimientos, retención, exportación, eliminación, auditoría administrativa y solicitudes de soporte. Definir políticas según jurisdicciones y asesoría aplicable; conservar solo los datos financieros necesarios conforme a las obligaciones reales.

## 5. Modelo objetivo propuesto

Es un diseño conceptual para priorizar, **no representa tablas ya implementadas ni una migración lista para producción**. Se deben reutilizar y evolucionar las tablas existentes cuando sea seguro; no es necesario construir todo simultáneamente.

```mermaid
erDiagram
    PERSON ||--o{ IDENTITY : owns
    PERSON ||--o{ ROLE_ASSIGNMENT : receives
    PERSON ||--o{ COURSE_INSTRUCTOR : teaches
    COURSE ||--o{ COURSE_INSTRUCTOR : has
    COURSE ||--o{ COURSE_VERSION : publishes
    COURSE_VERSION ||--o{ SECTION_VERSION : contains
    SECTION_VERSION ||--o{ LESSON_VERSION : contains
    LESSON_VERSION ||--o{ MEDIA_ASSET : references
    PERSON ||--o{ ENROLLMENT : owns
    COURSE ||--o{ ENROLLMENT : has
    ENROLLMENT ||--o{ ENTITLEMENT : grants
    ENROLLMENT ||--o{ LESSON_PROGRESS : records
    LESSON_VERSION ||--o{ ASSESSMENT_VERSION : has
    ASSESSMENT_VERSION ||--o{ QUESTION_VERSION : contains
    ASSESSMENT_VERSION ||--o{ ASSESSMENT_ATTEMPT : receives
    ASSESSMENT_ATTEMPT ||--o{ ANSWER : records
    PERSON ||--o{ ORDER : places
    ORDER ||--|{ ORDER_ITEM : contains
    ORDER ||--o{ PAYMENT : receives
    PAYMENT ||--o{ REFUND : has
    PAYMENT ||--o{ DISPUTE : has
    ORDER_ITEM ||--o{ ENTITLEMENT : originates
    ORDER_ITEM ||--o{ FINANCIAL_ENTRY : produces
    PERSON ||--o{ PAYOUT : receives
    PAYOUT ||--o{ FINANCIAL_ENTRY : settles
    PROVIDER_EVENT ||--o{ PROCESSING_ATTEMPT : processed
```

| Concepto | Responsabilidad y reglas sugeridas |
|---|---|
| Persona, identidad y permisos | Un identificador interno estable; métodos de autenticación y roles por separado; vinculación verificada con contacto CRM; baja y auditoría sin perder obligaciones históricas. |
| Curso y versión | Identidad estable y versiones publicadas inmutables cuando sea necesario; lección y sección vinculadas al mismo curso y versión; edición y publicación con control de concurrencia. |
| Acceso | Registrar fuente, vigencia, estado y motivo: compra, plan o concesión; separar acceso efectivo de progreso. Las reglas de cancelación, reembolso y acceso manual deben ser explícitas. |
| Pedido, pago y eventos | Identificadores internos; proveedor y referencia únicos por proveedor; estado de transición validado; eventos originales y resultado de procesamiento. Un mismo evento no debe producir dos efectos. |
| Dinero y liquidación | Moneda y unidades menores; movimientos inmutables y ajustes vinculados; comisión y condiciones congeladas por transacción; liquidación conciliable contra pagos reales. Un libro contable completo requiere diseño específico. |
| Evaluación y evidencia | Versionar preguntas y reglas; guardar intentos, respuestas, calificaciones y revisión si las políticas académicas requieren trazabilidad; proteger las respuestas y datos personales. |
| Trabajos y comunicaciones | Clave de operación estable, estado, intentos, plazo de bloqueo, próximo intento, error y correlación. El envío a terceros requiere tratar respuestas ambiguas y deduplicación del proveedor. |

## 6. Funciones y recorridos que deben quedar completos

| Recorrido | Existe una base en el código | Criterio para considerarlo terminado |
|---|---|---|
| Registro e ingreso | Personas, accesos, roles y controles de administración | Alta, verificación, recuperación, cierre de sesión, límites, pruebas de permisos y vinculación segura con CRM. |
| Catálogo y compra | Cursos, precios, cupones, intentos, Stripe/PayPal y transferencia | Precio y moneda verificables; una confirmación por operación; pago y acceso reconciliados, incluso tras fallos y duplicados. |
| Suscripción | Planes, suscripciones y reglas de acceso | Alta, renovación, fallo, vencimiento y cancelación comprobados; política de gracia y cambios de plan definida y consistente. |
| Consumo de contenido | Secciones, lecciones, recursos y progreso | Acceso validado en cada recurso; avance estable tras cambios; reproducción y descargas protegidas y verificadas. |
| Evaluación | Misiones, tareas y progreso | Reglas de aprobación claras, intentos y retroalimentación verificables; histórico cuando sea un requisito académico. |
| Certificado | Constancias con instantánea y código compartible | Emisión únicamente al cumplir reglas, verificación pública controlada, políticas de reemisión, baja y revocación definidas. |
| Docente | Edición, revisión, ventas y liquidaciones | Permisos por curso, publicación moderada, informe explicable y pago conciliado; coautoría si se ofrece. |
| Soporte y administración | CRM, eventos, colas y herramientas operativas | Seguimiento de incidencia por pedido/alumno, auditoría de cambios, alertas, recuperación y responsabilidades. |

## 7. Plan secuencial y criterios de aceptación

1. **Inventariar sin modificar:** consultar `pg_catalog`, migraciones efectivas, huérfanos, índices, conteos, colas y referencias de proveedores en copia o mediante consultas de solo lectura; contrastar con código y registrar diferencias. No volcar datos personales ni secretos al informe.
2. **Asegurar datos existentes:** respaldo restaurable y prueba de restauración; definir origen de verdad, identidad, moneda, eliminación y propiedad de cada entidad. Ensayar correcciones de huérfanos y deduplicación en copia.
3. **Versionar migraciones:** crear línea base que reconozca instalaciones existentes; mover DDL fuera del arranque; ensayar actualización desde un esquema realista, despliegue simultáneo y recuperación. No cambiar permisos ni ejecutar migraciones productivas sin el procedimiento operativo correspondiente.
4. **Cerrar dinero y acceso:** definir estados y claves idempotentes; pruebas de concurrencia, proveedor, webhooks, reembolsos, cancelaciones, cupones y conciliación. Ningún dinero confirmado debe quedar sin seguimiento ni generar dos concesiones.
5. **Cerrar seguridad y operación:** matriz de permisos con pruebas para cada rol y recurso, almacenamiento privado, colas recuperables, métricas y alertas; verificación de proveedor y restauración en entorno controlado.
6. **Ampliar experiencia educativa:** versionado, evaluaciones e historial según políticas; subtítulos, catálogo, soporte docente, moderación y analítica. Entregar en incrementos verificables, no con una reescritura total.
7. **Validar lanzamiento:** recorridos completos de alumno, docente, soporte y administración; carga representativa, accesibilidad, planes ante fallos y conciliación; checklist por país y proveedor. Registrar versión, entorno, fecha y resultados.

## 8. Decisiones que el producto debe fijar

- ¿Cursos de compra individual, suscripción, o ambos? ¿El acceso comprado es indefinido? ¿Qué ocurre al cancelar o devolver un pago?
- ¿Países, monedas, impuestos, proveedores y plazos de devolución? ¿Quién asume comisiones y contracargos?
- ¿Un docente por curso o varios? ¿Cuándo se habilitan regalías y cómo se distribuyen ajustes posteriores?
- ¿Las versiones nuevas afectan a alumnos existentes? ¿Cuándo se emite o revoca una constancia? ¿Cuánto historial académico se conserva?
- ¿Habrá empresas con datos separados, múltiples idiomas, accesibilidad específica y qué volumen esperado de usuarios y reproducciones?

Estas respuestas determinan restricciones, estructura y alcance; no conviene imponerlas mediante migraciones irreversibles antes de acordarlas.

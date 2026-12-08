# Inventario de autorización (AC-201)

Lectura del código de `3c8d7ab` del 30 de noviembre de 2026. Describe qué comprobación aplica hoy cada página, ruta y acción de servidor; no cambia permisos. La política posterior está en la [v1.0 del 2 de diciembre](PLAN-PRUEBAS-Y-DECISIONES.md#1-decisiones-que-determinan-la-implementación) y este inventario no la implementa. Completa con el comportamiento de entonces la [matriz mínima de acceso](PLAN-MIGRACIONES-IDENTIDAD.md#matriz-mínima-de-acceso).

Método: se revisaron todos los `page.tsx`, `route.ts` y archivos `'use server'` de la academia y del panel, y se anotó qué funciones de acceso invoca cada punto de entrada, directamente o mediante una función auxiliar del mismo archivo. Ninguna acción exportada del panel carece de comprobación: las que no la llaman directamente delegan en otra que sí lo hace. Las rutas del CRM y de Postulaciones se resumen en el apartado 5.

## 1. Identidades y sesiones

| Sesión | Quién | Cómo se valida |
|---|---|---|
| `cluster_academia` | Persona de la academia (`valux_people`) | Cookie firmada de 90 días con la caducidad también firmada ([session.ts:31](../src/lib/valux/session.ts#L31)). Se obtiene con un código o enlace enviado al correo; pagar no inicia sesión ([landing.ts:4](../src/lib/valux/landing.ts#L4)). |
| `cluster_dashboard` | Equipo del panel | Cookie firmada de 14 días emitida tras el segundo factor. El rol se vuelve a leer de la base en cada solicitud y, si cambió, la sesión deja de valer ([session.ts:44](../src/lib/crm/session.ts#L44)). |
| Postulaciones | Usuarios de Postulaciones | Cookie propia; solo usuarios aprobados ([auth.ts:474](../src/lib/careers/auth.ts#L474)). |
| Integraciones | Stripe, PayPal, correo, SMS, WhatsApp, cron e ingesta | Firma del proveedor o secreto compartido comparado en tiempo constante (apartado 5). |

Roles de la academia: `usuario`, `suscriptor`, `asociado`, `profesor` y `junta`, asignados por Contenido ([actions.ts:452](../src/lib/valux/actions.ts#L452)). Roles del panel: `superadmin`, `contenido`, `finanzas` y `profesor` ([roles.ts:3](../src/lib/crm/roles.ts#L3)). El profesor del panel se identifica con su persona de la academia por correo ([course-access.ts:12](../src/lib/crm/course-access.ts#L12)).

## 2. Regla de lectura de cursos

`canReadCourse` decide en este orden ([data.ts:542](../src/lib/valux/data.ts#L542)):

1. Acceso pausado para esa persona y ese curso: denegado, aunque el curso sea gratuito o la persona sea `junta` o su profesor.
2. Curso gratuito: permitido sin comprobar a la persona, incluso sin sesión.
3. Persona inexistente o inactiva: denegado.
4. `junta`, o `profesor` asignado al curso: permitido.
5. Matrícula en `lms_enrollments`, por compra o acceso manual: permitido.
6. Membresía: permitido si el curso tiene `plan_level` mayor que 0 y el nivel vigente lo alcanza. Cuentan como nivel 99 `junta`, `suscriptor`, `asociado` sin suscripciones y una suscripción sin plan ([data.ts:517](../src/lib/valux/data.ts#L517)).

Las clases se abren en orden: la primera siempre y cada una al completar la anterior; `junta` y el profesor del curso, activos, las tienen todas abiertas ([data.ts:696](../src/lib/valux/data.ts#L696)). Las acciones del alumno exigen lectura y clase abierta mediante `lessonContext` ([lesson-progress.ts:24](../src/lib/valux/lesson-progress.ts#L24)). Las reseñas repiten la misma regla en SQL ([course-community.ts:6](../src/lib/valux/course-community.ts#L6)).

## 3. Matriz vigente de la academia

Cada fila supone que no existe otra fuente de acceso. El catálogo y la página de un curso publicado son públicos en todas las filas; un curso sin publicar responde 404 a todos en la academia, incluidas las personas que lo compraron ([data.ts:410](../src/lib/valux/data.ts#L410)).

Leyenda: **S**, permitido; **N**, denegado; **Orden**, clases abiertas según el avance; **Todas**, todas las clases; **1.ª**, solo la primera clase; **Muestra**, solo las clases públicas de un curso de pago, con su texto y un video que no sea de Bunny ([página de lección:154](../src/app/academia/%5Bslug%5D/%5Blesson%5D/page.tsx#L154)).

| Situación | Lección | Recurso | Video | Pregunta | Reseña | Tarea | Constancia |
|---|---|---|---|---|---|---|---|
| Anónimo | Muestra; curso gratuito: 1.ª | N; curso gratuito: 1.ª, sin plantillas | Como la lección | N | N | N | N |
| Persona activa sin derecho | Muestra | N | Muestra | N | N | N | N |
| Persona inactiva | Muestra; curso gratuito: Orden, sin registrar avance | N; curso gratuito: Orden, sin plantillas | Como la lección | N | N | N | N |
| Curso gratuito, persona activa | Orden | Orden | Orden | S | S | S | S |
| Compra válida | Orden | Orden | Orden | S | S | S | S |
| Compra con reembolso total | Muestra | N | Muestra | N | N | N | Se conserva la emitida |
| Suscripción vigente con nivel suficiente | Orden | Orden | Orden | S | S | S | S |
| Suscripción vencida o cancelada | Muestra | N | Muestra | N | N | N | Se conserva la emitida |
| Stripe `past_due` | Como vigente hasta `current_period_end`; después, como vencida | | | | | | |
| Acceso manual | Orden | Orden | Orden | S | S | S | S |
| Acceso pausado en el curso | N, sin muestra | N | N | N | N | N | Se conserva la emitida |
| Profesor del curso | Todas | Todas | Todas | S | N | S | S |
| Profesor de otro curso | Según su propio derecho, como cualquier persona | | | | | | |
| `junta` | Todas | Todas | Todas | S | S | S | S |

Condiciones adicionales de cada columna:

| Recurso | Regla vigente | Código |
|---|---|---|
| Recurso | Clase abierta. Los archivos privados se entregan tras la comprobación; los enlaces externos y archivos antiguos redirigen y quedan sujetos a su proveedor. La plantilla de texto exige persona activa. | [descargas:8](../src/app/api/academia/descargas/%5Bkind%5D/%5Bid%5D/route.ts#L8), [upload.ts:76](../src/lib/valux/upload.ts#L76) |
| Video | Solo con la clase abierta. Bunny se firma por 6 horas si existe `BUNNY_STREAM_TOKEN_KEY`; los enlaces de YouTube, Vimeo y MP4 funcionan fuera de la academia. | [video.ts:30](../src/lib/valux/video.ts#L30) |
| Pregunta | Persona activa y clase abierta. Cada persona ve solo sus preguntas. | [community-actions.ts:12](../src/lib/valux/community-actions.ts#L12), [course-community.ts:22](../src/lib/valux/course-community.ts#L22) |
| Reseña | Persona activa, curso publicado, no ser su profesor y una clase completada. Queda pendiente de moderación y se muestra mientras el autor conserve acceso. | [community-actions.ts:46](../src/lib/valux/community-actions.ts#L46), [course-community.ts:28](../src/lib/valux/course-community.ts#L28) |
| Tarea | Persona activa, clase abierta y actividad sin completar. Reenvío solo tras un pedido de cambios. | [assignment-actions.ts:15](../src/lib/valux/assignment-actions.ts#L15) |
| Constancia | Persona activa, curso publicado, lectura y todas las clases completadas con su actividad. No se revoca; la verificación pública solo muestra las que su dueño comparte. | [certificates.ts:47](../src/lib/valux/certificates.ts#L47), [certificates.ts:39](../src/lib/valux/certificates.ts#L39) |

## 4. Permisos del panel sobre cursos

| Rol | Ver sin publicar | Editar | Publicar | Preguntas y tareas | Moderar reseñas | Matrícula manual | Pausa de acceso |
|---|---|---|---|---|---|---|---|
| `superadmin` | Todos | Todos, también publicados | S | En cursos publicados | S | S | Solicita y resuelve |
| `contenido` | Todos | Todos, también publicados | N | En cursos publicados | S | S | Solicita y resuelve |
| `profesor` | Los suyos | Los suyos, sin publicar ni en revisión | Pide revisión | En sus cursos publicados | N | N | Solicita |
| `finanzas` | N | N | N | N | N | N | N |

El middleware redirige según el área de la ruta y el rol de la cookie ([middleware.ts:36](../src/middleware.ts#L36)); el layout vuelve a validar la sesión contra la base ([layout:13](../src/app/dashboard/%28panel%29/layout.tsx#L13)). Las acciones repiten la comprobación porque el layout no protege un POST directo ([session.ts:206](../src/lib/crm/session.ts#L206)). La edición pasa por `mutateCourse`, que limita al profesor dentro de la misma transacción ([lms-actions.ts:70](../src/lib/crm/lms-actions.ts#L70)); publicar y devolver una revisión exigen `superadmin` ([lms-actions.ts:203](../src/lib/crm/lms-actions.ts#L203)).

## 5. Puntos de entrada

### Academia

| Punto de entrada | Comprobación vigente |
|---|---|
| `/academia`, `/academia/blog…`, `/academia/marketplace`, `/academia/ficha`, `/academia/entrar…`, `/academia/paypal/cancelado` | Públicos. |
| `/academia/[slug]` | Curso publicado o 404. El estado de acceso decide qué se ofrece. |
| `/academia/[slug]/[lesson]` | Curso publicado o 404. Texto, materiales, video y actividad solo con lectura y clase abierta; muestra según el apartado 3. |
| `/academia/mis-cursos` | Sesión. Lista matrículas, también de cursos sin publicar, y los cursos de su nivel de membresía. |
| `/academia/perfil`, `apoyar`, `suscripcion`, `recibos`, `recibos/[id]`, `constancias`, `constancias/[id]`, `retos` | Sesión; solo datos de la propia persona. |
| `/academia/constancias/verificar/[code]` | Público; solo constancias compartidas. |
| `/academia/marketplace/[id]` | Público; la descarga exige `canReadProduct`. |
| `/academia/transferencia/[reference]` | Sin sesión: la referencia, de 8 caracteres sobre 32 símbolos (unos 40 bits), actúa como credencial ([transfers.ts:55](../src/lib/valux/transfers.ts#L55)). |
| `/academia/stripe/retorno`, `/academia/paypal/retorno` | Confirman el pago con el proveedor y no inician sesión. |
| `/api/academia/descargas/producto/[id]` | Producto publicado con archivo y `canReadProduct`. |
| `/api/academia/descargas/recurso/[id]` | Curso publicado, lectura y clase abierta. |
| `/api/academia/stripe`, `/api/academia/paypal` | Firma del proveedor. |
| `completeLesson`, `submitMission`, `saveLessonNote`, `postLessonQuestion`, `submitAssignment` | Sesión, persona activa y clase abierta. |
| `saveCourseReview`, `requestCertificate` | Ver el apartado 3. |
| `setCertificateSharing`, `updateProfile`, `cancelMySubscription`, `claimChallenge`, `buyUpsell` | Sesión; registros de la propia persona. |
| `buyCourse`, `buyCourseWithFeedback`, `buyProduct`, `buySubscription`, `donate` | Públicas: el pago se asocia al correo indicado. Con sesión, la compra de curso rechaza persona inactiva, acceso pausado y acceso ya existente ([actions.ts:138](../src/lib/valux/actions.ts#L138)). |
| `attachReceipt` | Referencia de una transferencia pendiente; no concede acceso. |
| `enterAcademia`, `confirmLoginCode`, `confirmLoginLink`, `leaveAcademia`, `subscribeNewsletter`, `submitApplication` | Públicas. |

### Panel

| Comprobación | Puntos de entrada |
|---|---|
| Solo `superadmin` | Todas las acciones del CRM, las del equipo, publicar y devolver revisiones, exportar contactos. |
| `contenido` o `superadmin` | Personas, productos, blog, fichas, retos, cursos destacados, precio y nivel del curso, borrar curso, matrícula manual, resolver pausas y moderar reseñas. |
| `finanzas` o `superadmin` | Ajustes, ventas, reembolsos, transferencias, comprobantes, suscripciones, planes, cupones, contratos y liquidaciones. |
| Editor del curso | Páginas de `/dashboard/cursos/[id]`, temario y recursos, revisiones, vista previa y sus materiales, reportes y su exportación, preguntas, tareas y solicitudes de pausa. Crear un curso admite a los tres roles con área `curso`. |
| Sin sesión | `/dashboard/tienda/retorno`, que confirma el pago con el proveedor; inicio de sesión con Google o contraseña y segundo factor. |

### Otros sistemas

| Punto de entrada | Comprobación vigente |
|---|---|
| `/api/careers/*` | Administración con `unauthorizedIfGuest` ([auth.ts:496](../src/lib/careers/auth.ts#L496)); `apply` y `upload` son públicos para postulantes. |
| `/api/crm/correo`, `/api/crm/sms`, `/api/crm/whatsapp` | Firma del proveedor. |
| `/api/crm/ingest` | Token por sitio de 32 caracteres o más en `CRM_INGEST_KEYS` ([ingest:14](../src/app/api/crm/ingest/route.ts#L14)). |
| `/api/crm/baja` | Token del enlace de baja. |
| `/api/cron/crm` | `CRON_SECRET`; las tareas solo corren con `CRM_OPERATIONS_ENABLED=true` ([cron:19](../src/app/api/cron/crm/route.ts#L19)). |

## 6. Pruebas que ya ejercitan cada recurso

Las suites ejecutan estas funciones, pero no recorren cada fila de la matriz. Ninguna se ejecutó para este inventario.

| Recurso | Suites |
|---|---|
| Lección y actividades | [check-lms-security.ts](../scripts/check-lms-security.ts), [check-lms-student.ts](../scripts/check-lms-student.ts), [check-misiones-equipo.ts](../scripts/check-misiones-equipo.ts), [check-lms-authoring.ts](../scripts/check-lms-authoring.ts) |
| Recurso, compra, reembolso y acceso manual | [check-lms-access-delivery.ts](../scripts/check-lms-access-delivery.ts), [check-academia.ts](../scripts/check-academia.ts), [check-lms-cierre.ts](../scripts/check-lms-cierre.ts) |
| Muestra, preguntas, reseñas y pausas | [check-lms-published-course.ts](../scripts/check-lms-published-course.ts) |
| Suscripción | [check-subscription-sync.ts](../scripts/check-subscription-sync.ts), [check-phase4-regressions.ts](../scripts/check-phase4-regressions.ts) |
| Video | [check-seguimiento.ts](../scripts/check-seguimiento.ts) |
| Constancia | [check-lms-certificates.ts](../scripts/check-lms-certificates.ts) |
| Comprobante de transferencia | [check-lms-security.ts](../scripts/check-lms-security.ts) |
| Producto (`canReadProduct`), orden de la regla de cursos y descarga de productos | [check-access-matrix.ts](../scripts/check-access-matrix.ts), que pasa en el CI 46674246704 |

## 7. Observaciones para AC-202, AC-203 y AC-210

No se encontraron dos rutas que decidan distinto sobre el mismo recurso. Estas diferencias son comportamiento vigente y no se cambian sin decisión:

1. La regla de cursos existe dos veces, en TypeScript y en SQL para reseñas. Hoy coinciden; un cambio debe tocar ambas, lo que justifica unificarlas en AC-202.
2. Una persona inactiva, o sin sesión, lee las clases abiertas de un curso gratuito y descarga sus archivos que no son plantillas; las acciones sí exigen persona activa. En cursos de pago, la inactividad bloquea todo salvo la muestra.
3. Cualquier membresía vigente abre todos los productos de pago, mientras que un curso exige un nivel suficiente (N01).
4. `contenido` y `superadmin` editan cursos publicados sin revisión; el profesor solo edita borradores (N08).
5. La pausa se impone a cualquier otra fuente, incluidos `junta`, el profesor y los cursos gratuitos.
6. El profesor del panel y su persona de la academia se vinculan por correo (N11, AC-106).
7. La protección del proveedor no se puede comprobar desde el código: la firma de Bunny exige activar la autenticación por token en la biblioteca, y los enlaces externos y archivos antiguos con URL pública se entregan por redirección, así que cualquiera con la URL los abre ([upload.ts:89](../src/lib/valux/upload.ts#L89)). Los archivos nuevos de recursos y productos van al almacenamiento privado. Corresponde a AC-203.
8. `canReadProduct` no tenía prueba. [check-access-matrix.ts](../scripts/check-access-matrix.ts) fija su regla vigente, el orden de `canReadCourse` y la descarga de productos, incluida la de un producto gratuito sin sesión; pasa en el CI 46674246704.

**Estado:** inventario completo para la academia y el panel, sin cambios de permisos ni pruebas ejecutadas. N01–N04 ya están decididas en la v1.0; AC-202 y el resto de AC-210 pueden estimarse sobre esa regla, sin tocar derechos históricos. AC-203 necesita un entorno aislado y acceso a la configuración de los proveedores.

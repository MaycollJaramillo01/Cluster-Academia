# Implementación: migraciones, integridad e identidad

Complementa el [plan maestro](PLAN-MAESTRO-ACADEMIA.md). Estado: propuesta; ninguna sentencia de este documento se ha ejecutado. Antes de tocar datos reales se debe confirmar el entorno, ensayar en una copia y disponer de recuperación comprobada.

## Situación que condiciona la implementación

- [`db.ts`](../src/lib/crm/db.ts) ejecuta en el arranque `STATEMENTS`, que ahora es la [línea base](../src/lib/crm/migrations/0000-linea-base.ts), y también invoca migraciones de datos bajo condiciones del entorno. El esquema evolucionó con `ALTER TABLE`, no solo con las declaraciones iniciales.
- [`lms-enrollment.ts`](../src/lib/crm/lms-enrollment.ts) ejecuta la [migración de matrículas del CRM](../src/lib/crm/migrations/0002-matriculas-crm.ts). Su ejecución, reintentos y efectos deben quedar explícitos antes de retirarla.
- [`check-lms-isolated.cjs`](../scripts/check-lms-isolated.cjs) extrae textualmente la línea base para crear cada esquema de pruebas. Mover el esquema sin actualizar el ejecutor dejaría de probar la estructura real.
- `contacts` y `valux_people` son entidades distintas. `lms_enrollments` y `lms_progress` admiten relaciones heredadas a contactos y relaciones a personas, con restricciones únicas parciales en la ruta de persona.

## B1. Inventario comparativo

**Entrada:** código exacto a desplegar, catálogo de cada entorno y reglas de datos sensibles. **Salida:** informe sin credenciales ni filas personales.

1. Identificar nombres lógicos de cada base y confirmar manualmente el destino de lectura. Anotar motor, versión, esquemas y extensiones.
2. Extraer columnas, tipos, valores predeterminados, índices, restricciones y políticas de eliminación desde `pg_catalog`; conservar tanto definiciones como validación de restricciones.
3. Ejecutar el diagnóstico preparado y agregar conteos de duplicados, referencias ausentes, matrícula/progreso con ambas identidades o ninguna, curso/sección inconsistentes y referencias financieras sin correspondencia.
4. Comparar una base nueva creada desde código con una restauración representativa de la existente. Clasificar diferencias en legítimas, datos que requieren revisión o divergencias de esquema.
5. Registrar por anomalía cantidad, causa probable, impacto, responsable y propuesta de reparación. Ejemplos con datos reales solo en el entorno autorizado, con acceso mínimo.

**Aceptación:** se puede explicar cada diferencia relevante; no se altera ninguna fila en la fase de inventario.

## B2. Línea base y ejecutor

### Diseño propuesto

- Crear un directorio de migraciones con archivos inmutables y numeración ordenada; guardar versión, checksum y fecha de aplicación en una tabla de control.
- Definir una línea base reproducible que represente el esquema real, incluidas todas las alteraciones vigentes. La inicialización de una base ya existente solo se marca tras comparar estructura; si difiere, se debe conciliar primero.
- Diseñar el ejecutor de acuerdo con las garantías reales del cliente PostgreSQL de Neon. La exclusión debe proteger el ciclo completo de aplicar y registrar; **no asumir que un bloqueo de sesión sobre una conexión HTTP sin afinidad protege consultas posteriores**. Elegir una transacción con bloqueo transaccional cuando el conjunto de operaciones lo permita o una conexión dedicada y afinidad demostrada. Operaciones que no admitan transacción necesitan un protocolo de recuperación específico.
- Registrar una migración como aplicada únicamente al completar sus efectos. Verificar checksum al iniciar para detectar archivos ya aplicados que hayan sido modificados.
- Separar la conexión de aplicación de la identidad ejecutora de DDL. Mientras exista arranque antiguo, definir una transición compatible y evitar dos mecanismos independientes cambiando el esquema al mismo tiempo.
- Actualizar el ejecutor aislado para construir el esquema mediante el mismo historial de migraciones, y mantener pruebas que partan tanto de cero como de una versión anterior.

### Pruebas mínimas

1. Instalación vacía → última versión; comparación estructural con la línea base.
2. Base representativa de versión anterior → última versión; conteos y datos semilla preservados.
3. Repetición del ejecutor → ninguna escritura adicional salvo comprobaciones.
4. Dos ejecutores concurrentes → solo uno aplica cada paso; el otro espera o falla de manera controlada.
5. Error a mitad de migración transaccional → no aparece como aplicada y puede repetirse tras corregir la causa.
6. Archivo previamente aplicado modificado → detener con mensaje claro.
7. Aplicación vieja y nueva durante transición → se ensaya compatibilidad de columnas y lecturas antes del corte.

**Aceptación:** las siete pruebas dejan evidencia y el proceso de despliegue usa un rol específico. El plan de recuperación especifica cuándo volver a una versión compatible y cuándo restaurar requiere reconciliar las escrituras posteriores; una reversión de código no deshace datos automáticamente.

### Arranque actual (AC-101)

Lectura del código de `6c3afbe` del 1 de diciembre de 2026, con los totales actualizados por la columna `valux_payouts.sale_ids` de AC-304, sin acceso a ninguna base: la comparación con cada entorno es AC-002.

- `crm()` llama una vez por proceso a `ensureSchema()`, que ejecuta las 196 sentencias de `STATEMENTS` una por una, cada una en su propia solicitud y sin transacción común ([db.ts:53](../src/lib/crm/db.ts#L53)). Si una falla, la llamada siguiente empieza otra vez desde la primera.
- Son 82 `CREATE TABLE IF NOT EXISTS`, 90 `ALTER TABLE … ADD COLUMN IF NOT EXISTS`, 18 `CREATE [UNIQUE] INDEX IF NOT EXISTS`, 2 `ALTER COLUMN contact_id DROP NOT NULL`, 2 semillas con `ON CONFLICT DO NOTHING` ([0000-linea-base.ts:438](../src/lib/crm/migrations/0000-linea-base.ts#L438)) y 2 rellenos que solo tocan filas incompletas ([0000-linea-base.ts:495](../src/lib/crm/migrations/0000-linea-base.ts#L495), [0000-linea-base.ts:530](../src/lib/crm/migrations/0000-linea-base.ts#L530)). Todas se pueden repetir.
- Con `NODE_ENV=production` siguen dos migraciones de datos de una sola vez, cada una con su marca en `crm_meta`: la de moneda ([currency-migration.ts:4](../src/lib/valux/currency-migration.ts#L4)) y la de matrículas del CRM ([lms-enrollment.ts:6](../src/lib/crm/lms-enrollment.ts#L6)). La segunda ya aplica el patrón que propone este diseño: comprueba la marca, toma `pg_advisory_xact_lock`, vuelve a comprobar y trabaja dentro de la misma transacción ([0002-matriculas-crm.ts:9](../src/lib/crm/migrations/0002-matriculas-crm.ts#L9)). Si corrieron en la base real se sabe por esas marcas, que AC-002 debe leer.
- La suite aislada crea cada esquema con las mismas sentencias, pero en una sola transacción ([check-lms-isolated.cjs:62](../scripts/check-lms-isolated.cjs#L62)), y no ejecuta las migraciones de producción al crearlo; la de matrículas se prueba aparte en [check-lms-access-delivery.ts](../scripts/check-lms-access-delivery.ts).

Consecuencias que el ejecutor debe resolver:

1. Cada instancia nueva hace al menos 196 consultas antes de su primera operación con la base.
2. El rol de la aplicación necesita permisos para crear y alterar tablas.
3. `IF NOT EXISTS` no corrige una columna o un índice que ya exista con otra definición; solo la comparación de AC-002 lo detecta.
4. PostgreSQL bloquea la tabla en `ALTER TABLE` y `CREATE INDEX` antes de comprobar `IF NOT EXISTS`. Cuánto espera una instancia nueva detrás de una consulta larga, y cuánto hace esperar a las demás, se mide en la copia de AC-004.

### Diseño del ejecutor para Neon (AC-101)

- **Migraciones:** archivos inmutables `src/lib/crm/migrations/NNNN-nombre.ts`, cada uno con una lista ordenada de sentencias, como `STATEMENTS` hoy. Su checksum es el SHA-256 de las sentencias unidas por saltos de línea.
- **Control:** tabla `schema_migrations (id TEXT PRIMARY KEY, checksum TEXT NOT NULL, applied_at TIMESTAMPTZ NOT NULL DEFAULT now())`.
- **Exclusión:** el cliente HTTP no garantiza la misma sesión entre solicitudes, así que un bloqueo de sesión no protege nada. Cada migración se aplica en una sola llamada a `sql.transaction`, que ejecuta todas sus consultas en una transacción, en este orden: `pg_advisory_xact_lock` con clave fija; un bloque `DO` que lanza un error propio si la migración ya figura en `schema_migrations`; sus sentencias; su fila de control. Un segundo ejecutor espera el bloqueo y, al obtenerlo, recibe ese error y pasa a la siguiente. Si algo falla, se revierten juntos los efectos y el registro. Es el patrón de `migrateCrmEnrollments`, con una tabla en lugar de una marca.
- **Comprobación inicial:** antes de aplicar nada, el ejecutor lee `schema_migrations` y se detiene si una migración aplicada cambió de checksum o ya no existe.
- **Sentencias sin transacción**, como `CREATE INDEX CONCURRENTLY`: cada una en su propia migración, aplicada fuera de transacción; el registro se escribe después de comprobar en `pg_index` que el índice es válido, y uno inválido se elimina y se repite. Ninguna de las 196 actuales lo necesita.
- **Línea base:** [`0000-linea-base`](../src/lib/crm/migrations/0000-linea-base.ts) contiene las sentencias de `STATEMENTS`, que la aplicación importa desde ahí. Deja de cambiar cuando se registre por primera vez en una base real. Hasta entonces, el DDL nuevo se sigue añadiendo al final, porque el arranque es lo único que actualiza las bases. En una base vacía se aplica como cualquier migración. En una existente se registra solo cuando la comparación de AC-002 no muestra divergencias sin explicar; como sus sentencias se pueden repetir, aplicarla no cambia una base que ya coincide.
- **Migraciones de datos de producción:** las de moneda y matrículas pasan a ser migraciones explícitas que respetan sus marcas, para no repetirse donde ya corrieron.
- **Dónde corre:** un comando propio con una identidad de DDL distinta de la de la aplicación, ejecutado a mano o en un trabajo de CI con aprobación. Nunca en el arranque ni en el build de Vercel, que también construye previews.
- **Transición (AC-103 y AC-104):** mientras la aplicación siga ejecutando `STATEMENTS`, los dos caminos solo repiten la línea base. Los cambios nuevos van solo en migraciones y se despliegan en dos pasos: primero el esquema compatible, después el código que lo usa. Al retirar `STATEMENTS`, el arranque hace una sola consulta de la última migración aplicada y avisa si es anterior a la que necesita el código.

| Prueba mínima | Cómo se ejecuta en la suite aislada |
|---|---|
| 1. Instalación vacía | Esquema nuevo creado por el ejecutor; su catálogo se compara con el que crea `STATEMENTS`. |
| 2. Versión anterior | Esquema con la línea base y datos sintéticos; el ejecutor aplica el resto y los conteos se conservan. |
| 3. Repetición | Segunda ejecución sin filas nuevas en `schema_migrations` ni cambios de catálogo. |
| 4. Dos ejecutores | Dos ejecuciones en paralelo: cada migración figura una vez y ninguna ejecución falla por otro motivo. |
| 5. Error intermedio | Migración cuya segunda sentencia falla: no queda registrada ni con efectos, y se aplica tras corregirla. |
| 6. Archivo modificado | Checksum distinto en una migración aplicada: el ejecutor se detiene sin aplicar nada. |
| 7. Transición | Necesita la copia de AC-004: el código anterior y el nuevo contra el esquema ampliado. |

**Estado:** ejecutor implementado en [migrations/index.ts](../src/lib/crm/migrations/index.ts), con el comando `npm run db:migrate` ([migrate.ts](../scripts/migrate.ts)). [check-migrations.ts](../scripts/check-migrations.ts) cubre las pruebas 1 a 6 y el registro de una base creada por el arranque, con las marcas puestas y una donación. Pasa en una base local de prueba y, en Neon, en el CI 46726184435 ([registro](PLAN-PRUEBAS-Y-DECISIONES.md#1-de-diciembre-de-2026--ci-y-despliegue-de-las-migraciones-y-correcciones)). **No se ha ejecutado en ninguna base real.**

- Sin `--apply`, el comando solo muestra lo pendiente. Usa únicamente `MIGRATION_DATABASE_URL`; no lee `DATABASE_URL` ni los archivos `.env`. Si la base ya tiene tablas y no tiene historial, además pide `--linea-base-comparada`. Esa opción la pone quien ha hecho la comparación: el comando no la hace.
- Además de lo diseñado, se detiene si lo aplicado no coincide, en orden, con el comienzo de la lista. Así detecta una migración con un número anterior que llega tarde desde otra rama.
- Las sentencias que no admiten transacción no están implementadas, porque no hay ninguna.
- Faltan la prueba 7 y la comparación con una copia representativa (AC-102, con la copia de AC-004). Después, crear los esquemas de prueba con el ejecutor (AC-103), retirar el DDL del arranque y separar los permisos (AC-104).

## B3. Restricciones y relaciones

Orden recomendado, sujeto a inventario y políticas:

1. **Cursos y contenido:** detectar lecciones con curso inexistente, sección inexistente o sección de otro curso. Corregir con revisión; luego considerar clave compuesta que garantice que la sección pertenece al curso correspondiente. Tratar lecciones sin sección según producto.
2. **Matrícula y progreso:** cuantificar filas con `contact_id`, `person_id`, ambos o ninguno. Definir identidad canónica y mapear de forma verificable. Asegurar unicidad solo después de resolver colisiones y definir conservación de historial.
3. **Docencia y acceso:** revisar `teacher_id` y referencias a personas; definir si un docente puede ser desactivado sin eliminar contenidos. Usar restricciones y política de eliminación acordes a esa decisión.
4. **Finanzas:** relacionar ventas, suscripciones y liquidaciones con actores o copias históricas. Para datos históricos, puede ser preferible una referencia opcional más snapshot inmutable a un borrado en cascada.
5. **Validación gradual:** en tablas grandes evaluar restricciones agregadas sin validar de inmediato y validarlas después de limpiar; verificar compatibilidad y bloqueos reales. Índices concurrentes, cuando se justifiquen, requieren un paso fuera de transacción y recuperación apropiada.

Para cada corrección de datos: capturar conteos y claves mínimas en entorno seguro; ejecutar por lotes idempotentes; registrar cada decisión ambigua; comprobar invariantes y conservar un camino de recuperación. No eliminar huérfanos automáticamente si contienen progreso o dinero.

## C. Identidad y permisos

### Modelo de transición

1. Mantener ambos identificadores durante la migración y definir el dueño de cada tipo de dato. Un contacto puede existir sin cuenta académica.
2. Crear relación de correspondencia solo para vínculos verificados; registrar origen, fecha y método de verificación. Evitar suponer que un correo compartido o cambiado demuestra identidad.
3. Completar la relación en lotes; conflictos y duplicados quedan en una cola de revisión. Revisar compras, acceso manual, progreso y certificados antes de cualquier fusión.
4. Pasar lecturas gradualmente al identificador elegido; instrumentar diferencias con la lectura anterior y evitar autorizaciones dobles contradictorias.
5. Al demostrar equivalencia y resolver filas ambiguas, validar `NOT NULL`/FK/únicos que correspondan. Conservar mapa de equivalencias y política de borrado.

### Matriz mínima de acceso

| Situación | Decisión que debe verificarse |
|---|---|
| Alumno activo con compra válida | Acceso a curso y recursos permitidos; progreso conservado. |
| Suscripción activa al nivel requerido | Acceso durante periodo válido; no crear compra permanente implícita. |
| `past_due` de Stripe | Política actual: conservar acceso hasta fin del periodo pagado; sin ampliarlo por el evento. |
| Suscripción vencida | Acceso de suscripción denegado, sin afectar otra compra válida. |
| Compra reembolsada | Aplicar política de producto; no revocar un derecho independiente sin motivo. |
| Acceso manual | Preservar comportamiento actual hasta acordar expiración o revocación. |
| Curso pausado para alumno | Restringir según política y conservar matrícula, progreso y evidencia. |
| Usuario inactivo | Aplicar la política de bloqueo de forma consistente. |
| Profesor/editor del curso y ajeno | Permitir solo funciones del ámbito asignado; comprobar recursos privados. |
| Usuario anónimo | Solo catálogo y material expresamente público. |

Probar la misma matriz en páginas, acciones de servidor, rutas de archivos, video, preguntas, reseñas y certificados. Incluir solicitudes directas y estados cambiados entre lectura y escritura. **No asumir que este cuadro ya está garantizado por todas las rutas.**

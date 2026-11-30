# Implementación: migraciones, integridad e identidad

Complementa el [plan maestro](PLAN-MAESTRO-ACADEMIA.md). Estado: propuesta; ninguna sentencia de este documento se ha ejecutado. Antes de tocar datos reales se debe confirmar el entorno, ensayar en una copia y disponer de recuperación comprobada.

## Situación que condiciona la implementación

- [`db.ts`](../src/lib/crm/db.ts) mantiene `STATEMENTS` y el arranque de la conexión también invoca migraciones de datos bajo condiciones del entorno. El esquema evolucionó con `ALTER TABLE`, no solo con las declaraciones iniciales.
- [`lms-enrollment.ts`](../src/lib/crm/lms-enrollment.ts) contiene migración de matrículas del CRM. Su ejecución, reintentos y efectos deben quedar explícitos antes de retirarla.
- [`check-lms-isolated.cjs`](../scripts/check-lms-isolated.cjs) extrae textualmente `STATEMENTS` para crear cada esquema de pruebas. Mover el esquema sin actualizar el ejecutor dejaría de probar la estructura real.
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

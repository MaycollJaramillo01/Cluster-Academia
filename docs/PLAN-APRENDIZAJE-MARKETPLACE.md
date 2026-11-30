# Implementación: aprendizaje, contenido y marketplace

Propuesta ligada al [plan maestro](PLAN-MAESTRO-ACADEMIA.md). No representa funcionalidad implementada. La prioridad de cada ampliación depende de los recorridos que se decidan ofrecer; el producto no necesita implementar simultáneamente todas las capacidades de un marketplace grande.

## Base existente

Hay cursos, secciones, lecciones, recursos, borradores de revisión, matrículas, progreso, misiones, tareas, reseñas, preguntas y certificados. Consultar [análisis de esquema](ANALISIS-BASE-DATOS-ACADEMIA.md) para las relaciones y límites. Puntos de entrada: [misiones](../src/lib/valux/mission.ts), [acciones de tareas](../src/lib/valux/assignment-actions.ts), [certificados](../src/lib/valux/certificate-actions.ts), [datos y autorización](../src/lib/valux/data.ts).

## G1. Curso y publicación

**Objetivo:** editar contenido sin romper el acceso, el progreso ni la evidencia existente.

1. Inventariar operaciones actuales de crear borrador, editar, publicar, mover y retirar lecciones. Identificar dónde se genera un ID nuevo y cómo se preserva el ID de origen.
2. Definir qué cambios son compatibles con alumnos existentes: corrección de texto, sustitución de video, nueva lección, retirada, cambio de orden y cambio de preguntas.
3. Corregir relación entre curso, sección y lección después de comprobar datos; validar autorización del autor en cada escritura.
4. Para publicación concurrente, verificar la versión de origen y rechazar o resolver cambios divergentes; no sobrescribir de forma silenciosa una revisión más reciente.
5. Solo si se necesita evidencia reproducible, agregar versiones publicadas inmutables de curso/lección, enlazadas a la identidad estable de contenido. Fijar qué versión usa cada matrícula o intento y cómo se notifican actualizaciones.
6. Migrar en modo compatible: conservar representación antigua, generar versiones iniciales verificables, comparar lecturas y cortar solo tras pruebas. Un borrador histórico ya sobrescrito no puede reconstruirse automáticamente.

**Pruebas:** editar dos veces desde la misma versión; publicar con alumnos a mitad; añadir y retirar clase; mover entre secciones; acceso previo y nuevo; volver a versión compatible; recuperación tras fallo de publicación.

**Aceptación:** el alumno no pierde progreso sin política explícita; el docente ve conflictos de edición y toda publicación mantiene integridad del curso.

## G2. Progreso y evaluación

### Evolución gradual

- Conservar la misión de texto actual y sus reglas mientras se especifica la versión ampliada.
- Si se requiere cuestionario versionado, modelar definición publicada, preguntas, opciones, regla de calificación, intento, respuestas y resultado. El intento referencia una versión fija; claves de respuesta se conservan solo del lado del servidor.
- Versionar las tareas y, si se necesita historial, separar cada entrega de su revisión; el contador de intentos actual no equivale a conservar todas las respuestas. Definir límite de reintentos, plazos y revisión docente.
- Las escrituras de progreso deben ser idempotentes y no otorgar puntos varias veces ante solicitudes repetidas. Decidir cuándo un cambio de contenido invalida o conserva una aprobación.
- Migrar las misiones parseables a una versión inicial, comparar contenido y corrección con el parser existente, y enviar a revisión los casos ambiguos. No fabricar intentos históricos que nunca fueron guardados.

### Pruebas

Dos envíos simultáneos, reintentos repetidos, respuestas incorrectas y correctas, cambio de preguntas mientras hay un intento iniciado, docente ajeno, alumno sin acceso, eliminación de clase, recuperación de progreso y rechazo de intentos posteriores al cierre según política.

**Aceptación:** un resultado se puede explicar con la definición y respuestas realmente almacenadas; los datos no disponibles históricamente se marcan como desconocidos.

## G3. Certificados

1. Documentar reglas de elegibilidad actuales y decidir si exigen completar todas las lecciones, aprobar evaluaciones, tareas o un mínimo de avance.
2. Mantener una instantánea de lo emitido: identidad mostrada, curso, fecha y regla o versión si se requiere trazabilidad. No modificar retroactivamente constancias sin registrar una nueva emisión.
3. Separar compartir un enlace de validez del certificado. Si se necesita revocación, definir motivo, actor, fecha, apelación y comportamiento público; evitar revelar datos personales excesivos.
4. Probar solicitudes simultáneas, progreso incompleto, pérdida de acceso posterior, curso modificado o retirado, enlaces revocados y reemisión.

**Aceptación:** cada constancia verificable corresponde a una emisión real y una regla documentada; un cambio de nombre o curso no altera silenciosamente la evidencia original.

## G4. Medios, accesibilidad y seguridad

- Inventariar video Bunny, enlaces de terceros y Blob privado; para cada tipo describir quién sirve los bytes, cómo se valida el acceso y cuánto dura una URL o token.
- Definir carga, procesamiento, estado, subtítulos/transcripciones, reemplazo y limpieza de archivos. No borrar un recurso compartido mientras una versión válida lo referencie.
- Comprobar alumno con acceso, alumno sin acceso, sesión caducada, recurso gratuito y enlace ya emitido. Evaluar configuración del proveedor además de la autorización de aplicación.
- Fijar objetivos de subtítulos, teclado, lector de pantalla, contraste y dispositivos en función de la audiencia; probar con material de ejemplo.

**Aceptación:** el flujo anunciado se puede reproducir y navegar; recursos privados tienen controles comprobados en aplicación y proveedor para el alcance implementado.

## H1. Docentes y moderación

**Mínimo:** solicitud o alta, verificación por personal autorizado, ámbito de edición por curso, revisión antes de publicar, historial de cambios y canal de soporte.

**Si se incorporan varios docentes:** crear relación curso-persona-rol con vigencia, prohibir duplicados de rol activo y especificar quién puede editar, publicar, responder y consultar finanzas. Los porcentajes de reparto deben tener periodo de validez, total y tratamiento histórico. No reinterpretar ventas anteriores al cambiar participantes.

**Pruebas:** profesor dueño, colaborador, profesor ajeno, administrador y cuenta desactivada; cambios concurrentes de rol y curso; docente retirado con ventas históricas.

## H2. Catálogo y descubrimiento

1. Definir campos mínimos: título, descripción, objetivos, requisitos, idioma, nivel, categoría, duración, autor, estado, precio y disponibilidad.
2. Normalizar categorías o etiquetas solo cuando exista necesidad de filtros consistentes; conservar historial de URL si cambian identificadores públicos.
3. Implementar búsqueda y orden con criterios estables y paginación; proteger rutas no publicadas. Medir volumen y consultas antes de elegir índices adicionales o un servicio externo.
4. Definir cómo se calculan puntuación, número de reseñas y duración; excluir contenido oculto o no elegible según política.
5. Añadir recomendaciones, promociones segmentadas o búsqueda avanzada únicamente con hipótesis de producto, consentimiento y métricas.

**Aceptación:** un curso publicado aparece con datos correctos y uno retirado no se ofrece como comprable; filtros y paginación mantienen orden estable.

## H3. Servicio y confianza

- Diseñar un caso de soporte con actor, asunto, orden o curso relacionado, estado, historial y permisos. No incluir datos de pago sensibles que deba custodiar el proveedor.
- Documentar devoluciones, disputas, denuncias de contenido, apelaciones y revisión de reseñas. Separar decisiones automáticas de revisión humana.
- Registrar acciones administrativas críticas con actor, motivo, fecha y objeto; definir retención y acceso al registro.
- Preparar exportación o eliminación de datos, excepciones de conservación y solicitudes del titular según las obligaciones aplicables.

## H4. Métricas de producto

Definir eventos y denominadores antes de crear paneles: visita de catálogo → compra confirmada; matrícula → primera lección; cohorte → finalización; intento → aprobación; reembolso por cohorte y moneda. Documentar zona horaria, deduplicación, retraso y condiciones de inclusión. La medición de un resultado no sustituye su conciliación financiera.

## Entregas recomendadas

| Entrega | Dependencia | Valor comprobable |
|---|---|---|
| Contenido consistente y permisos | diagnóstico de integridad y matriz de acceso | edición y consumo sin referencias cruzadas |
| Publicación con conflictos controlados | contenido consistente | no se pierden cambios concurrentes |
| Evaluación con historial | política académica y modelo de versión | intentos y calificaciones explicables |
| Constancias verificables | reglas de aprobación y privacidad | emisión y verificación controladas |
| Medios protegidos y accesibles | configuración de proveedores | experiencia reproducible con acceso correcto |
| Marketplace ampliado | contratos y pagos conciliables | colaboración y liquidación según modelo elegido |

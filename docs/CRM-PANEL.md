# Panel comercial

## Recorridos

- En **Resumen** se consultan el total de contactos, el valor abierto, los pedidos pagados en USD y las citas del mes. El gráfico de altas compara 7, 30 o 90 días naturales con el período anterior en horario de Honduras. El selector afecta solo a ese gráfico. La tasa de cierre se calcula sobre ganadas y perdidas. Los seguimientos priorizan las fechas vencidas y después las de hoy.
- En **Contactos** la búsqueda admite nombre, correo y teléfono. La ficha reúne datos de contacto, notas, mensajes, solicitudes, oportunidades y citas. La cronología muestra hasta 50 entradas ordenadas por fecha, incluidas las citas programadas.
- En **Academia**, dentro de la ficha, la consulta usa una coincidencia única de correo normalizado para mostrar compras sin reembolso y progreso. No crea identidades ni cambia el acceso. Los pedidos de la tienda en USD se presentan separados de las ventas académicas en HNL. Los datos académicos son de consulta para superadministración.
- En **Embudo** se puede buscar por título, nombre o correo y filtrar por responsable. En la vista de varias etapas se arrastra la oportunidad hasta la columna de destino. En móvil y con teclado se abre **Editar seguimiento**, se selecciona la etapa y se guarda. Se conserva la revisión para evitar que una pestaña sobrescriba a otra.
- El rol Comercial solo ve sus oportunidades. La ficha completa, las métricas generales, la asignación y la gestión de equipo siguen reservadas a superadministración.

## Operación diaria

| Área | Uso y alcance |
| --- | --- |
| Embudo → Tareas y agenda | Crea tareas con fecha para una oportunidad, reprográmalas, complétalas o vuelve a abrirlas. La agenda también muestra próximos contactos de oportunidades abiertas. Los seguimientos se editan en el tablero. Las citas con horario mantienen su agenda en Citas. |
| Embudo → Rendimiento | El período filtra por fecha de creación, en horario de Honduras. Muestra el valor ganado y abierto en USD, la tasa de cierre y los seguimientos vencidos por responsable actual. No hay atribución histórica de cierres ni de comisiones. |
| Contactos → Segmentación avanzada | Combina texto, antigüedad, membresía, país, origen, etapa, etiqueta incluida y excluida. Aplica los filtros antes de guardar el segmento. Al reabrirlo se consultan los datos actuales. Quitar un segmento conserva las personas. El etiquetado masivo opera sobre la selección de la página actual. |
| Contactos → Importar contactos | Usa el modelo CSV en UTF-8. Se aceptan coma y punto y coma. Las etiquetas van separadas por la barra vertical. Revisa el resumen antes de confirmar. Máximo 5000 registros y 2 MB. Los correos duplicados se omiten, sin sobrescribir contactos. La membresía solo informa al CRM. |
| Contactos → Exportar segmento CSV | Exporta todas las páginas del filtro aplicado. Sin filtros incluye la lista completa. Se protegen las celdas que podrían interpretarse como fórmulas. |
| Mensajes → Plantillas | Redacta el asunto y el cuerpo en texto plano. El saludo se añade al enviar. La descripción es interna. La campaña en borrador y el paso de flujo reciben una copia del contenido. Editar la plantilla no los modifica. |
| Mensajes → Automatizaciones | Ordena hasta 50 pasos de correo, espera y etiqueta con las flechas. El flujo es lineal. Guardar el borrador no lo activa. Las esperas se procesan a partir del vencimiento en la próxima ejecución del cron. |

Comercial ve únicamente sus oportunidades, tareas y métricas. Al reasignar una oportunidad, sus tareas pasan al responsable actual. Superadministración accede a toda la operación. Las modificaciones de tareas, plantillas y secuencias comprueban la versión antes de guardar.

La migración `0006-operacion-crm` añade tareas, segmentos, el cuerpo de las plantillas y las versiones de edición. Las columnas se añaden sin modificar las migraciones anteriores. Los contactos importados quedan fuera de los flujos por defecto. Inscribirlos requiere marcar la casilla y tener las operaciones habilitadas. Activar un flujo exige confirmación. Pausar impide reservar nuevos trabajos, aunque un envío ya iniciado puede terminar. Al reanudar, los trabajos anteriores conservan la secuencia guardada al inscribirse. No se habilita WhatsApp ni SMS desde este editor.

## Prioridades y proyección

En **Embudo → Prioridades** cada oportunidad abierta aparece una vez. Se compara el próximo contacto con la primera tarea pendiente. Si coinciden, se muestra la tarea. Los grupos se ordenan por actividades vencidas, para hoy, sin fecha y próximas. Dentro del grupo se muestra primero la fecha más antigua y, en caso de empate, el mayor valor. La fecha de referencia corresponde a Honduras.

- El buscador cruza nombre del contacto y título de la oportunidad. Se puede filtrar por etapa. Superadministración también puede seleccionar un vendedor o ver las oportunidades sin asignar.
- **Editar seguimiento** permite actualizar la etapa, la fecha de contacto y el siguiente paso. Solo superadministración puede reasignar una oportunidad. Al guardar se actualizan las prioridades. Las tareas se reprograman en la agenda.
- **Crear tarea** y **Ver tareas** abren la agenda de la oportunidad. Para volver a todas se usa **Ver agenda completa**.
- **Proyección** conserva los filtros y usa únicamente las oportunidades abiertas. Las probabilidades iniciales se definen en Ajustes. Los valores de ejemplo son 10 % en Nuevo, 35 % en Calificado y 65 % en Propuesta. Son supuestos ajustables para comparar escenarios. No se han estimado a partir de las ventas históricas de Cluster.
- Se multiplica el importe de cada oportunidad por la probabilidad de su etapa, se redondea a centavos y se suma por etapa. Si se introduce una meta en USD, se muestra cuánto faltaría para cubrirla. El resultado no predice una fecha de cierre ni un ingreso mensual.
- Al alternar entre las dos vistas se conservan los ajustes. Al recargar se restablecen. Superadministración puede descargar el detalle filtrado en CSV con los porcentajes aplicados. El archivo no incluye teléfonos ni correos de los contactos. Debe tratarse como información comercial interna.

## Atención y propuestas comerciales

| Ubicación | Uso | Acceso |
| --- | --- | --- |
| Mensajes → Bandeja | Busca por persona, teléfono, correo o último mensaje. Filtra por el último canal y estado. Guarda una respuesta en borrador, usa una plantilla o añade la firma comercial. Marca la conversación como resuelta o vuelve a abrirla. Un nuevo mensaje entrante vuelve a generar un pendiente. | Superadministración |
| Campana o Embudo → Avisos | Muestra tareas, seguimientos, vencimientos de cotizaciones emitidas y, para superadministración, mensajes pendientes o sin entrega confirmada. La lectura es individual y reversible. Una nueva revisión o el cambio a hoy o vencido genera un aviso nuevo. | Superadministración y Comercial, según asignación |
| Contactos → Duplicados | Revisa grupos de correos normalizados, teléfonos completos con entre 8 y 15 dígitos o nombres compuestos que coinciden al quitar tildes. El nombre puede corresponder a personas distintas. Marcar como revisado es una preferencia individual. Los registros quedan intactos y los cambios de datos vuelven a mostrar el grupo. | Superadministración |
| Embudo → Cotizaciones | Elige una oportunidad, escribe el alcance y agrega hasta 30 conceptos con cantidades enteras y precios unitarios en USD. El descuento porcentual entero se aplica al subtotal y se redondea a centavos. No se agregan impuestos automáticos. | Superadministración y Comercial, según asignación actual |
| Embudo → Actividad | Consulta por persona y tipo de acción. Incluye altas y cambios de oportunidad, tareas, notas añadidas, cambios de estado de conversaciones, intentos de respuesta, cotizaciones y ajustes. No guarda el cuerpo de las notas ni del correo en el historial. | Superadministración |
| Embudo → Ajustes | Personaliza empresa, firma, términos comerciales, vigencia, anticipación de alertas y probabilidades por etapa. La configuración es común para el equipo. | Superadministración |

### Ciclo de una propuesta

1. Guarda el borrador para obtener un número y revisar la copia descargable. Las líneas se expresan en USD, con precios de hasta dos decimales. El formato PDF usa texto latino sin emojis.
2. Antes de emitir, revisa titular, importe y vencimiento. Al emitir, el documento conserva los datos guardados. Descargar o emitir no envía mensajes, no crea pedidos y no cambia la etapa.
3. Usa **Crear copia** para preparar una revisión. Una anulación confirmada es definitiva. El PDF identifica el estado del documento.
4. Los documentos siguen a la oportunidad al reasignarla. El borrado de un contacto elimina sus oportunidades y sus documentos asociados. Descarga los documentos que debas conservar antes de borrar un contacto.

### Alcance de la verificación

La migración `0007-centro-comercial` añade el registro de acciones desde su instalación, sin reconstruir actividad pasada. El contador de avisos se actualiza al cargar el panel. Este bloque no modifica el cron. Los canales WhatsApp y SMS se muestran solo para consultar mensajes en la bandeja. El correo requiere un destinatario válido, configuración del proveedor, operaciones habilitadas y confirmación explícita.

## Referencias de producto

| Producto y página consultada | Decisión |
| --- | --- |
| [Attio, Dashboards](https://attio.com/help/reference/managing-your-data/dashboard-and-reports/dashboards) | Agrupar los informes en el resumen y dejar la búsqueda accesible en la cabecera. |
| [HubSpot, Record page layout](https://knowledge.hubspot.com/records/work-with-records) | Separar identidad, actividad y registros relacionados en la ficha. |
| [Pipedrive, Pipeline view](https://support.pipedrive.com/en/article/how-are-deals-ordered-in-the-pipeline-view) | Ordenar las oportunidades por siguiente contacto y marcar las vencidas. |
| [Pipedrive, Move deals](https://support.pipedrive.com/en/article/how-can-i-move-a-deal-to-another-pipeline) | Permitir mover una tarjeta con arrastre o con el selector de etapa. |
| [HubSpot, Create tasks](https://knowledge.hubspot.com/tasks/create-tasks) | Relacionar la tarea con la oportunidad y su vencimiento. |
| [HubSpot, Create segments](https://knowledge.hubspot.com/segments/create-active-or-static-lists) | Guardar los criterios y volver a aplicar los filtros. |
| [Mailchimp, Preview and Test](https://mailchimp.com/help/preview-and-test-your-email-campaign/) | Previsualizar el correo con un destinatario ficticio durante la edición. |
| [HubSpot, Create workflows](https://knowledge.hubspot.com/workflows/create-workflows) | Separar la inscripción, las acciones y la activación. |
| [Pipedrive, Deal performance](https://support.pipedrive.com/en/article/insights-reports-deal-performance) | Comparar cantidades y valores agrupados por responsable. |
| [Mailchimp, Import contacts](https://mailchimp.com/help/import-contacts-mailchimp/) | Revisar el resumen antes de confirmar las altas. |
| [Pipedrive, Deal order](https://support.pipedrive.com/en/article/how-are-deals-ordered-in-the-pipeline-view) | Priorizar la actividad vencida y mostrar la fecha junto a cada oportunidad. |
| [Pipedrive, Probability](https://support.pipedrive.com/en/article/probability-in-pipedrive) | Mostrar el valor abierto y el ponderado por separado con probabilidades por etapa. |
| [HubSpot, Conversations inbox](https://knowledge.hubspot.com/inbox/use-the-conversations-inbox) | Mantener la lista de conversaciones y la respuesta en una sola vista. |
| [GitHub, Managing notifications](https://docs.github.com/en/subscriptions-and-notifications/how-tos/viewing-and-triaging-notifications/managing-notifications-from-your-inbox) | Separar avisos leídos y pendientes y permitir revertir la marca. |
| [HubSpot, Deduplicate records](https://knowledge.hubspot.com/records/deduplication-of-records) | Comparar identificadores antes de tomar decisiones sobre contactos. |
| [HubSpot, Create and send quotes](https://knowledge.hubspot.com/quotes/create-and-send-quotes) | Separar conceptos, condiciones y revisión de la cotización. |
| [HubSpot, Account activity history](https://knowledge.hubspot.com/account-management/view-and-export-account-activity-history) | Filtrar los cambios de operación y configuración por actor y tipo. |

Se consultaron páginas públicas de ayuda. La versión móvil se comprobó en la implementación local con datos ficticios.

## Verificación

La lógica de prioridades, proyección y CSV se verifica sin conexión mediante `node --import tsx scripts/check-crm-planning.ts`.

Ejecutar el resto con una base aislada y los proveedores simulados.

```sh
npm run test:lms -- check-crm-center.ts check-operacion-crm.ts check-phase4-regressions.ts check-migrations.ts check-queue-recovery.ts check-crm-insights.ts check-seguimiento-comercial.ts check-listados-avisos.ts check-crm-ingest.ts check-security-regressions.ts
npx tsc --noEmit
npm run lint
npm run build
npx astryx doctor --built .next
```

Las pruebas del panel no sustituyen la conciliación ni la validación con los proveedores del [corte del CRM](CORTE-CRM.md).

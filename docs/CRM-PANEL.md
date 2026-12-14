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

Se consultaron páginas públicas de ayuda. La versión móvil se comprobó en la implementación local con datos ficticios.

## Verificación

Ejecutar con una base aislada y los proveedores simulados.

```sh
npm run test:lms -- check-operacion-crm.ts check-phase4-regressions.ts check-migrations.ts check-queue-recovery.ts check-crm-insights.ts check-seguimiento-comercial.ts check-listados-avisos.ts check-crm-ingest.ts check-security-regressions.ts
npx tsc --noEmit
npm run lint
npm run build
npx astryx doctor --built .next
```

Las pruebas del panel no sustituyen la conciliación ni la validación con los proveedores del [corte del CRM](CORTE-CRM.md).

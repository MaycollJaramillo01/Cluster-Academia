# Panel comercial

## Recorridos

- En **Resumen** se consultan el total de contactos, el valor abierto, los pedidos pagados en USD y las citas del mes. El gráfico de altas compara 7, 30 o 90 días naturales con el período anterior en horario de Honduras. El selector afecta solo a ese gráfico. La tasa de cierre se calcula sobre ganadas y perdidas. Los seguimientos priorizan las fechas vencidas y después las de hoy.
- En **Contactos** la búsqueda admite nombre, correo y teléfono. La ficha reúne datos de contacto, notas, mensajes, solicitudes, oportunidades y citas. La cronología muestra hasta 50 entradas ordenadas por fecha, incluidas las citas programadas.
- En **Academia**, dentro de la ficha, la consulta usa una coincidencia única de correo normalizado para mostrar compras sin reembolso y progreso. No crea identidades ni cambia el acceso. Los pedidos de la tienda en USD se presentan separados de las ventas académicas en HNL. Los datos académicos son de consulta para superadministración.
- En **Embudo** se puede buscar por título, nombre o correo y filtrar por responsable. En la vista de varias etapas se arrastra la oportunidad hasta la columna de destino. En móvil y con teclado se abre **Editar seguimiento**, se selecciona la etapa y se guarda. Se conserva la revisión para evitar que una pestaña sobrescriba a otra.
- El rol Comercial solo ve sus oportunidades. La ficha completa, las métricas generales, la asignación y la gestión de equipo siguen reservadas a superadministración.

## Referencias de producto

| Producto y página consultada | Decisión |
| --- | --- |
| [Attio, Dashboards](https://attio.com/help/reference/managing-your-data/dashboard-and-reports/dashboards) | Agrupar los informes en el resumen y dejar la búsqueda accesible en la cabecera. |
| [HubSpot, Record page layout](https://knowledge.hubspot.com/records/work-with-records) | Separar identidad, actividad y registros relacionados en la ficha. |
| [Pipedrive, Pipeline view](https://support.pipedrive.com/en/article/how-are-deals-ordered-in-the-pipeline-view) | Ordenar las oportunidades por siguiente contacto y marcar las vencidas. |
| [Pipedrive, Move deals](https://support.pipedrive.com/en/article/how-can-i-move-a-deal-to-another-pipeline) | Permitir mover una tarjeta con arrastre o con el selector de etapa. |

Se consultaron páginas públicas de ayuda. La versión móvil se comprobó en la implementación local con datos ficticios.

## Verificación

Ejecutar con una base aislada y los proveedores simulados.

```sh
npm run test:lms -- check-crm-insights.ts check-seguimiento-comercial.ts check-listados-avisos.ts check-crm-ingest.ts check-security-regressions.ts
npx tsc --noEmit
npm run lint
npm run build
npx astryx doctor --built .next
```

Las pruebas del panel no sustituyen la conciliación ni la validación con los proveedores del [corte del CRM](CORTE-CRM.md).

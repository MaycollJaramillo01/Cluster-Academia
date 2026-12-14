# Corte del CRM

## Estado del 14 de diciembre de 2026

Los cambios están preparados en dos ramas locales. La web comercial usa `maycoll/cierre-emisor`, que integra el [PR 18](https://github.com/MaycollJaramillo01/Cluster/pull/18) y los cambios de main. El panel y el receptor usan `maycoll/cierre-crm` en Cluster-Academia. El corte sigue pendiente.

Se verificó la restauración de una copia lógica cifrada de 33 tablas del CRM de destino en PostgreSQL local en memoria. Contiene 8 contactos y 10 formularios. El respaldo cubre datos del CRM y excluye credenciales, cuentas, archivos y datos del LMS. El recuento del destino mostró dos filas en la cola de correo académico. No se ejecutó esa cola.

La conexión local anterior de Cluster devolvió HTTP 402 por cuota agotada. La conexión de producción de cluster-media-web es sensible y el servidor también admite Vercel Connect. Hay que confirmar la base activa antes de conciliar. El nombre opcional `CRM_SOURCE_READONLY_URL` sirve para facilitar una conexión local de lectura. La aplicación no depende de esa variable.

## Resultados locales

Pasaron 32 suites aisladas de Cluster-Academia y 13 del emisor en Cluster. Después de ajustar la activación del cron se repitieron las cinco suites afectadas de ingesta, aislamiento del cron, seguimiento comercial, colas y seguridad. También pasó la prueba entre repositorios. Al terminar quedaban cero esquemas temporales. Las pruebas de envío usaron proveedores simulados.

Playwright verificó el inicio de sesión y el segundo factor con usuarios de prueba, la asignación desde escritorio a 1440 píxeles, el doble envío de una oportunidad, la edición desde móvil a 390 píxeles y el rechazo de una edición obsoleta en una segunda pestaña. Ambos proyectos compilaron y Astryx Doctor no registró fallos. Faltan los formularios reales de Preview, una bandeja controlada y la conciliación de origen.

## Pruebas reproducibles

- En cada repositorio usar Node 22, `npm ci`, `npx tsc --noEmit`, `npm run build` y `npx astryx doctor --built .next`.
- Con una base de pruebas aislada en `DATABASE_URL`, ejecutar `npm run test:lms` en ambos repositorios. Verificar la eliminación de los esquemas temporales. Evitar credenciales reales de proveedores durante las pruebas.
- Con ambas ramas en directorios hermanos llamados Cluster y Cluster-Academia, ejecutar en el segundo `npm run test:lms -- check-crm-bridge.ts`. Esta prueba conecta las funciones de reenvío y recepción dentro del mismo proceso y simula cinco respuestas perdidas después de guardar.
- En Preview comprobar cada formulario de la web con datos ficticios, incluido el consentimiento que corresponda, el CAPTCHA, los adjuntos y la confirmación de proveedores. Usar únicamente un dominio y credenciales de prueba, una base separada y una bandeja de correo autorizada. Validar la recepción en la ficha del contacto y el origen en el panel.
- Probar el usuario administrador y un comercial con segundo factor. Confirmar que el comercial no accede a Equipo, solo puede editar sus oportunidades y no puede cambiar su responsable.

## Antes de activar

1. Confirmar el proyecto y la rama de Neon que utiliza el servidor comercial, incluida la resolución de Vercel Connect. Comparar con la base del destino. Comprobar también que los despliegues de la web se corresponden con la versión que se va a actualizar.
2. Acordar una pausa de escritura o registrar un delta final. Renovar los respaldos recuperables de ambos lados y verificar una restauración aislada. Comparar por identificador y contenido los contactos, formularios, notas, etiquetas, consentimientos, bajas, mensajes, oportunidades y trabajos pendientes. Resolver diferencias de correo, relaciones y estados antes de importar solo las altas y modificaciones comprobadas. Evitar reactivar campañas históricas.
3. Revisar las tareas compartidas del cron antiguo. Si todavía gestiona pagos o correos pendientes, conservar su procesamiento hasta acordar la transición del LMS. El indicador del emisor en false también suspende estas tareas. Verificar los webhooks y los proveedores anteriores por separado.
4. Publicar el receptor primero, con `CRM_OPERATIONS_ENABLED=false`, `CRM_INGEST_KEYS` para el hostname www.cluster.marketing y un `CRON_SECRET` válido. Configurar Resend y verificar el remitente y la baja. Mantener Twilio y WhatsApp sin credenciales hasta validarlos.
5. En cluster-media-web configurar juntas `CRM_INGEST_URL` con la ruta HTTPS `/api/crm/ingest` del destino y `CRM_INGEST_TOKEN` con su clave de servidor. Tras validar el paso anterior, usar `CRM_OPERATIONS_ENABLED=false` en el emisor. Su cron sigue reenviando la cola local. Confirmar que el origen conserva los registros de negocio de proveedores y postulaciones. Comprobar que la cola se vacía y que cada envío llega una vez.
6. Activar en cluster-academia `CRM_OPERATIONS_ENABLED=crm-only` para campañas y automatizaciones. Verificar dos ejecuciones del cron y un correo a una cuenta de prueba. El emisor conserva por defecto el seguimiento automático desactivado. Para iniciarlo desde un formulario hace falta pasar `automate: true` después de verificar el permiso correspondiente. Las acciones manuales del panel son independientes de este indicador.
7. Registrar los identificadores de despliegue, recuentos finales y comprobaciones. El valor `true` del destino también habilita tareas del LMS y requiere la conciliación de esos servicios.

## Reversión

Pausar la recepción de formularios durante el cambio. Apagar el cron de destino, registrar los eventos recibidos y preservar la cola del emisor. Drenar o conciliar por sitio e identificador antes de volver a la escritura local. Retirar juntas las variables del emisor cuando no queden trabajos pendientes. Restaurar los despliegues y los indicadores anteriores, comprobar que hay un único escritor y conciliar cualquier alta producida durante la transición. Las columnas nuevas son opcionales y se pueden conservar al revertir el código. Nunca repetir envíos sin confirmar antes el estado del proveedor.

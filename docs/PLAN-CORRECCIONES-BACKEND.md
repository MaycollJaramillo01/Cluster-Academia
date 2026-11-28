# Plan de correcciones del backend

El informe de auditoría identifica los escenarios y las pruebas que los reproducen. Las fases están ordenadas por impacto y dependencia. Las correcciones históricas de ventas y pagos requieren conciliación con los proveedores antes de modificar registros.

## Fase 1. Cobros y liquidaciones

- [x] Corregir la moneda de PayPal en la tienda del CRM y comprobar importe y moneda al confirmar el pago.
- [x] Respetar una comisión general de cero en las ventas nuevas.
- [x] Mantener el estado de una suscripción cuando falle la cancelación en la pasarela.
- [ ] Revisar y conciliar las ventas y liquidaciones históricas afectadas.
- [ ] Coordinar el cálculo y envío de liquidaciones, incluida la recuperación de respuestas inciertas de PayPal.
- [x] Procesar pedidos pagados desde los webhooks cuando el navegador no vuelve al CRM.

La recuperación por webhook requiere registrar en cada proveedor los eventos correspondientes a los endpoints existentes. Los pedidos antiguos con un importe diferente al cobrado quedan pendientes para conciliación.

Avance: la liquidación se reserva atómicamente antes de enviarse y permanece en revisión hasta comprobar el lote y el estado individual en PayPal. La comprobación requiere introducir el identificador del lote; la recuperación automática tras perder la respuesta y la conciliación histórica siguen pendientes.

## Fase 2. Seguridad y sesiones

- [x] Contabilizar intentos MFA de forma atómica.
- [x] Limitar los intentos del primer factor por correo en la base compartida.
- [x] Verificar la caducidad de las sesiones de Academia en el servidor y retirar enlaces de recuperación de los registros.
- [x] Sustituir los límites de acceso por instancia y asegurar el consumo único de tokens de postulaciones.
- [x] Proteger la exportación CSV de fórmulas y verificar permisos en la ruta.

Al desplegar, las sesiones anteriores de Academia dejan de ser válidas y cada persona deberá volver a ingresar. El límite de contraseñas del panel permite diez intentos por correo en una ventana de quince minutos; se comparte entre instancias.

Postulaciones requiere ahora `DATABASE_URL` para leer las credenciales y para los límites distribuidos. Los enlaces anteriores de recuperación dejan de ser válidos; hay que solicitar uno nuevo. Los tokens nuevos se consumen junto con el cambio de contraseña en la base y los hashes restablecidos quedan allí como fuente prioritaria. Un retroceso a una versión anterior debe incluir un plan de migración de esos hashes o un nuevo restablecimiento de contraseñas.

## Fase 3. Persistencia e idempotencia

- [x] Recuperar automatizaciones interrumpidas y registrar el resultado de cada envío.
- [ ] Evitar duplicados de webhooks y coordinar la cola de campañas; falta coordinar la edición de la campaña completa.
- [ ] Garantizar la persistencia y el control de concurrencia de postulaciones, usuarios y vacantes; falta migrar y contrastar los datos históricos en el entorno real.
- [x] Recuperar conciliaciones fallidas y corregir las carreras de captura de contactos.
- [x] Documentar la política actual para el límite de cupones y la identificación de teléfonos.

Avance: la captura de contactos y formularios es atómica y conserva los datos existentes; los mensajes entrantes deduplican por identificador del proveedor y usan el teléfono completo. Las automatizaciones guardan el paso y el resultado de cada envío; los envíos inciertos se dejan en revisión, sin reenvío automático. Las campañas reclaman destinatarios uno por uno y conservan los envíos inciertos. Los trabajos que el sistema anterior ya marcó como completados antes de fallar no pueden identificarse automáticamente.

Postulaciones, usuarios y vacantes nuevos o modificados se guardan en PostgreSQL con control de versión. Los históricos se leen de su almacenamiento anterior y se incorporan a PostgreSQL al modificarlos; no se ha verificado ni migrado el conjunto real. En Vercel, los adjuntos nuevos requieren Blob configurado y se rechazan si falla el almacenamiento. Una reversión a la versión anterior necesita exportar los cambios de PostgreSQL a los archivos históricos, o se ocultarán las modificaciones nuevas.

Política actual de cupones: el límite es orientativo en el momento de iniciar el pago; compras simultáneas pueden superarlo y un pago confirmado no se rechaza. Convertirlo en límite estricto requiere reservas con vencimiento y conciliación con las pasarelas. Los teléfonos se comparan con todos sus dígitos, incluido el código de país; los números incompletos no se fusionan automáticamente con su equivalente internacional.

Los estados `revision` de `automation_jobs` y `campaign_sends` indican que el proveedor podría haber aceptado el envío, aunque no llegó confirmación. El panel de mensajes permite confirmar el envío o autorizar el reenvío después de comprobarlo con el proveedor; registra la decisión y el usuario que la tomó. Una autorización incorrecta puede duplicar el mensaje.

## Fase 4. Integridad y operación

- [ ] Contrastar las referencias del esquema con Neon y resolver huérfanos antes de añadir restricciones. Se preparó `docs/diagnostico-integridad.sql`, de solo lectura; falta ejecutarlo en el entorno real.
- [ ] Corregir la paginación y exportación, los límites de listados, las fechas y los indicadores. Se corrigieron la exportación de contactos, la paginación de ventas, pedidos y suscriptores, el total de la tienda, la fecha de liquidación y el alcance de la finalización; faltan otros listados e indicadores.
- [ ] Revisar reservas, edición concurrente, notificaciones y el estado de suscripciones actualizado por webhooks. Se protegen reservas por operador y se registran invitaciones no confirmadas; la clave y rol del equipo se guardan juntos. Los cambios simultáneos de bloques y pasos ya no sobrescriben otras ediciones. Los avisos de cambio de suscripción consultan el estado actual de Stripe o PayPal con una reserva por suscripción, sin ampliar el periodo pagado. Faltan la edición concurrente de otras entidades, notificaciones adicionales, los casos de suscripción no cubiertos y validación con proveedores reales.
- [ ] Ejecutar pruebas de regresión en una base aislada y validar integraciones en una vista previa con credenciales de prueba. Las pruebas locales usan PGlite y proveedores simulados; faltan Neon y pasarelas de prueba.

La finalización considera la cohorte que completó su primera clase dentro del rango y mide su progreso hasta el final de ese rango. Las reservas sin operador no se comparan con otras; si hay servicio, su duración prevalece sobre la del evento. Los solapamientos ya existentes no se modifican. Una suscripción antigua sin plan mantiene su compatibilidad; un identificador de plan inexistente ya no concede acceso por defecto.

Los avisos a equipo informan cuando el proveedor rechaza el correo y, ante un fallo, esperan cinco minutos antes de permitir otro intento en lugar de suprimirlo durante una hora. Los avisos de postulaciones registran los rechazos HTTP, pero todavía no cuentan con una cola persistente de recuperación. Editar los pasos de una automatización con trabajos pendientes puede cambiar su interpretación por índice y necesita una solución de versionado de flujos.

La sincronización de suscripciones conserva el estado local cuando la pasarela responde con un estado que todavía no tiene una regla definida, como `past_due` de Stripe. Si la suscripción aún no existe localmente, el aviso se ignora; hay que validar la recuperación de ese orden de eventos y el registro real de los webhooks en una vista previa.

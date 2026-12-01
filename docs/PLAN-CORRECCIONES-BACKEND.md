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

Tras revisar el LMS, los webhooks de Checkout identificados como propios se reintentan si llegan antes de guardar el pedido; la aprobación bancaria rechaza referencias ya usadas en otra transferencia mediante una reserva concurrente, y la ruta histórica de PayPal comprueba importe y moneda antes de capturar. La referencia bancaria se compara sin distinguir mayúsculas ni espacios externos; dado que aún no se guarda una cuenta bancaria por operación, referencias iguales de bancos distintos necesitan revisión manual. Falta comprobar estas rutas en las pasarelas de prueba.

Avance: la liquidación se reserva atómicamente antes de enviarse y permanece en revisión hasta comprobar el lote y el estado individual en PayPal. Los nuevos envíos conservan el destinatario, importe en USD, modo y huella de la credencial; desde el panel se puede recuperar una respuesta perdida con el mismo identificador y solicitud durante un máximo de 29 días. La recuperación rechaza credenciales o modos distintos y verifica que el lote corresponda a la liquidación. Los envíos anteriores sin esos datos siguen requiriendo comprobación manual y la conciliación histórica permanece pendiente. Falta validar el flujo con PayPal Sandbox.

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
- [x] Evitar duplicados de webhooks y coordinar la cola de campañas.
- [ ] Garantizar la persistencia y el control de concurrencia de postulaciones, usuarios y vacantes; falta migrar y contrastar los datos históricos en el entorno real.
- [x] Recuperar conciliaciones fallidas y corregir las carreras de captura de contactos.
- [x] Documentar la política actual para el límite de cupones y la identificación de teléfonos.

Avance: la captura de contactos y formularios es atómica y conserva los datos existentes; los mensajes entrantes deduplican por identificador del proveedor y usan el teléfono completo. Las automatizaciones guardan el paso y el resultado de cada envío; los envíos inciertos se dejan en revisión, sin reenvío automático. Cada trabajo nuevo conserva una copia de los pasos y el nombre al encolarse, independiente de ediciones posteriores. Los trabajos antiguos sin copia toman la versión disponible durante la migración o al recuperarse; no es posible reconstruir automáticamente una versión ya perdida. Las campañas reclaman destinatarios uno por uno y conservan los envíos inciertos. Los trabajos que el sistema anterior ya marcó como completados antes de fallar no pueden identificarse automáticamente.

Al comenzar una campaña se fijan atómicamente su nombre, canal, tipo, asunto y contenido; los intentos concurrentes con otro contenido se rechazan. Los reintentos de encolado excluyen contactos creados después del inicio, y antes de enviar un correo se comprueba que el destinatario siga suscrito. En campañas que ya tienen envíos al actualizar, la migración fija la versión disponible en ese momento; no puede recuperar contenido anterior que ya se haya sobrescrito ni reconstruir la audiencia histórica.

Postulaciones, usuarios y vacantes nuevos o modificados se guardan en PostgreSQL con control de versión. Los históricos se leen de su almacenamiento anterior y se incorporan a PostgreSQL al modificarlos; no se ha verificado ni migrado el conjunto real. En Vercel, los adjuntos nuevos requieren Blob configurado y se rechazan si falla el almacenamiento. Una reversión a la versión anterior necesita exportar los cambios de PostgreSQL a los archivos históricos, o se ocultarán las modificaciones nuevas.

Política actual de cupones: el límite es orientativo en el momento de iniciar el pago; compras simultáneas pueden superarlo y un pago confirmado no se rechaza. Convertirlo en límite estricto requiere reservas con vencimiento y conciliación con las pasarelas. Los teléfonos se comparan con todos sus dígitos, incluido el código de país; los números incompletos no se fusionan automáticamente con su equivalente internacional.

Los estados `revision` de `automation_jobs` y `campaign_sends` indican que el proveedor podría haber aceptado el envío, aunque no llegó confirmación. El panel de mensajes permite confirmar el envío o autorizar el reenvío después de comprobarlo con el proveedor; registra la decisión y el usuario que la tomó. Una autorización incorrecta puede duplicar el mensaje.

## Fase 4. Integridad y operación

- [ ] Contrastar las referencias del esquema con Neon y resolver huérfanos antes de añadir restricciones. Se preparó `docs/diagnostico-integridad.sql`, de solo lectura; falta ejecutarlo en el entorno real.
- [ ] Corregir la paginación y exportación, los límites de listados, las fechas y los indicadores. Se corrigieron la exportación de contactos, la paginación de ventas, pedidos, suscriptores y moderación de comunidad, el total de la tienda, la fecha de liquidación y el alcance de la finalización. También se corrigieron las citas del mes (hora de Honduras y sin canceladas), el embudo abierto (sin lo ganado), las fechas del reporte de alumnos, el día de los seguimientos de Postulaciones, el límite que ocultaba transferencias pendientes o por entregar y el filtro de formularios ([registro](PLAN-PRUEBAS-Y-DECISIONES.md#1-de-diciembre-de-2026--migraciones-correcciones-y-comprobaciones-previas-al-corte)). Falta paginar los envíos de formularios: solo se muestran los 200 más recientes, y hace falta cambiar la pantalla. No se cambió la fórmula del ingreso medio de la comunidad, que divide las ventas del periodo entre todos los miembros de pago: es una decisión de negocio.
- [ ] Revisar reservas, edición concurrente, notificaciones y el estado de suscripciones actualizado por webhooks. Se protegen reservas por operador y se registran invitaciones no confirmadas; la clave y rol del equipo se guardan juntos. Los cambios simultáneos de bloques y pasos ya no sobrescriben otras ediciones. Los avisos de cambio de suscripción consultan el estado actual de Stripe o PayPal con una reserva por suscripción, sin ampliar el periodo pagado. La baja del alumno ya no reabre una membresía que el equipo cerró mientras se cancelaba. Publicar una nota avisa una sola vez, aunque se haga dos veces a la vez. Una ficha se acepta una sola vez y su correo queda en la cola. Dar de alta otra vez a una persona no borra su correo de PayPal, biografía ni especialidad si esos campos llegan vacíos. Los rechazos permanentes ya no impiden que salgan otros correos de la cola ([registro](PLAN-PRUEBAS-Y-DECISIONES.md#1-de-diciembre-de-2026--migraciones-correcciones-y-comprobaciones-previas-al-corte)). Faltan:
  - **Edición simultánea:** contactos, personas, notas, planes, contratos, retos y cupones conservan el último guardado. Para avisar del conflicto hay que guardar una versión y cambiar los formularios.
  - **Avisos:** PayPal no avisa al alumno de un cobro fallido, a diferencia de Stripe. Los reintentos de correos rechazados dependen de N14.
  - **Suscripciones:** las devoluciones hechas desde PayPal no retiran el acceso de forma automática. Además, si la pasarela no envía la fecha de vencimiento, sumar un mes al día 31 puede dar hasta tres días más. Ambos casos cambian el acceso y necesitan una decisión.
  - **Proveedores:** falta validar todo con sus cuentas de prueba.
- [ ] Ejecutar pruebas de regresión en una base aislada y validar integraciones en una vista previa con credenciales de prueba. El ejecutor crea un esquema independiente por prueba; las 20 suites del commit 15481cc pasaron en Neon a través de CI. Ese commit no está en el historial de este repositorio; el 30 de noviembre, el paso de CI con las 21 suites terminó correctamente sobre `3c8d7ab` ([registro](PLAN-PRUEBAS-Y-DECISIONES.md#6-registro-de-ejecuciones)). El catálogo respondió en Preview. Faltan las pruebas de pasarelas en vista previa.

La finalización considera la cohorte que completó su primera clase dentro del rango y mide su progreso hasta el final de ese rango. Las reservas sin operador no se comparan con otras; si hay servicio, su duración prevalece sobre la del evento. Los solapamientos ya existentes no se modifican. Una suscripción antigua sin plan mantiene su compatibilidad; un identificador de plan inexistente ya no concede acceso por defecto.

Los alumnos con membresía vigente pueden reseñar cursos a los que acceden después de completar una clase, sin que su membresía cree una compra permanente. Las listas de preguntas y reseñas del curso se paginan con orden estable; la publicación y ocultación usan acciones explícitas. Las reseñas se muestran mientras el autor activo conserve acceso al curso.

Los avisos a equipo informan cuando el proveedor rechaza el correo y, ante un fallo, esperan cinco minutos antes de permitir otro intento en lugar de suprimirlo durante una hora. La postulación nueva y su aviso quedan guardados juntos en PostgreSQL; el envío se reclama con exclusión entre procesos. Si el resultado es incierto o falla alguno de los canales, queda en `revision` y no se reenvía automáticamente, pues podría duplicarse. El panel de mensajes permite confirmar o autorizar el reenvío y guarda quién decidió. Los canales que ya confirmaron entrega se guardan por separado y no se repiten; el canal sin confirmación puede haber recibido el aviso y debe comprobarse antes de autorizar el reenvío. Los pendientes solo se procesan automáticamente cuando el cron está habilitado mediante `CRM_OPERATIONS_ENABLED=true`; no activar esa variable sin revisar antes los demás procesos que también controla.

Las llamadas de aviso de postulaciones tienen un límite de ocho segundos y los fallos de cada tarea del cron se aíslan: las demás continúan y la respuesta HTTP 500 identifica las tareas fallidas. Una interrupción de red mantiene los envíos inciertos en revisión. Falta verificar el cron en Preview con proveedores de prueba.

Política de `past_due` de Stripe: se conserva el estado local y no se amplía ni se reactiva el periodo pagado. La persona conserva el acceso hasta el vencimiento ya registrado; después se deniega hasta recibir un pago confirmado. Los avisos identificados como propios que llegan antes de crear la suscripción se conservan para sincronizarse al crearla o mediante el cron; si falla la consulta, el trabajo permanece pendiente. Los avisos de suscripciones ajenas se ignoran. Falta validar el registro real de los webhooks en una vista previa. El cron depende de la misma activación operativa mencionada arriba.

La configuración observada en Vercel comparte variables de conexión principales entre Producción y Preview y también ofrece variables separadas con prefijo `QA_`. La consulta de las integraciones de Vercel del 30 de noviembre de 2026 identifica `cluster-academia-db` y `cluster-academia-qa-db` como recursos Neon distintos; QA está conectado exclusivamente a Preview. El código desplegado hace que Preview use `QA_DATABASE_URL`, rechace su ausencia y detecte una coincidencia evidente con la base principal, incluso con hostname pooled. El catálogo de Preview respondió correctamente. Preview exige una clave de prueba para Stripe, rechaza eventos Stripe de modo real y bloquea el modo live de PayPal. Para correo, solo permite destinatarios incluidos en `PREVIEW_EMAIL_ALLOWLIST`; SMS y WhatsApp se bloquean en Preview y los webhooks de postulaciones usan exclusivamente `QA_CONTACT_WEBHOOK_URL`. El 30 de noviembre no aparecían credenciales de prueba de Stripe ni PayPal ni lista de destinatarios en Preview; faltan para las pruebas de integración.

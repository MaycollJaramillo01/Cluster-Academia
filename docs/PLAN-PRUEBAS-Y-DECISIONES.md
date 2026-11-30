# Registro de decisiones y pruebas de Cluster Academia

Complemento del [plan maestro](PLAN-MAESTRO-ACADEMIA.md). Estado inicial: **propuesto**, sin decisiones adicionales asumidas ni pruebas nuevas ejecutadas al crear este archivo.

## 1. Decisiones que determinan la implementación

| ID | Decisión | Opciones o preguntas | Efecto técnico |
|---|---|---|---|
| N01 | Modelo de venta | ¿Compra individual, suscripción o ambos? | Fuentes de acceso independientes y conciliación. |
| N02 | Duración de compra | ¿Acceso indefinido, por plazo o mientras el curso exista? | Vigencia de concesiones y tratamiento de retiro de curso. |
| N03 | Fallo y cancelación | ¿Hasta cuándo se mantiene acceso? ¿Hay gracia? | Periodos de suscripción y notificaciones. Política actual Stripe `past_due`: hasta fin del periodo pagado. |
| N04 | Devolución y disputa | ¿Total o parcial? ¿Qué sucede con acceso, comisión y pago ya liquidado? | Estados financieros, ajustes y derechos independientes. |
| N05 | Países y moneda | ¿Dónde se vende y en qué moneda se liquida? | Proveedores, redondeo, impuestos, reportes y conservación de datos. |
| N06 | Cupón limitado | ¿Tope orientativo actual o estricto? | Reserva concurrente, vencimiento y manejo de pagos tardíos. |
| N07 | Instructores | ¿Un autor o varios? ¿Cuánto recibe cada uno y cuándo? | Roles por curso, distribución y snapshot de condiciones. |
| N08 | Cambios del curso | ¿Las actualizaciones afectan alumnos existentes? ¿Cómo cambia el progreso? | Versiones de contenido y reglas de finalización. |
| N09 | Evaluación | ¿Intentos ilimitados? ¿Nota mínima? ¿Se conserva cada respuesta? | Tablas de intentos y política de retención. |
| N10 | Constancia | ¿Qué la habilita? ¿Puede revocarse o reemitirse? | Evidencia de versión, estado y verificación. |
| N11 | Identidad | ¿Cómo se vincula una persona académica a un contacto CRM? | Identificador canónico, migración y revisión de conflictos. |
| N12 | Aislamiento | ¿Habrá empresas con datos y administradores completamente separados? | Modelo multiempresa, permisos y migración; distinguirlo de atribución de origen. |
| N13 | Servicio | ¿Qué soporte, moderación y apelación se ofrece? | Flujos de casos, permisos, auditoría y tiempos de atención. |
| N14 | Operación | ¿Quién responde a incidentes y cuáles son los objetivos de recuperación? | Alertas, guardias, respaldos y procedimientos. |
| N15 | Accesibilidad e idiomas | ¿Qué idiomas, subtítulos y estándares se prometen? | Medios, traducciones, controles y pruebas. |

No son preguntas que deban bloquear toda la ejecución: inventario, pruebas de integridad, reproducción de fallos y diseño compatible pueden avanzar en paralelo. Registrar decisión, responsable, fecha, justificación y versión en el registro siguiente.

| ID | Decisión adoptada | Responsable | Fecha | Enlace/evidencia |
|---|---|---|---|---|
| — | Pendiente de completar | — | — | — |

## 2. Catálogo de pruebas por riesgo

| ID | Escenario | Resultado esperado | Prioridad |
|---|---|---|---|
| T01 | Instalación desde cero y actualización de base antigua | Estructura equivalente y datos preservados | P0 |
| T02 | Dos migradores y fallo intermedio | Exclusión y recuperación sin migración marcada a medias | P0 |
| T03 | Curso con sección ajena o inexistente | Se detecta y la escritura nueva se rechaza después de corregir datos | P0 |
| T04 | Matrícula con identidad ambigua | Se detecta y se deriva a revisión, sin fusión automática | P0 |
| T05 | Dos procesos confirman mismo pago | Una venta y aplicación de acceso por derecho | P0 |
| T06 | Pago validado antes de fallo de aplicación | Se recupera sin otro cobro ni duplicación | P0 |
| T07 | Webhook duplicado, tardío o inverso | Estado final consistente; anomalía irreconciliable visible | P0 |
| T08 | Firma inválida, importe o moneda distintos | No se concede acceso; queda registro seguro | P0 |
| T09 | Reembolso de una fuente con otro derecho válido | Se aplica política sin retirar derechos independientes | P0 |
| T10 | Suscripción `past_due` y vencimiento | No se amplía periodo pagado; acceso hasta vencimiento vigente | P0 |
| T11 | Dos compras por último cupón | Se cumple política acordada y se maneja pago tardío | P1 |
| T12 | Liquidación con respuesta incierta | Consulta/recuperación segura o revisión; sin reenvío ciego | P0 |
| T13 | Ajuste después de liquidación cerrada | Corrección visible y auditable sin reescritura silenciosa | P1 |
| T14 | Acceso directo a video/recurso por usuario ajeno | Denegado según política y configuración real del proveedor | P0 |
| T15 | Cron o cola interrumpida | Recuperación o revisión del envío incierto; sin duplicados automáticos | P1 |
| T16 | Conciliación de múltiples páginas e interrupción | Continuación completa o ventana pendiente señalada | P1 |
| T17 | Restauración de copia aislada | Se leen datos y se verifica integridad con tiempo registrado | P0 |
| T18 | Edición/publicación concurrente | Conflicto explícito y progreso preservado | P1 |
| T19 | Cambian preguntas durante un intento | Resultado refiere a la versión fijada, si se implementa versionado | P2 |
| T20 | Constancia repetida o compartición revocada | Emisión única conforme a política y verificación correcta | P1 |
| T21 | Roles cruzados en cada ruta | Permisos consistentes para anónimo, alumno, docente y admin | P0 |
| T22 | Archivo, video y correo sandbox | Acceso y entrega comprobados sin usar datos reales | P1 |

## 3. Cómo registrar cada ejecución

| Campo | Valor |
|---|---|
| Fecha y hora | Pendiente |
| Versión de código y migraciones | Pendiente |
| Entorno y base lógica, sin URL | Pendiente |
| Persona responsable | Pendiente |
| Casos ejecutados y resultado | Pendiente |
| IDs sintéticos de operación o evidencia segura | Pendiente |
| Fallos, excepciones y responsable | Pendiente |
| Limpieza de datos y esquemas de prueba | Pendiente |

Referencias existentes: [suite aislada](../scripts/check-lms-isolated.cjs), [regresiones financieras](../scripts/check-finance-regressions.ts), [seguridad LMS](../scripts/check-lms-security.ts), [estudiantes](../scripts/check-lms-student.ts), [certificados](../scripts/check-lms-certificates.ts), [sincronización de suscripciones](../scripts/check-subscription-sync.ts), [colas](../scripts/check-delivery-queues.ts) y [cron](../scripts/check-cron-isolation.ts). La existencia de un archivo no implica que cubra todos los casos listados ni que haya pasado en el entorno actual.

## 4. Puertas de entrega

- **Lista para desarrollar:** riesgo y resultado esperado definidos; dependencias, tabla/ruta afectada y estrategia de compatibilidad identificadas.
- **Lista para revisión:** código y migración de prueba; pruebas pertinentes; datos históricos y posibles ambigüedades tratados; plan de despliegue y recuperación.
- **Lista para preview:** base aislada verificada, modo sandbox, correos limitados a destinatarios de prueba y ausencia de mensajes o cobros reales.
- **Lista para producción:** alcance y responsables acordados, respaldo restaurable demostrado, resultados de preview, secuencia de cambios y recuperación revisados, configuración real comprobada sin exponer secretos.
- **Terminada:** evidencia registrada y monitoreo observado; cualquier excepción documentada con responsable y fecha de revisión.

## 5. Ejercicio de incidente

Simular en entorno aislado: el proveedor confirma una compra, se interrumpe el proceso antes de completar el acceso y el evento se reentrega. Un operador debe poder encontrar la operación mediante IDs sintéticos, ver qué paso falta, reintentar de forma segura y confirmar una venta y un derecho válidos. Registrar tiempo, pasos y puntos donde el sistema no aporta información suficiente. Repetir para una liquidación de respuesta incierta sin enviar dinero real.

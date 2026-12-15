# Autómata 1.4.0 · Matrícula automática

Extensión independiente para Chrome. Vigila uno o varios grupos y puede alternar entre ellos. El modo inicial solo avisa.

> Autómata es una herramienta independiente. El uso posterior a la instalación queda a cargo de la persona usuaria. Leé el [aviso y descargo de responsabilidad](../README.md#aviso-y-descargo-de-responsabilidad) antes de usarla.

## Instalar

1. Si recibiste el ZIP de instalación, extraelo en una carpeta permanente. También podés usar la carpeta `dist/` del repo.
2. Abrí `chrome://extensions`, activá **Modo de desarrollador**, pulsá **Cargar descomprimida** y seleccioná la carpeta que contiene `manifest.json`. Conservá la carpeta mientras uses la extensión.
3. Iniciá sesión en el portal de matrícula. Si ya estaba abierto, recargá la página cuando no haya gestiones pendientes.
4. Abrí Autómata desde el menú de extensiones en esa pestaña. Elegí la materia y el grupo. Si hace falta, pulsá **Mostrar grupos**. Verificá sede y horario en el portal.

Si ya tenías instalada una versión anterior desde esta misma carpeta, pulsá **Recargar** en la tarjeta de Autómata en `chrome://extensions` y recargá la pestaña del portal. Si la habías instalado desde otra carpeta, actualizá esa copia o desactivala antes de cargar la nueva. No uses dos versiones en paralelo.

## Dos actualizaciones independientes

| Control | Valor inicial | Qué hace |
|---|---|---|
| Revisar cupos cada | 10 segundos | Pulsa el icono de actualización de la materia y espera un nuevo valor, incluso cuando la cifra se repite. |
| Convocatoria | 5 minutos | Abre Matrículas disponibles, selecciona la misma convocatoria activa con el botón verde, espera una tabla nueva y despliega los grupos elegidos. |

El botón verde de **Seleccionar convocatoria activa** carga la oferta. La inscripción se solicita desde el control de la fila del grupo. Si al entrar ves el cuadro de convocatorias y hay una única opción activa, también podés elegirla desde Autómata.

La renovación de convocatoria se puede dejar en **Manual** o configurar a 1, 3, 5, 10 o 15 minutos. Si no se identifica una única convocatoria activa, elegí manualmente en el portal y usá el modo Manual para la renovación. Con renovación periódica y matrícula automática, si el portal aún no habilitó el control, se espera al siguiente ciclo de convocatoria. Un cambio de convocatoria, sede, horario, reserva o estado del grupo pausa el proceso. El contador a la derecha de la convocatoria indica cuánto falta para renovarla. Cuando se ve una raya en lugar del cupo, aún no hay un dato confirmado para mostrar. La campana del sistema puede conservar historial. Autómata pide borrar su aviso anterior al iniciar una búsqueda.

El inicio y el fin que muestra el portal corresponden a la convocatoria. No indican la duración de la sesión ni sustituyen tu cita personal. En la revisión del 14 de diciembre de 2026 no se encontró una caducidad de sesión documentada en los scripts públicos. El reloj de la página se incrementa localmente. El temporizador de 5 segundos del cliente corresponde al manejo de un error de sesión. Los 5 minutos son una preferencia de esta extensión.

La renovación periódica se hace dentro de la página para conservar el monitoreo. Si el portal te redirige al acceso, iniciá sesión manualmente. Después de una recarga completa, abrí Autómata, seleccioná la convocatoria, comprobá el grupo recordado y activá de nuevo el monitoreo. Verificá primero Mi Informe si había una solicitud en curso.

## Usar

- **Avisarme cuando haya cupo** consulta de inmediato y se detiene al detectar un valor positivo. El aviso no garantiza elegibilidad. Las notificaciones y el audio dependen de los permisos del navegador y del sistema.
- **Matrícula automática** se activa de forma explícita. El botón inferior muestra código y grupo. Al pulsarlo autorizás el intento sin otra confirmación de la extensión, incluso si hay cupo en la primera consulta. Una inscripción puede generar cobros. Para otra sede, correquisitos y avisos especiales, revisá el diálogo del portal personalmente.
- Esperá a tu cita. Si abriste el grupo antes y no aparece el control, contraelo y volvé a abrirlo en el portal. El programa utiliza los controles que habilita el portal.
- Dejá el grupo desplegado y la pestaña abierta. Podés cerrar el panel de Autómata. Evitá gestionar el mismo curso en otra ventana, perfil o dispositivo. Pausá antes de interactuar manualmente. El bloqueo de pestañas se limita al mismo origen y perfil. Detener no revierte solicitudes enviadas.
- El intervalo inicial es 10 s y se puede elegir entre 10 y 300 s. Son parámetros del programa. Comprobá las condiciones aplicables antes de usarlo. Cada ciclo usa el icono del portal. El sitio decide cuántas solicitudes genera cada clic. Los tiempos se cuentan desde la respuesta. La suspensión del equipo o pestaña y la carga del servidor pueden retrasar las consultas.
- La extensión reacciona a cambios en el contador mostrado. No recibe eventos directamente del servidor. No garantiza disponibilidad ni prioridad.
- **Reintentar** solo opera ante mensajes reconocidos de cupo agotado y con cierre seguro del aviso. Si no hay respuesta al refrescar, espera más tiempo y pausa al cuarto fallo. Una inscripción con resultado incierto bloquea reenvíos. Verificá **Mi Informe** antes de recargar o reactivar.
- Al recargar o salir del portal termina la vigilancia. Las preferencias se guardan localmente sin reactivar el modo automático. Actividad conserva los últimos 60 eventos de la ejecución en memoria. No se guardan contraseñas, cookies ni datos personales del perfil.

## Alternativas e inicio programado

Desplegá las materias en la página y seleccioná un grupo principal en Autómata. En **Alternativas e inicio programado** podés agregar grupos no reservados de las materias abiertas, en orden. Cambiar la selección principal borra las alternativas. Revisá la lista antes de activar. En cada intervalo se consulta una opción, en rotación. Con tres opciones y 30 segundos de intervalo cada una se consulta aproximadamente cada 90 segundos, más la demora de las respuestas. Si te interesa un único grupo, dejá la lista vacía. La primera inscripción confirmada termina toda la búsqueda. El modo aviso se detiene al encontrar el primer cupo.

Podés elegir una hora local del equipo en las próximas 24 horas y activar el programa. Dejá la sesión iniciada, la computadora despierta y las materias abiertas. La hora no sustituye la habilitación del portal. Si el portal contrae los grupos al activar tu cita, comprobá que sigan abiertos. Si no puede verificar la fila, la extensión se pausa. Si se retrasa más de un minuto el inicio, deberás volver a activar manualmente. Las opciones adicionales y la hora no se guardan para otra ejecución.

## Verificación técnica

Se revisó el cliente público del portal. En la versión consultada, CargaHorarios genera una imagen por grupo, ConsultarCupo actualiza el número y ObtieneGrupo decide entre alta, cambio y baja. La extensión nunca invoca estos métodos directamente. Comprueba el campo de grupo, el indicador del curso, las clases del icono y la fila antes de hacer clic. Exige las tres señales de éxito y no acepta confirmaciones especiales.

Pruebas en Chromium aislado con una tabla simulada y solicitudes web interceptadas. No se realizó una inscripción real. El portal puede cambiar su HTML, mensajes o reglas. El sonido y la entrega de avisos del sistema operativo no se verificaron en tu perfil.

## Desarrollo

Con Node 24 y npm, en el directorio del código fuente:

```sh
npm ci
npm run build
npm test
npx playwright install chromium
npm run e2e
```

El paquete se genera en `dist/`. `TEST_CHROME` permite usar un ejecutable Chromium compatible ya instalado. La prueba abre la interfaz de la extensión en una página de prueba separada y usa el service worker real para comprobar el estado tras cerrarla. El simulador usa IC7900 y los grupos 49 y 50 como ejemplos. La extensión instalada obtiene las opciones del portal.

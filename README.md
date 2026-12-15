# Autómata

**Elegí tus cursos, dejá el monitoreo de fondo y enterate cuando se libere un cupo.**
Si lo activás, Autómata también puede intentar la matrícula usando los controles que el portal ya le ofrece al estudiante.

Es una extensión independiente para Chrome. Funciona localmente, no está afiliada al portal ni a la institución y no es un servicio oficial.

![Panel de Autómata](docs/captura-panel.png)

> [!IMPORTANT]
> **Herramienta independiente. El uso corre por cuenta de la persona usuaria.**
> Autómata solo ayuda a revisar cupos y a repetir tareas que la plataforma permite hacer a mano. Vos decidís qué cursos, grupos y horarios configurar, si activás la matrícula automática y cuándo la usás. Verificá siempre en el portal que la inscripción, la sede y el horario hayan quedado correctos. La matrícula automática puede generar cobros.

## Qué hace

- Vigila uno o varios grupos, en el orden de prioridad que elijás.
- En modo aviso solo notifica: no envía ninguna solicitud de matrícula.
- En modo automático hace clic en el control de matrícula del portal, una sola vez por intento, y verifica el resultado antes de continuar.
- Permite alternar entre varios grupos del mismo curso o de cursos distintos.
- Puede empezar a una hora programada dentro de las próximas 24 horas.
- Todo funciona en tu equipo: no hay servidores propios ni se envían datos a terceros.

## Cómo funciona

Autómata se apoya en la página de matrícula que ya tenés abierta y con sesión iniciada. Lee el estado de los grupos, revisa el contador de cupos cada cierto intervalo y, cuando hay una coincidencia, avisa o pulsa el mismo botón que usarías vos. La decisión real de matrícula la sigue tomando el portal: la extensión no llama métodos internos por su cuenta ni salta validaciones.

No evade la autenticación, no accede a datos de otras personas y no modifica notas ni matrícula por fuera de los controles de la página. No es un bot: es una herramienta con distintas funciones para simplificar tareas repetitivas.

## Instalar

1. Descargá `releases/Automata-v1.4.0.zip` y extraelo en una carpeta permanente. También podés usar directamente la carpeta `dist/`.
2. Abrí `chrome://extensions`, activá **Modo de desarrollador**, pulsá **Cargar descomprimida** y seleccioná la carpeta que contiene `manifest.json`. Conservá esa carpeta mientras uses la extensión.
3. Iniciá sesión en el portal de matrícula. Si ya estaba abierto, recargá la página cuando no haya gestiones pendientes.
4. Abrí Autómata desde el menú de extensiones en esa pestaña. Elegí la materia y el grupo. Si hace falta, pulsá **Mostrar grupos**. Verificá sede, horario y requisitos en el portal.

Si ya tenías instalada una versión anterior desde esta misma carpeta, pulsá **Recargar** en la tarjeta de Autómata en `chrome://extensions` y recargá la pestaña del portal. No uses dos versiones en paralelo.

## Usar

1. Desplegá las materias en la página y elegí un grupo principal en Autómata.
2. Ajustá **Revisar cupos cada** (1 a 600 segundos) y, si querés, la renovación de convocatoria.
3. Elegí **Avisarme cuando haya cupo** o activá **Matrícula automática**.
4. Pulsá el botón principal y dejá la pestaña abierta. Podés cerrar el panel: el monitoreo sigue en la página.

En **Alternativas e inicio programado** podés agregar otros grupos no reservados, en orden. Cambiar la selección principal borra las alternativas. En cada intervalo se consulta una opción, en rotación. La primera inscripción confirmada termina toda la búsqueda.

## Privacidad

- No se guardan contraseñas, cookies ni datos personales del perfil.
- Las preferencias quedan en el almacenamiento local de Chrome.
- No hay servidores propios ni telemetría.
- La extensión solo se activa en la página de matrícula del portal.

## Límites y buenas prácticas

- **No garantiza cupos ni prioridad.** Reacciona al contador que muestra la página; no recibe eventos del servidor.
- **La matrícula automática se activa de forma explícita.** Al pulsar el botón autorizás el intento sin otra confirmación, incluso si hay cupo en la primera consulta. Una inscripción puede generar cobros.
- Revisá personalmente los avisos de otra sede, correquisitos y mensajes especiales. Autómata solo responde **Sí** al aviso de curso en otra sede, si esa opción está habilitada en la página.
- Dejá una sola pestaña, ventana y perfil gestionando el mismo curso. Pausá antes de interactuar manualmente.
- Detener no revierte solicitudes ya enviadas. Si el resultado es incierto, revisá **Mi Informe** antes de recargar o reactivar.
- El portal puede cambiar su HTML, sus mensajes o sus reglas. En ese caso la extensión se pausa en lugar de insistir a ciegas.

## Descargo de responsabilidad

Autómata es una herramienta independiente para ayudarte a revisar si hay cupos disponibles en los cursos que elegís y, si lo activás, intentar la matrícula usando los controles que el portal ya ofrece al estudiante. No es un servicio oficial ni representa al portal ni a la institución.

El uso posterior a la instalación queda a cargo de la persona usuaria. Vos decidís qué cursos, grupos y horarios configurar, si activás la matrícula automática y cuándo la usás. Verificá siempre en el portal que la inscripción haya quedado bien, que la sede y el horario sean los que querés y que se cumplan los requisitos y las condiciones aplicables.

Esta extensión solo automatiza tareas que la plataforma permite hacer manualmente al estudiante. No evade la autenticación, no accede a datos de otras personas, no modifica notas ni matrícula por fuera de los controles de la página y no garantiza cupos, prioridad ni resultados. Usala con tu propia cuenta, de forma razonable, y revisá las condiciones de uso del portal antes de emplearla.

## Documentación

- [Guía de uso](docs/Guia.md)
- [Especificación técnica](docs/SPEC-Automata.md)
- [Artefactos y versiones](docs/VERSIONES.md)

## Desarrollo

Con Node 24 y npm, en el directorio del código fuente:

```sh
npm ci
npm run build
npm test
npx playwright install chromium
npm run e2e
```

El paquete se genera en `dist/` y se versiona en el repo para que la extensión se pueda cargar sin compilar. `TEST_CHROME` permite usar un ejecutable Chromium compatible ya instalado. La prueba abre la interfaz en una página de prueba separada y usa el service worker real para comprobar el estado tras cerrarla. El simulador usa IC7900 y los grupos 49 y 50 como ejemplos.

## Release

`releases/Automata-v1.4.0.zip` se genera desde `dist/`, con rutas `/` y `manifest.json` en la raíz.

SHA-256: `2193d1a666e2cd123f65972e6a796b1d305cc6bdac5bde4efef33023a60689f0`

El detalle de versiones y la comparación con el paquete verificado está en [docs/VERSIONES.md](docs/VERSIONES.md).

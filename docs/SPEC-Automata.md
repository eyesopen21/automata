# Autómata · Especificación para reconstruir desde cero

> Receta completa para construir la extensión **Autómata** sin ver el código original.
> Está escrita para que una persona o un agente la implemente de una sola vez.
> Todo lo marcado **DEBE** es obligatorio. Lo marcado *opcional* se puede omitir.

---

## 0. Resumen en una frase

Una extensión de Chrome que, sobre el portal de matrícula ya abierto y con sesión iniciada, **vigila una lista de cursos/grupos, avisa en cuanto se libera un cupo y, si el usuario lo activa, lo matricula al instante usando los propios controles de la página**. Se detiene con el primer éxito.

## 1. Contexto y principios

- El usuario inicia sesión a mano en la página de matrícula. La extensión **nunca** pide ni guarda contraseñas.
- La decisión real de matrícula (cita vigente, cupo, choques, requisitos, correquisitos, sede) la toma **el servidor del portal** en `frmMatricula.aspx/AgregarMatricula`. La extensión **no** llama esos métodos AJAX directamente: **solo hace clic en los mismos botones que haría la persona**. Así respeta todas las validaciones del portal.
- Todo corre localmente en el navegador. Sin backend, sin analítica, sin servidores propios.
- Prioridades del producto, en orden: **(1) no matricular algo equivocado ni dos veces, (2) reaccionar rápido, (3) ser cómoda de usar.**

## 2. Stack

| Pieza | Elección |
|---|---|
| Plataforma | Chrome Extension **Manifest V3** |
| Lenguaje | TypeScript estricto |
| UI | React 19 |
| Estilos | CSS propio (Tailwind solo para utilidades de espaciado, opcional) |
| Build | Vite + `@crxjs/vite-plugin` |
| Pruebas unitarias | Vitest |
| Pruebas de integración | Playwright con Chromium cargando la extensión y un **portal simulado** (HTML local) |

Estructura sugerida:

```
src/
  background/service-worker.ts   abre el panel lateral, badges y notificaciones
  content/index.ts               vive en la página del portal: motor + respuestas al panel
  engine/monitor.ts              máquina de estados del monitoreo
  engine/verifier.ts             ¿quedó matriculado? ¿qué error dio el portal?
  engine/observer.ts             MutationObserver sobre el número de cupo
  portal/selectors.ts               helpers del DOM (byId, shown, label, diálogos, sesión)
  portal/courses.ts                 lista de cursos y abrir sus grupos
  portal/groups.ts                  filas de grupos, cupos, objetivo exacto
  portal/enrollment.ts              encontrar el botón "Matricular" válido
  portal/convocatoria.ts            leer y renovar la convocatoria
  popup/App.tsx + style.css      el panel lateral
  services/storage|notifications|logger.ts
  shared/types.ts
tests/fixtures/portal.html       simulador del portal
tests/e2e.mjs                    escenarios de integración
```

## 3. Manifest

- `name`: "Autómata". Descripción breve, sin referencias institucionales, y aclaración de que es una herramienta independiente.
- `permissions`: `storage`, `notifications`, `sidePanel`.
- `host_permissions`: el dominio exacto del portal, definido en `manifest.config.ts`.
- `action`: **sin** `default_popup` (el clic en el ícono abre el panel lateral).
- `side_panel.default_path`: `index.html`.
- `background.service_worker`, tipo módulo.
- `content_scripts`: solo en `frmMatricula.aspx` del dominio del portal, `run_at: document_idle`.
- `web_accessible_resources`: el sonido de aviso, solo para ese dominio.

**Por qué panel lateral y no popup:** el popup se dibuja encima de la página y tapa columnas importantes (créditos, grupo), además de tener un alto máximo de 600 px. El panel lateral se acopla a la derecha, la página se achica y tiene todo el alto de la ventana.

El service worker **DEBE** llamar a `chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true })`.

## 4. Cómo funciona el portal (lo que hay que saber)

### 4.1 Estructura del DOM

| Qué | Selector / patrón |
|---|---|
| Tabla de cursos | `#tBodyCursos`, filas `tr[id]` cuyo `id` = código del curso (p. ej. `IC7900`) |
| Código y nombre | `.colCodigo`, `.colMateria` dentro de la fila |
| Abrir grupos | `img.imgAccordion[title="Ver Grupos"]` en la fila del curso |
| Contenedor de grupos | `#divH{CURSO}` (visible cuando el curso está desplegado; varios pueden estar abiertos a la vez) |
| Fila de grupo | `tr` dentro de `#divH{CURSO}` que contiene `.colHoGrupo.center` |
| Columnas del grupo | `.colHoSede`, `.colHoGrupo`, `.colHoHorario`, `.colHoCupo span`, `.colHoReservado`, `.colHoEstado`, `.colHoMatricular` |
| Número de cupo | `span#cupo{CURSO}{GRUPO}` (p. ej. `#cupoIC790050`) |
| Botón de actualizar cupos | `img#cupoupd_{CURSO}.imgUpdCupo` (un clic actualiza **todos** los grupos del curso vía AJAX `ConsultaHorarios`, ~150 ms) |
| Botón "Matricular" | `img#{CURSO}_{GRUPO}.imgMatriculaGrupo.cImgDesMatriculado.cBtnMat_{CURSO}[title="Matricular"]` con `src` terminado en `notregistered.png`. Solo existe/está activo durante la cita |
| Grupo matriculado (campo) | `input#grupo_{CURSO}` (valor = grupo inscrito; `disabled` fuera de la cita) |
| Indicador de curso inscrito | `#img{CURSO}` con clase `ccmat` o `src` `registered_nombre.png` sin `imghide`; botón del grupo con `cImgMatriculado` |
| Estado de la cita | `#lblCitaMatricula` ("Está en su Cita de Matrícula" / "No está en su Cita de Matrícula"). Contenedor `.divCitas` verde `#34C396` o rojo `#FB6367` |
| Convocatoria | `#Table_ConvocatoriaEstudiante` dentro de `#dialogConvocatorias`; fila `tr#\d+_\d+` con 6 celdas (modalidad, periodo, tipo, inicio, fin, botón); botón `img.btn_Consultar[title="Seleccionar Convocatoria Activa"][src$="checkgreen.png"]` |
| Menú para reabrir convocatorias | `#imgShowMenu` → `#subMConvocatoria` |
| Encabezado azul | `.encabezado` |
| Sesión vencida | falta `#tBodyCursos` o aparece "cerrado la sesión por inactividad" / "sesión expirada" / "vuelva a ingresar al sitio" |

### 4.2 Qué pasa al hacer clic en "Matricular" (de `jsMatricula.js`)

El portal llama `AgregarMatricula` y según la respuesta:

1. **Éxito:** pone `#grupo_{C}` = grupo, `#img{C}` con `ccmat`, el botón del grupo pasa a `cImgMatriculado`.
2. **Rechazo con motivos** (requisitos, choque de horario, reservas, sin cupo…): crea `#dialogError{C}` con título "Restricciones de tu proceso de matrícula" y una lista `.cuerpoError li` con los mensajes; botón de cierre `.cCerrar`. Muestra `#imgError{C}` (⚠) al lado del curso.
3. **Pregunta al usuario:**
   - `#dialogOtraSede` ("Curso en otra sede ¿Desea continuar?") dentro de un `.ui-dialog` con botones **Sí** / **No** en `.ui-dialog-buttonpane`. Con **Sí** el portal llama `ObtieneGrupo` y completa la matrícula. **Autómata responde Sí automáticamente** (decisión del usuario).
   - Diálogos de **correquisitos**: requieren una decisión humana.
4. Otros: mensajes de panel (grupo inexistente, grupo inválido).

### 4.3 Renovar la convocatoria

Seleccionar de nuevo la convocatoria (`ObtieneCursos`) **reemplaza la tabla de cursos** y **cierra todos los grupos**. Sirve para no quedarse con datos viejos. Después hay que volver a desplegar los cursos vigilados.

## 5. Modelo de datos

```ts
type Option = { course: string; group: string };
type Config = {
  course: string; group: string;      // primer elemento de la lista
  options?: Option[];                 // resto de la lista, en orden de prioridad
  auto: boolean;                      // matrícula automática (default false)
  retry: boolean;                     // reintentar si se pierde el cupo (default true)
  sound: boolean;                     // aviso sonoro (default true)
  seconds: number;                    // intervalo de consulta, 1–600 (default 10)
  renewMinutes?: 0|1|3|5|10|15;       // renovar convocatoria (default 5, 0 = manual)
  startAt?: number;                   // inicio programado (opcional)
};
type Phase = "Listo"|"Buscando"|"Consultando"|"Verificando"|"Pausado"|"Disponible"|"Matriculado"|"Detenido";
type View = {
  phase; detail; count; last; elapsed; latency; log: string[];
  fresh?: boolean; renewAt?: number; renewed?: number;
  config?: Config; current?: Option;
  rejected?: { course: string; group?: string; reason: string }[];
  locked: boolean;                    // hay una solicitud de resultado incierto
};
type Report = {                        // respuesta del content script al panel, cada 1 s
  view: View; cita: string; courses; groups; available: Option[];
  watch: (Option & { seats: number|null })[];
  notice?: string;                     // texto de un aviso del portal visible
  call?: { key; name; from; to; open };
  header?: { outer; inner; bottom; dpr; top? };  // para alinear el encabezado
};
type Command = { action: "read"|"expand"|"choose"|"start"|"pause"|"stop"|"unlock"; course; config?; key? };
```

Comunicación: el panel envía `chrome.tabs.sendMessage(tabId, Command)` **cada 1 segundo** (y en cada acción). El content script responde con un `Report`. **El motor vive en la página**, así sigue funcionando con el panel cerrado.

## 6. Motor de monitoreo (comportamiento exacto)

### 6.1 Inicio

- Rechazar si ya está activo, si está `locked`, o si `seconds` no está en [1, 600].
- Validar que **cada** elemento de la lista existe y está desplegado en la página (si no, pedir "Abrir grupos de …").
- Tomar un **Web Lock** (`navigator.locks`, `ifAvailable`): **solo una pestaña** puede monitorear a la vez; si hay otra, pausar con "Ya hay otra pestaña monitoreando".
- Guardar una **firma** de cada grupo (sede, horario, estado, reservado). Si cambia durante el monitoreo → pausar ("Cambió el grupo…").
- Desplegar todos los cursos de la lista.
- *Opcional:* inicio programado (≤ 24 h). Si pasó hace más de 60 s, pausar.

### 6.2 Ciclo de consulta

- **Un curso por consulta.** Cada clic en `cupoupd_{C}` actualiza todos sus grupos, así que en una consulta se evalúan **todos los grupos de la lista de ese curso**.
- Después de una consulta sin resultado, pasar al **siguiente curso distinto** de la lista (rotación circular).
- Detectar la actualización con un **MutationObserver** sobre `#cupo{C}{G}` (jQuery reemplaza el nodo de texto aunque el número no cambie, eso cuenta como respuesta). Medir la latencia.
- Si no hay respuesta en 12 s: reintento con **espera exponencial** (intervalo × 2ⁿ, máx. 900 s); a los 4 fallos seguidos, pausar.
- Si un curso se cerró, desplegarlo y reintentar una vez antes de pausar.
- Un **watchdog** cada 1 s pausa si: sesión vencida, aparece un diálogo del portal, o desapareció el grupo vigilado.
- Antes de cada consulta, si algún curso de la lista ya figura inscrito → pausar ("Revisá Mi Informe").
- Renovación de convocatoria cada `renewMinutes`: menú → convocatorias → seleccionar la **misma** (comparar clave: id de fila + textos). **Esperar elementos nuevos** (no aceptar la tabla vieja), volver a desplegar cada curso, comprobar firmas. Si la convocatoria cambió → pausar sin seleccionar otra.
- Con matrícula automática y la cita cerrada (campo `grupo_{C}` deshabilitado o sin botón Matricular): seguir esperando hasta la próxima renovación en vez de pausar.

### 6.3 Al encontrar cupo

- Entre los grupos del curso consultado, elegir **el primero en orden de la lista** que tenga cupo > 0, firma intacta y (si `auto`) un botón "Matricular" válido.
- **Sin `auto`:** fase **Disponible**, notificación + sonido, y se detiene.
- **Con `auto`:**
  - Si hay grupos con cupo pero no matriculables (reservado, cerrado, sin botón): si la lista tiene otros cursos, saltarlos y decirlo; si es el único curso, pausar explicando.
  - Validar el botón con todas estas condiciones: grupo numérico, `img.id === "{C}_{G}"`, clase `cBtnMat_{C}`, `src` termina en `notregistered.png`, visible, no deshabilitado, `.colHoReservado` = "No", estado no cerrado/cancelado/inactivo, curso no inscrito, sin diálogos, sesión válida.
  - Marcar `locked = true`, fase **Verificando**, hacer **un solo clic**, verificar cada 150 ms hasta 5 s.
- **Nunca** enviar dos solicitudes a la vez. **Nunca** desmatricular nada.

### 6.4 Verificación del resultado

| Lo que aparece | Acción |
|---|---|
| Inscripción confirmada (`grupo_{C}` = G, `ccmat`, `cImgMatriculado`) | **Matriculado**: notificar y detener todo |
| `#dialogError{C}` con mensajes **solo de "sin cupo"** y `retry` activo | Cerrar el aviso, desbloquear, seguir buscando (otro ganó el cupo) |
| `#dialogError{C}` con **otro motivo** (requisito, choque, reserva) | Es un rechazo claro: **desbloquear**, guardar el motivo, cerrar el aviso. **Descartar solo ese grupo** y seguir con el resto de la lista. Si no queda nada, pausar mostrando el motivo |
| `#dialogOtraSede` visible ("curso en otra sede", "distinto la sede") | Hacer clic en **Sí** (una sola vez por intento), anotarlo en la actividad y seguir verificando 5 s más |
| Otro diálogo (correquisitos, desconocido) | Pausar con **el texto exacto del aviso**, mantener `locked` |
| Sesión vencida | Pausar, mantener `locked` |
| Nada claro en 5 s | Pausar como **resultado incierto**, mantener `locked` |

Mientras esté `locked`, no se puede iniciar de nuevo. El panel ofrece **"Ya revisé Mi Informe · desbloquear"** (acción `unlock`, no disponible durante Verificando).

Al cerrar o recargar la página con el monitoreo activo → pausar y avisar.

### 6.5 Notificaciones

- `chrome.notifications` con título "Autómata · {fase}" y mensaje "{CURSO} · Grupo {G} — {detalle}".
- Sonido corto (`aviso.wav`) si `sound`.
- Badge en el ícono: ✓ al matricular, ! en otros avisos. Se limpia al abrir el panel o al iniciar.

## 7. Panel lateral: diseño y UX

### 7.1 Principios (pedidos explícitos del usuario)

- **Compatible con la página:** que se sienta parte del portal, **tomando su estilo**, no copiando su contenido.
- **Un solo foco:** el número de cupos.
- **Ni apretado ni con scroll innecesario:** a 360 px de ancho todo lo importante (incluido el botón principal) **DEBE** verse sin scroll en ~860 px de alto. Lo secundario va colapsado.
- **Un solo color de acento** (azul). Verde y rojo **solo** para estados.
- Rápido de usar: pocos clics de "elegir curso" a "activar".

### 7.2 Tokens de diseño (tomados del portal)

| Token | Valor | Origen en el portal |
|---|---|---|
| Azul encabezado | `#004379` | `.encabezado` |
| Azul texto/títulos | `#004D79` | encabezados de columna |
| Celeste | `#CCD9E4` | título "Sistema de Matrícula" |
| Fondo celeste suave | `#F2F6F9` | — |
| Verde | `#34C396` | cita activa |
| Rojo | `#FB6367` | cita no activa |
| Texto | `#333333` | filas |
| Texto suave | `#6B6B6B` | — |
| Líneas | `#DCDCDC` | — |
| Tipografía | `helvetica, Arial, sans-serif`, 13 px base, números tabulares | `body` |
| Radios | 3–4 px | — |

### 7.3 Estructura de arriba hacia abajo

1. **Encabezado azul** con "Autómata" en blanco (18 px, negrita) y, centrada abajo, la **pestaña trapezoidal de la cita** (verde o roja, igual a `.divCitas`, con los triángulos laterales hechos con bordes CSS). Línea inferior de 4 px del color de la cita.
   - **Alinear la franja azul con la del portal:** el content script informa `.encabezado.getBoundingClientRect().bottom`, `devicePixelRatio`, alturas de ventana y, cuando se mueve el mouse, `screenY − clientY` (borde superior real de la vista en pantalla). El panel hace lo mismo con su propio mouse (y lo guarda en `localStorage`). Alto del encabezado = `topPágina + bottom × zoom − topPanel` (+4 px de la franja). Sin medidas de mouse, estimar con `outerHeight − innerHeight`. **No** depender solo de las alturas: con el panel abierto Chrome dibuja la página con márgenes.
   - **No** poner textos institucionales en el encabezado.
2. **Tarjeta del cupo** (foco): fondo celeste suave, borde superior de 4 px (azul buscando / verde disponible o matriculado / rojo pausado). En panel angosto, en horizontal: número grande (48 px) a la izquierda con "cupos disponibles" debajo; a la derecha "Revisando **CURSO** Nombre · Grupo N" y una pastilla de estado. Debajo, el detalle en gris.
3. **Aviso del portal** (solo si hay): recuadro rojo claro con borde izquierdo rojo, título "Aviso del portal" y el texto exacto.
4. **Cursos a intentar** (título azul subrayado 2 px, subtítulo "N grupos · M cursos · se toma el primero con cupo"):
   - Lista numerada por prioridad. Cada fila: número, **CURSO** · G{n}, nombre del curso en gris (o "Rechazado: motivo" en rojo), cupos a la derecha (verde si > 0) y × para quitar.
   - La fila que se revisa ahora se resalta (fondo celeste + barra azul a la izquierda).
   - La lista tiene alto máximo (~200 px) y scroll propio, para que el botón principal siga visible.
   - Fila "Agregar": select Curso (todos los de la tabla) → al elegir, se despliegan sus grupos en el portal; select Grupo con "N · X cupos · sede (· reservado)" y la opción **"Todos los grupos"** (agrega los no reservados); botón "Agregar". Sin duplicados.
   - Si algún curso de la lista está cerrado en el portal: botón "Abrir grupos de …".
5. **Frecuencia:** dos columnas. "Revisar cupos cada" = **campo numérico libre** (1–600) con el sufijo "segundos". "Renovar convocatoria" = select (Manual, 1, 3, 5, 10, 15 min); mientras está activo muestra la cuenta regresiva. Con varios cursos, nota: "cada curso se revisa cada {cursos × segundos} s".
6. **Opciones:** casillas nativas (acento azul): Matrícula automática; Reintentar si se pierde el cupo (solo con automática); Aviso sonoro.
7. *Plegable:* "Inicio programado" (hora local de la computadora; advertir que el reloj de la PC puede diferir del reloj del portal).
8. **Acción principal** (botón azul de 44 px de alto, ancho completo):
   - Sin automática: "Avisarme cuando haya cupo".
   - Con automática: "Activar matrícula · primer grupo con cupo", con una advertencia en rojo encima ("…sin otro aviso. Puede generar cobros").
   - Activo: "Pausar" (contorno) + "Detener" (relleno).
   - Bloqueado: explicación + "Ya revisé Mi Informe · desbloquear".
   - Deshabilitado si la lista está vacía, hay cursos cerrados, el intervalo es inválido o falta la convocatoria.
9. **Secundario, en gris:** Consultas · Tiempo activo · Última consulta. Plegable "Actividad · {latencia} ms · convocatoria {hora}" con el registro (máx. 60 líneas, la más nueva arriba, con hora).

Comportamiento:
- Ancho ≥ 600 px → dos columnas (cupo y acción a la izquierda, configuración a la derecha). Menos → una columna.
- Mientras está activo o bloqueado, la configuración queda deshabilitada y refleja la del motor.
- El panel sigue a la pestaña del portal que esté activa (`tabs.onActivated` / `onUpdated`).
- Sin conexión con la página: tarjeta "Abrí el Sistema de Matrícula" con instrucciones.
- Guardar la configuración en `chrome.storage.local` al iniciar.

## 8. Reglas de seguridad (no negociables)

1. Solo actuar con clics sobre controles reales del portal, nunca llamadas AJAX propias.
2. Un único clic de matrícula por intento; nunca otro mientras `locked`.
3. Detener todo tras el primer éxito.
4. Nunca desmatricular. El único diálogo que se responde solo es **"Curso en otra sede" → Sí**; cualquier otro que pida decisión (correquisitos, desconocidos) se deja al usuario.
5. Ante cualquier duda (diálogo desconocido, sin confirmación, sesión vencida) → pausar y mantener el bloqueo.
6. Matrícula automática **apagada por defecto**; cambiar curso/grupo la apaga.
7. Una sola pestaña monitoreando (Web Locks).
8. No guardar datos personales; nada sale del navegador.

## 9. Pruebas

### 9.1 Portal simulado (`tests/fixtures/portal.html`)

Reproduce: tabla de cursos con IC7900 y grupos 49 y 50, `cupoupd_IC7900`, botones Matricular, `#lblCitaMatricula`, diálogo de convocatorias con su menú, contadores globales `calls`, `writes` (clics de matrícula) y `renewals`, y una variable `mode` que define la respuesta: `success`, `lost` (diálogo "Sin cupo"), `clash` (diálogo "Choque de horario"), `sede` (diálogo "Curso en otra sede" con Sí/No; Sí matricula), `dialog` (diálogo genérico), `unknown` (sin respuesta), `timeout` (no actualiza cupos), `renew`, `different` (otra convocatoria).

### 9.2 Escenarios que DEBEN pasar

1. Selección de convocatoria desde el panel.
2. Agregar curso/grupo desde la UI, activar, "Sin cupos…", botón principal visible sin scroll a 360×860.
3. Cupo de 0 a 1 con el panel cerrado → Matriculado, un solo clic.
4. Pausa sin clic si: ya inscrito, indicador `ccmat`, imagen matriculada, cita cerrada, reservado (único curso), sin botón, sesión vencida, id de grupo ajeno.
5. Solo aviso (sin automática) → Disponible, cero clics.
6. Cupo ya disponible al iniciar → Matriculado.
7. Diálogo genérico o sin respuesta → Pausado y `locked`; un segundo "start" no hace otro clic.
8. Rechazo claro (choque) → Pausado, **no** `locked`, motivo visible.
9. Aviso "Curso en otra sede" → responde Sí, queda Matriculado con un solo clic de matrícula y lo registra en la actividad.
10. `unlock` libera el bloqueo.
11. Pausa y detener.
12. Segunda pestaña → "otra pestaña", cero clics en ella.
13. Cupo perdido → reintenta y matricula en el siguiente intento.
14. Inicio programado.
15. Dos grupos del mismo curso → se resuelve con **una sola consulta** y se toma el de mayor prioridad con cupo.
16. Otro curso en la lista → rotación y fin con el primer éxito.
17. Rechazo en un curso → sigue y matricula el siguiente; `rejected` con el motivo.
18. Espera exponencial ante falta de respuesta.
19. Renovación a los 5 min; sesión vencida descarta el dato "fresco".
20. Renovación al minuto con reselección correcta y matrícula.
21. Convocatoria distinta → pausa sin seleccionarla.

Unitarias: `parseSeats` (no confundir "?" o "" con 0), `lost()` (solo mensajes inequívocos de "sin cupo"), límite del registro.

## 10. Para publicar (opcional)

- Nombre sin referencia a la instituci?n, descripción "herramienta independiente, no oficial".
- Versión pública: intervalo mínimo 5–10 s y, preferiblemente, sin matrícula automática.
- Política de privacidad: sin recolección de datos, todo local, solo accede al dominio del portal.
- Justificar cada permiso en Chrome Web Store.
- Confirmar con la institución que el uso está permitido.

## 11. Pendiente conocido

- Hoy, un rechazo claro descarta **todos los grupos del curso**. Lo correcto (descrito arriba en 6.4) es descartar **solo el grupo** rechazado: un choque de horario depende del grupo, y los rechazos de curso (requisitos) igual se descartarán grupo por grupo sin riesgo.

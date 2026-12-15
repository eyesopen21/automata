import { convocatoria, chooserOpen, selectOpen } from "../portal/convocatoria";
import { label, byId, dialogText } from "../portal/selectors";
import { Monitor } from "../engine/monitor";
import { courses, expand } from "../portal/courses";
import { groups, target } from "../portal/groups";
import {
  busy,
  type Command,
  type HeaderEdge,
  type Report,
} from "../shared/types";
// Medidas para que el panel lateral alinee su encabezado con el del portal.
let viewTop: number | undefined;
window.addEventListener(
  "mousemove",
  (e) => {
    viewTop = e.screenY - e.clientY;
  },
  { passive: true },
);
function headerEdge(): HeaderEdge | undefined {
  const enc = document.querySelector<HTMLElement>(".encabezado");
  if (!enc) return;
  return {
    outer: window.outerHeight,
    inner: window.innerHeight,
    bottom: enc.getBoundingClientRect().bottom,
    dpr: window.devicePixelRatio,
    top: viewTop,
  };
}
if (location.pathname === "/Matricula/frmMatricula.aspx") {
  const monitor = new Monitor();
  chrome.runtime.onMessage.addListener((cmd: Command, _sender, reply) => {
    const all = courses();
    const call = convocatoria();
    const available = all
      .filter(({ id }) => byId("divH" + id)?.childElementCount)
      .flatMap(({ id }) =>
        groups(id)
          .filter((g) => g.reserved === "No")
          .map((g) => ({ course: id, group: g.id })),
      );
    const active = busy(monitor.state.phase);
    if (cmd.action === "choose" && !active && !monitor.state.locked && cmd.key)
      selectOpen(cmd.key);
    if (cmd.action === "expand" && !active) expand(cmd.course);
    if (
      cmd.action === "start" &&
      cmd.config &&
      courses().some((x) => x.id === cmd.config!.course) &&
      groups(cmd.config.course).some((x) => x.id === cmd.config!.group)
    ) {
      const cfg = cmd.config;
      if (
        cfg.options?.some(
          (o) =>
            !available.some(
              (a) => a.course === o.course && a.group === o.group,
            ),
        )
      )
        monitor.pause("Volvé a abrir los grupos de las alternativas.");
      else monitor.start(cfg);
    }
    if (cmd.action === "pause" && active && !monitor.state.locked)
      monitor.finish("Pausado", "Pausa manual.", false);
    if (cmd.action === "unlock" && monitor.state.locked) monitor.unlock();
    if (cmd.action === "stop" && !monitor.state.locked)
      monitor.finish("Detenido", "Monitoreo detenido.", false);
    const view = monitor.snapshot();
    const list =
      (busy(view.phase) || view.locked) && view.config
        ? view.config
        : cmd.config;
    const watch = list
      ? [{ course: list.course, group: list.group }, ...(list.options || [])]
          .filter((o) => o.course && o.group)
          .map((o) => ({ ...o, seats: target(o.course, o.group)?.seats ?? null }))
      : [];
    const notice = dialogText();
    reply({
      view,
      watch,
      notice: notice || undefined,
      header: headerEdge(),
      available,
      courses: all,
      cita: label(byId("lblCitaMatricula")),
      call: call
        ? {
            key: call.key,
            name: call.name,
            from: call.from,
            to: call.to,
            open: chooserOpen(),
          }
        : undefined,
      groups: groups(
        (busy(view.phase) || view.locked) && view.config
          ? view.config!.course
          : cmd.course,
      ),
    } satisfies Report);
  });
  window.addEventListener("pagehide", () => {
    if (busy(monitor.state.phase))
      monitor.finish(
        "Pausado",
        "Se cerró o cambió la página. Revisá la sesión y reactivá Autómata.",
      );
  });
}

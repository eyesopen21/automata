import { busy, type View, type Config, type Phase } from "../shared/types";
import {
  byId,
  shown,
  visibleDialog,
  sessionLost,
  dialogText,
  label,
} from "../portal/selectors";
import { target } from "../portal/groups";
import { button } from "../portal/enrollment";
import { confirmed, enrolled, errors, lost } from "./verifier";
import { observe } from "./observer";
import { otherSiteYes } from "../portal/enrollment";
import { append } from "../services/logger";
import { notify } from "../services/notifications";
import { expand } from "../portal/courses";
import type { Option } from "../shared/types";
import { convocatoria, renew, signature } from "../portal/convocatoria";
export class Monitor {
  private refreshing = false;
  private callKey = "";
  private identities: string[] = [];
  private refreshMs = 0;
  private async renewCall() {
    const gen = this.generation;
    this.refreshing = true;
    this.state.fresh = false;
    this.disconnect();
    clearTimeout(this.timer);
    this.mark("Consultando", "Actualizando convocatoria y grupos…");
    try {
      await renew(
        this.callKey,
        this.queue,
        this.identities,
        () => this.generation === gen,
      );
      if (gen !== this.generation) return;
      this.refreshing = false;
      this.state.renewed = Date.now();
      this.state.renewAt = Date.now() + this.refreshMs;
      append(this.state.log, "Convocatoria y grupos actualizados.");
      this.query();
    } catch (e) {
      if (gen === this.generation)
        this.pause(e instanceof Error ? e.message : "Revisá la convocatoria.");
    }
  }

  private queue: Option[] = [];
  private position = 0;
  private expanded = "";
  /** Curso y grupo que se revisa ahora. */
  private cur() {
    return this.queue[this.position];
  }
  /** Pasa al siguiente curso de la lista (los grupos de un mismo curso se
   *  revisan juntos con una sola consulta). */
  private advance() {
    const course = this.cur().course;
    for (let k = 1; k <= this.queue.length; k++) {
      const q = (this.position + k) % this.queue.length;
      if (this.queue[q].course !== course) {
        this.position = q;
        break;
      }
    }
    this.state.current = this.cur();
  }
  private next = false;
  private waiting = false;
  private begin() {
    const cfg = this.state.config!;
    if (sessionLost() || visibleDialog())
      return this.pause("Revisá la sesión o los avisos del portal.");
    if (cfg.startAt && Date.now() - cfg.startAt > 60000)
      return this.pause("Pasó la hora programada. Iniciá manualmente.");
    for (const c of new Set(this.queue.map((o) => o.course))) expand(c);
    if (this.queue.some((o) => !target(o.course, o.group))) {
      this.timer = window.setTimeout(() => {
        this.waiting = false;
        this.query();
      }, 900);
    } else {
      this.waiting = false;
      this.query();
    }
  }

  state: View = {
    phase: "Listo",
    detail: "Elegí un curso y un grupo.",
    count: 0,
    last: 0,
    elapsed: 0,
    latency: 0,
    log: [],
    locked: false,
  };
  private started = 0;
  private failures = 0;
  private timer = 0;
  private watchdog = 0;
  private disconnect = () => {};
  private release = () => {};
  private generation = 0;
  private requested = 0;
  private siteAccepted = false;
  private span?: HTMLElement;
  snapshot() {
    return {
      ...this.state,
      elapsed: busy(this.state.phase)
        ? Date.now() - this.started
        : this.state.elapsed,
    };
  }
  private mark(phase: Phase, detail: string) {
    this.state.phase = phase;
    this.state.detail = detail;
    append(this.state.log, detail);
  }
  finish(phase: Phase, detail: string, alert = true) {
    this.generation++;
    this.refreshing = false;
    this.state.renewAt = undefined;
    if (phase !== "Disponible") this.state.fresh = false;
    this.state.elapsed = this.snapshot().elapsed;
    clearTimeout(this.timer);
    clearInterval(this.watchdog);
    this.disconnect();
    this.release();
    this.mark(phase, detail);
    if (alert && this.state.config)
      notify({ ...this.state.config, ...this.state.current }, phase, detail);
  }
  pause = (reason: string) => this.finish("Pausado", reason);
  /** El usuario revisó Mi Informe y el aviso del portal: permite volver a usar
   *  Autómata sin recargar. */
  unlock() {
    if (this.state.phase === "Verificando") return;
    this.state.locked = false;
    this.mark("Detenido", "Desbloqueado tras revisar Mi Informe.");
  }
  start(cfg: Config) {
    if (
      busy(this.state.phase) ||
      this.state.locked ||
      !Number.isFinite(cfg.seconds) ||
      cfg.seconds < 1 ||
      cfg.seconds > 600
    )
      return;
    const gen = ++this.generation;
    this.started = Date.now();
    this.waiting = true;
    this.next = false;
    this.position = 0;
    this.queue = [
      { course: cfg.course, group: cfg.group },
      ...(cfg.options || []),
    ];

    this.failures = 0;
    this.state = {
      phase: "Buscando",
      detail: "Preparando el grupo…",
      count: 0,
      last: 0,
      latency: 0,
      elapsed: 0,
      log: [],
      config: cfg,
      current: this.queue[0],
      locked: false,
    };
    this.identities = this.queue.map(signature);
    this.callKey = convocatoria()?.key || "";
    this.refreshMs =
      cfg.renewMinutes && [1, 3, 5, 10, 15].includes(cfg.renewMinutes)
        ? cfg.renewMinutes * 60000
        : 0;
    if (this.refreshMs && !this.callKey)
      return this.pause(
        "Elegí una convocatoria activa o desactivá su actualización.",
      );
    if (this.refreshMs)
      this.state.renewAt = (cfg.startAt || Date.now()) + this.refreshMs;
    void chrome.runtime.sendMessage({ action: "clearNotice" }).catch(() => {});
    navigator.locks
      .request("automata-monitor-v1", { ifAvailable: true }, (lock) => {
        if (this.generation !== gen) return;
        if (!lock) return this.pause("Ya hay otra pestaña monitoreando.");
        return new Promise<void>((resolve) => {
          this.release = resolve;
          this.watchdog = window.setInterval(() => {
            if (this.refreshing) return;
            if (sessionLost()) this.pause("Revisá la sesión del portal.");
            else if (this.state.phase !== "Verificando" && visibleDialog())
              this.pause("Hay un mensaje del portal pendiente.");
            else if (
              !this.waiting &&
              (!this.span?.isConnected || !shown(this.span))
            )
              this.pause("Volvé a abrir el grupo seleccionado.");
          }, 1000);
          if (cfg.startAt) {
            const delay = cfg.startAt - Date.now();
            if (delay <= 0 || delay > 86400000)
              return this.pause(
                "Elegí una hora futura dentro de las próximas 24 horas.",
              );
            this.mark(
              "Buscando",
              "Inicio programado para " +
                new Date(cfg.startAt).toLocaleString("es-CR"),
            );
            this.timer = window.setTimeout(() => this.begin(), delay);
          } else this.begin();
        });
      })
      .catch(() => {
        if (this.generation === gen)
          this.pause("No se pudo reservar la pestaña.");
      });
  }
  private schedule(seconds: number, detail: string) {
    clearTimeout(this.timer);
    this.mark("Buscando", detail);
    const ms = seconds * 1000;
    const remaining = (this.state.renewAt || Infinity) - Date.now();
    this.timer = window.setTimeout(
      () => this.query(),
      this.failures ? ms : Math.min(ms, Math.max(0, remaining)),
    );
  }
  private slow() {
    this.state.fresh = false;
    this.disconnect();
    if (++this.failures >= 4)
      return this.pause("Cuatro consultas sin respuesta. Revisá el portal.");
    const delay = Math.min(
      900,
      this.state.config!.seconds * 2 ** this.failures,
    );
    this.schedule(delay, "Sin respuesta. Reintento en " + delay + " s.");
  }
  private query() {
    if (
      this.refreshMs &&
      this.state.renewAt &&
      Date.now() >= this.state.renewAt
    ) {
      if (navigator.onLine) return void this.renewCall();
      return this.slow();
    }
    this.state.fresh = false;
    if (this.next) {
      this.next = false;
      this.advance();
    }
    if (this.queue.some((o) => enrolled(o.course)))
      return this.pause(
        "Una de las materias ya figura inscrita o incompleta. Revisá Mi Informe.",
      );

    const { course: c, group: g } = this.cur();
    this.disconnect();
    if (sessionLost() || visibleDialog())
      return this.pause("Revisá la sesión o los avisos del portal.");
    if (enrolled(c))
      return this.pause(
        "Curso ya inscrito o estado incompleto. Revisá Mi Informe.",
      );
    const t = target(c, g),
      refresh = byId("cupoupd_" + c);
    if (!t && this.expanded !== c) {
      // El curso se cerró: abrirlo y volver a intentar.
      this.expanded = c;
      expand(c);
      this.timer = window.setTimeout(() => this.query(), 900);
      return;
    }
    this.expanded = "";
    if (!t || !shown(refresh) || !refresh.matches("img.imgUpdCupo"))
      return this.pause("No se encontró el grupo o el botón de cupos.");
    if (this.identities[this.position] !== signature(this.queue[this.position]))
      return this.pause("Cambió el grupo. Revisá su información.");
    this.span = t.span;
    const n = this.queue.filter((o) => o.course === c).length;
    this.mark(
      "Consultando",
      "Actualizando " + c + (n > 1 ? " (" + n + " grupos)" : " · " + g) + "…",
    );
    if (!navigator.onLine) return this.slow();
    if (
      this.state.config!.auto &&
      (byId("grupo_" + c)?.matches(":disabled") ||
        !t.row.querySelector(".colHoMatricular img.imgMatriculaGrupo"))
    ) {
      if (this.state.renewAt)
        return this.schedule(
          Math.max(1, Math.ceil((this.state.renewAt - Date.now()) / 1000)),
          "Matrícula inactiva. Esperando la próxima actualización de convocatoria.",
        );
      return this.pause(
        "El portal no habilitó la matrícula. Volvé a abrir los grupos durante tu cita.",
      );
    }
    this.state.count++;
    this.requested = Date.now();
    this.disconnect = observe(t.span, () => this.updated());
    this.timer = window.setTimeout(() => this.slow(), 12000);
    refresh.click();
  }
  private updated() {
    const cfg = this.state.config!,
      { course: c } = this.cur();
    let g = this.cur().group;
    if (!["Buscando", "Consultando"].includes(this.state.phase)) return;
    const t = target(c, g);
    if (
      !t ||
      t.span !== this.span ||
      t.seats === null ||
      visibleDialog() ||
      sessionLost()
    )
      return this.pause("No se pudo validar la consulta.");
    if (this.state.phase === "Consultando")
      this.state.latency = Date.now() - this.requested;
    if (this.state.renewAt && Date.now() >= this.state.renewAt)
      return void this.renewCall();
    if (signature(this.queue[this.position]) !== this.identities[this.position])
      return this.pause("Cambió el grupo. Revisá su información.");
    // La consulta actualizó todos los grupos del curso: tomar el primero de la
    // lista (en orden de prioridad) que tenga cupo.
    const hit = this.queue
      .map((o, i) => ({ o, i, t: target(o.course, o.group) }))
      .find(
        ({ o, i, t }) =>
          o.course === c &&
          !!t?.seats &&
          signature(o) === this.identities[i] &&
          // Con matrícula automática, solo grupos que el portal deja matricular.
          (!cfg.auto || !!button(o.course, o.group)),
      );
    if (hit) {
      this.position = hit.i;
      this.state.current = hit.o;
      g = hit.o.group;
      this.span = hit.t!.span;
    }
    this.state.fresh = true;
    this.state.last = Date.now();
    this.failures = 0;
    if (enrolled(c))
      return this.pause("El estado de matrícula cambió. Revisá Mi Informe.");
    this.next = !hit;
    // Grupos con cupo que el portal no deja matricular (reservado, cerrado…).
    const blocked = hit
      ? []
      : this.queue.filter(
          (o) => o.course === c && !!target(o.course, o.group)?.seats,
        );
    if (blocked.length) {
      const names = blocked.map((o) => o.course + " · " + o.group).join(", ");
      if (this.queue.every((o) => o.course === c))
        return this.pause(
          "Hay cupo en " +
            names +
            ", pero el grupo está reservado o la matrícula no está habilitada.",
        );
      return this.schedule(
        cfg.seconds,
        "Hay cupo en " +
          names +
          " pero el portal no lo deja matricular. Sigo con los demás.",
      );
    }
    if (!hit)
      return this.schedule(
        cfg.seconds,
        "Sin cupos en " + c + ". Próxima consulta en " + cfg.seconds + " s.",
      );
    if (!cfg.auto)
      return this.finish(
        "Disponible",
        c +
          " / " +
          g +
          " · El portal muestra " +
          hit.t!.seats +
          " cupos. Revisá el grupo.",
      );
    if (this.queue.some((o) => enrolled(o.course)))
      return this.pause("Revisá las materias inscritas antes de seguir.");
    const control = button(c, g);
    if (!control)
      return this.pause(
        "Hay cupo, pero el grupo está reservado o la matrícula no está habilitada.",
      );
    clearTimeout(this.timer);
    this.disconnect();
    this.state.fresh = false;
    this.state.locked = true;
    this.siteAccepted = false;
    this.mark("Verificando", "Solicitud enviada. Comprobando inscripción…");
    control.click();
    this.verify(Date.now() + 5000);
  }
  private verify(deadline: number) {
    if (this.state.phase !== "Verificando") return;
    const { retry, seconds } = this.state.config!;
    const { course: c, group: g } = this.cur();
    const error = errors(c);
    if (error) {
      const why =
        error.messages.join(" · ") ||
        label(error.dlg).replace(/\s+/g, " ").slice(0, 200);
      append(this.state.log, "Portal sobre " + c + ": " + why);
      if (
        !enrolled(c) &&
        retry &&
        lost(error.messages) &&
        !error.dlg.querySelector(".cuerpoError a")
      ) {
        const close = error.dlg.querySelector<HTMLElement>(".cCerrar");
        if (close && shown(close)) {
          close.click();
          this.state.locked = false;
          this.next = true;
          return this.schedule(
            seconds,
            "Cupo perdido. Se reanudará la búsqueda.",
          );
        }
      }
      if (!enrolled(c)) {
        // Rechazo claro del portal: no quedó matriculado, no hace falta bloquear.
        this.state.locked = false;
        (this.state.rejected ||= []).push({ course: c, reason: why });
        const rest = this.queue
          .map((o, i) => ({ o, id: this.identities[i] }))
          .filter(({ o }) => o.course !== c);
        const close = error.dlg
          .closest(".ui-dialog")
          ?.querySelector<HTMLElement>(".cCerrar, .ui-dialog-titlebar-close");
        if (rest.length && close && shown(close)) {
          close.click();
          this.queue = rest.map((r) => r.o);
          this.identities = rest.map((r) => r.id);
          this.position = 0;
          this.state.current = this.queue[0];
          this.next = false;
          return this.schedule(
            seconds,
            "El portal rechazó " + c + ": " + why + " Sigo con los demás.",
          );
        }
      }
      return this.pause("El portal rechazó " + c + ": " + why);
    }
    if (sessionLost())
      return this.pause("Se cerró la sesión. Revisá Mi Informe.");
    // "Curso en otra sede ¿Desea continuar?": el usuario decidió aceptarlo
    // siempre. Se responde Sí una sola vez por intento y se sigue verificando.
    const yes = otherSiteYes();
    if (yes && !this.siteAccepted) {
      this.siteAccepted = true;
      append(this.state.log, "Se aceptó el aviso de curso en otra sede.");
      yes.click();
      this.timer = window.setTimeout(
        () => this.verify(Date.now() + 5000),
        150,
      );
      return;
    }
    if (visibleDialog())
      return this.pause(
        "Aviso del portal: " +
          (dialogText() || "sin texto") +
          " — Respondelo en la página y revisá Mi Informe.",
      );
    if (confirmed(c, g))
      return this.finish(
        "Matriculado",
        "Inscripción confirmada por la página. Revisá Mi Informe.",
      );
    if (Date.now() > deadline)
      return this.pause(
        "Resultado incierto. Revisá Mi Informe antes de recargar.",
      );
    this.timer = window.setTimeout(() => this.verify(deadline), 150);
  }
}

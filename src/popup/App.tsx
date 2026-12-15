import React, { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import { preferences, save } from "../services/storage";
import {
  defaults,
  busy,
  type Config,
  type Report,
  type Command,
  type Option,
} from "../shared/types";
import "./style.css";
const clock = (n: number) =>
  n ? new Date(n).toLocaleTimeString("es-CR", { hour12: false }) : "—";
const duration = (ms: number) =>
  [3600, 60, 1]
    .map((v, i) =>
      String(Math.floor(ms / 1000 / v) % (i ? 60 : 1000)).padStart(2, "0"),
    )
    .join(":");
function App() {
  const [cfg, setCfg] = useState(defaults),
    [report, setReport] = useState<Report>(),
    [offline, setOffline] = useState(false);
  const current = useRef(cfg),
    tab = useRef(0),
    seq = useRef(0);
  function edit(p: Partial<Config>) {
    current.current = { ...current.current, ...p };
    setCfg(current.current);
  }
  const restoring = useRef(false);
  // Curso elegido en "Agregar" (se piden sus grupos al portal).
  const [pick, setPick] = useState(""),
    [pickGroup, setPickGroup] = useState(""),
    pickRef = useRef("");
  const saved = Number(localStorage.getItem("automata-panel-top"));
  const panelTop = useRef<number | undefined>(
    Number.isFinite(saved) && saved > 0 ? saved : undefined,
  );
  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      const t = e.screenY - e.clientY;
      if (t !== panelTop.current) {
        panelTop.current = t;
        localStorage.setItem("automata-panel-top", String(t));
      }
    };
    window.addEventListener("mousemove", onMove, { passive: true });
    return () => window.removeEventListener("mousemove", onMove);
  }, []);
  async function send(action: Command["action"] = "read", course?: string) {
    const n = ++seq.current,
      config = current.current;
    try {
      const data: Report = await chrome.tabs.sendMessage(tab.current, {
        action,
        key: report?.call?.key,
        course: course || pickRef.current || config.course,
        config,
      } satisfies Command);
      if (n !== seq.current) return;
      setOffline(false);
      if (action === "choose") restoring.current = true;
      if (
        restoring.current &&
        !pickRef.current &&
        config.course &&
        data.courses.some((x) => x.id === config.course) &&
        !data.call?.open &&
        !busy(data.view.phase)
      ) {
        restoring.current = false;
        if (!data.groups.length) {
          void send("expand");
          return;
        }
      }
      if (data.view.config && (busy(data.view.phase) || data.view.locked))
        edit(data.view.config);
      else if (
        action === "read" &&
        data.view.phase === "Pausado" &&
        data.view.locked
      )
        edit({ auto: false });
      setReport(data);
      if (action === "start") {
        void save(config);
        void chrome.action.setBadgeText({ tabId: tab.current, text: "" });
      }
      if (action === "stop" || action === "pause") edit({ auto: false });
    } catch {
      if (n === seq.current) {
        setOffline(true);
        setReport(undefined);
      }
    }
  }
  useEffect(() => {
    let id = 0;
    async function init() {
      const [t] = await chrome.tabs.query({
        active: true,
        currentWindow: true,
      });
      tab.current = t.id!;
      if (t.id) void chrome.action.setBadgeText({ tabId: t.id, text: "" });
      edit(await preferences());
      restoring.current = true;
      await send();
      id = window.setInterval(() => send(), 1000);
    }
    // El panel lateral queda abierto al cambiar de pestaña: seguí la pestaña
    // del portal que esté activa.
    const portal = /^https:\/\/tec-appsext\.itcr\.ac\.cr\/Matricula\//;
    const follow = async (tabId: number) => {
      const t = await chrome.tabs.get(tabId).catch(() => undefined);
      if (t?.id && t.url && portal.test(t.url) && t.id !== tab.current) {
        tab.current = t.id;
        restoring.current = true;
        void send();
      }
    };
    const onActive = (i: { tabId: number }) => void follow(i.tabId);
    const onUpdated = (tabId: number, c: { status?: string }) => {
      if (c.status === "complete") void follow(tabId);
    };
    chrome.tabs.onActivated.addListener(onActive);
    chrome.tabs.onUpdated.addListener(onUpdated);
    void init();
    return () => {
      clearInterval(id);
      chrome.tabs.onActivated.removeListener(onActive);
      chrome.tabs.onUpdated.removeListener(onUpdated);
    };
  }, []);
  const view = report?.view,
    active = !!view && busy(view.phase),
    locked = !!view?.locked;
  const renew = cfg.renewMinutes ?? 0;
  const left = view?.renewAt
    ? duration(Math.max(0, view.renewAt - Date.now()))
    : "";
  // Lista de cursos/grupos a intentar, en orden de prioridad.
  const list: Option[] = cfg.course
    ? [{ course: cfg.course, group: cfg.group }, ...(cfg.options || [])]
    : [];
  function setList(items: Option[]) {
    edit({
      course: items[0]?.course || "",
      group: items[0]?.group || "",
      options: items.slice(1),
      auto: false,
    });
  }
  const pickGroups = pick ? (report?.groups ?? []) : [];
  function add() {
    if (!pick) return;
    const chosen =
      pickGroup === "*"
        ? pickGroups.filter((g) => g.reserved === "No").map((g) => g.id)
        : pickGroup
          ? [pickGroup]
          : [];
    const items = [...list];
    for (const group of chosen)
      if (!items.some((o) => o.course === pick && o.group === group))
        items.push({ course: pick, group });
    setList(items);
    setPickGroup("");
  }
  const name = (c: string) => report?.courses.find((x) => x.id === c)?.name;
  const seatsOf = (o: Option) =>
    report?.watch?.find((w) => w.course === o.course && w.group === o.group)
      ?.seats ?? null;
  const rejected = (c: string) =>
    view?.rejected?.find((r) => r.course === c)?.reason;
  const ready = (o: Option) =>
    !!report?.available.some(
      (a) => a.course === o.course && a.group === o.group,
    );
  const closedCourses = [
    ...new Set(list.filter((o) => !ready(o)).map((o) => o.course)),
  ];
  const valid =
    (!renew || !!report?.call) && list.length > 0 && !closedCourses.length;
  const toggles = [
    ["auto", "Matrícula automática"],
    ["retry", "Reintentar si se pierde el cupo"],
    ["sound", "Aviso sonoro"],
  ] as const;
  const cita = report?.cita || "";
  const citaOk = !!cita && !/^no\b/i.test(cita.trim());
  const phase = view?.phase || "";
  const tone = /disponible|matricul|éxito|exito/i.test(phase)
    ? "ok"
    : /pausado|error|sesi/i.test(phase)
      ? "mal"
      : "";
  const now = (active || locked) && view?.current ? view.current : list[0];
  const seats = now ? seatsOf(now) : null;
  const courseCount = new Set(list.map((o) => o.course)).size;
  // Alto del encabezado para que la franja azul termine donde termina la del
  // portal. Con el mouse se conoce el borde superior de cada vista en la
  // pantalla (screenY − clientY); sin esa medida se estima desde el alto de
  // la ventana.
  const headerHeight = (() => {
    const h = report?.header;
    if (!h) return 0;
    const s = window.devicePixelRatio;
    const zoom = h.dpr / s;
    let px: number;
    if (h.top !== undefined && panelTop.current !== undefined)
      px = h.top + h.bottom * zoom - panelTop.current;
    else {
      const pageTop = h.outer * s - h.inner * h.dpr;
      const myTop = (window.outerHeight - window.innerHeight) * s;
      px = (pageTop + h.bottom * h.dpr - myTop) / s;
    }
    return px >= 48 && px <= 220 ? Math.round(px) + 4 : 0; // + franja roja
  })();
  return (
    <main>
      <header
        className={"enc" + (citaOk ? " si" : "")}
        style={headerHeight ? { height: headerHeight } : undefined}
      >
        <div className="top">
          <strong>Autómata</strong>
        </div>
        <div className="divCitas">
          <label>{cita || "Conectando con el portal"}</label>
        </div>
      </header>
      <div className="cuerpo">
        {!report ? (
          <section className="card vacio">
            <h2>{offline ? "Abrí el Sistema de Matrícula" : "Conectando…"}</h2>
            {offline && (
              <p>
                Iniciá sesión en el portal y abrí Autómata desde esa pestaña. Si
                acabás de instalar la extensión, recargá el portal.
              </p>
            )}
          </section>
        ) : (
          <>
            {report.call?.open && (
              <section className="card">
                <h2>{report.call.name}</h2>
                <p className="sub">
                  {report.call.from} — {report.call.to}
                </p>
                <button
                  className="mt-3"
                  disabled={active || locked}
                  onClick={() => send("choose")}
                >
                  Seleccionar convocatoria activa
                </button>
              </section>
            )}

            {/* Foco principal: el cupo del grupo que se revisa */}
            <section className={"card hero " + tone}>
              <div className="hero-curso">
                {now ? (
                  <>
                    {active && <span>Revisando </span>}
                    <b>{now.course}</b> {name(now.course)}
                    <span> · Grupo {now.group}</span>
                  </>
                ) : (
                  "Agregá los cursos y grupos que querés intentar"
                )}
              </div>
              <div className="hero-num">{seats ?? "—"}</div>
              <div className="hero-lbl">cupos disponibles</div>
              {phase && <span className={"estado " + tone}>{phase}</span>}
              {view?.detail && <p className="hero-det">{view.detail}</p>}
            </section>

            {report.notice && (
              <section className="aviso-portal">
                <b>Aviso del portal</b>
                <p>{report.notice}</p>
              </section>
            )}

            {/* Lista de cursos a intentar */}
            <h3 className="sec">
              Cursos a intentar
              {list.length > 1 && (
                <small>
                  {list.length} grupos · {courseCount}{" "}
                  {courseCount === 1 ? "curso" : "cursos"} · se toma el primero
                  con cupo
                </small>
              )}
            </h3>
            <ol className="lista">
              {list.map((o, i) => {
                const s = seatsOf(o),
                  why = rejected(o.course),
                  here =
                    active &&
                    view?.current?.course === o.course &&
                    view.current.group === o.group;
                return (
                  <li
                    key={o.course + "/" + o.group}
                    className={(here ? "aqui " : "") + (why ? "rech" : "")}
                    title={why ? "Rechazado por el portal: " + why : undefined}
                  >
                    <span className="ord">{i + 1}</span>
                    <span className="que">
                      <b>{o.course}</b> · G{o.group}
                      <small>{why ? "Rechazado: " + why : name(o.course)}</small>
                    </span>
                    <span className={"cup" + (s ? " ok" : "")}>
                      {s ?? "—"}
                    </span>
                    {!active && !locked && (
                      <button
                        className="x"
                        aria-label={"Quitar " + o.course + " grupo " + o.group}
                        onClick={() =>
                          setList(list.filter((_, k) => k !== i))
                        }
                      >
                        ×
                      </button>
                    )}
                  </li>
                );
              })}
              {!list.length && (
                <li className="vacia">Todavía no agregaste ningún grupo.</li>
              )}
            </ol>
            {!active && !locked && (
              <div className="agregar">
                <select
                  aria-label="Curso"
                  value={pick}
                  onChange={(e) => {
                    pickRef.current = e.target.value;
                    setPick(e.target.value);
                    setPickGroup("");
                    if (e.target.value) void send("expand", e.target.value);
                  }}
                >
                  <option value="">Curso…</option>
                  {report.courses.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.id} · {x.name}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Grupo"
                  value={pickGroup}
                  disabled={!pick || !pickGroups.length}
                  onChange={(e) => setPickGroup(e.target.value)}
                >
                  <option value="">
                    {pick && !pickGroups.length ? "Cargando…" : "Grupo…"}
                  </option>
                  {pickGroups.length > 1 && (
                    <option value="*">Todos los grupos</option>
                  )}
                  {pickGroups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.id} · {g.seats ?? "?"} cupos · {g.site}
                      {g.reserved !== "No" ? " · reservado" : ""}
                    </option>
                  ))}
                </select>
                <button className="soft" disabled={!pickGroup} onClick={add}>
                  Agregar
                </button>
              </div>
            )}
            {!active && !locked && !!closedCourses.length && (
              <button
                className="soft mt-2"
                onClick={async () => {
                  for (const c of closedCourses) await send("expand", c);
                }}
              >
                Abrir grupos de {closedCourses.join(", ")}
              </button>
            )}

            <h3 className="sec">Frecuencia</h3>
            <div className="dos">
              <label>
                Revisar cupos cada
                <div className="seg">
                  <input
                    type="number"
                    min={1}
                    max={600}
                    step={1}
                    value={cfg.seconds || ""}
                    disabled={active || locked}
                    onChange={(e) => edit({ seconds: +e.target.value })}
                    onBlur={() =>
                      edit({
                        seconds: Math.min(600, Math.max(1, cfg.seconds || 1)),
                      })
                    }
                  />
                  <span>segundos</span>
                </div>
              </label>
              <label>
                Renovar convocatoria
                {active ? (
                  <div className="valor">{left || "Manual"}</div>
                ) : (
                  <select
                    value={renew}
                    disabled={locked}
                    onChange={(e) => edit({ renewMinutes: +e.target.value })}
                  >
                    {[0, 1, 3, 5, 10, 15].map((n) => (
                      <option key={n} value={n}>
                        {n ? "Cada " + n + " min" : "Manual"}
                      </option>
                    ))}
                  </select>
                )}
              </label>
            </div>
            {courseCount > 1 && (
              <p className="sub">
                Se consulta un curso por vez: cada curso se revisa cada{" "}
                {courseCount * (cfg.seconds || 1)} s.
              </p>
            )}

            <h3 className="sec">Opciones</h3>
            <fieldset className="opciones" disabled={active || locked}>
              {toggles.map(([key, title]) => (
                <label className="toggle" key={key}>
                  <input
                    type="checkbox"
                    checked={cfg[key]}
                    disabled={key === "retry" && !cfg.auto}
                    onChange={() => edit({ [key]: !cfg[key] })}
                  />
                  {title}
                </label>
              ))}
            </fieldset>

            {!active && !locked && (
              <details className="extra">
                <summary>Inicio programado</summary>
                <label>
                  Hora de inicio · reloj de esta computadora
                  <input
                    className="when"
                    type="datetime-local"
                    onChange={(e) =>
                      edit({
                        startAt: Date.parse(e.target.value) || 0,
                        auto: false,
                      })
                    }
                  />
                </label>
              </details>
            )}
            {!!cfg.startAt && !active && !locked && (
              <button
                className="soft mt-2"
                onClick={() => edit({ startAt: 0, auto: false })}
              >
                Quitar inicio · {new Date(cfg.startAt).toLocaleString("es-CR")}
              </button>
            )}

            {/* Acción principal */}
            <div className="accion">
              {active && locked ? (
                <p>Verificando la solicitud enviada…</p>
              ) : active ? (
                <div className="dos">
                  <button className="soft" onClick={() => send("pause")}>
                    Pausar
                  </button>
                  <button onClick={() => send("stop")}>Detener</button>
                </div>
              ) : locked ? (
                <>
                  <p className="aviso">
                    No se sabe si la solicitud quedó registrada. Revisá Mi
                    Informe en el portal.
                  </p>
                  <button className="soft" onClick={() => send("unlock")}>
                    Ya revisé Mi Informe · desbloquear
                  </button>
                </>
              ) : (
                <>
                  {cfg.auto && (
                    <p className="aviso">
                      Con cupo, solicitará la matrícula del primer grupo
                      disponible sin otro aviso. Puede generar cobros.
                    </p>
                  )}
                  <button
                    className="principal"
                    disabled={
                      !!(
                        cfg.startAt &&
                        (cfg.startAt <= Date.now() ||
                          cfg.startAt > Date.now() + 86400000)
                      ) ||
                      !valid ||
                      !(cfg.seconds >= 1 && cfg.seconds <= 600)
                    }
                    onClick={() => send("start")}
                  >
                    {cfg.auto
                      ? "Activar matrícula · primer grupo con cupo"
                      : "Avisarme cuando haya cupo"}
                  </button>
                </>
              )}
            </div>

            {/* Secundario */}
            <div className="stats">
              {[
                ["Consultas", view?.count],
                ["Tiempo activo", duration(view!.elapsed)],
                ["Última consulta", clock(view!.last)],
              ].map(([k, v]) => (
                <div key={k}>
                  <small>{k}</small>
                  <span>{v}</span>
                </div>
              ))}
            </div>
            <details className="extra">
              <summary>
                Actividad · {view!.latency} ms · convocatoria{" "}
                {clock(view!.renewed ?? 0)}
              </summary>
              {view!.log.map((x, i) => (
                <p className="log" key={i}>
                  {x}
                </p>
              ))}
            </details>
          </>
        )}
      </div>
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<App />);

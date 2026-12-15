import { byId, label, shown, visibleDialog, sessionLost } from "./selectors";
import { expand } from "./courses";
import { target } from "./groups";
import type { Option } from "../shared/types";

const selector =
  '#Table_ConvocatoriaEstudiante img.btn_Consultar[title="Seleccionar Convocatoria Activa"][src$="checkgreen.png"]';
export function convocatoria() {
  const buttons = document.querySelectorAll<HTMLElement>(selector);
  const row = buttons[0]?.closest("tr");
  if (
    buttons.length !== 1 ||
    !row ||
    !/^\d+_\d+$/.test(row.id) ||
    row.cells.length !== 6
  )
    return;
  const [mode, period, type, from, to] = [...row.cells].map(label);
  if (!mode || !period || !type || !from || !to) return;
  return {
    key: JSON.stringify([row.id, mode, period, type, from, to]),
    name: mode + " " + period + " · " + type,
    from,
    to,
    button: buttons[0],
  };
}
export function chooserOpen() {
  return shown(byId("dialogConvocatorias"));
}
export function selectOpen(key: string) {
  const item = convocatoria();
  if (
    item &&
    item.key === key &&
    chooserOpen() &&
    shown(item.button) &&
    !sessionLost() &&
    !otherDialog()
  ) {
    item.button.click();
    return true;
  }
  return false;
}
function otherDialog() {
  return [
    ...document.querySelectorAll(".ui-dialog,[role=dialog],dialog[open]"),
  ].some((el) => shown(el) && !el.contains(byId("dialogConvocatorias")));
}
export function signature(o: Option) {
  const row = target(o.course, o.group)?.row;
  if (!row) return "";
  return JSON.stringify(
    [".colHoSede", ".colHoHorario", ".colHoEstado", ".colHoReservado"].map(
      (s) => label(row.querySelector(s)),
    ),
  );
}
// Wait for new elements, not just an old table that happens to contain the same data.
export async function renew(
  key: string,
  queue: Option[],
  signatures: string[],
  valid: () => boolean,
) {
  function check() {
    if (!valid()) throw Error("Actualización cancelada.");
    if (sessionLost()) throw Error("Sesión vencida. Volvé a ingresar al portal.");
    if (otherDialog())
      throw Error("Revisá el aviso del portal antes de continuar.");
  }
  async function until(test: () => boolean) {
    const end = Date.now() + 12000;
    for (;;) {
      check();
      if (test()) return;
      if (Date.now() >= end)
        throw Error("Sin datos nuevos. Revisá la convocatoria en el portal.");
      await new Promise((resolve) => setTimeout(resolve, 80));
    }
  }
  check();
  const old = convocatoria()?.button;
  const before = byId(queue[0].course);
  if (!old || visibleDialog() || !navigator.onLine)
    throw Error("Revisá la conexión y la convocatoria.");
  if (!shown(byId("subMConvocatoria"))) {
    const menu = byId("imgShowMenu");
    if (!shown(menu)) throw Error("No se encontró el menú del portal.");
    menu.click();
  }
  await until(() => shown(byId("subMConvocatoria")));
  byId("subMConvocatoria")!.click();
  await until(
    () =>
      !old.isConnected &&
      chooserOpen() &&
      !!document.querySelector("#Table_ConvocatoriaEstudiante tr"),
  );
  if (!selectOpen(key))
    throw Error(
      "La convocatoria cambió o dejó de estar activa. Revisala en el portal.",
    );
  await until(
    () =>
      !before?.isConnected &&
      !visibleDialog() &&
      queue.every((o) => !!byId(o.course)),
  );
  for (const c of new Set(queue.map((o) => o.course))) {
    check();
    expand(c);
    await until(() =>
      queue.filter((o) => o.course === c).every((o) => !!target(c, o.group)),
    );
  }
  if (queue.some((o, i) => !signatures[i] || signature(o) !== signatures[i]))
    throw Error(
      "Cambió el grupo, la sede, el horario o la reserva. Revisá la selección.",
    );
}

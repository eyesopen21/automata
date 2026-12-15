import { byId, shown, visibleDialog, label, sessionLost } from "./selectors";
import { target } from "./groups";
import { enrolled } from "../engine/verifier";
export function button(c: string, g: string) {
  const t = target(c, g),
    field = byId("grupo_" + c);
  if (
    !t ||
    !t.seats ||
    !Number(g) ||
    !/^\d+$/.test(g) ||
    sessionLost() ||
    visibleDialog() ||
    enrolled(c) ||
    !(field instanceof HTMLInputElement) ||
    field.disabled
  )
    return;
  const img = t.row.querySelector<HTMLImageElement>(
    '.colHoMatricular > img.imgMatriculaGrupo.cImgDesMatriculado[title="Matricular"]',
  );
  if (
    !img ||
    img.id !== c + "_" + g ||
    byId(img.id) !== img ||
    !img.classList.contains("cBtnMat_" + c) ||
    !shown(img) ||
    !img.src.endsWith("/notregistered.png") ||
    img.matches("[disabled],[aria-disabled=true]") ||
    getComputedStyle(img).pointerEvents === "none"
  )
    return;
  if (
    label(t.row.querySelector(".colHoReservado")) !== "No" ||
    /cerrado|cancelado|inactivo/i.test(
      label(t.row.querySelector(".colHoEstado")),
    )
  )
    return;
  return img;
}

/** Botón "Sí" del aviso "Curso en otra sede" (#dialogOtraSede de jQuery UI),
 *  solo si es exactamente ese aviso y está visible. */
export function otherSiteYes() {
  const body = byId("dialogOtraSede");
  if (!shown(body) || !/otra sede|distint[oa] la sede/i.test(label(body)))
    return;
  const box = body.closest(".ui-dialog") || body.parentElement;
  return [...(box?.querySelectorAll<HTMLElement>("button") || [])].find(
    (b) => shown(b) && /^s[ií]$/i.test(label(b)),
  );
}

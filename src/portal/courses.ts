import { byId, label, shown } from "./selectors";
export function courses() {
  return [...document.querySelectorAll("#tBodyCursos tr[id]")]
    .filter(
      (r) =>
        r.id === label(r.querySelector(":scope > .colCodigo")) &&
        /^[A-Za-z0-9-]+$/.test(r.id),
    )
    .map((r) => ({
      id: r.id,
      name: label(r.querySelector(":scope > .colMateria")),
    }));
}
export function expand(c: string) {
  if (!courses().some((x) => x.id === c) || shown(byId("divH" + c))) return;
  const arrow = byId(c)?.querySelector<HTMLElement>(
    'img.imgAccordion[title="Ver Grupos"]',
  );
  if (arrow && shown(arrow)) arrow.click();
}

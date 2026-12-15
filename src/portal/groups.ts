import { byId, label, shown } from "./selectors";
export function rows(c: string) {
  const box = byId("divH" + c);
  if (!shown(box)) return [];
  return [...box.querySelectorAll("tr")].filter((r) =>
    r.querySelector(".colHoGrupo.center"),
  );
}
export function parseSeats(s: string) {
  return /^\d+$/.test(s) ? Number(s) : null;
}
export function groups(c: string) {
  return rows(c).map((r) => {
    const text = (s: string) => label(r.querySelector(s));
    return {
      id: text(".colHoGrupo"),
      site: text(".colHoSede"),
      status: text(".colHoEstado"),
      reserved: text(".colHoReservado"),
      seats: parseSeats(text(".colHoCupo span")),
    };
  });
}
export function target(c: string, g: string) {
  const match = rows(c).filter(
    (r) => label(r.querySelector(".colHoGrupo")) === g,
  );
  if (match.length !== 1) return;
  const row = match[0],
    span = row.querySelector<HTMLElement>(".colHoCupo span");
  if (!span || span.id !== "cupo" + c + g || byId(span.id) !== span) return;
  return { row, span, seats: parseSeats(label(span)) };
}

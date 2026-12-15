import { byId, label, shown } from "../portal/selectors";
export function enrolled(c: string) {
  const field = byId("grupo_" + c) as HTMLInputElement | null;
  const icon = byId("img" + c);
  if (!field || !icon) return true;
  return (
    !!field.value.trim() ||
    icon.classList.contains("ccmat") ||
    !!byId("divH" + c)?.querySelector(".cImgMatriculado") ||
    (/registered_nombre\.png/.test(icon.getAttribute("src") || "") &&
      !icon.classList.contains("imghide"))
  );
}
export function confirmed(c: string, g: string) {
  return (
    (byId("grupo_" + c) as HTMLInputElement | null)?.value === g &&
    byId("img" + c)?.classList.contains("ccmat") &&
    byId(c + "_" + g)?.classList.contains("cImgMatriculado")
  );
}
export function lost(messages: string[]) {
  return (
    messages.length > 0 &&
    messages.every((m) =>
      /^(?:el grupo (?:ya )?)?(?:sin cupo[s]?|no (?:hay|tiene|quedan) cupos?(?: disponibles?)?|cupos? agotados?|se agotaron los cupos)[.!]?$/i.test(
        m.trim(),
      ),
    )
  );
}
export function errors(c: string) {
  const dlg = byId("dialogError" + c);
  if (shown(dlg))
    return {
      dlg,
      messages: [...dlg.querySelectorAll(".cuerpoError li")].map(label),
    };
}

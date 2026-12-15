export const byId = (id: string) => document.getElementById(id);
export const shown = (el: Element | null): el is HTMLElement =>
  !!el?.getClientRects().length &&
  getComputedStyle(el).visibility === "visible";
export const label = (el: Element | null) => el?.textContent?.trim() || "";
export const visibleDialog = () =>
  [
    ...document.querySelectorAll(
      '.ui-dialog,[role="dialog"],.ui-widget-overlay,dialog[open]',
    ),
  ].some(shown);
/** Texto de los avisos del portal visibles (diálogos de jQuery UI). */
export const dialogText = () =>
  [
    ...document.querySelectorAll(
      '.ui-dialog,[role="dialog"],dialog[open]',
    ),
  ]
    .filter(shown)
    .map((d) => label(d).replace(/\s+/g, " "))
    .join(" · ")
    .slice(0, 400);
export const sessionLost = () =>
  !byId("tBodyCursos") ||
  /cerrado la sesión por inactividad|sesión (ha )?(expirado|expirada)|vuelva a ingresar al sitio/i.test(
    document.body.innerText,
  );

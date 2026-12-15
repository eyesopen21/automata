export type Option = { course: string; group: string };
export type Config = {
  options?: Option[];
  startAt?: number;
  course: string;
  group: string;
  auto: boolean;
  sound: boolean;
  retry: boolean;
  seconds: number;
  renewMinutes?: number;
};
export type Phase =
  | "Listo"
  | "Buscando"
  | "Consultando"
  | "Verificando"
  | "Pausado"
  | "Disponible"
  | "Matriculado"
  | "Detenido";
export type View = {
  phase: Phase;
  detail: string;
  count: number;
  renewAt?: number;
  renewed?: number;
  fresh?: boolean;
  last: number;
  elapsed: number;
  latency: number;
  log: string[];
  config?: Config;
  /** Cursos que el portal rechazó (requisitos, choques…), con su motivo. */
  rejected?: { course: string; reason: string }[];
  /** Curso y grupo que se está revisando ahora (de la lista). */
  current?: Option;
  locked: boolean;
};
export const defaults: Config = {
  course: "",
  group: "",
  auto: false,
  sound: true,
  retry: true,
  seconds: 10,
  renewMinutes: 5,
};
export const busy = (p: Phase) =>
  ["Buscando", "Consultando", "Verificando"].includes(p);
export type Command = {
  key?: string;
  action:
    | "choose"
    | "read"
    | "expand"
    | "start"
    | "pause"
    | "stop"
    | "unlock";
  course: string;
  config?: Config;
};
/** Medidas del portal para alinear el encabezado del panel lateral con el
 *  suyo: alto de ventana y de vista (outer/inner), borde inferior del
 *  encabezado azul y devicePixelRatio de la página. */
export type HeaderEdge = {
  outer: number;
  inner: number;
  bottom: number;
  dpr: number;
  /** Borde superior de la vista en pantalla, medido con el mouse
   *  (screenY − clientY). Exacto aunque Chrome deje márgenes alrededor. */
  top?: number;
};
export type Watch = Option & { seats: number | null };
export type Report = {
  view: View;
  /** Cupos actuales de cada curso/grupo de la lista. */
  watch: Watch[];
  /** Texto de un aviso del portal visible en la página. */
  notice?: string;
  header?: HeaderEdge;
  call?: { key: string; name: string; from: string; to: string; open: boolean };
  cita: string;
  available: Option[];
  courses: { id: string; name: string }[];
  groups: {
    id: string;
    site: string;
    status: string;
    seats: number | null;
    reserved: string;
  }[];
};

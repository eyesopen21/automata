import type { Config } from "../shared/types";
export function notify(cfg: Config, title: string, detail: string) {
  chrome.runtime
    .sendMessage({
      action: "notice",
      title,
      ok: title === "Matriculado",
      message: cfg.course + " · Grupo " + cfg.group + " — " + detail,
    })
    .catch(() => {});
  if (cfg.sound)
    new Audio(chrome.runtime.getURL("sounds/aviso.wav")).play().catch(() => {});
}

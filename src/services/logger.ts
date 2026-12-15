export function append(log: string[], line: string) {
  log.unshift(
    new Date().toLocaleTimeString("es-CR", { hour12: false }) + " · " + line,
  );
  log.length = Math.min(log.length, 60);
}

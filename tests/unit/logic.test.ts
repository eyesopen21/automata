import { it, expect } from "vitest";
import { parseSeats } from "../../src/portal/groups";
import { lost } from "../../src/engine/verifier";
import { append } from "../../src/services/logger";
it("no confunde un error con cero", () => {
  expect(parseSeats("0")).toBe(0);
  expect(parseSeats("21")).toBe(21);
  for (const n of ["", "-1", "?", "2/20"]) expect(parseSeats(n)).toBeNull();
});
it("solo permite reintentos por agotamiento inequívoco", () => {
  expect(lost(["Sin cupo"])).toBe(true);
  expect(lost(["No hay cupos disponibles."])).toBe(true);
  for (const a of [[], ["Sin cupo", "Choque"], ["Bloqueo"], ["cupo reservado"]])
    expect(lost(a)).toBe(false);
});
it("limita el historial", () => {
  const lines: string[] = [];
  for (let i = 0; i < 100; i++) append(lines, String(i));
  expect(lines).toHaveLength(60);
  expect(lines[0]).toMatch(/99$/);
});

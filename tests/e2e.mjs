import { chromium } from "playwright";
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { readFileSync } from "node:fs";
const dist = resolve("dist");
const url = "https://tec-appsext.itcr.ac.cr/Matricula/frmMatricula.aspx";
const fixture = readFileSync("tests/fixtures/portal.html", "utf8");
const ctx = await chromium.launchPersistentContext("", {
  channel: "chromium",
  executablePath: process.env.TEST_CHROME,
  headless: true,
  args: [
    "--disable-extensions-except=" + dist,
    "--load-extension=" + dist,
    "--disable-background-networking",
  ],
});
try {
  await ctx.route(/^https?:/, (r) =>
    r.request().url() === url
      ? r.fulfill({ contentType: "text/html", body: fixture })
      : r.abort(),
  );
  const sw =
    ctx.serviceWorkers()[0] ||
    (await ctx.waitForEvent("serviceworker", { timeout: 10000 }));
  const page = ctx.pages()[0];
  page.on("pageerror", (e) => console.error("page", e));
  await page.goto(url);
  const popup = await ctx.newPage();
  popup.on("console", (m) => console.log(m.text()));
  popup.on("pageerror", (e) => console.error("popup", e));
  await page.bringToFront();
  await popup.goto(
    new URL(sw.url()).origin.replace(
      /^null$/,
      "chrome-extension://" + new URL(sw.url()).host,
    ) + "/index.html",
  );
  popup.setDefaultTimeout(4500);
  await popup.waitForTimeout(600);
  await popup.locator("select").first().waitFor();
  await page.evaluate(() => {
    dialogConvocatorias.hidden = false;
  });
  await popup
    .getByRole("button", { name: "Seleccionar convocatoria activa" })
    .click();
  await page.waitForFunction(
    () => window.renewals === 1 && dialogConvocatorias.hidden,
  );
  assert.deepEqual(await page.evaluate(() => writes), []);
  console.log("OK selección inicial desde el panel");
  await popup.locator(".agregar select").first().waitFor();
  await popup.locator(".agregar select").nth(0).selectOption("IC7900");
  await popup
    .locator(".agregar select")
    .nth(1)
    .locator("option[value='50']")
    .waitFor({ state: "attached" });
  await popup.locator(".agregar select").nth(1).selectOption("50");
  await popup.getByRole("button", { name: "Agregar" }).click();
  await popup.locator(".lista li").filter({ hasText: "IC7900" }).waitFor();
  await popup.locator(".seg input").fill("10");
  await popup.getByLabel("Matrícula automática").check();
  await popup.getByText("Activar matrícula", { exact: false }).click();
  await popup.getByText(/^Sin cupos en IC7900\. Próxima consulta/).waitFor();
  // Panel lateral angosto: la acción principal se ve sin hacer scroll.
  await popup.setViewportSize({ width: 360, height: 860 });
  await popup.waitForTimeout(300);
  await popup.screenshot({ path: "../preview.png" });
  assert.ok(
    await popup.evaluate(
      () =>
        document.querySelector(".accion button").getBoundingClientRect()
          .bottom <= innerHeight,
    ),
  );
  await popup.close();
  const read = (action = "read", config) =>
    sw.evaluate(
      async ({ action, config }) => {
        const [tab] = await chrome.tabs.query({
          active: true,
          currentWindow: true,
        });
        return (
          await chrome.tabs.sendMessage(tab.id, {
            action,
            course: "IC7900",
            config,
          })
        ).view;
      },
      { action, config },
    );
  const wait = async (phase) => {
    for (let i = 0; i < 80; i++) {
      const s = await read();
      if (s.phase === phase) return s;
      await page.waitForTimeout(100);
    }
    throw Error(JSON.stringify(await read()));
  };
  const writes = () => page.evaluate(() => writes);
  assert.deepEqual(await writes(), []);
  await page.evaluate(() => (cupoIC790050.textContent = "1"));
  await wait("Matriculado");
  await page.evaluate(() => (cupoIC790050.textContent = "2"));
  assert.deepEqual(await writes(), ["50"]);
  console.log(
    "OK popup, grupo exacto, cero a uno con popup cerrado, sin duplicados",
  );
  const cfg = {
    course: "IC7900",
    group: "50",
    auto: true,
    seconds: 10,
    sound: false,
    retry: true,
  };
  async function setup(mode, prepare = () => {}, extra = {}) {
    await page.reload();
    await page.evaluate((m) => {
      divHIC7900.hidden = false;
      window.mode = m;
      seats = 1;
    }, mode);
    await page.evaluate(prepare);
    await page.waitForTimeout(160);
    await read("start", { ...cfg, ...extra });
  }
  for (const [name, prepare] of [
    ["inscrito", () => (grupo_IC7900.value = "49")],
    ["indicador", () => (imgIC7900.className = "ccmat")],
    ["imagen", () => IC7900_50.classList.add("cImgMatriculado")],
    ["cita cerrada", () => (grupo_IC7900.disabled = true)],
    [
      "reservado",
      () =>
        (IC7900_50.closest("tr").querySelector(".colHoReservado").textContent =
          "Sí"),
    ],
    ["sin control", () => IC7900_50.remove()],
    ["sesión", () => document.body.append("Sesión expirada")],
    ["grupo ajeno", () => (IC7900_50.id = "otro")],
  ]) {
    await setup("success", prepare);
    await wait("Pausado");
    assert.deepEqual(await writes(), []);
    console.log("OK", name);
  }
  await setup("success", undefined, { auto: false });
  await wait("Disponible");
  assert.deepEqual(await writes(), []);
  console.log("OK solo aviso");
  await setup("success");
  await wait("Matriculado");
  assert.deepEqual(await writes(), ["50"]);
  console.log("OK cupo inicial");
  for (const mode of ["dialog", "unknown"]) {
    await setup(mode);
    assert.equal((await wait("Pausado")).locked, true);
    await read("start", cfg);
    assert.deepEqual(await writes(), ["50"]);
    console.log("OK", mode);
  }
  await setup("clash");
  {
    // Rechazo claro (choque, requisito): no bloquea y muestra el motivo.
    const v = await wait("Pausado");
    assert.equal(v.locked, false);
    assert.match(v.detail, /Choque de horario/);
    assert.deepEqual(await writes(), ["50"]);
    console.log("OK rechazo claro sin bloqueo");
  }
  await setup("sede");
  {
    const v = await wait("Matriculado");
    assert.deepEqual(await writes(), ["50"]);
    assert.ok(v.log.some((l) => /otra sede/.test(l)));
    console.log("OK acepta curso en otra sede");
  }
  await setup("dialog");
  await wait("Pausado");
  await read("unlock");
  assert.equal((await read()).locked, false);
  console.log("OK desbloqueo manual");
  await setup("success", () => (seats = 0));
  await wait("Buscando");
  await read("pause");
  await page.evaluate(() => (cupoIC790050.textContent = "1"));
  assert.deepEqual(await writes(), []);
  await read("stop");
  await wait("Detenido");
  console.log("OK pausa y parada");
  await setup("success", () => (seats = 0));
  await wait("Buscando");
  const second = await ctx.newPage();
  await second.goto(url);
  await second.evaluate(() => {
    divHIC7900.hidden = false;
    seats = 1;
  });
  await second.waitForTimeout(250);
  await read("start", cfg);
  assert.match((await wait("Pausado")).detail, /otra pestaña/);
  assert.deepEqual(await second.evaluate(() => writes), []);
  await second.close();
  await page.bringToFront();
  await read("stop");
  console.log("OK bloqueo entre pestañas");
  await setup("lost");
  await wait("Buscando");
  await page.evaluate(() => (window.mode = "success"));
  await page.waitForTimeout(10200);
  await wait("Matriculado");
  assert.deepEqual(await writes(), ["50", "50"]);
  console.log("OK cupo perdido y recuperado");
  await setup("success", () => {}, { startAt: Date.now() + 3500 });
  assert.equal(await page.evaluate(() => calls), 0);
  await wait("Matriculado");
  assert.deepEqual(await writes(), ["50"]);
  console.log("OK hora programada");
  await setup(
    "success",
    () => {
      seats = 0;
      cupoupd_IC7900.onclick = () => {
        calls++;
        cupoIC790050.textContent = 0;
        cupoIC790049.textContent = 1;
      };
    },
    { options: [{ course: "IC7900", group: "49" }] },
  );
  await wait("Matriculado");
  assert.deepEqual(await writes(), ["49"]);
  assert.equal(await page.evaluate(() => calls), 1);
  console.log("OK varios grupos del mismo curso en una sola consulta");
  await setup(
    "success",
    () => {
      seats = 0;
      const first = document.getElementById("IC7900");
      first.insertAdjacentHTML(
        "afterend",
        first.outerHTML.replaceAll("IC7900", "MA1103"),
      );
      const parent = divHIC7900.parentElement;
      parent.insertAdjacentHTML(
        "beforeend",
        divHIC7900.outerHTML.replaceAll("IC7900", "MA1103"),
      );
      document.getElementById("cupoupd_MA1103").onclick = () => {
        document.getElementById("cupoMA110350").textContent = "2";
      };
      document.getElementById("MA1103_50").onclick = function () {
        writes.push("MA1103");
        this.classList.replace("cImgDesMatriculado", "cImgMatriculado");
        document.getElementById("grupo_MA1103").value = "50";
        document.getElementById("imgMA1103").className = "ccmat";
      };
    },
    { options: [{ course: "MA1103", group: "50" }] },
  );
  await page.waitForTimeout(10400);
  await wait("Matriculado");
  assert.deepEqual(await writes(), ["MA1103"]);
  console.log("OK otra materia y fin al primer éxito");
  // Requisito rechazado en el primer curso: sigue con el siguiente.
  await setup(
    "clash",
    () => {
      const first = document.getElementById("IC7900");
      first.insertAdjacentHTML(
        "afterend",
        first.outerHTML.replaceAll("IC7900", "CS4402"),
      );
      const parent = divHIC7900.parentElement;
      parent.insertAdjacentHTML(
        "beforeend",
        divHIC7900.outerHTML.replaceAll("IC7900", "CS4402"),
      );
      document.getElementById("cupoupd_CS4402").onclick = () => {
        document.getElementById("cupoCS440250").textContent = "3";
      };
      document.getElementById("CS4402_50").onclick = function () {
        writes.push("CS4402");
        this.classList.replace("cImgDesMatriculado", "cImgMatriculado");
        document.getElementById("grupo_CS4402").value = "50";
        document.getElementById("imgCS4402").className = "ccmat";
      };
    },
    { seconds: 1, options: [{ course: "CS4402", group: "50" }] },
  );
  {
    const v = await wait("Matriculado");
    assert.deepEqual(await writes(), ["50", "CS4402"]);
    assert.equal(v.rejected?.[0]?.course, "IC7900");
    assert.match(v.rejected[0].reason, /Choque de horario/);
    console.log("OK rechazo en un curso y matrícula en el siguiente");
  }
  await setup("timeout");
  await page.waitForTimeout(12400);
  assert.match((await wait("Buscando")).detail, /20 s/);
  assert.deepEqual(await writes(), []);
  console.log("OK espera progresiva");
  await setup(
    "success",
    () => {
      seats = 0;
    },
    { renewMinutes: 5 },
  );
  await page.waitForFunction(() => calls === 1);
  const activeView = await read();
  assert.ok(
    activeView.fresh &&
      activeView.renewAt - Date.now() > 290000 &&
      activeView.renewAt - Date.now() <= 300000,
  );
  await page.evaluate(() =>
    document.body.append("Se ha cerrado la sesión por inactividad"),
  );
  assert.equal((await wait("Pausado")).fresh, false);
  assert.deepEqual(await writes(), []);
  console.log("OK intervalo de 5 min y descarte del cupo al vencer sesión");
  await setup(
    "renew",
    () => {
      grupo_IC7900.disabled = true;
      seats = 0;
    },
    { renewMinutes: 1 },
  );
  await page.waitForTimeout(1000);
  assert.equal(await page.evaluate(() => renewals), 0);
  assert.deepEqual(await writes(), []);
  await page.waitForTimeout(59500);
  const done = await wait("Matriculado");
  assert.equal(await page.evaluate(() => renewals), 1);
  assert.ok(done.renewed);
  assert.deepEqual(await writes(), ["50"]);
  console.log(
    "OK renovación de convocatoria al minuto, selección y verificación",
  );
  await setup(
    "different",
    () => {
      grupo_IC7900.disabled = true;
      seats = 0;
    },
    { renewMinutes: 1 },
  );
  await page.waitForTimeout(60500);
  assert.match((await wait("Pausado")).detail, /convocatoria cambió/);
  assert.equal(await page.evaluate(() => renewals), 0);
  assert.deepEqual(await writes(), []);
  console.log("OK cambio de convocatoria sin selección automática");
} finally {
  await ctx.close();
}

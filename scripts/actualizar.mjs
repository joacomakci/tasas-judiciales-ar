/*
 * Actualización diaria. Uso:
 *   node scripts/actualizar.mjs                 # todo, BNA desde el último dato
 *   node scripts/actualizar.mjs --bna-desde 2024-01-01   # carga histórica del BNA
 *   node scripts/actualizar.mjs --solo bna,bapro,bcra
 */
import { mkdir } from "node:fs/promises";
import { bnaDelDia } from "./bna.mjs";
import { baproTodo } from "./bapro.mjs";
import { bcraTodo } from "./bcra.mjs";
import { CATALOGO } from "./catalogo.mjs";
import { fusionar, validar, leerJSON, escribirJSON } from "./util.mjs";

const args = process.argv.slice(2);
const arg = n => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined; };
const solo = (arg("--solo") || "bna,bapro,bcra").split(",");
const DIR = "data";
await mkdir(DIR, { recursive: true });

const META = CATALOGO;

const errores = [];
const ahora = new Date().toISOString();
async function guardar(id, filas, extra = {}) {
  await escribirJSON(`${DIR}/${id}.json`, { id, ...META[id], ...extra, actualizado: ahora, filas });
}

// ---------- BNA ----------
if (solo.includes("bna")) {
  try {
    const previo = await leerJSON(`${DIR}/activa_bna.json`, { filas: [] });
    const ultima = previo.filas.at(-1)?.fecha;
    let desde = arg("--bna-desde") || (ultima ? ultima : new Date(Date.now() - 10 * 864e5).toISOString().slice(0, 10));
    const d = new Date(desde + "T12:00:00Z"), hoy = new Date();
    const nuevas = [];
    let dias = 0, habiles = 0;
    const inicio = Date.now();
    const LIMITE_MIN = Number(arg("--bna-minutos") || 25); // el Boletín Oficial limita pedidos: se avanza por tramos
    for (; d <= hoy && dias < 800; d.setUTCDate(d.getUTCDate() + 1), dias++) {
      if (Date.now() - inicio > LIMITE_MIN * 60000) { console.log(`BNA: corte por tiempo en ${d.toISOString().slice(0, 10)}; sigue en la próxima corrida.`); break; }
      // Guardado parcial cada 20 días para no perder lo avanzado.
      if (dias && dias % 20 === 0 && nuevas.length) await guardar("activa_bna", validar(fusionar(previo.filas, nuevas), { min: 1, max: 300 }));
      if ([0, 6].includes(d.getUTCDay())) continue;
      // Cada aviso del BNA trae las tasas de los ~4 días hábiles anteriores: para ponerse al día alcanza con leer
      // uno de cada 3 días hábiles. Los últimos 5 días se leen todos.
      habiles++;
      if (hoy - d > 5 * 864e5 && habiles % 3 !== 1) continue;
      const f = d.toISOString().slice(0, 10).replace(/-/g, "");
      try { nuevas.push(...await bnaDelDia(f)); }
      catch (e) {
        // Se corta acá: la próxima corrida retoma desde el último dato y así no quedan huecos.
        console.log(`BO ${f}: ${e.message}. Se retoma en la próxima corrida.`);
        break;
      }
    }
    const filas = validar(fusionar(previo.filas, nuevas), { min: 1, max: 300 });
    if (!nuevas.length && !arg("--bna-desde")) console.log("BNA: sin avisos nuevos (puede ser feriado o aún no publicado)");
    await guardar("activa_bna", filas);
    console.log(`BNA: ${nuevas.length} filas leídas, ${filas.length} en la serie`);
  } catch (e) { errores.push("BNA: " + e.message); }
}

// ---------- Banco Provincia ----------
if (solo.includes("bapro")) {
  try {
    const { filas } = await baproTodo();
    for (const id of Object.keys(filas)) {
      const previo = await leerJSON(`${DIR}/${id}.json`, { filas: [] });
      if (!filas[id].length) { errores.push(`${id}: el PDF no trajo filas; no se publicó. Revisar formato.`); continue; }
      const nuevas = validar(fusionar(previo.filas, filas[id]), { min: 0.01, max: 300 });
      await guardar(id, nuevas);
    }
  } catch (e) { errores.push("Banco Provincia: " + e.message); }
}

// ---------- BCRA ----------
if (solo.includes("bcra")) {
  try {
    const series = await bcraTodo();
    for (const [id, s] of Object.entries(series)) {
      if (s.filas.length) await guardar(id, s.filas, { idVariable: s.idVariable, descripcion: s.descripcion });
    }
  } catch (e) { errores.push("BCRA: " + e.message); }
}

// ---------- Planilla diaria del BCRA (tasa pasiva Ley 27.802) ----------
if (solo.includes("bcra")) {
  try {
    const { execFile } = await import("node:child_process");
    const { promisify } = await import("node:util");
    const { writeFile: wf, mkdtemp } = await import("node:fs/promises");
    const { tmpdir } = await import("node:os");
    const { get } = await import("./util.mjs");
    const dir = await mkdtemp(tmpdir() + "/bcraxls-");
    await wf(dir + "/diar_ind.xls", await get("https://www.bcra.gob.ar/archivos/PDFs/PublicacionesEstadisticas/diar_ind.xls", { tipo: "buffer" }));
    const { stdout } = await promisify(execFile)("python3", ["scripts/bcra_xls.py", dir + "/diar_ind.xls"], { maxBuffer: 100 * 1024 * 1024 });
    const { series } = JSON.parse(stdout);
    const l = series.pasiva_l27802 || [];
    if (l.length < 1000) throw new Error(`la planilla trajo ${l.length} valores de la tasa Ley 27.802`);
    await guardar("pasiva_l27802", l);
    console.log(`BCRA planilla: pasiva_l27802 ${l.length} valores (último ${JSON.stringify(l.at(-1))})`);
  } catch (e) { errores.push("BCRA planilla: " + e.message); }
}

// ---------- índice ----------
const indice = { version: 1, actualizado: ahora, series: {} };
for (const id of Object.keys(META)) {
  const s = await leerJSON(`${DIR}/${id}.json`, null);
  if (s && s.filas.length) indice.series[id] = { ...META[id], n: s.filas.length,
    desde: s.filas[0].fecha, hasta: s.filas.at(-1).fecha, actualizado: s.actualizado };
}
await escribirJSON(`${DIR}/index.json`, indice);

if (errores.length) { console.error("ERRORES:\n- " + errores.join("\n- ")); process.exit(1); }
console.log("Listo.");

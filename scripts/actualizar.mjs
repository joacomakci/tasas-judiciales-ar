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
import { fusionar, validar, leerJSON, escribirJSON } from "./util.mjs";

const args = process.argv.slice(2);
const arg = n => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined; };
const solo = (arg("--solo") || "bna,bapro,bcra").split(",");
const DIR = "data";
await mkdir(DIR, { recursive: true });

const META = {
  activa_bna: { nombre: "Tasa activa BNA cartera general, TNA vencida 30 días", tipo: "tna", fuente: "Boletín Oficial, avisos del Banco de la Nación Argentina" },
  bapro_activa: { nombre: "Banco Provincia, tasa de descuento 30 días (TNAV)", tipo: "tna", fuente: "Banco Provincia, PDF tasas de uso judicial" },
  bapro_pasiva: { nombre: "Banco Provincia, tasa pasiva más alta plazo fijo digital (BIP) 30 días (TNAV)", tipo: "tna", fuente: "Banco Provincia, PDF tasas de uso judicial, B - Cuadro V" },
  bapro_pf_tradicional: { nombre: "Banco Provincia, plazo fijo tradicional 30 días, personas humanas (TNAV)", tipo: "tna", fuente: "Banco Provincia, PDF tasas de uso judicial, B - Cuadro I" },
  pasiva_bcra: { nombre: "Tasa pasiva BCRA uso de la justicia (Com. P 14290)", tipo: "pctsum", fuente: "API BCRA" },
  tim: { nombre: "TIM BCRA (Res. 1/2026)", tipo: "acum100", fuente: "API BCRA" },
  plazo_fijo_bcra: { nombre: "Plazo fijo 30 días, promedio sistema", tipo: "tna", fuente: "API BCRA" },
  badlar: { nombre: "BADLAR bancos privados", tipo: "tna", fuente: "API BCRA" },
  cer: { nombre: "CER", tipo: "ratio", fuente: "API BCRA" },
};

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
    let dias = 0;
    for (; d <= hoy && dias < 800; d.setUTCDate(d.getUTCDate() + 1), dias++) {
      if ([0, 6].includes(d.getUTCDay())) continue;
      const f = d.toISOString().slice(0, 10).replace(/-/g, "");
      try { nuevas.push(...await bnaDelDia(f)); } catch (e) { console.log(`BO ${f}: ${e.message}`); }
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

// ---------- índice ----------
const indice = { actualizado: ahora, series: {} };
for (const id of Object.keys(META)) {
  const s = await leerJSON(`${DIR}/${id}.json`, null);
  if (s && s.filas.length) indice.series[id] = { nombre: s.nombre, tipo: s.tipo, fuente: s.fuente, n: s.filas.length,
    desde: s.filas[0].fecha, hasta: s.filas.at(-1).fecha, actualizado: s.actualizado };
}
await escribirJSON(`${DIR}/index.json`, indice);

if (errores.length) { console.error("ERRORES:\n- " + errores.join("\n- ")); process.exit(1); }
console.log("Listo.");

/* Series de la API pública de Estadísticas del BCRA (mismo criterio de búsqueda que la extensión). */
import { get } from "./util.mjs";

const BASES = ["https://api.bcra.gob.ar/estadisticas/v4.0/monetarias", "https://api.bcra.gob.ar/estadisticas/v3.0/monetarias"];

export const SERIES = {
  pasiva_bcra: { buscar: [/justicia/i, /14\.?290/], idRespaldo: 43 },
  tim: { buscar: [/moratori/i] },
  plazo_fijo_bcra: { buscar: [/dep[oó]sitos? a 30 d[ií]as|plazo fijo/i], evitar: [/badlar|tm20|mayorista/i], idRespaldo: 12 },
  badlar: { buscar: [/badlar/i, /privad/i], idRespaldo: 7 },
  cer: { buscar: [/\bCER\b|coeficiente de estabilizaci/i], evitar: [/variaci/i], idRespaldo: 30 },
};

export function elegir(vars, def) {
  const ok = vars.filter(v => def.buscar.every(rx => rx.test(v.descripcion)) && !(def.evitar || []).some(rx => rx.test(v.descripcion)));
  if (ok.length) return ok[0];
  return def.idRespaldo ? (vars.find(v => v.id === def.idRespaldo) || null) : null;
}
const filasDe = j => { const r = j.results || []; return r.length && Array.isArray(r[0].detalle) ? r.flatMap(x => x.detalle) : r; };

export async function bcraTodo(log = console.log) {
  let base, vars;
  for (const b of BASES) {
    try { const j = await get(b, { tipo: "json" }); vars = (j.results || []).map(x => ({ id: x.idVariable, descripcion: x.descripcion || "" })); if (vars.length) { base = b; break; } }
    catch (e) { log(`  ${b}: ${e.message}`); }
  }
  if (!base) throw new Error("No se pudo leer la API del BCRA");
  const out = {};
  for (const [id, def] of Object.entries(SERIES)) {
    const v = elegir(vars, def);
    if (!v) { log(`  ${id}: no figura en la API`); continue; }
    const filas = [];
    const hoy = new Date().toISOString().slice(0, 10);
    for (let y = 1991; y <= +hoy.slice(0, 4); y += 5) {
      let offset = 0;
      while (true) {
        const j = await get(`${base}/${v.id}?desde=${y}-01-01&hasta=${y + 4}-12-31&limit=3000&offset=${offset}`, { tipo: "json" });
        const f = filasDe(j); filas.push(...f);
        if (f.length < 3000) break; offset += 3000;
      }
    }
    out[id] = { idVariable: v.id, descripcion: v.descripcion,
      filas: filas.map(r => ({ fecha: String(r.fecha).slice(0, 10), valor: Number(r.valor) })).sort((a, b) => a.fecha < b.fecha ? -1 : 1) };
    log(`  ${id}: variable ${v.id} «${v.descripcion}», ${filas.length} valores`);
  }
  return out;
}

/*
 * Tasa activa del Banco de la Nación Argentina (cartera general, préstamos, nominal anual vencida a 30 días).
 * Fuente: avisos diarios del BNA en la Primera Sección del Boletín Oficial (decreto 13.477/56).
 * Cada aviso trae una tabla "Tasa vencida" con filas "dd/mm/aaaa al dd/mm/aaaa | 30 | 60 | ... ".
 */
import { get, htmlATexto, isoDeAR, numAR } from "./util.mjs";

const BO = "https://www.boletinoficial.gob.ar";

/** Extrae las filas {fecha, valor} de la tabla "vencida" (columna 30 días) del texto de un aviso. */
export function parsearAvisoBNA(texto) {
  if (!/cartera general/i.test(texto)) return [];
  // Tomamos desde el título de la tabla vencida hasta el próximo título conocido.
  const i = texto.search(/tasa\s+(nominal\s+anual\s+)?vencida/i);
  if (i < 0) return [];
  let bloque = texto.slice(i);
  const fin = bloque.slice(12).search(/tasa\s+adelantada|descuento|caución|TEA\s+adelantada/i);
  if (fin > 0) bloque = bloque.slice(0, fin + 12);
  const filas = [];
  const rx = /(\d{1,2}\/\d{1,2}\/\d{4})\s*(?:\|\s*)?al\s*(?:\|\s*)?(\d{1,2}\/\d{1,2}\/\d{4})[\s|]+(\d{1,3},\d{1,4})/gi;
  let m;
  while ((m = rx.exec(bloque))) {
    const fecha = isoDeAR(m[1]), valor = numAR(m[3]);
    if (fecha && valor != null) filas.push({ fecha, valor });
  }
  return filas;
}

/** Links a avisos del BNA en la sección primera de una fecha (aaaammdd). */
export function linksBNA(htmlSeccion) {
  const out = new Set();
  // Buscamos cada link a un aviso y miramos el texto cercano para ver si es del Banco Nación.
  const rx = /href="(\/detalleAviso\/primera\/\d+\/\d{8})[^"]*"([\s\S]{0,4000}?)<\/a>/gi;
  let m;
  while ((m = rx.exec(htmlSeccion))) {
    if (/BANCO\s+DE\s+LA\s+NACI(Ó|O|&Oacute;)N\s+ARGENTINA/i.test(m[2])) out.add(m[1]);
  }
  return [...out];
}

export async function bnaDelDia(aaaammdd, log = console.log) {
  const html = await get(`${BO}/seccion/primera/${aaaammdd}`);
  const links = linksBNA(html);
  log(`BO ${aaaammdd}: ${links.length} avisos del BNA`);
  const filas = [];
  for (const l of links) {
    const t = htmlATexto(await get(BO + l));
    const f = parsearAvisoBNA(t);
    if (f.length) log(`  ${l}: ${f.length} filas de tasa vencida`);
    filas.push(...f);
  }
  return filas;
}

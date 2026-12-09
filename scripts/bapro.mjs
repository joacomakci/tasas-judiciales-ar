/*
 * Banco de la Provincia de Buenos Aires: PDF "Tasas de uso judicial e históricas de consulta frecuente".
 * Trae el historial completo, así que cada corrida reemplaza la serie entera.
 * Se convierte con `pdftotext -layout` (poppler-utils) y se leen los cuadros por título.
 *
 * ATENCIÓN: el formato del PDF puede cambiar. Si un cuadro no se encuentra o da valores raros,
 * la corrida falla sin pisar los datos publicados (y GitHub avisa por mail).
 */
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { writeFile, mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { get, isoDeAR, numAR } from "./util.mjs";

const URL_PDF = "https://www.bancoprovincia.com.ar/CDN/Get/tasas_frecuentes";

export const CUADROS = {
  // id de la tasa en la extensión → cómo reconocer el título del cuadro en el PDF
  bapro_activa: /descuento.{0,40}30\s*d[ií]as/i,
  bapro_pasiva: /plazo\s+fijo.{0,60}30\s*d[ií]as/i,
};

/**
 * Busca el cuadro cuyo título cumple rxTitulo y devuelve las filas {fecha, valor}:
 * en cada línea, la primera fecha y el primer porcentaje (columna de pesos / tasa general).
 * Termina en el próximo título "Cuadro" o tras 400 líneas.
 */
export function extraerCuadro(texto, rxTitulo) {
  const lineas = texto.split(/\r?\n/);
  const ini = lineas.findIndex(l => rxTitulo.test(l));
  if (ini < 0) return [];
  const filas = [];
  for (let k = ini + 1; k < Math.min(lineas.length, ini + 400); k++) {
    const l = lineas[k];
    if (/^\s*[AB]\s*-\s*Cuadro/i.test(l) || (k > ini + 3 && /cuadro\s+[IVX]+/i.test(l))) break;
    const f = /(\d{1,2}\/\d{1,2}\/\d{4})/.exec(l);
    const v = /(\d{1,3},\d{1,4})\s*%/.exec(l);
    if (!f || !v) continue;
    const fecha = isoDeAR(f[1]), valor = numAR(v[1]);
    if (fecha && valor != null) filas.push({ fecha, valor });
  }
  return filas.sort((a, b) => a.fecha < b.fecha ? -1 : 1);
}

export async function baproTodo(log = console.log) {
  const pdf = await get(URL_PDF, { tipo: "buffer" });
  const dir = await mkdtemp(join(tmpdir(), "bapro-"));
  const ruta = join(dir, "tasas.pdf");
  await writeFile(ruta, pdf);
  const { stdout } = await promisify(execFile)("pdftotext", ["-layout", ruta, "-"], { maxBuffer: 50 * 1024 * 1024 });
  const corte = /Actualizado al\s+(\d{1,2}\/\d{1,2}\/\d{4})/i.exec(stdout);
  log(`Banco Provincia: PDF de ${pdf.length} bytes, actualizado al ${corte ? corte[1] : "?"}`);
  const out = {};
  for (const [id, rx] of Object.entries(CUADROS)) {
    out[id] = extraerCuadro(stdout, rx);
    log(`  ${id}: ${out[id].length} filas` + (out[id].length ? ` (última ${JSON.stringify(out[id].at(-1))})` : ""));
  }
  return { filas: out, texto: stdout };
}

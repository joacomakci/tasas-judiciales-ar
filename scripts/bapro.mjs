/*
 * Banco de la Provincia de Buenos Aires: PDF "Tasas de uso judicial e históricas de consulta frecuente".
 * Trae el historial del año en curso; cada corrida se fusiona con la serie ya publicada.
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
  // id de la tasa en la extensión → título del cuadro en el PDF y qué columna tomar.
  // Activa: "A - Cuadro II - Tasas activas de descuento a 30 días en pesos" (única columna).
  bapro_activa: { titulo: /^\s*A\s*-\s*Cuadro\s+II\s*-.*descuento\s+a\s+30/i, modo: "primero" },
  // Pasiva: "B - Cuadro V - Plazo Fijo Digital a 30 días" (BIP). Doctrina SCBA: la tasa pasiva MÁS ALTA → máximo de la fila.
  bapro_pasiva: { titulo: /^\s*B\s*-\s*Cuadro\s+V\s*-\s*Plazo\s+Fijo\s+Digital\s+a\s+30/i, modo: "max" },
  // Plazo fijo tradicional 30 días, personas humanas (primera columna).
  bapro_pf_tradicional: { titulo: /^\s*B\s*-\s*Cuadro\s+I\s*-\s*Dep[oó]sitos\s+a\s+plazo\s+fijo\s+30/i, modo: "primero" },
};

/**
 * Busca el cuadro cuyo título cumple rxTitulo y devuelve las filas {fecha, valor}:
 * en cada línea, la primera fecha y el primer porcentaje (columna de pesos / tasa general).
 * Termina en el próximo título "Cuadro" o tras 400 líneas.
 */
export function extraerCuadro(texto, cuadro) {
  const { titulo, modo = "primero" } = cuadro;
  const lineas = texto.split(/\r?\n/);
  const filas = [];
  // El cuadro puede seguir en varias páginas: se leen todos los bloques con ese título.
  lineas.forEach((l, ini) => {
    if (!titulo.test(l)) return;
    for (let k = ini + 1; k < Math.min(lineas.length, ini + 400); k++) {
      const x = lineas[k];
      if (/^\s*[AB]\s*-\s*Cuadro/i.test(x) || /Actualizado al/i.test(x)) break;
      const f = /(\d{1,2}\/\d{1,2}\/\d{4})/.exec(x);
      const vs = [...x.matchAll(/(\d{1,3},\d{1,4})\s*%/g)].map(m => numAR(m[1])).filter(v => v != null);
      if (!f || !vs.length) continue;
      const fecha = isoDeAR(f[1]);
      const valor = modo === "max" ? Math.max(...vs) : vs[0];
      if (fecha) filas.push({ fecha, valor });
    }
  });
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

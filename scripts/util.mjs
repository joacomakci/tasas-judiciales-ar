import { readFile, writeFile } from "node:fs/promises";

export const UA = "tasas-judiciales-ar/0.1 (+https://github.com)";

const dormir = ms => new Promise(s => setTimeout(s, ms));
const ultimoPorHost = new Map();

/** GET con pausa mínima por sitio (para no saturar al Boletín Oficial) y reintentos ante 429/5xx. */
export async function get(url, { tipo = "text", intentos = 5, pausa = 1500 } = {}) {
  const host = new URL(url).host;
  let err;
  for (let i = 0; i < intentos; i++) {
    const espera = (ultimoPorHost.get(host) || 0) + pausa - Date.now();
    if (espera > 0) await dormir(espera);
    ultimoPorHost.set(host, Date.now());
    try {
      const r = await fetch(url, { headers: { "User-Agent": UA, Accept: "*/*" }, signal: AbortSignal.timeout(60000) });
      if (r.status === 429 || r.status >= 500) {
        const ra = Number(r.headers.get("retry-after"));
        err = new Error(`HTTP ${r.status} en ${url}`);
        await dormir((ra > 0 ? ra : 20 * (i + 1)) * 1000);
        continue;
      }
      if (!r.ok) throw new Error(`HTTP ${r.status} en ${url}`);
      return tipo === "buffer" ? Buffer.from(await r.arrayBuffer()) : tipo === "json" ? r.json() : r.text();
    } catch (e) { err = e; await dormir(3000 * (i + 1)); }
  }
  throw err;
}

/** dd/mm/aaaa (o d/m/aaaa) → aaaa-mm-dd; null si es inválida */
export function isoDeAR(s) {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(String(s).trim());
  if (!m) return null;
  const [d, mo, y] = [+m[1], +m[2], +m[3]];
  if (y < 1990 || y > 2100 || mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  return `${y}-${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

/** "26,55" / "26,55%" / "1.234,5" → número */
export function numAR(s) {
  const t = String(s).replace(/%/g, "").trim().replace(/\./g, "").replace(",", ".");
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

export function htmlATexto(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<\/(td|th)>/gi, " | ").replace(/<\/(tr|p|div|br|li|h\d)>|<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ").replace(/&aacute;/g, "á").replace(/&eacute;/g, "é").replace(/&iacute;/g, "í")
    .replace(/&oacute;/g, "ó").replace(/&uacute;/g, "ú").replace(/&ntilde;/g, "ñ").replace(/&Oacute;/g, "Ó")
    .replace(/&amp;/g, "&").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n))
    .replace(/[ \t]+/g, " ").replace(/\n\s*\n+/g, "\n");
}

/** Une filas nuevas con las existentes (por fecha; las nuevas pisan), ordena y quita repeticiones consecutivas iguales. */
export function fusionar(existentes, nuevas) {
  const m = new Map(existentes.map(f => [f.fecha, f.valor]));
  for (const f of nuevas) m.set(f.fecha, f.valor);
  const orden = [...m.entries()].sort((a, b) => a[0] < b[0] ? -1 : 1);
  const out = [];
  for (const [fecha, valor] of orden) {
    if (out.length && out[out.length - 1].valor === valor) continue; // tabla escalonada: solo cambios
    out.push({ fecha, valor });
  }
  return out;
}

/** Controles de sentido común antes de publicar. */
export function validar(filas, { min = 0, max = 400 } = {}) {
  for (const f of filas) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(f.fecha)) throw new Error("Fecha inválida: " + f.fecha);
    if (!(f.valor >= min && f.valor <= max)) throw new Error(`Valor fuera de rango ${f.valor} (${f.fecha})`);
  }
  return filas;
}

export async function leerJSON(ruta, defecto) {
  try { return JSON.parse(await readFile(ruta, "utf8")); } catch { return defecto; }
}
export async function escribirJSON(ruta, obj) {
  await writeFile(ruta, JSON.stringify(obj, null, 1) + "\n");
}

import test from "node:test";
import assert from "node:assert";
import { readFileSync } from "node:fs";
import { parsearAvisoBNA, linksBNA } from "../scripts/bna.mjs";

// Texto tal como queda el aviso del 02/12/2026 (N° 90549/26) después de quitar el HTML.
const AVISO = `BANCO DE LA NACIÓN ARGENTINA
De acuerdo al decreto 13.477/56 ... TASA ACTIVA CARTERA GENERAL (PRÉSTAMOS)
TASA ADELANTADA | 30 | 60 | 90 | 120 | 150 | 180 | TEA ADELANTADA | EM ADELANTADA
Desde el 26/11/2026 al 27/11/2026 | 25,98 | 25,70 | 25,43 | 25,16 | 24,89 | 24,63 | 23,10% | 2,135%
Desde el 01/12/2026 al 02/12/2026 | 26,05 | 25,77 | 25,50 | 25,23 | 24,96 | 24,70 | 23,15% | 2,141%
TASA VENCIDA | 30 | 60 | 90 | 120 | 150 | 180 | TEA VENCIDA | EM VENCIDA
Desde el 26/11/2026 al 27/11/2026 | 26,55 | 26,84 | 27,13 | 27,43 | 27,73 | 28,04 | 30,03% | 2,182%
Desde el 27/11/2026 al 30/11/2026 | 27,15 | 27,45 | 27,75 | 28,07 | 28,38 | 28,70 | 30,79% | 2,231%
Desde el 30/11/2026 al 01/12/2026 | 27,00 | 27,30 | 27,60 | 27,91 | 28,22 | 28,54 | 30,61% | 2,219%
Desde el 01/12/2026 al 02/12/2026 | 26,63 | 26,91 | 27,21 | 27,51 | 27,81 | 28,12 | 30,13% | 2,188%
Tasas de descuento de documentos vigentes desde el 18/11/2026 ...`;

test("parsea la tabla vencida, columna 30 días", () => {
  assert.deepStrictEqual(parsearAvisoBNA(AVISO), [
    { fecha: "2026-11-26", valor: 26.55 }, { fecha: "2026-11-27", valor: 27.15 },
    { fecha: "2026-11-30", valor: 27.0 }, { fecha: "2026-12-01", valor: 26.63 },
  ]);
});
test("ignora avisos del BNA que no son de tasas", () => {
  assert.deepStrictEqual(parsearAvisoBNA("BANCO DE LA NACIÓN ARGENTINA licitación pública 12/2026"), []);
});
test("encuentra links del BNA en la sección", () => {
  const html = `<a href="/detalleAviso/primera/351253/20261202?x=1"><p>BANCO DE LA NACIÓN ARGENTINA</p></a>
                <a href="/detalleAviso/primera/351254/20261202"><p>MINISTERIO DE ECONOMÍA</p></a>`;
  assert.deepStrictEqual(linksBNA(html), ["/detalleAviso/primera/351253/20261202"]);
});

test("aviso real del 02/12/2026 (texto extraído del HTML del Boletín Oficial)", () => {
  const t = readFileSync(new URL("./fixtures/bna_aviso_2026-12-02.txt", import.meta.url), "utf8");
  assert.deepStrictEqual(parsearAvisoBNA(t), [
    { fecha: "2026-11-26", valor: 26.55 }, { fecha: "2026-11-27", valor: 27.15 },
    { fecha: "2026-11-30", valor: 27.0 }, { fecha: "2026-12-01", valor: 26.63 },
  ]);
});
test("link real del BNA en la sección (con espacios y saltos dentro del <a>)", () => {
  const html = `<a href="/detalleAviso/primera/351253/20261202" onclick="sendDetalleEvent('Visto', 'x');">` + " ".repeat(1500) +
    `<div class="linea-aviso"><p class="item">BANCO DE LA NACIÓN ARGENTINA </p></div></a>`;
  assert.deepStrictEqual(linksBNA(html), ["/detalleAviso/primera/351253/20261202"]);
});

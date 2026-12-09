import test from "node:test";
import assert from "node:assert";
import { readFileSync } from "node:fs";
import { extraerCuadro, CUADROS } from "../scripts/bapro.mjs";

// Extracto real de `pdftotext -layout` del PDF del Banco Provincia actualizado al 4/12/2026.
const TXT = readFileSync(new URL("./fixtures/bapro_2026-12-04.txt", import.meta.url), "utf8");

test("descuento 30 días (A - Cuadro II)", () => {
  const f = extraerCuadro(TXT, CUADROS.bapro_activa);
  assert.equal(f.length, 7);
  assert.deepStrictEqual(f[0], { fecha: "2026-01-01", valor: 42 });
  assert.deepStrictEqual(f.at(-1), { fecha: "2026-11-24", valor: 39 });
});
test("pasiva más alta plazo fijo digital (B - Cuadro V)", () => {
  const f = extraerCuadro(TXT, CUADROS.bapro_pasiva);
  assert.deepStrictEqual(f[0], { fecha: "2026-01-09", valor: 25.5 });
  assert.deepStrictEqual(f.at(-1), { fecha: "2026-09-04", valor: 22 });
  assert.equal(f.length, 8);
});
test("plazo fijo tradicional personas humanas (B - Cuadro I)", () => {
  const f = extraerCuadro(TXT, CUADROS.bapro_pf_tradicional);
  assert.equal(f.length, 10);
  assert.deepStrictEqual(f.at(-1), { fecha: "2026-09-04", valor: 20 });
});

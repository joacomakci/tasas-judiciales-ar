import test from "node:test";
import assert from "node:assert";
import { extraerCuadro, CUADROS } from "../scripts/bapro.mjs";

const TXT = `TASAS DE USO JUDICIAL E HISTÓRICAS DE CONSULTA FRECUENTE
A - Cuadro I  Tasa de descuento a 30 días en pesos (TNAV)
   Vigencia desde        Tasa
   26/8/2026             35,00%
   24/11/2026            39,00%
A - Cuadro II Descubierto en cuenta corriente
   1/12/2026             57,00%
B - Cuadro I  Plazo fijo a 30 días en pesos (TNAV)
   30/4/2026             18,50%
   4/9/2026              21,00%
B - Cuadro II Plazo fijo en dólares
   4/9/2026               1,25%
Actualizado al 4/12/2026 1 de 17`;

test("lee el cuadro de descuento 30 días", () => {
  assert.deepStrictEqual(extraerCuadro(TXT, CUADROS.bapro_activa), [{ fecha: "2026-08-26", valor: 35 }, { fecha: "2026-11-24", valor: 39 }]);
});
test("lee el cuadro de plazo fijo 30 días en pesos", () => {
  assert.deepStrictEqual(extraerCuadro(TXT, CUADROS.bapro_pasiva), [{ fecha: "2026-04-30", valor: 18.5 }, { fecha: "2026-09-04", valor: 21 }]);
});

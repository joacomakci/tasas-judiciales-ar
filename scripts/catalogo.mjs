/*
 * Catálogo de series publicadas. Para sumar un banco o provincia:
 *   1. Escribir un lector en scripts/ (ver bna.mjs o bapro.mjs) que devuelva [{ fecha: "aaaa-mm-dd", valor }].
 *   2. Agregar aquí una entrada con su id, nombre, banco, jurisdicción y tipo.
 *   3. Llamarlo desde actualizar.mjs.
 * La extensión lee este catálogo desde data/index.json y muestra las tasas nuevas sin necesidad de actualizarla.
 *
 * tipo: "tna" (tabla escalonada de TNA %), "pctsum" (índice acumulado en %), "ratio" (índice, p. ej. CER),
 *       "acum100" (serie encadenada en % acumulado, p. ej. TIM).
 */
export const CATALOGO = {
  activa_bna: { nombre: "Tasa activa BNA cartera general (TNA vencida 30 días)", banco: "Banco de la Nación Argentina", jurisdiccion: "Nacional", tipo: "tna",
    fuente: "Boletín Oficial, avisos diarios del BNA" },
  bapro_activa: { nombre: "Banco Provincia, descuento 30 días (TNAV)", banco: "Banco de la Provincia de Buenos Aires", jurisdiccion: "Buenos Aires", tipo: "tna",
    fuente: "Banco Provincia, PDF tasas de uso judicial, A - Cuadro II" },
  bapro_pasiva: { nombre: "Banco Provincia, pasiva más alta plazo fijo digital BIP 30 días (TNAV)", banco: "Banco de la Provincia de Buenos Aires", jurisdiccion: "Buenos Aires", tipo: "tna",
    fuente: "Banco Provincia, PDF tasas de uso judicial, B - Cuadro V" },
  bapro_pf_tradicional: { nombre: "Banco Provincia, plazo fijo tradicional 30 días (TNAV)", banco: "Banco de la Provincia de Buenos Aires", jurisdiccion: "Buenos Aires", tipo: "tna",
    fuente: "Banco Provincia, PDF tasas de uso judicial, B - Cuadro I" },
  pasiva_bcra: { nombre: "Tasa pasiva BCRA uso de la justicia (Com. P 14290)", banco: "BCRA", jurisdiccion: "Nacional", tipo: "acum100", fuente: "API BCRA" },
  pasiva_l27802: { nombre: "Tasa pasiva Ley 27.802, art. 55 (a) (juicios laborales)", banco: "BCRA", jurisdiccion: "Laboral (Ley 27.802)", tipo: "acum100",
    fuente: "BCRA, planilla diar_ind.xls" },
  tim: { nombre: "TIM BCRA (Res. 1/2026)", banco: "BCRA", jurisdiccion: "Nacional", tipo: "acum100", fuente: "API BCRA" },
  plazo_fijo_bcra: { nombre: "Plazo fijo 30 días, promedio del sistema", banco: "BCRA", jurisdiccion: "Nacional", tipo: "tna", fuente: "API BCRA" },
  badlar: { nombre: "BADLAR bancos privados", banco: "BCRA", jurisdiccion: "Nacional", tipo: "tna", fuente: "API BCRA" },
  cer: { nombre: "CER", banco: "BCRA", jurisdiccion: "Nacional", tipo: "ratio", fuente: "API BCRA" },
};

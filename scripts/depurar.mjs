/* Guarda en debug/ lo que devuelven las fuentes, para ajustar los lectores. */
import { mkdir, writeFile } from "node:fs/promises";
import { get } from "./util.mjs";
await mkdir("debug", { recursive: true });
await writeFile("debug/diar_ind.xls", await get("https://www.bcra.gob.ar/archivos/PDFs/PublicacionesEstadisticas/diar_ind.xls", { tipo: "buffer" }));
console.log("ok");

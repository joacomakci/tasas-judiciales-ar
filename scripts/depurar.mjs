/* Guarda en debug/ lo que devuelven las fuentes, para ajustar los lectores. */
import { mkdir, writeFile } from "node:fs/promises";
import { get } from "./util.mjs";
import { baproTodo } from "./bapro.mjs";
await mkdir("debug", { recursive: true });
const fecha = process.argv[2] || "20261202";
const s = await get(`https://www.boletinoficial.gob.ar/seccion/primera/${fecha}`);
await writeFile("debug/bo_seccion.html", s);
await writeFile("debug/bo_aviso.html", await get("https://www.boletinoficial.gob.ar/detalleAviso/primera/351253/20261202"));
const { texto } = await baproTodo();
await writeFile("debug/bapro.txt", texto);
const j = await get("https://api.bcra.gob.ar/estadisticas/v4.0/monetarias", { tipo: "json" }).catch(() => get("https://api.bcra.gob.ar/estadisticas/v3.0/monetarias", { tipo: "json" }));
await writeFile("debug/bcra_vars.json", JSON.stringify(j, null, 1));
console.log("ok");

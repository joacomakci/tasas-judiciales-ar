# Tasas judiciales AR

Tarea diaria (GitHub Actions) que junta las tasas de interés que se usan en liquidaciones judiciales y las publica como JSON en `data/`, para que la extensión **Calculadora de Intereses Judiciales** las descargue sola.

| Archivo | Tasa | Fuente |
|---|---|---|
| `activa_bna.json` | Tasa activa BNA cartera general, TNA vencida 30 días | Avisos diarios del BNA en el Boletín Oficial |
| `bapro_pasiva.json` | Banco Provincia, plazo fijo 30 días en pesos | PDF «Tasas de uso judicial» del Banco Provincia |
| `bapro_activa.json` | Banco Provincia, descuento 30 días | Mismo PDF |
| `pasiva_bcra.json`, `tim.json`, `cer.json`, `badlar.json`, `plazo_fijo_bcra.json` | Series del BCRA | API de Estadísticas del BCRA |
| `index.json` | Resumen: cantidad de datos, primera y última fecha de cada serie | |

Formato de cada serie: `{ id, nombre, tipo, fuente, actualizado, filas: [{ fecha: "aaaa-mm-dd", valor }] }`.
En las series `tna`, cada fila rige desde su fecha hasta la siguiente.

## Cómo corre
- Automáticamente de lunes a viernes a las 7:00, 10:30 y 19:30 (hora de Buenos Aires).
- A mano: pestaña **Actions → Actualizar tasas → Run workflow**. Con «bna_desde» se hace la carga histórica del BNA (hasta 800 días hábiles por corrida).
- Si una fuente cambia de formato, esa serie no se pisa y la corrida queda en rojo (GitHub avisa por mail).

## Desarrollo
```
npm test
node scripts/actualizar.mjs --solo bna --bna-desde 2026-12-01
```
Requiere Node 20+ y `pdftotext` (poppler-utils).

## Sumar un banco o una provincia
1. Escribir un lector en `scripts/` que devuelva `[{ fecha: "aaaa-mm-dd", valor }]` (ver `bna.mjs` y `bapro.mjs`), con un test que use un extracto real en `test/fixtures/`.
2. Agregar la serie en `scripts/catalogo.mjs` (id, nombre, banco, jurisdicción, tipo).
3. Llamar al lector desde `scripts/actualizar.mjs`.

La extensión toma el catálogo de `data/index.json`: las tasas nuevas aparecen solas, agrupadas por jurisdicción.

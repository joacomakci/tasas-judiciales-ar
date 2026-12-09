"""Lee la planilla diaria del BCRA (diar_ind.xls, hoja Totales_diarios) e imprime JSON con las series:
   - pasiva_l27802: Tasa pasiva Ley 27.802 art. 55 (a), serie acumulada base 3.6.93
   - pasiva_bcra:   Com. 14290 uso de la justicia, base 1.4.91
Busca cada columna por su encabezado (no por posición), así sobrevive a columnas nuevas.
Uso: python3 bcra_xls.py diar_ind.xls"""
import json, re, sys, xlrd

BUSCAR = {"pasiva_l27802": ["27.802"], "pasiva_bcra": ["14290", "uso"]}

libro = xlrd.open_workbook(sys.argv[1])
h = libro.sheet_by_name("Totales_diarios")
encab = {}
for c in range(h.ncols):
    # Encabezado en castellano: filas 14 a 24 aprox. Se unen las celdas de texto de las primeras 30 filas.
    texto = " ".join(str(h.cell_value(r, c)) for r in range(min(30, h.nrows))).lower()
    for sid, claves in BUSCAR.items():
        if sid not in encab and all(k in texto for k in claves):
            encab[sid] = c
out = {sid: [] for sid in encab}
rx = re.compile(r"^(\d{2})/(\d{2})/(\d{4})$")
for r in range(h.nrows):
    v0 = h.cell(r, 0)
    if v0.ctype == xlrd.XL_CELL_DATE:
        y, m, d, *_ = xlrd.xldate_as_tuple(v0.value, libro.datemode)
        fecha = f"{y:04d}-{m:02d}-{d:02d}"
    else:
        mm = rx.match(str(v0.value).strip())
        if not mm:
            continue
        fecha = f"{mm.group(3)}-{mm.group(2)}-{mm.group(1)}"
    for sid, c in encab.items():
        val = h.cell_value(r, c)
        if isinstance(val, float):
            out[sid].append({"fecha": fecha, "valor": val})
json.dump({"columnas": encab, "series": out}, sys.stdout)

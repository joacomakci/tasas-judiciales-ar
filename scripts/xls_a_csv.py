"""Convierte cada hoja de un .xls a CSV (una por hoja) en la misma carpeta. Uso: python3 xls_a_csv.py archivo.xls"""
import csv, sys, xlrd
libro = xlrd.open_workbook(sys.argv[1])
for h in libro.sheets():
    nombre = sys.argv[1].rsplit(".", 1)[0] + "__" + "".join(c if c.isalnum() else "_" for c in h.name) + ".csv"
    with open(nombre, "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        for r in range(h.nrows):
            fila = []
            for c in range(h.ncols):
                cel = h.cell(r, c)
                if cel.ctype == xlrd.XL_CELL_DATE:
                    y, m, d, *_ = xlrd.xldate_as_tuple(cel.value, libro.datemode)
                    fila.append(f"{y:04d}-{m:02d}-{d:02d}")
                else:
                    fila.append(cel.value)
            w.writerow(fila)
    print(h.name, h.nrows, h.ncols)

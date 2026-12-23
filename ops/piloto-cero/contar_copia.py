"""Cuenta las filas de cada tabla dentro de data.sql (bloques COPY). Solo imprime recuentos."""
import re
import sys

tabla, n = None, 0
with open(sys.argv[1], encoding="utf-8") as f:
    for linea in f:
        if tabla is None:
            m = re.match(r'COPY "?(\w+)"?\."?(\w+)"? ', linea)
            if m:
                tabla, n = f"{m[1]}.{m[2]}", 0
        elif linea == "\\.\n":
            print(f"{tabla} = {n}")
            tabla = None
        else:
            n += 1

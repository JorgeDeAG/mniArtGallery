#!/usr/bin/env python3
"""Genera derivados WebP optimizados de las obras del catálogo.

Las fotos originales de images/ pesan ~1,5 MB cada una. Este script crea
images/optimizadas/<nombre>-512.webp (miniaturas 2D) y
images/optimizadas/<nombre>-1024.webp (texturas 3D y ficha), sin EXIF y
con la orientación aplicada, y pone "derivados": true en obras.json para
que la galería los use (con respaldo al JPG original si falta alguno).

Uso, desde la raíz del repo:
    pip install Pillow
    python herramientas/generar-derivados.py
    git add images/optimizadas obras.json
    git commit -m "Derivados WebP optimizados de las obras"
"""
import json
from pathlib import Path

from PIL import Image, ImageOps

RAIZ = Path(__file__).resolve().parent.parent
TAMANOS = (512, 1024)


def main() -> None:
    catalogo_path = RAIZ / "obras.json"
    catalogo = json.loads(catalogo_path.read_text(encoding="utf-8"))
    destino = RAIZ / "images" / "optimizadas"
    destino.mkdir(exist_ok=True)

    for obra in catalogo["obras"]:
        origen = RAIZ / "images" / obra["fichero"]
        if not origen.exists():
            print(f"AVISO: no existe {origen}, se salta «{obra['titulo']}»")
            continue
        with Image.open(origen) as imagen:
            imagen = ImageOps.exif_transpose(imagen).convert("RGB")
            for tamano in TAMANOS:
                copia = imagen.copy()
                copia.thumbnail((tamano, tamano), Image.LANCZOS)
                salida = destino / f"{origen.stem}-{tamano}.webp"
                copia.save(salida, "WEBP", quality=82, method=6)
        print(f"OK {obra['titulo']}")

    catalogo["derivados"] = True
    catalogo_path.write_text(
        json.dumps(catalogo, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print("obras.json actualizado: derivados activados.")


if __name__ == "__main__":
    main()

# Punto y apArte — Galería 3D de María Nedelkova Ivanova

Galería virtual en primera persona con la obra de María: cuatro salas
(bodegones, paisajes, retratos y modelo al natural), 50 obras con cartela,
vista 2D alternativa con fichas y controles de escritorio y móvil.

Web estática sin build: HTML + CSS + JavaScript con
[Three.js](https://threejs.org/) desde CDN (importmap). Se sirve tal cual
desde GitHub Pages (dominio en `CNAME`) o cualquier alojamiento estático.

## Probar en local

```bash
python -m http.server 8138
# http://localhost:8138/
```

Enlace directo a una sala: `http://localhost:8138/?sala=retratos`
(también `paisajes`, `modelo`, `bodegones`); listado 2D: `?vista2d=1`.

Controles: clic para mirar con el ratón, `W A S D`/flechas para andar,
`Mayús` para correr, `Esc` para soltar el ratón. En móvil: joystick,
arrastrar para mirar y tocar el suelo para teletransportarse. Tocar un
cuadro abre su ficha.

## Añadir o cambiar obras

El catálogo es **`obras.json`**; no hay que tocar código:

1. Sube la foto a `images/`.
2. Añade una entrada a `obras` con `titulo`, `fichero`, `sala`
   (`bodegones`, `paisajes`, `retratos` o `modelo`) y, si se conocen,
   `tecnica`, `medidas` y `anio`. `ancho`/`alto` son los píxeles de la
   foto ya orientada y sirven para dimensionar el marco antes de cargar
   la textura.
3. La obra aparece colgada en su sala y en la vista 2D.

Pendiente de catalogar: `images/IMG_2401.jpg` (consta en `pendientes`
de `obras.json`; falta título y sala, no se expone).

## Rendimiento: derivados optimizados (pendiente de generar)

Las fotos originales pesan ~1,5 MB cada una (~77 MB el catálogo). La
galería carga texturas por proximidad (máximo 20 a la vez, libera las
lejanas), pero la primera sala sigue descargando varios MB. La solución
preparada es generar derivados WebP de 512 y 1024 px:

```bash
pip install Pillow
python herramientas/generar-derivados.py
git add images/optimizadas obras.json
git commit -m "Derivados WebP optimizados de las obras"
```

El script crea `images/optimizadas/`, limpia el EXIF, aplica la
orientación y activa `"derivados": true` en `obras.json`. Con los
derivados, la galería los usa y solo cae al JPG original si falta alguno.
Hay que ejecutarlo desde un clon local porque los binarios no se pueden
subir con la herramienta de snapshot de GitHub que preparó esta rama.

## Estructura

- `index.html` — portada, HUD, vista 2D y diálogos; metadatos SEO/OG.
- `assets/galeria.js` — escena Three.js, salas, controles, carga progresiva.
- `assets/galeria.css` — estilos.
- `obras.json` — catálogo editable de obras y salas.
- `images/` — fotos originales de las obras.
- `res/wall.jpg`, `res/floor.jpg` — texturas de pared y suelo reutilizadas.
- `herramientas/generar-derivados.py` — derivados WebP (ver arriba).

## Legado

`index.js` es el bundle de la galería anterior (2023, motor WebGL propio)
y ya no lo carga nadie; queda en el repo hasta que se borre en un commit
de limpieza. `taller.html` y el `CNAME` no se han tocado.

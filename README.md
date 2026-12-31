# María Nedelkova Ivanova — Galería 3D

Galería virtual en primera persona con la obra de María: cuatro salas
(bodegones, paisajes, retratos y modelo al natural), 50 obras con cartela,
vista 2D alternativa con fichas y controles de escritorio y móvil.

Hay **dos galerías (colecciones)** sobre el mismo catálogo, con selector
visible en la portada, en el HUD («Galerías») y en la vista 2D:

- **Galería principal** (la raíz, sin parámetros): la que enlazará la web
  de María con su selección final de obras. De momento la selección es
  **provisional, pendiente de María**, e incluye las 50 obras.
- **Archivo 2023** (`?coleccion=archivo-2023`): la galería original
  completa, con las 50 obras catalogadas en 2023 tal cual, para que no se
  pierda aunque la principal se quede solo con la selección final.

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
Archivo 2023: `?coleccion=archivo-2023` (combinable, p. ej.
`?coleccion=archivo-2023&sala=retratos` o `?coleccion=archivo-2023&vista2d=1`);
la raíz sin parámetros es siempre la galería principal.

Controles: clic para mirar con el ratón, `W A S D`/flechas para andar,
`Mayús` para correr, `Esc` para soltar el ratón. En móvil: joystick,
arrastrar para mirar y tocar el suelo para teletransportarse. Tocar un
cuadro abre su ficha.

## Añadir o cambiar obras

El catálogo es **`obras.json`**; no hay que tocar código:

1. Sube la foto a `images/`.
2. Añade una entrada a `obras` con `titulo`, `fichero`, `sala`
   (`bodegones`, `paisajes`, `retratos` o `modelo`), `colecciones`
   (lista con `principal` y/o `archivo-2023`) y, si se conocen,
   `tecnica`, `medidas` y `anio`. `ancho`/`alto` son los píxeles de la
   foto ya orientada y sirven para dimensionar el marco antes de cargar
   la textura.
3. La obra aparece colgada en su sala y en la vista 2D de cada colección
   que declare.

**Marcar la selección final de María** (cuando la decida): en `obras.json`,
quitar `"principal"` de la lista `colecciones` de cada obra que no entre en
la web. Esas obras desaparecen de la galería principal y de su vista 2D,
pero siguen en el Archivo 2023. Las salas que se queden sin obras en la
principal salen solas del menú y de los filtros. Al cerrar la selección,
poner `"provisional": false` en la colección `principal` y ajustar su
`nota`.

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

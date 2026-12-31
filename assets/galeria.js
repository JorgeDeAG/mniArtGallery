// Galería 3D de María Nedelkova Ivanova — Three.js sin build.
// El catálogo vive en obras.json: añadir una obra es subir la foto a
// images/ y añadir una entrada con título, fichero, sala y colecciones.
import * as THREE from "three";

const $ = (id) => document.getElementById(id);
const esTactil = matchMedia("(pointer: coarse)").matches || "ontouchstart" in window;

// Plano: cuatro salas en enfilada a lo largo del eje X, puertas centradas.
const SALAS = [
  { id: "bodegones", x1: -22, x2: -14, tinte: 0xe8dcc4 },
  { id: "paisajes",  x1: -14, x2: -2,  tinte: 0xdfe4d2 },
  { id: "retratos",  x1: -2,  x2: 14,  tinte: 0xe6d8ce },
  { id: "modelo",    x1: 14,  x2: 26,  tinte: 0xd8dde6 },
];
const FONDO = 7;          // semiancho de las salas (z de -7 a 7)
const ALTO = 4.4;         // altura de pared
const PUERTA = 1.25;      // semiancho del hueco de puerta
const OJO = 1.65;

let catalogo = null;
let coleccion = null;     // colección activa (galería principal o archivo)
let obrasActuales = [];   // obras de la colección activa
let renderer, escena, camara;
const cuadros = [];       // {obra, sala, malla, material, pos, estado, textura}
const colisionadores = []; // {x1, x2, z1, z2}
const jugador = { pos: new THREE.Vector3(-20.6, OJO, 0), yaw: -Math.PI / 2, pitch: 0 };
const teclas = new Set();
const joystick = { x: 0, y: 0 };
let dentro = false;
let cargando = 0;

const nombreSala = (id) => catalogo?.salas.find((s) => s.id === id)?.nombre || id;

// Colecciones (galerías): la principal enlazará la web de María con su
// selección final cuando la decida; el Archivo 2023 conserva las 50 obras
// originales. Cada obra declara en obras.json en qué colecciones está.
const COLECCION_DEFECTO = "principal";
function resolverColeccion(id) {
  const lista = catalogo.colecciones?.length ? catalogo.colecciones
    : [{ id: COLECCION_DEFECTO, nombre: "Galería principal" }];
  coleccion = lista.find((c) => c.id === id)
    || lista.find((c) => c.id === COLECCION_DEFECTO) || lista[0];
  obrasActuales = catalogo.obras.filter((o) =>
    (o.colecciones || [COLECCION_DEFECTO]).includes(coleccion.id));
  return coleccion;
}
const salasConObras = () => catalogo.salas.filter((sala) =>
  obrasActuales.some((o) => o.sala === sala.id));
function urlColeccion(id, extra = {}) {
  const params = new URLSearchParams(extra);
  if (id !== COLECCION_DEFECTO) params.set("coleccion", id);
  const qs = params.toString();
  return qs ? `?${qs}` : "./";
}
function construirSelectoresColeccion() {
  const lista = catalogo.colecciones?.length ? catalogo.colecciones
    : [{ id: COLECCION_DEFECTO, nombre: "Galería principal" }];
  for (const [idContenedor, extra] of [
      ["colecciones-portada", {}], ["menu-colecciones", {}],
      ["colecciones-2d", { vista2d: "1" }]]) {
    const contenedor = $(idContenedor);
    if (!contenedor) continue;
    for (const c of lista) {
      const enlace = document.createElement("a");
      enlace.href = urlColeccion(c.id, extra);
      enlace.textContent = c.nombre;
      if (c.id === coleccion.id) enlace.setAttribute("aria-current", "page");
      contenedor.append(enlace);
    }
  }
  const esArchivo = coleccion.id !== COLECCION_DEFECTO;
  document.title = esArchivo
    ? `${coleccion.nombre} — María Nedelkova Ivanova`
    : "María Nedelkova Ivanova — Galería 3D";
  $("portada-titulo").textContent = esArchivo
    ? `${coleccion.nombre} de María Nedelkova Ivanova`
    : "Galería de María Nedelkova Ivanova";
  if (coleccion.descripcion) {
    $("portada-descripcion").textContent =
      `${coleccion.descripcion} ${obrasActuales.length} obras en ` +
      `${salasConObras().length} salas, para recorrer en primera persona, como en un museo.`;
  }
  $("vista2d-titulo").textContent = `Obras — ${coleccion.nombre}`;
}
const baseFichero = (f) => f.replace(/\.[^.]+$/, "");
function urlObra(obra, tamano) {
  if (catalogo.derivados) return `images/optimizadas/${baseFichero(obra.fichero)}-${tamano}.webp`;
  return `images/${obra.fichero}`;
}

// ---------- Construcción de la escena ----------
function texturaRepetida(ruta, rx, ry) {
  const t = new THREE.TextureLoader().load(ruta);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function pared(x1, z1, x2, z2, material, conColision = true, y1 = 0, y2 = ALTO) {
  const largo = Math.hypot(x2 - x1, z2 - z1);
  const malla = new THREE.Mesh(new THREE.BoxGeometry(largo, y2 - y1, 0.3), material);
  malla.position.set((x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2);
  malla.rotation.y = -Math.atan2(z2 - z1, x2 - x1);
  escena.add(malla);
  if (conColision) {
    colisionadores.push({
      x1: Math.min(x1, x2) - 0.15, x2: Math.max(x1, x2) + 0.15,
      z1: Math.min(z1, z2) - 0.15, z2: Math.max(z1, z2) + 0.15,
    });
  }
  return malla;
}

function textoEnPlano(texto, ancho, alto, fuente, color, fondo) {
  const lienzo = document.createElement("canvas");
  lienzo.width = 1024; lienzo.height = Math.round(1024 * alto / ancho);
  const ctx = lienzo.getContext("2d");
  if (fondo) { ctx.fillStyle = fondo; ctx.fillRect(0, 0, lienzo.width, lienzo.height); }
  ctx.fillStyle = color;
  ctx.font = fuente;
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(texto, lienzo.width / 2, lienzo.height / 2, lienzo.width * 0.94);
  const textura = new THREE.CanvasTexture(lienzo);
  textura.colorSpace = THREE.SRGBColorSpace;
  textura.anisotropy = 8;
  return new THREE.Mesh(
    new THREE.PlaneGeometry(ancho, alto),
    new THREE.MeshBasicMaterial({ map: textura, transparent: !fondo }));
}

function construirSalas() {
  const texPared = texturaRepetida("res/wall.jpg", 2, 1);
  const materiales = {};
  for (const sala of SALAS) {
    materiales[sala.id] = new THREE.MeshStandardMaterial({
      map: texPared, color: sala.tinte, roughness: 0.95 });
  }
  const matGenerico = materiales.paisajes;

  // Suelo y techo
  const suelo = new THREE.Mesh(
    new THREE.PlaneGeometry(48.6, FONDO * 2 + 0.6),
    new THREE.MeshStandardMaterial({
      map: texturaRepetida("res/floor.jpg", 14, 4), roughness: 0.35, metalness: 0.08 }));
  suelo.rotation.x = -Math.PI / 2;
  suelo.position.set(2, 0, 0);
  escena.add(suelo);

  const techo = new THREE.Mesh(
    new THREE.PlaneGeometry(48.6, FONDO * 2 + 0.6),
    new THREE.MeshStandardMaterial({ color: 0xe9e2d4, roughness: 1 }));
  techo.rotation.x = Math.PI / 2;
  techo.position.set(2, ALTO, 0);
  escena.add(techo);

  // Vigas y tiras de luz del techo
  const matViga = new THREE.MeshStandardMaterial({ color: 0x4a3b28, roughness: 0.8 });
  const matLuz = new THREE.MeshBasicMaterial({ color: 0xfff3d8 });
  for (let x = -19; x <= 25; x += 4) {
    const viga = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.22, FONDO * 2), matViga);
    viga.position.set(x, ALTO - 0.11, 0);
    escena.add(viga);
    const tira = new THREE.Mesh(new THREE.PlaneGeometry(0.18, FONDO * 2 - 2), matLuz);
    tira.rotation.x = Math.PI / 2;
    tira.position.set(x + 2, ALTO - 0.02, 0);
    escena.add(tira);
  }

  // Paredes exteriores (norte y sur, por tramos de sala para el tinte)
  for (const sala of SALAS) {
    pared(sala.x1, -FONDO, sala.x2, -FONDO, materiales[sala.id]);
    pared(sala.x1, FONDO, sala.x2, FONDO, materiales[sala.id]);
  }
  // Extremos
  pared(-22, -FONDO, -22, FONDO, materiales.bodegones);
  pared(26, -FONDO, 26, FONDO, materiales.modelo);
  // Tabiques con puerta centrada y dintel
  for (const x of [-14, -2, 14]) {
    pared(x, -FONDO, x, -PUERTA, matGenerico);
    pared(x, PUERTA, x, FONDO, matGenerico);
    pared(x, -PUERTA, x, PUERTA, matGenerico, false, 2.75, ALTO);
  }

  // Rótulo de cada sala sobre la pared norte y banco central
  const matBanco = new THREE.MeshStandardMaterial({ color: 0x5a4630, roughness: 0.7 });
  for (const sala of SALAS) {
    const cx = (sala.x1 + sala.x2) / 2;
    const rotulo = textoEnPlano(nombreSala(sala.id).toUpperCase(), 3.4, 0.5,
      "600 92px Georgia, serif", "#5a4a30", null);
    rotulo.position.set(cx, 3.75, -FONDO + 0.17);
    escena.add(rotulo);

    const banco = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.14, 0.7), matBanco);
    banco.position.set(cx, 0.48, 0);
    escena.add(banco);
    for (const dx of [-1, 1]) {
      const pata = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.42, 0.6), matBanco);
      pata.position.set(cx + dx, 0.21, 0);
      escena.add(pata);
    }
    colisionadores.push({ x1: cx - 1.2, x2: cx + 1.2, z1: -0.35, z2: 0.35 });
  }

  // Iluminación de museo
  escena.add(new THREE.HemisphereLight(0xfff2dd, 0x3a2f22, 1.7));
  escena.add(new THREE.AmbientLight(0xffffff, 0.85));
  for (const sala of SALAS) {
    const cx = (sala.x1 + sala.x2) / 2;
    for (const dz of [-3.4, 3.4]) {
      const foco = new THREE.SpotLight(0xffe9c4, 140, 24, Math.PI / 3.2, 0.7, 1.6);
      foco.position.set(cx, ALTO - 0.3, dz * 0.45);
      foco.target.position.set(cx, 1.4, dz > 0 ? FONDO : -FONDO);
      escena.add(foco, foco.target);
    }
  }
}

// Huecos para colgar en una sala, repartidos entre sus cuatro paredes.
function huecos(sala, cuantas) {
  const lista = [];
  const ancho = sala.x2 - sala.x1;
  const enParedLarga = Math.max(2, Math.floor((ancho - 1.6) / 2.35));
  const generar = (n, fn) => { for (let i = 0; i < n; i++) fn(i, n); };
  const paredes = [
    { capacidad: enParedLarga, fn: (i, n) => lista.push({
        x: sala.x1 + ancho * (i + 0.5) / n, z: -FONDO + 0.22, rotY: 0 }) },
    { capacidad: enParedLarga, fn: (i, n) => lista.push({
        x: sala.x1 + ancho * (i + 0.5) / n, z: FONDO - 0.22, rotY: Math.PI }) },
    { capacidad: 4, fn: (i) => lista.push({
        x: sala.x1 + 0.22, z: [-5.2, -2.6, 2.6, 5.2][i], rotY: Math.PI / 2 }) },
    { capacidad: 4, fn: (i) => lista.push({
        x: sala.x2 - 0.22, z: [-5.2, -2.6, 2.6, 5.2][i], rotY: -Math.PI / 2 }) },
  ];
  // Reparto proporcional a la capacidad de cada pared.
  const totalCap = paredes.reduce((s, p) => s + p.capacidad, 0);
  let asignados = paredes.map((p) => Math.min(p.capacidad, Math.round(cuantas * p.capacidad / totalCap)));
  while (asignados.reduce((a, b) => a + b, 0) > cuantas) {
    const i = asignados.indexOf(Math.max(...asignados)); asignados[i]--;
  }
  while (asignados.reduce((a, b) => a + b, 0) < cuantas) {
    const i = paredes.findIndex((p, j) => asignados[j] < p.capacidad);
    if (i < 0) break;
    asignados[i]++;
  }
  paredes.forEach((p, i) => generar(asignados[i], p.fn));
  return lista.slice(0, cuantas);
}

function colgarObras() {
  const matMarco = new THREE.MeshStandardMaterial({ color: 0x3a2c1c, roughness: 0.55, metalness: 0.15 });
  for (const sala of SALAS) {
    const obras = obrasActuales.filter((o) => o.sala === sala.id);
    const sitios = huecos(sala, obras.length);
    obras.forEach((obra, i) => {
      const sitio = sitios[i];
      if (!sitio) return;
      const aspecto = (obra.ancho || 3) / (obra.alto || 4);
      let w, h;
      if (aspecto >= 1) { w = Math.min(2.15, 1.6 * aspecto); h = w / aspecto; }
      else { h = 1.8; w = Math.max(0.85, h * aspecto); }

      const grupo = new THREE.Group();
      grupo.position.set(sitio.x, 1.72, sitio.z);
      grupo.rotation.y = sitio.rotY;

      const marco = new THREE.Mesh(new THREE.BoxGeometry(w + 0.14, h + 0.14, 0.07), matMarco);
      grupo.add(marco);

      const material = new THREE.MeshStandardMaterial({ color: 0x2e2820, roughness: 0.9 });
      const lienzo = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
      lienzo.position.z = 0.045;
      lienzo.userData.obra = obra;
      grupo.add(lienzo);

      const cartela = textoEnPlano(obra.titulo, 0.95, 0.24,
        "italic 96px Georgia, serif", "#3d3222", "#f4ecd9");
      cartela.position.set(w / 2 - 0.47, -h / 2 - 0.26, 0.02);
      grupo.add(cartela);

      escena.add(grupo);
      cuadros.push({
        obra, sala: sala.id, malla: lienzo, material,
        pos: new THREE.Vector3(sitio.x, 1.72, sitio.z),
        estado: "sin", textura: null,
      });
    });
  }
}

// ---------- Carga progresiva de texturas ----------
const MAX_TEXTURAS = 20, MAX_SIMULTANEAS = 3, DIST_CARGA = 27, DIST_DESCARGA = 36;

function cargarCuadro(cuadro) {
  cuadro.estado = "cargando";
  cargando++;
  const intentar = (url, esRespaldo) => {
    new THREE.ImageLoader().load(url, (imagen) => {
      const textura = new THREE.Texture(imagen);
      textura.colorSpace = THREE.SRGBColorSpace;
      textura.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
      textura.needsUpdate = true;
      cuadro.textura = textura;
      cuadro.material.map = textura;
      cuadro.material.emissiveMap = textura;
      cuadro.material.emissive.set(0x555555);
      cuadro.material.color.set(0xffffff);
      cuadro.material.needsUpdate = true;
      cuadro.estado = "lista";
      cargando--;
    }, undefined, () => {
      if (!esRespaldo && catalogo.derivados) intentar(`images/${cuadro.obra.fichero}`, true);
      else { cuadro.estado = "error"; cargando--; }
    });
  };
  intentar(urlObra(cuadro.obra, 1024), false);
}

function descargarCuadro(cuadro) {
  cuadro.textura?.dispose();
  cuadro.textura = null;
  cuadro.material.map = null;
  cuadro.material.emissiveMap = null;
  cuadro.material.emissive.set(0x000000);
  cuadro.material.color.set(0x2e2820);
  cuadro.material.needsUpdate = true;
  cuadro.estado = "sin";
}

function gestionarTexturas() {
  const sala = salaActual().id;
  const conDistancia = cuadros
    .map((c) => ({ c, d: c.pos.distanceTo(jugador.pos) - (c.sala === sala ? 7 : 0) }))
    .sort((a, b) => a.d - b.d);
  for (const { c, d } of conDistancia) {
    if (c.estado === "lista" && d > DIST_DESCARGA) descargarCuadro(c);
  }
  const listas = cuadros.filter((c) => c.estado === "lista" || c.estado === "cargando").length;
  let hueco = MAX_TEXTURAS - listas;
  for (const { c, d } of conDistancia) {
    if (hueco <= 0 || cargando >= MAX_SIMULTANEAS) break;
    if (c.estado === "sin" && d < DIST_CARGA) { cargarCuadro(c); hueco--; }
  }
  const cerca = conDistancia.filter(({ d }) => d < DIST_CARGA).slice(0, MAX_TEXTURAS);
  const listasCerca = cerca.filter(({ c }) => c.estado === "lista").length;
  const caja = $("carga");
  if (dentro && cerca.length && listasCerca < cerca.length) {
    caja.hidden = false;
    $("carga-texto").textContent = `Cargando obras… ${listasCerca}/${cerca.length}`;
    $("carga-relleno").style.width = `${Math.round(100 * listasCerca / cerca.length)}%`;
  } else caja.hidden = true;
}

// ---------- Movimiento y colisiones ----------
function choca(x, z) {
  const r = 0.38;
  if (x < -21.55 || x > 25.55 || z < -FONDO + 0.45 || z > FONDO - 0.45) return true;
  return colisionadores.some((c) => x > c.x1 - r && x < c.x2 + r && z > c.z1 - r && z < c.z2 + r);
}

function mover(dt) {
  let adelante = 0, lado = 0;
  if (teclas.has("KeyW") || teclas.has("ArrowUp")) adelante += 1;
  if (teclas.has("KeyS") || teclas.has("ArrowDown")) adelante -= 1;
  if (teclas.has("KeyD") || teclas.has("ArrowRight")) lado += 1;
  if (teclas.has("KeyA") || teclas.has("ArrowLeft")) lado -= 1;
  adelante += -joystick.y;
  lado += joystick.x;
  const magnitud = Math.hypot(adelante, lado);
  if (magnitud < 0.05) return;
  const escala = Math.min(1, magnitud) / magnitud;
  const velocidad = (teclas.has("ShiftLeft") || teclas.has("ShiftRight") ? 6 : 3.2) * escala;
  const sin = Math.sin(jugador.yaw), cos = Math.cos(jugador.yaw);
  // Delante = (-sin, -cos); derecha = (cos, -sin)
  const dx = (-sin * adelante + cos * lado) * velocidad * dt;
  const dz = (-cos * adelante - sin * lado) * velocidad * dt;
  if (!choca(jugador.pos.x + dx, jugador.pos.z)) jugador.pos.x += dx;
  if (!choca(jugador.pos.x, jugador.pos.z + dz)) jugador.pos.z += dz;
}

function salaActual() {
  const sala = SALAS.find((s) => jugador.pos.x >= s.x1 && jugador.pos.x < s.x2) || SALAS.at(-1);
  return sala;
}

function irASala(id) {
  const sala = SALAS.find((s) => s.id === id);
  if (!sala) return;
  jugador.pos.set(sala.x1 + 1.6, OJO, 0);
  jugador.yaw = -Math.PI / 2;
  jugador.pitch = 0;
  $("menu-salas").hidden = true;
}

// ---------- Ficha y vista 2D ----------
function abrirFicha(obra) {
  $("ficha-img").src = urlObra(obra, 1024);
  $("ficha-img").alt = obra.titulo;
  $("ficha-titulo").textContent = obra.titulo;
  const datos = [nombreSala(obra.sala), obra.tecnica, obra.medidas, obra.anio]
    .filter(Boolean).join(" · ");
  $("ficha-datos").textContent = datos;
  const dialogo = $("ficha");
  if (!dialogo.open) dialogo.showModal();
}

let vista2dConstruida = false;
function construir2D() {
  if (vista2dConstruida) return;
  vista2dConstruida = true;
  const filtros = $("filtros-2d");
  const rejilla = $("rejilla-2d");
  const opciones = [{ id: "", nombre: "Todas" }, ...salasConObras()];
  for (const opcion of opciones) {
    const boton = document.createElement("button");
    boton.type = "button";
    boton.textContent = opcion.nombre;
    boton.setAttribute("aria-pressed", opcion.id === "" ? "true" : "false");
    boton.addEventListener("click", () => {
      filtros.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", "false"));
      boton.setAttribute("aria-pressed", "true");
      rejilla.querySelectorAll(".tarjeta").forEach((t) => {
        t.hidden = Boolean(opcion.id) && t.dataset.sala !== opcion.id;
      });
    });
    filtros.append(boton);
  }
  for (const obra of obrasActuales) {
    const figura = document.createElement("figure");
    figura.className = "tarjeta";
    figura.dataset.sala = obra.sala;
    const img = document.createElement("img");
    img.src = urlObra(obra, 512);
    img.alt = obra.titulo;
    img.loading = "lazy";
    img.decoding = "async";
    const pie = document.createElement("figcaption");
    const titulo = document.createElement("strong");
    titulo.textContent = obra.titulo;
    pie.append(titulo, document.createTextNode(` — ${nombreSala(obra.sala)}`));
    figura.append(img, pie);
    figura.addEventListener("click", () => abrirFicha(obra));
    rejilla.append(figura);
  }
}

// ---------- Controles ----------
function prepararControles() {
  const lienzo = $("escena");
  addEventListener("keydown", (e) => { teclas.add(e.code); });
  addEventListener("keyup", (e) => { teclas.delete(e.code); });
  addEventListener("blur", () => teclas.clear());

  lienzo.addEventListener("click", () => {
    if (dentro && !esTactil && document.pointerLockElement !== lienzo) {
      lienzo.requestPointerLock();
    }
  });
  document.addEventListener("mousemove", (e) => {
    if (document.pointerLockElement !== lienzo) return;
    jugador.yaw -= e.movementX * 0.0022;
    jugador.pitch = THREE.MathUtils.clamp(jugador.pitch - e.movementY * 0.0022, -1.35, 1.35);
  });

  // Arrastrar para mirar (táctil o ratón sin capturar) y toque corto:
  // sobre un cuadro abre su ficha; sobre el suelo, teletransporte.
  let arrastre = null;
  lienzo.addEventListener("pointerdown", (e) => {
    arrastre = { x: e.clientX, y: e.clientY, t: performance.now(), movido: 0 };
    lienzo.setPointerCapture(e.pointerId);
  });
  lienzo.addEventListener("pointermove", (e) => {
    if (!arrastre || document.pointerLockElement === lienzo) return;
    const dx = e.clientX - arrastre.x, dy = e.clientY - arrastre.y;
    arrastre.movido += Math.abs(dx) + Math.abs(dy);
    arrastre.x = e.clientX; arrastre.y = e.clientY;
    jugador.yaw -= dx * 0.0045;
    jugador.pitch = THREE.MathUtils.clamp(jugador.pitch - dy * 0.0045, -1.35, 1.35);
  });
  lienzo.addEventListener("pointerup", (e) => {
    if (!arrastre) return;
    const toqueCorto = arrastre.movido < 8 && performance.now() - arrastre.t < 450;
    arrastre = null;
    if (!toqueCorto || !dentro || document.pointerLockElement === lienzo) return;
    const rayo = new THREE.Raycaster();
    rayo.setFromCamera(new THREE.Vector2(
      (e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1), camara);
    const impactos = rayo.intersectObjects(cuadros.map((c) => c.malla), false);
    if (impactos.length) { abrirFicha(impactos[0].object.userData.obra); return; }
    const plano = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const destino = new THREE.Vector3();
    if (rayo.ray.intersectPlane(plano, destino)
        && destino.distanceTo(jugador.pos) < 14
        && !choca(destino.x, destino.z)) {
      jugador.pos.set(destino.x, OJO, destino.z);
    }
  });

  // Joystick táctil
  const joy = $("joystick"), pomo = $("joystick-pomo");
  if (esTactil) {
    let activo = null;
    const actualizar = (e) => {
      const r = joy.getBoundingClientRect();
      let dx = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
      let dy = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
      const m = Math.hypot(dx, dy);
      if (m > 1) { dx /= m; dy /= m; }
      joystick.x = dx; joystick.y = dy;
      pomo.style.transform = `translate(calc(-50% + ${dx * 2}rem), calc(-50% + ${dy * 2}rem))`;
    };
    joy.addEventListener("pointerdown", (e) => { activo = e.pointerId; joy.setPointerCapture(activo); actualizar(e); });
    joy.addEventListener("pointermove", (e) => { if (e.pointerId === activo) actualizar(e); });
    const soltar = () => {
      activo = null; joystick.x = 0; joystick.y = 0;
      pomo.style.transform = "translate(-50%, -50%)";
    };
    joy.addEventListener("pointerup", soltar);
    joy.addEventListener("pointercancel", soltar);
    $("texto-controles").textContent =
      "Móvil: joystick para andar, arrastra para mirar y toca el suelo para ir a ese punto.";
  }
}

// ---------- Arranque ----------
async function iniciar() {
  const params = new URLSearchParams(location.search);
  try {
    catalogo = await (await fetch("obras.json")).json();
    resolverColeccion(params.get("coleccion"));
    construirSelectoresColeccion();
  } catch {
    $("aviso-webgl").hidden = false;
    $("aviso-webgl").textContent = "No se ha podido cargar el catálogo de obras (obras.json).";
    return;
  }

  try {
    renderer = new THREE.WebGLRenderer({ canvas: $("escena"), antialias: true });
  } catch {
    $("aviso-webgl").hidden = false;
    $("btn-entrar").disabled = true;
    return;
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio, esTactil ? 1.6 : 2));
  renderer.setSize(innerWidth, innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;

  escena = new THREE.Scene();
  escena.background = new THREE.Color(0x14120f);
  camara = new THREE.PerspectiveCamera(68, innerWidth / innerHeight, 0.1, 120);
  camara.rotation.order = "YXZ";

  construirSalas();
  colgarObras();
  prepararControles();

  const menu = $("menu-salas");
  for (const sala of salasConObras()) {
    const boton = document.createElement("button");
    boton.type = "button";
    boton.textContent = sala.nombre;
    boton.addEventListener("click", () => irASala(sala.id));
    menu.append(boton);
  }

  const entrar = () => {
    dentro = true;
    $("portada").hidden = true;
    $("vista-2d").hidden = true;
    $("hud").hidden = false;
    if (esTactil) $("joystick").hidden = false;
    else $("escena").requestPointerLock();
  };
  $("btn-entrar").addEventListener("click", entrar);
  const abrir2D = () => { construir2D(); $("portada").hidden = true; $("vista-2d").hidden = false; };
  $("btn-entrar-2d").addEventListener("click", abrir2D);
  $("btn-2d").addEventListener("click", () => {
    document.exitPointerLock?.();
    abrir2D();
  });
  $("btn-cerrar-2d").addEventListener("click", () => {
    $("vista-2d").hidden = true;
    if (!dentro) entrar();
  });
  $("btn-salas").addEventListener("click", () => {
    $("menu-colecciones").hidden = true;
    menu.hidden = !menu.hidden;
  });
  $("btn-colecciones").addEventListener("click", () => {
    menu.hidden = true;
    const menuColecciones = $("menu-colecciones");
    menuColecciones.hidden = !menuColecciones.hidden;
  });
  $("btn-ayuda").addEventListener("click", () => {
    document.exitPointerLock?.();
    $("ayuda").showModal();
  });
  $("ayuda-cerrar").addEventListener("click", () => $("ayuda").close());
  $("ficha-cerrar").addEventListener("click", () => $("ficha").close());
  $("ficha").addEventListener("click", (e) => { if (e.target === $("ficha")) $("ficha").close(); });

  addEventListener("resize", () => {
    camara.aspect = innerWidth / innerHeight;
    camara.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
  });

  // Enlace directo a una sala: ?sala=retratos (y ?vista2d=1 para el listado);
  // ?coleccion=archivo-2023 abre el Archivo 2023, la raíz es la principal.
  if (params.get("sala")) { irASala(params.get("sala")); entrar(); document.exitPointerLock?.(); }
  if (params.get("vista2d")) abrir2D();
  if (params.get("yaw")) jugador.yaw = Number(params.get("yaw"));

  gestionarTexturas();
  setInterval(gestionarTexturas, 600);
  const reloj = new THREE.Clock();
  let temporizadorTexturas = 0;
  renderer.setAnimationLoop(() => {
    const dt = Math.min(reloj.getDelta(), 0.05);
    if (dentro) mover(dt);
    camara.position.copy(jugador.pos);
    camara.rotation.y = jugador.yaw;
    camara.rotation.x = jugador.pitch;
    $("sala-actual").textContent = coleccion.id === COLECCION_DEFECTO
      ? nombreSala(salaActual().id)
      : `${coleccion.nombre} · ${nombreSala(salaActual().id)}`;
    temporizadorTexturas += dt;
    if (temporizadorTexturas > 0.4) { temporizadorTexturas = 0; gestionarTexturas(); }
    renderer.render(escena, camara);
  });

  // Para pruebas locales desde la consola.
  window.__galeria = { jugador, cuadros, irASala, entrar, coleccion, obrasActuales };
}

iniciar();

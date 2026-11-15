/* 3D-Karussell für die Poster (aus dem alten Entwurf übernommen, hier ohne React).
   Die Poster hängen nebeneinander an einer leicht schräg gestellten Wand, die Kamera fährt daran entlang.
   Steuerung: Scrollen, Pfeiltasten, Wischen, Knöpfe. Die Maus kippt die Kamera ganz leicht. Die Reihe läuft im Kreis. */
import * as THREE from "three";

const data = JSON.parse(document.getElementById("g-data").textContent);
const base = document.body.dataset.bilder;
const items = data.poster;
const mount = document.getElementById("stage");
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

// Stellschrauben
const C = {
  posterHeight: 18,   // Höhe eines Posters in der 3D-Welt
  seriesScale: .74,   // Serien sind etwas kleiner, damit alle drei Poster ins Bild passen
  seriesGap: 1.5,     // Abstand zwischen den Postern einer Serie
  groupGap: 36,       // Abstand zwischen zwei Arbeiten
  wrapGap: 44,        // Extra-Abstand beim Herumlaufen von der letzten zur ersten
  cameraZ: 30,        // Abstand der Kamera zur Wand
  wallAngle: -.25,    // Schräglage der Wand
  lerp: reduce ? 1 : .08, // Trägheit der Kamerafahrt (kleiner = träger)
  tilt: .05,          // wie stark die Maus die Kamera kippt
};

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true });
} catch (e) { document.body.classList.add("no-gl"); throw e; }
const bg = new THREE.Color(getComputedStyle(document.documentElement).getPropertyValue("--bg").trim() || "#fbfaf7");
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
mount.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = bg;
scene.fog = new THREE.Fog(bg, 38, 135);          // ferne Poster blenden sanft in den Hintergrund
const camera = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, .1, 1000);
const gallery = new THREE.Group();
gallery.rotation.y = C.wallAngle;
gallery.position.x = 2.5;
scene.add(gallery);

// ── Maße: jede Arbeit ist eine Gruppe (ein Poster oder eine Serie) ──
const heights = items.map(p => p.serie ? C.posterHeight * C.seriesScale : C.posterHeight);
const widths = items.map((p, i) => {
  const ws = p.bilder.map(b => heights[i] * b.b / b.h);
  return ws.reduce((a, b) => a + b, 0) + C.seriesGap * (ws.length - 1);
});
const pos = [0];
for (let i = 1; i < widths.length; i++) pos.push(pos[i - 1] + widths[i - 1] / 2 + C.groupGap + widths[i] / 2);
const total = widths.reduce((a, b) => a + b, 0) + C.groupGap * (widths.length - 1) + C.wrapGap;

const loader = new THREE.TextureLoader();
const groups = items.map((p, i) => {
  const g = new THREE.Group();
  g.position.x = pos[i];
  let x = -widths[i] / 2;
  p.bilder.forEach(b => {
    const w = heights[i] * b.b / b.h;
    const mat = new THREE.MeshBasicMaterial({ color: 0xe9e6df, side: THREE.DoubleSide });   // heller Platzhalter, bis das Bild geladen ist
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, heights[i]), mat);
    mesh.position.x = x + w / 2;
    x += w + C.seriesGap;
    g.add(mesh);
    loader.load(base + b.datei, tex => {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
      mat.map = tex; mat.color.set(0xffffff); mat.needsUpdate = true;
    });
  });
  gallery.add(g);
  return g;
});

// ── Steuerung ──
const n = items.length;
let current = 0, target = 0, virtual = 0, last = 0, camZ = C.cameraZ, active = -1;
const mouse = { x: 0, y: 0 };
const el = id => document.getElementById(id);
const wipe = node => { node.classList.remove("wipe"); void node.offsetWidth; node.classList.add("wipe"); };

function show(i, animate) {
  if (i === active) return;
  active = i;
  const p = items[i];
  el("g-title").innerHTML = p.titel.replace(/<em>/g, '<span class="accent">').replace(/<\/em>/g, "</span>");
  el("g-nr").textContent = String(i + 1).padStart(2, "0");
  el("g-meta").textContent = `${p.jahr} · ${p.art}${p.serie ? " · " + data.serie : ""}`;
  el("g-text").textContent = p.text;
  if (animate && !reduce) wipe(el("g-title"));
  history.replaceState(null, "", "#" + p.id);
}
function step(dir, immediate) {
  virtual += dir;
  const loop = Math.floor(virtual / n), mod = ((virtual % n) + n) % n;
  target = pos[mod] + loop * total;
  if (immediate) current = target;
  show(mod, !immediate);
}
const go = to => step(to - (((virtual % n) + n) % n), false);

// Start: bei Adresse mit #id direkt dorthin
const start = items.findIndex(p => "#" + p.id === location.hash);
if (start > 0) step(start, true); else show(0, false);

const throttle = (ms, dir) => { const now = performance.now(); if (now - last < ms) return; last = now; step(dir); };
addEventListener("wheel", e => {
  const d = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
  if (Math.abs(d) < 35) return;
  throttle(350, d > 0 ? 1 : -1);
}, { passive: true });
addEventListener("keydown", e => {
  if (["ArrowRight", "ArrowDown", "PageDown"].includes(e.key)) throttle(200, 1);
  else if (["ArrowLeft", "ArrowUp", "PageUp"].includes(e.key)) throttle(200, -1);
});
addEventListener("pointermove", e => { if (e.pointerType === "mouse") { mouse.x = e.clientX / innerWidth * 2 - 1; mouse.y = -(e.clientY / innerHeight * 2 - 1); } });
// Wischen und Ziehen
let down = null;
mount.addEventListener("pointerdown", e => { down = { x: e.clientX, y: e.clientY }; });
addEventListener("pointerup", e => {
  if (!down) return;
  const dx = e.clientX - down.x, dy = e.clientY - down.y; down = null;
  const d = Math.abs(dx) >= Math.abs(dy) ? -dx : -dy;
  if (Math.abs(d) > 45) throttle(250, d > 0 ? 1 : -1);
});
el("g-next").addEventListener("click", () => step(1));
el("g-prev").addEventListener("click", () => step(-1));
// Auf breiten Bildschirmen steht links der Text: Das Poster rückt in die rechte Bildhälfte (Anteil der Breite, der fürs Poster bleibt)
const free = () => innerWidth > 800 ? .68 : 1;
function fit() {
  camera.aspect = innerWidth / innerHeight;
  const shift = innerWidth * (1 - free()) / 2;
  camera.setViewOffset(innerWidth, innerHeight, -shift, 0, innerWidth, innerHeight);   // verschiebt das Bild nach rechts, ohne die Perspektive zu ändern
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
}
addEventListener("resize", fit);
fit();

// Auf schmalen Bildschirmen weiter weg gehen, damit die ganze Arbeit ins Bild passt
const fitZ = i => {
  const need = widths[i] * 1.12 / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect * free());
  return Math.max(C.cameraZ, need);
};

function frame() {
  requestAnimationFrame(frame);
  current += (target - current) * C.lerp;
  camZ += (fitZ(active) - camZ) * Math.min(1, C.lerp * 1.2);
  scene.fog.near = camZ + 8; scene.fog.far = camZ + 105;   // der Nebel beginnt hinter dem aktuellen Poster, es selbst bleibt klar
  camera.position.x = current * Math.cos(C.wallAngle);
  camera.position.z = camZ - current * Math.sin(C.wallAngle);
  groups.forEach((g, i) => { g.position.x = pos[i] + Math.round((current - pos[i]) / total) * total; });   // Reihe läuft im Kreis
  camera.rotation.x += (mouse.y * C.tilt - camera.rotation.x) * .08;
  camera.rotation.y += (-mouse.x * C.tilt - camera.rotation.y) * .08;
  renderer.render(scene, camera);
}
frame();

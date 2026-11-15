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
  speed: 5.5,         // Tempo der Kamerafahrt (größer = schneller, 5.5 ≈ eine halbe Sekunde pro Poster)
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
let current = 0, target = 0, virtual = 0, last = 0, camZ = C.cameraZ, active = -1, lastT = performance.now();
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
// Mausrad und Trackpad: Ein Wisch = ein Poster. Wir sammeln die Bewegung, lösen einen Schritt aus und
// warten dann, bis der Schwung (Trackpad-Trägheit) vorbei ist, damit nicht gleich das nächste Poster mitspringt.
const W = { acc: 0, lastEvent: 0, lockedAt: 0, locked: false, lastMag: 0 };
addEventListener("wheel", e => {
  const now = performance.now();
  const d = (Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX) * (e.deltaMode === 1 ? 16 : 1);
  const mag = Math.abs(d);
  if (now - W.lastEvent > 160) { W.acc = 0; }                        // neue Geste
  // Sperre löst sich, wenn es kurz still war oder die Bewegung wieder deutlich stärker wird (neuer Wisch im Schwung)
  if (W.locked && (now - W.lastEvent > 140 || (mag > W.lastMag * 1.8 && mag > 30 && now - W.lockedAt > 250) || now - W.lockedAt > 900)) W.locked = false;
  W.lastEvent = now; W.lastMag = mag;
  if (W.locked) return;
  W.acc += d;
  if (Math.abs(W.acc) > 40) { step(W.acc > 0 ? 1 : -1); W.locked = true; W.lockedAt = now; W.acc = 0; }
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
// Serien sind breit: Sie dürfen die ganze Breite nutzen (auch links, über dem Textbereich) und stehen mittig, aber oberhalb des Textes.
const spread = i => !!items[i].serie && innerWidth > 800;
const shiftOf = i => spread(i) ? 0 : innerWidth * (1 - free()) / 2;
let shiftNow = 0;
const applyShift = () => { camera.setViewOffset(innerWidth, innerHeight, -shiftNow, 0, innerWidth, innerHeight); camera.updateProjectionMatrix(); };   // verschiebt das Bild seitlich, ohne die Perspektive zu ändern
function fit() {
  camera.aspect = innerWidth / innerHeight;
  renderer.setSize(innerWidth, innerHeight);
  computeFits();
  shiftNow = shiftOf(active); applyShift();
}
addEventListener("resize", fit);

// Abstand der Kamera so wählen, dass die ganze Arbeit (auch die schräge Wand) sichtbar bleibt.
// Wir probieren Abstände aus, projizieren die Ecken der Arbeit auf den Bildschirm und nehmen den kleinsten, bei dem alles im erlaubten Bereich liegt.
const probe = new THREE.PerspectiveCamera(45, 1, .1, 1000);
let fits = [];
function computeFits() {
  const W = innerWidth, H = innerHeight, wide = W > 800;
  probe.aspect = camera.aspect; probe.updateProjectionMatrix();
  gallery.updateMatrixWorld(true);
  fits = items.map((_, i) => {
    // erlaubter Bereich in Pixeln (Platz für Kopfzeile, Text links, Knöpfe unten)
    probe.setViewOffset(W, H, -shiftOf(i), 0, W, H);
    const xMin = spread(i) ? W * .03 : wide ? W * (1 - free()) + W * .02 : W * .05, xMax = W * (wide ? .97 : .95);
    const yMin = spread(i) ? 70 : wide ? 84 : 96, yMax = H - (spread(i) ? Math.min(205, H * .3) : wide ? 96 : 190);
    const corners = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sy]) => new THREE.Vector3(pos[i] + sx * widths[i] / 2, sy * heights[i] / 2, 0));
    const world = corners.map(v => gallery.localToWorld(v.clone()));
    const ok = z => {
      probe.position.set(pos[i] * Math.cos(C.wallAngle), 0, z - pos[i] * Math.sin(C.wallAngle));
      probe.rotation.set(0, 0, 0); probe.updateMatrixWorld(true);
      return world.every(v => {
        const q = v.clone().project(probe), px = (q.x * .5 + .5) * W, py = (1 - (q.y * .5 + .5)) * H;
        return px >= xMin && px <= xMax && py >= yMin && py <= yMax;
      });
    };
    let lo = 14, hi = 260;
    if (ok(lo)) return lo;
    for (let k = 0; k < 28; k++) { const mid = (lo + hi) / 2; if (ok(mid)) hi = mid; else lo = mid; }
    return hi;
  });
}
const fitZ = i => fits[i] ?? C.cameraZ;
fit();
camZ = fitZ(active);   // gleich im richtigen Abstand starten, ohne Anfahrt

function frame(now = performance.now()) {
  requestAnimationFrame(frame);
  const dt = Math.min(.05, (now - lastT) / 1000); lastT = now;
  const k = reduce ? 1 : 1 - Math.exp(-dt * C.speed);               // gleiche Geschwindigkeit bei 60 und 120 Hz
  current += (target - current) * k;
  camZ += (fitZ(active) - camZ) * (reduce ? 1 : 1 - Math.exp(-dt * C.speed * .8));
  scene.fog.near = camZ + 8; scene.fog.far = camZ + 105;   // der Nebel beginnt hinter dem aktuellen Poster, es selbst bleibt klar
  const want = shiftOf(active);
  if (Math.abs(want - shiftNow) > .2) { shiftNow += (want - shiftNow) * (reduce ? 1 : 1 - Math.exp(-dt * C.speed * .8)); applyShift(); }
  camera.position.x = current * Math.cos(C.wallAngle);
  camera.position.z = camZ - current * Math.sin(C.wallAngle);
  groups.forEach((g, i) => { g.position.x = pos[i] + Math.round((current - pos[i]) / total) * total; });   // Reihe läuft im Kreis
  camera.rotation.x += (mouse.y * C.tilt - camera.rotation.x) * k * .6;
  camera.rotation.y += (-mouse.x * C.tilt - camera.rotation.y) * k * .6;
  renderer.render(scene, camera);
}
frame();

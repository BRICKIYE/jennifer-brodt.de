/* ══════════════════════════════════════════════════════════════
   Trashed Type fürs Web
   Technik wie bei Bracken: eine feste Abnutzungs-Textur „frisst“ Teile
   echter Schrift weg (Dry), verrutschte Kopien beim Drüberfahren (Duplicator).

   So benutzt du es im HTML:
     <h2 class="trash">…</h2>                 → abgerieben (Dry)
     <h2 class="trash" data-wear="0.7">…</h2> → stärker abgerieben (0 bis 1)
     <span class="trash-dup">…</span>         → verrutschte Kopien beim Drüberfahren

   ✏️ EIGENE SCANS: Lege deine Textur-Scans in bilder/texturen/ und trage sie
   unten bei EIGENE_TEXTUREN ein. Weiß = Schrift bleibt, Schwarz = Schrift weg.
   ══════════════════════════════════════════════════════════════ */
(() => {
  // Aufbereitet aus deinen „Washed & Worn“-Texturen (Kontrast + Schwarz-Weiß, 800 px)
  const EIGENE_TEXTUREN = [
    "bilder/texturen/maske-1.jpg",
    "bilder/texturen/maske-2.jpg",
    "bilder/texturen/maske-3.jpg",
    "bilder/texturen/maske-4.jpg",
    "bilder/texturen/maske-5.jpg",
    "bilder/texturen/maske-6.jpg",
  ];
  const SIZE = 640;                       // Darstellungsgröße der Textur in Pixeln

  // ── Erzeugte Textur (bis eigene Scans da sind) ──
  function hash(x, y, s) {
    let h = x * 374761393 + y * 668265263 + s * 1442695041;
    h = (h ^ (h >>> 13)) * 1274126177;
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
  }
  function vnoise(x, y, s) {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = hash(xi, yi, s), b = hash(xi + 1, yi, s), c = hash(xi, yi + 1, s), d = hash(xi + 1, yi + 1, s);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  function makeTexture(seed, wear) {
    const N = SIZE, cv = document.createElement("canvas");
    cv.width = cv.height = N;
    const ctx = cv.getContext("2d"), im = ctx.createImageData(N, N);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      let big = 0, amp = 1, f = 1 / 170;
      for (let o = 0; o < 4; o++) { big += vnoise(i * f, j * f, seed + o) * amp; amp *= .5; f *= 2.1; }
      big /= 1.875;
      const fine = vnoise(i / 3.2, j / 3.2, seed + 9);
      const zone = (big - (.8 - wear * .42)) * 9;                       // große abgeriebene Stellen
      const near = Math.min(1, Math.max(0, zone + .6));
      const chip = fine < (.1 + wear * .22) * near;                     // Abplatzer am Rand der Stellen
      const keep = zone > .5 || chip ? 0 : 255;
      const p = (j * N + i) * 4;
      im.data[p] = im.data[p + 1] = im.data[p + 2] = keep; im.data[p + 3] = 255;
    }
    ctx.putImageData(im, 0, 0);
    ctx.strokeStyle = "#000";                                           // Kratzer
    for (let s = 0; s < 10 + wear * 26; s++) {
      ctx.lineWidth = .6 + hash(s, 1, seed) * 1.6;
      const sx = hash(s, 2, seed) * N, sy = hash(s, 3, seed) * N;
      const ang = (hash(s, 4, seed) - .5) * .8, len = 40 + hash(s, 5, seed) * 200;
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + Math.cos(ang) * len, sy + Math.sin(ang) * len); ctx.stroke();
    }
    return cv.toDataURL("image/png");
  }

  // Echte Texturen: je nach Abnutzung verschwinden nur die dunkelsten Stellen (wenig)
  // oder auch hellere Spuren (viel). Weiche Kante, damit es nach Druck aussieht, nicht nach Schere.
  const loaded = EIGENE_TEXTUREN.map(src => new Promise(res => {
    const im = new Image();
    im.onload = () => res(im); im.onerror = () => res(null);
    im.src = src;
  }));
  const cache = {};
  function thresholdTexture(im, wear) {
    const N = 800, cv = document.createElement("canvas");
    cv.width = cv.height = N;
    const ctx = cv.getContext("2d");
    ctx.filter = "blur(2px)";                         // feines Korn weg, nur Kratzer und Knicke bleiben
    ctx.drawImage(im, 0, 0, N, N);
    ctx.filter = "none";
    const d = ctx.getImageData(0, 0, N, N), px = d.data;
    // Abnutzung = Anteil der Fläche, der wegfällt (wear 0.1 ≈ 1,5 %), gleich stark bei jeder Textur
    const hist = new Uint32Array(256);
    for (let p = 0; p < px.length; p += 4) hist[px[p]]++;
    const target = (px.length / 4) * Math.min(.6, wear * .15);
    let acc = 0, level = 0;
    while (level < 255 && acc + hist[level] <= target) acc += hist[level++];
    const t = level / 255, soft = .02;               // schmale Kante = voller Kontrast
    for (let p = 0; p < px.length; p += 4) {
      const v = px[p] / 255;
      let k = (v - (t - soft)) / (2 * soft);
      k = k < 0 ? 0 : k > 1 ? 1 : k;
      k = k * k * (3 - 2 * k);
      px[p] = px[p + 1] = px[p + 2] = k * 255; px[p + 3] = 255;
    }
    ctx.putImageData(d, 0, 0);
    return cv.toDataURL("image/png");
  }
  async function texture(wear, i) {
    if (EIGENE_TEXTUREN.length) {
      const n = i % EIGENE_TEXTUREN.length, im = await loaded[n];
      if (im) {
        const key = n + ":" + wear.toFixed(2);
        return cache[key] || (cache[key] = thresholdTexture(im, wear));
      }
    }
    const key = "gen:" + wear.toFixed(1);
    return cache[key] || (cache[key] = makeTexture(11 + Math.round(wear * 10), wear));
  }

  function mask(el, url, i) {
    // Textur wächst mit der Schriftgröße mit, damit die Spuren auf dem Handy nicht gröber wirken
    const fs = parseFloat(getComputedStyle(el).fontSize) || 40;
    const size = Math.round(Math.max(240, fs * 9));
    const x = Math.round(hash(i, 7, 3) * size), y = Math.round(hash(i, 8, 3) * size);
    el.style.webkitMaskImage = el.style.maskImage = `url(${url})`;
    el.style.webkitMaskSize = el.style.maskSize = `${size}px ${size}px`;
    el.style.webkitMaskPosition = el.style.maskPosition = `${-x}px ${-y}px`;
    el.style.maskMode = "luminance";
  }

  async function init() {
    // Dry: jede Überschrift bekommt eine andere Textur und einen anderen Ausschnitt
    document.querySelectorAll(".trash").forEach(async (el, i) => {
      const wear = parseFloat(el.dataset.wear || "0.45");
      mask(el, await texture(wear, i), i + 1);
    });
    // Duplicator: unsichtbare Kopien, die beim Drüberfahren verrutschen
    document.querySelectorAll(".trash-dup").forEach(async (el, i) => {
      if (el.dataset.dupReady) return;
      el.dataset.dupReady = "1";
      el.style.position = "relative";
      el.style.display = "inline-block";
      const url = await texture(.55, i + 2);
      const text = el.textContent;
      const main = document.createElement("span");
      main.className = "dup-main";
      main.textContent = text;
      el.textContent = "";
      el.appendChild(main);                 // das Original bleibt sauber, nur die Kopien sind abgenutzt
      [[.5, 1], [.28, 2], [.14, 3], [.07, 4]].forEach(([o, k]) => {
        const c = document.createElement("span");
        c.className = "dup-copy";
        c.setAttribute("aria-hidden", "true");
        c.textContent = text;
        c.style.setProperty("--o", o);
        c.style.setProperty("--k", k);
        mask(c, url, i * 5 + k);
        el.appendChild(c);
      });
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();

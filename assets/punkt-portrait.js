/* Porträt aus Punkten (wie ein Rasterbild): Dein Foto wird in ein Punktraster umgerechnet.
   Dunkle Stellen = große Punkte, helle = kleine. Die Punkte atmen leicht; die Maus schiebt sie weg und färbt sie pink.
   Ohne JavaScript oder mit „Bewegung reduzieren" bleibt das normale Foto bzw. ein ruhiges Punktbild. */
(() => {
  const fig = document.querySelector("[data-dotpic]");
  if (!fig) return;
  const cv = fig.querySelector("canvas"), ctx = cv.getContext("2d");
  if (!ctx) return;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const D = {
    crop: .44,       // Ausschnitt des Fotos (Anteil der Bildbreite): kleiner = näher am Gesicht
    cx: .52, cy: .5,  // Mitte des Ausschnitts im Foto
    dots: 112,        // Punkte pro Bildbreite (mehr = feiner)
    gap: .92,        // größter Punkt im Verhältnis zum Rasterabstand (1 = Punkte berühren sich)
    reach: .2,       // Wirkungskreis der Maus (Anteil der Bildbreite)
    push: .9,        // wie weit Punkte weggeschoben werden (in Rasterabständen)
    swell: .55,      // wie stark Punkte im Mauskreis wachsen
    wave: .05,       // leichtes Atmen der Punkte
    intro: 1.6,      // Sekunden, in denen sich das Bild aufbaut
  };
  const img = new Image();
  img.decoding = "async";
  img.onload = () => { fig.classList.add("dots"); start(); };
  img.src = fig.dataset.src;

  let size = 0, dpr = 1, cell = 0, cells = [], mouse = { x: -1e5, y: -1e5 }, visible = true, t0 = 0, raf = 0;
  let ink = "#14110f", pink = "#ff00a8";
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const ease = t => t * t * (3 - 2 * t);

  function build() {
    size = Math.round(fig.clientWidth);
    if (!size) return false;
    dpr = Math.min(devicePixelRatio || 1, 2);
    cv.width = cv.height = Math.round(size * dpr);
    cv.style.width = cv.style.height = size + "px";
    const n = D.dots; cell = size / n;
    const off = document.createElement("canvas"); off.width = off.height = n;
    const o = off.getContext("2d", { willReadFrequently: true });
    const w = img.naturalWidth, h = img.naturalHeight, c0 = D.crop;      // nur den mittleren Ausschnitt (Gesicht), sonst ist es zu klein
    o.drawImage(img, (D.cx - c0 / 2) * w, (D.cy - c0 / 2) * h, c0 * w, c0 * h, 0, 0, n, n);
    const px = o.getImageData(0, 0, n, n).data;
    const R = n / 2 * .985, c = (n - 1) / 2, list = [], vals = [];
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const dx = i - c, dy = j - c, d = Math.hypot(dx, dy);
      if (d > R) continue;
      const k = (j * n + i) * 4, l = (.2126 * px[k] + .7152 * px[k + 1] + .0722 * px[k + 2]) / 255;
      list.push({ i, j, l, d: d / R }); vals.push(l);
    }
    // Helligkeit auf den ganzen Bereich strecken, sonst bleibt das dunkle Foto fast schwarz
    vals.sort((a, b) => a - b);
    const lo = vals[Math.floor(vals.length * .05)], hi = vals[Math.floor(vals.length * .975)] || 1;
    cells = list.map(p => {
      const v = clamp((p.l - lo) / Math.max(.05, hi - lo));
      return { x: (p.i + .5) * cell, y: (p.j + .5) * cell, r: 1 - Math.pow(v, .78), d: p.d };   // r: 1 = dunkel = großer Punkt
    });
    const cs = getComputedStyle(fig);
    ink = cs.getPropertyValue("--ink").trim() || ink; pink = cs.getPropertyValue("--pink").trim() || pink;
    return true;
  }

  function draw(now) {
    const t = (now - t0) / 1000;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);
    const reach = D.reach * size, rr = reach * reach, maxR = cell * .5 * D.gap;
    const show = reduce ? 1 : clamp(t / D.intro);
    for (const p of cells) {
      // Aufbau: von der Mitte nach außen wachsen die Punkte
      const grow = reduce ? 1 : ease(clamp((show * 1.7 - p.d * .7)));
      if (grow <= 0) continue;
      let x = p.x, y = p.y, r = (.06 + .94 * p.r) * maxR;
      if (!reduce) r *= 1 + Math.sin(t * .9 + p.x * .035 + p.y * .028) * D.wave;
      const dx = x - mouse.x, dy = y - mouse.y, d2 = dx * dx + dy * dy;
      let f = 0;
      if (d2 < rr) {
        const d = Math.sqrt(d2) || 1; f = 1 - d / reach; f *= f;
        x += dx / d * f * cell * D.push; y += dy / d * f * cell * D.push;
        r *= 1 + f * D.swell;
      }
      r *= grow;
      ctx.fillStyle = f > .08 ? pink : ink;
      ctx.beginPath(); ctx.arc(x, y, Math.max(.2, r), 0, 6.2832); ctx.fill();
    }
  }

  function loop(now) {
    raf = 0;
    draw(now);
    if (!reduce && visible && !document.hidden) raf = requestAnimationFrame(loop);
  }
  const kick = () => { if (!raf) raf = requestAnimationFrame(loop); };

  function start() {
    if (!build()) { requestAnimationFrame(start); return; }
    t0 = performance.now();
    kick();
    new ResizeObserver(() => { if (Math.round(fig.clientWidth) !== size) { build(); kick(); } }).observe(fig);
    new IntersectionObserver(es => { visible = es[0].isIntersecting; if (visible) kick(); }).observe(fig);
    document.addEventListener("visibilitychange", kick);
    if (!reduce) {
      addEventListener("pointermove", e => {
        const r = cv.getBoundingClientRect();
        mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top; kick();
      }, { passive: true });
      document.addEventListener("pointerleave", () => { mouse.x = mouse.y = -1e5; });
    }
  }
})();

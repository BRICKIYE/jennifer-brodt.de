/* ══════════════════════════════════════════════════════════════
   Schreibmaschine & Kopierer fürs Web
   Wie bei aquirin.com sieht der Text aus wie getippt, kopiert und gescannt,
   bleibt aber echter Text: markierbar, durchsuchbar, für Screenreader lesbar.

   So funktioniert es:
   – Der echte Text bleibt an seinem Platz, wird nur unsichtbar (transparent).
   – Darüber malt ein Canvas jeden Buchstaben genau an dieselbe Stelle,
     mit leichtem Versatz, ungleichmäßiger Farbe, Doppelanschlägen und Tonerkorn.

   Im HTML:  <h3 class="typed">…</h3>
   Optional: data-ink="0.8"  (0 = sauber, 1 = stark verbraucht)
   ══════════════════════════════════════════════════════════════ */
(() => {
  const FONT = '"Courier Prime", "Courier New", monospace';

  function hash(x, y, s) {
    let h = (x | 0) * 374761393 + (y | 0) * 668265263 + (s | 0) * 1442695041;
    h = (h ^ (h >>> 13)) * 1274126177;
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
  }
  function vnoise(x, y, s) {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = hash(xi, yi, s), b = hash(xi + 1, yi, s), c = hash(xi, yi + 1, s), d = hash(xi + 1, yi + 1, s);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }

  function render(el, seed) {
    const old = el.querySelector(":scope > canvas.typed-canvas");
    if (old) old.remove();
    const cs = getComputedStyle(el);
    if (!el.dataset.inkColor) el.dataset.inkColor = cs.color;
    const ink = el.dataset.inkColor;
    const wear = parseFloat(el.dataset.ink || "0.5");
    el.style.position = "relative";
    el.style.color = "transparent";
    el.style.fontFamily = FONT;

    const box = el.getBoundingClientRect();
    if (!box.width) return;
    const dpr = Math.min(devicePixelRatio || 1, 2), pad = 6;
    const cv = document.createElement("canvas");
    cv.className = "typed-canvas";
    cv.setAttribute("aria-hidden", "true");
    cv.width = Math.ceil((box.width + pad * 2) * dpr);
    cv.height = Math.ceil((box.height + pad * 2) * dpr);
    Object.assign(cv.style, { position: "absolute", left: -pad + "px", top: -pad + "px",
      width: box.width + pad * 2 + "px", height: box.height + pad * 2 + "px", pointerEvents: "none" });
    const ctx = cv.getContext("2d");
    ctx.scale(dpr, dpr);
    const fs = parseFloat(cs.fontSize);
    ctx.font = `${cs.fontWeight} ${fs}px ${FONT}`;
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = ink;

    // Jeden Buchstaben an seiner echten Position zeichnen
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    let n = 0, node;
    while ((node = walker.nextNode())) {
      for (let i = 0; i < node.length; i++) {
        const ch = node.data[i];
        if (!ch.trim()) continue;
        range.setStart(node, i); range.setEnd(node, i + 1);
        const r = range.getClientRects()[0];
        if (!r) continue;
        n++;
        const x = r.left - box.left + pad, base = r.top - box.top + pad + r.height * .8;
        const jx = (hash(n, 1, seed) - .5) * fs * .04;            // Typenhebel trifft nie ganz gleich
        const jy = (hash(n, 2, seed) - .5) * fs * .06;
        const rot = (hash(n, 3, seed) - .5) * .035;
        const alpha = 1 - hash(n, 4, seed) * (.25 + wear * .35);    // Farbband mal voller, mal leerer
        ctx.save();
        ctx.translate(x + jx, base + jy);
        ctx.rotate(rot);
        ctx.globalAlpha = alpha;
        ctx.shadowColor = ink; ctx.shadowBlur = fs * .025;        // Tinte läuft minimal ins Papier
        ctx.fillText(ch, 0, 0);
        if (hash(n, 5, seed) < .12 + wear * .1) {                 // Doppelanschlag
          ctx.globalAlpha = alpha * .45;
          ctx.fillText(ch, fs * .025, -fs * .02);
        }
        if (hash(n, 6, seed) < .25) {                              // obere Hälfte schwächer (Farbband verrutscht)
          ctx.globalCompositeOperation = "destination-out";
          ctx.globalAlpha = .25 + hash(n, 7, seed) * .3;
          ctx.fillRect(-fs * .1, -fs * 1.1, fs * .8, fs * .55);
        }
        ctx.restore();
      }
    }

    // Kopierer: Tonerkorn, kleine Fehlstellen, ein paar Staubpunkte
    const W = cv.width, H = cv.height, img = ctx.getImageData(0, 0, W, H), px = img.data;
    const grain = 1.6 * dpr, drop = .03 + wear * .06;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const p = (y * W + x) * 4;
      if (!px[p + 3]) continue;
      const g = vnoise(x / grain, y / grain, seed + 11);
      let a = px[p + 3] * (.72 + .28 * g);
      if (hash(x, y, seed + 21) < drop * (1.4 - g)) a *= .15;
      px[p + 3] = a;
    }
    ctx.putImageData(img, 0, 0);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = ink;
    const specks = Math.round(box.width * box.height / 3500 * (0.4 + wear));
    for (let s = 0; s < specks; s++) {
      ctx.globalAlpha = .25 + hash(s, 8, seed) * .5;
      const r = (.4 + hash(s, 9, seed) * .9) * dpr;
      ctx.beginPath(); ctx.arc(hash(s, 10, seed) * W, hash(s, 11, seed) * H, r, 0, 6.283); ctx.fill();
    }
    el.appendChild(cv);
  }

  let items = [];
  function renderAll() { items.forEach((el, i) => render(el, 101 + i * 7)); }
  async function init() {
    items = [...document.querySelectorAll(".typed")];
    if (!items.length) return;
    items.forEach(el => { el.style.fontFamily = FONT; });
    try { await document.fonts.load(`16px "Courier Prime"`); await document.fonts.ready; } catch (e) {}
    renderAll();
    let t;
    addEventListener("resize", () => { clearTimeout(t); t = setTimeout(renderAll, 150); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();

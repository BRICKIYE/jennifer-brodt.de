/* Testvariante „marker": Ein neongelber Strich wandert durch die Seite.
   Er unterstreicht im Hero den Spruch, dann „ich bin", markiert die Überschriften und endet als Knopf am Kontakt. */
(() => {
  const hero = document.querySelector(".hero"), h1 = hero && hero.querySelector("h1");
  if (!h1) return;

  // Stellschrauben
  const M = {
    spin: 18,     // Drehung unterwegs, in Grad
    rest: .3,     // wie lange der Strich an einer Station ruht (0 = gar nicht, .45 = lange)
    glide: .16,   // Nachgleiten: 1 = sofort, kleiner = weicher
  };

  // Rechteck um den Text eines Elements (nicht um die ganze Zeile)
  const textRect = el => { const r = document.createRange(); r.selectNodeContents(el); return r.getBoundingClientRect(); };
  const under = (el, thick) => () => { const r = textRect(el); const h = Math.max(8, r.height * thick); return { x: r.left, y: r.bottom - h * .4, w: r.width, h }; };
  const over = (el, pad) => () => { const r = textRect(el); return { x: r.left - pad, y: r.top + r.height * .08, w: r.width + pad * 2, h: r.height * .9 }; };
  const q = s => document.querySelector(s);

  // Die Stationen in der Reihenfolge der Seite. ink = wirkt wie echter Textmarker (Text bleibt lesbar)
  const stations = [
    { el: h1, rect: () => { const r = h1.getBoundingClientRect(); return { x: r.left, y: r.bottom + 14, w: Math.min(r.width * .62, 420), h: 12 }; }, rot: -2, top: true },
    { el: q(".about h2 .accent"), make: el => under(el, .16), rot: -1.5 },
    { el: q("#skills h2"), make: el => over(el, 8), rot: -1, ink: true },
    { el: q("#work h2"), make: el => over(el, 8), rot: 1, ink: true },
    { el: q("#contact .mail"), make: el => over(el, 14), rot: -1.5, ink: true },
  ].filter(s => s.el).map(s => ({ ...s, rect: s.rect || s.make(s.el) }));
  if (stations.length < 2) return;

  const bar = document.createElement("div");
  bar.className = "marker"; bar.setAttribute("aria-hidden", "true");
  document.body.appendChild(bar);

  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = t => t * t * (3 - 2 * t);
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let cur = null;

  function frame() {
    const vh = innerHeight, y = scrollY;
    // Scrollstelle, an der eine Station „dran" ist (sie steht dann etwas über der Bildmitte)
    const at = s => s.top ? 0 : Math.max(1, s.el.getBoundingClientRect().top + y - vh * .42);
    let i = 0;
    while (i < stations.length - 2 && y >= at(stations[i + 1])) i++;
    const a = stations[i], b = stations[i + 1], a0 = at(a), b0 = at(b);
    let f = clamp((y - a0) / Math.max(1, b0 - a0));
    if (i === 0) f = Math.max(f, parseFloat(hero.style.getPropertyValue("--p")) || 0);  // der Zoom nimmt den Strich mit
    f = ease(clamp((f - M.rest) / (1 - 2 * M.rest)));

    const ra = a.rect(), rb = b.rect();
    const goal = {
      x: lerp(ra.x, rb.x, f), y: lerp(ra.y, rb.y, f), w: lerp(ra.w, rb.w, f), h: lerp(ra.h, rb.h, f),
      rot: lerp(a.rot, b.rot, f) + Math.sin(f * Math.PI) * M.spin,
    };
    if (!cur || still) cur = goal;
    else for (const k in goal) cur[k] += (goal[k] - cur[k]) * (k === "y" ? Math.max(M.glide, .5) : M.glide);  // senkrecht fast direkt, sonst hinkt er dem Scrollen hinterher
    bar.classList.toggle("ink", !!(f > .5 ? b.ink : a.ink));
    bar.style.width = cur.w + "px"; bar.style.height = cur.h + "px";
    bar.style.transform = `translate(${cur.x}px, ${cur.y}px) rotate(${cur.rot}deg)`;
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();

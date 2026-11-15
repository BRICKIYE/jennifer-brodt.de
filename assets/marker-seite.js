/* Wandernder Textmarker für Unterseiten (z. B. Projektseiten).
   Jedes Element mit data-mark ist eine Station. Der neongelbe Balken liegt auf der ersten
   und wandert beim Scrollen mit einer kurzen Animation zur jeweils nächsten Überschrift. */
(() => {
  const els = [...document.querySelectorAll("[data-mark]")];
  if (!els.length) return;

  // Stellschrauben (gleich wie auf der Startseite, assets/neon-marker.js)
  const M = {
    move: .6,      // Sekunden: Wechsel zwischen zwei Stationen
    spin: 7,       // Drehung unterwegs, in Grad
    trigger: .68,  // eine Station ist dran, sobald sie so weit oben im Bild steht (0 = ganz oben, 1 = ganz unten)
    pad: .1,       // wie weit der Balken links und rechts über den Text hinausragt (in Schriftgrößen)
  };

  const textRect = el => { const r = document.createRange(); r.selectNodeContents(el); return r.getBoundingClientRect(); };
  const stations = els.map((el, i) => ({
    el, rot: i % 2 ? 1 : -1,
    rect: () => { const r = textRect(el), pad = parseFloat(getComputedStyle(el).fontSize) * M.pad;
      return { x: r.left - pad, y: r.top + r.height * .06, w: r.width + pad * 2, h: r.height * .92 }; },
  }));

  const bar = document.createElement("div");
  bar.className = "marker ink"; bar.setAttribute("aria-hidden", "true");
  document.body.appendChild(bar);

  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const lerp = (a, b, t) => a + (b - a) * t;
  let at = -1, tween = null, cur = null;

  function wanted() {
    let i = 0;
    for (let k = 1; k < stations.length; k++) if (stations[k].el.getBoundingClientRect().top < innerHeight * M.trigger) i = k;
    if (scrollY + innerHeight >= document.documentElement.scrollHeight - 4) i = stations.length - 1;   // ganz unten: letzte Station
    return i;
  }
  function frame(now) {
    const w = wanted();
    if (w !== at) {
      const snap = cur ? { ...cur, y: cur.y + scrollY } : null;   // Startpunkt wandert beim Scrollen mit
      tween = snap ? { from: () => ({ ...snap, y: snap.y - scrollY }), rot0: cur.rot, start: now, dur: still ? 0 : M.move } : null;
      at = w;
    }
    const S = stations[at];
    let r = S.rect(), rot = S.rot;
    if (tween) {
      const t = tween.dur ? Math.min(1, (now - tween.start) / 1000 / tween.dur) : 1, e = ease(t), a = tween.from();
      r = { x: lerp(a.x, r.x, e), y: lerp(a.y, r.y, e), w: lerp(a.w, r.w, e), h: lerp(a.h, r.h, e) };
      rot = lerp(tween.rot0, S.rot, e) + Math.sin(e * Math.PI) * M.spin;
      if (t >= 1) tween = null;
    }
    cur = { ...r, rot };
    bar.style.width = r.w + "px"; bar.style.height = r.h + "px";
    bar.style.transform = `translate(${r.x}px, ${r.y}px) rotate(${rot}deg)`;
    requestAnimationFrame(frame);
  }
  document.fonts ? document.fonts.ready.then(() => requestAnimationFrame(frame)) : requestAnimationFrame(frame);
})();

/* Neongelber Textmarker.
   1) Hero: hinter jeder Zeile des Spruchs liegt ein Balken (die Schrift darauf ist dunkel).
   2) Danach wandert ein Balken durch die Seite: Er unterstreicht „ich bin" (am Anfang des ersten Absatzes) und markiert die Überschriften der Bereiche.
      Er steht immer an einer Station und wechselt mit einer kurzen Animation zur nächsten. */
(() => {
  const hero = document.querySelector(".hero"), h1 = hero && hero.querySelector("h1[data-dot-type]");
  const band = document.querySelector(".band");
  if (!h1) return;

  // Stellschrauben
  const M = {
    pad: .16,      // Hero: wie weit ein Balken links und rechts über die Zeile hinausragt (in Schriftgrößen)
    tilt: 1,       // Hero: Schräglage der Balken in Grad (abwechselnd links/rechts)
    move: .6,      // Sekunden: Wechsel zwischen zwei Stationen
    spin: 7,       // Drehung unterwegs, in Grad
    turn: 180,     // Drehung beim Flug aus dem Hero zu „ich bin" (180 = halbe Umdrehung)
    trigger: .68,  // eine Station ist dran, sobald sie so weit oben im Bild steht (0 = ganz oben, 1 = ganz unten)
  };

  /* ── 1) Balken hinter jeder Zeile des Spruchs ── */
  function lineBars() {
    h1.classList.add("barred");   // macht die Überschrift zum Bezugspunkt für die Maße
    h1.querySelectorAll(".line-bar").forEach(b => b.remove());
    const lines = new Map();
    h1.querySelectorAll(".w").forEach(w => {
      const key = Math.round(w.offsetTop / 4);
      const L = lines.get(key) || { top: w.offsetTop, h: w.offsetHeight, l: 1e9, r: -1e9 };
      L.l = Math.min(L.l, w.offsetLeft); L.r = Math.max(L.r, w.offsetLeft + w.offsetWidth);
      lines.set(key, L);
    });
    const pad = parseFloat(getComputedStyle(h1).fontSize) * M.pad;
    [...lines.values()].forEach((L, i) => {
      const b = document.createElement("span"); b.className = "line-bar"; b.setAttribute("aria-hidden", "true");
      b.dataset.rot = i % 2 ? M.tilt : -M.tilt;
      b.style.cssText = `left:${L.l - pad}px; top:${L.top + L.h * .05}px; width:${L.r - L.l + pad * 2}px; height:${L.h * .9}px; transform:rotate(${i % 2 ? M.tilt : -M.tilt}deg)`;
      h1.appendChild(b);
    });
  }
  lineBars();
  addEventListener("resize", lineBars);
  document.fonts && document.fonts.ready.then(lineBars);

  /* ── 2) Der wandernde Balken ── */
  const q = s => document.querySelector(s);
  const textRect = el => { const r = document.createRange(); r.selectNodeContents(el); return r.getBoundingClientRect(); };
  const over = (el, pad) => () => { const r = textRect(el); return { x: r.left - pad, y: r.top + r.height * .06, w: r.width + pad * 2, h: r.height * .92 }; };
  const under = (el, thick) => () => { const r = textRect(el); const h = Math.max(8, r.height * thick); return { x: r.left, y: r.bottom - h * .5, w: r.width, h }; };
  // ink = liegt wie echter Textmarker über dem Text (heller Grund). Ohne ink: deckender Strich unter dem Text (farbiger Grund).
  const stations = [
    q(".about .hang") && { el: q(".about .hang"), rect: under(q(".about .hang"), .2), rot: -1.5 },
    q("#skills h2") && { el: q("#skills h2"), rect: over(q("#skills h2"), 8), rot: -1, ink: true },
    q("#work h2") && { el: q("#work h2"), rect: over(q("#work h2"), 8), rot: 1, ink: true },
    q("#contact .mail") && { el: q("#contact .mail"), rect: over(q("#contact .mail"), 14), rot: -1, ink: true },
  ].filter(Boolean);
  if (!band || !stations.length) return;

  const bar = document.createElement("div");
  bar.className = "marker"; bar.setAttribute("aria-hidden", "true"); bar.style.opacity = 0;
  document.body.appendChild(bar);

  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const lerp = (a, b, t) => a + (b - a) * t;
  let at = -1, tween = null, cur = null;   // at = -1: noch im Hero, der Balken ist nicht zu sehen

  function wanted() {
    if (band.getBoundingClientRect().top > innerHeight * .5) return -1;
    let i = 0;
    for (let k = 1; k < stations.length; k++) if (stations[k].el.getBoundingClientRect().top < innerHeight * M.trigger) i = k;
    return i;
  }
  // Flug aus dem Hero: Der Balken der letzten Zeile bleibt beim Zoom im Bild, dreht sich und landet unter „ich bin".
  // Gesteuert vom Zoom der Lampe (--p am Hero: 0 = Hero, 1 = angekommen), läuft also auch rückwärts.
  let home = null;   // Position des letzten Zeilenbalkens im Hero (gemerkt, solange nicht gezoomt wird)
  function flight(p) {
    const last = h1.querySelector(".line-bar:last-child");
    if (!last) return false;
    if (p <= 0) {
      const r = h1.getBoundingClientRect();
      if (scrollY < 4) home = { x: r.left + last.offsetLeft, y: r.top + last.offsetTop, w: last.offsetWidth, h: last.offsetHeight, rot: +last.dataset.rot || 0 };
      last.style.visibility = "";
      return false;
    }
    if (!home) return false;
    const S = stations[0], t = S.rect(), top = band.getBoundingClientRect().top;
    const to = { ...t, y: t.y - top };                       // wo „ich bin" steht, sobald der Bereich oben im Bild ist
    const e = ease(Math.min(1, p / .92));
    const r = { x: lerp(home.x, to.x, e), y: lerp(home.y, to.y, e), w: lerp(home.w, to.w, e), h: lerp(home.h, to.h, e) };
    const rot = lerp(home.rot, S.rot + M.turn, e);
    last.style.visibility = "hidden";
    at = 0; tween = null; cur = { ...r, rot: S.rot };
    bar.style.opacity = 1; bar.classList.remove("ink");
    bar.style.width = r.w + "px"; bar.style.height = r.h + "px";
    bar.style.transform = `translate(${r.x}px, ${r.y}px) rotate(${rot}deg)`;
    return true;
  }

  function frame(now) {
    if (flight(parseFloat(hero.style.getPropertyValue("--p")) || 0)) { requestAnimationFrame(frame); return; }
    const w = wanted();
    if (w !== at) {
      if (w >= 0) {
        // Start: von der letzten Position; beim ersten Auftauchen wächst der Balken von links aus dem Nichts
        const snap = at >= 0 && cur ? { ...cur, y: cur.y + scrollY } : null;
        const to = stations[w].rect;
        tween = { from: () => snap ? { ...snap, y: snap.y - scrollY } : { ...to(), w: 0 }, to, rot0: snap ? cur.rot : stations[w].rot,
                  start: now + (snap || still ? 0 : 750), dur: still ? 0 : M.move, inkFrom: at >= 0 && !!stations[at].ink };
      } else tween = null;
      at = w;
    }
    if (at < 0) { bar.style.opacity = 0; cur = null; }
    else {
      const S = stations[at];
      let r = S.rect(), rot = S.rot, ink = !!S.ink;
      if (tween) {
        const t = tween.dur ? Math.max(0, Math.min(1, (now - tween.start) / 1000 / tween.dur)) : 1, e = ease(t), a = tween.from();
        r = { x: lerp(a.x, r.x, e), y: lerp(a.y, r.y, e), w: lerp(a.w, r.w, e), h: lerp(a.h, r.h, e) };
        rot = lerp(tween.rot0, S.rot, e) + Math.sin(e * Math.PI) * M.spin;
        if (e < .5) ink = tween.inkFrom;
        if (t >= 1) tween = null;
      }
      cur = { ...r, rot };
      bar.style.opacity = 1;
      bar.classList.toggle("ink", ink);
      const sw = r.w.toFixed(1) + "px", sh = r.h.toFixed(1) + "px";   // Größe nur schreiben, wenn sie sich ändert (spart Layout bei jedem Bild)
      if (sw !== bar._w) { bar.style.width = bar._w = sw; }
      if (sh !== bar._h) { bar.style.height = bar._h = sh; }
      bar.style.transform = `translate(${r.x}px, ${r.y}px) rotate(${rot}deg)`;
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();

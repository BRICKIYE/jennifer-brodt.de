/* Seitenweises Scrollen (wie Folien): Ab „Über mich" springt ein kleiner Scroll-Impuls weich zum nächsten Bereich.
   Ist ein Bereich höher als der Bildschirm, scrollt man darin normal, bis der Rand erreicht ist; erst der nächste Impuls blättert weiter.
   Nur am Desktop und nur ohne „Bewegung reduzieren". Der Hero (Zoom) bleibt bei lava-hero.js. */
(() => {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const desktop = matchMedia("(min-width: 1081px)");
  const ids = ["about", "skills", "work", "contact"];
  const secs = ids.map(id => document.getElementById(id)).filter(Boolean);
  if (reduce || secs.length < 2) return;

  const P = {
    duration: .85,   // Sekunden pro Seitenwechsel (kurze Strecken etwas schneller)
    pause: 170,      // ms ohne Mausrad-Ereignis = neue Geste (sonst läuft das Nachrollen des Trackpads weiter)
    edge: 60,        // so viel Überschuss (px) am Rand eines hohen Bereichs, bevor weitergeblättert wird
  };
  const root = document.documentElement;
  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const maxScroll = () => Math.max(0, root.scrollHeight - innerHeight);

  // Seitenränder: lo = Oberkante des Bereichs, hi = Stand, bei dem seine Unterkante unten im Bild liegt
  function pages() {
    const max = maxScroll(), vh = innerHeight;
    return secs.map(s => {
      const r = s.getBoundingClientRect(), top = r.top + scrollY;
      const lo = Math.min(Math.round(top), max);
      const hi = Math.max(lo, Math.min(Math.round(top + r.height - vh), max));
      return { lo, hi };
    });
  }
  const current = pg => {
    let i = -1;
    for (let k = 0; k < pg.length; k++) if (scrollY >= pg[k].lo - 4) i = k;
    return i;
  };

  let anim = null, consumed = false, over = 0;
  const W = { last: 0, mag: 0 };

  function glide(to) {
    const from = scrollY, dist = Math.abs(to - from);
    if (dist < 2) return;
    const dur = P.duration * 1000 * Math.min(1, .55 + dist / innerHeight * .45);
    const t0 = performance.now(), old = root.style.scrollBehavior;
    root.style.scrollBehavior = "auto";
    anim = true;
    const tick = now => {
      const k = Math.min(1, (now - t0) / dur);
      scrollTo(0, from + (to - from) * ease(k));
      if (k < 1) requestAnimationFrame(tick);
      else { root.style.scrollBehavior = old; anim = null; consumed = true; over = 0; W.last = performance.now(); }
    };
    requestAnimationFrame(tick);
  }

  // dir: +1 nach unten, -1 nach oben, amount: gewünschte Strecke (px), fresh: neue Geste?
  function step(dir, amount, fresh) {
    const pg = pages(), i = current(pg);
    if (i < 0) return false;                              // noch im Hero: gehört lava-hero.js
    const here = pg[i];
    if (dir > 0) {
      if (scrollY < here.hi - 2) { scrollTo(0, Math.min(here.hi, scrollY + amount)); over = 0; return true; }
      if (i === pg.length - 1) return scrollY < maxScroll() - 1 ? (scrollTo(0, Math.min(maxScroll(), scrollY + amount)), true) : true;
      if (consumed && !fresh) return true;                // Nachrollen derselben Geste: ignorieren
      over += Math.abs(amount);
      if (!fresh && over < P.edge) return true;
      consumed = false; glide(pg[i + 1].lo); return true;
    }
    if (scrollY > here.hi + 2) { glide(here.hi); return true; }
    if (scrollY > here.lo + 2) { scrollTo(0, Math.max(here.lo, scrollY - amount)); over = 0; return true; }
    if (i === 0) return false;                            // Oberkante von „Über mich": zurück in den Hero macht lava-hero.js
    if (consumed && !fresh) return true;
    over += Math.abs(amount);
    if (!fresh && over < P.edge) return true;
    consumed = false; glide(pg[i - 1].hi); return true;
  }

  const inScrollable = (el, dy) => {
    for (; el instanceof Element && el !== document.body; el = el.parentElement) {
      const cs = getComputedStyle(el);
      if (/(auto|scroll)/.test(cs.overflowY) && el.scrollHeight > el.clientHeight + 1) {
        if (dy > 0 ? el.scrollTop + el.clientHeight < el.scrollHeight - 1 : el.scrollTop > 0) return true;
      }
    }
    return false;
  };

  addEventListener("wheel", e => {
    if (!desktop.matches || e.defaultPrevented || e.ctrlKey) return;
    const dy = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1);
    if (Math.abs(e.deltaX) > Math.abs(dy) || !dy) return;                // seitwärts (Galerie) bleibt unberührt
    if (anim) { e.preventDefault(); W.last = performance.now(); return; }
    if (inScrollable(e.target, dy)) return;                               // z. B. die Notizen-Leiste scrollt für sich
    const now = performance.now(), mag = Math.abs(dy);
    const fresh = now - W.last > P.pause || mag > W.mag * 1.6 + 8;
    W.last = now; W.mag = mag;
    if (fresh) { consumed = false; over = 0; }
    if (step(dy > 0 ? 1 : -1, mag, fresh)) e.preventDefault();
  }, { passive: false });

  addEventListener("keydown", e => {
    if (!desktop.matches || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
    if (/INPUT|TEXTAREA|SELECT|BUTTON|A/.test(document.activeElement.tagName) && e.key === " ") return;
    if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;
    if (anim) { if (["ArrowDown", "ArrowUp", "PageDown", "PageUp", " "].includes(e.key)) e.preventDefault(); return; }
    const vh = innerHeight;
    const map = { ArrowDown: [1, 80], ArrowUp: [-1, 80], PageDown: [1, vh * .85], PageUp: [-1, vh * .85], " ": [e.shiftKey ? -1 : 1, vh * .85] };
    const m = map[e.key]; if (!m) return;
    if (step(m[0], m[1], true)) e.preventDefault();
  });
})();

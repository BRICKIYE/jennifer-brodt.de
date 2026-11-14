/* Testvariante „marker": Ein neongelber Balken wandert durch die Seite und markiert Wörter.
   - Er steht immer an einer Station (nie irgendwo dazwischen) und wechselt mit einer kurzen Animation zur nächsten.
   - Hero → „Über mich": ein kleiner Scroll genügt, dann wächst der Balken von selbst zur Fläche.
     Diese Fläche bleibt: „Über mich" ist gelb. Erst beim Weiterscrollen zieht sie sich zum nächsten Markierbalken zusammen. */
(() => {
  const hero = document.querySelector(".hero"), h1 = hero && hero.querySelector("h1");
  const band = document.querySelector(".band");
  if (!h1 || !band) return;

  // Stellschrauben
  const M = {
    grow: .95,     // Sekunden: Balken wird zur Fläche (Hero → Über mich)
    move: .6,      // Sekunden: Wechsel zwischen zwei Stationen
    spin: 7,       // Drehung unterwegs, in Grad
    trigger: .68,  // eine Station ist dran, sobald sie so weit oben im Bild steht (0 = ganz oben, 1 = ganz unten)
  };

  // Die fetten Wörter im Hero zusammenhalten (eine Zeile), damit ein Balken sie markieren kann
  const heavy = (h1.dataset.heavy || "").split(/\s+/).filter(Boolean);
  const words = [...h1.querySelectorAll(".w")].filter(w => heavy.includes(w.textContent));
  let group = h1;
  if (words.length) {
    const r = document.createRange(); r.setStartBefore(words[0]); r.setEndAfter(words[words.length - 1]);
    group = document.createElement("span"); group.className = "mk-group";
    r.surroundContents(group);
  }

  const q = s => document.querySelector(s);
  const textRect = el => { const r = document.createRange(); r.selectNodeContents(el); return r.getBoundingClientRect(); };
  const over = (el, pad) => () => { const r = textRect(el); return { x: r.left - pad, y: r.top + r.height * .06, w: r.width + pad * 2, h: r.height * .92 }; };
  const full = () => ({ x: 0, y: 0, w: innerWidth, h: innerHeight });

  // Die Stationen in der Reihenfolge der Seite
  const stations = [
    { el: group, rect: over(group, 10), rot: -1.5 },
    { el: band, rect: () => { const r = band.getBoundingClientRect(); return { x: 0, y: r.top, w: innerWidth, h: r.height }; }, rot: 0 },
    ...["#skills h2", "#work h2", "#contact .mail"].map((s, k) => q(s) && { el: q(s), rect: over(q(s), k === 2 ? 14 : 8), rot: k % 2 ? 1 : -1 }).filter(Boolean),
  ];

  const bar = document.createElement("div");
  bar.className = "marker ink"; bar.setAttribute("aria-hidden", "true");
  document.body.appendChild(bar);

  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const lerp = (a, b, t) => a + (b - a) * t;
  const jump = y => { const h = document.documentElement, old = h.style.scrollBehavior; h.style.scrollBehavior = "auto"; scrollTo(0, y); h.style.scrollBehavior = old; };
  const bandTop = () => Math.round(band.getBoundingClientRect().top + scrollY);

  let at = 0;                 // Station, an der der Balken steht (oder zu der er gerade unterwegs ist)
  let tween = null;           // { from(), to(), rot0, rot1, start, dur, done }
  let cur = null;             // zuletzt gezeichnetes Rechteck
  let state = scrollY > 10 ? "below" : "top";   // top | forward | backward | below
  const busy = () => state === "forward" || state === "backward";

  function go(to, dur, from, done) {
    const snap = cur ? { ...cur, y: cur.y + scrollY } : null;   // Startpunkt merken (wandert beim Scrollen mit)
    const rot0 = cur ? cur.rot : stations[at].rot;
    tween = { from: from || (() => snap ? { ...snap, y: snap.y - scrollY } : to()), to, rot0, start: performance.now(), dur: still ? 0 : dur, done };
  }
  // Welche Station ist nach der Scrollposition dran? (ab „Über mich")
  function wanted() {
    let i = 1;
    for (let k = 2; k < stations.length; k++) if (stations[k].el.getBoundingClientRect().top < innerHeight * M.trigger) i = k;
    return i;
  }

  function forward() {
    if (busy()) return;
    state = "forward"; jump(0);
    go(full, M.grow, null, () => { jump(bandTop()); at = 1; state = "below"; band.classList.remove("arrive"); void band.offsetWidth; band.classList.add("arrive"); });
    tween.rot1 = 0; at = 1;
  }
  function backward() {
    if (busy()) return;
    state = "backward"; jump(0); at = 0;
    go(stations[0].rect, M.grow, full, () => { state = "top"; });
    tween.rot0 = 0; tween.rot1 = stations[0].rot;
  }

  if (!still) {
    addEventListener("wheel", e => {
      if (busy()) { e.preventDefault(); return; }
      if (state === "top" && e.deltaY > 0 && scrollY < 10) { e.preventDefault(); forward(); }
      else if (state === "below" && e.deltaY < 0 && scrollY <= bandTop() + 1) { e.preventDefault(); backward(); }
    }, { passive: false });
    let touchY = null;
    addEventListener("touchstart", e => { touchY = e.touches[0].clientY; }, { passive: true });
    addEventListener("touchmove", e => {
      if (busy()) { e.preventDefault(); return; }
      if (state === "top" && scrollY < 10 && touchY !== null && touchY - e.touches[0].clientY > 8) { e.preventDefault(); forward(); }
    }, { passive: false });
    addEventListener("keydown", e => {
      const down = ["ArrowDown", "PageDown", " ", "End"].includes(e.key);
      if (busy()) { if (down || ["ArrowUp", "PageUp", "Home"].includes(e.key)) e.preventDefault(); return; }
      if (state === "top" && down && scrollY < 10 && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { e.preventDefault(); forward(); }
    });
    hero.querySelector(".down")?.addEventListener("click", e => { if (state === "top") { e.preventDefault(); forward(); } });
    document.querySelectorAll('a[href="#start"]').forEach(a => a.addEventListener("click", e => { if (state === "below") { e.preventDefault(); backward(); } }));
  }

  function frame(now) {
    if (!busy()) {
      if (still) state = scrollY < bandTop() * .5 ? "top" : "below";
      else if (state === "top" && scrollY >= bandTop()) state = "below";          // z. B. Sprung über das Menü
      else if (state === "top" && scrollY > 30) forward();                         // Scrollbalken gezogen
      else if (state === "below" && scrollY < bandTop() - 2) backward();           // von unten zurück in den Hero
      if (!busy()) {
        const w = state === "top" ? 0 : wanted();
        if (w !== at) { at = w; go(stations[w].rect, M.move); tween.rot1 = stations[w].rot; }
      }
    }
    let r, rot;
    if (tween) {
      const t = tween.dur ? Math.min(1, (now - tween.start) / 1000 / tween.dur) : 1, e = ease(t);
      const a = tween.from(), b = tween.to();
      r = { x: lerp(a.x, b.x, e), y: lerp(a.y, b.y, e), w: lerp(a.w, b.w, e), h: lerp(a.h, b.h, e) };
      rot = lerp(tween.rot0, tween.rot1 ?? stations[at].rot, e) + Math.sin(e * Math.PI) * M.spin;
      if (t >= 1) { const d = tween.done; tween = null; if (d) d(); }
    } else { r = stations[at].rect(); rot = stations[at].rot; }
    cur = { ...r, rot };
    const home = at === 0 && !tween;                       // ruht im Hero: der Balken hinter der Schrift ist zu sehen
    h1.classList.toggle("lit", home);
    bar.style.opacity = home ? 0 : 1;
    bar.classList.toggle("ink", state === "below");        // im Hero deckend (dunkler Grund), danach wie Textmarker
    bar.style.width = r.w + "px"; bar.style.height = r.h + "px";
    bar.style.transform = `translate(${r.x}px, ${r.y}px) rotate(${rot}deg)`;
    requestAnimationFrame(frame);
  }
  if (state === "below") at = wanted();
  requestAnimationFrame(frame);
})();

/* Punktschrift für Überschriften mit data-dot-type.
   Bitcount ist eine Punktraster-Schrift: die Achse "wght" macht die Punkte klein (100) oder groß (900).
   Zwei Dinge passieren gleichzeitig:
   1) Welle: Alle paar Sekunden läuft eine Welle von links nach rechts durch die Buchstaben
      (nicht durch die Wörter in data-heavy, die bleiben ruhig).
   2) Maus: Unter dem Zeiger schrumpfen die Punkte (eine Delle über ein paar Buchstaben).
      Zieht die Maus weiter, wachsen sie langsam nach, so entsteht eine Spur. Das gilt für alle Buchstaben. */
(() => {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const WAVE = {
    big: 900, small: 300,     // Punktgröße oben und unten in der Welle
    length: 11,               // Buchstaben von einem Wellental zum nächsten
    speed: 10,                // Buchstaben pro Sekunde, die die Welle nach rechts wandert
    duration: 2.6,            // Sekunden, die eine Welle läuft
    pause: [4, 7],            // Sekunden Ruhe zwischen zwei Wellen
  };
  const HOVER = {
    small: 100,               // kleinste Punktgröße direkt unter der Maus
    radius: 1.9,              // Reichweite der Delle, in Schriftgrößen (≈ 2–3 Buchstaben zu jeder Seite)
    regrow: 2.2,              // wie schnell die Punkte nachwachsen (pro Sekunde, größer = schneller)
  };

  document.querySelectorAll("[data-dot-type]").forEach(h => {
    const text = h.textContent.trim();
    const heavy = (h.dataset.heavy || "").split(/\s+/).filter(Boolean);
    h.setAttribute("aria-label", text);
    h.textContent = "";
    const letters = [];
    let waveIndex = 0;
    text.split(/\s+/).forEach((word, wi, arr) => {
      const w = document.createElement("span"); w.className = "w"; w.setAttribute("aria-hidden", "true");
      const still = heavy.includes(word);
      for (const c of word) {
        const ch = document.createElement("span"); ch.className = "ch"; ch.textContent = c;
        ch.style.setProperty("--w", WAVE.big);
        letters.push({ el: ch, wave: still ? -1 : waveIndex++, now: WAVE.big, dent: 0, cx: 0, cy: 0 });
        w.appendChild(ch);
      }
      h.appendChild(w);
      if (wi < arr.length - 1) h.appendChild(document.createTextNode(" "));
    });
    if (reduce) return;

    // Buchstabenmitten merken (bei Scroll und Größenänderung neu), damit nicht jedes Bild gemessen wird
    const measure = () => letters.forEach(L => { const r = L.el.getBoundingClientRect(); L.cx = r.left + r.width / 2; L.cy = r.top + r.height / 2; });
    measure();
    addEventListener("resize", measure); addEventListener("scroll", measure, { passive: true });
    document.fonts && document.fonts.ready.then(measure);

    let mx = -1e4, my = -1e4;
    const section = h.closest("section") || h;
    section.addEventListener("pointermove", e => { mx = e.clientX; my = e.clientY; });
    section.addEventListener("pointerleave", () => { mx = my = -1e4; });

    const set = (L, v) => { v = Math.round(v / 10) * 10; if (L.now !== v) { L.now = v; L.el.style.setProperty("--w", v); } };
    let waveStart = performance.now() + 600, last = performance.now();

    function loop(now) {
      const dt = Math.min(.1, (now - last) / 1000); last = now;
      if (!document.hidden) {
        const t = (now - waveStart) / 1000;
        const env = t < 0 ? 0 : Math.max(0, Math.min(1, t / .4, (WAVE.duration - t) / .4));
        if (t > WAVE.duration) waveStart = now + 1000 * (WAVE.pause[0] + Math.random() * (WAVE.pause[1] - WAVE.pause[0]));
        const R = parseFloat(getComputedStyle(h).fontSize) * HOVER.radius;

        for (const L of letters) {
          // Maus-Delle: sofort einsinken, langsam nachwachsen
          const d = Math.hypot(L.cx - mx, L.cy - my);
          const press = d < R ? Math.pow(1 - d / R, .55) : 0;
          L.dent = press > L.dent ? press : Math.max(press, L.dent - HOVER.regrow * dt);
          const hoverW = WAVE.big - L.dent * (WAVE.big - HOVER.small);

          // Welle
          let waveW = WAVE.big;
          if (L.wave >= 0 && env > 0) {
            const s = Math.sin((L.wave - t * WAVE.speed) / WAVE.length * Math.PI * 2);
            waveW = WAVE.big - env * (WAVE.big - Math.max(WAVE.small, Math.min(WAVE.big, 600 + 600 * s)));
          }
          set(L, Math.min(hoverW, waveW));
        }
      }
      requestAnimationFrame(loop);
    }
    requestAnimationFrame(loop);
  });
})();

/* Punktschrift-Welle für Überschriften mit data-dot-type.
   Bitcount ist eine Punktraster-Schrift: die Achse "wght" macht die Punkte klein (100) oder groß (900).
   Logik: Grundzustand = alle Punkte groß. Alle paar Sekunden läuft eine Welle von links nach rechts
   durch die Buchstaben: Punkte schrumpfen und wachsen wieder, im Abstand von ~11 Buchstaben.
   Wörter in data-heavy (z. B. „neu zusammen.“) bleiben immer groß, sie sind der ruhige Anker. */
(() => {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const WAVE = {
    big: 900, small: 300,     // Punktgröße oben und unten in der Welle
    length: 11,               // Buchstaben von einem Wellental zum nächsten
    speed: 10,                // Buchstaben pro Sekunde, die die Welle nach rechts wandert
    duration: 2.6,            // Sekunden, die eine Welle läuft
    pause: [4, 7],            // Sekunden Ruhe zwischen zwei Wellen (zufällig in diesem Bereich)
  };

  document.querySelectorAll("[data-dot-type]").forEach(h => {
    const text = h.textContent.trim();
    const heavy = (h.dataset.heavy || "").split(/\s+/).filter(Boolean);
    h.setAttribute("aria-label", text);
    h.textContent = "";
    const letters = [];                                    // nur die Buchstaben, die mitwellen
    text.split(/\s+/).forEach((word, wi, arr) => {
      const w = document.createElement("span"); w.className = "w"; w.setAttribute("aria-hidden", "true");
      const still = heavy.includes(word);
      for (const c of word) {
        const ch = document.createElement("span"); ch.className = "ch"; ch.textContent = c;
        ch.style.setProperty("--w", WAVE.big);
        if (!still) letters.push({ el: ch, i: letters.length, now: WAVE.big });
        w.appendChild(ch);
      }
      h.appendChild(w);
      if (wi < arr.length - 1) h.appendChild(document.createTextNode(" "));
    });
    if (reduce || !letters.length) return;

    const set = (L, v) => { v = Math.round(v / 10) * 10; if (L.now !== v) { L.now = v; L.el.style.setProperty("--w", v); } };
    let start = performance.now() + 600, tick = 0;
    function loop(now) {
      const t = (now - start) / 1000;
      if (t >= 0 && now - tick > 80 && !document.hidden) {    // ~12 Mal pro Sekunde reicht, CSS glättet dazwischen
        tick = now;
        // Ein- und Ausblenden der Welle, damit sie weich beginnt und endet
        const env = Math.min(1, t / .4, (WAVE.duration - t) / .4);
        for (const L of letters) {
          const s = Math.sin((L.i - t * WAVE.speed) / WAVE.length * Math.PI * 2);
          const wave = Math.max(WAVE.small, Math.min(WAVE.big, 600 + 600 * s));   // oben abgeflacht: lange große Phase, kurze kleine
          set(L, WAVE.big - Math.max(0, env) * (WAVE.big - wave));
        }
        if (t > WAVE.duration) {
          letters.forEach(L => set(L, WAVE.big));
          start = now + 1000 * (WAVE.pause[0] + Math.random() * (WAVE.pause[1] - WAVE.pause[0]));
        }
      }
      requestAnimationFrame(loop);
    }
    requestAnimationFrame(loop);
  });
})();

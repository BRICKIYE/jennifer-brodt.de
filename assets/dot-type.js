/* Punktschrift-Animation für Überschriften mit data-dot-type.
   Bitcount ist eine Punktraster-Schrift: die Achse "wght" macht die Punkte kleiner (100) oder größer (900).
   Ablauf: Am Anfang sind alle Punkte groß, dann setzt sich jeder Buchstabe auf seine Grundgröße.
   Danach wechseln immer wieder einzelne Buchstaben kurz die Punktgröße, und unter der Maus werden die Punkte groß. */
(() => {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const THIN = 240, MID = 480, HEAVY = 900;

  document.querySelectorAll("[data-dot-type]").forEach(h => {
    const text = h.textContent.trim();
    const heavy = (h.dataset.heavy || "").split(/\s+/).filter(Boolean);
    h.setAttribute("aria-label", text);
    h.textContent = "";
    const letters = [];
    text.split(/\s+/).forEach((word, wi, arr) => {
      const w = document.createElement("span"); w.className = "w"; w.setAttribute("aria-hidden", "true");
      // Grundgröße pro Wort: hervorgehobene Wörter groß, die anderen abwechselnd klein und mittel
      const base = heavy.includes(word) ? HEAVY : (wi % 3 === 1 ? MID : THIN);
      for (const c of word) {
        const ch = document.createElement("span"); ch.className = "ch"; ch.textContent = c;
        ch.style.setProperty("--w", HEAVY);
        letters.push({ el: ch, base, now: HEAVY, hover: 0 });
        w.appendChild(ch);
      }
      h.appendChild(w);
      if (wi < arr.length - 1) h.appendChild(document.createTextNode(" "));
    });

    const set = (L, v) => { if (L.now !== v) { L.now = v; L.el.style.setProperty("--w", v); } };
    const target = L => Math.max(L.hover, L.flick ?? L.base);

    // 1) Einstieg: Buchstaben nacheinander auf ihre Grundgröße
    letters.forEach((L, i) => setTimeout(() => set(L, target(L)), reduce ? 0 : 500 + i * 28));
    if (reduce) return;

    // 2) Flimmern: alle paar Momente wechselt ein zufälliger Buchstabe kurz die Größe
    setInterval(() => {
      if (document.hidden) return;
      const L = letters[Math.floor(Math.random() * letters.length)];
      L.flick = L.base === HEAVY ? THIN : (Math.random() < .5 ? HEAVY : (L.base === THIN ? MID : THIN));
      set(L, target(L));
      setTimeout(() => { L.flick = undefined; set(L, target(L)); }, 700 + Math.random() * 1400);
    }, 140);

    // 3) Maus: Punkte in der Nähe des Zeigers werden groß
    let raf = 0, mx = -1e4, my = -1e4;
    const update = () => {
      raf = 0;
      for (const L of letters) {
        const r = L.el.getBoundingClientRect();
        const d = Math.hypot(r.left + r.width / 2 - mx, r.top + r.height / 2 - my);
        L.hover = d < 140 ? Math.round(HEAVY - (d / 140) * (HEAVY - THIN)) : 0;
        set(L, target(L));
      }
    };
    const section = h.closest("section") || h;
    section.addEventListener("pointermove", e => { mx = e.clientX; my = e.clientY; if (!raf) raf = requestAnimationFrame(update); });
    section.addEventListener("pointerleave", () => { mx = my = -1e4; if (!raf) raf = requestAnimationFrame(update); });
  });
})();

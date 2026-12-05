/* Große Erzähl-Texte: Jedes Wort steigt beim Scrollen aus einer Maske nach oben, Zeile für Zeile.
   Die gelb markierten Wörter (.accent) bekommen danach ihren Balken. Ohne JavaScript ist alles sofort sichtbar. */
(() => {
  const paras = [...document.querySelectorAll("[data-lines]")];
  if (!paras.length) return;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduce) { paras.forEach(p => p.classList.add("in")); return; }

  // Wörter in Hüllen setzen (Zeilenumbrüche <br> und Auszeichnungen wie .accent bleiben erhalten)
  function wrap(node) {
    for (const n of [...node.childNodes]) {
      if (n.nodeType === 3) {
        const frag = document.createDocumentFragment();
        n.textContent.split(/(\s+)/).forEach(tok => {
          if (!tok) return;
          if (/^\s+$/.test(tok)) { frag.appendChild(document.createTextNode(" ")); return; }
          const w = document.createElement("span"); w.className = "w";
          const i = document.createElement("span"); i.className = "wi"; i.textContent = tok;
          w.appendChild(i); frag.appendChild(w);
        });
        n.replaceWith(frag);
      } else if (n.nodeType === 1 && n.tagName !== "BR") wrap(n);
    }
  }
  paras.forEach(p => { wrap(p); p.classList.add("split"); });

  // Zeilennummer pro Wort (für die zeitliche Staffelung)
  function lines() {
    paras.forEach(p => {
      let top = null, line = -1, k = 0;
      p.querySelectorAll(".w").forEach(w => {
        const y = Math.round(w.getBoundingClientRect().top);
        if (top === null || Math.abs(y - top) > 6) { top = y; line++; k = 0; }
        w.style.setProperty("--d", (line * .09 + k * .012).toFixed(3) + "s"); k++;
      });
    });
  }
  lines();
  let rt = 0; addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(lines, 150); });
  document.fonts && document.fonts.ready && document.fonts.ready.then(lines);

  const io = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
  }), { rootMargin: "0px 0px -12% 0px", threshold: .12 });
  paras.forEach(p => io.observe(p));
})();

// „Weiterlesen" bei der Geschichte
(() => {
  const btn = document.querySelector("[data-morebtn]"), box = document.querySelector("[data-more-text]");
  if (!btn || !box) return;
  btn.addEventListener("click", () => {
    const open = box.classList.toggle("open");
    btn.setAttribute("aria-expanded", open); btn.querySelector("span").textContent = btn.dataset[open ? "less" : "more"];
  });
})();

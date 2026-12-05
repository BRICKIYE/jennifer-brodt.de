/* Lebenslauf-Blatt: Jeder Block startet, sobald er ins Bild kommt (Linie von rechts nach links, Einträge, dann ein Zeichen).
   Der gelbe Bogen im Hintergrund wird mit dem Scrollen gezeichnet. */
(() => {
  const cv = document.querySelector("[data-cv]");
  if (!cv) return;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const blocks = [...cv.querySelectorAll("[data-cvblock]")];
  // Grundlinienraster ein-/ausblenden (Taste G oder ?raster)
  if (/[?&]raster/.test(location.search)) cv.classList.add("show-grid");
  addEventListener("keydown", e => { if (e.key.toLowerCase() === "g" && !e.metaKey && !e.ctrlKey && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) cv.classList.toggle("show-grid"); });

  // Klappen: Stichpunkte eines Eintrags, weitere Auszeichnungen
  cv.querySelectorAll(".cv-item.has").forEach(it => {
    const t = () => it.setAttribute("aria-expanded", it.getAttribute("aria-expanded") === "true" ? "false" : "true");
    it.addEventListener("click", t);
    it.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); t(); } });
  });
  cv.querySelectorAll("[data-cvmore]").forEach(btn => btn.addEventListener("click", () => {
    const blk = btn.closest(".cv-block"), open = blk.classList.toggle("all");
    btn.setAttribute("aria-expanded", open); btn.querySelector("span").textContent = btn.dataset[open ? "less" : "more"];
  }));
  if (reduce) { blocks.forEach(b => b.classList.add("in")); return; }

  // Die dicken Linien reichen vom Block bis ganz zum rechten Bildrand
  const reach = () => {
    const edge = document.documentElement.clientWidth;
    blocks.forEach(b => { b.style.setProperty("--ext", "0px"); b.style.setProperty("--ext", Math.max(0, edge - b.getBoundingClientRect().right).toFixed(1) + "px"); });
  };
  reach(); addEventListener("resize", reach);
  document.fonts && document.fonts.ready && document.fonts.ready.then(reach);

  const io = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
  }), { rootMargin: "0px 0px -14% 0px", threshold: .04 });
  blocks.forEach(b => io.observe(b));

  const arc = cv.querySelector(".cv-arc circle");
  let raf = 0;
  const update = () => {
    raf = 0;
    const r = cv.getBoundingClientRect(), vh = innerHeight;
    const p = Math.min(1, Math.max(0, (vh * .85 - r.top) / (r.height + vh * .3)));
    arc.style.strokeDashoffset = (1 - p * .66).toFixed(4);     // bis etwa zwei Drittel des Kreises
  };
  addEventListener("scroll", () => { if (!raf) raf = requestAnimationFrame(update); }, { passive: true });
  addEventListener("resize", update);
  update();
})();

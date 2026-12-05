/* Lebenslauf-Blatt: Jeder Block startet, sobald er ins Bild kommt (Linie von rechts nach links, Einträge, dann ein Zeichen).
   Der gelbe Bogen im Hintergrund wird mit dem Scrollen gezeichnet. */
(() => {
  const cv = document.querySelector("[data-cv]");
  if (!cv) return;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const blocks = [...cv.querySelectorAll("[data-cvblock]")];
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

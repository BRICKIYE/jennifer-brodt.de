/* Der wandernde Punkt: Die Farbfläche von „Über mich" zieht sich beim Scrollen
   zu einem Tropfen zusammen, der als Punkt neben der nächsten Überschrift landet.
   Läuft direkt am Scrollen, leicht geglättet (wie ein Nachgleiten). */
(() => {
  const band = document.querySelector(".band");
  const target = document.querySelector("[data-dot-target]");
  if (!band || !target) return;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) { target.classList.add("landed"); return; }

  // Stellschrauben
  const DROP = {
    distance: .7,   // nach wie viel Bildschirmhöhe der Punkt gelandet ist (kleiner = schneller)
    startSize: .75, // Anfangsgröße des Tropfens, Anteil der Bildschirmbreite
    glide: .14,     // Nachgleiten: 1 = sofort, kleiner = weicher
  };

  const drop = document.createElement("div");
  drop.className = "drop";
  drop.setAttribute("aria-hidden", "true");
  document.body.appendChild(drop);

  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = t => t * t * (3 - 2 * t);
  let q = 0, raf = 0;

  function frame() {
    raf = 0;
    const vw = innerWidth, vh = innerHeight;
    const edge = band.getBoundingClientRect().bottom;          // Unterkante der Farbfläche
    const goal = clamp((vh - edge) / (vh * DROP.distance), 0, 1);
    q += (goal - q) * DROP.glide;
    if (Math.abs(goal - q) < .0005) q = goal;

    const landed = q >= 1;
    target.classList.toggle("landed", landed);
    if (q <= 0 || landed) drop.style.opacity = 0;
    else {
      const t = target.getBoundingClientRect();
      const r1 = t.width / 2, r0 = vw * DROP.startSize;
      const r = r0 * Math.pow(r1 / r0, Math.pow(q, .8));        // schrumpft erst schnell, dann fein
      const e = ease(q);
      const bottom = lerp(edge, t.bottom, e);                   // tiefster Punkt des Tropfens
      const cx = lerp(vw / 2, t.left + r1, e);
      drop.style.opacity = 1;
      drop.style.width = drop.style.height = 2 * r + "px";
      drop.style.transform = `translate(${cx - r}px, ${bottom - 2 * r}px)`;
    }
    if (q !== goal) raf = requestAnimationFrame(frame);
  }
  const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };
  addEventListener("scroll", kick, { passive: true });
  addEventListener("resize", kick);
  kick();
})();

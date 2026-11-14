/* Testvariante „blob": Aus der Farbfläche löst sich ein großer Lava-Blob.
   Die Bühne bleibt stehen, der Blob wird zum Fenster auf ein Bild und füllt am Ende den Bildschirm. */
(() => {
  const stage = document.querySelector("[data-blob-stage]");
  if (!stage) return;
  const blob = stage.querySelector(".blob"), img = blob.querySelector("img"),
        color = blob.querySelector("i"), cap = stage.querySelector(".stage-cap");

  // Stellschrauben (Angaben in „Bildschirmhöhen Scrollweg" ab dem Moment, in dem die Bühne unten auftaucht)
  const B = {
    drop: 1.25,          // bis hier ist der Blob in der Mitte angekommen
    open: [1.35, 2.0],   // in diesem Abschnitt wird die Farbe durchsichtig, das Bild erscheint
    fill: [2.0, 2.85],   // in diesem Abschnitt wächst der Blob zum Vollbild
    small: .34, big: .62,// Größe des Blobs (Anteil der kürzeren Bildschirmseite)
    glide: .12,          // Nachgleiten: 1 = sofort, kleiner = weicher
  };

  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = t => t * t * (3 - 2 * t);
  const span = (u, [a, b]) => ease(clamp((u - a) / (b - a)));
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let u = 0, visible = false;

  function frame(now) {
    if (!visible) return;
    const vw = innerWidth, vh = innerHeight, m = Math.min(vw, vh);
    const top = stage.getBoundingClientRect().top;
    const goal = clamp((vh - top) / vh, 0, stage.offsetHeight / vh);
    u = still ? goal : u + (goal - u) * B.glide;

    const drop = ease(clamp(u / B.drop)), open = span(u, B.open), fill = span(u, B.fill);
    // Größe: klein → groß → Vollbild
    const d = lerp(B.small, B.big, open) * m;
    const w = lerp(d, vw, fill), h = lerp(d * 1.08, vh, fill);
    // Mitte: hängt erst an der Kante der Farbfläche, sinkt dann in die Bildmitte
    const cx = vw / 2 + Math.sin(drop * Math.PI) * vw * .06 * (1 - fill);
    const cy = lerp(0, vh / 2, drop);
    const x = cx - w / 2, y = cy - h / 2;
    blob.style.width = w + "px"; blob.style.height = h + "px";
    blob.style.transform = `translate(${x}px, ${y}px)`;
    // Form: wabert langsam, wird am Ende eckig
    const t = still ? 0 : now / 1000, k = 1 - fill;
    const r = (base, amp, sp, ph) => ((base + amp * Math.sin(t * sp + ph)) * k).toFixed(1) + "%";
    blob.style.borderRadius =
      `${r(55, 12, .9, 0)} ${r(45, 12, .7, 2)} ${r(52, 12, 1.1, 4)} ${r(48, 12, .8, 1)} / ` +
      `${r(48, 12, .8, 3)} ${r(55, 12, 1.0, 5)} ${r(45, 12, .6, 1.5)} ${r(52, 12, .9, 2.5)}`;
    // Das Bild steht fest hinter dem Fenster
    img.style.width = vw + "px"; img.style.height = vh + "px";
    img.style.transform = `translate(${-x}px, ${-y}px)`;
    color.style.opacity = 1 - open;
    cap.style.opacity = clamp((u - B.fill[1] + .25) / .25);
    requestAnimationFrame(frame);
  }
  new IntersectionObserver(([e]) => {
    const was = visible; visible = e.isIntersecting;
    if (visible && !was) requestAnimationFrame(frame);
  }).observe(stage);
})();

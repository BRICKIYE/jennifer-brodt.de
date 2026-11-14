/* Das runde Foto als Glaskugel: Es wird auf eine Kugel gelegt und dreht sich ein Stück mit der Maus mit.
   Ohne Maus (Handy) pendelt die Kugel ganz langsam von selbst. Bei „Bewegung reduzieren" bleibt das normale Foto. */
(() => {
  const box = document.querySelector(".portrait"), img = box && box.querySelector("img");
  if (!img || matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  // Stellschrauben
  const G = {
    turn: .12,     // wie weit sich die Kugel höchstens dreht (0 = gar nicht, .12 ≈ 7 Grad, .5 wäre sehr stark)
    follow: .04,   // wie schnell sie der Maus folgt (kleiner = träger)
    crop: 1.04,    // leicht vergrößert, schneidet den schwarzen Rand des Fotos weg
    shine: .16,    // Stärke des Glanzlichts
  };

  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  const gl = canvas.getContext("webgl", { premultipliedAlpha: true, antialias: true });
  if (!gl) return;

  const VS = `attribute vec2 a; varying vec2 v; void main(){ v = a; gl_Position = vec4(a, 0., 1.); }`;
  const FS = `precision highp float;
    varying vec2 v; uniform sampler2D tex; uniform vec2 rot, light; uniform float crop, shine;
    void main(){
      float r2 = dot(v, v);
      if (r2 > 1.) { gl_FragColor = vec4(0.); return; }
      vec3 n = vec3(v, sqrt(1. - r2));                       // Punkt auf der Kugel, von vorn gesehen
      float cy = cos(rot.x), sy = sin(rot.x), cx = cos(rot.y), sx = sin(rot.y);
      n = vec3(n.x * cy + n.z * sy, n.y, -n.x * sy + n.z * cy);          // links/rechts drehen
      n = vec3(n.x, n.y * cx - n.z * sx, n.y * sx + n.z * cx);          // hoch/runter drehen
      vec2 uv = n.xy / crop * .5 + .5;
      vec3 c = texture2D(tex, vec2(uv.x, 1. - uv.y)).rgb;
      c *= smoothstep(-.3, .3, n.z);                         // Rückseite der Kugel wird dunkel
      // ── Form: so wirkt die Scheibe wie eine Glaskugel ──
      float nz = sqrt(1. - r2);                              // 1 in der Mitte, 0 am Rand
      c *= .62 + .38 * nz;                                   // zum Rand hin dunkler (Wölbung)
      vec2 h = v - light;
      c += shine * 3.2 * exp(-dot(h, h) * 55.);              // scharfes Glanzlicht (Lichtquelle oben links)
      c += shine * exp(-dot(h, h) * 5.);                     // weicher Schein darum
      c += vec3(.75, .85, 1.) * pow(1. - nz, 3.) * .5 * smoothstep(-.9, .6, dot(normalize(v + 1e-4), normalize(light)));   // heller Glasrand auf der Lichtseite
      vec2 b = v + light * 1.25; c += vec3(1., .9, .95) * .07 * exp(-dot(b, b) * 4.);   // schwacher Gegenschein unten rechts
      float a = smoothstep(1., .98, sqrt(r2));
      gl_FragColor = vec4(c * a, a);
    }`;
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, "a"); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = n => gl.getUniformLocation(prog, n);

  let ready = false, visible = false, tx = 0, ty = 0, rx = 0, ry = 0, lastMove = -1e9;
  function start() {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    box.appendChild(canvas); box.classList.add("globe");
    ready = true; requestAnimationFrame(frame);
  }
  if (img.complete && img.naturalWidth) start(); else img.addEventListener("load", start, { once: true });

  // Maus: Position im Fenster von -1 (links/oben) bis 1 (rechts/unten)
  addEventListener("pointermove", e => {
    if (e.pointerType === "touch") return;
    tx = e.clientX / innerWidth * 2 - 1; ty = e.clientY / innerHeight * 2 - 1; lastMove = performance.now();
  }, { passive: true });
  new IntersectionObserver(([e]) => { const was = visible; visible = e.isIntersecting; if (visible && !was && ready) requestAnimationFrame(frame); }).observe(box);

  function frame(now) {
    if (!visible) return;
    const size = Math.round(box.clientWidth * Math.min(devicePixelRatio, 2));
    if (canvas.width !== size) { canvas.width = canvas.height = size; gl.viewport(0, 0, size, size); }
    // Ohne Mausbewegung in den letzten Sekunden: sanftes Pendeln
    let gx = tx, gy = ty;
    if (now - lastMove > 4000) { gx = Math.sin(now / 3800) * .5; gy = Math.cos(now / 5200) * .35; }
    rx += (gx - rx) * G.follow; ry += (gy - ry) * G.follow;
    gl.uniform2f(U("rot"), -rx * G.turn, -ry * G.turn * .8);   // Minus = die Kugel dreht sich zur Maus hin: Maus nach rechts → Bild wandert nach rechts
    gl.uniform2f(U("light"), -.35 + rx * .08, .45 - ry * .08);
    gl.uniform1f(U("crop"), G.crop); gl.uniform1f(U("shine"), G.shine);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    requestAnimationFrame(frame);
  }
})();

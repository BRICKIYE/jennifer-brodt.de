/* Lavalampe als Hero (Gooey Halftone).
   Kopie der Szene, Filter und Physik aus lavalampe.html, aber nur ein Fenster und feste Einstellungen.
   Benutzung: <canvas data-lava> irgendwo auf der Seite, dann dieses Skript laden. */
(() => {
const lavaCanvas = document.querySelector("canvas[data-lava]");
if (!lavaCanvas) return;
let ASPECT = 1;
const SETTINGS = { dot: 10, goo: .6, speed: 1 };

/* Farbpaletten: bei jedem Besuch wird zufällig eine ausgewählt.
   Werte sind RGB von 0 bis 1. Neue Palette? Einfach einen weiteren Eintrag anlegen. */
const PALETTES = {
  pink: {   // die ursprünglichen Farben: Violett → Pink → Orange
    bg: "#1a0040", band: "#ff00a8", bandInk: "#ffffff", paper: "vec3(.09, .02, .2)",
    liquidLow: "vec3(.95, .22, .38)", liquidHigh: "vec3(.24, .02, .62)", liquidTop: "vec3(.02, .12, .7)",
    waxCool: "vec3(.62, 0., .58)", waxMid: "vec3(1., .03, .58)", waxHot: "vec3(1., .56, .12)",
    shine: "vec3(1., .86, .3)", far: "vec3(.52, .22, 1.)",
  },
  blau: {   // Lila → Blau → Türkis
    bg: "#0a0826", band: "#3d4dff", bandInk: "#ffffff", paper: "vec3(.04, .03, .15)",
    liquidLow: "vec3(.05, .32, .62)", liquidHigh: "vec3(.2, .05, .6)", liquidTop: "vec3(.03, .08, .55)",
    waxCool: "vec3(.5, .12, .95)", waxMid: "vec3(.12, .38, 1.)", waxHot: "vec3(.1, .95, .88)",
    shine: "vec3(.75, 1., .96)", far: "vec3(.42, .2, .95)",
  },
};
// ?farbe=pink oder ?farbe=blau in der Adresse erzwingt eine Palette (praktisch zum Testen)
const wanted = new URLSearchParams(location.search).get("farbe");
const names = Object.keys(PALETTES);
const C = PALETTES[wanted] || PALETTES[names[Math.floor(Math.random() * names.length)]];
lavaCanvas.parentElement.style.setProperty("--hero-bg", C.bg);
// Feste Farbe des Bereichs nach dem Zoom (pro Palette eine), plus passende Schriftfarbe
document.documentElement.style.setProperty("--zoom-color", C.band);
document.documentElement.style.setProperty("--zoom-ink", C.bandInk);
  /* ═══════════ Lavalampe von innen: zwei Filter, eine Simulation ═══════════
     Szene:   Raymarching der Wachs-Blobs (Metaballs), Bewegung aus der Physik-Simulation unten.
     Fenster 1: Gooey Halftone (nach Maxime Heckels „Shades of Halftone“).
     Fenster 2: Moebius-Stil (nach Maxime Heckels „Moebius-style post-processing“).
     Beide Fenster zeigen dieselben Blobs im selben Moment, nur anders gezeichnet. */
  const VERT = `#version 300 es
    layout(location = 0) in vec2 p; out vec2 uv; void main(){ uv = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }`;

  /* ── Pass 1: Szene ── */
  const SCENE = `#version 300 es
    precision highp float;
    in vec2 uv; layout(location = 0) out vec4 o; layout(location = 1) out vec4 gbuf;   // gbuf: Oberflächenrichtung + Tiefe (für Konturen)
    uniform vec2 res; uniform float time;
    uniform vec4 B[9];                                         // Position (x, y, z) und Radius jedes Blobs aus der Physik-Simulation
    uniform vec4 S[9];                                         // Streckung x/y, Abriss-Länge (mit Richtung), Temperatur
    #define NB 7

    float hash(float n){ return fract(sin(n) * 43758.5453); }
    float vnoise(vec2 x){ vec2 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
      float a = hash(dot(i, vec2(1., 57.))), b = hash(dot(i + vec2(1., 0.), vec2(1., 57.)));
      float c = hash(dot(i + vec2(0., 1.), vec2(1., 57.))), d = hash(dot(i + vec2(1., 1.), vec2(1., 57.)));
      return mix(mix(a, b, f.x), mix(c, d, f.x), f.y); }
    float fbm(vec2 x){ float v = 0., a = .5; for (int i = 0; i < 4; i++) { v += a * vnoise(x); x = x * 2.03 + 17.; a *= .5; } return v; }
    float smin(float a, float b, float k){ float h = clamp(.5 + .5 * (b - a) / k, 0., 1.); return mix(b, a, h) - k * h * (1. - h); }

    // Form und Lage kommen aus der Physik-Simulation (JavaScript, siehe unten)
    void blob(int i, out vec3 c, out float r, out vec3 sc, out float split, out vec2 dir, out float wob){
      float fi = float(i);
      c = B[i].xyz; r = B[i].w;
      sc = vec3(S[i].x, S[i].y, 1.);
      split = abs(S[i].z);
      dir = vec2(0., S[i].z >= 0. ? 1. : -1.);                   // steigend: Kopf oben, Strang hängt unten · sinkend: umgekehrt
      wob = .1 + hash(fi * 1.9) * .3;
    }

    float map(vec3 q, float t){
      float d = 1e5;
      for (int i = 0; i < NB; i++) {
        vec3 c, sc; float r, split, wob; vec2 dir;
        blob(i, c, r, sc, split, dir, wob);
        vec3 lq = q - c;
        if (length(lq) > r * 3.5 + split * 1.5 + 2.) { d = min(d, length(lq) - r * 2.2 - split * 1.5); continue; }       // weit weg: grob schätzen (schneller)
        float fi = float(i);
        vec3 off = vec3(dir * split, 0.);                          // Kopf sitzt auf der Blob-Position, der Schweif hängt um „split“ dahinter
        float ms = min(sc.x, sc.y);
        float ha = length(lq / sc) * ms - r;                       // Kopf
        float hb = length((lq + off) / sc) * ms - r * .62;         // Schweif: zieht er sich zusammen, holt er zum Kopf auf (Kopf rutscht nicht zurück)
        float bd = smin(ha, hb, r * 1.1);
        // dünner Faden zwischen Kopf und Schweif: wird mit zunehmender Länge dünner und reißt erst spät
        if (split > .01) {
          vec2 pa = vec2(0.), pb = -off.xy, pq = lq.xy - pa, ba = pb - pa;
          float hh = clamp(dot(pq, ba) / dot(ba, ba), 0., 1.);
          float thick = r * .32 * (1. - smoothstep(r * 3.2, r * 4.6, split)) * (1. - .45 * sin(hh * 3.1416));
          float seg = length(vec3(pq - ba * hh, lq.z)) - thick;
          bd = smin(bd, seg, r * .5);
        }
        // eigenes Wabbeln, auch ohne Berührung
        float wv = sin(lq.x * 1.6 / r + t * .55 + fi) * sin(lq.y * 1.3 / r - t * .42 + fi * 2.1)
                 + .5 * sin(lq.x * 2.9 / r - t * .7 + fi * 4.) * sin(lq.y * 2.4 / r + t * .5);
        bd += wv * wob * r * .35;
        d = smin(d, bd, 1.15);                                   // gooey, aber nicht alles zu einer Masse
      }
      // unsichtbarer Deckel am oberen Bildrand: Blobs drücken sich weich daran flach, statt hinauszugehen
      float cap = q.y - (q.z / 1.65) * .97;
      d = -smin(-d, -cap, .45);
      return d;
    }
    vec3 normal(vec3 q, float t){
      vec2 e = vec2(.01, 0.);
      vec3 g = vec3(map(q + e.xyy, t) - map(q - e.xyy, t), map(q + e.yxy, t) - map(q - e.yxy, t), map(q + e.yyx, t) - map(q - e.yyx, t));
      return length(g) > 1e-6 ? normalize(g) : vec3(0., 0., -1.);
    }

    void main(){
      vec2 p = (uv * 2. - 1.) * vec2(res.x / res.y, 1.);
      float r2 = dot(p, p);
      vec3 ro = vec3(0.), rd = normalize(vec3(p, 1.65));
      float t = time;

      // Flüssigkeit mit langsamen Strömungsschlieren
      vec2 fq = vec2(p.x * 2.2, p.y * 1.5 - t * .035);
      float flow = fbm(fq + vec2(fbm(fq * 1.3 + t * .02), fbm(fq * 1.1 - t * .015)) * 1.6);
      vec3 liquid = mix(${C.liquidLow}, ${C.liquidHigh}, smoothstep(-.05, .55, uv.y));      // Flüssigkeit
      liquid = mix(liquid, ${C.liquidTop}, smoothstep(.5, 1.1, uv.y) * .75);
      liquid *= (.75 + .45 * flow) * .38;                           // dunkel → kleine Rasterpunkte

      float dist = 0.; bool hit = false; vec3 q;
      for (int s = 0; s < 90; s++) {
        q = ro + rd * dist;
        float d = map(q, t);
        if (d < .004) { hit = true; break; }
        dist += d * .7;
        if (dist > 20.) break;
      }
      vec3 col = liquid;
      gbuf = vec4(.5, .5, 1., 1.);                                  // Flüssigkeit: „ganz weit weg“
      if (hit) {
        vec3 n = normal(q, t);
        gbuf = vec4(n * .5 + .5, clamp(dist / 20., 0., .98));
        vec3 L = normalize(vec3(-.3, -1., -.4));                            // Licht von unten
        float diff = max(dot(n, -L), 0.);
        float rim = pow(1. - max(dot(n, -rd), 0.), 2.4);
        float swirl = fbm(q.xy * 2.4 + q.z * 1.3 + t * .05);
        // Temperatur an dieser Stelle: gewichtetes Mittel der nahen Blobs
        float tw = 0., ts = 0.;
        for (int i = 0; i < NB; i++) { float w = exp(-max(length(q - B[i].xyz) - B[i].w, 0.) * 2.5); tw += w; ts += w * S[i].w; }
        float temp = ts / max(tw, 1e-4);
        vec3 wax = mix(${C.waxCool}, ${C.waxMid}, smoothstep(.15, .55, temp));   // kühl → mittel
        wax = mix(wax, ${C.waxHot}, smoothstep(.55, .95, temp) * .8 + pow(diff, 3.) * .25);  // heiß
        wax *= .85 + .3 * swirl;
        col = wax * (1.05 + .45 * diff) + wax * .35 + ${C.shine} * pow(diff, 4.) * .35;   // Wachs leuchtet → große Rasterpunkte
        col = mix(col, liquid, smoothstep(.75, 1., rim) * .5);         // weicher Rand
        col = mix(col, liquid, smoothstep(6.5, 13., dist) * .55);        // weiter hinten = dunkler = kleinere Punkte
      }
      col *= 1. - .3 * r2 / (1. + r2);
      o = vec4(col, 1.);
    }`;

  /* ── Pass 2: Gooey Halftone ──
     Technik nach Maxime Heckel, „Shades of Halftone“ (blog.maximeheckel.com):
     Schachbrett-Raster, Punktgröße aus der Helligkeit, Punkte per smooth-min verschmolzen. */
  const HALFTONE = `#version 300 es
    precision highp float;
    in vec2 uv; out vec4 o;
    uniform sampler2D tex, gbuf; uniform vec2 resolution, focus, anchor; uniform float pixelSize, gooeyness, enabled, zoom, fade, blur, blurLod;
    float smin(float a, float b, float k){
      if (k <= .001) return min(a, b);
      float h = max(k - abs(a - b), 0.) / k;
      return min(a, b) - h * h * k * .25;
    }
    // Farbe einer Bubble: wie am Anfang (Pink bis Orange aus der Szene), nach hinten kühler und etwas dunkler
    vec3 bubbleColor(vec3 c, float gDepth){
      float depth = smoothstep(.3, .62, gDepth);
      vec3 bc = c / max(max(c.r, max(c.g, c.b)), .001);        // reine Farbe, unabhängig von der Beleuchtung
      bc = mix(bc, c * 1.25 + .04, .45);
      vec3 cool = ${C.far};                            // Violett-Blau, wie durch die Flüssigkeit gesehen
      bc = mix(bc, cool * max(max(bc.r, bc.g), bc.b), depth * .55);
      return bc * mix(1.1, .78, depth);
    }
    void main(){
      vec3 src = textureLod(tex, uv, 0.).rgb;
      if (enabled < .5) { o = vec4(src, 1.); return; }
      vec2 px = focus + (uv * resolution - anchor) / zoom;      // Zoom ins Raster: der Fokuspunkt landet auf dem Bildschirm bei „anchor“
      vec2 zuv = px / resolution;
      vec2 base = floor(px / pixelSize);
      float minDist = 100.;
      vec3 dotCol = vec3(0.); float wsum = 0.;
      float k = gooeyness * 1.5 * pixelSize;
      for (int dx = -2; dx <= 2; dx++) for (int dy = -2; dy <= 2; dy++) {
        vec2 cell = base + vec2(dx, dy);
        if (mod(cell.x + cell.y, 2.) > .5) continue;           // Schachbrett-Raster
        vec2 center = (cell + .5) * pixelSize;
        vec2 cuv = center / resolution;
        vec3 c = textureLod(tex, cuv, 0.).rgb;
        vec4 g = texture(gbuf, cuv);
        float isBlob = step(g.a, .985);                         // Szene sagt direkt: Ist hier eine Bubble?
        float luma = dot(vec3(.2126, .7152, .0722), c);
        // Bubbles: mittlere bis große Punkte, die nicht ganz zusammenlaufen → Raster bleibt sichtbar
        float rl = mix(luma, .32 + .5 * luma, isBlob);
        float radius = pow(rl, .8) * pixelSize * .95 + pixelSize * .06;
        float sd = length(px - center) - radius;
        minDist = smin(minDist, sd, mix(k, k * .45, isBlob));
        vec3 cc = mix(c * 1.25 + .04, bubbleColor(c, g.a), isBlob);
        float w = exp(-max(sd, 0.) / pixelSize * 3.);
        dotCol += cc * w; wsum += w;
      }
      vec3 ink = dotCol / max(wsum, 1e-4);
      float aa = fwidth(minDist);
      float shape = 1. - smoothstep(-aa, aa, minDist);
      // Zwischen den Punkten: in der Flüssigkeit dunkles Violett, in einer Bubble eine dunkle Version ihrer Farbe → deckend
      vec4 gHere = texture(gbuf, zuv);
      float here = step(gHere.a, .985);
      vec3 paper = ${C.paper};
      vec3 under = mix(paper, bubbleColor(textureLod(tex, zuv, 0.).rgb, gHere.a) * .42, here);
      vec3 halftone = mix(under, ink, shape);
      // Beim Zoomen blendet das Raster aus: übrig bleibt die Lampe selbst, nah und weichgezeichnet (nur noch Verläufe)
      vec3 soft = vec3(0.);
      if (fade > 0.) {
        vec2 asp = vec2(resolution.y / resolution.x, 1.);
        // Weichzeichner: 24 Proben im Kreis, jede schon aus einer verkleinerten (vorgeglätteten) Fassung des Bildes → sehr weiche Verläufe
        for (int i = 0; i < 24; i++) {
          float a = float(i) * 2.39996, r = sqrt((float(i) + .5) / 24.) * blur;
          soft += textureLod(tex, clamp(zuv + vec2(cos(a), sin(a)) * r * asp, .01, .99), blurLod).rgb;
        }
        soft = soft / 24. * 1.12 + .02;
      }
      o = vec4(mix(halftone, soft, fade), 1.);
    }`;

  /* ── Moebius-Stil (nach Maxime Heckel, „Moebius-style post-processing“) ──
     Tusche-Konturen: Wo sich Tiefe oder Oberflächenrichtung sprunghaft ändern (Sobel-Filter),
     wird eine Linie gezogen, leicht zittrig wie von Hand.
     Schatten als Raster: In dunklen Bereichen ein Gitter aus Kreisen, die mit der Dunkelheit wachsen
     (Raster-Muster, wie in Maximes Artikel nach einer Shadertoy-Szene von cdyk). */
  const MOEBIUS = `#version 300 es
    precision highp float;
    in vec2 uv; out vec4 o;
    uniform sampler2D tex, gbuf; uniform vec2 resolution, texel; uniform float cell, lineW, time;
    const mat3 Sx = mat3(-1, -2, -1, 0, 0, 0, 1, 2, 1);
    const mat3 Sy = mat3(-1, 0, 1, -2, 0, 2, -1, 0, 1);
    float hash(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
    float luma(vec3 c){ return dot(vec3(.2125, .7154, .0721), c); }
    void main(){
      // Linien „kochen“ leicht wie bei handgezeichneter Animation: Versatz wechselt ein paar Mal pro Sekunde
      float boil = floor(time * 6.);
      vec2 wob = vec2(sin(uv.y * 38. + boil * 1.7), cos(uv.x * 31. + boil * 2.3)) * texel * .9;
      vec2 st = uv + wob;
      mat3 D, N;
      for (int i = 0; i < 3; i++) for (int j = 0; j < 3; j++) {
        vec4 g = texture(gbuf, st + vec2(i - 1, j - 1) * texel * lineW);
        D[i][j] = g.a;
        N[i][j] = dot(g.rgb * 2. - 1., vec3(.36, .62, .7));
      }
      float dx = dot(Sx[0], D[0]) + dot(Sx[1], D[1]) + dot(Sx[2], D[2]);
      float dy = dot(Sy[0], D[0]) + dot(Sy[1], D[1]) + dot(Sy[2], D[2]);
      float nx = dot(Sx[0], N[0]) + dot(Sx[1], N[1]) + dot(Sx[2], N[2]);
      float ny = dot(Sy[0], N[0]) + dot(Sy[1], N[1]) + dot(Sy[2], N[2]);
      float edge = max(smoothstep(.06, .12, length(vec2(dx, dy))), smoothstep(.55, .9, length(vec2(nx, ny))));

      vec4 g = texture(gbuf, uv);
      bool blob = g.a < .99;
      vec3 c = texture(tex, uv).rgb;
      vec3 paper = vec3(.965, .935, .865);
      vec3 ink = vec3(.11, .03, .16);
      vec3 col;
      if (blob) {
        // flache Farbflächen wie im Comic: Farbe aufhellen, Verlauf in wenige Stufen
        vec3 flatc = pow(clamp(c / max(max(c.r, max(c.g, c.b)), .001), 0., 1.), vec3(.9));
        float tone = luma(c);
        col = mix(paper, flatc, .78);
        // Licht wie im Comic: von vorne seitlich, die abgewandte Seite liegt im Schatten
        vec3 n = g.rgb * 2. - 1.;
        float lit = max(dot(n, normalize(vec3(-.5, .55, -.65))), 0.);   // Licht von vorne oben links → nur eine Seite im Schatten
        float shade = 1. - lit;
        // Raster-Schatten: Kreise im Gitter, größer je dunkler
        vec2 px = gl_FragCoord.xy;
        vec2 cp = mod(px, cell) - cell * .5;
        float rad = cell * .55 * smoothstep(.42, 1., shade);
        float dotm = smoothstep(rad + .8, rad - .8, length(cp));
        col = mix(col, ink, dotm * .92);
        // Glanzlicht als ausgesparte weiße Fläche
        col = mix(col, paper, smoothstep(.93, .98, lit));
      } else {
        col = paper;
        // ganz leichte Papierstruktur
        col *= .985 + .015 * hash(floor(gl_FragCoord.xy / 2.));
      }
      col = mix(col, ink, edge);
      o = vec4(col, 1.);
    }`;

  // Ein Fenster = eigene Zeichenfläche mit eigenem Grafik-Kontext
  function makeView(canvas, kind) {
    const gl = canvas.getContext("webgl2", { antialias: false, alpha: false });
    if (!gl) { canvas.parentElement.style.background = "linear-gradient(#0b0826, #1a3a8a)"; return null; }
    const floatOK = !!gl.getExtension("EXT_color_buffer_float");
    const sh = (t, c) => { const s = gl.createShader(t); gl.shaderSource(s, c); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s)); return s; };
    const prog = f => { const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, f)); gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) console.error(gl.getProgramInfoLog(p)); return p; };
    const P = { scene: prog(SCENE), post: prog(kind === "moebius" ? MOEBIUS : HALFTONE) };
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const U = (p, n) => gl.getUniformLocation(p, n);
    const tex = (w, h, float, mip) => {
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      if (float) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
      else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      if (mip) { gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); }   // verkleinerte Fassungen für den Weichzeichner
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    };
    let T = null;
    function resize() {
      const dpr = Math.min(devicePixelRatio, 1.5);
      canvas.width = Math.round(canvas.clientWidth * dpr); canvas.height = Math.round(canvas.clientHeight * dpr);
      // Moebius braucht feinere Konturen → etwas höhere Auflösung für die Szene
      const q = kind === "moebius" ? (innerWidth < 800 ? .55 : .62) : (innerWidth < 800 ? .42 : .5);
      const w = Math.max(200, Math.round(canvas.clientWidth * q)), h = Math.max(200, Math.round(canvas.clientHeight * q));
      if (T) { gl.deleteTexture(T.color); gl.deleteTexture(T.g); gl.deleteFramebuffer(T.fb); }
      const color = tex(w, h, false, kind !== "moebius"), g = tex(w, h, floatOK);
      const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, color, 0);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, g, 0);
      gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
      T = { color, g, fb, w, h };
    }
    resize();
    const view = { canvas, visible: true, resize, mips: false, get th() { return T.h; } };
    new IntersectionObserver(([e]) => { view.visible = e.isIntersecting; }).observe(canvas);
    view.render = (extra) => {
      // 1) Szene
      gl.useProgram(P.scene);
      gl.bindFramebuffer(gl.FRAMEBUFFER, T.fb); gl.viewport(0, 0, T.w, T.h);
      gl.uniform2f(U(P.scene, "res"), T.w, T.h);
      gl.uniform1f(U(P.scene, "time"), simTime);
      gl.uniform4fv(U(P.scene, "B"), Bdata); gl.uniform4fv(U(P.scene, "S"), Sdata);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      if (view.mips) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, T.color); gl.generateMipmap(gl.TEXTURE_2D); }
      // 2) Filter
      gl.useProgram(P.post);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, T.color); gl.uniform1i(U(P.post, "tex"), 0);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, T.g); gl.uniform1i(U(P.post, "gbuf"), 1);
      gl.uniform2f(U(P.post, "texel"), 1 / T.w, 1 / T.h);
      extra(gl, P.post, U);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };
    return view;
  }

  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let simTime = 40, last = performance.now(), speed = 1;

  /* ═══════════ Physik der Lavalampe ═══════════
     Jeder Blob hat eine Temperatur. Unten (im Lampenfuß) heizt die Lampe ihn auf,
     überall gibt er Wärme an die Flüssigkeit ab, oben am Deckel besonders schnell.
     Warm = weniger dicht als die Flüssigkeit → Auftrieb → steigt.
     Kalt = dichter → sinkt. Zähe Flüssigkeit bremst (Viskosität).
     Konvektion: warme Blobs steigen eher in der Mitte über der Lampe, kalte sinken eher am Rand.
     Jeder Blob ist minimal anders (Größe, Heiz- und Kühlrate) → kein Ablauf wiederholt sich. */
  const NB = 7, rnd = (() => { let s = Math.floor(Math.random() * 1e9); return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
  const blobs = Array.from({ length: NB }, (_, i) => {
    const layer = i % 3, z = 6 + layer * 3, zf = z / 7.5, H = z / 1.65;
    const r0 = (.45 + Math.pow(rnd(), 1.5) * 1.0) * zf;
    return { z, zf, H, r0, r: r0, x: (rnd() * 2 - 1) * H * 1.3, y: (rnd() * 2 - 1) * H * 1.1, vx: 0, vy: 0,
             T: .25 + rnd() * .6, heat: .7 + rnd() * .7, cool: .7 + rnd() * .7, sx: 1, sy: 1, split: 0, seed: rnd() * 100 };
  });
  function simulate(dt, time) {
    const asp = ASPECT;
    for (const b of blobs) {
      const H = b.H, h = (b.y + H) / (2 * H);                         // 0 = unten, 1 = oben
      const size = Math.max(.6, b.r0 / b.zf);                         // große Blobs heizen und kühlen träger
      // Wärme: unten Lampe, überall Abkühlung, oben am Deckel stärker
      if (b.y < -H * .82) b.T += .32 * b.heat / size * (1.05 - b.T) * dt;
      const coolTop = 1 + 3.5 * Math.max(0, Math.min(1, (h - .55) / .45));
      b.T -= .045 * b.cool * coolTop / size * (b.T - .12) * dt;
      b.T = Math.max(0, Math.min(1, b.T));
      // Auftrieb aus Dichteunterschied, gebremst durch die zähe Flüssigkeit
      const g = 1.15 * b.zf;
      let ay = g * (b.T - .5) * 2 - b.vy * .85;
      let ax = (b.T > .5 ? -b.x * .018 : Math.sign(b.x || 1) * .075 * b.zf) - b.vx * .9;  // warm leicht zur Mitte, kalt deutlich nach außen
      ax += (Math.sin(time * .23 + b.seed) + .6 * Math.sin(time * .51 + b.seed * 1.7)) * .09 * b.zf;   // Strömungen in der Flüssigkeit
      b.vx += ax * dt; b.vy += ay * dt;
      b.x += b.vx * dt; b.y += b.vy * dt;
      // Form: in Bewegungsrichtung gestreckt, warm leicht größer (Wärmeausdehnung)
      const sp = Math.abs(b.vy) / b.zf;
      const sy = 1 + Math.min(.5, sp * .38), sx = 1 / Math.sqrt(sy);
      b.sy += (sy - b.sy) * Math.min(1, dt * 2); b.sx += (sx - b.sx) * Math.min(1, dt * 2);
      b.r = b.r0 * (.9 + .2 * b.T);
      // Fahnen: schnell steigende, heiße Blobs ziehen einen Schweif, der abreißt; sinkende tropfen
      const vs = b.vy / b.zf;
      const target = vs > 0 ? Math.max(0, Math.min(1, (vs - .2) / .55)) * b.r * 4.8 : -Math.max(0, Math.min(1, (-vs - .45) / .6)) * b.r * 1.1;
      b.split += (target - b.split) * Math.min(1, dt * (target > b.split ? .35 : .18));   // Strang wächst langsam und zieht sich noch langsamer zurück
      // Grenzen: oben der Deckel (oberer Bildrand), unten der Lampenfuß (unter dem Bild), seitlich das Glas
      const topY = H - b.r * b.sy * 1.25 - .35;                       // der Kopf sitzt auf der Position, der Schweif hängt darunter
      if (b.y > topY) { b.y = topY; b.vy = Math.min(b.vy, 0) * .3; }
      const botY = -H - b.r * 1.8;
      if (b.y < botY) { b.y = botY; b.vy = Math.max(b.vy, 0); }
      const xr = Math.max(.5, asp * H - b.r * 1.2);
      if (Math.abs(b.x) > xr) { b.x = Math.sign(b.x) * xr; b.vx *= -.3; }
    }
  }
  const Bdata = new Float32Array(NB * 4), Sdata = new Float32Array(NB * 4);
  function packBlobs() {
    blobs.forEach((b, i) => {
      Bdata.set([b.x, b.y, b.z, b.r], i * 4);
      Sdata.set([b.sx, b.sy, b.split, b.T], i * 4);
    });
  }
  for (let i = 0; i < 600; i++) simulate(1 / 30, i / 30);           // vorlaufen lassen, damit es nicht „kalt“ startet

const view = makeView(lavaCanvas, "halftone");
if (!view) return;
const fit = () => { ASPECT = lavaCanvas.clientWidth / Math.max(1, lavaCanvas.clientHeight); view.resize(); };
fit();
new ResizeObserver(fit).observe(lavaCanvas);

/* ═══════════ Zoom-Übergang („lean in closer“) ═══════════
   Ein kleiner Scroll nach unten startet eine Animation, die von selbst zu Ende läuft:
   - Die Kamera fährt nah an einen Blob heran und folgt ihm.
   - Das Punktraster blendet dabei aus. Übrig bleibt die Lampe selbst: nah, weichgezeichnet, nur noch fließende Farbverläufe.
   - Dann springt die Seite zum nächsten Bereich und die Lampe zieht dorthin um: Sie fließt hinter dem Inhalt weiter.
   Scrollt man von dort wieder hoch in den Hero, läuft dasselbe rückwärts.
   p = 0 (normale Ansicht mit Raster) bis 1 (nah und weich). */
const ZOOM = { duration: 1.6, arrive: .48, back: 1.1, ease: 1.1, depth: 6, blur: .16, slow: 1.8, hold: 1.6 };
// arrive: ab diesem Anteil des Zooms (0–1) wechselt die Seite zum Bereich, Text und Foto tauchen auf (kleiner = früher)
// duration/back: Sekunden vor/zurück · depth: wie nah (6 = 6-fach; größer = näher, man sieht nur noch einen Ausschnitt des Blobs)
// blur: Stärke des Weichzeichners als Anteil der Bildhöhe (.16 = sehr weich, größer = noch weicher)
// slow: Tempo der Lampe beim Zoomen · hold: Tempo danach hinter dem Text (1 = normal; nah dran braucht es mehr, sonst sieht man kaum Bewegung)
const hero = lavaCanvas.parentElement;
const nextSection = document.querySelector(hero.dataset.zoomTo || "#about");
// Start: Immer oben im Hero beginnen (kein automatisches Runterscrollen durch die vom Browser gemerkte Position).
// Ausnahme: Kommt man von der Unterseite zurück oder öffnet #about/#skills/…, landet man direkt im Bereich, ohne die Lampe am Anfang.
const SECS = ["about", "skills", "work", "contact"];
history.scrollRestoration = "manual";
let want = location.hash.slice(1);
if (!SECS.includes(want)) {
  const nav = performance.getEntriesByType("navigation")[0];
  want = nav && nav.type === "back_forward" ? sessionStorage.getItem("sec") : null;
}
if (!SECS.includes(want)) want = null;
let state = want ? "below" : "top";      // top | forward | backward | below
if (!want) scrollTo(0, 0);
let p = 0, animStart = 0, target = null, focus = null, arrived = false;
// Nach dem Zoom zieht die Lampe (das Canvas) in den nächsten Bereich um und läuft dort weiter:
const live = !reduce && nextSection && nextSection.classList.contains("band");
// Bilder des nächsten Bereichs schon vorher laden und entpacken, damit der Zoom online nicht ruckelt, wenn sie plötzlich erscheinen
if (nextSection) nextSection.querySelectorAll("img").forEach(im => { im.loading = "eager"; im.decode && im.decode().catch(() => {}); });
const toBand = () => { if (live && lavaCanvas.parentElement !== nextSection) { nextSection.prepend(lavaCanvas); nextSection.classList.add("live"); } };
const toHero = () => { if (lavaCanvas.parentElement !== hero) { hero.prepend(lavaCanvas); nextSection.classList.remove("live"); } };
const easeInOut = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const jump = y => { const h = document.documentElement, old = h.style.scrollBehavior; h.style.scrollBehavior = "auto"; scrollTo(0, y); h.style.scrollBehavior = old; };
const nextTop = () => nextSection ? Math.round(nextSection.getBoundingClientRect().top + scrollY) : innerHeight;
// Zurück aus einer Unterseite: sofort in den gemerkten Bereich springen (Lampe steht dann schon hinter „Über mich")
const goWant = () => { const el = want && document.getElementById(want); if (el) { toBand(); jump(Math.round(el.getBoundingClientRect().top + scrollY)); } };
if (want) { goWant(); addEventListener("load", goWant, { once: true }); }
// Merken, in welchem Bereich man gerade ist
const rememberSection = () => {
  let cur = null;
  for (const id of SECS) { const el = document.getElementById(id); if (el && scrollY >= el.getBoundingClientRect().top + scrollY - 4) cur = id; }
  try { cur ? sessionStorage.setItem("sec", cur) : sessionStorage.removeItem("sec"); } catch (e) {}
};
addEventListener("pagehide", rememberSection);
addEventListener("scroll", () => { clearTimeout(rememberSection.t); rememberSection.t = setTimeout(rememberSection, 150); }, { passive: true });

// Wo liegt ein Blob auf dem Bildschirm? (gleiche Kamera wie im Shader: Blick entlang z, Brennweite 1.65)
const blobScreen = b => [b.x / b.z * 1.65 / ASPECT, b.y / b.z * 1.65];
function pickTarget() {
  let best = null, bestScore = -1e9;
  for (const b of blobs) {
    const [nx, ny] = blobScreen(b);
    const onScreen = Math.abs(nx) < .8 && Math.abs(ny) < .75;
    const score = (onScreen ? 10 : 0) + b.r / b.z * 6 - Math.hypot(nx, ny);   // sichtbar, groß, eher mittig
    if (score > bestScore) { bestScore = score; best = b; }
  }
  return best;
}
function start(dir) {
  if (reduce || !nextSection || state === "forward" || state === "backward") return;
  state = dir; animStart = performance.now(); arrived = false;
  if (dir === "forward") { target = pickTarget(); focus = null; jump(0); }
  else { p = 1; hero.style.setProperty("--p", "1"); toHero(); jump(0); }   // rückwärts: Hero sofort in Bandfarbe zeigen (kein Aufblitzen), dann herauszoomen
}
if (!reduce && nextSection) {
  const busy = () => state === "forward" || state === "backward";
  // Auslöser: Mausrad, Wischen, Tasten, Scroll-Button
  addEventListener("wheel", e => {
    if (busy()) { e.preventDefault(); return; }
    if (state === "top" && e.deltaY > 0 && scrollY < 10) { e.preventDefault(); start("forward"); }
    else if (state === "below" && e.deltaY < 0 && scrollY <= nextTop() + 1) { e.preventDefault(); start("backward"); }   // am oberen Rand des Bands nach oben
  }, { passive: false });
  let touchY = null;
  addEventListener("touchstart", e => { touchY = e.touches[0].clientY; }, { passive: true });
  addEventListener("touchmove", e => {
    if (busy()) { e.preventDefault(); return; }
    if (state === "top" && scrollY < 10 && touchY !== null && touchY - e.touches[0].clientY > 8) { e.preventDefault(); start("forward"); }
  }, { passive: false });
  addEventListener("keydown", e => {
    const down = ["ArrowDown", "PageDown", " ", "End"].includes(e.key);
    if (busy()) { if (down || ["ArrowUp", "PageUp", "Home"].includes(e.key)) e.preventDefault(); return; }
    if (state === "top" && down && scrollY < 10 && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { e.preventDefault(); start("forward"); }
  });
  hero.querySelector(".down")?.addEventListener("click", e => { if (state === "top") { e.preventDefault(); start("forward"); } });
  // Scrollbalken gezogen oder von unten wieder in den Hero gescrollt
  addEventListener("scroll", () => {
    if (busy()) return;
    if (state === "top" && scrollY > 30) start("forward");
    else if (state === "below" && scrollY < nextTop() - 2) start("backward");
    else if (state === "top" && scrollY >= nextTop()) state = "below";
  }, { passive: true });
}

function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  // Fortschritt der Animation
  if (state === "forward") {
    const t = Math.min(1, (now - animStart) / 1000 / ZOOM.duration); p = easeInOut(t);
    if (!arrived && scrollY !== 0) jump(0);
    // Schon mitten im Zoom (nicht erst am Ende) zum Bereich wechseln: Die Lampe zieht um, Foto und Text tauchen auf, während der Balken noch fliegt
    if (!arrived && live && t >= ZOOM.arrive) { arrived = true; toBand(); jump(nextTop()); nextSection.classList.remove("arrive"); void nextSection.offsetWidth; nextSection.classList.add("arrive"); }
    if (t >= 1) {                                                       // angekommen: Hero zurücksetzen
      p = 0; state = "below";
      if (!arrived) { toBand(); jump(nextTop()); nextSection.classList.remove("arrive"); void nextSection.offsetWidth; nextSection.classList.add("arrive"); }
      arrived = false;
    }
  } else if (state === "backward") {
    const t = Math.min(1, (now - animStart) / 1000 / ZOOM.back); p = 1 - easeInOut(t);
    if (!target) target = pickTarget();
    if (scrollY !== 0) jump(0);
    if (t >= 1) { p = 0; state = "top"; target = null; focus = null; }
  }
  hero.style.setProperty("--p", p.toFixed(4));

  const moving = state === "forward" || state === "backward";
  const held = live && state === "below";                     // Lampe steht vergrößert hinter „Über mich"
  if (held) toBand();
  if ((view.visible || moving) && !document.hidden) {
    const pv = held ? 1 : p;
    const sdt = dt * SETTINGS.speed * (reduce ? .2 : 1) * (moving ? ZOOM.slow : held ? ZOOM.hold : 1);
    simTime += sdt;
    const steps = Math.max(2, Math.ceil(sdt / .012));          // bei hohem Tempo in mehr kleinen Schritten rechnen, damit die Physik stabil bleibt
    for (let k = 0; k < steps; k++) simulate(sdt / steps, simTime);
    packBlobs();

    const W = lavaCanvas.width, H = lavaCanvas.height;
    const dpr = W / lavaCanvas.clientWidth, cell = SETTINGS.dot * dpr;
    // Die Kamera folgt einem Blob (weich nachgeführt), damit immer Farbe und Bewegung im Bild sind
    if (moving || held) {
      if (!target) target = pickTarget();
      const [nx, ny] = blobScreen(target);
      const mx = W / 2 / ZOOM.depth, my = H / 2 / ZOOM.depth;   // nicht über den Bildrand hinaus schauen
      const gx = Math.min(W - mx, Math.max(mx, (nx * .5 + .5) * W)), gy = Math.min(H - my, Math.max(my, (ny * .5 + .5) * H));
      focus = focus ? [focus[0] + (gx - focus[0]) * .05, focus[1] + (gy - focus[1]) * .05] : [gx, gy];
    }
    const f = focus || [W / 2, H / 2];
    const zoom = Math.exp(Math.pow(pv, ZOOM.ease) * Math.log(ZOOM.depth));
    const slide = pv * pv * (3 - 2 * pv);                      // der Blob wandert währenddessen in die Bildmitte
    const ax = f[0] + (W / 2 - f[0]) * slide, ay = f[1] + (H / 2 - f[1]) * slide;
    const fd = Math.min(1, Math.max(0, (pv - .25) / .6)), fade = fd * fd * (3 - 2 * fd);

    const blurUv = ZOOM.blur / zoom * fade;                   // Radius des Weichzeichners im Bild der Lampe
    const blurLod = Math.max(0, Math.log2(Math.max(1e-6, blurUv * view.th / 3)));
    view.mips = fade > 0;
    view.render((gl, prog, U) => {
      gl.uniform2f(U(prog, "resolution"), W, H);
      gl.uniform1f(U(prog, "pixelSize"), cell);
      gl.uniform1f(U(prog, "gooeyness"), SETTINGS.goo * (1 - pv));     // beim Zoomen verschmelzen die Punkte weniger → klare runde Punkte
      gl.uniform1f(U(prog, "enabled"), 1);
      gl.uniform2f(U(prog, "focus"), f[0], f[1]);
      gl.uniform2f(U(prog, "anchor"), ax, ay);
      gl.uniform1f(U(prog, "fade"), fade);
      gl.uniform1f(U(prog, "blur"), blurUv); gl.uniform1f(U(prog, "blurLod"), blurLod);
      gl.uniform1f(U(prog, "zoom"), zoom);
    });
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
})();

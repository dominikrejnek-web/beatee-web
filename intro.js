/* The opening: the logo falls into dark water, five drops in the app's colours fly out and turn the water into them,
   then the water opens into the page and the logo flies to its place in the header.
   One shader and one clock draw all of it. A click, a key or scrolling goes straight to the page. */
window.beateeIntro = (done) => {
  const root = document.documentElement, mark = document.querySelector("header .logo svg"), canvas = document.createElement("canvas");
  let over = false;
  const finish = () => { if (over) return; over = true; root.classList.remove("intro", "enter"); canvas.remove(); stop(); done(); };
  let stop = () => {};
  canvas.id = "intro"; canvas.setAttribute("aria-hidden", "true");
  const gl = root.classList.contains("intro") && canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, powerPreference: "high-performance", failIfMajorPerformanceCaveat: true });
  if (!gl) return finish();

  const HIT = 0.85, OPEN = 3.05, FLY = 1.15;
  const COLORS = [[139, 92, 246], [47, 128, 237], [48, 194, 124], [240, 122, 48], [240, 80, 150]];
  // where the five drops land (in shorter sides of the window from the middle) and when
  const wide = innerWidth > innerHeight;
  const DROPS = (wide ? [[-0.62, -0.2], [0.6, -0.27], [0.36, 0.33], [-0.3, 0.36], [0.02, -0.4]] : [[-0.3, -0.5], [0.33, -0.36], [0.27, 0.42], [-0.32, 0.3], [0.03, 0.8]]).map(([x, y], i) => [x, y, HIT + 0.52 + [0, 0.1, 0.22, 0.15, 0.3][i]]);

  const FRAG = `
precision highp float;
uniform vec2 R; uniform float T, Q, OUT, UNIT; uniform vec3 L; uniform float FALL, SOFT, INK; uniform vec3 D[5]; uniform vec3 C[5]; uniform sampler2D tex;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6. - 15.) + 10.); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { return noise(p) * .55 + noise(p * 2.03 + 7.1) * .29 + noise(p * 4.1 + 3.7) * .16; }
// the slope of the water in one spreading ring of waves
vec2 ring(vec2 d, float t, float a) {
  if (t <= 0.) return vec2(0);
  float r = length(d), x = r - .56 * t, w = .045 + .13 * t, k = 46. / (1. + .9 * t);
  return d / (r + .03) * sin(x * k) * exp(-x * x / (w * w) - .85 * t) * smoothstep(0., .1, t) * a / (.55 + 1.6 * r);
}
void main() {
  vec2 p = (vec2(gl_FragCoord.x, R.y - gl_FragCoord.y) - .5 * R) / UNIT;
  float t = T - ${HIT.toFixed(2)}, far = length(p);
  vec2 n = ring(p, t, 1.) + ring(p, t - .24, .62) + ring(p, t - .52, .36) + ring(p, T - ${OPEN.toFixed(2)} - (Q > 0. ? 0. : 9.), .5);
  for (int i = 0; i < 5; i++) n += ring(p - D[i].xy, T - D[i].z, .34);
  // the surface never lies still: long soft waves crossing each other, bent so that they do not repeat
  vec2 b = p + .16 * (vec2(noise(p * 2.3 + T * .3), noise(p * 2.3 + 31. - T * .25)) - .5) * 2.;
  vec2 calm = vec2(.8, .6) * cos(dot(b, vec2(.8, .6)) * 15. - T * 2.1) + vec2(-.45, .89) * cos(dot(b, vec2(-.45, .89)) * 21. - T * 2.6) * .7 + vec2(.98, -.2) * cos(dot(b, vec2(.98, -.2)) * 31. + T * 3.1) * .4;
  vec2 s = n + calm * (.05 + .11 * smoothstep(.9, 2.2, t));

  // ink: every drop blooms from where it landed, with a torn, slowly turning edge
  vec2 q = p + n * .05 + calm * .008;
  vec2 warp = vec2(fbm(q * 2.1 + vec2(T * .22, 3.)), fbm(q * 2.1 + vec2(8., -T * .2))) - .5;
  vec3 sum = vec3(0); float all_ = 1e-4, bare = 1.;
  for (int i = 0; i < 5; i++) {
    float a = max(0., T - D[i].z), d = length(q + warp * (.08 + .5 * smoothstep(0., 1.1, a)) - D[i].xy), reach = 1.05 * (1. - exp(-1.5 * a));
    float m = smoothstep(reach, reach * .25 - .02, d) * step(.0001, a);
    float g = m * exp(-7. * d * d);
    sum += C[i] * g; all_ += g; bare *= 1. - m * .96;
  }
  float ink = 1. - bare;
  vec3 deep = vec3(.0235, .0275, .047) + vec3(.03, .034, .07) * exp(-3. * far * far);
  vec3 col = sum / all_;
  float grey = dot(col, vec3(.3, .55, .15));
  col = max(vec3(0), mix(vec3(grey), col, 1.3)); // mixed colours stay alive
  col = mix(deep, col * (.38 + .62 * fbm(q * 1.7 + warp * 1.4 + T * .06)), ink);
  col *= 1. - .3 * smoothstep(.5, 1.25, far);

  // light on the waves
  float lean = dot(s, normalize(vec2(-.55, -.8)));
  col *= 1. + clamp(lean * 1.7, -.65, 1.1);
  col += (vec3(.32, .34, .55) * .5 + col * .6) * pow(clamp(lean * 1.5, 0., 1.), 2.);
  col += vec3(1., .98, 1.) * pow(clamp(dot(normalize(vec3(-s * 1.5, 1.)), normalize(vec3(.42, .6, .68))), 0., 1.), 46.) * .75;

  // light of the logo on the water under it, and the flash when it touches
  vec2 u = (p + n * .05) / (2. * L.z) + .5 - L.xy / (2. * L.z);
  vec3 near = all(lessThan(abs(u - .5), vec2(.5))) ? texture2D(tex, u).rgb : vec3(0);
  vec3 band = mix(C[0], C[4], smoothstep(.05, .4, far));
  col += mix(vec3(.5, .45, .95), sum / all_ + .15, ink) * near.g * .5 * (1. - FALL) * (1. - FALL) * (1. - .7 * Q);
  col += band * exp(-far * far * 26.) * exp(-t * 4.5) * step(0., t) * smoothstep(0., .06, t) * .9;

  // the water opens from the middle
  float edge = Q * 2.5 - .5, a = 1. - smoothstep(-.42, .42, edge - far);
  if (Q <= 0.) a = 1.;
  col += col * exp(-pow((edge - far) / .3, 2.)) * .35 * step(.0001, Q);
  vec4 o = vec4(col * a, a);

  // drops in the air: larger when higher, with a small light on them
  for (int i = 0; i < 5; i++) {
    float f = (T - ${HIT.toFixed(2)} - .03) / (D[i].z - ${HIT.toFixed(2)} - .03);
    if (f <= 0. || f >= 1.) continue;
    float up = 4. * f * (1. - f), r = .0085 + .013 * up;
    vec2 d = p - D[i].xy * f - vec2(0, -.05 * up);
    float l = length(d);
    o.rgb += C[i] * exp(-l * l / (r * r * 9.)) * .4 * smoothstep(0., .15, f);
    float b = smoothstep(r, r - 2.2 / UNIT, l) * smoothstep(0., .12, f);
    vec3 dc = C[i] * (.75 + .5 * smoothstep(r, -r, d.y)) + pow(max(0., 1. - length(d + r * .35) / (r * .55)), 1.5);
    o = mix(o, vec4(dc, 1.), b);
  }

  // the logo: soft while it falls, bent by the waves in the water, each colour a little differently
  vec2 bend = n * .034 * (1. - Q) * step(0., t);
  vec3 cover; 
  for (int k = 0; k < 3; k++) {
    vec2 v = (p + bend * (.8 + .2 * float(k)) - L.xy) / (2. * L.z) + .5;
    vec3 m = abs(v.x - .5) < .5 && abs(v.y - .5) < .5 ? texture2D(tex, v).rgb : vec3(0);
    float c = mix(m.r, m.b, SOFT);
    if (k == 0) cover.r = c; else if (k == 1) cover.g = c; else cover.b = c;
  }
  vec2 v = (p - L.xy) / L.z;
  float along = clamp((v.x * .8 + v.y * .35 + .5 + .1 * sin(T * 2.2 + v.y * 4.)) * 4., 0., 3.999);
  vec3 five = along < 1. ? mix(C[0], C[1], along) : along < 2. ? mix(C[1], C[2], along - 1.) : along < 3. ? mix(C[2], C[3], along - 2.) : mix(C[3], C[4], along - 3.);
  vec3 lc = mix(vec3(1), mix(five * .75 + .42, vec3(1), .25), INK * .9);
  lc = mix(lc, C[0], smoothstep(.15, .95, Q));
  float show_ = smoothstep(1., .72, FALL);
  cover *= show_;
  o.rgb = o.rgb * (1. - cover) + lc * cover;
  o.a = max(o.a, max(cover.r, max(cover.g, cover.b)));
  o.rgb += (hash(gl_FragCoord.xy + fract(T)) - .5) / 255. * o.a; // no stripes in the dark
  gl_FragColor = clamp(o, 0., 1.) * OUT;
}`;
  const make = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const prog = gl.createProgram();
  gl.attachShader(prog, make(gl.VERTEX_SHADER, "attribute vec2 a; void main() { gl_Position = vec4(a, 0, 1); }"));
  const fs = make(gl.FRAGMENT_SHADER, FRAG);
  gl.attachShader(prog, fs); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.warn(gl.getShaderInfoLog(fs)); return finish(); }
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.bindAttribLocation(prog, 0, "a"); gl.vertexAttribPointer(gl.getAttribLocation(prog, "a"), 2, gl.FLOAT, false, 0, 0);
  const at = (n) => gl.getUniformLocation(prog, n), U = Object.fromEntries(["R", "T", "Q", "OUT", "UNIT", "L", "FALL", "SOFT", "INK", "D", "C"].map((n) => [n, at(n)]));
  gl.uniform3fv(U.D, DROPS.flat()); gl.uniform3fv(U.C, COLORS.flat().map((v) => v / 255));

  // the mark in one picture: red = sharp, blue = soft, green = its glow
  const SIZE = 1024, c = document.createElement("canvas"), g = c.getContext("2d");
  c.width = c.height = SIZE; g.fillStyle = "#000"; g.fillRect(0, 0, SIZE, SIZE); g.globalCompositeOperation = "lighter";
  const shape = new Path2D("M14 25Q14 16 21.8 20.5L92.2 60.5Q100 65 92.2 69.5L21.8 109.5Q14 114 14 105Z");
  for (const [color, blur] of [["#f00", 0], ["#00f", 26], ["#0f0", 150]]) {
    g.save();
    const off = blur ? 3000 : 0, k = SIZE / 2 / 114; // the shape itself stays outside, only its shadow is seen
    g.shadowColor = color; g.shadowBlur = blur; g.shadowOffsetX = off;
    g.translate(SIZE / 2 - off, SIZE / 2); g.scale(k, k); g.translate(-57, -65);
    g.strokeStyle = blur ? "#fff" : color; g.lineCap = g.lineJoin = "round";
    const all = new Path2D(); // one path, one shadow
    all.addPath(shape);
    g.lineWidth = 8; g.stroke(all);
    g.lineWidth = 7; g.beginPath();
    for (const [x, y, h] of [[30.5, 54, 22], [43.75, 42.5, 45], [57.5, 51, 28], [70.5, 58, 14.5]]) { g.moveTo(x, y + 3.5); g.lineTo(x, y + h - 3.5); }
    g.stroke(); g.restore();
  }
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, c);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  for (const w of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, w, gl.CLAMP_TO_EDGE);

  let scale = 1, unit = 1, W = 0, H = 0, quality = 1;
  const fit = () => {
    W = innerWidth; H = innerHeight;
    scale = Math.min(devicePixelRatio || 1, 2, Math.sqrt(1.9e6 / (W * H))) * quality; // a big screen does not need every point
    canvas.width = Math.round(W * scale); canvas.height = Math.round(H * scale);
    unit = Math.min(W, H);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(U.R, canvas.width, canvas.height); gl.uniform1f(U.UNIT, unit * scale);
  };
  fit();

  let T = 0, open = 0, last = 0, landed = false, sum = 0, count = 0, trims = 0, id = 0, steady = 0, waited = 0;
  let photo = document.querySelector("#screen .on");
  const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2), hold = (x) => Math.min(1, Math.max(0, x));
  const step = (now) => {
    if (over) return;
    id = requestAnimationFrame(step);
    const ms = last ? now - last : 16;
    last = now;
    // Under the closed dark water the page is painted once in full, so that the graphics card has everything ready.
    // The logo starts to fall when the frames come regularly, at the latest after a second and a bit
    if (steady < 5) {
      if (!waited) {
        gl.uniform1f(U.OUT, 1); gl.uniform1f(U.FALL, 1); gl.uniform1f(U.SOFT, 1); gl.uniform3f(U.L, 0, 0, 1);
        photo?.decode().catch(() => {}).then(() => (photo = null));
      }
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (waited) root.classList.add("warm");
      steady = ms < 22 && waited > 60 && !photo ? steady + 1 : 0; waited += ms;
      if (steady < 5 && waited < 1300 && !open) return;
      steady = 5; root.classList.remove("warm"); root.dataset.go = 1;
    }
    if (T > 0.1) { sum += ms; count++; }
    if (count === 16) { if (sum / count > 23 && trims < 3) { quality *= 0.7; trims++; fit(); } sum = count = 0; } // a slower computer gets fewer points instead of fewer frames
    T += Math.min(ms, 34) / 1000;
    if (!open && T >= OPEN) leave();
    const t = T - HIT, fall = t < 0 ? 1 - (T / HIT) ** 2.4 : 0, fly = open ? hold((T - open) / FLY) : 0, e = ease(fly);
    // it falls towards the water, dips in and swims up again
    const dip = t < 0 ? 0 : Math.exp(-3.4 * t) * Math.sin(t * 9.5) * 0.2, box = mark.getBoundingClientRect();
    const rest = Math.min(0.27, 230 / unit) * (1 + 2.1 * fall) * (1 - dip), home = box.height / unit;
    const size = Math.exp(Math.log(rest) * (1 - e) + Math.log(home) * e);
    const hx = (box.left + box.width / 2 - W / 2) / unit, hy = (box.top + box.height / 2 - H / 2) / unit, bow = Math.sin(Math.PI * e) * 0.05;
    gl.uniform3f(U.L, hx * e, hy * e + bow, size);
    gl.uniform1f(U.T, T); gl.uniform1f(U.Q, open ? hold((T - open) / 1.25) : 0);
    gl.uniform1f(U.FALL, fall); gl.uniform1f(U.SOFT, hold(fall * 1.3)); gl.uniform1f(U.INK, hold((t - 0.35) / 0.9));
    const after = open ? T - open - FLY : 0;
    if (after >= 0 && open && !landed) { landed = true; root.classList.add("landed"); }
    gl.uniform1f(U.OUT, landed ? hold(1 - after / 0.16) : 1);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (after > 0.17) finish();
  };
  const leave = () => {
    if (open) return;
    open = T;
    canvas.style.pointerEvents = "none";
    root.classList.replace("intro", "enter");
  };
  const quick = ["pointerdown", "wheel", "touchmove", "keydown", "scroll"];
  quick.forEach((k) => addEventListener(k, leave, { passive: true }));
  addEventListener("resize", fit);
  canvas.addEventListener("webglcontextlost", finish);
  stop = () => {
    cancelAnimationFrame(id);
    quick.forEach((k) => removeEventListener(k, leave)); removeEventListener("resize", fit);
    root.classList.remove("landed", "warm"); delete root.dataset.go;
    gl.getExtension("WEBGL_lose_context")?.loseContext();
  };
  document.body.append(canvas);
  id = requestAnimationFrame(step);
};

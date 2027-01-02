// Escenas: una imagen fija que cobra vida con WebGL. Viene de player/scene.js de Fader TV;
// acá además llena pantallas de cualquier forma, tiene cámara y el espectro lleva faders.
// El agua ondula, corren las nubes o cae nieve, bajan hojas y pétalos, la luz cambia a lo
// largo de la canción, los faroles laten con los graves y abajo va el espectro. Todo se
// calcula en la placa de video, sin video que descargar ni decodificar.
//
// Cada escena se describe en data/catalog.json. Su máscara lleva en rojo la
// zona que se mueve (agua, ventana o cielo de tormenta), en verde las luces y en azul el halo.
import { TEARS } from "./lagrimas.js?v=1";
import { WIND } from "./viento.js?v=1";
import { TANGO } from "./tango.js?v=1";
export const BARS = 48;
export const WAVES = 8, WAVE_LIFE = 5; // ondas al tocar: cuántas a la vez y cuántos segundos dura cada una

const VERT = `attribute vec2 p; varying vec2 seen, scr;
uniform vec4 cam;  // parte de la imagen que se ve: origen y tamaño
void main() { scr = vec2(p.x, 1. - p.y); seen = cam.xy + scr * cam.zw; gl_Position = vec4(p * 2. - 1., 0., 1.); }`;

const FRAG = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 seen, scr; // punto de la imagen y punto de la pantalla
uniform sampler2D img, mask;
#ifdef STOLKO_DISSOLVE
uniform sampler2D previousImg;
uniform float dissolve;
#endif
uniform vec3 tint;      // color del ambiente según el momento
uniform float t, lamp, hor;  // segundos, brillo de las luces, altura del horizonte
uniform vec3 bolt;       // relámpago: fuerza y posición
uniform vec4 b[${BARS / 4}], pk[${BARS / 4}]; // espectro y sus picos
uniform vec3 hue[3];     // colores del espectro: abajo, arriba y fader
uniform vec4 box;        // lugar del espectro en pantalla: x, piso, ancho, alto
uniform float px;        // alto de un píxel
vec2 bar(float i) {
  float k = floor(i / 4.), m = i - k * 4.;
  vec4 q = vec4(0.), r = q;
  for (int j = 0; j < ${BARS / 4}; j++) if (float(j) == k) { q = b[j]; r = pk[j]; }
  return m < .5 ? vec2(q.x, r.x) : m < 1.5 ? vec2(q.y, r.y) : m < 2.5 ? vec2(q.z, r.z) : vec2(q.w, r.w);
}
#if defined(TOUCH) || defined(TANGO)
uniform vec4 cam;
#endif
#ifdef TOUCH
uniform vec2 wide;       // ancho y alto de la pantalla, sobre el lado más largo
uniform vec3 wave[${WAVES}];   // cada toque: lugar en la pantalla y segundos que lleva
uniform float bend;      // cuánto se curva la imagen al paso de las ondas
#endif
#ifdef TEARS
${TEARS}
#endif
#ifdef WIND
${WIND}
#endif
#ifdef TANGO
${TANGO}
#endif
void main() {
  vec2 v = seen;
#ifdef TANGO
  v = moved(v);
#endif
#ifdef TOUCH
  // De cada toque sale un tren de anillos, uno rosa y uno verde, que se abre, curva la imagen como el agua y se apaga.
  vec2 push = vec2(0.);
  float pink = 0., green = 0.;
  for (int i = 0; i < ${WAVES}; i++) {
    float age = wave[i].z;
    if (age < 0.) continue;
    vec2 q = (scr - wave[i].xy) * wide;
    float r = length(q), behind = age * (.34 - .024 * age) - r;
    float force = smoothstep(-.012, .012, behind) * exp(-max(behind, 0.) * 4.5) * pow(max(0., 1. - age / ${WAVE_LIFE}.), 1.4) * smoothstep(0., .12, age);
    float swing = cos((behind - .016) * 72.);
    pink += force * pow(.5 + .5 * swing, 5.);
    green += force * pow(.5 - .5 * swing, 5.);
    push += q / max(r, .001) * force * swing * smoothstep(0., .03, r);
  }
  v += push / wide * cam.zw * .007 * bend;
#endif
#ifdef SNOW
  // Interior: afuera cambia la hora del día y adentro la luz sigue cálida.
  vec3 m = texture2D(mask, v).rgb;
  vec3 o = texture2D(img, v).rgb * mix(mix(vec3(1., .96, .90), tint, .5), tint, m.r);
#else
  // Agua: olas más chicas y juntas a lo lejos, más grandes cerca.
  float near = clamp((v.y - hor) / (1. - hor), 0., 1.);
  float f = 1. / (near + .16);
  float a = sin(v.y * 95. * f + t * 1.5 + sin(v.x * 14. + t * .5) * 1.6 + sin(v.x * 37. - t * .7) * 1.1);
  float c = sin(v.y * 160. * f - t * 1.1 + v.x * 34.);
  vec2 d = vec2(a * .6 + c * .4, c * .5) * vec2(.0016 + .0050 * near, .0014 + .0045 * near);
#ifdef DUST
  // Interior con sol: detrás de los vidrios las hojas se mecen con la brisa.
  d = vec2(sin(t * .9 + v.y * 21. + v.x * 13.) + .5 * sin(t * 1.7 + v.x * 40.), .6 * cos(t * .7 + v.x * 25.)) * .0022;
#endif
  // Con la máscara en origen y destino, lo que no es agua no se deforma.
  float w = texture2D(mask, v).r;
  w *= smoothstep(.6, 1., texture2D(mask, v + d).r);
#ifdef SKY
  // Arriba del horizonte la máscara es cielo: no ondula, corren las nubes.
  w *= step(hor, v.y);
#endif
  vec2 uv = v + d * w;
  vec3 m = texture2D(mask, uv).rgb;
  vec3 s = texture2D(img, uv).rgb;
#ifdef SKY
  if (v.y < hor && m.r > 0.) {
    // Dos copias que avanzan desfasadas y se funden: las nubes corren sin saltos.
#ifdef RAIN
    vec2 wind = vec2(.085, -.012) * (1.15 - v.y);
#else
    vec2 wind = vec2(.042, -.004) * (1.15 - v.y); // buen tiempo: la mitad de viento
#endif
    wind.y += sin(v.x * 9. + t * .12) * .012;
    float p0 = fract(t / 18.), p1 = fract(t / 18. + .5);
    vec2 d0 = wind * (p0 - .5), d1 = wind * (p1 - .5);
    vec3 s0 = texture2D(img, v + d0 * smoothstep(.5, 1., texture2D(mask, v + d0).r) * m.r).rgb;
    vec3 s1 = texture2D(img, v + d1 * smoothstep(.5, 1., texture2D(mask, v + d1).r) * m.r).rgb;
    s = mix(s0, s1, abs(2. * p0 - 1.));
#ifdef RAIN
    // Relámpago lejano: ilumina las nubes desde adentro, más las claras.
    vec2 q = (v - bolt.yz) * vec2(1.5, 1.9);
    s += (s * 1.5 + .03) * vec3(.85, .85, 1.1) * bolt.x * exp(-dot(q, q) * 5.) * m.r;
#endif
  }
#endif
#ifdef RAIN
  // Anillos de las gotas en los charcos.
  vec2 g = vec2(v.x * 26., (v.y - hor) * 60. / (.55 + near));
  vec2 cell = floor(g);
  float seed = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453);
  float age = fract(t * .75 + seed), ring = length(fract(g) - .5) - age * .46;
  s += w * smoothstep(.07, 0., abs(ring)) * (1. - age) * step(.45, seed) * vec3(.20, .20, .27);
  s *= 1. + bolt.x * .10;
#endif
  // El brillo va por manchas, para que no se vean renglones parejos.
  float patches = .5 + .5 * sin(v.x * 23. + t * .6 + sin(v.y * 31. * f) * 2.);
  float glint = 1. + w * a * c * patches * (.06 + .14 * near);
  vec3 o = s * tint * glint * (1. - m.g) + s * m.g * lamp * glint;
#endif
  o += vec3(1., .62, .28) * m.b * (lamp - .75) * .55;
#ifdef TEARS
  o = alive(o, v, m.r, lamp);
#endif
#ifdef WIND
  o = blown(o, v, tint);
#endif
#ifdef TANGO
  o = lit(o, v);
#endif
  // En las escenas de encuadre seguro, integra el espacio sobrante con un
  // degradado del color del borde de la propia ilustración.
  float outside = max(max(-v.x, v.x - 1.), max(-v.y, v.y - 1.));
  if (outside > 0.) {
    vec2 edge = clamp(v, vec2(.015), vec2(.985));
    vec3 fill = (texture2D(img, edge).rgb +
                 texture2D(img, clamp(edge + vec2(.018, .025), vec2(0.), vec2(1.))).rgb +
                 texture2D(img, clamp(edge - vec2(.018, .025), vec2(0.), vec2(1.))).rgb) / 3.;
    o = mix(o, mix(fill * .35, vec3(.025, .04, .075), smoothstep(.015, .18, outside)), smoothstep(0., .045, outside));
  }
#ifdef STOLKO_DISSOLVE
  // Mezcla de imágenes antes del espectro: los faders y la letra siguen vivos.
  vec3 before = texture2D(previousImg, clamp(v, vec2(.015), vec2(.985))).rgb;
  if (outside > 0.) before = mix(before, mix(before * .35, vec3(.025,.04,.075), smoothstep(.015,.18,outside)), smoothstep(0.,.045,outside));
  o = mix(before, o, dissolve);
#endif
  // Bordes y piso más oscuros, como en el cine: ahí van el espectro y los subtítulos.
  vec2 e = scr - .5;
  o *= (1. - .55 * smoothstep(.5, 1., scr.y)) * (1. - .5 * dot(e, e));
#ifdef TANGO
  o = filmed(o);
#endif
#ifdef TOUCH
  o = mix(o, vec3(1., .30, .66), min(.62, pink * .7)) + vec3(.42, .16, .30) * pink * pink * pink;
  o = mix(o, vec3(.22, .95, .58), min(.62, green * .7)) + vec3(.14, .38, .24) * green * green * green;
#endif
  // Espectro: cada barra lleva encima su fader, que sube de golpe y baja despacio.
  float x = (scr.x - box.x) / box.z * ${BARS}., y = box.y - scr.y;
  if (y > -.002 && y < box.w * 1.2 && x > 0. && x < ${BARS}.) {
    vec2 l = bar(floor(x));
    float side = abs(fract(x) - .5), h = .003 + l.x * box.w, knob = .010 + l.y * box.w;
    vec3 color = mix(hue[0], hue[1], clamp(y / box.w, 0., 1.));
    o += color * l.x * .22 * exp(-max(y - h, 0.) / (box.w * .14)) * smoothstep(.5, .1, side);
    o = mix(o, color, .9 * smoothstep(.29, .25, side) * step(0., y) * smoothstep(h, h - px * 1.5, y));
    o = mix(o, hue[2], .95 * smoothstep(.41, .37, side) * smoothstep(px * 1.5, 0., abs(y - knob) - .0016));
  }
  gl_FragColor = vec4(o, 1.);
}`;

// Hojas, pétalos, copos, gotas y polvo: un punto por cada uno, con la caída resuelta en la placa.
const FALL_VERT = `attribute float n;
uniform float t, width;  // width: ancho de la imagen completa, en píxeles
uniform vec4 cam;
varying vec4 k;  // ángulo, giro de canto, color, brillo
varying vec2 at;
float h(float x) { return fract(sin(x * 12.9898) * 43758.5453); }
void main() {
#ifdef RAIN
  // Seis de cada diez son hilos claros; el resto, gotas negras más grandes.
  float dark = step(.6, h(n + .2)), q = t * (1.1 + .5 * h(n + .3)) + h(n);
  float turn = floor(q), y = fract(q) * 1.16 - .08;
  float x = h(n * 1.7 + turn) * 1.25 - y * .21;
  gl_PointSize = width * mix(.030 + .018 * h(n + .5), .022 + .022 * h(n + .5) * h(n + .4), dark);
  k = vec4(0., 0., dark, mix(.36, .88, dark));
#elif defined(SNOW)
  float speed = .035 + .05 * h(n + .3), q = t * speed + h(n);
  float turn = floor(q), y = fract(q) * 1.04 - .02;
  float x = h(n * 1.7 + turn) + sin(t * .5 + n) * .012;
  gl_PointSize = width * (.0028 + .0052 * h(n + .3));
  k = vec4(0., 1., 0., .5 + .4 * h(n + .7));
#elif defined(ASH)
  // Ceniza fina arrastrada lateralmente por el viento; no mueve la ilustración.
  float q = t * (.026 + .028 * h(n + .3)) + h(n);
  float x = fract(q) * 1.12 - .06;
  float y = h(n * 1.7 + floor(q)) + .018 * sin(t * .9 + n) + .014 * sin(t * .3 + n * 5.);
  gl_PointSize = width * (.0017 + .0026 * h(n + .5));
  k = vec4(0., 1., 0., .20 + .37 * abs(sin(t * .45 + n)));
#elif defined(DUST)
  // Motas de polvo: flotan casi quietas y brillan de a ratos.
  float q = t * (.008 + .010 * h(n + .3)) + h(n), turn = floor(q), y = fract(q);
  float x = h(n * 1.7 + turn) + sin(t * .22 + n) * .02;
  y += sin(t * .31 + n * 3.) * .012;
  gl_PointSize = width * (.0024 + .0036 * h(n + .5));
  k = vec4(0., 1., 0., .35 + .55 * abs(sin(t * .5 + n)));
#else
  float speed = .045 + .035 * h(n + .3), q = t * speed + h(n);
  float turn = floor(q), y = fract(q) * 1.12 - .06;
  float x = h(n * 1.7 + turn) * 1.05 - .15 + y * .16 + sin(t * .9 + n * 2.) * .022;
  gl_PointSize = width * (.018 + .012 * h(n + .5));
  k = vec4(t * (h(n + .9) - .5) * 1.6 + n, .35 + .65 * abs(sin(t * .8 + n)), step(.55, h(n + .2)), 1.);
#endif
  at = vec2(x, y);
  x = (x - cam.x) / cam.z; y = (y - cam.y) / cam.w;
  gl_Position = vec4(x * 2. - 1., 1. - y * 2., 0., 1.);
}`;

const FALL_FRAG = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec4 k;
varying vec2 at;
uniform sampler2D mask;
uniform vec3 tint;
uniform vec4 cam;
uniform vec2 size;       // pantalla, en píxeles
void main() {
  vec2 p = gl_PointCoord - .5;
#ifdef RAIN
  // Trazo inclinado que se afina hacia arriba, con la gota en la punta.
  float along = dot(p, vec2(-.36, .933)), side = abs(dot(p, vec2(.933, .36)));
  float tail = smoothstep(-.46, .36, along) * smoothstep(.46, .40, along);
  float a = smoothstep(1., .4, side / (.004 + mix(.016, .062, k.z) * tail)) * step(abs(along), .46) * k.w * (.25 + .75 * tail);
#ifdef CALM
  a *= 1. - k.z; // lluvia tranquila: sin gotas negras
#endif
#ifdef GLASS
  // Lluvia detrás de una ventana: solo se ve a través de los vidrios.
  a *= texture2D(mask, cam.xy + cam.zw * vec2(gl_FragCoord.x / size.x, 1. - gl_FragCoord.y / size.y)).r;
#endif
  gl_FragColor = vec4(mix(vec3(.74, .74, .95), vec3(.035, .03, .06), k.z), a);
#elif defined(SNOW)
  // Los copos solo se ven a través de los vidrios.
  vec2 v = cam.xy + cam.zw * vec2(gl_FragCoord.x / size.x, 1. - gl_FragCoord.y / size.y);
  float a = smoothstep(.5, .15, length(p)) * k.w * texture2D(mask, v).r;
  gl_FragColor = vec4(mix(vec3(1.), tint, .5), a);
#elif defined(ASH)
  float a = smoothstep(.5, .12, length(p)) * k.w;
  gl_FragColor = vec4(vec3(.79, .76, .71), a);
#elif defined(DUST)
  // El polvo solo se ve donde da el sol (verde en la máscara).
  vec2 v = cam.xy + cam.zw * vec2(gl_FragCoord.x / size.x, 1. - gl_FragCoord.y / size.y);
  float a = smoothstep(.5, .1, length(p)) * k.w * min(1., texture2D(mask, v).g * 4.);
  gl_FragColor = vec4(1., .90, .66, a);
#else
  float c = cos(k.x), s = sin(k.x);
  p = vec2(c * p.x - s * p.y, s * p.x + c * p.y);
  p.y /= k.y;
  float r = 1. - 4. * p.x * p.x, e = abs(p.y);
  // Hoja: dos puntas y nervadura. Pétalo: más redondo, con la base clara.
  float leaf = .25 * r, petal = .40 * sqrt(max(r, 0.)) * (.75 + .5 * p.x);
  float a = smoothstep(0., .07, mix(leaf, petal, k.z) - e);
  vec3 gold = mix(vec3(.50, .36, .12), vec3(.90, .68, .28), smoothstep(0., .05, e) * (.75 + p.y));
  vec3 pink = mix(vec3(1., .86, .84), vec3(.93, .58, .62), p.x + .5);
  gl_FragColor = vec4(mix(gold, pink, k.z) * mix(vec3(1.), tint, .8), a);
#endif
}`;

// Luz en un punto de la canción (0 a 1). Cada paso: [momento, [r, g, b], brillo de las luces].
export function lightAt(light, p) {
  p = Math.min(1, Math.max(0, p));
  const i = Math.max(1, light.findIndex(k => k[0] >= p));
  const [p0, a, la] = light[i - 1], [p1, z, lz] = light[i];
  const k = (p - p0) / (p1 - p0), mix = (x, y) => x + (y - x) * k;
  return { tint: a.map((x, j) => mix(x, z[j])), lamp: mix(la, lz) };
}

// Relámpagos lejanos: uno cada 14 segundos más o menos, que crece y se apaga despacio.
// Nunca parpadea, para no molestar a personas fotosensibles.
export const BOLT_EVERY = 14;
export function boltAt(time) {
  const n = Math.floor(time / BOLT_EVERY), r = k => { const x = Math.sin(n * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };
  const s = time - n * BOLT_EVERY - 4 - r(1) * 5;
  const force = s <= 0 ? 0 : s < .5 ? s / .5 : Math.exp(-(s - .5) / .7);
  return [force * (.6 + .4 * r(2)), .5 + .42 * r(3), .1 + .3 * r(4)];
}

// Cámara: qué parte de la imagen se ve. Llena la pantalla sin deformar y se mueve muy despacio
// entre los personajes y el paisaje, así en un celular parado también se ve la escena entera.
const RATIO = 1672 / 941;
// `shape` es la proporción de la ilustración, si no es la de siempre (`ratio` en la escena), y `rise`, la altura
// que queda al medio cuando no entra entera: así una ilustración vertical también llena una pantalla ancha.
export function cameraAt(time, ratio, [from, to], seed = 0, safeFrame = false, shape = RATIO, rise = null) {
  // Las ilustraciones de cuerpo entero mantienen todos sus bordes visibles.
  // El espacio restante se integra con el fondo; nunca se corta una cabeza.
  if (safeFrame) {
    const w = Math.max(1, ratio / RATIO), h = Math.max(1, RATIO / ratio);
    return [(1 - w) / 2, (1 - h) / 2, w, h];
  }
  const zoom = 1.045 + .03 * Math.sin(time / 19 + seed * 6);
  const w = Math.min(1, ratio / shape) / zoom, h = Math.min(1, shape / ratio) / zoom;
  const keep = x => Math.min(1 - w / 2, Math.max(w / 2, x)), k = .5 - .5 * Math.cos(time / 13);
  const x = keep(from) + (keep(to) - keep(from)) * k;
  if (rise !== null) return [x - w / 2, Math.min(1 - h, Math.max(0, rise - h / 2 + .006 * Math.sin(time / 23 + seed * 4))), w, h];
  return [x - w / 2, (1 - h) * (.35 + .12 * Math.sin(time / 23 + seed * 4)), w, h];
}

export const loadImage = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });

// Devuelve { show, draw, destroy }, o null si no hay WebGL (queda la imagen fija).
export function createStage(canvas) {
  const gl = canvas.getContext("webgl", { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: "low-power" });
  if (!gl) return null;

  const programs = {};
  function program(name, vert, frag, define) {
    const key = name + define;
    if (programs[key]) return programs[key];
    const prog = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, define + src); gl.compileShader(s); gl.attachShader(prog, s);
    }
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog) || "WebGL");
    const u = {};
    for (let i = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) {
      const n = gl.getActiveUniform(prog, i).name.replace("[0]", "");
      u[n] = gl.getUniformLocation(prog, n);
    }
    gl.useProgram(prog);
    if (u.img) gl.uniform1i(u.img, 0);
    if (u.mask) gl.uniform1i(u.mask, 1);
    if (u.loose) gl.uniform1i(u.loose, 2);
    if (u.previousImg) gl.uniform1i(u.previousImg, 3);
    return programs[key] = { prog, u };
  }
  const buffer = data => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW); return b; };
  const quad = buffer([0, 0, 2, 0, 0, 2]), seeds = buffer(Array.from({ length: 256 }, (_, i) => i + 1));
  gl.enableVertexAttribArray(0); // los dos programas tienen un solo atributo
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  const textures = [0, 1, 2, 3].map(i => {
    const x = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + i);
    gl.bindTexture(gl.TEXTURE_2D, x);
    for (const [k, val] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, val);
    return x;
  });

  let scene = null, wanted = null, lastPicture = null, fadeFrom = null, fadeStart = 0;
  const isStolko = s => /^stolko-lyubvi-\d{2}\.webp$/.test(s?.image || "");
  const transition = () => {
    if (!fadeFrom) return null;
    const k = Math.min(1, Math.max(0, (performance.now() - fadeStart) / 1650));
    if (k >= 1) { fadeFrom = null; return null; }
    return { previous: fadeFrom, mix: k * k * (3 - 2 * k) };
  };
  return {
    get ready() { return !!scene; },
    get image() { return scene?.image; },
    get transition() { return transition(); },
    // Pone una escena. Si se pide otra antes de que cargue, gana la última.
    async show(next, dir, animate = true) {
      if (wanted === next) return;
      wanted = next;
      const pics = await Promise.all([next.image, next.mask, ...(next.wind ? [next.wind] : [])].map(f => loadImage(dir + f)));
      if (wanted !== next) return;
      const isClipScene = isStolko(next);
      const shouldFade = animate && isClipScene && isStolko(scene) && lastPicture && scene.image !== next.image;
      fadeFrom = shouldFade ? scene.image.replace(/\.webp$/, "") : null;
      fadeStart = performance.now();
      if (isClipScene) {
        gl.activeTexture(gl.TEXTURE3);
        gl.bindTexture(gl.TEXTURE_2D, textures[3]);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, shouldFade ? lastPicture : pics[0]);
      }
      lastPicture = pics[0];
      const define = ({ snow: "#define SNOW\n", window: "#define SNOW\n", rain: "#define SKY\n#define RAIN\n", clouds: "#define SKY\n", ash: "#define SKY\n#define ASH\n", dust: "#define DUST\n" }[next.effect] || "") + (next.tears ? "#define TEARS\n" : "") + (next.wind ? "#define WIND\n" : "") + (isClipScene ? "#define STOLKO_DISSOLVE\n" : "");
      const count = Math.min(256, next.drops || next.snow || next.dust || next.leaves || next.ash || 0);
      const back = program("back", VERT, FRAG, define), fall = count ? program("fall", FALL_VERT, FALL_FRAG, next.effect === "window" ? "#define RAIN\n#define CALM\n#define GLASS\n" : (next.calm ? "#define CALM\n" : "") + define) : null;
      pics.forEach((pic, i) => {
        gl.activeTexture(gl.TEXTURE0 + i);
        gl.bindTexture(gl.TEXTURE_2D, textures[i]);
        const kind = i === 2 ? gl.RGBA : gl.RGB; // solo la capa del viento tiene transparencia
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, i === 2);
        gl.texImage2D(gl.TEXTURE_2D, 0, kind, kind, gl.UNSIGNED_BYTE, pic);
      });
      scene = { ...next, define, back, fall, count };
    },
    // `waves`, solo en las canciones con ondas al tocar: [x, y, segundos] de cada toque. `calm` no curva la imagen.
    // `tango`, solo en las canciones de la radio tango: lo que da tangoAt (tango.js).
    draw({ time, progress, bass, bars, peaks, box, seed, tones, waves, calm, tango }) {
      if (!scene) return;
      const { fall, count } = scene, extra = (waves ? "#define TOUCH\n" : "") + (tango ? "#define TANGO\n" : ""), back = extra ? program("back", VERT, FRAG, scene.define + extra) : scene.back, l = lightAt(scene.light, progress);
      const cam = cameraAt(time, canvas.width / canvas.height, scene.focus, seed, scene.safeFrame, scene.ratio, scene.rise);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.useProgram(back.prog);
      gl.uniform3fv(back.u.tint, l.tint);
      if (back.u.dissolve) gl.uniform1f(back.u.dissolve, calm ? 1 : (transition()?.mix ?? 1));
      gl.uniform1f(back.u.lamp, l.lamp + bass * .5);
      gl.uniform1f(back.u.t, time);
      gl.uniform1f(back.u.hor, scene.horizon || 0);
      if (back.u.bolt) gl.uniform3fv(back.u.bolt, scene.calm ? [0, 0, 0] : boltAt(time)); // lluvia tranquila: sin relámpagos
      gl.uniform4fv(back.u.b, bars);
      gl.uniform4fv(back.u.pk, peaks);
      gl.uniform3fv(back.u.hue, tones.flatMap(c => [1, 3, 5].map(k => parseInt(c.slice(k, k + 2), 16) / 255)));
      gl.uniform4fv(back.u.box, box);
      gl.uniform4fv(back.u.cam, cam);
      gl.uniform1f(back.u.px, 1 / canvas.height);
      if (waves) {
        const long = Math.max(canvas.width, canvas.height);
        gl.uniform2f(back.u.wide, canvas.width / long, canvas.height / long);
        gl.uniform3fv(back.u.wave, Array.from({ length: WAVES }, (_, i) => waves[i] || [0, 0, -1]).flat());
        gl.uniform1f(back.u.bend, calm ? 0 : 1);
      }
      if (tango) {
        const { zone, dial, move } = scene, k = tango.act, mid = (bars[14] + bars[18] + bars[22]) / 3;
        gl.uniform4f(back.u.show, tango.film, tango.splice, tango.beams, tango.ball);
        gl.uniform4fv(back.u.zone, zone || [0, 0, 0, 0]);
        gl.uniform4fv(back.u.dial, dial || [0, 0, 0, 0]);
        gl.uniform3f(back.u.act, move === "bellows" ? k * (.05 * Math.sin(time * 1.1) + .05 * bass) : 0, move === "couple" ? k * .12 * Math.sin(time * .95) : 0, move === "vinyl" ? k : 0);
        gl.uniform3f(back.u.beat, bass, mid, tango.glow);
        gl.uniform1f(back.u.frame, tango.frame);
        gl.uniform1f(back.u.asp, canvas.width / canvas.height);
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, quad);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (!fall) return;
      gl.useProgram(fall.prog);
      gl.uniform3fv(fall.u.tint, l.tint);
      gl.uniform1f(fall.u.t, time);
      gl.uniform1f(fall.u.width, canvas.width / cam[2]);
      gl.uniform4fv(fall.u.cam, cam);
      if (fall.u.size) gl.uniform2f(fall.u.size, canvas.width, canvas.height);
      gl.bindBuffer(gl.ARRAY_BUFFER, seeds);
      gl.vertexAttribPointer(0, 1, gl.FLOAT, false, 0, 0);
      gl.enable(gl.BLEND);
      gl.drawArrays(gl.POINTS, 0, count);
      gl.disable(gl.BLEND);
    },
    destroy() { wanted = scene = null; gl.getExtension("WEBGL_lose_context")?.loseContext(); },
  };
}


// Radio Tango: efectos de las canciones con `tango` ("milonga" o "electro"). Una radio antigua titila, a ratos la
// imagen pasa a ser cinta de película vieja, y hay reflectores o, en el electrotango, una bola de espejos.
// Todo sale del segundo de la canción: siempre cae en el mismo lugar y no hay que guardar nada.
// La película cubre cada cambio de ilustración. Nada destella fuerte, para no molestar a personas fotosensibles.

const clamp = x => Math.min(1, Math.max(0, x));
const smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const between = (t, from, to, edge) => smooth(from, from + edge, t) * (1 - smooth(to - edge, to, t));
const dice = n => { const x = Math.sin(n * 12.9898) * 43758.5453; return x - Math.floor(x); };
const noise = x => { const n = Math.floor(x), k = smooth(0, 1, x - n); return dice(n) * (1 - k) + dice(n + 1) * k; };

// Brillo del dial, de 0 a 1: una válvula vieja que respira y cada tanto casi se apaga.
export const flicker = t => (.55 + .45 * noise(t * 2.3)) * (.22 + .78 * smooth(.24, .5, noise(t * 1.6 + 40)));

export const HEAD = 8; // segundos de película con los que empieza cada tema
export function tangoAt(song, time, clock, bass, still) {
  const cuts = (song.sceneSequence || []).map(c => c.at).filter(Boolean), end = song.out || song.seconds;
  let film = 1 - smooth(HEAD - 2, HEAD, time), splice = 0, radio = between(time, HEAD + 1, HEAD + 21, 1.2);
  for (const at of cuts) {
    film = Math.max(film, between(time, at - 5, at + 9, 1.6));
    splice = Math.max(splice, clamp((time - at + .3) / .9) % 1); // la cinta se saltea un cuadro
    radio = Math.max(radio, between(time, at + 12, at + 32, 1.2));
  }
  radio = Math.max(radio, between(time, end - 16, end + 9, 1.2)); // y se despide con el tema
  const electro = song.tango === "electro";
  if (still) return { film: 0, splice: 0, frame: 0, beams: electro ? 0 : .6, ball: electro ? .6 : 0, act: 0, radio: 1, glow: .8, time: 0 };
  const lit = (1 - .75 * film) * smooth(HEAD - 3, HEAD + 3, time);
  return { film, splice, frame: Math.floor(clock * 15) % 997, beams: electro ? 0 : lit, ball: electro ? lit : 0, act: 1, radio, glow: clamp(flicker(clock) + bass * .3), time: clock };
}

// Lo que se suma al dibujo de scene.js.
export const TANGO = `
uniform vec4 show;       // cuánto hay de película, salto de cuadro, reflectores y bola de espejos
uniform vec4 zone, dial; // lugar de la ilustración que se mueve (centro y radios), y dial de su radio
uniform vec3 act;        // cuánto se estira el bandoneón, se mece la pareja y brilla el disco
uniform vec3 beat;       // graves, medios y brillo del dial
uniform float frame, asp; // cuadro de la película, ancho sobre alto de la pantalla
float rnd(vec2 p) { p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }

// Antes de leer la imagen: dónde mirar.
vec2 moved(vec2 v) {
  float slip = show.y * show.y * (3. - 2. * show.y);
  if (show.y > 0.) v.y = cam.y + fract(scr.y + slip) * cam.w;
  v += show.x * (vec2(rnd(vec2(frame, 1.)), rnd(vec2(frame, 2.))) - .5) * vec2(.0022, .0035);
  vec2 q = (v - zone.xy) / max(zone.zw, vec2(.001));
  float in_ = smoothstep(1., .35, length(q));
  v.x -= (v.x - zone.x) * act.x * in_;                      // el fuelle se abre y se cierra
  v.x += act.y * zone.z * in_ * clamp((1. - q.y) * .5, 0., 1.); // la pareja se mece desde los pies
  return v;
}

float beam(vec2 q, float lean, float wide) { // un reflector: se abre y se apaga al bajar
  float a = atan(q.x, q.y) - lean;
  return exp(-a * a / (wide * wide)) * smoothstep(1.35, .1, length(q));
}

vec3 lit(vec3 o, vec2 v) {
  // La radio pintada en la ilustración: se enciende el dial y tiñe lo que tiene cerca.
  if (dial.z > 0.) {
    vec2 q = (v - dial.xy) / dial.zw;
    float r = dot(q, q), warm = smoothstep(.12, .5, dot(o, vec3(.4, .5, .1)));
    o *= mix(1., .55 + .75 * beat.z, exp(-r * 1.2));
    o += vec3(1., .60, .20) * beat.z * (exp(-r * 1.4) * (.10 + .55 * warm) + .10 * exp(-r * .22));
  }
  // El disco de vinilo gira: la luz le da la vuelta.
  if (act.z > 0.) {
    vec2 q = (v - zone.xy) / zone.zw;
    float r = length(q), s = abs(sin(atan(q.y, q.x) * 1. + t * 1.1));
    o += vec3(1., .82, .62) * act.z * pow(s, 26.) * .30 * smoothstep(1., .93, r) * smoothstep(.40, .48, r) * (.7 + .3 * sin(r * 90.));
  }
  if (show.z > 0.) {
    vec2 s = vec2(scr.x * asp, scr.y);
    float dusty = .72 + .28 * sin(scr.x * 9. - t * .5 + sin(scr.y * 7. + t * .35) * 2.);
    vec3 l = vec3(1., .70, .34) * beam(s - vec2(.12 * asp, -.12), .42 + .20 * sin(t * .23), .10) * (.45 + 1.0 * beat.x)
           + vec3(1., .30, .36) * beam(s - vec2(.52 * asp, -.16), .24 * sin(t * .19 + 2.), .09) * (.40 + 1.1 * beat.y)
           + vec3(1., .80, .52) * beam(s - vec2(.90 * asp, -.12), -.40 + .20 * sin(t * .27 + 4.), .10) * (.45 + 1.0 * beat.x);
    o += l * dusty * show.z * (.26 + .85 * o);
  }
  if (show.w > 0.) {
    // Bola de espejos: manchas de luz que giran por todo el salón, y la bola arriba.
    vec2 c = vec2(.77, .15), q = (scr - c) * vec2(asp, 1.);
    float r = length(q), R = .062;
    vec2 g = vec2(atan(q.x, q.y) * 5.4 + t * .16, log(max(r, .01)) * 4.6), n = floor(g), f = fract(g) - .5;
    n.x = mod(n.x, 34.);
    float k = rnd(n + 7.), spot = smoothstep(.34, .16, length(f * vec2(1., .8))) * step(.42, k) * smoothstep(R, R * 3., r);
    vec3 tone = k < .62 ? vec3(1., .25, .62) : k < .82 ? vec3(.25, .78, 1.) : vec3(1., .74, .36);
    o *= mix(vec3(1.), vec3(.84, .80, 1.14), show.w * .8);
    o += tone * spot * show.w * (.10 + .42 * beat.x + .25 * o);
    o += vec3(.45, .35, .8) * exp(-max(r - R, 0.) * 16.) * show.w * (.10 + .3 * beat.y);
    if (abs(q.x) < .0012 && q.y < 0.) o = mix(o, vec3(.55), show.w * .7);
    if (r < R) {
      vec2 p = q / R; float z = sqrt(max(0., 1. - dot(p, p)));
      vec2 tile = vec2(atan(p.x, z) * 4.2 + t * .55, asin(clamp(p.y, -1., 1.)) * 4.6), m = floor(tile), e = abs(fract(tile) - .5);
      float shine = pow(rnd(m + 3.), 3.);
      vec3 glass = mix(vec3(.10, .09, .17), mix(vec3(.75, .85, 1.), tone, .35), .15 + .85 * shine) * (.45 + .55 * z) * (.8 + .6 * beat.x);
      o = mix(o, glass * smoothstep(.5, .42, max(e.x, e.y)), show.w);
    }
  }
  return o;
}

// Cinta: sepia, grano, rayas, pelusas y las perforaciones corriendo a los costados.
vec3 filmed(vec3 o) {
  float film = show.x, dip = show.y > 0. ? 1. - smoothstep(0., .5, abs(show.y - .5)) : 0.;
  vec2 s = vec2(scr.x * asp, scr.y);
  float lum = dot(o, vec3(.32, .56, .12));
  o = mix(o, pow(lum, .9) * vec3(1.18, .96, .68) * 1.06, film * .88);
  o *= 1. - film * .07 * rnd(vec2(frame, 5.));
  o += film * (rnd(floor(scr / px / vec2(asp, 1.) * vec2(asp, 1.) * .6) + frame) - .5) * .11;
  for (int i = 0; i < 3; i++) {
    float k = float(i), hold = floor(frame / (7. + k * 5.)), x = rnd(vec2(hold, k + 11.));
    float line = smoothstep(px * 1.6, 0., abs(s.x - x * asp + .0015 * sin(scr.y * 9. + frame)));
    o += film * line * step(.35, rnd(vec2(hold, k + 21.))) * (k < 1.5 ? .20 : -.24) * (.5 + .5 * rnd(vec2(floor(scr.y * 40.), frame)));
    vec2 p = s - vec2(rnd(vec2(frame, k + 31.)) * asp, rnd(vec2(frame, k + 41.)));
    float speck = smoothstep(1., .7, length(vec2(p.x + p.y * (k - 1.), p.y * .8)) / (.0012 + .0042 * rnd(vec2(frame, k + 51.))));
    o = mix(o, k < .5 ? vec3(.95, .88, .7) : vec3(.05, .03, .02), film * speck * .8);
  }
  float corner = length((scr - .5) * vec2(1.1, 1.25));
  o *= 1. - film * .75 * smoothstep(.45, .85, corner);
  o *= 1. - dip * .93;
  // Los bordes de la cinta entran desde los costados.
  float w = min(.062, .075 * asp) * film, side = min(s.x, asp - s.x);
  if (side < w) {
    vec2 h = vec2((side - w * .5) / .017, (fract((scr.y + t * .16 + show.y) * 11.) - .5) / .30);
    h = abs(h) - vec2(.62 * min(1., asp * 1.2), .62);
    float hole = 1. - smoothstep(.30, .42, length(max(h, 0.)));
    o = mix(vec3(.045, .030, .022), vec3(.86, .74, .52), hole * .75) * (.85 + .15 * rnd(vec2(frame, 61.)));
  }
  return o;
}
`;

// Radio de capilla, dibujada. Se apoya abajo a la izquierda en las ilustraciones que no tienen una radio propia.
const BOX = `<svg viewBox="0 0 200 250">
<defs>
  <linearGradient id="r-wood"><stop stop-color="#3a1a0d"/><stop offset=".16" stop-color="#8a4a22"/><stop offset=".5" stop-color="#a65f2e"/><stop offset=".84" stop-color="#7a3e1b"/><stop offset="1" stop-color="#2e140a"/></linearGradient>
  <linearGradient id="r-dark" x2="0" y2="1"><stop stop-color="#5a2b13"/><stop offset="1" stop-color="#2a1208"/></linearGradient>
  <pattern id="r-cloth" width="5" height="5" patternUnits="userSpaceOnUse"><rect width="5" height="5" fill="#8f6532"/><path d="M0 0h2.500v2.500H0zM2.500 2.500H5V5H2.500z" fill="#c1904c"/></pattern>
  <radialGradient id="r-dial"><stop stop-color="#fff3c4"/><stop offset=".55" stop-color="#ffc04d"/><stop offset="1" stop-color="#c8641a"/></radialGradient>
  <radialGradient id="r-halo"><stop stop-color="#ffb648" stop-opacity=".75"/><stop offset="1" stop-color="#ff8a2b" stop-opacity="0"/></radialGradient>
  <radialGradient id="r-knob" cx=".38" cy=".32"><stop stop-color="#d9a45f"/><stop offset=".5" stop-color="#6d3a18"/><stop offset="1" stop-color="#241008"/></radialGradient>
  <clipPath id="r-grille"><path d="M44 126V92Q44 34 100 28Q156 34 156 92v34z"/></clipPath>
</defs>
<g class="waves"><path d="M70 12Q100-10 130 12"/><path d="M56 2Q100-30 144 2"/><path d="M42-8Q100-50 158-8"/></g>
<rect x="10" y="236" width="180" height="12" rx="3" fill="url(#r-dark)"/>
<path d="M18 238V96Q18 12 100 8Q182 12 182 96v142z" fill="url(#r-wood)" stroke="#231007" stroke-width="2"/>
<path d="M28 224V98Q28 23 100 18Q172 23 172 98v126z" fill="none" stroke="#e0a45c" stroke-opacity=".45" stroke-width="1.500"/>
<g clip-path="url(#r-grille)"><rect x="40" y="24" width="120" height="104" fill="url(#r-cloth)"/><rect class="glow" x="40" y="24" width="120" height="104" fill="#ff9d3a"/>
  <path d="M72 130V88Q72 60 100 26Q128 60 128 88v42M100 26v104M44 100Q72 92 72 60M156 100Q128 92 128 60" fill="none" stroke="url(#r-dark)" stroke-width="7"/></g>
<path d="M44 126V92Q44 34 100 28Q156 34 156 92v34z" fill="none" stroke="#2a1208" stroke-width="4"/>
<ellipse class="glow" cx="100" cy="164" rx="98" ry="62" fill="url(#r-halo)"/>
<path d="M52 186Q52 140 100 140Q148 140 148 186z" fill="#1c0c06"/>
<path class="face" d="M57 182Q59 145 100 145Q141 145 143 182z" fill="url(#r-dial)"/>
<path d="M67 176Q70 154 100 154Q130 154 133 176" fill="none" stroke="#5b2509" stroke-width="1.200" stroke-dasharray="1.200 4.200"/>
<path d="M78 180Q80 164 100 164Q120 164 122 180" fill="none" stroke="#5b2509" stroke-width="1.600" stroke-dasharray="4 5"/>
<path class="needle" d="M100 183V149"/>
<path d="M52 186Q52 140 100 140Q148 140 148 186z" fill="none" stroke="#e8b566" stroke-width="2.500"/>
<g><circle cx="58" cy="212" r="13" fill="url(#r-knob)"/><circle cx="142" cy="212" r="13" fill="url(#r-knob)"/><circle cx="100" cy="212" r="9" fill="url(#r-knob)"/><path d="M58 202v6M142 202v6M100 205v4" stroke="#ffe2a8" stroke-width="1.600"/></g>
<text x="100" y="233.500" text-anchor="middle">RADIO TANGO</text>
<g class="notes"><path d="M0 0v-16l9-3v15"/><ellipse cx="-3" cy="0" rx="3.600" ry="2.700"/><ellipse cx="6" cy="-4" rx="3.600" ry="2.700"/></g>
<g class="notes late"><path d="M0 0v-16q7 3 5 10"/><ellipse cx="-3" cy="0" rx="3.600" ry="2.700"/></g>
</svg>`;
export function createRadio(el) {
  el.innerHTML = BOX;
  let on = false;
  // `state` es lo que da tangoAt, o null si la canción no es un tango. `own`: la ilustración ya tiene su radio.
  return (state, own, bass) => {
    const show = !!state && !own && state.radio > 0;
    if (show !== on) el.classList.toggle("on", on = show);
    if (!show) return;
    el.style.opacity = state.radio;
    el.style.setProperty("--glow", state.glow.toFixed(3));
    el.style.setProperty("--beat", clamp(bass * 1.5).toFixed(3));
    // Al aparecer, la aguja recorre el dial hasta encontrar la emisora.
    const hunt = 1 - smooth(.5, 1, state.radio);
    el.style.setProperty("--needle", (24 + 3 * Math.sin(state.time * .6) - 70 * hunt).toFixed(1) + "deg");
  };
}

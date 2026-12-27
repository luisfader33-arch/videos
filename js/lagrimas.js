// «Misterio en tus lágrimas»: lo que scene.js suma al fondo en la escena con `"tears": true`.
// Las lágrimas ruedan por la mejilla, caen y dejan en la mesa un resplandor miel; afuera llueve
// y la vela tiene su llama. Las medidas son píxeles de la ilustración, de 1672 × 941.
export const TEARS = `
#define SIZE vec2(1672., 941.)
float rnd(float x) { return fract(sin(x * 12.9898) * 43758.5453); }
float rnd2(vec2 x) { return fract(sin(dot(x, vec2(12.9898, 78.233))) * 43758.5453); }

// Una capa de lluvia: columnas de hilos inclinados; de cada uno, x es el brillo y va más rápido cuanto más cerca.
float streaks(vec2 p, float wide, float tall, float speed, float thick, float salt) {
  p.x += p.y * .10;
  float col = floor(p.x / wide), r = rnd(col + salt);
  float y = p.y / tall - t * speed * (.8 + .4 * r) + r * 37., row = floor(y), n = rnd2(vec2(col, row) + salt);
  float x = abs(fract(p.x / wide) - .25 - .5 * n) * wide, u = fract(y), size = .30 + .45 * rnd(n * 91.);
  float along = smoothstep(0., size, u) * smoothstep(size + .05, size, u); // cola fina arriba, punta abajo
  return along * smoothstep(thick, thick * .25, x) * step(.20, n) * (.5 + .5 * n);
}
// Gotas que resbalan por el vidrio, a los tirones, con su rastro mojado.
vec2 beads(vec2 p) {
  float col = floor(p.x / 19.), r = rnd(col + 5.), q = t * (.05 + .07 * r) + r * 9.;
  q += .035 * sin(q * 23. + r * 6.);
  float y = fract(p.y / 330. - q) * 330., x = (fract(p.x / 19.) - .5) * 19. - 4. * sin(p.y * .035 + r * 20.) * r;
  float drop = smoothstep(3.1, 1.2, length(vec2(x, (y - 300.) * .62)));
  float trail = smoothstep(1.5, .3, abs(x)) * smoothstep(120., 300., y) * step(y, 300.);
  return vec2(drop, trail) * step(.35, r);
}

// Por dónde rueda cada lágrima: del ojo al borde de la cara.
vec2 path(vec2 a, vec2 b, vec2 c, vec2 d, float k) {
  k *= 3.;
  return k < 1. ? mix(a, b, k) : k < 2. ? mix(b, c, k - 1.) : mix(c, d, k - 2.);
}
// Forma de gota: redonda abajo y en punta arriba. z es cuánto se estira.
float drop(vec2 q, float r, float z) {
  q.y /= q.y < 0. ? z : 1.;
  return smoothstep(r, r * .55, length(vec2(q.x * (1. + max(0., -q.y / r) * .7), q.y)));
}
vec3 tear(vec3 o, vec2 p, vec2 a, vec2 b, vec2 c, vec2 d, float ground, float every, float shift) {
  float now = t + shift, turn = floor(now / every), s = now - turn * every;
  // 0 a 1 se junta en el ojo, hasta 2.7 rueda, hasta 3.3 cuelga y en .62 llega a la mesa.
  float roll = clamp((s - 1.) / 1.7, 0., 1.), fall = clamp((s - 3.3) / .62, 0., 1.);
  roll = roll * roll * (3. - 2. * roll);
  if (s < 3.92 && abs(p.x - d.x) < 60.) {
    vec2 at = path(a, b, c, d, roll);
    at.y += 3. * smoothstep(2.7, 3.3, s);
    float land = ground + (rnd(turn + shift) - .5) * 26.;
    at.y = mix(at.y, land, fall * fall);
    vec2 q = p - at;
    float r = mix(2.2, 4.2, smoothstep(0., 1., s)) + 1.8 * smoothstep(2.6, 3.3, s);
    float body = drop(q, r, 1.7 + 1.6 * fall) * smoothstep(0., .5, s);
    // Transparente, con el borde de abajo encendido, un punto de luz y un poco de miel al caer.
    vec3 water = mix(o * 1.12 + vec3(.10, .11, .13), vec3(1., .84, .56), .30 + .45 * smoothstep(-r, r, q.y));
    o = mix(o, water, body * .88);
    o += vec3(1., .97, .90) * smoothstep(r * .42, 0., length(q + vec2(r * .3, r * .15))) * body;
    o += vec3(1., .74, .36) * exp(-dot(q, q) / (r * r * 5.)) * (.10 + .30 * fall);
    // Rastro húmedo sobre la mejilla.
    if (s > 1. && fall < .5 && p.y < 330.) for (int i = 1; i < 7; i++) {
      vec2 w = p - path(a, b, c, d, roll * float(i) / 7.);
      o += vec3(1., .9, .8) * .16 * exp(-dot(w, w) / 3.5) * smoothstep(2.7, 1.2, s);
    }
  }
  // El resplandor: desde que toca la mesa hasta la vuelta siguiente.
  if (p.y < 620.) return o;
  float age = s - 3.92, hit = turn;
  if (age < 0.) { age += every; hit -= 1.; }
  vec2 m = vec2(d.x, ground + (rnd(hit + shift) - .5) * 26.), q = (p - m) * vec2(1., 2.9);
  float far = length(q), open = 1. - exp(-age * 1.9), fade = exp(-age * .42) * smoothstep(every, every - 1.2, age) * smoothstep(0., .10, age);
  float table = smoothstep(0., 28., p.y - 640. - max(0., 660. - p.x) * .24); // el borde baja hacia la izquierda
  float grain = .72 + 1.5 * dot(o, vec3(.33)); // sigue las vetas y los brillos de la madera
  vec3 honey = vec3(1., .52, .09);
  float pool = exp(-far * far / pow(40. + 150. * open, 2.)), heart = exp(-far * far / pow(16. + 30. * open, 2.));
  vec3 light = honey * pool * grain * .44 + vec3(1., .64, .20) * heart * .55;
  o += light * fade * table;
  for (int i = 0; i < 2; i++) {
    float late = age - float(i) * .42, ring = 150. * (1. - exp(-max(late, 0.) * .95));
    float line = smoothstep(4. + 9. * open, 0., abs(far - ring)) * exp(-max(late, 0.) * 1.15) * step(0., late);
    o += vec3(1., .62, .20) * line * table * (.60 - .18 * float(i));
  }
  // Salpicadura: gotitas de miel que saltan y vuelven a la mesa.
  if (age < .6) for (int i = 0; i < 6; i++) {
    float n = float(i), side = (n - 2.5) / 2.5 + .25 * (rnd(hit + n) - .5), k = age / (.36 + .22 * rnd(hit * 3. + n));
    vec2 w = p - m - vec2(side * 34. * k, -4. * (22. + 20. * rnd(hit + n * 7.)) * k * (1. - k) + 3. * side);
    o += vec3(1., .82, .46) * exp(-dot(w, w) / 4.5) * step(k, 1.);
  }
  return o;
}

vec3 alive(vec3 o, vec2 v, float glass, float lamp) {
  vec2 p = v * SIZE;
  if (glass > .02) {
    float a = streaks(p, 9., 150., 4.6, 1.0, 3.) * .34 + streaks(p, 17., 230., 4.2, 1.5, 11.) * .50 + streaks(p, 37., 340., 3.7, 2.2, 23.) * .66;
    vec2 g = beads(p);
    vec3 shine = vec3(.62, .68, .82) + o * .75; // toma el color de los faroles que tiene detrás
    o = mix(o, o * vec3(.84, .88, .96), glass * .6);
    o += (shine * a * .70 + shine * (g.x * .30 + g.y * .13)) * glass;
  }
  // La vela: la llama se estira, se inclina y respira, sin parpadeos bruscos.
  vec2 c = p - vec2(1418., 632.);
  if (dot(c, c) < 200000.) {
    float air = sin(t * 2.3) * .5 + sin(t * 3.7 + 1.3) * .3 + sin(t * 6.1 + sin(t * 1.1) * 2.) * .2;
    float life = 1. + .14 * sin(t * 4.3 + sin(t * 1.7) * 2.) + .07 * sin(t * 7.9 + 2.) + (lamp - 1.) * .12;
    float tall = 58. * life, h = -c.y / tall; // 0 en la mecha, 1 en la punta
    float x = c.x - air * 9. * h * h - sin(t * 8. - h * 5.) * 1.3 * h;
    float w = 11.5 * sqrt(max(h, 0.)) * pow(max(1. - h, 0.), .72) * 1.75;
    float lattice = c.y > -60. ? .60 + .40 * smoothstep(.12, .42, dot(o, vec3(.33))) : 1.; // detrás del vidrio labrado
    vec3 warm = vec3(1., .58, .20);
    // Luz que da: adentro del vaso, alrededor y en su reflejo sobre la mesa.
    float cup = smoothstep(53., 46., abs(c.x)) * smoothstep(-78., -66., c.y) * smoothstep(36., 26., c.y);
    vec2 e = c + vec2(0., 28.);
    o += o * warm * cup * .55 * life * exp(-dot(e, e) / 1500.);
    o += (o * .8 + .05) * warm * (life - .55) * exp(-dot(e, e) / 15000.);
    vec2 f = c - vec2(air * 5. * smoothstep(30., 200., c.y) + 2.5 * sin(c.y * .16 - t * 2.6), 92.);
    o += (o + .06) * vec3(1., .62, .22) * smoothstep(34., 50., c.y) * exp(-f.x * f.x / 700. - f.y * f.y / 4200.) * (life * 1.5 - .95);
    // Cera, mecha y llama.
    float wax = smoothstep(19., 17., abs(c.x)) * smoothstep(3., 6., c.y + .010 * c.x * c.x) * smoothstep(27., 24., c.y);
    o = mix(o, vec3(1.45, .84, .40) * (1.15 - c.y * .026), wax * (.45 + .5 * lattice));
    o = mix(o, vec3(.16, .07, .03), smoothstep(1.7, .7, abs(c.x)) * step(abs(c.y + 1.), 6.) * .9);
    if (h > 0. && h < 1.) {
      float body = smoothstep(w, w * .55, abs(x)), core = smoothstep(w * .72, w * .1, abs(x)) * smoothstep(.02, .22, h) * smoothstep(.95, .45, h);
      vec3 fire = mix(vec3(1., .50, .10), vec3(1., .80, .34), smoothstep(1., .35, h));
      fire = mix(fire, vec3(1., .97, .80), core);
      fire = mix(vec3(.36, .42, .95), fire, smoothstep(.0, .17, h));
      o = mix(o, fire * 1.35, body * (.60 + .40 * smoothstep(0., .25, h)) * (.55 + .45 * lattice));
    }
    vec2 k = vec2(x, c.y + tall * .5);
    o += vec3(1., .60, .22) * .26 * life * exp(-k.x * k.x / 330. - k.y * k.y / 1100.);
  }
  // Dos lágrimas con ritmos distintos: una por cada mejilla.
  if (p.x > 330. && p.x < 1420. && p.y > 200.) {
    o = tear(o, p, vec2(840., 254.), vec2(839.5, 268.), vec2(841.5, 283.), vec2(845., 301.), 716., 6.4, 0.);
    o = tear(o, p, vec2(926., 218.), vec2(934., 240.), vec2(926., 283.), vec2(909., 316.), 742., 8.3, 4.4);
  }
  // Donde se junta mucha luz se redondea todo el color por igual y se aclara: así el miel no vira al verde ni queda plano.
  float top = max(o.r, max(o.g, o.b)), over = max(top - .75, 0.) * smoothstep(540., 580., p.y);
  float soft = 1. - exp(-over / .65);
  return o * (top - over + .65 * soft) / max(top, .001) + vec3(0., .20, .07) * soft * soft;
}
`;

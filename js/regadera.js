// «Risatomat»: la regadera de Franco y Chiara, que no moja nunca y dispara risas. Va en la escena con `"laughs": true`.
// Del pico sale un chorro de polvo dorado que crece con los graves, y con cada golpe, burbujas. En los estribillos
// las burbujas estallan en carcajadas; lo demás sigue la letra: los estornudos, el confeti, el «squeak!», la palanca,
// el silencio y toda Sinea riendo. Al tocar la pantalla salen más risas, o estallan las burbujas que haya ahí.
// Las medidas son píxeles de la ilustración, de 1224 × 1536; los tiempos, segundos de la canción.
const SIZE = [1224, 1536], VALVE = [460, 520], LABEL = [478, 716];
const FACES = [[390, 200, 600, 425], [600, 275, 835, 480]]; // ahí no se escribe
// Por dónde va el chorro: sale del pico, pasa junto a la mano de Chiara y se pierde en el cielo.
const PATH = [[746, 656], [800, 618], [856, 566], [896, 498], [906, 430], [890, 366], [912, 310], [968, 280], [1044, 268], [1124, 240], [1210, 196]];
// Cuánto echa la regadera en cada parte: [desde, fuerza]. Entre un punto y otro cambia de a poco.
const POWER = [[0, .15], [12, .35], [46, .5], [55.6, .5], [56, 1.1], [87, 1.1], [88.5, .4], [97.3, .4], [97.7, 0], [104.8, 0], [106, .35], [113.6, 1], [113.9, 0],
  [115.3, 0], [115.35, 1.4], [146, 1.1], [146.6, 1.35], [162.2, 1.35], [163.2, .05], [181.6, .12], [182.3, 1.5], [198.6, 1.5], [199.6, 0], [999, 0]];
const LAUGHING = [[56, 88], [115.3, 162.3], [182.3, 199]]; // ahí las burbujas estallan en risas
const HA = ["ha ha!", "ah ah!", "ha!", "hi hi!", "ih ih!", "ho ho!", "hihihi!", "ahahah!"];
const COLORS = ["#ffd873", "#ff9fc4", "#8fe9e0", "#ffffff", "#ffb45c", "#c3b2ff"];

// Lo que pasa en un momento justo: [segundo, qué, texto].
const CUES = [
  [27.32, "sneeze", "etciù!"], [27.87, "sneeze", "etciù!"], [28.4, "sneeze", "etcì!"], [30.6, "confetti", 150],
  [50.78, "word", "ah…"], [50.98, "word", "ah…"], [51.2, "word", "ah…"],
  ...[56.06, 58.14, 64.3, 66.31, 80.64, 82.71, 117.34, 123.49, 125.49, 139.8, 141.81, 184.37, 190.46, 192.46].map(s => [s, "burst", 4]),
  [98.21, "squeak", "squeak!"], [115.33, "burst", 16], [115.36, "confetti", 90],
  ...[[146.65, "ha"], [146.9, "ha"], [147.4, "ha!"], [147.85, "hi"], [148.94, "hi"], [149.15, "hi!"], [149.9, "ho"], [150.47, "ho"], [151.3, "ho!"],
    [155.87, "ha"], [156.33, "ha"], [156.55, "ha!"], [156.98, "hi"], [157.18, "hi"], [157.4, "hi!"], [158.2, "ho"], [158.45, "ho"], [158.65, "ho!"]].map(([s, w]) => [s, "sung", w]),
  [182.31, "burst", 14], [182.34, "confetti", 120],
  ...Array.from({ length: 13 }, (_, i) => [194.9 + i * .28, "sky"]), // «e tutta Sinea riderà»
  [200.3, "squeak", "squeak!"],
];
const rnd = (a = 1, b = 0) => b + Math.random() * (a - b), pick = a => a[Math.floor(Math.random() * a.length)];
const clamp = (x, a = 0, z = 1) => Math.min(z, Math.max(a, x)), smooth = (a, z, x) => { x = clamp((x - a) / (z - a)); return x * x * (3 - 2 * x); };
function powerAt(s) {
  const i = Math.max(1, POWER.findIndex(p => p[0] > s)), [a, x] = POWER[i - 1], [z, y] = POWER[i];
  return x + (y - x) * clamp((s - a) / (z - a));
}
// Punto del recorrido (0 a 1) y hacia dónde mira ahí.
function along(u) {
  const f = clamp(u, 0, .9999) * (PATH.length - 1), i = Math.floor(f), k = f - i, q = j => PATH[clamp(i + j, 0, PATH.length - 1)];
  const at = c => { const [a, b, d, e] = [q(-1)[c], q(0)[c], q(1)[c], q(2)[c]]; return [b + .5 * k * (d - a + k * (2 * a - 5 * b + 4 * d - e + k * (3 * (b - d) + e - a))), .5 * (d - a + k * (2 * (2 * a - 5 * b + 4 * d - e) + 3 * k * (3 * (b - d) + e - a)))]; };
  const [x, dx] = at(0), [y, dy] = at(1), l = Math.hypot(dx, dy) || 1;
  return [x, y, dx / l, dy / l];
}
function sprite(size, paint) {
  const c = document.createElement("canvas"); c.width = c.height = size;
  const g = c.getContext("2d"); g.translate(size / 2, size / 2); paint(g, size / 2);
  return c;
}
const glowOf = (color, core) => sprite(64, (g, r) => {
  const l = g.createRadialGradient(0, 0, 0, 0, 0, r);
  l.addColorStop(0, core); l.addColorStop(.16, `rgba(${color},.9)`); l.addColorStop(.42, `rgba(${color},.24)`); l.addColorStop(1, `rgba(${color},0)`);
  g.fillStyle = l; g.fillRect(-r, -r, 2 * r, 2 * r);
});
// Pompa de jabón: casi transparente, con el borde tornasolado y dos reflejos.
const bubbleOf = turn => sprite(160, (g, r) => {
  r *= .94;
  const inside = g.createRadialGradient(-r * .25, -r * .3, r * .1, 0, 0, r);
  inside.addColorStop(0, "rgba(255,255,255,.05)"); inside.addColorStop(.7, "rgba(190,215,255,.08)"); inside.addColorStop(1, "rgba(255,240,215,.34)");
  g.fillStyle = inside; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill();
  const rim = g.createConicGradient(turn, 0, 0);
  ["#ffe6a6", "#ff9fd0", "#a9b4ff", "#8ff0ea", "#d6ffb8", "#ffe6a6"].forEach((c, i) => rim.addColorStop(i / 5, c));
  g.strokeStyle = rim;
  for (const [w, a, k] of [[r * .20, .16, .88], [r * .09, .42, .93], [r * .035, .95, .97]]) { g.globalAlpha = a; g.lineWidth = w; g.beginPath(); g.arc(0, 0, r * k, 0, 7); g.stroke(); }
  g.strokeStyle = "#fff"; g.lineCap = "round"; g.globalAlpha = .9; g.lineWidth = r * .08;
  g.beginPath(); g.arc(0, 0, r * .72, 3.6, 4.35); g.stroke();
  g.globalAlpha = .5; g.lineWidth = r * .05; g.beginPath(); g.arc(0, 0, r * .74, .55, .95); g.stroke();
});

export function createWateringCan(scene) {
  const layer = document.createElement("canvas"), ctx = layer.getContext("2d");
  layer.hidden = true;
  layer.setAttribute("aria-hidden", "true");
  layer.style.cssText = "position:absolute;inset:0;width:100%;height:100%;pointer-events:none";
  scene.parentNode.insertBefore(layer, document.getElementById("clip"));
  let glows, pompas, puff, view = null, last = 0, mean = 0, owed = 0, steam = 0, beat = 0;
  let dust = [], bubbles = [], words = [], bits = [], clouds = [];
  const clear = () => { dust = []; bubbles = []; words = []; bits = []; clouds = []; };

  const say = (text, x, y, size = rnd(46, 30), color = pick(COLORS)) => { if (words.length < 26) words.push({ text, x, y, size, color, age: 0, life: rnd(1.9, 1.3), tilt: rnd(.24, -.24), sway: rnd(6) }); };
  function bubble(from = {}) { // recorre un tramo del chorro y después flota
    if (bubbles.length > 60) return;
    bubbles.push({ u: 0, leave: rnd(.62, .2), speed: rnd(.36, .22), off: rnd(26, -26), r: rnd(24, 9) * (Math.random() < .16 ? 1.6 : 1), age: 0, life: rnd(6, 2.6), skin: Math.floor(rnd(3)), sway: rnd(6), vx: 0, vy: 0, x: 0, y: 0, free: false, ...from });
  }
  function pop(b, laugh) {
    b.dead = true;
    for (let i = 0; i < 9; i++) { const a = rnd(6.3); bits.push({ x: b.x + Math.cos(a) * b.r, y: b.y + Math.sin(a) * b.r, vx: Math.cos(a) * rnd(110, 40), vy: Math.sin(a) * rnd(110, 40) - 20, age: 0, life: rnd(.6, .3), glow: 1 + Math.floor(rnd(3)), size: rnd(9, 4) }); }
    bits.push({ x: b.x, y: b.y, vx: 0, vy: 0, age: 0, life: .32, ring: b.r });
    if (laugh && !onFace(b.x, b.y) && room(b.x, b.y) > 60 && b.y < (view.cam[1] + view.cam[3] * .6) * SIZE[1]) say(pick(HA), b.x, b.y - 6, clamp(b.r * 2.1, 26, 54));
  }
  function confetti(n) {
    for (let i = 0; i < n; i++) { const a = rnd(-.05, -1.75), v = rnd(860, 240); bits.push({ x: 748, y: 652, vx: Math.cos(a) * v, vy: Math.sin(a) * v, age: 0, life: rnd(5, 2.6), paper: pick(COLORS), size: rnd(13, 7), spin: rnd(9, -9), turn: rnd(6), drag: 1.5 }); }
  }
  const cloud = (x, y, vx, vy, size, life, alpha) => clouds.push({ x, y, vx, vy, size, life, alpha, age: 0 });
  const onFace = (x, y) => FACES.some(([a, b, c, d]) => x > a - 45 && x < c + 45 && y > b - 25 && y < d + 25);
  const room = (x, y) => Math.min(400, ...words.map(p => Math.hypot((p.x - x) * .55, p.y - y))); // distancia a la risa más cercana
  // Un lugar del cielo que se vea en esta pantalla, lejos de las caras y de las otras risas.
  function spot() {
    const [cx, cy, cw, ch] = view.cam, x0 = Math.max(cx * SIZE[0] + 80, 640), x1 = (cx + cw) * SIZE[0] - 125;
    let best = [x1, (cy + ch * .1) * SIZE[1]], far = -1;
    for (let i = 0; i < 24; i++) {
      const x = rnd(x1, Math.min(x0, x1)), y = rnd((cy + ch * .46) * SIZE[1], (cy + ch * .13) * SIZE[1]), d = room(x, y);
      if (!onFace(x, y) && d > far) { far = d; best = [x, y]; }
    }
    return best;
  }
  const does = {
    sneeze(text) { for (let i = 0; i < 9; i++) cloud(752, 652, rnd(190, 60), rnd(-20, -150), rnd(70, 34), rnd(1.6, .8), .5); const n = words.length % 3; say(text, 880 + 62 * n, 600 - 78 * n, 42, "#f3eee2"); },
    confetti,
    word(text) { const n = words.length % 3; say(text, 860 + 50 * n, 590 - 60 * n, 36, "#ffe9b0"); },
    burst(n) { for (let i = 0; i < n; i++) bubble({ u: -.03 * i, leave: rnd(.85, .2), speed: rnd(.6, .34), life: rnd(3.6, .9) }); say(pick(HA), ...spot(), rnd(60, 44)); },
    sung(text) { const [x, y] = spot(); say(text, x, y, 74); bubble({ u: .02, speed: .6 }); },
    squeak(text) { bubble({ u: 0, leave: .16, speed: .2, r: 13, life: 1.1 }); say(text, 835, 560, 32, "#fff3cf"); },
    sky() { const [x, y] = spot(); if (room(x, y) > 62) say(pick(HA), x, y, rnd(54, 34)); bubble({ free: true, x: rnd(1180, 60), y: 1040, vy: -rnd(230, 120), r: rnd(30, 12), life: rnd(4.5, 2) }); },
  };

  // `on`: la escena es la de la regadera y se ve. Devuelve si queda algo moviéndose.
  function draw({ on, cam, time, dt, bass, playing, width, height }) {
    if (!on || !width || !height) { if (!layer.hidden) { layer.hidden = true; clear(); } view = null; last = time; return false; }
    glows ??= [["255,196,84", "#fff7da"], ["255,140,190", "#fff"], ["120,232,224", "#fff"], ["255,238,196", "#fff"]].map(x => glowOf(...x));
    pompas ??= [0, 2, 4].map(bubbleOf);
    puff ??= sprite(96, (g, r) => { const l = g.createRadialGradient(0, 0, 0, 0, 0, r); l.addColorStop(0, "rgba(226,222,214,.55)"); l.addColorStop(.5, "rgba(214,212,210,.22)"); l.addColorStop(1, "rgba(210,210,214,0)"); g.fillStyle = l; g.fillRect(-r, -r, 2 * r, 2 * r); });
    const density = Math.min(1.25, 1440 / Math.max(width, height)), w = Math.round(width * density), h = Math.round(height * density);
    if (layer.width !== w || layer.height !== h) { layer.width = w; layer.height = h; }
    layer.hidden = false;
    const s = w / (cam[2] * SIZE[0]), ox = -cam[0] * SIZE[0] * s, oy = -cam[1] * SIZE[1] * s; // de la ilustración a la pantalla
    view = { cam, s: s / density, ox: ox / density, oy: oy / density };

    const laugh = LAUGHING.some(([a, z]) => time >= a && time < z), power = playing ? powerAt(time) : 0;
    const step = time - last; last = time;
    if (playing && step > 0 && step < .6) for (const [at, what, arg] of CUES) if (at > time - step && at <= time) does[what](arg);
    // Golpe: el grave sube de pronto por encima de su promedio.
    beat -= dt;
    if (power > .02 && beat < 0 && bass > mean * 1.16 + .03) { beat = .26; for (let i = laugh ? 2 : 1; i; i--) bubble(); }
    mean += (bass - mean) * Math.min(1, dt * 2.2);
    owed = Math.min(40, owed + dt * power * (46 + 330 * bass * bass));
    for (; owed >= 1; owed--) if (dust.length < 520) dust.push({ u: rnd(.02), speed: rnd(.34, .15) * (.8 + bass * .7), side: rnd(1, -1) * Math.sqrt(rnd()), end: rnd(1.05, .5), size: rnd(1) ** 3 * 15 + 4, tone: laugh && Math.random() < .28 ? 1 + Math.floor(rnd(2)) : Math.random() < .25 ? 3 : 0, blink: rnd(6), age: 0 });
    // Palanca: la máquina junta vapor hasta el «uno… due…».
    if (playing && time > 105 && time < 115.3) { steam += dt * (3 + (time - 105) * 1.6); for (; steam >= 1; steam--) cloud(VALVE[0] + rnd(20, -20), VALVE[1], rnd(120, -120), rnd(-50, -170), rnd(54, 22), rnd(1.8, .8), .2); }

    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, w, h);
    ctx.setTransform(s, 0, 0, s, ox, oy);
    const stamp = (img, x, y, r) => ctx.drawImage(img, x - r, y - r, 2 * r, 2 * r);
    const keep = (list, f) => { let n = 0; for (const p of list) { p.age += dt; if (f(p) !== false && !p.dead) list[n++] = p; } list.length = n; };

    keep(clouds, p => {
      const k = p.age / p.life; if (k >= 1) return false;
      p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 1 - dt; p.vy *= 1 - dt;
      ctx.globalAlpha = Math.min(1, p.alpha * smooth(0, .12, k) * (1 - k) * 1.6);
      stamp(puff, p.x, p.y, p.size * (.6 + k));
    });
    ctx.globalCompositeOperation = "lighter";
    if (power > 0) { // resplandor en el pico y en la chapa con la sonrisa
      ctx.globalAlpha = clamp(power * (.20 + bass * .6), 0, .75); stamp(glows[0], 746, 654, 90 + 70 * bass);
      if (laugh) { ctx.globalAlpha = clamp(bass * .38, 0, .32); stamp(glows[0], ...LABEL, 150); }
    }
    keep(dust, p => {
      p.u += p.speed * dt; if (p.u >= p.end) return false;
      const [x, y, dx, dy] = along(p.u), wide = 7 + 74 * p.u + 10 * Math.sin(p.age * 2.4 + p.blink), off = p.side * wide;
      ctx.globalAlpha = smooth(0, .03, p.u) * smooth(p.end, p.end - .22, p.u) * (.45 + .55 * Math.sin(p.age * 9 + p.blink) ** 2);
      stamp(glows[p.tone], x - dy * off, y + dx * off, p.size);
    });
    keep(bits, p => {
      const k = p.age / p.life; if (k >= 1) return false;
      if (p.paper) return;
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.ring) { ctx.globalAlpha = (1 - k) * .8; ctx.strokeStyle = "#fff2cf"; ctx.lineWidth = 3 * (1 - k); ctx.beginPath(); ctx.arc(p.x, p.y, p.ring * (1 + k * .7), 0, 7); ctx.stroke(); }
      else { ctx.globalAlpha = 1 - k; stamp(glows[p.glow], p.x, p.y, p.size); }
    });
    ctx.globalCompositeOperation = "source-over";
    for (const p of bits) if (p.paper) { // confeti: sale disparado y baja despacio, dando vueltas
      const slow = Math.exp(-p.drag * dt); p.vx *= slow; p.vy = p.vy * slow + 210 * dt;
      p.x += (p.vx + 26 * Math.sin(p.age * 3 + p.turn)) * dt; p.y += p.vy * dt; p.turn += p.spin * dt;
      ctx.globalAlpha = smooth(1, .75, p.age / p.life);
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.turn * .6); ctx.scale(1, Math.cos(p.turn * 1.7)); ctx.fillStyle = p.paper; ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * .66); ctx.restore();
    }
    keep(bubbles, b => {
      if (!b.free) {
        b.u += b.speed * dt;
        const [x, y, dx, dy] = along(b.u), off = b.off * clamp(b.u * 5);
        b.x = x - dy * off; b.y = y + dx * off;
        if (b.u >= b.leave) { b.free = true; b.vx = dx * 90; b.vy = dy * 90; }
        if (b.u < 0) return;
      } else {
        b.vx += (18 * Math.sin(b.age * 1.3 + b.sway) - b.vx * .7) * dt; b.vy += (-46 - b.vy) * .8 * dt;
        b.x += b.vx * dt; b.y += b.vy * dt;
      }
      if (b.age > b.life) { pop(b, laugh && Math.random() < .55); return false; }
      if (b.y < cam[1] * SIZE[1] - 40) return false;
      const r = b.r * (b.free ? 1 : smooth(0, .09, b.u)), wob = .05 * Math.sin(b.age * 5 + b.sway);
      ctx.globalAlpha = .94; ctx.save(); ctx.translate(b.x, b.y); ctx.scale(1 + wob, 1 - wob); stamp(pompas[b.skin], 0, 0, r); ctx.restore();
    });
    ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round";
    const fit = clamp(cam[2] * 1.15, .62, 1); // en un celular parado, las risas un poco más chicas
    keep(words, p => {
      const k = p.age / p.life; if (k >= 1) return false;
      p.y -= 42 * dt;
      const grow = p.age < .16 ? smooth(0, .16, p.age) * 1.18 : 1 + .18 * Math.exp(-(p.age - .16) * 9);
      ctx.font = `800 italic ${p.size * fit}px "Trebuchet MS", "Segoe UI", system-ui, sans-serif`;
      ctx.save(); ctx.translate(p.x + 9 * Math.sin(p.age * 4 + p.sway), p.y); ctx.rotate(p.tilt + .06 * Math.sin(p.age * 16) * (1 - k)); ctx.scale(grow, grow);
      ctx.globalAlpha = smooth(1, .62, k); ctx.lineWidth = p.size * .16; ctx.strokeStyle = "rgba(24,18,44,.72)"; ctx.strokeText(p.text, 0, 0); ctx.fillStyle = p.color; ctx.fillText(p.text, 0, 0); ctx.restore();
    });
    ctx.globalAlpha = 1;
    return dust.length + bubbles.length + words.length + bits.length + clouds.length > 0;
  }
  // Un toque en (x, y), en píxeles de la pantalla.
  function tap(x, y) {
    if (!view) return false;
    const p = (x - view.ox) / view.s, q = (y - view.oy) / view.s, near = bubbles.filter(b => (b.free || b.u > 0) && Math.hypot(b.x - p, b.y - q) < b.r + 26);
    if (near.length) near.forEach(b => pop(b, true));
    else { say(pick(HA), p, q - 20, 50); for (let i = 0; i < 5; i++) bubble({ free: true, x: p + rnd(30, -30), y: q + rnd(20, -20), vx: rnd(120, -120), vy: rnd(-20, -150), r: rnd(22, 9), life: rnd(3, 1) }); }
    return true;
  }
  return { draw, tap };
}

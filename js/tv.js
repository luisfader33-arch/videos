import { createRainEffects } from "./lluvia-effects.js?v=1";
import { createStolkoEffects } from "./stolko-effects.js?v=1";
import { videoSource } from "./stretta-hd.js";
// Fader Tv Spectrum: pasa las canciones una tras otra, con su escena, su espectro y su letra.
import { createStage, cameraAt, loadImage, BARS, WAVES, WAVE_LIFE } from "./scene.js?v=stolko-dissolve-1";
import { createWateringCan } from "./regadera.js?v=1";
import { createRadio, tangoAt } from "./tango.js?v=1";
import { createViews } from "./vistas.js?v=2";
import { askedSong, slugs, mayPlay } from "./enlace.js?v=1";
import { LANGS, firstLang, setLang, t, counted, hour, say, label } from "./idioma.js?v=categorias-1";

const $ = id => document.getElementById(id);
const tv = $("tv"), still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const wait = ms => new Promise(ok => setTimeout(ok, ms));
const mmss = s => { s = Math.max(0, Math.floor(s)); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); };
const saved = { get(k, or) { try { return JSON.parse(localStorage.getItem("fadertv-spectrum-" + k)) ?? or; } catch { return or; } },
                set(k, v) { try { localStorage.setItem("fadertv-spectrum-" + k, JSON.stringify(v)); } catch {} } };

const audioUrl = async song => song.video || song.src; // dónde está el audio de cada canción; si tiene videoclip, suena el del video

let discs = [], songs = [], scenes = {};
let list = [], at = 0, channel = "mix"; // qué se pasa: "mix", "clips" o el número de un disco
const now = () => songs[list[at]];
// Secuencias opcionales por canción, ligadas al tiempo real del audio (también al buscar).
function sceneAt(song, seconds = 0) {
  let name = song.scene;
  for (const cut of song.sceneSequence || []) {
    if (seconds < cut.at) break;
    name = cut.scene;
  }
  return name;
}

const ready = (async () => {
  const r = await fetch("data/catalog.json", { cache: "no-cache" });
  if (!r.ok) throw new Error("catalog " + r.status);
  ({ discs, songs, scenes } = await r.json());
  // Los videoclips se anotan aparte: cada uno reemplaza al fondo animado de su canción.
  const clips = await fetch("data/videos.json", { cache: "no-cache" }).then(v => v.ok ? v.json() : []).catch(() => []);
  // El que no tiene su canción en el catálogo entra como tema nuevo, en el disco que diga.
  for (const { album, ...c } of clips) {
    const song = c.src && songs.find(s => s.src === c.src);
    if (song) { Object.assign(song, c); continue; }
    if (!album) continue;
    let disc = discs.findIndex(d => d.title === album.title);
    if (disc < 0) disc = discs.push(album) - 1;
    songs.push({ ...c, disc });
  }
  list = orderFor("mix");
  setScene(now().scene);
  fillDiscs(); fillTiles();
  openLink();
})();
ready.catch(() => { $("start").classList.remove("one"); say($("startNote"), "loadError"); });

// Mezcla todo sin repetir el mismo fondo dos veces seguidas.
function orderFor(what) {
  if (what === "clips") return songs.flatMap((s, i) => (s.video || s.nataliaDance) ? [i] : []);
  if (what !== "mix") return songs.flatMap((s, i) => s.disc === what ? [i] : []);
  const groups = {}, out = [];
  songs.forEach((s, i) => (groups[scenes[s.scene].like || s.scene] ??= []).push(i));
  for (const g of Object.values(groups)) g.sort(() => Math.random() - .5);
  let last = null;
  for (let left = songs.length; left; left--) {
    const free = Object.keys(groups).filter(k => groups[k].length && k !== last);
    const full = free.find(k => groups[k].length > left / 2);
    let pick = full, dice = Math.random() * free.reduce((n, k) => n + groups[k].length, 0);
    if (!pick) pick = free.find(k => (dice -= groups[k].length) < 0) ?? free[0] ?? last;
    out.push(groups[last = pick].pop());
  }
  const clip = out.findIndex(i => songs[i].video); // se empieza por un videoclip
  return clip > 0 ? [...out.slice(clip), ...out.slice(0, clip)] : out;
}

// ── Audio ──────────────────────────────────────────────────────────────────
// Dos bandejas, como un DJ: mientras una suena, la otra ya tiene cargada la que sigue.
let ctx, analyser, master, bins, edges, decks = [], live = 0;
let volume = saved.get("volume", 1), muted = false, playing = false;

function openAudio() {
  ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: "playback" });
  analyser = ctx.createAnalyser();
  analyser.fftSize = 2048;
  analyser.smoothingTimeConstant = .72;
  analyser.minDecibels = -78; analyser.maxDecibels = -18;
  master = ctx.createGain();
  analyser.connect(master).connect(ctx.destination); // el volumen va después: bajarlo no achica el espectro
  bins = new Uint8Array(analyser.frequencyBinCount);
  // Barras repartidas por octavas, de 45 Hz a 14 kHz, como se escucha.
  const hz = ctx.sampleRate / analyser.fftSize;
  edges = Array.from({ length: BARS + 1 }, (_, k) => 45 * (14000 / 45) ** (k / BARS) / hz);
  decks = [0, 1].map(n => {
    const el = document.createElement("video"), gain = ctx.createGain();
    el.crossOrigin = "anonymous"; // necesario para poder leer el espectro
    el.preload = "auto"; el.playsInline = true; el.disablePictureInPicture = true;
    $("clip").append(el);
    ctx.createMediaElementSource(el).connect(gain).connect(analyser);
    // El toque en «Encender» habilita las dos bandejas en celulares y televisores.
    el.src = "data:audio/wav;base64,UklGRiYAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQIAAAAAAA==";
    el.play().catch(() => {});
    const deck = { el, gain, song: null };
    el.addEventListener("timeupdate", () => n === live && deck.song && tick());
    el.addEventListener("ended", () => n === live && deck.song && advance());
    for (const e of ["playing", "pause", "seeked", "waiting"]) el.addEventListener(e, () => n === live && showLine());
    return deck;
  });
  ctx.resume().catch(() => {});
  setVolume(volume);
}
const deck = () => decks[live];
const length = () => now().out || deck()?.el.duration || now().seconds;

// Carga una canción en una bandeja y avisa cuando ya puede sonar.
function cue(d, song) {
  if (d.song === song) return d.ready;
  d.song = song;
  d.el.pause();
  d.ready = (async () => {
    const url = await audioUrl(song);
    if (d.song !== song) return;
    await new Promise((ok, no) => {
      const done = e => { d.el.removeEventListener("canplay", done); d.el.removeEventListener("error", done); clearTimeout(limit); e?.type === "canplay" || (!e && song.video && d.el.readyState) ? ok() : no(new Error("audio")); };
      const limit = setTimeout(done, song.video ? 12000 : 25000) /* hay celulares que no adelantan video hasta que arranca */;
      d.el.addEventListener("canplay", done); d.el.addEventListener("error", done);
      d.el.src = videoSource(d, song, url);
      d.el.load();
    });
    if (song.in && d.song === song) d.el.currentTime = song.in;
  })();
  d.ready.catch(() => {});
  return d.ready;
}
function fade(gain, to, seconds) {
  const t = ctx.currentTime, g = gain.gain;
  g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(to, t + seconds);
}

// ── Pasar de una canción a otra ────────────────────────────────────────────
// Cae la cortina, se cruzan los audios, cambia la escena por detrás y la cortina se va.
let turn = 0, changing = false, failed = 0;

async function change(to, { soft = false } = {}) {
  const mine = ++turn, old = deck();
  changing = true; at = (to + list.length) % list.length;
  const song = now(), next = decks[1 - live];
  hideCard(); lines = null; showLine(); paintGuide();
  $("curtain").classList.add("on");
  const loaded = cue(next, song), shown = wait(soft ? 900 : 550);
  if (!soft) fade(old.gain, 0, .4);
  try {
    await Promise.all([loaded, shown]);
    if (mine !== turn) return;
    live = 1 - live;
    next.gain.gain.cancelScheduledValues(0);
    next.gain.gain.value = song.gain || 1;
    if (Math.abs(next.el.currentTime - (song.in || 0)) > .3) next.el.currentTime = song.in || 0;
    if (playing) await next.el.play();
  } catch (e) {
    if (mine !== turn) return;
    if (e.name === "NotAllowedError") { setPlaying(false); }  // el navegador pide otro toque
    else if (e.name !== "AbortError") { next.song = null; return skipBroken(); }
  }
  if (mine !== turn) return;
  failed = 0;
  fade(old.gain, 0, .4);
  setTimeout(() => { if (mine === turn) { old.el.pause(); cueNext(); } }, 450);
  showClip(song);
  syncVisualClip(song.visualClip, next.el.currentTime);
  setScene(sceneAt(song, next.el.currentTime));
  for (const cut of song.sceneSequence || []) {
    const s = scenes[cut.scene];
    if (s) loadImage("escenas/" + s.image).catch(() => {});
  }
  $("card").classList.toggle("left", !song.video && scenes[song.scene].card === "left");
  loadSubs(song);
  paintSong();
  views.start(song, discs[song.disc]);
  await Promise.race([Promise.all([sceneReady, wait(soft ? 1100 : 750)]), wait(7000)]);
  if (mine !== turn) return;
  changing = false;
  $("curtain").classList.remove("on");
  if (!song.fixed && !song.whole && !song.titled) showCard();
}
// Una canción que no carga se saltea; si fallan varias seguidas, es la conexión.
function skipBroken() {
  syncVisualClip(null, 0);
  if (++failed < 4) return change(at + 1);
  failed = 0; changing = false; setPlaying(false);
  toast(t("musicError"), 8000);
}
function cueNext() {
  if (list.length > 1) cue(decks[1 - live], songs[list[(at + 1) % list.length]]);
  loadImage("escenas/" + scenes[songs[list[(at + 1) % list.length]].scene].image).catch(() => {});
}
// Al terminar la lista vuelve a empezar.
const advance = () => { if (!changing) change(at + 1, { soft: true }); };
function tick() {
  const { currentTime } = deck().el;
  if (changing) return;
  if (deck().song === now() && currentTime > length() - 1.1) return advance();
  if (deck().song === now() && !now().video && now().sceneSequence) {
    const name = sceneAt(now(), currentTime);
    if (name !== sceneName && scenes[name]) setScene(name);
  }
  syncVisualClip(now().visualClip, currentTime);
  if (deck().song === now()) views.tick(currentTime);
  paintTime();
}
function setPlaying(on) {
  playing = on;
  const b = document.querySelector("[data-do=play]");
  label(b, on ? "pause" : "play");
  b.querySelector("use").setAttribute("href", on ? "#i-pause" : "#i-play");
  if ("mediaSession" in navigator) navigator.mediaSession.playbackState = on ? "playing" : "paused";
  keepAwake();
}
function play() {
  ctx.resume().catch(() => {});
  setPlaying(true);
  if (changing) return;
  if (deck().song !== now()) return change(at);
  deck().el.play().catch(e => { if (e.name !== "AbortError") setPlaying(false); });
  run();
}
function pause() { setPlaying(false); decks.forEach(d => d.el.pause()); visualClip?.pause(); }

function setVolume(v, mute = false) {
  volume = v; muted = mute;
  const real = muted ? 0 : v;
  if (master) master.gain.setTargetAtTime(real * real, ctx.currentTime, .03); // curva pareja para el oído
  $("volume").value = real * 100;
  $("volume").style.setProperty("--v", real * 100 + "%");
  const b = document.querySelector("[data-do=mute]");
  label(b, real ? "mute" : "unmute");
  b.querySelector("use").setAttribute("href", real ? "#i-sound" : "#i-muted");
  if (!mute) saved.set("volume", v);
}

// ── Subtítulos ─────────────────────────────────────────────────────────────
// Cada verso es [desde, hasta, texto]. Se programa un solo aviso, para el próximo cambio.
let lines = null, subsOn = saved.get("subs", true), subTimer = 0;
async function loadSubs(song) {
  lines = null; showLine(); paintSubs();
  if (!song.subs) return;
  try {
    const r = await fetch("subs/" + song.subs);
    if (!r.ok) return;
    const got = await r.json();
    if (song !== now()) return;
    lines = got;
    $("subs").lang = discs[song.disc].lang;
    showLine();
  } catch {} // sin subtítulos, la canción suena igual
}
function showLine() {
  clearTimeout(subTimer);
  const box = $("subs"), el = deck()?.el, t = el?.currentTime, line = subsOn && lines?.find(l => t >= l[0] && t < l[1]);
  box.hidden = !line;
  if (line && box.textContent !== line[2]) box.textContent = line[2];
  if (!subsOn || !lines || el.paused) return;
  const next = line ? line[1] : lines.find(l => l[0] > t)?.[0];
  if (next !== undefined) subTimer = setTimeout(showLine, Math.min(5000, Math.max(20, (next - t) * 1000 + 5)));
}
function paintSubs() {
  const b = document.querySelector("[data-do=subs]");
  b.setAttribute("aria-pressed", subsOn);
  b.classList.toggle("none", !now().subs);
  b.title = t(now().fixed ? "subsInVideo" : !now().subs ? "subsNone" : subsOn ? "subsHide" : "subsShow");
}

// ── Escena y espectro ──────────────────────────────────────────────────────
let stage, canvas, sceneName, sceneReady = Promise.resolve(), clock = 0, last = 0, frameId = 0, seed = .3;
let quality = 1, slow = 0, count = 0, lift = 0;
const bars = new Float32Array(BARS), peaks = new Float32Array(BARS), speed = new Float32Array(BARS), box = new Float32Array(4);
const gap = matchMedia("(pointer: coarse)").matches ? 30 : 12; // en celulares, 30 cuadros por segundo: cuida la batería

function openStage() {
  canvas?.remove();
  canvas = document.createElement("canvas");
  $("scene").append(canvas);
  try { stage = createStage(canvas); } catch { stage = null; }
  // Si la placa de video se reinicia (pasa en teles prendidas muchas horas), se arma de nuevo.
  canvas.addEventListener("webglcontextlost", e => { e.preventDefault(); stage = null; setTimeout(() => { openStage(); setScene(sceneName); }, 1500); });
  fit();
}
function fit() {
  const w = tv.clientWidth, h = tv.clientHeight, k = Math.min(devicePixelRatio || 1, 2, 1920 / Math.max(w, h)) * quality;
  canvas.width = Math.max(2, Math.round(w * k)); canvas.height = Math.max(2, Math.round(h * k));
  $("bars").width = canvas.width; $("bars").height = canvas.height;
  measure(); if (!frameId) draw();
}
let floor = 0, spec = 0;
function measure() { // los mismos lugares que en tv.css
  const h = tv.clientHeight, m = Math.max(4 * tv.clientWidth / 100, 0);
  floor = $("probe").offsetHeight; spec = $("probe").offsetWidth;
  box[0] = m / tv.clientWidth; box[2] = 1 - 2 * box[0];
}
// Videoclip: se ve la bandeja que suena, y el espectro va en un lienzo aparte, encima del video.
const flat = $("bars").getContext("2d"), glow = $("glow").getContext("2d");
let clip = null, visualClip = null, cover = 0, front = false; // `cover` es cuánto tapa el inserto al fondo, de 0 a 1; `front`, si la canción lleva insertos
// Insertos: tramos de un video mudo que se ven en vez del fondo, atados al tiempo de la canción. De cada uno,
// `at` es el segundo de la canción en que entra, `from` dónde empieza en el video y `seconds` cuánto dura.
const CUT_FADE = .5;
function syncVisualClip(segment, songTime) {
  const cut = segment?.cuts.find(c => songTime >= c.at && songTime < c.at + c.seconds);
  if (segment && !visualClip) {
    visualClip = document.createElement("video");
    visualClip.muted = true;
    visualClip.playsInline = true;
    visualClip.preload = "auto";
    visualClip.hidden = true;
    visualClip.style.cssText = "position:absolute;inset:0;width:100%;height:100%;object-fit:contain;background:#101522;pointer-events:none";
    $("scene").after(visualClip);
  }
  if (segment && visualClip.getAttribute("src") !== segment.src) visualClip.src = segment.src;
  const loaded = visualClip?.readyState >= 1 && !visualClip.error;
  const seek = (time, slack) => { if (loaded && !visualClip.seeking && Math.abs(visualClip.currentTime - time) > slack) visualClip.currentTime = time; };
  let shown = 0;
  if (cut) {
    const time = songTime - cut.at;
    // Las coreografías pueden mantener una fase continua a distintas velocidades.
    const rate = cut.rate ?? 1;
    const repeat = cut.loop ?? segment.loop;
    const phase = (cut.phase ?? 0) + time * rate;
    visualClip.loop = Boolean(segment.loop && !cut.loop);
    if (visualClip.playbackRate !== rate) visualClip.playbackRate = rate;
    seek(cut.from + (repeat ? phase % repeat : phase), segment.continuous ? .16 : .35);
    if (visualClip.readyState >= 2 && !visualClip.error) shown = segment.continuous ? 1 : Math.max(.01, Math.min(1, time / CUT_FADE, (cut.seconds - time) / CUT_FADE));
    if (playing && visualClip.paused) visualClip.play().catch(() => {});
  } else {
    const next = segment?.cuts.find(c => c.at > songTime);
    if (next) seek(next.from, .05); // queda esperando en el cuadro con el que entra
  }
  if (visualClip && (!cut || !playing) && !visualClip.paused) visualClip.pause();
  if (shown === cover) return;
  cover = shown;
  visualClip.hidden = !cover;
  visualClip.style.opacity = cover || "";
}
function showClip(song) {
  clip = song.video ? deck().el : null;
  decks.forEach(d => d.el.classList.toggle("on", d.el === clip));
  tv.classList.toggle("clip", !!clip);
  front = !clip && !!song.visualClip;
  tv.classList.toggle("front", front);
  tv.classList.toggle("showcase", !!song.sceneSequence && !song.tango && !clip);
  tv.classList.toggle("silk", !!song.spectrum && !song.side);
  tv.classList.toggle("side", !!song.side);
  tv.classList.toggle("low", !!song.low);
  tv.classList.toggle("embedded-spectrum", !!song.embeddedSpectrum);
  tv.classList.toggle("whole", !!song.whole); // se ve entero y con su propio título; la letra la pone el canal
  tv.classList.toggle("fixed", !!song.fixed); // título y letra ya vienen dibujados en el video
  measure();
}
// Colores del espectro, de abajo hacia arriba: los del videoclip, los de su disco o los del canal.
const TONES = ["#ffcc73", "#ff8cbf", "#fff7eb"];
const tones = () => now()?.spectrum || now()?.tones || discs[now()?.disc]?.tones || TONES;
function drawClip() {
  const c = $("bars"), w = c.width, h = c.height, x0 = box[0] * w, step = box[2] * w / BARS, y0 = box[1] * h, tall = box[3] * h;
  if ((now().fixed || now().whole || tv.clientWidth / tv.clientHeight <= 1.25) && clip.readyState > 1) glow.drawImage(clip, 0, 0, 32, 18); // luz del video alrededor
  flat.clearRect(0, 0, w, h);
  if (now().embeddedSpectrum) return; // the MP4 contains the music-reactive spectrum
  if (now().side) return drawThreads(now(), w, h);
  if (now().spectrum) return drawSilk(now().spectrum, w, h, now().low);
  hushed(now().hush);
  drawBars(x0, step, y0, tall, h);
}
function drawBars(x0, step, y0, tall, h) {
  const [low, high, cap] = tones(), paint = flat.createLinearGradient(0, y0, 0, y0 - tall);
  paint.addColorStop(0, low); paint.addColorStop(1, high);
  flat.fillStyle = paint; flat.globalAlpha = .9 * veil;
  for (let k = 0; k < BARS; k++) { const n = .003 * h + bars[k] * tall; flat.fillRect(x0 + (k + .23) * step, y0 - n, step * .54, n); }
  flat.fillStyle = cap; flat.globalAlpha = .95 * veil;
  const thick = Math.max(2, .0034 * h);
  for (let k = 0; k < BARS; k++) flat.fillRect(x0 + (k + .11) * step, y0 - .010 * h - peaks[k] * tall - thick / 2, step * .78, thick);
}
// En las canciones con insertos el espectro va en este lienzo: el video taparía el del fondo, y el acercamiento
// de la cámara lo sacaría de la pantalla.
function drawFront() {
  const { width: w, height: h } = $("bars");
  flat.clearRect(0, 0, w, h);
  veil = 1;
  drawBars(box[0] * w, box[2] * w / BARS, box[1] * h, box[3] * h, h);
}
// Espectro de seda: líneas suaves arriba de la imagen que ondulan y crecen con la música. Cada una
// sigue una zona del sonido, de los graves a los agudos. Los colores, de oscuro a claro, vienen de videos.json.
const SILK = [ // [primera barra, última, ondas a lo ancho, velocidad, alto, grosor, opacidad]
  [30, 44, 5.2, -1.9, .75, .9, .5], [20, 32, 4.1, 1.5, .85, 1, .6], [13, 22, 3.3, -1.2, .9, 1.1, .7],
  [8, 15, 2.6, 1, 1, 1.3, .8], [4, 10, 2.1, -.8, 1, 1.5, .9], [0, 6, 1.6, .65, 1, 2, 1]];
const swell = SILK.map(() => 0);
let silkTime = 0;
function drawSilk([deep, iris, light], w, h, below) {
  const top = h * .35 - w * 9 / 32, tall = w / h <= 1.25; // en pantallas paradas va en el aire que queda sobre el video
  const lyric = typeof below === "number"; // `low` con número: altura del espectro, arriba de la letra
  const y = below ? h * (lyric ? (tall ? .6 : below) : tall ? .76 : .86) : tall && top > h * .1 ? top - h * .08 : h * .1, amp = h * (below ? .1 : .085), mid = w / 2, half = w * (below ? .47 : .36);
  const t = performance.now() / 1000, dt = Math.min(.1, t - silkTime); silkTime = t;
  const across = flat.createLinearGradient(mid - half, 0, mid + half, 0);
  for (const [at, color] of [[0, deep + "00"], [.14, deep], [.34, iris], [.5, light], [.66, iris], [.86, deep], [1, deep + "00"]]) across.addColorStop(at, color);
  flat.strokeStyle = across; flat.lineCap = flat.lineJoin = "round";
  SILK.forEach(([from, to, waves, speed, tallness, thick, alpha], n) => {
    let level = 0;
    for (let k = from; k <= to; k++) level += bars[k];
    level = Math.min(1.1, (level / (to - from + 1) * 1.8) ** 1.5); // la curva separa bien lo suave de lo fuerte
    swell[n] += (level - swell[n]) * Math.min(1, dt * (level > swell[n] ? 11 : 3.2)); // crece rápido y se calma despacio
    const size = amp * tallness * (.05 + swell[n]), phase = clock * speed + n * 1.3;
    flat.beginPath();
    for (let i = 0; i <= 120; i++) {
      const x = i / 60 - 1, open = Math.cos(x * Math.PI / 2) ** 2.2; // cerrada en las puntas, abierta en el centro
      const v = Math.sin(x * waves * Math.PI + phase) * .78 + Math.sin(x * waves * 1.7 * Math.PI - phase * .6) * .22;
      flat.lineTo(mid + x * half, y + v * open * size);
    }
    const line = Math.max(1, h * (below && !tall ? .0019 : .00125) * thick);
    flat.globalAlpha = alpha * (below ? .2 : .13); flat.lineWidth = line * 6; flat.stroke(); // halo
    flat.globalAlpha = alpha; flat.lineWidth = line; flat.stroke();
  });
}
// Espectro de hebras: líneas verticales a la izquierda. Nacen juntas abajo, se abren al subir y arriba se
// deshacen en motas que se van volando. `hush` [desde, hasta]: en esos segundos se apaga, para no tapar un texto del video.
const THREADS = [ // [primera barra, última, ondas a lo alto, velocidad, ancho, grosor, opacidad]
  [30, 44, 4.6, 1.9, .7, .8, .5], [20, 32, 3.7, -1.5, .8, .9, .6], [13, 22, 3, 1.2, .9, 1, .7],
  [8, 15, 2.4, -1, 1, 1.2, .8], [4, 10, 1.9, .8, 1, 1.4, .9], [0, 6, 1.4, -.65, 1, 1.8, 1]];
const pull = THREADS.map(() => 0), motes = [];
let threadTime = 0, veil = 1, due = 0;
function hushed(hush) { // el espectro se apaga y vuelve de a poco: `veil` es cuánto se ve
  const dt = Math.max(0, Math.min(.1, clock - threadTime)), at = deck().el.currentTime, quiet = hush && at > hush[0] && at < hush[1];
  threadTime = clock; veil += ((quiet ? 0 : 1) - veil) * Math.min(1, dt * 2.5);
  return { dt, quiet };
}
function drawThreads({ spectrum: [deep, rose, light], hush }, w, h) {
  const upright = w / h <= 1.25, low = h * (upright ? .69 : .93), high = h * (upright ? .07 : .06), mid = w * (upright ? .13 : .085), amp = w * (upright ? .1 : .064);
  const { dt, quiet } = hushed(hush);
  const up = flat.createLinearGradient(0, low, 0, high);
  for (const [at, color] of [[0, deep + "00"], [.1, deep], [.32, rose], [.55, light], [.76, rose + "e0"], [.91, rose + "58"], [1, rose + "00"]]) up.addColorStop(at, color);
  flat.strokeStyle = up; flat.lineCap = flat.lineJoin = "round";
  const place = (n, hair, u) => { // dónde está cada hebra a la altura u (0 abajo, 1 arriba)
    const [, , waves, speed, wide] = THREADS[n], phase = clock * speed + n * 1.3, size = amp * wide * (.16 + pull[n]);
    const wave = Math.sin(u * waves * Math.PI * 2 - phase) * .78 + Math.sin(u * waves * 3.4 * Math.PI + phase * .6) * .22;
    const loose = Math.max(0, u - .38 - .08 * Math.sin(clock * .5 + n)) ** 1.6; // cuánto se desarmó ya
    return mid + wave * Math.sin(Math.min(1, u * 1.5) * Math.PI / 2) ** 1.6 * size + loose * amp * (hair * 1.5 + Math.sin(u * 7 + clock * .7 + n * 2 + hair) * .9);
  };
  let force = 0;
  THREADS.forEach(([from, to, , , , thick, alpha], n) => {
    let level = 0;
    for (let k = from; k <= to; k++) level += bars[k];
    level = Math.min(1.1, (level / (to - from + 1) * 1.8) ** 1.5);
    pull[n] += (level - pull[n]) * Math.min(1, dt * (level > pull[n] ? 11 : 3.2));
    force += pull[n] / THREADS.length;
    const line = Math.max(1, h * .0019 * thick * (upright ? .5 : 1));
    for (const hair of [0, -1, 1]) {
      flat.beginPath();
      for (let i = hair ? 28 : 0; i <= 90; i++) flat.lineTo(place(n, hair, i / 90), low + (high - low) * i / 90);
      if (!hair) { flat.globalAlpha = alpha * .2 * veil; flat.lineWidth = line * 6; flat.stroke(); } // halo
      flat.globalAlpha = alpha * (hair ? .5 : 1) * veil; flat.lineWidth = hair ? Math.max(.8, line * .55) : line; flat.stroke();
    }
  });
  // Las motas se sueltan de las puntas: más cuando la música crece.
  due = Math.min(6, due + dt * (5 + force * 55));
  for (; due >= 1; due--) {
    const u = .5 + Math.random() * .45, n = Math.floor(Math.random() * THREADS.length);
    if (motes.length < 130 && !quiet) motes.push({ x: place(n, Math.floor(Math.random() * 3) - 1, u) / w, y: (low + (high - low) * u) / h, r: .6 + Math.random() ** 2 * 1.7, age: 0, life: 1.8 + Math.random() * 2.4, sway: Math.random() * 6.3, pale: Math.random() < .45 });
  }
  for (let i = motes.length; i--;) {
    const m = motes[i]; m.age += dt;
    if (m.age > m.life) { motes.splice(i, 1); continue; }
    m.x += dt * ((upright ? .022 : .011) + Math.sin(m.age * 1.7 + m.sway) * .009); m.y -= dt * .022;
    const q = m.age / m.life, a = Math.min(1, q * 6) * (1 - q) * veil, r = m.r * h * .0023 * (upright ? .65 : 1);
    flat.fillStyle = m.pale ? light : rose;
    flat.globalAlpha = a * .2; flat.beginPath(); flat.arc(m.x * w, m.y * h, r * 2.8, 0, 6.3); flat.fill();
    flat.globalAlpha = a * .95; flat.beginPath(); flat.arc(m.x * w, m.y * h, r, 0, 6.3); flat.fill();
  }
}
// Piano: dos octavas en las que se tocan do, si y mi (corchea, corchea y blanca), solo en las canciones con `piano`:
// `at` dice en qué segundos empieza cada vez, sobre el pulso, y `eighth` cuánto dura una corchea.
const MOTIF = [["do", 7, 0, 1], ["si", 6, 1, 2], ["mi", 9, 2, 6]]; // [nota, tecla blanca, desde, hasta], en corcheas
$("piano").innerHTML = Array.from({ length: 14 }, (_, i) => `<rect class="${MOTIF.find(m => m[1] === i)?.[0] || ""}" x="${i * 10 + .3}" width="9.4" height="46" rx="1.2"/>`).join("")
  + [0, 1, 3, 4, 5, 7, 8, 10, 11, 12].map(i => `<rect class="black" x="${i * 10 + 7}" width="6" height="28" rx=".9"/>`).join("");
const keys = MOTIF.map(([note]) => $("piano").querySelector("." + note));
function drawPiano() {
  const piano = deck()?.song === now() && now()?.piano, t = deck()?.el.currentTime;
  $("piano").classList.toggle("on", !!piano);
  MOTIF.forEach(([, , from, to], i) => keys[i].classList.toggle("hit", !!piano && piano.at.some(s => t >= s + from * piano.eighth && t < s + (to - .12) * piano.eighth)));
}
const rim = $("baci-light");
const kisses = [11, 22, 50, 61, 81, 100, 110, 121, 141, 158, 181, 200];
let baci = false;
function lightKiss(t) {
  const phase = kisses.reduce((v, start) => Math.max(v, 1 - Math.abs(t - start - 3.5) / 3.5), 0);
  rim.style.opacity = String(.86 * phase * phase * (3 - 2 * phase));
}
// Ondas rosas y verdes que salen de donde se toca, solo en las canciones con `waves`. Las dibuja scene.js.
let waves = []; // [x, y, segundos que lleva], de 0 a 1 en la pantalla
function addWave(e) {
  if (now()?.scene === sceneName && scenes[sceneName]?.laughs && !clip && !still && !changing && !tv.classList.contains("off") && !e.target.closest(".guide, .start, .bar")) {
    const r = tv.getBoundingClientRect();
    if (can.tap(e.clientX - r.left, e.clientY - r.top)) run();
  }
  if (!now()?.waves || clip || tv.classList.contains("off") || e.target.closest(".guide, .start")) return;
  const r = tv.getBoundingClientRect();
  waves = [...waves, [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height, 0]].slice(-WAVES);
  run();
}
function setScene(name) {
  const priorName = sceneName;
  const fallbackFade = !stage && !still && !changing && stolkoFx.active(priorName) && stolkoFx.active(name) && priorName !== name;
  const finishFade = stolkoFx.fallback(fallbackFade ? scenes[priorName].image : null);
  sceneName = name; seed = (list[at] * .618) % 1;
  baci = name === "bacio" && now()?.subs === "maschera-06-baci-fantasma.json";
  tv.classList.toggle("baci", baci);
  rim.style.opacity = "0";
  const s = baci ? { ...scenes[name], safeFrame: true } : scenes[name];
  $("scene").style.backgroundImage = `url("escenas/${s.image}")`;
  $("scene").classList.toggle("safe-frame", !!s.safeFrame);
  $("scene").style.backgroundPosition = s.safeFrame ? "center" : `${s.focus[0] * 60}% 30%`;
  sceneReady = (stage ? stage.show(s, "escenas/", !still && !changing) : loadImage("escenas/" + s.image)).then(() => { finishFade(); if (!frameId) draw(); run(); }).catch(() => { finishFade(); stage = null; canvas.remove(); });
}
const stolkoFx = createStolkoEffects($("scene"));
const drawRain = createRainEffects($("scene")), can = createWateringCan($("scene")), drawRadio = createRadio($("radio"));
function draw(dt = 0) {
  const song = now();
  const songTime = deck()?.el.currentTime || 0;
  if (!changing && deck()?.song === song) syncVisualClip(song?.visualClip, songTime);
  const rainScene = song?.visualClip && !clip ? sceneName : null;
  const cut = rainScene ? song.sceneSequence?.find(entry => entry.scene === rainScene) : null;
  drawRain(rainScene, songTime - (cut?.at || 0), clock, tv, cover === 1);
  let peak = 0;
  const alive = analyser && playing;
  if (alive) analyser.getByteFrequencyData(bins); else bins?.fill(0);
  const fall = .82 ** (dt * 24);
  for (let k = 0; k < BARS; k++) {
    let v = 0;
    if (bins) {
      const a = edges[k], z = edges[k + 1];
      if (z - a < 1) { const n = Math.floor(a), q = a - n; v = bins[n] * (1 - q) + bins[n + 1] * q; } // graves: entre dos valores
      else for (let n = Math.floor(a); n < z; n++) v = Math.max(v, bins[n]);
    }
    v = (v / 255) ** 1.5;
    bars[k] = Math.max(v, bars[k] * fall);
    speed[k] += dt * .9;
    peaks[k] -= speed[k] * dt;
    if (peaks[k] <= bars[k]) { peaks[k] = bars[k]; speed[k] = 0; }
    peak = Math.max(peak, peaks[k]);
  }
  drawPiano();
  waves = now()?.waves ? waves.map(([x, y, age]) => [x, y, age + dt]).filter(w => w[2] < WAVE_LIFE) : [];
  const goal = barHeight(), h = tv.clientHeight;
  lift += (goal - lift) * Math.min(1, dt * 9);
  if (Math.abs(goal - lift) < .5 || !dt) lift = goal;
  box[1] = tv.classList.contains("off") ? 3 : 1 - (floor + lift) / h; box[3] = spec / h;
  const el = deck()?.el, bass = (bars[2] + bars[4] + bars[6] + bars[8]) / 4;
  if (baci && !still) lightKiss(el?.currentTime || 0);
  // Radio Tango: la película tapa el cambio de ilustración, así que se cambia en el cuadro justo.
  let tango = null;
  if (song?.tango && !clip && !tv.classList.contains("off")) {
    const time = deck()?.song === song ? songTime : 0, name = sceneAt(song, time);
    if (!changing && name !== sceneName) setScene(name);
    tango = tangoAt(song, time, clock, bass, still);
  }
  drawRadio(tango, scenes[sceneName]?.dial, still ? 0 : bass);
  if (clip) drawClip();
  else if (front) drawFront();
  if (!clip && cover < 1 && stage?.ready) stage.draw({ time: still ? 0 : clock, progress: el && now() ? el.currentTime / length() : 0, bass: still ? 0 : bass, bars, peaks, box: front ? [box[0], 3, box[2], box[3]] : box, seed, tones: tones(), waves: now()?.waves && waves, calm: still, tango });
  const displayedScene = stage?.image?.replace(/\.webp$/, "") || sceneName;
  const dissolveState = stage?.transition;
  stolkoFx.draw(!clip && cover < 1 && !still ? displayedScene : null, songTime, bass, dissolveState);
  const own = scenes[sceneName], laughs = !!own?.laughs && !clip && !still && cover < 1 && !!stage?.ready && !tv.classList.contains("off");
  const laughing = can.draw({ on: laughs, cam: laughs && cameraAt(clock, tv.clientWidth / tv.clientHeight, own.focus, seed, own.safeFrame, own.ratio, own.rise), time: songTime, dt, bass, playing: playing && !changing, width: tv.clientWidth, height: tv.clientHeight });
  return !!stage?.transition || laughing || peak > .004 || lift !== goal || waves.length > 0;
}
function frame(t) {
  frameId = requestAnimationFrame(frame);
  if (t - last < gap) return;
  const raw = t - last, dt = Math.min(.1, raw / 1000); last = t;
  const off = tv.classList.contains("off");
  if (playing || off) clock += dt;
  if (!draw(dt) && !playing && !off) { cancelAnimationFrame(frameId); frameId = 0; } // en pausa no gasta
  // Si el equipo no llega (celulares y teles modestos), se dibuja con menos resolución.
  if (raw < 300 && ++count) slow += raw;
  if (count === 60) { if (slow / 60 > 42 && quality > .5) { quality *= .75; fit(); } count = slow = 0; }
}
function run() { if (!frameId && !document.hidden && (stage || clip || now()?.visualClip || stolkoFx.active(sceneName))) { last = performance.now(); count = slow = 0; frameId = requestAnimationFrame(frame); } }

// ── Lo que se lee ──────────────────────────────────────────────────────────
let cardTimer = 0, toastTimer = 0;
function showCard() {
  clearTimeout(cardTimer);
  $("card").classList.add("on");
  cardTimer = setTimeout(hideCard, now()?.sceneSequence && !now().tango ? 14000 : 7000);
}
function hideCard() { clearTimeout(cardTimer); $("card").classList.remove("on"); }
function toast(text, ms = 2200) {
  $("toast").textContent = text; $("toast").classList.add("on");
  clearTimeout(toastTimer); toastTimer = setTimeout(() => $("toast").classList.remove("on"), ms);
}
const put = (el, text, lang) => { el.textContent = text; if (lang) el.lang = lang; };
function paintSong() {
  const s = now(), d = discs[s.disc];
  put($("cardTitle"), s.title); put($("cardDisc"), d.title);
  put($("nowTitle"), s.title);
  if ("mediaSession" in navigator && window.MediaMetadata) navigator.mediaSession.metadata = new MediaMetadata({ title: s.title, artist: d.author, album: d.title,
    artwork: [{ src: new URL("escenas/" + scenes[s.scene].image, location.href).href, type: "image/webp" }] });
  paintSubs(); paintTime(); paintGuide();
}
let viewCount = 0;
const paintViews = () => { $("nowViews").textContent = $("gViews").textContent = viewCount ? counted(viewCount, "views") : ""; };
const views = createViews(n => { viewCount = n; paintViews(); });
function paintTime() {
  const t = deck()?.el.currentTime || 0, all = length(), p = `scaleX(${Math.min(1, t / all)})`;
  $("nowTime").textContent = `${mmss(t)} / ${mmss(all)}`;
  $("line").style.transform = $("gLine").style.transform = p;
}

// ── Guía ───────────────────────────────────────────────────────────────────
const guideOpen = () => $("guide").classList.contains("on");
function fillDiscs() {
  const item = (key, name, count, lang, what = "tracks") => {
    const b = document.createElement("button"), n = document.createElement("b"), c = document.createElement("small");
    b.type = "button"; b.dataset.channel = key;
    put(n, name, lang); c.textContent = counted(count, what);
    b.append(n, c); return b;
  };
  const clips = songs.filter(s => s.video || s.nataliaDance).length;
  $("gDiscs").replaceChildren(item("mix", t("mix"), songs.length), ...(clips ? [item("clips", t("clips"), clips, "", "videos")] : []), ...discs.map((d, i) => item(i, d.title, songs.filter(s => s.disc === i).length, d.lang)));
}
// ── Inicio ─────────────────────────────────────────────────────────────────
// Un cuadradito por categoría: los videoclips y cada disco. Se ve al entrar y con el botón Inicio.
const homeOpen = () => tv.classList.contains("home");
const stem = path => path.split("/").pop().replace(/\.\w+(\?.*)?$/, "");
const shuffled = things => { const a = [...things]; for (let i = a.length; i > 1;) { const k = Math.floor(Math.random() * i--); [a[i], a[k]] = [a[k], a[i]]; } return a; };
// Las imágenes de una categoría, sin repetir: [miniatura, fondo entero por si falta la miniatura].
function pictures(songsIn) {
  const all = new Map();
  for (const s of songsIn.map(i => songs[i]))
    for (const n of s.video ? [s.scene] : new Set([s.scene, ...(s.sceneSequence || []).map(c => c.scene)])) {
      if (!scenes[n]) continue;
      const whole = "escenas/" + scenes[n].image;
      all.set(`escenas/mini/${stem(s.video || whole)}.webp`, whole);
    }
  return shuffled(all);
}
let tiles = []; // { b, box, pics, n }: el botón, su cuadro, sus imágenes y cuál se ve
function fillTiles() {
  // Un disco que es solo videoclips ya está en el cuadradito de los videoclips.
  const groups = [["clips", t("clips"), "", "videos"], ...discs.map((d, i) => [i, d.title, d.lang, "tracks"])]
    .map(g => [...g, orderFor(g[0])]).filter(([key, , , , all]) => all.length && (key === "clips" || all.some(i => !songs[i].video)));
  tiles = [];
  $("tiles").replaceChildren(...groups.map(([key, name, lang, what, all]) => {
    const b = document.createElement("button"), box = document.createElement("span"), text = document.createElement("b"), count = document.createElement("small");
    b.type = "button"; b.className = "tile"; b.dataset.group = key; box.className = "pic";
    put(text, name, lang); count.textContent = counted(all.length, what);
    b.append(box, text, count);
    const tile = { b, box, pics: pictures(all), n: -1 };
    tiles.push(tile); turnPicture(tile);
    return b;
  }));
  markTile();
}
// Pasa a la imagen siguiente que no se esté viendo en otro cuadradito; entra de a poco sobre la anterior.
function turnPicture(tile) {
  const { box, pics } = tile, seen = new Set(tiles.filter(o => o.n >= 0).map(o => o.pics[o.n][0]));
  let n = -1;
  for (let k = 1; k <= pics.length && n < 0; k++) if (!seen.has(pics[(tile.n + k) % pics.length][0])) n = (tile.n + k) % pics.length;
  if (n < 0) { if (tile.n >= 0) return; n = 0; }
  tile.n = n;
  const [mini, whole] = pics[n], img = new Image(360, 360), first = !box.children.length;
  img.alt = ""; img.decoding = "async"; img.className = first ? "" : "in";
  img.addEventListener("error", () => { img.src = whole; }, { once: true });
  img.addEventListener("load", () => { if (!first) { box.append(img); setTimeout(() => { while (box.children.length > 1 && box.firstChild !== img) box.firstChild.remove(); }, 1300); } }, { once: true });
  img.src = mini;
  if (first) box.append(img);
}
// Se alternan de a uno, por turnos, y solo mientras se ve el inicio.
let queue = [];
if (!still) setInterval(() => {
  if (document.hidden || $("start").inert || $("start").classList.contains("one") || !tiles.length) return;
  queue = queue.filter(x => tiles.includes(x));
  if (!queue.length) queue = shuffled(tiles.filter(x => x.pics.length > 1));
  if (queue.length) turnPicture(queue.pop());
}, 700);
function markTile() { // el que suena
  const s = ctx && now(), key = s && (tiles.some(x => x.b.dataset.group === String(s.disc)) ? String(s.disc) : "clips");
  for (const { b } of tiles) if (b.dataset.group === key) b.setAttribute("aria-current", "true"); else b.removeAttribute("aria-current");
}
// Suena la categoría elegida (los discos en su orden, los videoclips mezclados) y después sigue la programación de siempre.
function startGroup(key) {
  const first = key === "clips" ? shuffled(orderFor(key)) : orderFor(key), has = new Set(first);
  begin([...first, ...orderFor("mix").filter(i => !has.has(i))]);
}
// Empieza el tema elegido y después sigue la programación de siempre, todo mezclado.
function startWith(i) {
  const mix = orderFor("mix"), k = mix.indexOf(i);
  begin([...mix.slice(k), ...mix.slice(0, k)]);
}
function begin(order) {
  channel = "mix"; list = order;
  if (!ctx) return turnOn();
  toggleHome(false);
  if (!playing) setPlaying(true);
  change(0);
}
// Con un enlace directo (?tema=…) se ve solo ese tema; arranca solo si el navegador lo permite y, si no, con un toque.
const asked = askedSong();
$("start").classList.toggle("one", !!asked);
async function openLink() {
  const i = asked ? slugs(songs, discs).indexOf(asked) : -1;
  if (ctx || i < 0) return $("start").classList.remove("one"); // un nombre que no existe abre el inicio de siempre
  const s = songs[i], b = $("asked"), whole = "escenas/" + scenes[s.scene].image, img = b.querySelector("img");
  img.addEventListener("error", () => { img.src = whole; }, { once: true });
  img.src = `escenas/mini/${stem(s.video || whole)}.webp`;
  put(b.querySelector("b"), s.title, discs[s.disc].lang);
  b.dataset.song = i; b.hidden = false;
  setScene(s.scene);
  if (!document.hidden && await mayPlay() && !ctx) startWith(i);
}
function turnOn() {
  openAudio();
  setPlaying(true);
  tv.classList.remove("off"); tv.classList.add("idle");
  $("start").inert = true;
  $("start").classList.remove("one"); $("asked").hidden = true;
  change(at);
}
function toggleHome(on = !homeOpen()) {
  if (on && guideOpen()) toggleGuide(false);
  tv.classList.toggle("home", on); $("start").inert = !on;
  if (on) { clearTimeout(idleTimer); setBar(false); tv.classList.remove("idle"); markTile(); $("start").querySelector(".close").focus({ preventScroll: true }); }
  else wake();
}
$("start").addEventListener("click", e => {
  const b = e.target.closest("button") || ($("start").classList.contains("one") && !$("asked").hidden && $("asked")); // con un enlace directo vale tocar en cualquier parte
  if (!b) return;
  if (b.dataset.home) { e.stopPropagation(); toggleHome(false); }
  else if (b.dataset.song) { e.stopPropagation(); startWith(+b.dataset.song); }
  else if (b.dataset.group) { e.stopPropagation(); startGroup(b.dataset.group === "clips" ? "clips" : +b.dataset.group); }
});
// Con las flechas se pasa al botón más cercano en esa dirección.
function moveInStart(k) {
  const all = [...$("start").querySelectorAll("button")].filter(b => b.offsetParent), from = document.activeElement;
  let to;
  if (!all.includes(from)) to = all.find(b => b.id === "power") || all.find(b => b.matches("#asked, .tile"));
  else {
    const a = from.getBoundingClientRect(), mid = r => (r.left + r.right) / 2, side = k === "ArrowLeft" || k === "ArrowRight", sign = k === "ArrowRight" || k === "ArrowDown" ? 1 : -1;
    let least = Infinity;
    for (const b of all) {
      const r = b.getBoundingClientRect(), ahead = side ? (mid(r) - mid(a)) * sign : sign > 0 ? r.top - a.bottom : a.top - r.bottom;
      if (b === from || ahead < (side ? 1 : -2) || (side && (r.top > a.bottom - 4 || r.bottom < a.top + 4))) continue;
      const far = side ? ahead : ahead * 4 + Math.abs(mid(r) - mid(a));
      if (far < least) { least = far; to = b; }
    }
  }
  if (to) { to.focus({ preventScroll: true }); to.scrollIntoView({ block: "nearest", inline: "nearest" }); }
}

function paintGuide() {
  if (!guideOpen()) return;
  const s = now();
  put($("gTitle"), s.title); put($("gDisc"), discs[s.disc].title);
  document.querySelectorAll("[data-channel]").forEach(b => b.setAttribute("aria-pressed", b.dataset.channel === String(channel)));
  let when = Date.now() + (length() - (changing ? 0 : deck()?.el.currentTime || 0)) * 1000;
  const row = (i, lead, disc) => {
    const n = songs[list[i]], li = document.createElement("li"), b = document.createElement("button"), time = document.createElement("time"), name = document.createElement("b");
    b.type = "button"; b.dataset.at = i;
    if (i === at) b.setAttribute("aria-current", "true");
    time.textContent = lead; put(name, n.title, discs[n.disc].lang);
    b.append(time, name);
    const sub = [disc && discs[n.disc].title, n.video && channel !== "clips" && t("clip")].filter(Boolean).join(" · ");
    if (sub) { const d = document.createElement("small"); put(d, sub); b.append(d); }
    li.append(b); return li;
  };
  $("gNext").replaceChildren(...Array.from({ length: Math.min(5, list.length - 1) }, (_, k) => {
    const i = (at + 1 + k) % list.length, n = songs[list[i]];
    const starts = hour(when);
    when += (n.out || n.seconds) * 1000;
    return row(i, starts, channel === "mix" || channel === "clips");
  }));
  // El disco elegido se abre con todos sus temas.
  document.querySelector("#gDiscs ol")?.remove();
  if (channel !== "mix") {
    const ol = document.createElement("ol");
    ol.append(...list.map((_, i) => row(i, i + 1)));
    document.querySelector(`[data-channel="${channel}"]`).after(ol);
  }
}
function toggleGuide(on = !guideOpen()) {
  $("guide").classList.toggle("on", on); $("guide").inert = !on;
  document.querySelector(".bar [data-do=guide]").setAttribute("aria-expanded", on);
  if (on) { paintGuide(); hideCard(); $("guide").querySelector(".scroll").scrollTop = 0; $("guide").querySelector(".close").focus({ preventScroll: true }); }
  wake();
  if (!on) document.querySelector(".bar [data-do=guide]").focus({ preventScroll: true });
}
function tune(what) {
  channel = what; list = orderFor(what);
  if (!playing) setPlaying(true);
  change(0);
  toast(what === "mix" || what === "clips" ? t(what) : discs[what].title);
}

// ── Idioma ─────────────────────────────────────────────────────────────────
// Se elige en la página de inicio o arriba en la guía, y queda guardado.
for (const box of document.querySelectorAll(".langs")) box.append(...Object.entries(LANGS).map(([code, name]) => {
  const b = document.createElement("button");
  b.type = "button"; b.dataset.lang = code; put(b, name, code);
  b.addEventListener("click", () => { saved.set("lang", code); speak(code); });
  return b;
}));
function speak(code) {
  setLang(code); paintViews();
  if (list.length) { fillDiscs(); fillTiles(); paintSubs(); paintGuide(); }
}
speak(firstLang(saved.get("lang", null)));

// ── Controles ──────────────────────────────────────────────────────────────
let idleTimer = 0;
function barHeight() { return tv.classList.contains("off") || $("bar").inert ? 0 : Math.max(0, $("bar").querySelector(".now").getBoundingClientRect().height + $("bar").querySelector(".buttons").offsetHeight + 34 - floor + parseFloat(getComputedStyle($("bar")).paddingBottom)); }
function setBar(on) {
  $("bar").inert = !on; tv.classList.toggle("idle", !on);
  if (!on) document.querySelector(".volume").classList.remove("open");
  tv.style.setProperty("--lift", barHeight() + "px");
  run();
}
function wake(ms = 3500) {
  if (tv.classList.contains("off") || homeOpen()) return;
  clearTimeout(idleTimer);
  if ($("bar").inert) setBar(true);
  idleTimer = setTimeout(rest, ms);
}
function rest() {
  if (guideOpen()) return void (idleTimer = setTimeout(rest, 3500));
  if ($("bar").contains(document.activeElement)) document.activeElement.blur();
  setBar(false);
}
const fullEl = () => document.fullscreenElement || document.webkitFullscreenElement;
const goFull = document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen;
if (!goFull) document.querySelector("[data-do=full]").hidden = true; // el iPhone no lo permite en páginas
if (!goFull) document.querySelector("[data-do=full]").style.display = "none";
const actions = {
  prev: () => change(at - 1), next: () => change(at + 1),
  play: () => playing ? pause() : play(),
  mute: () => {
    const v = document.querySelector(".volume");
    if (innerWidth <= 600 && !v.classList.contains("open")) return v.classList.add("open");
    setVolume(volume || .6, !muted && volume > 0);
  },
  subs: () => {
    subsOn = !subsOn; saved.set("subs", subsOn);
    paintSubs(); showLine();
    toast(t(!subsOn ? now().fixed ? "subsOffFixed" : "subsOff" : now().subs ? "subsOn" : now().fixed ? "subsOnFixed" : "subsOnNone"));
  },
  full: async () => {
    try { await (fullEl() ? (document.exitFullscreen || document.webkitExitFullscreen).call(document) : goFull.call(document.documentElement)); }
    catch { toast(t("noFull")); }
  },
  guide: () => toggleGuide(),
  home: () => toggleHome(),
};
for (const e of ["fullscreenchange", "webkitfullscreenchange"]) document.addEventListener(e, () => {
  const b = document.querySelector("[data-do=full]"), on = !!fullEl();
  b.querySelector("use").setAttribute("href", on ? "#i-unfull" : "#i-full");
  label(b, on ? "unfull" : "full");
});
$("volume").addEventListener("input", e => { setVolume(e.target.value / 100); wake(); });

tv.addEventListener("click", e => {
  if (tv.classList.contains("off")) return;
  const b = e.target.closest("button");
  if (b?.dataset.do) actions[b.dataset.do]();
  else if (b?.dataset.at) change(+b.dataset.at);
  else if (b?.dataset.channel) tune(isNaN(b.dataset.channel) ? b.dataset.channel : +b.dataset.channel);
  else if (guideOpen() && !e.target.closest(".guide")) toggleGuide(false);
});
// Con mouse, moverlo muestra los controles; con el dedo, un toque los muestra o los esconde.
tv.addEventListener("pointermove", e => { if (e.pointerType === "mouse" && (e.movementX || e.movementY)) wake(); });
tv.addEventListener("pointerdown", addWave);
tv.addEventListener("pointerup", e => {
  if (e.pointerType === "mouse" || homeOpen()) return;
  // Con ondas, tocar seguido no esconde los controles: se van solos, y la imagen no sube y baja con cada toque.
  if (!now()?.waves && !scenes[sceneName]?.laughs && !$("bar").inert && !guideOpen() && !e.target.closest(".bar,.guide")) rest(); else wake(5000);
});
tv.addEventListener("focusin", () => wake(6000));

// Teclado y control remoto: las flechas recorren los botones y OK elige.
addEventListener("keydown", e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (!$("start").inert) { // página de inicio
    if (e.key.startsWith("Arrow")) { e.preventDefault(); moveInStart(e.key); }
    else if (homeOpen() && ["Escape", "GoBack", "BrowserBack", "h", "H"].includes(e.key)) { e.preventDefault(); toggleHome(false); }
    return;
  }
  const k = e.key, onRange = document.activeElement === $("volume");
  const keys = { n: "next", p: "prev", m: "mute", s: "subs", c: "subs", f: "full", g: "guide", h: "home", MediaTrackNext: "next", MediaTrackPrevious: "prev", MediaPlayPause: "play", MediaPlay: "play", MediaPause: "play" };
  const todo = keys[k.length === 1 ? k.toLowerCase() : k];
  if (todo) { e.preventDefault(); actions[todo](); return wake(); }
  if (k === " " && document.activeElement?.tagName !== "BUTTON") { e.preventDefault(); actions.play(); return wake(); }
  if (guideOpen() && ["Escape", "GoBack", "BrowserBack", "ArrowLeft"].includes(k)) { e.preventDefault(); return toggleGuide(false); }
  if (!k.startsWith("Arrow") && k !== "Enter") return;
  const hidden = $("bar").inert;
  wake(6000);
  if (hidden) { e.preventDefault(); return document.querySelector("[data-do=play]").focus(); }
  if (k === "Enter") return;
  const zone = guideOpen() ? $("guide") : $("bar"), all = [...zone.querySelectorAll("button, input")].filter(x => x.offsetParent), i = all.indexOf(document.activeElement);
  if (onRange && (k === "ArrowUp" || k === "ArrowDown")) { e.preventDefault(); return setVolume(Math.min(1, Math.max(0, volume + (k === "ArrowUp" ? .1 : -.1)))); }
  if (!guideOpen() && k === "ArrowUp") { e.preventDefault(); return toggleGuide(true); }
  if (onRange && k !== "ArrowRight" && k !== "ArrowLeft") return;
  e.preventDefault();
  const step = k === "ArrowRight" || k === "ArrowDown" ? 1 : -1;
  const to = all[i < 0 ? 0 : Math.min(all.length - 1, Math.max(0, i + step))];
  to.focus(); to.scrollIntoView({ block: "nearest" });
});

if ("mediaSession" in navigator) for (const [k, f] of [["play", () => play()], ["pause", () => pause()], ["previoustrack", actions.prev], ["nexttrack", actions.next]])
  try { navigator.mediaSession.setActionHandler(k, f); } catch {}

// La pantalla no se apaga mientras hay música.
let lock = null;
async function keepAwake() {
  try {
    if (playing && !document.hidden) lock ??= await navigator.wakeLock?.request("screen");
    else { await lock?.release(); lock = null; }
    lock?.addEventListener("release", () => { lock = null; });
  } catch { lock = null; }
}
document.addEventListener("visibilitychange", () => {
  if (document.hidden) { cancelAnimationFrame(frameId); frameId = 0; }
  else { if (playing) ctx?.resume().catch(() => {}); run(); showLine(); }
  keepAwake();
});

$("power").addEventListener("click", async () => {
  if (!list.length) { try { await ready; } catch { return location.reload(); } }
  if (!ctx) turnOn();
});

openStage();
new ResizeObserver(() => { fit(); if (!tv.classList.contains("off")) tv.style.setProperty("--lift", barHeight() + "px"); }).observe(tv);

// Para las pruebas automáticas.
window.faderTV = { get state() { return { at, song: now(), list, channel, playing, changing, live, time: deck()?.el.currentTime, bars, peaks, quality, ctx: ctx?.state, scene: sceneName, stage: !!stage?.ready, clip: clip?.currentSrc }; }, go: i => { list = songs.map((_, k) => k); return change(i); }, get audio() { return deck()?.el; } };


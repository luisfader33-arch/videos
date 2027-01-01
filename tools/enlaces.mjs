// Hace una página por tema, `t/<nombre>/`, para mandar por Telegram, WhatsApp, etc.: esas aplicaciones leen de ahí el título y la
// imagen de la vista previa (no ejecutan el canal), y a quien la abre lo lleva a `?tema=<nombre>`.
// Lo corre tools/miniaturas.py después de hacer las imágenes; también se puede solo: node tools/enlaces.mjs
import { readFileSync, writeFileSync, mkdirSync, rmSync, existsSync } from "node:fs";
const root = new URL("../", import.meta.url), site = "https://luisfader33-arch.github.io/videos/";
const source = readFileSync(new URL("js/enlace.js", root), "utf8");
const { slugs } = await import("data:text/javascript;base64," + Buffer.from(source).toString("base64"));
const json = f => JSON.parse(readFileSync(new URL(f, root), "utf8"));
const { discs, songs, scenes } = json("data/catalog.json");
// Igual que en js/tv.js: cada videoclip va con su canción, o entra como tema nuevo.
for (const { album, ...c } of json("data/videos.json")) {
  const song = c.src && songs.find(s => s.src === c.src);
  if (song) { Object.assign(song, c); continue; }
  if (!album) continue;
  let disc = discs.findIndex(d => d.title === album.title);
  if (disc < 0) disc = discs.push(album) - 1;
  songs.push({ ...c, disc });
}
const esc = s => s.replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const stem = path => path.replace(/\?.*/, "").split("/").pop().replace(/\.\w+$/, "");
rmSync(new URL("t/", root), { recursive: true, force: true });
let missing = 0;
slugs(songs, discs).forEach((name, i) => {
  const s = songs[i], d = discs[s.disc], image = `escenas/portada/${stem(s.video || scenes[s.scene].image)}.jpg`;
  if (!existsSync(new URL(image, root))) { missing++; console.error("FALTA", image); }
  const title = esc(`${s.title} · ${d.author}`), about = esc(`${s.video ? "Videoclip · " : ""}${d.title} · Fader Tv Spectrum`);
  mkdirSync(new URL(`t/${name}/`, root), { recursive: true });
  writeFileSync(new URL(`t/${name}/index.html`, root), `<!DOCTYPE html>
<html lang="${d.lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<meta name="description" content="${about}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Fader Tv Spectrum">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${about}">
<meta property="og:url" content="${site}t/${name}/">
<meta property="og:image" content="${site}${image}${s.video?.match(/\?.*/)?.[0] ?? ""}">
<meta property="og:image:type" content="image/jpeg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#07060a">
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#07060a;font:1.25rem sans-serif}a{color:#dfe3f4}</style>
<script>location.replace("../../?tema=${name}")</script>
</head>
<body><a href="../../?tema=${name}">▶ ${esc(s.title)}</a></body>
</html>
`);
});
console.log(songs.length, "páginas de enlace", missing ? `(${missing} sin imagen)` : "");
if (missing) process.exitCode = 1;

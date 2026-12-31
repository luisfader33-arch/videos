// Enlace directo a un tema: `?tema=perche-mi-hai-baciato`. El nombre es el título en minúsculas, sin acentos ni signos,
// con guiones, y el cirílico en letras latinas.
const LATIN = { а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "yo", ж: "zh", з: "z", и: "i", й: "y", к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f", х: "h", ц: "ts", ч: "ch", ш: "sh", щ: "sch", ъ: "", ы: "y", ь: "", э: "e", ю: "yu", я: "ya", ј: "j", љ: "lj", њ: "nj", ћ: "c", ђ: "dj", џ: "dz" };
export const slug = text => [...text.normalize("NFC").toLowerCase()].map(c => LATIN[c] ?? c).join("")
  .normalize("NFD").replace(/\p{M}/gu, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

// El nombre de cada tema en el enlace. Si dos se llaman igual, desde el segundo llevan también el disco.
export function slugs(songs, discs) {
  const used = new Set();
  return songs.map(s => {
    let name = slug(s.title);
    if (used.has(name)) name += "-" + slug(discs[s.disc].title);
    used.add(name); return name;
  });
}
export const askedSong = () => slug(new URLSearchParams(location.search).get("tema") || "");

// Algunos navegadores dejan arrancar con sonido sin un toque (por ejemplo, si ya se escuchó música en este sitio).
export async function mayPlay() {
  try {
    const probe = new (window.AudioContext || window.webkitAudioContext)();
    if (probe.state !== "running") await new Promise(ok => { probe.onstatechange = ok; setTimeout(ok, 400); });
    const free = probe.state === "running";
    probe.close().catch(() => {});
    return free;
  } catch { return false; }
}

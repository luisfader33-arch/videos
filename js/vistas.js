// Vistas: cuántas veces se miró cada tema. El sitio es estático, así que la cuenta la lleva Abacus, un contador
// público y gratuito (https://v2.jasoncameron.dev/abacus). Si no responde, no se muestra el número y el canal sigue igual.
const API = "https://abacus.jasoncameron.dev", SPACE = "fadertv-spectrum";
const HOME = "luisfader33-arch.github.io"; // solo el sitio publicado suma: las pruebas en la compu leen, pero no cuentan
const ENOUGH = 10; // segundos mirados para que sume

// Nombre fijo de cada tema en el contador. No usa el archivo del videoclip, que cambia con cada versión.
export function viewKey(song, disc) {
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (const c of song.src || disc.title + "/" + song.title) {
    const n = c.codePointAt(0);
    a = Math.imul(a ^ n, 2654435761); b = Math.imul(b ^ n, 1597334677);
  }
  return "t-" + [a, b].map(n => (n >>> 0).toString(16).padStart(8, "0")).join("");
}

export function createViews(show) {
  const known = new Map(); // lo último que se supo de cada tema
  let key = null, seen = 0, last = 0, counted = false;
  async function ask(what, k) {
    try {
      const r = await fetch(`${API}/${what}/${SPACE}/${k}`, { cache: "no-store", signal: AbortSignal.timeout?.(8000) });
      if (!r.ok) return; // un tema que nadie miró todavía responde 404
      const { value } = await r.json();
      if (!Number.isFinite(value)) return;
      known.set(k, Math.max(value, known.get(k) || 0));
      if (k === key) paint();
    } catch {}
  }
  const paint = () => {
    const n = known.get(key);
    show(n ? `${n.toLocaleString("es")} ${n === 1 ? "vista" : "vistas"}` : "");
  };
  return {
    start(song, disc) { // empieza un tema
      key = viewKey(song, disc); seen = 0; last = song.in || 0; counted = false;
      paint(); ask("get", key);
    },
    tick(time) { // suma lo que se reprodujo de verdad: adelantar no cuenta
      const step = time - last; last = time;
      if (counted || !key || step <= 0 || step > 2) return;
      seen += step;
      if (seen < ENOUGH) return;
      counted = true;
      if (location.hostname === HOME) ask("hit", key);
    },
  };
}

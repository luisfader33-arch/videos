#!/usr/bin/env python3
"""Hace los cuadraditos de la página de inicio: una miniatura por fondo y una por videoclip, en escenas/mini/.
Con los mismos cuadros hace las imágenes de la vista previa de Telegram (escenas/portada/) y las páginas de enlace (t/, con Node).

Uso: python3 tools/miniaturas.py [carpeta del repo videoclips]     (necesita Pillow y ffmpeg)
Solo hace los que faltan; para rehacer uno, borrarlo antes. Sin miniatura, el canal muestra el fondo entero recortado.
"""
import io, json, re, subprocess, sys
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
CLIPS = Path(sys.argv[1] if len(sys.argv) > 1 else ROOT.parent / "videoclips")
OUT, SIZE = ROOT / "escenas/mini", 360
COVER = ROOT / "escenas/portada"

# Dónde están los personajes, de 0 (izquierda) a 1 (derecha). El que no está acá se recorta al medio.
CENTER = {
    "abrazo-viento": .68, "abrazo": .69, "acantilado": .35, "avion": .35, "bacio": .35, "baile-natalia-mascara": .45, "balcon": .3,
    "bufanda": .42, "caballete": .35, "cafe": .55, "campo": .35, "cuaderno": .35, "cuatromanos-natalia-mascara": .38, "dikij-atardecer": .4,
    "escena": .4, "estacion": .4, "fortaleza": .32, "galeria": .3, "horizonte-03": .42, "horizonte-04": .42, "horizonte-05": .38,
    "horizonte-09": .35, "horizonte-11": .38, "horizonte-12": .6, "horizonte-13": .55, "horizonte-14": .45, "horizonte-15": .45,
    "horizonte-16": .62, "horizonte-18": .45, "horizonte-19": .3, "horizonte-marta-final": .6, "horizonte-marta": .55,
    "horizonte-oxana-amanecer": .37, "horizonte-oxana-bunker": .35, "horizonte-oxana-invierno": .4, "horizonte-oxana-piano": .4,
    "horizonte-tarakan": .65, "invernadero": .6, "inverno-galleria": .47, "ladro-02-villa": .45, "ladro-03-notte": .45, "lago": .3, "luna": .35, "mar": .3,
    "mate": .4, "mural": .6, "museo": .35, "occhi": .35, "piano": .3, "pista": .28, "plaza": .35, "puente": .72, "rio": .28,
    "secreto": .42, "sinea-05": .4, "sinea-06": .4, "sinea-07": .45, "sudba-escena-01": .45, "sudba-escena-02": .45, "sudba-escena-04": .55,
    "sudba-escena-05": .55, "tango-alicia-bandoneon": .6, "tango-folclore-01": .45, "tango-natalia-fader-cafe": .35,
    "tango-natasha-milonga": .35, "tango-roberto-arrabal": .45, "terraza": .35, "utrom-01-natalia-ventana": .4, "utrom-02-natalia-piano": .6,
    "utrom-03-natalia-carta": .4, "utrom-04-natalia-balcon": .33, "verdegrado": .72, "volna-01-juntos": .3, "volna-04-ola": .35,
    "volna-05-paz": .4, "zorro": .3,
}
# De cada videoclip: en qué parte del tema se toma el cuadro (0 a 1) y dónde están los personajes.
FRAME = {
    "indovina-il-mio-nome": (.1, .35), "i-tuoi-occhi": (.4, .5), "dell-amore-parliamo-dopo": (.8, .5), "lume-blu": (.9, .6),
    "maschera-di-venezia-3": (.1, .5), "mujer-intrigadora": (.8, .5), "te-amare-3": (.3, .35), "amore-d-inverno-30": (.2, .4),
    "moretta": (.4, .5), "mongolfiera": (.6, .65), "stretta-a-te": (.9, .33), "la-lucha-de-a-dos-v3": (.1, .4),
    "sotto-la-cupola-di-vetro": (.3, .5), "amore-lunare": (.2, .45), "dieci-minuti": (.2, .55), "beg-za-mnoj": (.7, .5),
    "gondola-senza-gondoliere-v5": (.9, .4), "la-vita-e-bella-con-te": (.2, .6), "perche-mi-hai-baciato": (.4, .45), "non-stanotte": (.062, .42),
}


def save(image, name, center, tall=1):
    w, h = image.size
    side = min(w, round(h * tall))  # `tall` < 1 deja afuera el espectro y la letra dibujados abajo
    x = min(w - side, max(0, round(w * center - side / 2)))
    image.convert("RGB").crop((x, 0, x + side, side)).resize((SIZE, SIZE), Image.LANCZOS).save(OUT / f"{name}.webp", quality=74, method=6)
    print(name)


def cover(image, name):
    """1200x630, la medida de las vistas previas. Si la ilustración es más alta, se corta más abajo que arriba."""
    w, h = image.size
    tall = min(h, round(w * 630 / 1200)); wide = min(w, round(h * 1200 / 630))
    x, y = (w - wide) // 2, round((h - tall) * .2)
    image.convert("RGB").crop((x, y, x + wide, y + tall)).resize((1200, 630), Image.LANCZOS).save(COVER / f"{name}.jpg", quality=80, optimize=True, progressive=True)
    print(name, "(portada)")


OUT.mkdir(exist_ok=True)
COVER.mkdir(exist_ok=True)
catalog = json.loads((ROOT / "data/catalog.json").read_text())
names = {n for s in catalog["songs"] for n in [s["scene"], *(c["scene"] for c in s.get("sceneSequence", []))]}
for file in sorted({catalog["scenes"][n]["image"] for n in names}):
    name = Path(file).stem
    if not (OUT / f"{name}.webp").exists():
        save(Image.open(ROOT / "escenas" / file), name, CENTER.get(name, .5))
    if not (COVER / f"{name}.jpg").exists():
        cover(Image.open(ROOT / "escenas" / file), name)
for v in json.loads((ROOT / "data/videos.json").read_text()):
    name = Path(re.sub(r"\?.*", "", v["video"])).stem
    mini, big = not (OUT / f"{name}.webp").exists(), not (COVER / f"{name}.jpg").exists()
    if not mini and not big:
        continue
    file = (CLIPS if v["video"].startswith("http") else ROOT) / "clips" / f"{name}.mp4"
    if not file.exists():
        if not v["video"].startswith("http"):
            print("FALTA", file, file=sys.stderr)
            continue
        file = v["video"]  # sin la carpeta del repo videoclips, el cuadro se toma del sitio
    when, center = FRAME.get(name, (.3, .5))
    shot = subprocess.run(["ffmpeg", "-v", "error", "-nostdin", "-ss", str(v["seconds"] * when), "-i", str(file), "-frames:v", "1", "-f", "image2pipe", "-c:v", "png", "-"], capture_output=True, check=True).stdout
    if mini:
        save(Image.open(io.BytesIO(shot)), name, center, .84)
    if big:
        cover(Image.open(io.BytesIO(shot)), name)
subprocess.run(["node", str(ROOT / "tools/enlaces.mjs")], check=True)

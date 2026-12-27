#!/usr/bin/env python3
"""Arma data/catalog.json, escenas/ y subs/ a partir de una copia del repo fadertv.

    python3 tools/build.py ../fadertv [medidas.json]

medidas.json (opcional) trae volumen y silencios de cada MP3; sin él se conservan
las medidas del catálogo anterior.
"""
import json, os, shutil, sys

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = sys.argv[1]
ALBUMS = ["misterio", "volny", "onde", "maschera"]
# Hacia dónde mira la cámara en pantallas angostas: de los personajes al paisaje.
FOCUS = {"bacio": (.30, .70), "escena": (.34, .68), "luna": (.31, .62), "occhi": (.30, .72), "avion": (.38, .70),
         "caballete": (.30, .60), "cuaderno": (.30, .70), "galeria": (.28, .68), "mate": (.30, .66), "museo": (.36, .66),
         "pista": (.28, .62), "plaza": (.36, .80), "zorro": (.24, .72), "mar": (.25, .74), "campo": (.30, .68),
         "lago": (.31, .80), "piano": (.32, .62), "terraza": (.30, .66)}
load = lambda p: json.load(open(p, encoding="utf-8"))
name = lambda s: s["image"].rsplit(".", 1)[0]

out = os.path.join(HERE, "data", "catalog.json")
old = {t["src"]: t for t in load(out)["songs"]} if os.path.exists(out) else {}
measured = {m["src"]: m for m in load(sys.argv[2])} if len(sys.argv) > 2 else {}

scenes, pools, discs, songs = {}, {}, [], []
for a in ALBUMS:
    pools[a] = load(f"{SRC}/albums/{a}/scenes.json")
    for s in pools[a]:
        scenes[name(s)] = {k: v for k, v in s.items() if k not in ("track", "mood")} | {"focus": FOCUS.get(name(s), (.3, .7))}
        for f in (s["image"], s["mask"]):
            shutil.copy(f"{SRC}/albums/{a}/{f}", os.path.join(HERE, "escenas", f))
# Onde d'amore es la misma historia que Волны любви: comparten fondos, para que no se repita uno solo.
pools["onde"] = pools["onde"] + [s for s in pools["volny"] if name(s) != "piano"]

for a in ALBUMS:
    album = load(f"{SRC}/albums/{a}/album.json")
    first = len(discs)
    discs += [{"title": d, "lang": album["lang"], "author": album["author"]} for d in album["discs"]]
    used, prev = {}, None
    for t in album["tracks"]:
        file = t["src"].split("/")[-1]
        fits = lambda s: file in ([s["track"]] if isinstance(s.get("track"), str) else s.get("track", []))
        pick = next((s for s in pools[a] if fits(s)), None)
        if not pick:
            free = pools[a] if a == "maschera" else [s for s in pools[a] if not s.get("track")]
            group = [s for s in free if s.get("mood") == t["mood"]] or [s for s in free if not s.get("mood")]
            pick = min(group, key=lambda s: (len(group) > 1 and name(s) == prev, used.get(name(s), 0)))
        prev = name(pick); used[prev] = used.get(prev, 0) + 1
        song = {"title": t["title"], "disc": first + t.get("disc", 0), "seconds": t["seconds"], "src": t["src"], "scene": prev}
        if t.get("subs"):
            sub = f"{a}-{file[:-4]}.json"
            shutil.copy(f"{SRC}/albums/{a}/subs/{file[:-4]}.json", os.path.join(HERE, "subs", sub))
            song["subs"] = sub
        elif os.path.exists(os.path.join(HERE, "subs", f"{a}-{file[:-4]}.json")):
            song["subs"] = f"{a}-{file[:-4]}.json"  # letra que está solo acá
        m = measured.get(t["src"])
        if m:
            # Todas a un volumen parejo, sin saturar; y sin silencios largos en las puntas.
            gain = 10 ** ((-15.5 - m["lufs"]) / 20)
            if gain > 1: gain = max(1, min(gain, 10 ** ((-1 - m["peak"]) / 20)))
            song["gain"] = round(gain, 3)
            song["out"] = round(min(m["dur"], m["tail"] + .4), 2)
            if song.get("subs"): song["out"] = max(song["out"], round(load(os.path.join(HERE, "subs", song["subs"]))[-1][1] + 1.1, 2))  # que se lea el último verso
            if m["head"] > 1: song["in"] = round(m["head"] - .3, 2)
        else:
            song |= {k: old[t["src"]][k] for k in ("gain", "out", "in") if k in old.get(t["src"], {})}
        songs.append(song)

# Fondos que están solo acá, y qué fondo va con cada canción según su clima y su letra: mandan sobre lo anterior.
extra = load(os.path.join(HERE, "data", "fondos.json"))
scenes |= extra["scenes"]
# Discos incorporados directamente al Spectrum: sus audios siguen en la web musical.
for album in extra.get("albums", []):
    disc = next((i for i, d in enumerate(discs) if d["title"] == album["disc"]["title"]), None)
    if disc is None:
        disc = len(discs)
        discs.append(album["disc"].copy())
    known = {s["src"] for s in songs}
    for track in album["songs"]:
        if track["src"] in known:
            continue
        song = {**track, "disc": disc}
        song |= {k: old[track["src"]][k] for k in ("gain", "out", "in") if k in old.get(track["src"], {})}
        songs.append(song)
        known.add(track["src"])
for d in discs:
    if d["title"] in extra["tones"]: d["tones"] = extra["tones"][d["title"]]
for song in songs:
    song["scene"] = extra["songs"].get(song["src"], song["scene"])
    song.update(extra.get("songOptions", {}).get(song["src"], {}))

rows = lambda xs: "[\n" + ",\n".join(json.dumps(x, ensure_ascii=False) for x in xs) + "\n]"
with open(out, "w", encoding="utf-8") as f:
    f.write('{"discs":' + rows(discs) + ',\n"scenes":{\n' + ",\n".join(json.dumps(k) + ":" + json.dumps(v) for k, v in scenes.items()) + '\n},\n"songs":' + rows(songs) + "}\n")
load(out)
print(len(discs), "discos,", len(songs), "canciones,", sum("subs" in s for s in songs), "con subtítulos,", len(scenes), "fondos")

// Idiomas de la interfaz. Los títulos, los discos y las letras quedan siempre en su idioma original.
// En index.html, `data-t` traduce el texto de un elemento y `data-t-label`, su nombre accesible y su ayuda (title).
export const LANGS = { es: "Español", ru: "Русский", it: "Italiano", en: "English" };

const TEXTS = {
  es: {
    first: "¿Qué querés escuchar primero?", firstHow: "Tocá un cuadradito y empieza ese tema; después la programación sigue sola.", orPower: "Si preferís que elija el canal, tocá Encender.",
    home: "Inicio: elegir un tema", closeHome: "Volver al video", discs: "Discos",
    power: "Encender", language: "Idioma",
    loadError: "No se pudo cargar el canal. Revisá la conexión y volvé a tocar Encender.",
    musicError: "No se pudo cargar la música. Revisá la conexión y tocá reproducir.",
    prev: "Anterior", next: "Siguiente", play: "Reproducir", pause: "Pausar", mute: "Silenciar", unmute: "Activar sonido", volume: "Volumen",
    full: "Pantalla completa", unfull: "Salir de pantalla completa", noFull: "Este navegador no permite la pantalla completa acá",
    guide: "Guía", closeGuide: "Cerrar la guía", now: "Ahora", later: "Después", pick: "Qué querés ver", mix: "Todo mezclado", clips: "Videoclips", clip: "Videoclip",
    subs: "Subtítulos", subsInVideo: "La letra ya viene en el video", subsNone: "Este tema no tiene subtítulos", subsHide: "Quitar subtítulos", subsShow: "Poner subtítulos",
    subsOff: "Sin subtítulos", subsOffFixed: "Sin subtítulos (en este tema, la letra es parte del video)",
    subsOn: "Con subtítulos", subsOnFixed: "Con subtítulos (en este tema, la letra ya viene en el video)", subsOnNone: "Con subtítulos (este tema no tiene)",
    tracks: { one: "tema", other: "temas" }, videos: { one: "video", other: "videos" }, views: { one: "vista", other: "vistas" },
  },
  ru: {
    first: "Что послушать сначала?", firstHow: "Нажмите на квадратик, и песня начнётся, а дальше программа пойдёт сама.", orPower: "Если хотите, чтобы выбрал канал, нажмите «Включить».",
    home: "Главная: выбрать песню", closeHome: "Вернуться к видео", discs: "Альбомы",
    power: "Включить", language: "Язык",
    loadError: "Не удалось загрузить канал. Проверьте соединение и снова нажмите «Включить».",
    musicError: "Не удалось загрузить музыку. Проверьте соединение и нажмите «Воспроизвести».",
    prev: "Предыдущая", next: "Следующая", play: "Воспроизвести", pause: "Пауза", mute: "Выключить звук", unmute: "Включить звук", volume: "Громкость",
    full: "Во весь экран", unfull: "Выйти из полноэкранного режима", noFull: "Этот браузер не поддерживает здесь полноэкранный режим",
    guide: "Программа", closeGuide: "Закрыть программу", now: "Сейчас", later: "Далее", pick: "Что посмотреть", mix: "Всё вперемешку", clips: "Видеоклипы", clip: "Видеоклип",
    subs: "Субтитры", subsInVideo: "Текст песни уже есть в видео", subsNone: "У этой песни нет субтитров", subsHide: "Выключить субтитры", subsShow: "Включить субтитры",
    subsOff: "Субтитры выключены", subsOffFixed: "Субтитры выключены (в этой песне текст — часть видео)",
    subsOn: "Субтитры включены", subsOnFixed: "Субтитры включены (в этой песне текст уже есть в видео)", subsOnNone: "Субтитры включены (у этой песни их нет)",
    tracks: { one: "трек", few: "трека", other: "треков" }, videos: { other: "видео" }, views: { one: "просмотр", few: "просмотра", other: "просмотров" },
  },
  it: {
    first: "Cosa vuoi ascoltare per primo?", firstHow: "Tocca un quadratino e parte quel brano; poi la programmazione continua da sola.", orPower: "Se preferisci che scelga il canale, tocca Accendi.",
    home: "Inizio: scegli un brano", closeHome: "Torna al video", discs: "Album",
    power: "Accendi", language: "Lingua",
    loadError: "Impossibile caricare il canale. Controlla la connessione e tocca di nuovo Accendi.",
    musicError: "Impossibile caricare la musica. Controlla la connessione e tocca Riproduci.",
    prev: "Precedente", next: "Successivo", play: "Riproduci", pause: "Pausa", mute: "Disattiva audio", unmute: "Attiva audio", volume: "Volume",
    full: "Schermo intero", unfull: "Esci da schermo intero", noFull: "Questo browser non permette lo schermo intero qui",
    guide: "Guida", closeGuide: "Chiudi la guida", now: "Ora", later: "Dopo", pick: "Cosa vuoi vedere", mix: "Mix di tutto", clips: "Videoclip", clip: "Videoclip",
    subs: "Sottotitoli", subsInVideo: "Il testo è già nel video", subsNone: "Questo brano non ha sottotitoli", subsHide: "Togli i sottotitoli", subsShow: "Mostra i sottotitoli",
    subsOff: "Senza sottotitoli", subsOffFixed: "Senza sottotitoli (in questo brano il testo fa parte del video)",
    subsOn: "Con sottotitoli", subsOnFixed: "Con sottotitoli (in questo brano il testo è già nel video)", subsOnNone: "Con sottotitoli (questo brano non ne ha)",
    tracks: { one: "brano", other: "brani" }, videos: { other: "video" }, views: { one: "visualizzazione", other: "visualizzazioni" },
  },
  en: {
    first: "What do you want to hear first?", firstHow: "Tap a square to start that track; after that the channel carries on by itself.", orPower: "To let the channel choose, press Turn on.",
    home: "Home: choose a track", closeHome: "Back to the video", discs: "Albums",
    power: "Turn on", language: "Language",
    loadError: "The channel couldn't load. Check your connection and press Turn on again.",
    musicError: "The music couldn't load. Check your connection and press play.",
    prev: "Previous", next: "Next", play: "Play", pause: "Pause", mute: "Mute", unmute: "Unmute", volume: "Volume",
    full: "Full screen", unfull: "Exit full screen", noFull: "This browser doesn't allow full screen here",
    guide: "Guide", closeGuide: "Close the guide", now: "Now", later: "Up next", pick: "What to watch", mix: "Everything shuffled", clips: "Music videos", clip: "Music video",
    subs: "Subtitles", subsInVideo: "The lyrics are already in the video", subsNone: "This track has no subtitles", subsHide: "Hide subtitles", subsShow: "Show subtitles",
    subsOff: "Subtitles off", subsOffFixed: "Subtitles off (on this track, the lyrics are part of the video)",
    subsOn: "Subtitles on", subsOnFixed: "Subtitles on (on this track, the lyrics are already in the video)", subsOnNone: "Subtitles on (this track has none)",
    tracks: { one: "track", other: "tracks" }, videos: { one: "video", other: "videos" }, views: { one: "view", other: "views" },
  },
};

const known = code => Object.hasOwn(LANGS, code) && code;
// Al entrar: el idioma del enlace (?lang=ru), el que se eligió antes o el del navegador. Si no es ninguno de los cuatro, inglés.
export function firstLang(chosen) {
  const asked = new URLSearchParams(location.search).get("lang")?.toLowerCase();
  return known(asked) || known(chosen) || (navigator.languages || [navigator.language]).map(l => known(l?.slice(0, 2).toLowerCase())).find(Boolean) || "en";
}

let lang = "es";
export const t = key => TEXTS[lang][key];
export function counted(n, key) { // «3 temas», «3 трека»
  const forms = t(key);
  return `${n.toLocaleString(lang)} ${forms[new Intl.PluralRules(lang).select(n)] || forms.other}`;
}
export const hour = when => new Date(when).toLocaleTimeString(lang, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

// Escriben en un elemento y dejan anotada la clave, así al cambiar de idioma se vuelve a escribir solo.
export function say(el, key) { el.dataset.t = key; el.textContent = t(key); }
export function label(el, key) {
  el.dataset.tLabel = key; el.setAttribute("aria-label", t(key));
  if (el.hasAttribute("title")) el.title = t(key);
}
export function setLang(code) {
  lang = code;
  document.documentElement.lang = code;
  document.querySelectorAll("[data-t]").forEach(el => say(el, el.dataset.t));
  document.querySelectorAll("[data-t-label]").forEach(el => label(el, el.dataset.tLabel));
  document.querySelectorAll("[data-lang]").forEach(b => b.setAttribute("aria-pressed", b.dataset.lang === code));
}

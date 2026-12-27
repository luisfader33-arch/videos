// Cada parte contiene un intervalo consecutivo del mismo MP4 fragmentado.
export function videoSource(deck, song, original) {
  deck.releaseHD?.();
  const hd = song.fullHD;
  if (!hd || !window.MediaSource?.isTypeSupported(hd.mime)) return original;
  const source = new MediaSource();
  const url = URL.createObjectURL(source);
  const controller = new AbortController();
  const el = deck.el;
  deck.releaseHD = () => {
    controller.abort();
    URL.revokeObjectURL(url);
    deck.releaseHD = null;
  };
  source.addEventListener('sourceopen', async () => {
    const signal = controller.signal;
    if (signal.aborted) return;
    try {
      const buf = source.addSourceBuffer(hd.mime);
      source.duration = hd.duration;
      for (let i=0; i<hd.count; i++) {
        if (signal.aborted) return;
        const response = await fetch(hd.prefix+i+'.m4s', {signal});
        if (!response.ok) throw Error(response.status);
        const reader = response.body.getReader();
        while (!signal.aborted) {
          const {value, done} = await reader.read();
          if (done) break;
          await new Promise((ok, fail) => {
            buf.onupdateend = ok;
            buf.onerror = fail;
            buf.appendBuffer(value);
          });
        }
      }
      if (!signal.aborted) source.endOfStream();
    } catch (e) {
      if (signal.aborted || deck.song !== song) return;
      const t = el.currentTime, playing = !el.paused;
      deck.releaseHD();
      el.src = original;
      if (t) el.currentTime = t;
      if (playing) el.play().catch(()=>{});
    }
  }, {once:true});
  return url;
}

const shots = {"01":{"rain":1,"glow":[[0.12,0.1,0.12,0.16],[0.68,0.14,0.18,0.09]]},"02":{"rain":0.68,"zones":[[0.51,0.0,0.49,0.52]],"glow":[[0.15,0.28,0.14,0.18],[0.74,0.34,0.2,0.08]]},"03":{"rain":0.65,"zones":[[0.55,0,0.29,0.5]],"glow":[[0.09,0.37,0.16,0.19],[0.95,0.28,0.12,0.16]]},"04":{"glow":[[0.85,0.27,0.29,0.2],[0.82,0.63,0.16,0.12]],"motes":0.24},"05":{"rain":0.45,"glow":[[0.67,0.62,0.23,0.2],[0.53,0.67,0.15,0.18]],"motes":0.28},"06":{"glow":[[0.68,0.29,0.29,0.25],[0.58,0.56,0.23,0.14],[0.3,0.16,0.18,0.12]],"motes":0.38},"07":{"glow":[[0.8,0.29,0.31,0.22],[0.78,0.73,0.24,0.15]],"motes":0.45},"08":{"glow":[[0.5,0.11,0.24,0.23],[0.39,0.77,0.23,0.13]],"motes":0.48},"09":{"rain":0.52,"zones":[[0,0,0.18,1],[0.76,0,0.24,1]],"glow":[[0.85,0.27,0.24,0.17],[0.83,0.77,0.24,0.12]],"motes":0.35},"10":{"glow":[[0.73,0.31,0.26,0.14],[0.58,0.54,0.23,0.14],[0.06,0.28,0.15,0.2]],"motes":0.6},"11":{"glow":[[0.69,0.16,0.34,0.2],[0.78,0.67,0.18,0.14]],"motes":0.6},"12":{"rain":0.45,"zones":[[0,0,0.14,1],[0.78,0,0.22,1]],"glow":[[0.47,0.83,0.1,0.23],[0.91,0.26,0.25,0.12]],"motes":0.45},"13":{"glow":[[0.91,0.31,0.26,0.22],[0.57,0.51,0.17,0.12]],"motes":0.65},"14":{"glow":[[0.71,0.34,0.3,0.17],[0.77,0.68,0.21,0.19]],"motes":0.67},"15":{"glow":[[0.57,0.28,0.32,0.14],[0.48,0.57,0.23,0.13]],"motes":0.66},"16":{"glow":[[0.67,0.15,0.35,0.14],[0.21,0.76,0.18,0.09]],"motes":0.6},"17":{"glow":[[0.88,0.27,0.31,0.24],[0.5,0.52,0.25,0.12]],"motes":0.7},"18":{"glow":[[0.71,0.16,0.32,0.22],[0.72,0.68,0.22,0.13]],"motes":0.7},"19":{"glow":[[0.48,0.4,0.37,0.22],[0.85,0.74,0.22,0.16],[0.16,0.22,0.17,0.18]],"motes":0.8},"20":{"glow":[[0.72,0.23,0.38,0.24],[0.69,0.61,0.27,0.14]],"motes":0.72}};
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const fract = x => x - Math.floor(x);
const rand = (n,k) => fract(Math.sin(n*127.1+k*311.7)*43758.5453);
const active = name => /^stolko-lyubvi-\d{2}$/.test(name || "");
const get = name => active(name) ? shots[name.slice(-2)] : null;
export function createStolkoEffects(scene) {
  const layer = document.createElement("canvas"), ctx = layer.getContext("2d");
  layer.hidden = true; layer.setAttribute("aria-hidden","true");
  layer.style.cssText = "position:absolute;inset:0;width:100%;height:100%;pointer-events:none";
  const old = document.createElement("div");
  old.hidden = true; old.setAttribute("aria-hidden","true");
  old.style.cssText = "position:absolute;inset:0;pointer-events:none;background:#07060a center/contain no-repeat;opacity:0";
  const parent = scene.parentNode, clip = document.getElementById("clip");
  parent.insertBefore(layer, clip); parent.insertBefore(old, layer);
  let generation = 0;
  function fallback(image) {
    const token = ++generation;
    old.style.transition = "none";
    old.hidden = !image; old.style.opacity = image ? "1" : "0";
    if (image) old.style.backgroundImage = 'url("escenas/'+image+'")';
    return () => {
      if (!image || token !== generation) return;
      requestAnimationFrame(() => requestAnimationFrame(() => {
        if (token !== generation) return;
        old.style.transition = "opacity 1.65s ease-in-out"; old.style.opacity = "0";
        setTimeout(() => { if (token === generation) old.hidden = true; }, 1750);
      }));
    };
  }
  function drawShot(name, t, bass, a, w, h, x0, y0) {
    const cfg = get(name); if (!cfg || a <= 0) return;
    ctx.save(); ctx.globalAlpha = a; ctx.beginPath(); ctx.rect(x0,y0,w,h); ctx.clip();
    for (const [cx,cy,r,strength] of cfg.glow || []) {
      const px=x0+cx*w, py=y0+cy*h, radius=r*h;
      const energy = strength*(.78+.22*Math.sin(t*.85+cx*10+cy))*(1+.18*bass);
      const g = ctx.createRadialGradient(px,py,0,px,py,radius);
      g.addColorStop(0,"rgba(255,215,154,"+energy+")");
      g.addColorStop(.4,"rgba(255,192,113,"+energy*.48+")");
      g.addColorStop(1,"rgba(255,193,113,0)");
      ctx.fillStyle=g;ctx.fillRect(px-radius,py-radius,radius*2,radius*2);
    }
    const rain = cfg.rain || 0;
    if (rain) {
      ctx.save();ctx.beginPath();
      for (const [x,y,a,b] of cfg.zones || [[0,0,1,1]]) ctx.rect(x0+x*w,y0+y*h,a*w,b*h);
      ctx.clip();ctx.lineCap="round";
      for(let i=0;i<Math.round(145*rain);i++) {
        const speed=.50+rand(i,2)*.74;
        const x=x0+fract(rand(i,0)-t*speed*.12)*w, y=y0+fract(rand(i,1)+t*speed)*h;
        const l=(.015+rand(i,3)*.035)*h;
        ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+l*.22,y-l);
        ctx.strokeStyle="rgba(196,220,246,"+(.11+rand(i,4)*.16)+")";
        ctx.lineWidth=Math.max(.65,h/540);ctx.stroke();
      }
      ctx.restore();
    }
    const motes=cfg.motes || 0;
    for(let i=0;i<Math.round(43*motes);i++) {
      const px=fract(rand(i,0)+.018*Math.sin(t*.46+rand(i,3)*8)+.005*t);
      const py=fract(rand(i,1)-t*(.007+.012*rand(i,2)));
      if(px>.32&&px<.66&&py>.08&&py<.58)continue;
      const x=x0+px*w,y=y0+py*h,r=Math.max(.75,h*(.0012+rand(i,2)*.0019)),p=.5+.5*Math.sin(t*(.7+rand(i,4))+rand(i,5)*6.28);
      const g=ctx.createRadialGradient(x,y,0,x,y,r*3.1);
      const alpha=(.05+.20*p)*motes*(1+.15*bass);
      g.addColorStop(0,"rgba(255,240,191,"+alpha+")");
      g.addColorStop(.45,"rgba(251,187,115,"+alpha*.5+")");
      g.addColorStop(1,"rgba(251,187,115,0)");
      ctx.fillStyle=g;ctx.fillRect(x-4*r,y-4*r,8*r,8*r);
    }
    ctx.restore();
  }
  function draw(name,time,bass,fade) {
    if(!ctx || !active(name)) {layer.hidden=true;return;}
    const w=parent.clientWidth,h=parent.clientHeight;if(!w||!h)return;
    const k=Math.min(devicePixelRatio||1,1.3,1440/Math.max(w,h)), dw=Math.round(w*k),dh=Math.round(h*k);
    if(layer.width!==dw||layer.height!==dh){layer.width=dw;layer.height=dh;}
    layer.hidden=false;ctx.setTransform(k,0,0,k,0,0);ctx.clearRect(0,0,w,h);
    const iw=Math.min(w,h*1672/941),ih=iw*941/1672,x=(w-iw)/2,y=(h-ih)/2;
    if(fade?.previous)drawShot(fade.previous,time,bass,1-fade.mix,iw,ih,x,y);
    drawShot(name,time,bass,fade?.mix??1,iw,ih,x,y);
  }
  return {active,draw,fallback};
}

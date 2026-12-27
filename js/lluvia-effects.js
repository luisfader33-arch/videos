const shots = {
  "sudba-escena-01": { face: [.535, .155], lamp: [.28, .065] },
  "sudba-escena-02": { face: [.604, .17], moon: [.882, .08], lamp: [.10, .14] },
  "sudba-escena-03": { face: [.624, .16], moon: [.209, .083], lamp: [.94, .13] },
  "sudba-escena-04": { face: [.701, .17], moon: [.88, .127], lamp: [.098, .18] },
  "sudba-escena-05": { face: [.681, .25], moon: [.828, .204], lamp: [.023, .16] },
  "sudba-escena-06": { face: [.665, .162], lamp: [.10, .32] },
  "sudba-fondo-01": { lamp: [.398, .178] },
  "sudba-fondo-02": { lamp: [.152, .246] },
  "sudba-fondo-03": { moon: [.709, .126], lamp: [.181, .155] },
  "sudba-fondo-04": { lamp: [.093, .262] },
};
const clamp = (x, low, high) => Math.min(high, Math.max(low, x));
const smooth = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
let seed = 719;
function random() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
}

export function createRainEffects(scene) {
  const layer = document.createElement("canvas");
  const ctx = layer.getContext("2d");
  layer.hidden = true;
  layer.setAttribute("aria-hidden", "true");
  layer.style.cssText = "position:absolute;inset:0;width:100%;height:100%;pointer-events:none";
  scene.parentNode.insertBefore(layer, document.getElementById("clip"));
  const drops = Array.from({ length: 270 }, () => ({
    x: random(), y: random(), length: .012 + random() * .047,
    speed: .31 + random() * .74, dark: random() > .23,
  }));

  function glow(x, y, radius, color, strength) {
    const light = ctx.createRadialGradient(x, y, 0, x, y, radius);
    light.addColorStop(0, "rgba(" + color + "," + strength + ")");
    light.addColorStop(.31, "rgba(" + color + "," + strength * .38 + ")");
    light.addColorStop(1, "rgba(" + color + ",0)");
    ctx.fillStyle = light;
    ctx.fillRect(x - radius, y - radius, 2 * radius, 2 * radius);
  }

  return function draw(name, elapsed, time, size, inClip) {
    const shot = shots[name];
    if (!shot) {
      if (!layer.hidden) {
        layer.hidden = true;
        scene.style.transform = "";
        scene.style.transformOrigin = "";
      }
      return;
    }
    const width = size.clientWidth, height = size.clientHeight;
    if (!width || !height) return;
    layer.hidden = false;
    const density = Math.min(1.25, 1440 / Math.max(width, height));
    const pixelsWide = Math.round(width * density), pixelsHigh = Math.round(height * density);
    if (layer.width !== pixelsWide || layer.height !== pixelsHigh) {
      layer.width = pixelsWide;
      layer.height = pixelsHigh;
    }
    ctx.setTransform(density, 0, 0, density, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const imageWidth = Math.min(width, height * 1672 / 941);
    const imageHeight = imageWidth * 941 / 1672;
    const left = (width - imageWidth) / 2, top = (height - imageHeight) / 2;
    const approach = smooth((elapsed - .65) / (shot.face ? 15 : 10));
    const zoom = 1 + approach * (shot.face ? (width / height > 1.2 ? 1.32 : .65) : .15);
    const [targetX, targetY] = shot.face || [.5, .47];
    const panX = left * (1 - zoom) + clamp(width * .53 - targetX * imageWidth * zoom, imageWidth * (1 - zoom), 0);
    const panY = top * (1 - zoom) + clamp(height * .34 - targetY * imageHeight * zoom - top, imageHeight * (1 - zoom), 0);
    scene.style.transformOrigin = "0 0";
    scene.style.transform = inClip ? "" : `translate(${panX}px,${panY}px) scale(${zoom})`;

    const at = ([x, y]) => [panX + zoom * (left + x * imageWidth), panY + zoom * (top + y * imageHeight)];
    if (!inClip) {
      ctx.globalCompositeOperation = "screen";
      if (shot.moon) {
        const [x,y] = at(shot.moon);
        const pulse = .5 + .5 * Math.sin(time * 1.75);
        glow(x, y, imageHeight * zoom * (.16 + .035 * pulse), "102,150,240", .25 + .16 * pulse);
        glow(x, y, imageHeight * zoom * .047, "211,229,255", .40 + .13 * pulse);
      }
      if (shot.lamp) {
        const [x,y] = at(shot.lamp);
        const pulse = .65 + .22 * Math.sin(time * 2.7) + .13 * Math.sin(time * 7.2);
        glow(x, y, imageHeight * zoom * .25, "255,155,62", .35 * pulse);
      }
      ctx.globalCompositeOperation = "source-over";
    }

    const area = Math.sqrt(width * height);
    const count = Math.min(drops.length, Math.max(100, Math.round(area * .24)));
    for (let pass = 0; pass < 2; pass++) {
      ctx.beginPath();
      for (let n = 0; n < count; n++) {
        const d = drops[n];
        if (d.dark !== (pass === 0)) continue;
        const x = ((d.x + time * d.speed * .17) % 1) * (width + 55) - 25;
        const y = ((d.y + time * d.speed) % 1) * (height + 70) - 30;
        const length = d.length * area;
        ctx.moveTo(x, y);
        ctx.lineTo(x - length * .31, y - length);
      }
      ctx.strokeStyle = pass === 0 ? (inClip ? "rgba(2,4,9,.39)" : "rgba(2,4,9,.65)") : "rgba(165,198,236,.31)";
      ctx.lineWidth = Math.max(.85, area / (pass === 0 ? 610 : 1010));
      ctx.stroke();
    }
  };
}

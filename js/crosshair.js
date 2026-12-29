// draw(canvas, spread in px, ring): ring = shotgun circle that shows exactly where the pellets can land
VR.crosshair = (() => {
  const PRESETS = {
    Classic:{ color:'#00ff99', length:6, thick:2, outer:.4, dot:false, outline:true, gap:4, opacity:1 },
    Dot:{ color:'#ffffff', length:0, thick:4, outer:0, dot:true, outline:true, gap:0, opacity:1 },
    Tight:{ color:'#36e0ff', length:4, thick:2, outer:0, dot:false, outline:true, gap:1, opacity:1 },
    Wide:{ color:'#ffff33', length:10, thick:3, outer:0, dot:true, outline:false, gap:8, opacity:.9 }
  };
  function draw(canvas, spread, ring) {
    const g = canvas.getContext('2d'), x = VR.cfg.xh, c = canvas.width / 2;
    g.clearRect(0, 0, canvas.width, canvas.height);
    const rect = (px, py, w, h, alpha) => {
      if (w <= 0 || h <= 0 || alpha <= 0) return;
      g.globalAlpha = alpha * x.opacity;
      if (x.outline) { g.fillStyle = '#000'; g.fillRect(px - 1, py - 1, w + 2, h + 2); }
      g.fillStyle = x.color; g.fillRect(px, py, w, h);
    };
    if (ring) {
      const circle = (w, color, alpha) => { g.globalAlpha = alpha * x.opacity; g.strokeStyle = color; g.lineWidth = w; g.beginPath(); g.arc(c, c, Math.max(4, spread), 0, Math.PI * 2); g.stroke(); }, t = Math.max(1.5, Math.min(3, x.thick));
      if (x.outline) circle(t + 2, '#000', .7); circle(t, x.color, 1); return rect(c - 1.5, c - 1.5, 3, 3, 1);
    }
    const lines = (gap, len, alpha) => { if (!len) return; const t = x.thick, h = t / 2;
      rect(c + gap, c - h, len, t, alpha); rect(c - gap - len, c - h, len, t, alpha);
      rect(c - h, c + gap, t, len, alpha); rect(c - h, c - gap - len, t, len, alpha); };
    lines(x.gap + spread, x.length, 1);
    lines(x.gap + x.length + 6 + spread * 1.5, x.length ? 3 : 0, x.outer);
    if (x.dot) rect(c - x.thick / 2, c - x.thick / 2, x.thick, x.thick, 1);
  }
  return { draw, PRESETS };
})();

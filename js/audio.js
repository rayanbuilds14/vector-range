// All sounds and music are synthesised with WebAudio, so there are no audio files.
VR.audio = (() => {
  let ctx, noise, out, bus = {}, step = 0, next = 0;
  function init() {
    if (ctx) { ctx.resume(); return; }
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    out = ctx.createGain(); out.connect(ctx.destination);
    for (const k of ['music','weapon','effects']) { bus[k] = ctx.createGain(); bus[k].connect(out); }
    // Short, quiet room reflections make shots feel less dry in the indoor range.
    const delay = ctx.createDelay(.35), feedback = ctx.createGain(), wet = ctx.createGain();
    delay.delayTime.value = .085; feedback.gain.value = .12; wet.gain.value = .16;
    bus.weapon.connect(delay); delay.connect(wet); wet.connect(out);
    delay.connect(feedback); feedback.connect(delay);
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    volumes(); setInterval(music, 100);
  }
  function volumes() {
    if (!ctx) return;
    out.gain.value = VR.cfg.master;
    for (const k in bus) bus[k].gain.value = VR.cfg[k];
  }
  function env(node, dest, vol, t, dur) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
    node.connect(g); g.connect(dest); node.start(t); node.stop(t + dur);
  }
  function tone(dest, f, f2, dur, vol, type, t) {
    const o = ctx.createOscillator(); o.type = type || 'sine';
    o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    env(o, dest, vol, t, dur);
  }
  function burst(dest, cut, dur, vol, t) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter();
    s.buffer = noise; f.type = 'lowpass'; f.frequency.value = cut; s.connect(f);
    const g = ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
    f.connect(g); g.connect(dest); s.start(t); s.stop(t + dur);
  }
  function shot(w) { if (!ctx) return; const t = ctx.currentTime;
    // Layered transient, low body and short high-frequency mechanical crack.
    burst(bus.weapon, Math.min(12000, w.tone * 12), w.boom, .42, t);
    tone(bus.weapon, w.tone, 42, w.boom * 1.15, .34, 'triangle', t);
    burst(bus.weapon, 5200, .025, .12, t);
  }
  function fx(name) { if (!ctx) return; const t = ctx.currentTime, d = bus.effects;
    if (name === 'hit') tone(d, 1400, 900, .08, .35, 'triangle', t);
    if (name === 'kill') { tone(d, 880, 1760, .12, .35, 'sine', t); tone(d, 1320, 2640, .15, .2, 'sine', t + .04); }
    if (name === 'reload') { burst(d, 2500, .06, .3, t); burst(d, 3500, .06, .35, t + .25); }
    if (name === 'empty') tone(d, 300, 200, .05, .2, 'square', t);
    if (name === 'swing') { burst(d, 1900, .16, .28, t); burst(d, 5200, .07, .12, t + .04); }
    if (name === 'draw') { burst(d, 3800, .035, .18, t); burst(d, 2400, .05, .2, t + .09); }
    if (name === 'jump') burst(d, 500, .12, .2, t);
  }
  function music() {
    if (ctx.state !== 'running') return;
    if (next < ctx.currentTime) next = ctx.currentTime;
    const bass = [55,55,65.4,49], arp = [220,277,330,440,330,277];
    while (next < ctx.currentTime + .3) {
      if (step % 4 === 0) tone(bus.music, 120, 40, .15, .5, 'sine', next);
      if (step % 2 === 1) burst(bus.music, 8000, .03, .08, next);
      const b = bass[Math.floor(step / 16) % 4];
      if (step % 2 === 0) tone(bus.music, b, b, .2, .22, 'sawtooth', next);
      const a = arp[step % arp.length] * b / 55;
      tone(bus.music, a, a, .12, .06, 'triangle', next);
      next += .15; step++;
    }
  }
  return { init, volumes, shot, fx };
})();

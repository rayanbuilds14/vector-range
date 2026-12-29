// All sound is made in code with WebAudio, so there are no audio files.
// Every effect is worked out once as a layered recording (crack, blast, body, mechanics, tail), in a few variations,
// and then played through a simulated echo of the hall.
VR.audio = (() => {
  let ctx, rate, noise, out, step = 0, next = 0, turn = 0;
  const bus = {}, bank = {}, VARIANTS = 3;
  const rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.random() * a.length | 0];

  function init() {
    if (ctx) { ctx.resume(); return; }
    ctx = new (window.AudioContext || window.webkitAudioContext)(); rate = ctx.sampleRate;
    out = ctx.createGain(); out.connect(ctx.destination);
    const glue = ctx.createDynamicsCompressor();
    glue.threshold.value = -12; glue.ratio.value = 4; glue.attack.value = .002; glue.release.value = .14; glue.connect(out);
    const room = ctx.createConvolver(); room.connect(glue);
    for (const [k, wet] of [['music', 0], ['weapon', .5], ['effects', .22]]) {
      bus[k] = ctx.createGain(); bus[k].connect(glue);
      if (wet) { const send = ctx.createGain(); send.gain.value = wet; bus[k].connect(send); send.connect(room); }
    }
    noise = ctx.createBuffer(1, rate, rate);
    const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    volumes(); setInterval(music, 100);
    // prepare everything in small steps, so starting a game does not freeze. A sound needed sooner is made on demand.
    const jobs = [() => { room.buffer = hall(); }];
    for (let v = 0; v < VARIANTS; v++) for (const id in SOUNDS) jobs.push(() => { if (!bank[id] || bank[id].length <= v) add(id); });
    jobs.push(air);
    (function work() { const end = performance.now() + 5; while (jobs.length && performance.now() < end) jobs.shift()(); if (jobs.length) setTimeout(work, 12); })();
  }
  const add = id => (bank[id] = bank[id] || []).push(record(...SOUNDS[id]));
  function volumes() {
    if (!ctx) return;
    out.gain.value = VR.cfg.master;
    for (const k in bus) bus[k].gain.value = VR.cfg[k];
  }

  // ---- building blocks. Each adds one layer to the sample array d, starting at time t (seconds) ----
  // filtered noise: hi = brightness at the start, end = brightness it falls to, lo = bass cut
  function hiss(d, t, { amp = 1, tau = .05, hi = 8000, end = hi, sweep = tau, lo = 0, attack = .0004 }) {
    let a = 0, b = 0, c = 0; const from = t * rate | 0, n = Math.min(d.length, from + (attack + tau * 8) * rate | 0);
    for (let i = from; i < n; i++) {
      const s = (i - from) / rate, cut = end + (hi - end) * Math.exp(-s / sweep), k = 1 - Math.exp(-6.283 * Math.min(cut, rate * .45) / rate);
      a += (Math.random() * 2 - 1 - a) * k; b += (a - b) * k; c += (b - c) * (1 - Math.exp(-6.283 * lo / rate));
      d[i] += (b - c) * amp * Math.min(1, s / attack) * Math.exp(-Math.max(0, s - attack) / tau);
    }
  }
  // low punch whose pitch drops from f to end
  function thump(d, t, { amp = 1, f = 160, end = 50, sweep = .02, tau = .06 }) {
    let p = 0; const from = t * rate | 0, n = Math.min(d.length, from + tau * 8 * rate | 0);
    for (let i = from; i < n; i++) { const s = (i - from) / rate; p += 6.283 * (end + (f - end) * Math.exp(-s / sweep)) / rate; d[i] += Math.sin(p) * amp * Math.min(1, s / .0008) * Math.exp(-s / tau); }
  }
  // struck metal: several unrelated tones that die away, high ones first
  function ring(d, t, { amp = 1, f = 2400, tau = .03, parts = [1, 1.51, 2.27, 3.13, 4.41] }) {
    const from = t * rate | 0;
    parts.forEach((k, j) => {
      const w = 6.283 * f * k * rnd(.985, 1.015) / rate, g = amp / (1 + j * .7), life = tau / (1 + j * .45), n = Math.min(d.length, from + life * 8 * rate | 0), ph = rnd(0, 6);
      if (f * k < rate * .45) for (let i = from; i < n; i++) d[i] += Math.sin(ph + w * (i - from)) * g * Math.exp(-(i - from) / rate / life);
    });
  }
  // a metal part snapping into place
  const clack = (d, t, amp, f, tau = .012) => { hiss(d, t, { amp:amp * 1.3, tau:.004, hi:9000, lo:900 }); ring(d, t, { amp:amp * .5, f, tau }); thump(d, t, { amp:amp * .5, f:420, end:190, sweep:.006, tau:.014 }); };
  // o: drive = saturation, peak = loudness
  function record(length, make, o = {}) {
    const n = length * rate | 0, b = ctx.createBuffer(1, n, rate), d = b.getChannelData(0), drive = o.drive || 1; make(d);
    let top = 1e-6; for (let i = 0; i < n; i++) { d[i] = Math.tanh(d[i] * drive); top = Math.max(top, Math.abs(d[i])); }
    const k = (o.peak || .8) / top, fade = rate * .01; for (let i = 0; i < n; i++) d[i] *= k * Math.min(1, (n - i) / fade);
    return b;
  }
  // gunshot = supersonic crack + muzzle blast + chest thump + low roll + moving parts
  const gun = ({ crack = 1, hi = 9000, end = 700, blast = .035, f = 170, low = 52, body = .05, punch = 1, tail = .1, tailAmp = .25, parts = [] }) => d => {
    d[0] += 1.2; d[1] += .7; d[2] -= .9;
    hiss(d, 0, { amp:crack * 1.6, tau:.0035, hi:15000, lo:1800, attack:.0001 });
    hiss(d, .0006, { amp:2.6, tau:blast, hi, end, sweep:blast * .6, lo:90 });
    thump(d, 0, { amp:punch, f, end:low, sweep:.014, tau:body });
    hiss(d, .012, { amp:tailAmp * 2.4, tau:tail, hi:1500, end:350, sweep:tail, lo:60, attack:.01 });
    for (const [t, amp, pitch, tau] of parts) clack(d, t * rnd(.95, 1.05), amp, pitch * rnd(.96, 1.04), tau);
  };
  const SOUNDS = {
    pistol:[.45, gun({ hi:8500, end:900, blast:.024, f:230, low:75, body:.035, tail:.07, parts:[[.035, .16, 3100], [.072, .22, 2500]] }), { drive:1.7, peak:.72 }],
    smg:[.3, gun({ hi:9500, end:1100, blast:.017, f:210, low:85, body:.024, punch:.8, tail:.05, tailAmp:.18, parts:[[.028, .17, 3300, .008], [.05, .15, 2700, .008]] }), { drive:1.6, peak:.62 }],
    rifle:[.5, gun({ crack:1.4, hi:10000, end:750, blast:.03, f:185, low:58, body:.045, tail:.1, parts:[[.04, .13, 2600], [.074, .16, 2100]] }), { drive:2, peak:.78 }],
    shotgun:[1, gun({ crack:.8, hi:6500, end:380, blast:.07, f:140, low:38, body:.11, punch:1.4, tail:.2, tailAmp:.4 }), { drive:2.4, peak:.95 }],
    sniper:[1.3, gun({ crack:2, hi:12000, end:420, blast:.06, f:150, low:36, body:.12, punch:1.4, tail:.3, tailAmp:.42 }), { drive:2.4, peak:.98 }],
    heavy:[.45, gun({ crack:1.1, hi:7500, end:560, blast:.032, f:155, low:46, body:.055, punch:1.2, tail:.09, parts:[[.03, .22, 1500, .016], [.06, .2, 1150, .016]] }), { drive:2.1, peak:.8 }],
    bolt:[.75, d => { clack(d, 0, .6, 2600, .014); hiss(d, .05, { amp:.35, tau:.06, hi:5200, lo:1100, attack:.04 }); clack(d, .16, .8, 1700, .02); hiss(d, .3, { amp:.35, tau:.06, hi:5600, lo:1200, attack:.04 }); clack(d, .42, .9, 2100, .02); clack(d, .5, .6, 2900, .012); }, { peak:.4 }],
    brass:[.5, d => { let t = 0, a = 1; const f = rnd(4300, 5600); for (let i = 0; i < 4; i++) { ring(d, t, { amp:a, f:f * rnd(.97, 1.03), tau:.035 * (1 - i * .15), parts:[1, 1.47, 2.09] }); t += .11 * Math.pow(.62, i) + .01; a *= .55; } }, { peak:.1 }],
    shell:[.35, d => { for (const [t, a] of [[0, 1], [.09, .5], [.14, .25]]) { hiss(d, t, { amp:a, tau:.006, hi:3000, lo:500 }); ring(d, t, { amp:a * .5, f:900, tau:.012 }); } }, { peak:.12 }],
    empty:[.12, d => clack(d, 0, 1, 3400, .008), { peak:.35 }],
    draw:[.4, d => { hiss(d, 0, { amp:.5, tau:.07, hi:2400, lo:300, attack:.06 }); clack(d, .2, .25, 1500, .016); }, { peak:.25 }],
    rackBack:[.2, d => { hiss(d, 0, { amp:.25, tau:.03, hi:4000, lo:900, attack:.01 }); clack(d, .03, .6, 2100, .014); }, { peak:.3 }],
    rackHome:[.2, d => { clack(d, 0, .8, 2600, .016); clack(d, .018, .5, 3400, .012); }, { peak:.42 }],
    drawKnife:[.7, d => { hiss(d, 0, { amp:.5, tau:.05, hi:7000, lo:2500, attack:.05 }); ring(d, .06, { amp:.5, f:3300, tau:.12, parts:[1, 1.34, 1.93, 2.71] }); }, { peak:.3 }],
    swing:[.35, d => { hiss(d, 0, { amp:1, tau:.045, hi:1200, end:4200, sweep:.05, lo:350, attack:.07 }); hiss(d, .04, { amp:.35, tau:.03, hi:9000, lo:4000, attack:.03 }); }, { peak:.42 }],
    stab:[.5, d => { hiss(d, .06, { amp:1, tau:.05, hi:900, end:3200, sweep:.06, lo:250, attack:.1 }); hiss(d, .14, { amp:.4, tau:.03, hi:8000, lo:3500, attack:.03 }); }, { peak:.46 }],
    cut:[.35, d => { hiss(d, 0, { amp:1, tau:.012, hi:7000, lo:600 }); thump(d, 0, { amp:.9, f:260, end:90, sweep:.012, tau:.04 }); ring(d, .004, { amp:.3, f:2900, tau:.05 }); }, { drive:1.6, peak:.55 }],
    metal:[.4, d => { hiss(d, 0, { amp:1, tau:.006, hi:11000, lo:1200 }); ring(d, 0, { amp:.55, f:rnd(1500, 2400), tau:.06 }); thump(d, 0, { amp:.5, f:320, end:120, sweep:.008, tau:.03 }); }, { peak:.3 }],
    step:[.28, d => { thump(d, 0, { amp:1, f:130, end:62, sweep:.02, tau:.035 }); hiss(d, 0, { amp:.55, tau:.014, hi:2200, lo:200, attack:.003 }); ring(d, .002, { amp:.1, f:rnd(520, 640), tau:.03 }); hiss(d, .055, { amp:.28, tau:.018, hi:3000, lo:500, attack:.01 }); }, { peak:.24 }],
    jump:[.3, d => { hiss(d, 0, { amp:.8, tau:.05, hi:1500, lo:200, attack:.03 }); thump(d, 0, { amp:.6, f:120, end:70, tau:.04 }); }, { peak:.25 }],
    land:[.4, d => { thump(d, 0, { amp:1.2, f:120, end:44, sweep:.03, tau:.07 }); hiss(d, 0, { amp:.8, tau:.03, hi:1800, lo:120 }); ring(d, .003, { amp:.14, f:430, tau:.06 }); }, { peak:.42 }],
    // hit marker, and the target bursting: digital crackle, falling zap and a bright confirming chime
    hit:[.16, d => { ring(d, 0, { amp:1, f:1650, tau:.02, parts:[1, 2.01, 3.02] }); hiss(d, 0, { amp:.5, tau:.004, hi:9000, lo:2000 }); }, { peak:.36 }],
    head:[.5, d => { ring(d, 0, { amp:1, f:2350, tau:.09, parts:[1, 1.5, 2.76] }); ring(d, .045, { amp:.8, f:3140, tau:.12, parts:[1, 2.01] }); hiss(d, 0, { amp:.6, tau:.012, hi:6000, lo:900 }); }, { peak:.5 }],
    kill:[.65, d => {
      hiss(d, 0, { amp:1, tau:.03, hi:11000, end:1500, lo:700 }); thump(d, 0, { amp:1, f:900, end:85, sweep:.022, tau:.06 });
      for (let i = 0; i < 12; i++) { const t = .01 + Math.pow(i / 12, 1.4) * .22; hiss(d, t + rnd(0, .008), { amp:.6 * (1 - i / 14), tau:.003, hi:rnd(4000, 12000), lo:1500 }); }
      for (const [t, f, a] of [[.015, 1318, .5], [.06, 1976, .45], [.06, 2637, .2]]) ring(d, t, { amp:a, f, tau:.11, parts:[1, 2, 3] });
    }, { drive:1.2, peak:.5 }]
  };
  // echo of a steel hall: a few distinct wall reflections, then a dense tail that gets duller
  function hall() {
    const n = rate * 1.5 | 0, b = ctx.createBuffer(2, n, rate);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c); let low = 0;
      for (let i = 0; i < n; i++) { const t = i / rate; low += (Math.random() * 2 - 1 - low) * (.12 + .6 * Math.exp(-t * 5)); d[i] = low * Math.exp(-t / .3) * Math.min(1, t / .035) * .5; }
      for (const [t, a] of [[.011, .5], [.023, .42], [.041, .36], [.067, .3], [.094, .24], [.13, .18], [.19, .12]]) { const i = (t * (1 + c * .07) + .001) * rate | 0; for (let j = 0; j < 40; j++) d[i + j] += a * Math.exp(-j / 9) * (Math.random() * 1.4 - .4); }
    }
    return b;
  }
  // quiet ventilation hum of the building
  function air() {
    const n = rate * 6 | 0, b = ctx.createBuffer(1, n, rate), d = b.getChannelData(0), x = rate / 2 | 0; let l = 0;
    for (let i = 0; i < n; i++) { l += (Math.random() * 2 - 1 - l) * .018; const t = i / rate; d[i] = l * .8 + Math.sin(6.28319 * 60 * t) * .012 + Math.sin(6.28319 * 120 * t) * .007; }
    for (let i = 0; i < x; i++) { const k = i / x; d[n - x + i] = d[n - x + i] * (1 - k) + d[i] * k; }   // blend the end into the start
    const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; s.loop = true; s.loopStart = x / rate; s.loopEnd = 6; g.gain.value = .3; s.connect(g); g.connect(bus.effects); s.start();
  }

  function play(id, dest, { vol = 1, pan = 0, delay = 0, bend = .03 } = {}) {
    if (!bank[id]) add(id);
    const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = pick(bank[id]); s.playbackRate.value = rnd(1 - bend, 1 + bend); g.gain.value = vol; s.connect(g);
    if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(p); p.connect(dest); } else g.connect(dest);
    s.start(ctx.currentTime + delay);
  }
  // id = weapon id from VR.weapons.LIST
  function shot(id) {
    if (!ctx || !SOUNDS[id]) return;
    play(id, bus.weapon, { bend:.02 });
    if (id === 'sniper') play('bolt', bus.weapon, { delay:.3 });
    // empty cases landing on the steel floor; not every one, so fast guns stay clear
    if (id === 'shotgun') play('shell', bus.effects, { delay:.6, pan:.4 });
    else if (id === 'sniper' || ++turn % 2) play('brass', bus.effects, { delay:(id === 'sniper' ? .95 : .4) + rnd(0, .1), pan:rnd(.2, .6), vol:rnd(.5, 1), bend:.08 });
  }
  function fx(name, o) { if (ctx && SOUNDS[name]) play(name, bus.effects, o); }

  // ---- music ----
  function tone(f, f2, dur, vol, type, t) {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(g); g.connect(bus.music); o.start(t); o.stop(t + dur);
  }
  function hat(t) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise; f.type = 'lowpass'; f.frequency.value = 8000;
    g.gain.setValueAtTime(.08, t); g.gain.exponentialRampToValueAtTime(.001, t + .03); s.connect(f); f.connect(g); g.connect(bus.music); s.start(t); s.stop(t + .03);
  }
  function music() {
    if (ctx.state !== 'running') return;
    if (next < ctx.currentTime) next = ctx.currentTime;
    const bass = [55,55,65.4,49], arp = [220,277,330,440,330,277];
    while (next < ctx.currentTime + .3) {
      if (step % 4 === 0) tone(120, 40, .15, .5, 'sine', next);
      if (step % 2 === 1) hat(next);
      const b = bass[Math.floor(step / 16) % 4];
      if (step % 2 === 0) tone(b, b, .2, .22, 'sawtooth', next);
      const a = arp[step % arp.length] * b / 55;
      tone(a, a, .12, .06, 'triangle', next);
      next += .15; step++;
    }
  }
  return { init, volumes, shot, fx, bank };
})();

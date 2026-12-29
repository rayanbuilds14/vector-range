// Training modes and score keeping. To add a mode, add one entry to LIST.
VR.modes = (() => {
  const base = { spreadX:11, minY:1.2, maxY:5.5, nearZ:-10, farZ:-24, speed:1, move:'static' };
  const LIST = {
    flick:    { name:'Flick', info:'Snap to targets at random spots.', count:1, t:{ size:1, color:0x36e0ff, life:2.5 } },
    tracking: { name:'Tracking', info:'Hold fire and stay on the target until it breaks.', count:1, track:true, t:{ hp:1, size:1.4, color:0x2fd39a, move:'random', nearZ:-12, farZ:-18 } },
    reaction: { name:'Reaction', info:'Wait, then hit it as soon as it appears.', count:1, delay:[.8,3], t:{ size:1.3, color:0xffcc4d, life:1.5, spreadX:7 } },
    precision:{ name:'Precision', info:'Small, distant targets.', count:2, t:{ size:.4, color:0xff3d9a, nearZ:-18, farZ:-36 } },
    multi:    { name:'Multi-Target', info:'Clear many moving targets, near and far.', count:5, t:{ size:.9, color:0x9b7bff, move:'strafe', spreadX:18, maxY:7, nearZ:-9, farZ:-40 } },
    // robots on the platform behind the start, see npcs.js
    npc:      { name:'NPC Training', info:'Walking, crouching robots on the platform. One headshot drops them.', npc:true, t:{ color:0xff9b54 } }
  };
  const S = { LIST, active:null, stats:null };
  const fresh = () => ({ score:0, shots:0, hits:0, kills:0, escaped:0, reacts:[], heads:0, time:0, onTime:0, fireTime:0 });
  S.stats = fresh();
  const accuracy = st => st.fireTime ? st.onTime / st.fireTime * 100 : st.shots ? st.hits / st.shots * 100 : 100;
  const avg = a => a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length) : null;
  let wait = 0;
  function start(id) {
    VR.targets.clear(); S.active = id; S.stats = fresh(); S.left = VR.cfg.duration; wait = id ? .6 : 0;
    VR.npcs.show(!id || !!LIST[id].npc);
    if (!id) practice();
  }
  // free range shown when no timed mode is running
  function practice() {
    for (let i = 0; i < 6; i++) VR.targets.spawn(Object.assign({}, base, { size:1, color:0x36e0ff, move:['static','static','strafe','strafe','jump','random'][i], nearZ:-9 - i*5, farZ:-12 - i*5 }));
  }
  function update(dt) {
    VR.targets.update(dt, () => { S.stats.escaped++; });
    VR.npcs.update(dt); S.stats.time += dt;
    const m = LIST[S.active];
    if (!m) { if (VR.targets.list.length < 6) { wait -= dt; if (wait <= 0) { VR.targets.spawn(Object.assign({}, base, { size:1, color:0x36e0ff, move:'strafe' })); wait = 1; } } return; }
    S.left -= dt;
    if (S.left <= 0) return finish();
    if (m.npc) return;
    const want = m.count === 1 ? 1 : Math.max(1, Math.round(m.count * VR.cfg.tCount / 3));
    if (m.delay) {
      // pick a fresh random pause each time the range becomes empty
      if (VR.targets.list.length) { wait = -1; return; }
      if (wait < 0) wait = (m.delay[0] + Math.random() * (m.delay[1] - m.delay[0])) / VR.cfg.tRate;
    }
    wait -= dt;
    if (VR.targets.list.length < want && wait <= 0) {
      VR.targets.spawn(Object.assign({}, base, m.t));
      wait = .15 / VR.cfg.tRate;
    }
  }
  function hit(t) {
    const st = S.stats; st.hits++;
    if (--t.hp > 0) return VR.audio.fx('hit');
    st.kills++; st.reacts.push(t.age * 1000);
    st.score += Math.round(100 / Math.max(.4, t.size) + Math.max(0, 1.5 - t.age) * 80);
    VR.audio.fx('kill'); VR.targets.remove(t, true);
  }
  // NPCs count in the free range and in their own mode. result comes from VR.npcs.hurt()
  function person(npc, result) {
    const st = S.stats; st.hits++;
    if (result === 'hit') return VR.audio.fx('hit');
    const head = result === 'head'; st.kills++; if (head) st.heads++; st.reacts.push(npc.age * 1000);
    st.score += Math.round((head ? 150 : 60) + Math.max(0, 3 - npc.age) * 30); VR.audio.fx(head ? 'head' : 'kill');
  }
  // Tracking targets have health in seconds of steady hits. The score comes from time on target, not from kills.
  function damage(t, amount) {
    t.hp -= amount;
    if (t.hp > 1e-6) { VR.orb.hurt(t.mesh, 1 - t.hp / t.maxHp); return VR.audio.fx('hit'); }
    S.stats.kills++; VR.audio.fx('kill'); VR.targets.remove(t, true);
  }
  function finish() {
    const st = S.stats, id = S.active;
    if (id && st.time > 1) {
      VR.cfg.history.unshift({ mode:LIST[id].name, date:new Date().toLocaleDateString(), score:Math.round(st.score), acc:Math.round(accuracy(st)), hits:st.hits, misses:st.shots - st.hits, kills:st.kills, react:id === 'tracking' ? null : avg(st.reacts), secs:Math.round(st.time) });
      VR.cfg.history.length = Math.min(VR.cfg.history.length, 50); VR.save();
    }
    VR.targets.clear(); VR.npcs.show(false); S.active = null;
    VR.ui.results();
  }
  return Object.assign(S, { start, update, hit, person, damage, finish, accuracy, avg });
})();

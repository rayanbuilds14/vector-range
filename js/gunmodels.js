// The six weapon models. Each returns the body plus the parts that move.
// Numbers are [forward, up] in metres, measured from the top of the pistol grip.
VR.gunmodels = (() => {
  const K = VR.gunkit;
  const G = () => new THREE.Group();
  function grip(body, m, o = {}) {
    K.profile(body, [[-.038,.004],[.028,.004],[.022,-.02],[.004,-.105],[-.004,-.116],[-.062,-.112],[-.066,-.098],[-.046,-.026],[-.054,-.004]], .038, o.mat || m.polymer, { bevel:.011 });
    K.profile(body, [[-.034,-.022],[.008,-.022],[-.008,-.096],[-.05,-.096]], .043, m.rubber, { bevel:.006 });
    K.box(body, m.black, .042, .008, .07, 0, -.116, -.033);
    for (const s of [-1, 1]) { K.screw(body, m, s * .0225, -.038, -.014, .005); K.screw(body, m, s * .0225, -.08, -.03, .005); }
  }
  function trigger(body, m, mat) {
    K.profile(body, [[.02,0],[.096,0],[.096,-.04],[.084,-.052],[.026,-.052],[.008,-.038]], .016, mat || m.black, { holes:[[[.028,-.006],[.085,-.006],[.085,-.036],[.078,-.043],[.031,-.043],[.022,-.033]]], bevel:.003 });
    K.profile(body, [[.044,.002],[.056,.002],[.052,-.018],[.059,-.034],[.052,-.035],[.043,-.018]], .008, m.steel, { bevel:.002 });
  }
  const pins = (body, m, x, list) => list.forEach(([f, y, r]) => { for (const s of [-1, 1]) K.screw(body, m, s * x, y, f, r); });
  // open reflex sight; returns the height of the aim point
  function optic(body, m, f, y) {
    K.box(body, m.black, .034, .012, .075, 0, y + .006, f);
    K.box(body, m.gunmetal, .044, .016, .06, 0, y + .018, f);
    const cy = y + .052, ring = (dz, r, t, mat) => K.place(new THREE.TorusGeometry(r, t, 10, 8), mat, body, 0, cy, -f + dz, 0, 0, Math.PI / 8);
    ring(0, .03, .0045, m.gunmetal); ring(.012, .03, .0025, m.black); ring(-.012, .03, .0025, m.black);
    K.place(new THREE.CircleGeometry(.028, 8), m.glass, body, 0, cy, -f, 0, 0, Math.PI / 8);
    K.place(new THREE.SphereGeometry(.0018, 8, 6), m.glow, body, 0, cy, -f);
    K.box(body, m.accent, .008, .01, .02, -.025, y + .018, f - .012);
    pins(body, m, .023, [[f + .016, y + .018, .004]]);
    return cy;
  }
  // curved box magazine with witness ribs
  function magazine(m, f, len, curve, mat) {
    const g = G(), pts = [], back = [];
    for (let i = 0; i <= 6; i++) { const u = i / 6, x = f + curve * u * u, y = -len * u; pts.push([x + .03, y]); back.unshift([x - .03, y - curve * u * .25]); }
    K.profile(g, pts.concat(back), .03, mat || m.gunmetal, { edge:m.edge, bevel:.006 });
    for (let i = 1; i < 5; i++) { const u = i / 5.5; K.box(g, m.black, .034, .007, .045, 0, -len * u - curve * u * .12, f + curve * u * u); }
    K.profile(g, [[f+curve-.037,-len-curve*.25],[f+curve+.036,-len],[f+curve+.032,-len-.02],[f+curve-.038,-len-curve*.25-.02]], .038, m.polymer);
    K.box(g, m.accent, .04, .006, .05, 0, -len - curve * .12 - .012, f + curve);
    return g;
  }

  const build = {
    pistol(m) {
      const body = G(), slide = G(), mag = G();
      grip(body, m); trigger(body, m, m.polymer);
      K.profile(body, [[-.052,.028],[.215,.028],[.215,.006],[.2,-.014],[.1,-.014],[.09,0],[.018,0],[-.038,.004],[-.062,.014]], .04, m.polymer, { bevel:.008 });
      for (let f = .13; f < .2; f += .016) K.box(body, m.black, .043, .006, .008, 0, -.012, f);
      K.box(body, m.steel, .046, .008, .034, 0, .012, .028); pins(body, m, .021, [[.085,.014,.005],[-.02,.014,.0045]]);
      K.muzzle(body, m.steel, .2, .248, .013, 0, .05);
      K.profile(slide, [[-.05,.03],[.225,.03],[.225,.056],[.205,.078],[-.038,.078],[-.05,.066]], .044, m.gunmetal, { edge:m.edge, bevel:.009, holes:[[[.14,.044],[.19,.044],[.198,.058],[.148,.058]]] });
      K.tube(slide, m.accent, .1, .2, .011, 0, .051);
      for (let i = 0; i < 6; i++) K.profile(slide, [[-.036+i*.011,.038],[-.031+i*.011,.038],[-.02+i*.011,.072],[-.025+i*.011,.072]], .047, m.black, { bevel:.001 });
      K.box(slide, m.black, .046, .02, .045, 0, .062, .07); K.box(slide, m.steel, .047, .008, .03, 0, .062, .07);
      for (const s of [-1, 1]) { K.box(slide, m.accent, .003, .006, .1, s * .022, .037, .12); K.box(slide, m.black, .009, .016, .016, s * .009, .085, -.028); K.place(new THREE.SphereGeometry(.0022, 8, 6), m.glow, slide, s * .009, .087, .02); }
      K.box(slide, m.black, .006, .016, .012, 0, .085, .2); K.place(new THREE.SphereGeometry(.0024, 8, 6), m.glow, slide, 0, .089, -.194);
      K.profile(mag, [[-.052,-.11],[-.004,-.112],[-.006,-.132],[-.06,-.13]], .04, m.gunmetal, { edge:m.edge });
      K.box(mag, m.accent, .043, .006, .05, 0, -.128, -.032);
      return { body, slide, mag, travel:.05, muzzle:[.255,.05], sight:.09, right:[0,-.035,.02], left:[-.012,-.062,.012], length:.3 };
    },
    rifle(m) {
      const body = G(), slide = G();
      grip(body, m); trigger(body, m);
      // lower and upper receiver
      K.profile(body, [[-.07,0],[.2,0],[.2,-.014],[.118,-.02],[.108,0],[.02,0],[-.02,.004],[-.07,.02]], .046, m.gunmetal, { edge:m.edge });
      K.profile(body, [[.105,.004],[.19,.004],[.198,-.052],[.11,-.048]], .048, m.gunmetal, { edge:m.edge });
      K.profile(body, [[-.078,.018],[-.078,.072],[-.055,.088],[.2,.088],[.22,.07],[.22,.012],[.19,0],[-.05,0]], .052, m.gunmetal, { edge:m.edge, bevel:.009 });
      K.box(body, m.black, .054, .026, .085, 0, .048, .11);
      K.box(body, m.brass, .056, .012, .045, 0, .048, .1); K.box(body, m.accent, .056, .004, .2, 0, .022, .07);
      K.tube(body, m.steel, -.055, -.035, .012, .026, .05);
      pins(body, m, .027, [[-.045,.012,.007],[.18,.018,.007],[.03,.016,.005],[.14,-.03,.0055]]);
      // vented handguard around the barrel
      const vents = []; for (let i = 0; i < 5; i++) { const f = .245 + i * .047; vents.push([[f,.03],[f+.028,.03],[f+.038,.052],[f+.01,.052]]); }
      K.profile(body, [[.22,.012],[.47,.02],[.495,.04],[.495,.072],[.48,.084],[.22,.084]], .056, m.polymer, { holes:vents, bevel:.011 });
      K.tube(body, m.black, .22, .5, .015, 0, .046);
      for (const s of [-1, 1]) { K.box(body, m.accent, .003, .007, .2, s * .029, .068, .35); K.screw(body, m, s * .029, .022, .24); K.screw(body, m, s * .029, .03, .465); }
      K.rail(body, m, -.065, .48, .09);
      // barrel, gas block, compensator
      K.tube(body, m.steel, .49, .56, .012, 0, .046);
      K.box(body, m.gunmetal, .034, .04, .03, 0, .052, .515);
      K.muzzle(body, m.gunmetal, .555, .635, .021, 0, .046);
      for (const f of [.572,.592,.612]) K.box(body, m.black, .045, .012, .008, 0, .046, f);
      K.profile(body, [[.3,.012],[.4,.012],[.39,-.006],[.31,-.006]], .03, m.rubber);
      // stock
      K.tube(body, m.black, -.16, -.075, .018, 0, .052);
      K.profile(body, [[-.13,.076],[-.3,.076],[-.325,.06],[-.325,-.06],[-.29,-.068],[-.19,.012],[-.13,.026]], .046, m.polymer, { holes:[[[-.215,.038],[-.295,.038],[-.295,-.022],[-.27,-.022]]], bevel:.012 });
      K.box(body, m.rubber, .052, .14, .022, 0, .006, -.335);
      K.box(body, m.accent, .049, .006, .09, 0, .064, -.23);
      // charging handle and bolt release
      K.box(slide, m.steel, .072, .014, .018, 0, .078, -.052); K.box(slide, m.steel, .014, .016, .03, -.032, .05, .075);
      const sight = optic(body, m, .06, .097);
      K.box(body, m.black, .02, .022, .016, 0, .11, .455); K.box(body, m.glow, .003, .012, .003, 0, .128, .455);
      return { body, slide, mag:magazine(m, .152, .15, .045), travel:.045, muzzle:[.65,.046], sight, right:[0,-.035,.02], left:[0,.008,-.335], length:.65 };
    },
    smg(m) {
      const body = G(), slide = G();
      grip(body, m); trigger(body, m);
      K.profile(body, [[-.085,0],[.25,0],[.285,.022],[.285,.075],[.265,.092],[-.06,.092],[-.085,.07]], .058, m.polymer, { edge:m.edge, bevel:.013 });
      K.profile(body, [[-.07,.048],[.2,.048],[.24,.064],[.2,.083],[-.06,.083]], .062, m.gunmetal, { edge:m.edge });
      K.box(body, m.accent, .064, .005, .24, 0, .044, .06);
      for (let i = 0; i < 4; i++) K.profile(body, [[.185+i*.022,.008],[.195+i*.022,.008],[.207+i*.022,.036],[.197+i*.022,.036]], .061, m.black, { bevel:.001 });
      pins(body, m, .03, [[-.055,.02,.007],[.02,.02,.005],[.15,.02,.007],[.262,.06,.005]]);
      K.rail(body, m, -.05, .25, .094);
      K.tube(body, m.black, .28, .42, .027, 0, .045, 32);
      for (const f of [.3,.325,.35,.375,.4]) K.tube(body, m.gunmetal, f, f + .012, .0295, 0, .045, 32);
      K.muzzle(body, m.steel, .42, .445, .018, 0, .045);
      K.profile(body, [[.19,.002],[.235,.002],[.245,-.085],[.215,-.092]], .034, m.rubber, { bevel:.01 });
      for (const y of [.07, .012]) K.tube(body, m.steel, -.26, -.085, .007, 0, y);
      K.profile(body, [[-.25,.085],[-.285,.085],[-.285,-.045],[-.262,-.045],[-.25,0]], .044, m.rubber, { bevel:.01 });
      K.box(slide, m.steel, .08, .013, .016, 0, .062, .13);
      const sight = optic(body, m, .045, .101);
      return { body, slide, mag:magazine(m, .12, .21, .018, m.black), travel:.04, muzzle:[.455,.045], sight, right:[0,-.035,.02], left:[0,-.04,-.22], leftVertical:true, length:.45 };
    },
    shotgun(m) {
      const body = G(), pump = G(), mag = G();
      grip(body, m, { mat:m.tan }); trigger(body, m);
      K.profile(body, [[-.08,0],[.2,0],[.22,.02],[.22,.08],[.19,.096],[-.045,.096],[-.08,.06]], .058, m.gunmetal, { edge:m.edge, bevel:.012 });
      K.box(body, m.black, .06, .03, .1, 0, .052, .09); K.box(body, m.accent, .062, .005, .22, 0, .019, .07);
      pins(body, m, .03, [[-.055,.025,.007],[.19,.03,.007],[.03,.078,.005],[.16,.078,.005]]);
      K.muzzle(body, m.gunmetal, .21, .58, .021, 0, .068); K.tube(body, m.steel, .21, .53, .017, 0, .024);
      K.tube(body, m.accent, .53, .552, .022, 0, .024);
      K.box(body, m.black, .026, .075, .026, 0, .048, .5);
      K.rail(body, m, -.03, .19, .1);
      K.profile(body, [[.22,.092],[.44,.092],[.44,.097],[.22,.097]], .02, m.black);
      for (let f = .235; f < .43; f += .03) K.box(body, m.gunmetal, .03, .006, .018, 0, .095, f);
      K.box(body, m.steel, .008, .02, .01, 0, .098, .555); K.place(new THREE.SphereGeometry(.005, 10, 8), m.glow, body, 0, .112, -.555);
      for (let i = 0; i < 4; i++) { const f = -.025 + i * .045; K.tube(body, m.accent, f - .014, f + .014, .0001, -.04, .05); K.place(new THREE.CylinderGeometry(.011, .011, .055, 14), m.accent, body, -.043, .052, -f); K.place(new THREE.CylinderGeometry(.0118, .0118, .016, 14), m.brass, body, -.043, .02, -f); }
      K.box(body, m.black, .014, .02, .19, -.031, .04, .042);
      K.profile(body, [[-.07,.07],[-.3,.048],[-.33,.03],[-.33,-.085],[-.29,-.092],[-.14,-.022],[-.07,0]], .048, m.tan, { bevel:.015 });
      K.box(body, m.rubber, .052, .12, .024, 0, -.028, -.34);
      K.profile(pump, [[.27,-.002],[.44,-.002],[.455,.014],[.455,.046],[.27,.046]], .066, m.tan, { bevel:.015 });
      for (let f = .29; f < .44; f += .026) K.box(pump, m.rubber, .07, .034, .012, 0, .022, f);
      return { body, pump, mag, travel:.085, muzzle:[.595,.068], sight:.115, right:[0,-.035,.02], left:[0,.0,-.36], length:.55 };
    },
    sniper(m) {
      const body = G(), slide = G();
      grip(body, m); trigger(body, m);
      K.profile(body, [[-.09,0],[.2,0],[.36,.012],[.37,.05],[.22,.072],[-.09,.072]], .056, m.polymer, { edge:m.edge, bevel:.013 });
      K.profile(body, [[-.075,.04],[.21,.04],[.21,.084],[-.075,.084]], .044, m.gunmetal, { edge:m.edge, bevel:.014 });
      K.box(body, m.accent, .058, .006, .3, 0, .026, .11);
      pins(body, m, .029, [[-.05,.015,.007],[.17,.015,.007],[.3,.03,.006]]);
      K.tube(body, m.gunmetal, .21, .34, .022, 0, .062); K.tube(body, m.steel, .34, .72, .0135, 0, .062);
      for (const s of [-1, 1]) K.box(body, m.black, .004, .004, .34, s * .013, .062, .53);
      K.muzzle(body, m.gunmetal, .72, .81, .025, 0, .062);
      for (const f of [.74,.765,.79]) K.box(body, m.black, .054, .02, .01, 0, .062, f);
      // scope
      K.rail(body, m, -.05, .19, .088);
      K.turned(body, m.black, [[-.085,.026],[-.08,.031],[-.04,.031],[-.025,.02],[.12,.02],[.16,.036],[.23,.037],[.232,.031],[.21,.029]], 0, .15, 32);
      K.place(new THREE.CircleGeometry(.03, 32), m.glass, body, 0, .15, -.222);
      for (const f of [-.072,-.05]) K.tube(body, m.gunmetal, f, f + .008, .0325, 0, .15, 32);
      for (const f of [-.005,.1]) { K.tube(body, m.gunmetal, f, f + .024, .025, 0, .15, 32); K.box(body, m.gunmetal, .022, .038, .024, 0, .116, f + .012); }
      K.place(new THREE.CylinderGeometry(.014, .016, .026, 20), m.gunmetal, body, 0, .178, -.05);
      K.place(new THREE.CylinderGeometry(.014, .016, .026, 20), m.accent, body, -.028, .15, -.05, 0, 0, Math.PI / 2);
      // folded bipod
      for (const s of [-1, 1]) { K.tube(body, m.steel, .25, .47, .006, s * .022, .018); K.tube(body, m.rubber, .46, .49, .009, s * .022, .018); }
      // skeleton stock with cheek rest
      K.profile(body, [[-.09,.07],[-.34,.07],[-.36,.05],[-.36,-.08],[-.32,-.088],[-.2,-.012],[-.09,0]], .046, m.polymer, { holes:[[[-.16,.04],[-.33,.04],[-.33,-.045],[-.3,-.05],[-.19,.012]]], bevel:.012 });
      K.box(body, m.rubber, .054, .022, .12, 0, .082, -.22); K.box(body, m.rubber, .052, .16, .024, 0, -.012, -.37);
      // bolt handle
      K.place(new THREE.CylinderGeometry(.006, .006, .055, 12), m.steel, slide, -.045, .052, .035, 0, 0, 1.15);
      K.place(new THREE.SphereGeometry(.014, 16, 12), m.black, slide, -.072, .04, .035);
      K.tube(slide, m.steel, -.1, -.072, .014, 0, .064);
      return { body, slide, mag:magazine(m, .13, .085, .004), travel:.075, muzzle:[.83,.062], sight:.15, right:[0,-.035,.02], left:[0,.008,-.3], length:.9 };
    },
    heavy(m) {
      const body = G(), mag = G(), spin = G();
      grip(body, m); trigger(body, m);
      K.profile(body, [[-.11,-.01],[.24,-.01],[.29,.02],[.29,.095],[.25,.12],[-.075,.12],[-.11,.08]], .082, m.gunmetal, { edge:m.edge, bevel:.018 });
      K.box(body, m.accent, .086, .03, .2, 0, .045, .08);
      for (let i = 0; i < 6; i++) K.box(body, m.black, .088, .022, .012, 0, .045, .005 + i * .03);
      pins(body, m, .042, [[-.08,.01,.009],[-.08,.09,.009],[.23,.01,.009],[.25,.09,.009]]);
      // carry handle
      K.profile(body, [[-.02,.118],[.012,.165],[.17,.165],[.2,.118],[.172,.118],[.155,.142],[.028,.142],[.008,.118]], .026, m.black, { edge:m.edge });
      K.box(body, m.rubber, .033, .03, .1, 0, .154, .09);
      // rotating barrel cluster
      spin.position.set(0, .04, 0);
      for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; K.muzzle(spin, m.steel, .28, .65, .012, Math.cos(a) * .033, Math.sin(a) * .033); }
      K.tube(spin, m.black, .28, .62, .012, 0, 0);
      for (const f of [.3,.45,.6]) K.tube(spin, m.gunmetal, f, f + .025, .05, 0, 0, 32);
      K.tube(body, m.black, .27, .31, .056, 0, .04, 32);
      // ammo drum and feed chute
      for (const [r, f0, f1, mat] of [[.078,.06,.2,m.polymer],[.084,.075,.095,m.gunmetal],[.084,.165,.185,m.gunmetal],[.035,.2,.212,m.accent]]) K.tube(mag, mat, f0, f1, r, -.055, -.08, 36);
      for (let i = 0; i < 6; i++) K.place(new THREE.CylinderGeometry(.007, .007, .05, 10), m.brass, mag, -.055, .0 + i * .009, -(.08 + i * .002), Math.PI / 2);
      K.profile(body, [[-.3,.08],[-.11,.095],[-.11,.02],[-.2,.0],[-.3,-.03]], .06, m.polymer, { bevel:.018 });
      return { body, mag, spin, travel:0, muzzle:[.68,.04], sight:.175, right:[0,-.035,.02], left:[0,-.055,-.25], leftVertical:true, length:.7 };
    }
  };

  function create(id, color) {
    const m = K.materials(color), d = build[id](m), root = G();
    const out = Object.assign(d, { root });
    for (const k of ['body','slide','mag','pump','spin']) if (d[k]) { K.bake(d[k]); root.add(d[k]); }
    const right = K.hand(m, 1); right.position.set(...d.right); K.bake(right); root.add(right);
    const left = id === 'pistol' ? K.hand(m, -1) : d.leftVertical ? K.hand(m, 1) : K.hand(m, -1, true);
    left.position.set(...d.left);
    if (d.leftVertical) left.position.set(d.left[0], d.left[1], d.left[2]);
    K.bake(left); (d.pump || left.parent || root).add(left);
    out.leftHand = left; out.leftHome = left.position.clone();
    return out;
  }
  return { create };
})();

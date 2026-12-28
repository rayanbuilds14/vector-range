// The six weapon models. Each returns the body plus the parts that move.
// Numbers are [forward, up] in metres, measured from the top of the pistol grip.
VR.gunmodels = (() => {
  const K = VR.gunkit;
  const G = () => new THREE.Group();
  const both = fn => { fn(-1); fn(1); };
  // the same thin panel on the left and right side, centred half metres from the middle
  const plates = (p, mat, pts, half, t = .004, o = {}) => both(s => K.profile(p, pts, t, mat, Object.assign({ x:s * half, bevel:.0014 }, o)));
  const rect = (f0, f1, y0, y1) => [[f0, y0], [f1, y0], [f1, y1], [f0, y1]];
  // rows of slanted cuts or ribs
  const slats = (p, mat, n, f, y0, y1, step, w, width, lean = .01, o = {}) => { for (let i = 0; i < n; i++) K.profile(p, [[f+i*step, y0], [f+i*step+w, y0], [f+i*step+w+lean, y1], [f+i*step+lean, y1]], width, mat, Object.assign({ bevel:.001, round:.0015 }, o)); };
  const pins = (p, m, x, list) => list.forEach(([f, y, r]) => both(s => {
    K.place(new THREE.CylinderGeometry(r, r * 1.08, .003, 18), m.steel, p, s * x, y, -f, 0, 0, Math.PI / 2);
    K.place(new THREE.CylinderGeometry(r * .5, r * .5, .0034, 6), m.black, p, s * x, y, -f, 0, 0, Math.PI / 2);
  }));
  // narrower towards the top and bottom, so sides are sculpted instead of flat slabs
  const taper = (mid, reach, k) => (f, y) => 1 - k * Math.min(1, Math.pow(Math.abs(y - mid) / reach, 2));
  // window frame facing the shooter
  function frame(p, mat, w, h, t, len, y, f, r = .006) {
    const q = (a, b) => [[-a, -b], [a, -b], [a, b], [-a, b]], s = K.path(q(w/2, h/2), new THREE.Shape(), r); s.holes.push(K.path(q(w/2 - t, h/2 - t), new THREE.Path(), r * .7));
    let g = new THREE.ExtrudeGeometry(s, { depth:len - .002, bevelEnabled:true, bevelThickness:.001, bevelSize:.001, bevelOffset:-.001, bevelSegments:1, curveSegments:5 }); if (g.index) g = g.toNonIndexed();
    return K.place(K.crease(g), mat, p, 0, y, -f - len / 2);
  }

  function grip(body, m, o = {}) {
    const swell = (f, y) => 1 - .1 * Math.pow(Math.min(1, Math.abs(y + .06) / .06), 2);
    K.profile(body, [[-.04,.008],[.031,.008],[.0225,-.02],[.0165,-.048],[.003,-.104],[-.006,-.117],[-.06,-.114],[-.067,-.1],[-.055,-.056],[-.046,-.028],[-.06,-.004]], .04, o.mat || m.polymer, { bevel:.013, round:.012, shape:swell });
    plates(body, m.rubber, [[-.037,-.026],[.01,-.026],[-.008,-.099],[-.055,-.099],[-.045,-.056]], .0188, .004, { round:.007 });
    K.profile(body, [[-.066,-.111],[.001,-.113],[-.003,-.123],[-.067,-.121]], .041, m.black, { bevel:.003 });
    pins(body, m, .021, [[-.045,-.106,.003]]);
  }
  function trigger(body, m, mat) {
    K.profile(body, [[.016,.004],[.1,.004],[.098,-.04],[.084,-.054],[.028,-.054],[.012,-.046]], .015, mat || m.shell, { round:.01, bevel:.004, holes:[[[.027,-.005],[.088,-.005],[.087,-.036],[.079,-.0445],[.032,-.0445],[.024,-.036]]] });
    K.profile(body, [[.044,.002],[.057,.002],[.052,-.014],[.0555,-.031],[.05,-.033],[.0425,-.016]], .007, m.accent, { bevel:.002, round:.006 });
  }
  // open reflex sight; returns the height of the aim point
  function optic(body, m, f, y) {
    K.profile(body, [[f-.045,y],[f+.045,y],[f+.04,y+.012],[f+.03,y+.022],[f-.036,y+.022],[f-.042,y+.012]], .034, m.black, { edge:m.gunmetal, shape:taper(y, .03, .15) });
    K.box(body, m.steel, .041, .007, .014, 0, y + .007, f - .022); K.box(body, m.steel, .041, .007, .014, 0, y + .007, f + .022);
    const cy = y + .052;
    frame(body, m.shell, .062, .06, .0055, .03, cy, f + .012, .014); frame(body, m.accent, .064, .062, .003, .004, cy, f + .026, .015);
    K.profile(body, [[f-.034,y+.018],[f+.004,y+.018],[f+.004,y+.034],[f-.028,y+.028]], .05, m.shell, { bevel:.004 });
    K.place(new THREE.PlaneGeometry(.052, .05), m.glass, body, 0, cy, -f - .014);
    K.place(new THREE.TorusGeometry(.0052, .0005, 6, 24), m.glow, body, 0, cy, -f - .012); K.place(new THREE.CircleGeometry(.0011, 10), m.glow, body, 0, cy, -f - .012);
    both(s => K.place(new THREE.CylinderGeometry(.005, .005, .004, 16), m.black, body, s * .027, y + .024, -f + .016, 0, 0, Math.PI / 2));
    return cy;
  }
  // curved box magazine with ribs, window and base pad
  function magazine(m, f, len, curve, mat, w = .029) {
    const g = G(), pts = [], back = [], mid = u => f + curve * u * u, side = [], sideB = [];
    for (let i = 0; i <= 8; i++) { const u = i / 8, y = .02 - (len + .02) * u; pts.push([mid(u) + .03, y]); back.unshift([mid(u) - .03, y - curve * u * .3]); }
    K.profile(g, pts.concat(back), w, mat || m.shell, { bevel:.006, round:.006 });
    for (let i = 1; i <= 6; i++) { const u = .22 + i / 6 * .66, y = .02 - (len + .02) * u; side.push([mid(u) + .021, y]); sideB.unshift([mid(u) + .009, y - curve * u * .06]); }
    plates(g, m.black, side.concat(sideB), w / 2, .003);
    for (let i = 0; i < 3; i++) { const u = .4 + i * .2, y = .02 - (len + .02) * u - curve * u * .2; plates(g, m.black, [[mid(u)-.024,y],[mid(u)+.002,y+.001],[mid(u)+.002,y-.005],[mid(u)-.024,y-.006]], w / 2, .003); }
    const e = f + curve, b = -len;
    K.profile(g, [[e-.036,b-curve*.3+.006],[e+.034,b+.006],[e+.037,b-.014],[e+.03,b-.02],[e-.034,b-curve*.3-.02],[e-.039,b-curve*.3-.012]], w + .007, m.polymer, { bevel:.005, round:.006 });
    plates(g, m.accent, [[e-.024,b-curve*.24-.003],[e+.02,b-.003],[e+.02,b-.009],[e-.024,b-curve*.24-.009]], (w + .007) / 2, .002);
    return g;
  }
  // slotted muzzle brake with a real bore
  function brake(body, m, f0, f1, r, y, slots = 3) {
    K.turned(body, m.shell, [[f0,r*.72],[f0+.006,r*.95],[f0+.012,r],[f1-.006,r],[f1,r*.88],[f1,r*.5],[f1-.03,r*.45]], 0, y);
    const gap = (f1 - f0 - .024) / slots;
    for (let i = 0; i < slots; i++) { const f = f0 + .018 + gap * i; K.box(body, m.black, r * 2.04, r * .62, gap * .5, 0, y, f + gap * .22); K.box(body, m.black, r * .6, r * 2.04, gap * .4, 0, y, f + gap * .22); }
  }
  const shoulder = (body, m, f, y0, y1) => { K.profile(body, [[f+.012,y0],[f+.012,y1],[f-.006,y1-.004],[f-.013,(y0+y1)/2+.02],[f-.013,(y0+y1)/2-.03],[f-.006,y0+.004]], .044, m.rubber, { bevel:.007, round:.01 }); };

  // ---- shared parts of the short carbine family ----
  const port = (p, m, f0, f1, y0, y1, w) => { K.profile(p, rect(f0, f1, y0, y1), w + .0015, m.black, { bevel:.002 }); K.profile(p, rect(f0 + .005, f1 - .005, y0 + .004, y1 - .004), w + .004, m.steel, { bevel:.002 }); };
  // squared handguard with side vents and rails on both sides and below
  function quad(p, m, f0, f1, y0, y1, w) {
    const n = Math.round((f1 - f0 - .02) / .047), step = (f1 - f0 - .02) / n, holes = [], mid = y0 + (y1 - y0) * .61, teeth = Math.floor((f1 - f0 - .02) / .0165);
    for (let i = 0; i < n; i++) holes.push(rect(f0 + .016 + i * step, f0 + .01 + (i + .8) * step, y0 + (y1 - y0) * .26, y0 + (y1 - y0) * .37));
    K.profile(p, rect(f0, f1, y0, y1), w, m.shell, { bevel:.009, round:.006, holes });
    for (let i = 0; i < teeth; i++) { const f = f0 + .013 + i * .0165; K.box(p, m.black, w + .016, .024, .0088, 0, mid, f); K.box(p, m.black, .03, .01, .0088, 0, y0 - .003, f); }
    K.box(p, m.gunmetal, w + .009, .016, f1 - f0 - .012, 0, mid, (f0 + f1) / 2);
  }
  // short solid stock on a buffer tube; f is where it meets the receiver
  function stock(p, m, f, y, w, o = {}) {
    const top = o.top || .086, low = o.low || -.066, L = o.len || .148, a = f - .032, b = f - L - .012;
    K.turned(p, m.gunmetal, [[f - L * .6, .02], [f, .02]], 0, y); K.turned(p, m.black, [[f-.026,.02],[f-.024,.029],[f-.008,.029],[f,.023]], 0, y);
    K.profile(p, [[a,top],[b+.02,top+.006],[b,top-.004],[b-.004,low],[b+.012,low-.01],[b+.042,low-.004],[b+.088,-.004],[a,.014]], w, m.polymer, { bevel:.013, round:.014 });
    plates(p, m.shell, [[a-.014,y-.01],[b+.02,y-.014],[b+.018,top-.01],[a-.014,top-.012]], w / 2 - .0015, .006, { bevel:.003, round:.008 });
    slats(p, m.black, 4, b + .024, low + .026, .02, .014, .006, w + .001, .006); shoulder(p, m, b - .012, low - .012, top + .004);
  }

  const build = {
    pistol(m) {
      const body = G(), slide = G(), mag = G();
      grip(body, m); trigger(body, m, m.polymer);
      // short, deep frame with an accessory rail
      K.profile(body, [[-.07,.022],[-.052,.032],[.172,.032],[.178,.006],[.17,-.016],[.108,-.016],[.096,.0],[.018,.004],[-.038,.002],[-.066,.008]], .043, m.polymer, { bevel:.007, round:.007 });
      slats(body, m.black, 3, .118, -.0175, -.009, .017, .008, .039, 0); plates(body, m.shell, [[.104,.0],[.166,.0],[.166,.022],[.112,.022]], .021, .003);
      plates(body, m.steel, [[.004,.014],[.05,.014],[.054,.022],[.012,.024]], .0215, .004); K.box(body, m.steel, .048, .009, .012, 0, -.024, .017);
      pins(body, m, .0218, [[.084,.012,.0035],[-.03,.014,.0035]]);
      K.muzzle(body, m.steel, .15, .198, .0145, 0, .056);
      // tall square slide
      K.profile(slide, [[-.052,.033],[.182,.033],[.186,.044],[.184,.078],[.174,.088],[-.038,.088],[-.052,.078]], .049, m.gunmetal, { bevel:.007, round:.006, shape:taper(.045, .055, .1) });
      plates(slide, m.shell, [[.052,.039],[.112,.039],[.112,.052],[.06,.052]], .0238, .003, { round:.004 });
      slats(slide, m.black, 6, -.044, .04, .077, .0095, .0045, .0492, .006); slats(slide, m.black, 4, .128, .04, .077, .0095, .0045, .0492, .006);
      K.box(slide, m.black, .03, .006, .05, .01, .087, .072); K.box(slide, m.steel, .024, .006, .042, .011, .0875, .072);
      K.box(slide, m.black, .036, .007, .02, 0, .0905, -.028); both(s => { K.box(slide, m.black, .01, .012, .012, s * .0095, .097, -.03); K.place(new THREE.SphereGeometry(.0018, 8, 6), m.glow, slide, s * .0095, .0985, .0365); });
      K.profile(slide, [[.154,.086],[.174,.086],[.168,.103],[.162,.103]], .006, m.black, { bevel:.001 }); K.place(new THREE.SphereGeometry(.002, 8, 6), m.glow, slide, 0, .0985, -.16);
      K.profile(mag, [[-.069,-.118],[-.0,-.121],[-.002,-.138],[-.012,-.143],[-.066,-.139]], .042, m.shell, { bevel:.005 });
      return { body, slide, mag, travel:.04, muzzle:[.205,.056], sight:.1, hold:'pistolSupport', left:[0,0,0], length:.3 };
    },
    rifle(m) {
      const body = G(), slide = G();
      grip(body, m); trigger(body, m);
      K.profile(body, [[-.074,.012],[-.058,-.002],[.02,.002],[.094,.002],[.1,-.052],[.108,-.06],[.196,-.056],[.202,-.046],[.202,.026],[-.068,.03]], .054, m.shell, { bevel:.007, round:.007 });
      slats(body, m.black, 5, .114, -.046, -.004, .016, .007, .0555, .004);
      K.profile(body, [[-.082,.02],[-.082,.072],[-.062,.095],[.206,.095],[.212,.02]], .062, m.gunmetal, { bevel:.009, round:.008, shape:taper(.05, .05, .2) });
      port(body, m, .07, .15, .042, .072, .058); K.profile(body, [[.156,.04],[.176,.046],[.176,.066],[.156,.074]], .066, m.shell, { bevel:.003 });
      K.turned(body, m.black, [[-.05,.004],[-.048,.0125],[-.024,.0125],[-.018,.007]], .033, .058);
      plates(body, m.steel, [[.012,.01],[.04,.01],[.044,.02],[.012,.02]], .0275, .005); pins(body, m, .0272, [[-.05,.008,.006],[.09,.014,.005],[.19,.012,.006]]);
      quad(body, m, .212, .42, -.002, .096, .064); K.rail(body, m, -.07, .415, .098, .03);
      K.tube(body, m.steel, .4, .47, .0145, 0, .05); K.profile(body, rect(.424,.448,.03,.078), .04, m.gunmetal, { bevel:.004 }); brake(body, m, .445, .535, .026, .05);
      stock(body, m, -.08, .054, .058);
      K.profile(slide, [[-.082,.08],[-.06,.08],[-.06,.094],[-.082,.096]], .076, m.black, { bevel:.003 });
      return { body, slide, mag:magazine(m, .154, .165, .036, m.black, .038), travel:.04, muzzle:[.545,.05], sight:optic(body, m, .06, .107), hold:'support', hw:.034, left:[0,.012,-.32], length:.55 };
    },
    smg(m) {
      const body = G(), slide = G();
      grip(body, m); trigger(body, m);
      // stubby one-piece receiver
      K.profile(body, [[-.09,.012],[-.07,-.002],[.086,.0],[.09,-.04],[.098,-.046],[.15,-.044],[.156,0],[.27,.0],[.284,.014],[.284,.08],[.27,.096],[-.07,.096],[-.09,.078]], .06, m.shell, { bevel:.01, round:.009, shape:taper(.045, .055, .14) });
      plates(body, m.gunmetal, [[-.076,.036],[.15,.036],[.166,.05],[.268,.05],[.268,.084],[-.076,.084]], .0272, .006, { bevel:.0025, round:.006 });
      slats(body, m.black, 5, .178, .012, .038, .018, .008, .0605, .006); port(body, m, .07, .138, .05, .076, .0665);
      plates(body, m.steel, [[.008,.014],[.034,.014],[.038,.023],[.008,.023]], .0295, .005); pins(body, m, .0296, [[-.068,.02,.005],[.092,.018,.004],[.152,.018,.004]]);
      K.rail(body, m, -.07, .27, .098, .03);
      // fat short barrel shroud
      K.turned(body, m.black, [[.278,.024],[.281,.031],[.288,.033],[.36,.033],[.367,.03],[.368,.014],[.34,.013]], 0, .05, 40);
      for (let i = 0; i < 4; i++) K.turned(body, m.gunmetal, [[.294+i*.017,.0325],[.296+i*.017,.035],[.304+i*.017,.035],[.306+i*.017,.0325]], 0, .05, 40);
      // foregrip
      K.profile(body, [[.186,.004],[.262,.004],[.256,-.024],[.255,-.088],[.246,-.1],[.204,-.1],[.196,-.088],[.2,-.03]], .037, m.polymer, { bevel:.012, round:.012 });
      plates(body, m.rubber, [[.206,-.028],[.248,-.028],[.247,-.088],[.204,-.088]], .0173, .004, { round:.007 });
      stock(body, m, -.086, .056, .052, { len:.125, low:-.04 });
      K.profile(slide, rect(.16,.178,.06,.072), .084, m.steel, { bevel:.004 });
      return { body, slide, mag:magazine(m, .121, .19, .01, m.black, .034), travel:.035, muzzle:[.378,.05], sight:optic(body, m, .03, .107), hold:'foregrip', left:[0,.0,-.2325], length:.45 };
    },
    shotgun(m) {
      const body = G(), pump = G(), mag = G();
      grip(body, m); trigger(body, m);
      K.profile(body, [[-.086,.004],[-.066,-.006],[.186,-.006],[.2,.008],[.2,.09],[.186,.102],[-.066,.102],[-.086,.084]], .064, m.gunmetal, { bevel:.01, round:.01, shape:taper(.045, .06, .14) });
      plates(body, m.shell, [[-.07,.004],[.186,.004],[.186,.032],[-.07,.032]], .0296, .005, { round:.006 }); port(body, m, .05, .15, .044, .078, .061);
      K.box(body, m.black, .04, .006, .09, 0, -.007, .14); pins(body, m, .032, [[-.052,.018,.006],[.17,.018,.006],[.014,.086,.004],[.172,.086,.004]]);
      // thick barrel, vented heat shield, magazine tube
      K.turned(body, m.shell, [[.19,.0245],[.43,.0245],[.432,.029],[.474,.029],[.477,.026],[.477,.0165],[.43,.0155]], 0, .072, 36); for (let i = 0; i < 3; i++) K.box(body, m.black, .06, .016, .006, 0, .072, .441 + i * .0115);
      K.profile(body, rect(.2,.418,.078,.105), .046, m.gunmetal, { bevel:.007, round:.006 }); slats(body, m.black, 6, .218, .084, .097, .032, .018, .0468, .004, { round:.004 });
      K.turned(body, m.steel, [[.19,.0195],[.41,.0195]], 0, .024); K.turned(body, m.black, [[.402,.0195],[.404,.025],[.43,.025],[.436,.02],[.438,.008]], 0, .024); K.profile(body, rect(.392,.412,.006,.092), .038, m.shell, { bevel:.004 });
      K.rail(body, m, -.07, .4, .104, .03);
      // spare shells on the left side
      K.profile(body, rect(-.05,.15,.03,.06), .014, m.polymer, { x:-.037, bevel:.003 });
      for (let i = 0; i < 5; i++) { const f = -.034 + i * .042, at = (r0, r1, h, mat, y) => K.place(new THREE.CylinderGeometry(r0, r1, h, 20), mat, body, -.05, y, -f); at(.0112, .0112, .052, m.black, .055); at(.0098, .0112, .003, m.black, .0825); at(.0119, .0119, .015, m.steel, .022); at(.0128, .0128, .003, m.steel, .0135); K.box(body, m.polymer, .027, .014, .027, -.05, .045, f); }
      stock(body, m, -.08, .056, .058, { len:.155 });
      K.profile(pump, [[.216,-.006],[.226,-.012],[.366,-.012],[.38,.0],[.38,.036],[.37,.05],[.226,.05],[.216,.04]], .074, m.polymer, { bevel:.012, round:.009, shape:taper(.02, .034, .12) });
      slats(pump, m.black, 7, .236, -.002, .038, .0185, .007, .0735, 0, { round:.003 });
      return { body, pump, mag, travel:.07, muzzle:[.487,.072], sight:optic(body, m, .02, .113), hold:'support', hw:.036, left:[0,-.001,-.3], length:.55 };
    },
    sniper(m) {
      const body = G(), slide = G();
      grip(body, m); trigger(body, m);
      // solid chassis with a deep magazine well
      K.profile(body, [[-.09,.012],[-.07,-.002],[.092,.0],[.098,-.04],[.106,-.046],[.168,-.044],[.174,.0],[.2,.006],[.2,.064],[-.09,.064]], .058, m.shell, { bevel:.009, round:.008 }); slats(body, m.black, 3, .116, -.034, -.004, .016, .007, .059, .004);
      K.profile(body, [[-.084,.05],[.206,.05],[.21,.07],[.2,.096],[-.066,.096],[-.084,.084]], .054, m.gunmetal, { bevel:.01, round:.008 }); port(body, m, .04, .13, .058, .082, .053);
      pins(body, m, .0292, [[-.068,.026,.006],[.005,.014,.004],[.182,.03,.006]]); quad(body, m, .204, .4, .0, .094, .06); K.rail(body, m, -.07, .395, .096, .03);
      // heavy fluted barrel
      K.turned(body, m.gunmetal, [[.38,.0225],[.53,.0205]], 0, .056); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + .3; K.box(body, m.black, .005, .005, .11, Math.cos(a) * .0205, .056 + Math.sin(a) * .0205, .462); }
      brake(body, m, .522, .625, .031, .056, 3);
      // scope
      const sy = .162;
      K.turned(body, m.black, [[-.088,.0225],[-.09,.031],[-.084,.0335],[-.046,.0335],[-.04,.031],[-.026,.0215],[.024,.0215],[.028,.024],[.068,.024],[.072,.0215],[.11,.0215],[.14,.036],[.146,.038],[.196,.039],[.2,.036],[.2,.0325],[.17,.031]], 0, sy, 44);
      K.place(new THREE.CircleGeometry(.0325, 40), m.lens, body, 0, sy, -.184, 0, Math.PI); K.place(new THREE.CircleGeometry(.0235, 40), m.lens, body, 0, sy, .0875);
      K.turned(body, m.rubber, [[-.078,.0334],[-.077,.035],[-.055,.035],[-.054,.0334]], 0, sy, 44); K.turned(body, m.accent, [[.184,.0388],[.185,.0402],[.191,.0402],[.192,.0388]], 0, sy, 44);
      for (const [x, y, rz] of [[0,.032,0],[.032,0,Math.PI/2],[-.032,0,Math.PI/2]]) { K.place(new THREE.CylinderGeometry(.014, .015, .02, 28), m.shell, body, x, sy + y, -.048, 0, 0, rz); K.place(new THREE.CylinderGeometry(.0143, .0143, .004, 28), m.accent, body, x * 1.1, sy + y * 1.12, -.048, 0, 0, rz); }
      for (const f of [-.008, .092]) { K.turned(body, m.gunmetal, [[f-.013,.0215],[f-.012,.0285],[f+.012,.0285],[f+.013,.0215]], 0, sy, 32); K.profile(body, [[f-.018,.1],[f+.018,.1],[f+.012,.144],[f-.012,.144]], .034, m.gunmetal, { bevel:.004 }); }
      // folded bipod under the front
      K.box(body, m.black, .058, .02, .03, 0, -.01, .385); both(s => { K.turned(body, m.steel, [[.385,.0065],[.49,.0065]], s * .023, -.012); K.turned(body, m.shell, [[.385,.009],[.44,.009]], s * .023, -.012); K.turned(body, m.rubber, [[.484,.007],[.488,.0105],[.506,.0105],[.51,.006]], s * .023, -.012); });
      stock(body, m, -.08, .056, .056, { len:.175, low:-.072, top:.08 });
      K.profile(body, [[-.13,.076],[-.232,.076],[-.234,.096],[-.22,.106],[-.146,.106],[-.13,.094]], .05, m.rubber, { bevel:.012, round:.012 });
      // bolt on the right side
      K.turned(slide, m.steel, [[-.104,.006],[-.1,.014],[-.078,.014],[-.074,.01]], 0, .072); K.place(new THREE.CylinderGeometry(.006, .0072, .054, 14), m.steel, slide, .048, .054, .03, 0, 0, -1.05); K.place(new THREE.SphereGeometry(.0145, 20, 14), m.black, slide, .074, .039, .03);
      return { body, slide, mag:magazine(m, .133, .1, .004, m.black, .038), travel:.065, muzzle:[.637,.056], sight:.162, hold:'support', hw:.032, left:[0,.012,-.3], length:.65 };
    },
    heavy(m) {
      const body = G(), slide = G(), mag = G();
      grip(body, m); trigger(body, m);
      // wide machine-gun receiver with a hinged feed cover
      K.profile(body, [[-.1,.01],[-.08,-.006],[.216,-.006],[.226,.004],[.226,.078],[-.09,.078],[-.1,.068]], .084, m.shell, { bevel:.009, round:.007 });
      K.profile(body, [[-.092,.074],[.228,.074],[.228,.1],[.206,.12],[-.07,.12],[-.092,.104]], .078, m.gunmetal, { bevel:.009, round:.008, shape:taper(.08, .045, .14) });
      plates(body, m.gunmetal, [[-.08,.012],[.1,.012],[.1,.056],[-.08,.056]], .0405, .005, { bevel:.002, round:.006 }); slats(body, m.black, 5, -.064, .02, .046, .02, .009, .091, .006);
      pins(body, m, .0432, [[-.086,.03,.006],[.208,.014,.007],[.116,.014,.005]]); K.box(body, m.black, .09, .012, .018, 0, .084, -.074);
      K.rail(body, m, -.05, .2, .122, .034);
      quad(body, m, .222, .42, -.004, .1, .072); K.rail(body, m, .23, .415, .102, .03);
      // short fat barrel with cooling rings
      K.turned(body, m.steel, [[.41,.0235],[.51,.0235]], 0, .054, 32); for (let i = 0; i < 5; i++) K.turned(body, m.black, [[.428+i*.017,.023],[.429+i*.017,.031],[.437+i*.017,.031],[.438+i*.017,.023]], 0, .054, 36);
      brake(body, m, .51, .6, .034, .054);
      // carry handle on the left, folded over the barrel
      K.profile(body, [[.236,.112],[.25,.15],[.262,.157],[.372,.157],[.384,.15],[.398,.112],[.378,.112],[.366,.139],[.268,.139],[.256,.112]], .024, m.black, { bevel:.006, round:.01 }); K.profile(body, rect(.272,.362,.136,.161), .031, m.rubber, { bevel:.009, round:.01 });
      // ammunition box below and the belt feeding in from the left
      K.profile(mag, rect(.108,.216,-.128,-.006), .1, m.polymer, { bevel:.01, round:.01 }); plates(mag, m.shell, rect(.12,.204,-.114,-.03), .048, .005, { bevel:.002, round:.008 }); slats(mag, m.black, 4, .13, -.104, -.04, .018, .008, .106, 0); K.profile(mag, rect(.112,.212,-.024,-.012), .107, m.black, { bevel:.003 });
      for (let i = 0; i < 6; i++) { const y = .0 + i * .0135; K.place(new THREE.CylinderGeometry(.0062, .0062, .05, 12), m.steel, body, -.053 + Math.max(0, i - 3) * .004, y, -.154, Math.PI / 2); K.place(new THREE.CylinderGeometry(.0014, .006, .017, 12), m.accent, body, -.053 + Math.max(0, i - 3) * .004, y, -.1875, -Math.PI / 2); K.box(body, m.black, .015, .006, .012, -.053 + Math.max(0, i - 3) * .004, y + .0067, .15); }
      stock(body, m, -.094, .056, .068, { len:.16, low:-.07, top:.098 });
      K.box(slide, m.steel, .022, .014, .026, .052, .062, .02); K.place(new THREE.SphereGeometry(.0105, 16, 12), m.black, slide, .066, .062, -.02);
      return { body, slide, mag, travel:.045, muzzle:[.612,.054], sight:optic(body, m, .06, .131), hold:'support', hw:.037, left:[0,.009,-.325], length:.65 };
    }
  };

  // Combat knife. The whole right arm is one part, so attacks can swing it.
  function knife(m) {
    const arm = G(), blade = G(), root = G();
    const thin = (f, y) => 1 - .88 * Math.pow(Math.max(0, Math.min(1, (f + .024) / .046)), 1.6);
    K.profile(blade, [[-.034,.012],[.008,.012],[.014,.03],[.02,.07],[.021,.112],[.013,.152],[-.006,.186],[-.024,.206],[-.028,.17],[-.032,.13],[-.034,.08]], .0085, m.steel, { bevel:.0012, round:.012, shape:thin });
    K.profile(blade, [[-.036,.012],[-.012,.012],[-.012,.05],[-.016,.12],[-.026,.178],[-.031,.17],[-.0345,.12]], .0098, m.gunmetal, { bevel:.0015, round:.006, holes:[[[-.029,.052],[-.02,.052],[-.022,.1],[-.029,.104]]] });
    plates(blade, m.accent, [[-.031,.026],[-.017,.026],[-.018,.04],[-.031,.04]], .0052, .0012); plates(blade, m.accent, [[-.027,.112],[-.02,.112],[-.024,.152],[-.028,.15]], .005, .0012, { round:.002 });
    for (let i = 0; i < 5; i++) K.box(blade, m.black, .0102, .004, .006, 0, .056 + i * .0095, -.0345);
    K.profile(blade, [[-.052,-.006],[.018,-.006],[.026,.002],[.02,.012],[-.046,.013],[-.056,.006]], .032, m.shell, { bevel:.005, round:.006 });
    K.profile(blade, [[-.044,-.004],[.004,-.004],[.001,-.03],[.003,-.06],[.0,-.1],[.004,-.118],[-.046,-.118],[-.043,-.09],[-.046,-.055],[-.042,-.028]], .032, m.polymer, { bevel:.011, round:.01 });
    plates(blade, m.rubber, [[-.036,-.016],[-.004,-.016],[-.006,-.104],[-.038,-.104]], .0148, .003, { round:.006 });
    K.profile(blade, [[-.05,-.114],[.008,-.114],[.006,-.13],[-.004,-.14],[-.038,-.14],[-.05,-.13]], .034, m.gunmetal, { bevel:.006, round:.006 }); K.profile(blade, [[-.049,-.117],[.007,-.117],[.007,-.122],[-.049,-.122]], .0352, m.accent, { bevel:.001 });
    K.bake(blade); arm.add(blade, VR.hands.create('knife', m)); root.add(arm);
    const leftHand = VR.hands.create('fist', m); leftHand.position.set(-.2, -.2, -.44); leftHand.rotation.set(-.55, -.35, -.3); root.add(leftHand);
    return { root, arm, leftHand, leftHome:leftHand.position.clone(), muzzle:[0,0], sight:0, length:.3 };
  }

  function create(id) {
    if (id === 'knife') return knife(K.materials());
    const m = K.materials(), d = build[id](m), root = G();
    const out = Object.assign(d, { root });
    for (const k of ['body','slide','mag','pump']) if (d[k]) { K.bake(d[k]); root.add(d[k]); }
    root.add(VR.hands.create('grip', m));
    const left = VR.hands.create(d.hold, m, { hw:d.hw });
    left.position.set(...d.left);
    (d.pump || root).add(left);
    out.leftHand = left; out.leftHome = left.position.clone();
    return out;
  }
  return { create };
})();

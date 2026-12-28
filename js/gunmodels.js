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

  const build = {
    pistol(m) {
      const body = G(), slide = G(), mag = G();
      grip(body, m); trigger(body, m, m.polymer);
      // frame with beavertail and accessory rail
      K.profile(body, [[-.07,.022],[-.052,.03],[.212,.03],[.216,.006],[.206,-.012],[.108,-.012],[.096,.002],[.018,.004],[-.038,.002],[-.066,.008]], .038, m.polymer, { bevel:.007, round:.007 });
      slats(body, m.black, 4, .132, -.0135, -.006, .017, .008, .034, 0);
      plates(body, m.shell, [[.1,.008],[.2,.008],[.196,.022],[.112,.022]], .0185, .003);
      plates(body, m.steel, [[.004,.014],[.05,.014],[.054,.021],[.012,.023]], .0195, .004); K.box(body, m.steel, .045, .009, .012, 0, -.024, .017);
      pins(body, m, .0195, [[.084,.012,.0035],[-.03,.014,.0035]]);
      K.muzzle(body, m.steel, .19, .244, .0125, 0, .052); K.turned(body, m.accent, [[.226,.0128],[.227,.0142],[.234,.0142],[.235,.0128]], 0, .052);
      // slide: angled nose, side cuts, serrations front and rear
      K.profile(slide, [[-.052,.031],[.222,.031],[.226,.044],[.214,.07],[.198,.08],[-.036,.08],[-.05,.07]], .041, m.gunmetal, { bevel:.007, round:.006, shape:taper(.035, .055, .16) });
      plates(slide, m.light, [[.068,.038],[.21,.038],[.2,.052],[.08,.052]], .0195, .0035, { round:.005 });
      plates(slide, m.accent, [[.02,.037],[.064,.037],[.074,.049],[.03,.049]], .0195, .0036, { round:.003 });
      slats(slide, m.black, 6, -.044, .038, .07, .0095, .0045, .0405, .009); slats(slide, m.black, 4, .15, .058, .072, .0095, .0045, .0385, .004);
      K.box(slide, m.black, .026, .006, .05, .008, .079, .082); K.box(slide, m.steel, .02, .006, .042, .009, .0795, .082);
      K.box(slide, m.black, .032, .006, .02, 0, .083, -.026); both(s => { K.box(slide, m.black, .009, .011, .012, s * .0085, .089, -.028); K.place(new THREE.SphereGeometry(.0018, 8, 6), m.glow, slide, s * .0085, .0905, .0345); });
      K.profile(slide, [[.19,.078],[.21,.078],[.204,.095],[.198,.095]], .005, m.black, { bevel:.001 }); K.place(new THREE.SphereGeometry(.002, 8, 6), m.glow, slide, 0, .0905, -.196);
      K.profile(mag, [[-.068,-.118],[-.002,-.121],[-.004,-.134],[-.012,-.138],[-.066,-.134]], .038, m.shell, { bevel:.005 });
      plates(mag, m.accent, [[-.058,-.124],[-.012,-.126],[-.013,-.131],[-.058,-.129]], .0185, .002);
      return { body, slide, mag, travel:.045, muzzle:[.25,.052], sight:.092, hold:'pistolSupport', left:[0,0,0], length:.3 };
    },
    rifle(m) {
      const body = G(), slide = G();
      grip(body, m); trigger(body, m);
      // lower receiver with flared magazine well
      K.profile(body, [[-.078,.012],[-.06,-.002],[.02,.002],[.1,.002],[.108,-.046],[.116,-.054],[.196,-.05],[.202,-.04],[.2,.026],[-.07,.03]], .044, m.shell, { bevel:.007, round:.007 });
      plates(body, m.black, [[.122,-.038],[.186,-.036],[.186,.006],[.122,.006]], .0215, .003, { round:.008 });
      plates(body, m.accent, [[.13,-.024],[.15,-.024],[.17,-.002],[.15,-.002]], .0228, .003, { round:.002 });
      // upper receiver
      K.profile(body, [[-.08,.022],[-.08,.066],[-.062,.09],[.196,.09],[.222,.076],[.222,.02]], .05, m.gunmetal, { bevel:.008, round:.007, shape:taper(.045, .05, .26) });
      plates(body, m.light, [[-.066,.03],[.058,.03],[.044,.062],[-.066,.062]], .0232, .005, { round:.006 });
      K.profile(body, rect(.066,.142,.04,.066), .0445, m.black, { bevel:.002 }); K.profile(body, rect(.07,.138,.044,.062), .046, m.steel, { bevel:.002 });
      K.profile(body, [[.146,.038],[.166,.044],[.166,.062],[.146,.068]], .053, m.shell, { bevel:.003 });
      plates(body, m.steel, [[.012,.012],[.036,.012],[.04,.02],[.012,.02]], .0225, .005); pins(body, m, .0222, [[-.05,.01,.005],[.105,.014,.004],[.186,.014,.005]]);
      K.turned(body, m.shell, [[-.062,.004],[-.06,.0105],[-.04,.0105],[-.034,.007]], .027, .052);
      // handguard: vented sides, light shroud over the top, accent stripe
      const vents = []; for (let i = 0; i < 5; i++) { const f = .25 + i * .046; vents.push([[f,.034],[f+.026,.034],[f+.036,.054],[f+.01,.054]]); }
      K.profile(body, [[.218,.014],[.42,.014],[.47,.022],[.5,.04],[.5,.066],[.484,.086],[.218,.086]], .056, m.polymer, { holes:vents, bevel:.01, round:.008, shape:taper(.045, .045, .22) });
      plates(body, m.light, [[.222,.062],[.49,.062],[.48,.08],[.222,.08]], .0232, .008, { bevel:.003, round:.005 }); plates(body, m.accent, [[.36,.066],[.468,.066],[.464,.072],[.356,.072]], .0275, .002);
      K.tube(body, m.black, .2, .5, .0155, 0, .046); pins(body, m, .0275, [[.232,.026,.0045],[.476,.046,.0045]]);
      K.rail(body, m, -.066, .48, .092, .026);
      K.turned(body, m.steel, [[.49,.0125],[.54,.0125],[.542,.0105],[.57,.0105]], 0, .046); K.profile(body, [[.502,.03],[.53,.03],[.53,.062],[.522,.07],[.502,.07]], .028, m.shell);
      brake(body, m, .56, .642, .0205, .046);
      // adjustable stock
      K.turned(body, m.steel, [[-.19,.0165],[-.078,.0165]], 0, .052); K.turned(body, m.shell, [[-.1,.0165],[-.098,.024],[-.084,.024],[-.078,.02]], 0, .052);
      K.profile(body, [[-.125,.08],[-.302,.084],[-.326,.074],[-.33,-.058],[-.316,-.068],[-.288,-.064],[-.2,.012],[-.125,.026]], .042, m.polymer, { bevel:.01, round:.014, holes:[[[-.212,.034],[-.296,.034],[-.298,-.034],[-.284,-.036]]] });
      plates(body, m.light, [[-.14,.05],[-.3,.05],[-.302,.074],[-.14,.07]], .0195, .006, { bevel:.003, round:.008 }); plates(body, m.accent, [[-.16,.054],[-.21,.054],[-.21,.059],[-.16,.059]], .0225, .002);
      shoulder(body, m, -.338, -.07, .082);
      K.profile(slide, [[-.076,.076],[-.056,.076],[-.056,.088],[-.076,.09]], .066, m.steel, { bevel:.003 }); K.box(slide, m.steel, .012, .012, .024, .03, .053, .09);
      const sight = optic(body, m, .06, .099);
      K.profile(body, [[.436,.096],[.466,.096],[.458,.112],[.444,.112]], .02, m.black); frame(body, m.black, .018, .022, .003, .006, .121, .451, .005); K.box(body, m.glow, .0018, .011, .0018, 0, .118, .451);
      return { body, slide, mag:magazine(m, .154, .15, .045), travel:.045, muzzle:[.652,.046], sight, hold:'support', hw:.028, left:[0,.0235,-.335], length:.65 };
    },
    smg(m) {
      const body = G(), slide = G();
      grip(body, m); trigger(body, m);
      // one-piece bullpup-like shell with a light front shroud
      K.profile(body, [[-.09,.012],[-.07,-.002],[.09,.0],[.096,-.03],[.146,-.03],[.152,0],[.27,.002],[.304,.026],[.304,.07],[.28,.094],[-.066,.094],[-.09,.074]], .052, m.shell, { bevel:.011, round:.012, shape:taper(.045, .055, .2) });
      plates(body, m.light, [[.16,.012],[.268,.012],[.292,.032],[.292,.062],[.272,.08],[.186,.08],[.15,.04]], .0235, .007, { bevel:.003, round:.01 });
      slats(body, m.black, 4, .192, .026, .062, .022, .009, .0555, .012);
      plates(body, m.gunmetal, [[-.078,.036],[.136,.036],[.172,.078],[-.066,.078]], .0232, .006, { bevel:.0025, round:.008 });
      plates(body, m.accent, [[-.066,.042],[.052,.042],[.058,.05],[-.066,.05]], .0262, .002);
      K.profile(body, rect(.066,.128,.052,.072), .0535, m.black, { bevel:.002 }); K.profile(body, rect(.07,.124,.055,.069), .055, m.steel, { bevel:.002 });
      plates(body, m.steel, [[.008,.014],[.034,.014],[.038,.022],[.008,.022]], .0255, .005); pins(body, m, .0258, [[-.066,.02,.005],[.088,.016,.004],[.15,.016,.004]]);
      K.rail(body, m, -.05, .27, .095, .026);
      // fat ribbed suppressor
      K.turned(body, m.black, [[.296,.02],[.3,.026],[.308,.028],[.43,.028],[.438,.025],[.44,.012],[.41,.011]], 0, .047, 40);
      for (let i = 0; i < 5; i++) K.turned(body, m.gunmetal, [[.32+i*.02,.0278],[.322+i*.02,.03],[.33+i*.02,.03],[.332+i*.02,.0278]], 0, .047, 40);
      K.turned(body, m.accent, [[.421,.0278],[.422,.0295],[.427,.0295],[.428,.0278]], 0, .047, 40);
      // foregrip
      K.profile(body, [[.216,.006],[.292,.006],[.286,-.024],[.285,-.088],[.276,-.1],[.234,-.1],[.226,-.088],[.23,-.03]], .036, m.polymer, { bevel:.012, round:.012 });
      plates(body, m.rubber, [[.236,-.028],[.278,-.028],[.277,-.088],[.234,-.088]], .0168, .004, { round:.007 });
      // wire stock
      both(s => { K.tube(body, m.steel, -.25, -.08, .0055, s * .017, .066); }); K.box(body, m.shell, .046, .02, .03, 0, .066, -.095); K.tube(body, m.steel, -.255, -.085, .006, 0, .014);
      K.profile(body, [[-.246,.086],[-.27,.086],[-.28,.07],[-.28,-.034],[-.268,-.048],[-.25,-.044],[-.244,.0]], .04, m.polymer, { bevel:.008, round:.01 }); shoulder(body, m, -.288, -.046, .084);
      K.profile(slide, rect(.142,.158,.056,.068), .076, m.steel, { bevel:.004 });
      const sight = optic(body, m, .04, .101);
      return { body, slide, mag:magazine(m, .121, .2, .014, m.shell, .026), travel:.04, muzzle:[.45,.047], sight, hold:'foregrip', left:[0,.0,-.2625], length:.45 };
    },
    shotgun(m) {
      const body = G(), pump = G(), mag = G();
      grip(body, m, { mat:m.tan }); trigger(body, m);
      K.profile(body, [[-.084,.004],[-.066,-.004],[.2,-.002],[.224,.014],[.226,.078],[.2,.098],[-.04,.098],[-.084,.066]], .052, m.gunmetal, { bevel:.01, round:.012, shape:taper(.04, .06, .2) });
      plates(body, m.shell, [[-.066,.008],[.206,.008],[.21,.032],[-.07,.032]], .0238, .005, { round:.006 });
      K.profile(body, rect(.056,.148,.044,.074), .0525, m.black, { bevel:.002 }); K.profile(body, rect(.061,.143,.048,.07), .054, m.steel, { bevel:.002 });
      K.box(body, m.black, .034, .006, .09, 0, -.003, .14); pins(body, m, .0268, [[-.05,.02,.005],[.19,.02,.005],[.02,.084,.0035],[.176,.084,.0035]]);
      // barrel, heat shield and magazine tube
      K.turned(body, m.shell, [[.2,.021],[.56,.02],[.562,.023],[.588,.023],[.59,.021],[.59,.0145],[.55,.0135]], 0, .07);
      K.profile(body, [[.226,.074],[.476,.074],[.484,.088],[.476,.098],[.226,.098]], .036, m.gunmetal, { bevel:.007, round:.006 }); slats(body, m.black, 7, .244, .08, .09, .032, .018, .0368, .004, { round:.004 });
      K.turned(body, m.steel, [[.2,.0165],[.53,.0165]], 0, .026); K.turned(body, m.accent, [[.526,.0165],[.528,.0205],[.55,.0205],[.558,.016],[.56,.006]], 0, .026);
      K.profile(body, [[.492,.01],[.516,.01],[.516,.09],[.492,.09]], .03, m.shell, { bevel:.004 });
      K.rail(body, m, -.03, .2, .1, .026); K.profile(body, [[.552,.088],[.576,.088],[.57,.108],[.56,.108]], .007, m.black, { bevel:.002 }); K.place(new THREE.SphereGeometry(.0042, 12, 8), m.glow, body, 0, .112, -.565);
      // shell carrier on the left side
      K.profile(body, [[-.05,.032],[.15,.032],[.15,.058],[-.05,.058]], .012, m.polymer, { x:-.031, bevel:.003 });
      for (let i = 0; i < 5; i++) { const f = -.034 + i * .042; const at = (geo, mat, y) => K.place(geo, mat, body, -.043, y, -f); at(new THREE.CylinderGeometry(.0105, .0105, .054, 20), m.accent, .054); at(new THREE.CylinderGeometry(.0092, .0105, .003, 20), m.accent, .0825); at(new THREE.CylinderGeometry(.0112, .0112, .014, 20), m.brass, .022); at(new THREE.CylinderGeometry(.0122, .0122, .003, 20), m.brass, .0145); K.box(body, m.polymer, .025, .014, .026, -.043, .045, f); }
      // wooden-style stock
      K.profile(body, [[-.076,.076],[-.12,.066],[-.3,.056],[-.326,.05],[-.334,-.07],[-.322,-.088],[-.296,-.088],[-.17,-.034],[-.11,-.012],[-.076,-.002]], .046, m.tan, { bevel:.014, round:.02 });
      K.profile(body, [[-.18,.052],[-.3,.05],[-.3,.066],[-.29,.074],[-.196,.074],[-.18,.066]], .04, m.rubber, { bevel:.009, round:.008 }); plates(body, m.shell, [[-.292,-.05],[-.262,-.04],[-.262,.01],[-.292,.01]], .0222, .003, { round:.006 }); shoulder(body, m, -.342, -.09, .054);
      K.profile(pump, [[.272,.002],[.286,-.004],[.44,-.004],[.458,.01],[.458,.036],[.446,.05],[.284,.05],[.272,.04]], .062, m.tan, { bevel:.013, round:.01, shape:taper(.022, .032, .16) });
      slats(pump, m.black, 8, .296, .006, .038, .0185, .006, .0605, 0, { round:.003 });
      return { body, pump, mag, travel:.085, muzzle:[.6,.07], sight:.115, hold:'support', hw:.031, left:[0,.0055,-.36], length:.55 };
    },
    sniper(m) {
      const body = G(), slide = G();
      grip(body, m); trigger(body, m);
      // chassis with long angular fore-end
      K.profile(body, [[-.094,.012],[-.074,-.002],[.096,0],[.1,-.022],[.164,-.022],[.17,0],[.24,.004],[.372,.012],[.392,.028],[.388,.052],[.22,.064],[-.094,.064]], .05, m.shell, { bevel:.01, round:.01 });
      plates(body, m.light, [[.18,.012],[.362,.02],[.376,.032],[.37,.048],[.206,.056]], .0225, .007, { bevel:.003, round:.007 }); slats(body, m.black, 4, .226, .027, .042, .034, .02, .0545, .006, { round:.004 });
      plates(body, m.accent, [[.02,.024],[.166,.024],[.186,.046],[.176,.046],[.16,.03],[.02,.03]], .0243, .003, { round:.002 });
      // action
      K.profile(body, [[-.082,.05],[.216,.05],[.226,.068],[.21,.088],[-.066,.088],[-.082,.078]], .042, m.gunmetal, { bevel:.01, round:.008 }); K.profile(body, rect(.04,.128,.056,.076), .043, m.black, { bevel:.002 }); K.profile(body, rect(.046,.122,.06,.072), .044, m.steel, { bevel:.002 });
      pins(body, m, .0252, [[-.076,.03,.005],[.005,.014,.004],[.175,.012,.004]]);
      // fluted barrel and big brake
      K.turned(body, m.gunmetal, [[.21,.0225],[.3,.021],[.33,.0165],[.73,.0125]], 0, .064);
      for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + .3; K.box(body, m.black, .0035, .0035, .3, Math.cos(a) * .0135, .064 + Math.sin(a) * .0135, .52); }
      brake(body, m, .722, .818, .024, .064, 3); K.turned(body, m.accent, [[.714,.013],[.715,.0168],[.721,.0168],[.722,.013]], 0, .064);
      // scope
      K.rail(body, m, -.05, .19, .09, .026); const sy = .15;
      K.turned(body, m.black, [[-.098,.0225],[-.1,.029],[-.094,.0315],[-.052,.0315],[-.046,.029],[-.03,.0195],[.028,.0195],[.032,.022],[.072,.022],[.076,.0195],[.13,.0195],[.168,.034],[.176,.036],[.238,.037],[.242,.034],[.242,.0305],[.2,.029]], 0, sy, 44);
      K.place(new THREE.CircleGeometry(.0305, 40), m.lens, body, 0, sy, -.222, 0, Math.PI); K.place(new THREE.CircleGeometry(.0235, 40), m.lens, body, 0, sy, .0975);
      K.turned(body, m.accent, [[.226,.0368],[.227,.0382],[.232,.0382],[.233,.0368]], 0, sy, 44); K.turned(body, m.rubber, [[-.088,.0314],[-.087,.033],[-.064,.033],[-.063,.0314]], 0, sy, 44);
      for (const [x, y, rz] of [[0,.03,0],[.03,0,Math.PI/2],[-.03,0,Math.PI/2]]) { K.place(new THREE.CylinderGeometry(.0125, .0135, .018, 28), m.shell, body, x, sy + y, -.052, 0, 0, rz); K.place(new THREE.CylinderGeometry(.0128, .0128, .004, 28), m.accent, body, x * 1.1, sy + y * 1.12, -.052, 0, 0, rz); }
      for (const f of [-.012, .106]) { K.turned(body, m.gunmetal, [[f-.011,.0195],[f-.01,.0255],[f+.01,.0255],[f+.011,.0195]], 0, sy, 32); K.profile(body, [[f-.016,.092],[f+.016,.092],[f+.01,.134],[f-.01,.134]], .026, m.gunmetal, { bevel:.004 }); }
      // folded bipod
      K.box(body, m.black, .05, .018, .03, 0, .006, .35); both(s => { K.turned(body, m.steel, [[.35,.0055],[.49,.0055]], s * .02, .002); K.turned(body, m.shell, [[.35,.0075],[.42,.0075]], s * .02, .002); K.turned(body, m.rubber, [[.484,.006],[.488,.009],[.508,.009],[.512,.005]], s * .02, .002); });
      // skeleton stock with cheek rest
      K.profile(body, [[-.088,.066],[-.33,.068],[-.35,.056],[-.352,-.076],[-.338,-.09],[-.306,-.088],[-.2,-.022],[-.13,-.004],[-.088,.0]], .04, m.shell, { bevel:.009, round:.014, holes:[[[-.15,.036],[-.318,.038],[-.32,-.05],[-.306,-.054],[-.19,.012]]] });
      K.profile(body, [[-.15,.07],[-.3,.07],[-.302,.09],[-.284,.1],[-.17,.1],[-.15,.088]], .044, m.light, { bevel:.012, round:.012 }); plates(body, m.accent, [[-.18,.08],[-.24,.08],[-.24,.085],[-.18,.085]], .0218, .002); shoulder(body, m, -.362, -.09, .07);
      // bolt on the right side
      K.turned(slide, m.steel, [[-.112,.006],[-.108,.013],[-.08,.013],[-.078,.01]], 0, .068); K.place(new THREE.CylinderGeometry(.0052, .0062, .05, 14), m.steel, slide, .042, .05, .03, 0, 0, -1.05); K.place(new THREE.SphereGeometry(.0125, 20, 14), m.black, slide, .066, .036, .03);
      return { body, slide, mag:magazine(m, .132, .085, .004, m.black), travel:.075, muzzle:[.835,.064], sight:.15, hold:'support', hw:.027, left:[0,.0185,-.295], length:.9 };
    },
    heavy(m) {
      const body = G(), mag = G(), spin = G();
      grip(body, m); trigger(body, m);
      // armoured housing
      K.profile(body, [[-.114,.008],[-.094,-.01],[.24,-.01],[.284,.014],[.296,.04],[.29,.092],[.256,.122],[-.07,.122],[-.114,.09]], .076, m.shell, { bevel:.016, round:.016, shape:taper(.05, .075, .18) });
      plates(body, m.light, [[-.09,.062],[.13,.062],[.18,.108],[-.056,.108],[-.09,.086]], .0345, .008, { bevel:.003, round:.009 }); plates(body, m.gunmetal, [[-.084,.006],[.23,.006],[.27,.034],[.27,.054],[-.084,.054]], .0365, .007, { bevel:.003, round:.01 });
      plates(body, m.accent, [[.15,.062],[.262,.062],[.272,.078],[.252,.1],[.196,.1]], .0345, .008, { bevel:.003, round:.008 });
      slats(body, m.black, 6, .0, .016, .044, .026, .012, .082, .008, { round:.004 }); pins(body, m, .0395, [[-.07,.03,.006],[.25,.03,.006],[-.07,.076,.0045],[.12,.072,.0045]]);
      // carry handle
      K.profile(body, [[-.03,.116],[.0,.158],[.014,.166],[.166,.166],[.18,.158],[.21,.116],[.184,.116],[.162,.146],[.02,.146],[-.002,.116]], .024, m.black, { bevel:.006, round:.012 }); K.profile(body, rect(.036,.146,.142,.171), .03, m.rubber, { bevel:.009, round:.01 });
      // underslung bar and foregrip
      K.profile(body, [[.2,-.004],[.35,-.018],[.378,-.018],[.384,-.034],[.374,-.042],[.2,-.034]], .036, m.shell, { bevel:.007, round:.008 }); plates(body, m.accent, [[.25,-.022],[.36,-.026],[.36,-.031],[.25,-.028]], .0175, .003);
      K.profile(body, [[.296,-.034],[.364,-.034],[.357,-.05],[.355,-.112],[.346,-.124],[.304,-.124],[.296,-.112],[.3,-.05]], .036, m.polymer, { bevel:.012, round:.012 }); plates(body, m.rubber, [[.306,-.05],[.348,-.05],[.347,-.112],[.304,-.112]], .0168, .004, { round:.007 });
      // rotating barrels
      spin.position.set(0, .046, 0);
      for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; K.turned(spin, m.steel, [[.28,.0105],[.63,.0105],[.632,.0125],[.654,.0125],[.656,.011],[.656,.007],[.63,.0065]], Math.cos(a) * .032, Math.sin(a) * .032, 18); }
      K.tube(spin, m.black, .28, .64, .013, 0, 0);
      for (const [f, mat] of [[.31,m.gunmetal],[.45,m.gunmetal],[.59,m.accent]]) K.turned(spin, mat, [[f,.02],[f+.001,.046],[f+.004,.0485],[f+.016,.0485],[f+.019,.046],[f+.02,.02]], 0, 0, 40);
      K.turned(body, m.black, [[.27,.05],[.274,.057],[.304,.057],[.31,.052],[.31,.03]], 0, .046, 40);
      // drum below the housing, with a short feed belt
      const drum = (st, mat) => K.turned(mag, mat, st, 0, -.082, 44);
      drum([[.108,.002],[.108,.056],[.114,.066],[.19,.066],[.196,.056],[.196,.002]], m.polymer); for (const f of [.12,.176]) drum([[f,.0655],[f+.001,.0695],[f+.009,.0695],[f+.01,.0655]], m.gunmetal);
      drum([[.105,.002],[.104,.03],[.109,.034]], m.accent); drum([[.195,.034],[.199,.03],[.199,.002]], m.accent); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; K.place(new THREE.CylinderGeometry(.0045, .0045, .004, 12), m.black, mag, Math.cos(a) * .045, -.082 + Math.sin(a) * .045, -.108, Math.PI / 2); }
      K.profile(mag, rect(.116,.188,-.03,.0), .05, m.shell, { bevel:.006 });
      for (let i = 0; i < 5; i++) { K.place(new THREE.CylinderGeometry(.0052, .0052, .046, 12), m.brass, body, -.043 + i * .0002, .012 + i * .0112, -.158, Math.PI / 2); K.place(new THREE.CylinderGeometry(.0012, .005, .014, 12), m.accent, body, -.043, .012 + i * .0112, -.188, -Math.PI / 2); }
      // stock
      K.profile(body, [[-.1,.1],[-.3,.088],[-.318,.076],[-.322,-.04],[-.308,-.054],[-.28,-.05],[-.19,.006],[-.1,.012]], .056, m.polymer, { bevel:.015, round:.018 }); plates(body, m.light, [[-.13,.048],[-.29,.04],[-.29,.07],[-.13,.078]], .0262, .005, { bevel:.002, round:.008 }); shoulder(body, m, -.33, -.056, .086);
      return { body, mag, spin, travel:0, muzzle:[.675,.046], sight:.185, hold:'foregrip', left:[0,-.026,-.3325], length:.7 };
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

  function create(id, color) {
    if (id === 'knife') return knife(K.materials(color));
    const m = K.materials(color), d = build[id](m), root = G();
    const out = Object.assign(d, { root });
    for (const k of ['body','slide','mag','pump','spin']) if (d[k]) { K.bake(d[k]); root.add(d[k]); }
    root.add(VR.hands.create('grip', m));
    const left = VR.hands.create(d.hold, m, color, { hw:d.hw });
    left.position.set(...d.left);
    (d.pump || root).add(left);
    out.leftHand = left; out.leftHome = left.position.clone();
    return out;
  }
  return { create };
})();

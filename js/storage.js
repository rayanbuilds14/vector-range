window.VR = {};
VR.defaults = {
  sens:1, fov:90, sprintMode:'hold', crouchMode:'hold', aimMode:'toggle',
  master:.7, music:.3, weapon:.8, effects:.8,
  brightness:1, quality:'high', shadows:'high', scale:1, effectsOn:true,
  duration:60, tSize:1, tSpeed:1, tCount:3, tRate:1, tMove:'default',
  gun:'rifle', recoil:1, mode:'flick',   // mode: last one picked in the menu ('range' = free range)
  keys:{forward:'KeyW',back:'KeyS',left:'KeyA',right:'KeyD',sprint:'ShiftLeft',crouch:'ControlLeft',jump:'Space',reload:'KeyR',use:'KeyE',score:'Tab',primary:'Digit1',sidearm:'Digit2',knife:'Digit3',swap:'KeyQ'},
  xh:{color:'#00ff99',length:6,thick:2,outer:.4,dot:false,outline:true,gap:4,opacity:1,moveErr:true,fireErr:true},
  presets:{}, history:[], best:{}
};
// a saved value is only used if it is the same kind of thing as the default
VR.fill = (d, s) => {
  const kind = v => v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v;
  for (const k in s) if (!(k in d) || kind(s[k]) === kind(d[k])) d[k] = s[k];
  return d;
};
VR.load = () => {
  const d = JSON.parse(JSON.stringify(VR.defaults));
  try {
    const s = JSON.parse(localStorage.getItem('vectorRange') || '{}');
    const keys = VR.fill(d.keys, s.keys), xh = VR.fill(d.xh, s.xh), isObj = v => v && typeof v === 'object';
    Object.assign(VR.fill(d, s), { keys, xh });
    d.history = d.history.filter(isObj);
    for (const k in d.presets) if (!isObj(d.presets[k])) delete d.presets[k];
    const choices = { sprintMode:['hold','toggle'], crouchMode:['hold','toggle'], aimMode:['toggle','hold'], quality:['low','medium','high'], shadows:['off','low','high'], tMove:['default','static','strafe','jump','random'] };
    for (const k in choices) if (!choices[k].includes(d[k])) d[k] = VR.defaults[k];
  } catch (e) {}
  if (['pistol','knife'].includes(d.gun)) d.gun = 'rifle';   // the main slot holds the bigger guns
  return d;
};
VR.cfg = VR.load();
VR.save = () => { try { localStorage.setItem('vectorRange', JSON.stringify(VR.cfg)); } catch (e) {} };

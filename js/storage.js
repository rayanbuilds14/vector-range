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
VR.load = () => {
  const d = JSON.parse(JSON.stringify(VR.defaults));
  try {
    const s = JSON.parse(localStorage.getItem('vectorRange') || '{}');
    for (const k in s) d[k] = (k === 'keys' || k === 'xh') ? Object.assign(d[k], s[k]) : s[k];
  } catch (e) {}
  if (['pistol','knife'].includes(d.gun)) d.gun = 'rifle';   // the main slot holds the bigger guns
  return d;
};
VR.cfg = VR.load();
VR.save = () => { try { localStorage.setItem('vectorRange', JSON.stringify(VR.cfg)); } catch (e) {} };

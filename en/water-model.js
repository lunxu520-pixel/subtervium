// Generated from ../water-model.js by localization/scripts.py.
"use strict";

// Quadratic Corey curves at fixed connate-water and residual-oil saturations.
const waterLimits = {initial:0.20, residualOil:0.20};
function waterflood({muOil, muWater, krOil, krWater, pvi}) {
  if (![muOil, muWater, krOil, krWater].every(v=>Number.isFinite(v)&&v>0) ||
      krOil>1 || krWater>1 || !Number.isFinite(pvi) || pvi<0)
    throw new RangeError("Check the viscosities, endpoint relative permeabilities and injected volume.");
  const {initial,residualOil}=waterLimits;
  const mobile=1-initial-residualOil;
  const ratio=(krWater/muWater)/(krOil/muOil);
  function flow(u) {
    const w=ratio*u*u, oil=(1-u)**2;
    return w/(w+oil);
  }
  function speed(u) {
    const denom=ratio*u*u+(1-u)**2;
    return 2*ratio*u*(1-u)/(mobile*denom**2);
  }
  const shock=1/Math.sqrt(1+ratio);
  const breakthrough=mobile*shock/flow(shock);
  const front=pvi/breakthrough;
  // After the shock, invert the decreasing characteristic-speed branch.
  function saturation(x) {
    if (pvi===0 || x>front) return initial;
    if (x===0) return 1-residualOil;
    let lo=shock,hi=1;
    for(let i=0;i<48;i++) {
      const mid=(lo+hi)/2;
      if (speed(mid)>x/pvi) lo=mid;
      else hi=mid;
    }
    return initial+mobile*(lo+hi)/2;
  }
  const outlet=saturation(1);
  const waterCut=flow((outlet-initial)/mobile);
  const oilPV=pvi*(1-waterCut)+outlet-initial;
  return {ratio,breakthrough,front,saturation,waterCut,oilPV,recovery:oilPV/(1-initial),shockSw:initial+mobile*shock};
}
if (typeof module!=="undefined") module.exports={waterflood,waterLimits};

// Generated from ../petro-model.js by localization/scripts.py.
"use strict";

// Synthetic vertical intervals. Depth in metres, porosity as a fraction, Rt in ohm metres.
const logBeds = [
  {top:2000, base:2004, phi:0.18, rt:4},
  {top:2004, base:2011, phi:0.20, rt:20},
  {top:2011, base:2014, phi:0.10, rt:60},
  {top:2014, base:2020, phi:0.16, rt:10},
  {top:2020, base:2025, phi:0.22, rt:3},
  {top:2025, base:2030, phi:0.19, rt:32}
];

function interpretBeds({rw, m, n, minPhi, maxSw}) {
  if (![rw,m,n].every(x=>Number.isFinite(x) && x>0) ||
      ![minPhi,maxSw].every(x=>Number.isFinite(x) && x>=0 && x<=1)) {
    throw Error("Check the electrical parameters and screening cutoffs.");
  }
  const beds=logBeds.map(bed=>{
    const sw=(rw/(bed.rt*bed.phi**m))**(1/n);
    const flags=[];
    if(sw>1) flags.push("Saturation exceeds 100%");
    if(bed.phi<minPhi) flags.push("Porosity below cutoff");
    if(sw<=1 && sw>maxSw) flags.push("Water saturation above cutoff");
    return {...bed, sw, flags, included:flags.length===0};
  });
  const net=beds.reduce((sum,b)=>sum+(b.included?b.base-b.top:0),0);
  const gross=beds.reduce((sum,b)=>sum+b.base-b.top,0);
  return {beds,net,gross};
}
if (typeof module!=="undefined") module.exports={interpretBeds,logBeds};

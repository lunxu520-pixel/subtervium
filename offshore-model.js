"use strict";

// The overall heat-transfer coefficient is based on the same outer diameter.
const tiebackConditions = Object.freeze({inlet:70, sea:4, diameter:0.30, cp:2100});

function flowlineProfile({lengthKm, massRate, u, waxTemperature}) {
  const {inlet,sea,diameter,cp}=tiebackConditions;
  if (![lengthKm,massRate,u].every(v=>Number.isFinite(v) && v>0) ||
      !Number.isFinite(waxTemperature) || waxTemperature<=sea || waxTemperature>=inlet) {
    throw new RangeError("Invalid thermal screening inputs");
  }
  const decayPerKm=1000*Math.PI*diameter*u/(massRate*cp);
  const temperatureAt=km=>sea+(inlet-sea)*Math.exp(-decayPerKm*km);
  const crossingKm=Math.log((inlet-sea)/(waxTemperature-sea))/decayPerKm;
  const outlet=temperatureAt(lengthKm);
  return {temperatureAt,outlet,margin:outlet-waxTemperature,crossingKm:crossingKm<=lengthKm?crossingKm:null};
}
if(typeof module!=="undefined") module.exports={tiebackConditions,flowlineProfile};

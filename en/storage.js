// Generated from ../storage.js by localization/scripts.py.
"use strict";

const parameters = [
  {key:"area", name:"Area", unit:"km²", values:[80,100,120]},
  {key:"height", name:"Gross formation thickness", unit:"m", values:[40,50,60]},
  {key:"porosity", name:"Total porosity", unit:"%", max:100, values:[16,20,24]},
  {key:"density", name:"In-situ CO₂ density", unit:"kg/m³", values:[600,650,700]},
  {key:"efficiency", name:"Storage efficiency", unit:"%", max:100, values:[1,2,4]}
];
const cases = ["Low","Central","High"];

function resourceMt(p) {
  // km² to m², percent to fractions, kg to megatonnes.
  return (p.area*1e6 * p.height * (p.porosity/100) * p.density * (p.efficiency/100))/1e9;
}

function screen(rows,annual,years) {
  const scenarios = [{},{},{}];
  for (const {key,name,max} of parameters) {
    const values = rows[key];
    if (values.length!==3 || values.some(x=>!Number.isFinite(x)||x<=0||(max && x>max)))
      throw Error(name+" must be positive"+(max?" and no greater than 100%.":"."));
    if (values[0]>values[1] || values[1]>values[2])
      throw Error(name+" must satisfy low ≤ central ≤ high.");
    values.forEach((value,i)=>scenarios[i][key]=value);
  }
  if (![annual,years].every(v=>Number.isFinite(v)&&v>0) || !Number.isInteger(years))
    throw Error("Enter a positive annual target and a whole number of years greater than zero.");
  const amounts=scenarios.map(resourceMt);
  const target=annual*years;
  if (![...amounts,target].every(v=>Number.isFinite(v)&&v>0)) throw Error("Value outside the calculation range. Check the input units.");
  const impacts=parameters.map(({key,name})=>{
    const low=resourceMt({...scenarios[1],[key]:rows[key][0]});
    const high=resourceMt({...scenarios[1],[key]:rows[key][2]});
    return {name,low,high,span:high-low};
  }).sort((a,b)=>b.span-a.span);
  return {amounts,target,impacts};
}
function injectionPlan(resource, annual, years, wells, tonnesPerDay, uptime) {
  if (![resource,annual,years,tonnesPerDay].every(x=>Number.isFinite(x) && x>0) ||
      !Number.isSafeInteger(years) || !Number.isSafeInteger(wells) || wells<1 ||
      !Number.isFinite(uptime) || uptime<=0 || uptime>100)
    throw Error("Enter a positive injection rate, a positive whole number of wells and an uptime greater than 0% and at most 100%.");
  const singleWell = tonnesPerDay * 365 * (uptime/100) / 1e6;
  const wellRate = wells * singleWell;
  const target = annual * years;
  const rate = Math.min(annual, wellRate);
  const delivered = Math.min(resource, rate * years);
  const requiredWells = Math.ceil(annual/singleWell);
  if (![wellRate,target,delivered].every(x=>Number.isFinite(x) && x>0) || !Number.isSafeInteger(requiredWells))
    throw Error("Value outside the calculation range. Check the input units.");
  return {wellRate, requiredWells, rate, target, delivered, shortfall:target-delivered,
    plateauYear:Math.min(years, resource/rate)};
}
if (typeof module!=="undefined") module.exports={parameters,resourceMt,screen,injectionPlan};

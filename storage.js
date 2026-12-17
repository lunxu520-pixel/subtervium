"use strict";

const parameters = [
  {key:"area", name:"总面积", unit:"km²", values:[80,100,120]},
  {key:"height", name:"地层总厚度", unit:"m", values:[40,50,60]},
  {key:"porosity", name:"总孔隙度", unit:"%", max:100, values:[16,20,24]},
  {key:"density", name:"地层条件下 CO₂ 密度", unit:"kg/m³", values:[600,650,700]},
  {key:"efficiency", name:"封存效率", unit:"%", max:100, values:[1,2,4]}
];
const cases = ["低","中","高"];

function resourceMt(p) {
  // km² to m², percent to fractions, kg to megatonnes.
  return (p.area*1e6 * p.height * (p.porosity/100) * p.density * (p.efficiency/100))/1e9;
}

function screen(rows,annual,years) {
  const scenarios = [{},{},{}];
  for (const {key,name,max} of parameters) {
    const values = rows[key];
    if (values.length!==3 || values.some(x=>!Number.isFinite(x)||x<=0||(max && x>max)))
      throw Error(name+"须为正数"+(max?"，且不能超过 100%。":"。"));
    if (values[0]>values[1] || values[1]>values[2])
      throw Error(name+"应满足低值 ≤ 中值 ≤ 高值。");
    values.forEach((value,i)=>scenarios[i][key]=value);
  }
  if (![annual,years].every(v=>Number.isFinite(v)&&v>0) || !Number.isInteger(years))
    throw Error("年目标量须为正数，项目年限须为正整数。");
  const amounts=scenarios.map(resourceMt);
  const target=annual*years;
  if (![...amounts,target].every(v=>Number.isFinite(v)&&v>0)) throw Error("数值超出计算范围，请检查输入单位。");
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
    throw Error("请输入正的单井日注入量、正整数井数及 0 至 100% 之间（含 100%）的开井率。");
  const singleWell = tonnesPerDay * 365 * (uptime/100) / 1e6;
  const wellRate = wells * singleWell;
  const target = annual * years;
  const rate = Math.min(annual, wellRate);
  const delivered = Math.min(resource, rate * years);
  const requiredWells = Math.ceil(annual/singleWell);
  if (![wellRate,target,delivered].every(x=>Number.isFinite(x) && x>0) || !Number.isSafeInteger(requiredWells))
    throw Error("数值超出计算范围，请检查输入单位。");
  return {wellRate, requiredWells, rate, target, delivered, shortfall:target-delivered,
    plateauYear:Math.min(years, resource/rate)};
}
if (typeof module!=="undefined") module.exports={parameters,resourceMt,screen,injectionPlan};

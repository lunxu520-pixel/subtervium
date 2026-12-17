"use strict";
globalThis.studyUnits = (() => {
  const ft=1/0.3048, bbl=1/0.158987294928, psi=1/6894.757293168;
  const same=s=>[s,s,1,0];
  const map={
    one:same("–"),pct:same("%"),count:same(""),year:same("yr"),day:same("d"),deg:same("°"),
    m:["m","ft",ft],km:["km","mi",1/1.609344],mm:["mm","in",1/25.4],
    m2:["m²","ft²",ft**2],km2:["km²","acre",1e6/4046.8564224],m3:["m³","bbl",bbl],
    m3d:["m³/d","bbl/d",bbl],m3s:["m³/s","US gal/min",60/0.003785411784],
    gasm3d:["Sm³/d","scf/d",ft**3],MPa:["MPa","psi",1e6*psi],kPa:["kPa","psi",1e3*psi],Pa:["Pa","psi",psi],
    kgm3:["kg/m³","lb/US gal",0.003785411784/0.45359237],mPaS:["mPa·s","cP",1],mD:same("mD"),
    C:["°C","°F",1.8,32],K:["K","°R",1.8],mps:["m/s","ft/s",ft],kg:["kg","lb",1/.45359237],
    kgps:["kg/s","lb/s",1/.45359237],t:["t","US ton",1000/907.18474],kN:["kN","klbf",1/4.4482216152605],
    kNm:["kN·m","ft·lbf",1000/1.3558179483314],kW:["kW","hp",1000/745.6998715823],MW:["MW","hp",1e6/745.6998715823],
    rpm:same("rpm"),USD:same("USD"),USDyr:same("USD/yr"),USDkWh:same("USD/kWh"),USDm3:["USD/m³","USD/bbl",1/bbl],
    USDt:["USD/t","USD/US ton",.90718474],Mt:["Mt","million US ton",1/.90718474],MtYr:["Mt/yr","million US ton/yr",1/.90718474]
  };
  function unit(key){const u=Array.isArray(key)?key:map[key];if(!u || !(u[2]>0)) throw Error("Unknown unit: "+key);return u;}
  function display(v,key,field){const u=unit(key);return field?v*u[2]+(u[3]||0):v;}
  function canonical(v,key,field){const u=unit(key);return field?(v-(u[3]||0))/u[2]:v;}
  function label(key,field){return unit(key)[field?1:0];}
  return {map,display,canonical,label};
})();


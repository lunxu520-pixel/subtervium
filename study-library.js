"use strict";
// Each spec keeps display units outside its numerical model.
globalThis.studyLibrary = (() => {
  const tools=[];
  const pair=s=>s.split("|");
  const input=(key,names,unit,value,min,max,...rest)=>[key,...pair(names),unit,value,min,max,...rest];
  const output=(key,names,unit)=>[key,...pair(names),unit];
  const refs={
    drilling:["Shor · Borehole hydraulics and drilling engineering","https://romanshor.github.io/Introduction-to-Drilling-Engineering/main/chapters/chapter07_borehole_hydraulics.html"],
    trajectory:["Shor · Advanced trajectory modelling","https://romanshor.github.io/Introduction-to-Drilling-Engineering/main/chapters/chapter13_advanced_dd.html"],
    mse:["Shor · Drilling performance","https://romanshor.github.io/Introduction-to-Drilling-Engineering/main/chapters/chapter25_drilling_performance.html"],
    production:["Economides et al. · Petroleum Production Systems","https://eu.pearson.com/petroleum-production-systems/9780137033256"],
    vogel:["Vogel · Inflow Performance Relationships","https://doi.org/10.2118/1476-PA"],
    fluid:["EPANET 2.2 User Manual","https://nepis.epa.gov/Exe/ZyPURL.cgi?Dockey=P10113EM.txt"],
    heat:["Lienhard & Lienhard · A Heat Transfer Textbook","https://ahtt.mit.edu/"],
    flow:["Beggs & Brill · Two-phase flow","https://doi.org/10.2118/4007-PA"],
    hydrate:["Ruppel & Waite · Gas hydrate formation and breakdown","https://doi.org/10.1029/2018JB016459"],
    wax:["ASTM D8420 · Wax appearance temperature","https://www.astm.org/d8420-21.html"],
    integrity:["In-service piping inspection","https://www.api.org/products-and-services/standards/important-standards-announcements/570-574-tradepress"],
    fatigue:["Miner · Cumulative Damage in Fatigue","https://doi.org/10.1115/1.4009458"],
    risk:["DNV-RP-G101 · Risk-based inspection","https://www.dnv.com/energy/standards-guidelines/dnv-rp-g101-risk-based-inspection-of-offshore-topsides-static-mechanical-equipment/"],
    carbon:["Offshore CO₂ resource estimation","https://www.netl.doe.gov/projects/files/EstimatingCarbonStorageResourcesinOffshoreGeologicEnvironments_081418.pdf"],
    cost:["CO₂ transport and storage costs","https://netl.doe.gov/projects/files/QGESSCarbonDioxideTransportandStorageCostsinNETLStudies_081919.pdf"],
    energy:["Offshore wind methodology","https://atb.nrel.gov/electricity/2024b/offshore_wind"]
  };
  function add(group,id,name,desc,formula,limits,ref,inputs,outputs,calc,extra={}) {
    tools.push({group,id,title:pair(name),description:pair(desc),formula,assumptions:pair(limits),references:[refs[ref]],inputs,outputs,calc,...extra});
  }
  const series=(x,y,end,fn)=>({x:x.slice(1,4),y:y.slice(1,4),points:Array.from({length:41},(_,i)=>{const v=end*i/40;return [v,fn(v)];})});
  return {tools,input,output,add,series,pair};
})();

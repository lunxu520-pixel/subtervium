"use strict";
// Two independent, synthetic screening experiments. No site integrity envelope
// or operating limit is inferred. All pressures are absolute in MPa.
(()=>{
 const fields={
   hydrogen:[
     ["volume",300000,10000,1000000,1000,"m³"],
     ["pMin",5,1,14,.1,"MPa"],
     ["pMax",15,2,25,.1,"MPa"],
     ["temp",35,10,80,1,"°C"],
     ["slope",.006,0,.012,.001,"MPa⁻¹"],
     ["period",60,2,365,1,"d"],
     ["cycles",3,1,10,1,"–"]
   ],
   egs:[
     ["area",180000,10000,1000000,1000,"m²"],
     ["flow",40,5,150,1,"kg/s"],
     ["hot",180,100,250,1,"°C"],
     ["cold",60,20,95,1,"°C"],
     ["lambda",2.8,1,5,.1,"W/(m·K)"],
     ["cv",2.4,1,4,.1,"MJ/(m³·K)"],
     ["years",30,1,60,1,"yr"]
   ]
 };
 const constants=Object.freeze({R:8.31446261815324,molarMass:.002016,cp:4180,secondsPerYear:365.25*86400});
 const {R,molarMass,cp,secondsPerYear}=constants;
 function validate(id,input){
   if(!Object.hasOwn(fields,id)||!input||typeof input!=="object"||Array.isArray(input))
     throw TypeError("EnergyLab · input");
   const v=Object.fromEntries(fields[id].map(([k,d])=>[k,d]));
   for(const [key,value] of Object.entries(input)){
     if(!Object.hasOwn(v,key))throw TypeError("EnergyLab · "+key);
     v[key]=value;
   }
   for(const [k,,min,max] of fields[id]){
     if(!Number.isFinite(v[k])||v[k]<min||v[k]>max||(k==="cycles"&&!Number.isInteger(v[k])))
       throw RangeError(k+" ∈ ["+min+", "+max+"]"+(k==="cycles"?" ∩ ℤ":""));
   }
   return v;
 }

 // Fixed-volume, isothermal H2 mass difference. See Appl. Sci. 12 (2022)
 // 6081 §3.2.5, doi:10.3390/app12126081. Z=1+bP is a user scenario,
 // not the tabulated compressibility used in that case study.
 function hydrogen(v){
   const {volume,pMin,pMax,temp,slope,period,cycles}=v;
   if(pMin>=pMax)throw RangeError("pMin < pMax");
   // (MPa -> Pa) / (kg -> t) yields the factor 1000.
   const a=1000*volume*molarMass/(R*(temp+273.15));
   const mass=p=>a*p/(1+slope*p);
   const cushion=mass(pMin),full=mass(pMax),working=full-cushion;
   if(!(working>0))throw RangeError("H₂ · Δm > 0");
   const throughput=2*working/period,perHalf=24;
   let maxError=0;
   const rows=[];
   for(let i=0;i<=cycles*2*perHalf;i++){
     const u=i/(2*perHalf),phase=u-Math.floor(u);
     // Within a cycle, charging and withdrawal are linear in time and
     // never simultaneous. Inventory is inverted to find P from m(P).
     const load=1-Math.abs(2*phase-1),target=cushion+working*load;
     const pressure=target/(a-slope*target);
     const injected=working*(Math.floor(u)+Math.min(1,2*phase));
     const withdrawn=working*(Math.floor(u)+Math.max(0,2*phase-1));
     const inventory=mass(pressure);
     maxError=Math.max(maxError,Math.abs(inventory-cushion-injected+withdrawn));
     rows.push([period*u,pressure,inventory,cushion,a*pressure,injected,withdrawn]);
   }
   return {v,columns:["day","pressure_MPa","inventory_t","cushion_t","ideal_t","injected_t","withdrawn_t"],
     rows,metrics:[cushion,working,throughput,maxError],full,idealWorking:a*(pMax-pMin),zMin:1+slope*pMin,zMax:1+slope*pMax};
 }

 // For x >= 0 use the positive series for exp(x²) erf(x).
 // At x >= 6 the neglected erfc(x) is < 2.2e-17.
 function erf(x){
   if(x>=6)return 1;
   let term=1,total=1;
   for(let k=1;k<=160;k++){
     term*=2*x*x/(2*k+1);total+=term;
     if(term<=Number.EPSILON*total)
       return Math.min(1,2*x*Math.exp(-x*x)*total/Math.sqrt(Math.PI));
   }
   throw Error("EGS · erf");
 }
 // Semi-infinite conductive walls, negligible transit time. A is ONE
 // fracture face. Revisions to GETEM Model, EGS: Subsurface Heat Exchange.
 // https://www1.eere.energy.gov/geothermal/pdfs/getem_revisions.pdf#page=8
 function egs(v){
   const {area,flow,hot,cold,lambda,cv,years}=v;
   const B=area*Math.sqrt(lambda*cv*1e6)/(flow*cp);
   // t10 at outlet = cold + 0.9(hot-cold). May be outside plotted interval.
   let low=0,high=2;
   for(let i=0;i<54;i++){
     const mid=(low+high)/2;
     if(erf(mid)<.9)low=mid;else high=mid;
   }
   const t10=(B/((low+high)/2))**2/secondsPerYear;
   const initialMW=flow*cp*(hot-cold)/1e6,rows=[];
   // Resolve rapid early cooling. Include the analytical t10 when in range.
   const times=Array.from({length:121},(_,i)=>years*(i/120)**2);
   if(t10<years && !times.some(t=>Math.abs(t-t10)<1e-10*years)){
     times.push(t10);times.sort((a,b)=>a-b);
   }
   for(const year of times){
     const t=year*secondsPerYear;
     if(!year){rows.push([0,hot,hot,hot,initialMW,0]);continue}
     const x=B/Math.sqrt(t),f=erf(x);
     const outlet=m=>cold+(hot-cold)*erf(m*x);
     // Integral from 0 to t of erf(B/sqrt(s)) ds, expressed in seconds.
     // For x >= 6, replacing it with t has relative error below 2.2e-17.
     const effective=x>=6?t:t*(f+2*x*Math.exp(-x*x)/Math.sqrt(Math.PI)-2*x*x*(1-f));
     rows.push([year,outlet(1),outlet(.5),outlet(2),initialMW*f,initialMW*effective/3600000]);
   }
   const last=rows.at(-1);
   return {v,columns:["year","outlet_C","halfArea_C","doubleArea_C","thermal_MW","heat_GWh"],
     rows,metrics:[last[1],last[4],t10,last[5]],B,initialMW,reached:t10<=years};
 }
 function run(id,input={}){
   const v=validate(id,input),r=id==="hydrogen"?hydrogen(v):egs(v);
   if(!r.metrics.every(Number.isFinite)||!r.rows.every(a=>a.every(Number.isFinite)))
     throw Error("EnergyLab · nonfinite");
   return r;
 }
 globalThis.EnergyLab=Object.freeze({fields,run,constants});
})();

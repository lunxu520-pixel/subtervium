"use strict";
(()=>{
 const engines=[OilLab,GasLab,EnergyLab,InverseLab];
 const fields=Object.assign({},...engines.map(e=>e.fields));
 function run(id,v){
   const engine=engines.find(e=>Object.hasOwn(e.fields,id));
   if(!engine||!v||Array.isArray(v)||typeof v!=="object")throw Error("Invalid study");
   const params=fields[id];
   if(Object.keys(v).length!==params.length)throw Error("Incomplete inputs");
   for(const [key,,lo,hi] of params)if(!Number.isFinite(v[key])||v[key]<lo||v[key]>hi)throw Error(key+" ∈ ["+lo+", "+hi+"]");
   const r=engine.run(id,v);
   if(!r.metrics.every(Number.isFinite)||!r.rows.every((row,i)=>row.length===r.columns.length&&row.every(Number.isFinite)&&(!i||row[0]>r.rows[i-1][0])))throw Error("Invalid samples");
   return r;
 }
 globalThis.ResourceLab={fields,run};
 onmessage=({data:{id,v}})=>{
   try{postMessage({result:run(id,v)})}
   catch(e){postMessage({error:e.message})}
 };
})();

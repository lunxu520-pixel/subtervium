"use strict";
globalThis.reportProgress=(done,total)=>postMessage({progress:[done,total]});
onmessage=({data:{id,v,history}})=>{
 try{
   if(!Object.hasOwn(DeepLab.fields,id)||!v||typeof v!=="object"||Array.isArray(v))throw Error("Study input");
   const keys=DeepLab.fields[id];
   if(Object.keys(v).length!==keys.length||keys.some(([k])=>!Number.isFinite(v[k])))throw Error("Incomplete parameters");
   globalThis.GasHistory=id==="gasfit"?(history??null):null;
   const result=DeepLab.run(id,v);
   if(result.metrics.length!==4||!result.metrics.every(Number.isFinite)||
     !result.rows.every((a,i)=>a.every(Number.isFinite)&&a.length===result.columns.length&&(!i||a[0]>result.rows[i-1][0])))
     throw Error("Invalid output samples");
   postMessage({result});
 }catch(e){postMessage({error:e.message})}
};
"use strict";
// Records are untrusted data. Only validated input fields enter the solver.
// The report, links, charts and protocol are rebuilt from local code.
globalThis.ResearchVerify=(()=>{
 function inputs(source,kernel,suite){
   const domain=source?.p?.domain;
   if(typeof domain!=="string"||!["flow","heat",...Object.keys(suite.models)].includes(domain)||
      typeof source.question!=="string"||!source.question.trim()||source.question.length>500||
      typeof source.revision!=="string"||!/^[a-f0-9]{64}$/.test(source.revision)||
      !Array.isArray(source.rows)||source.rows.length===0||source.rows.length>1400)throw Error("JSON · incompatible record");
   const model=suite.models[domain],p={domain};
   if(model){
     for(const [k,,,,low,high,integer] of model.fields){
       const v=source.p[k];
       if(!Number.isFinite(v)||v<low||v>high||(integer&&!Number.isInteger(v)))throw Error(k+" ∉ ["+low+", "+high+"]");
       p[k]=v;
     }
   }else{
     for(const key of Object.keys(kernel.initial(domain)))p[key]=source.p[key];
     kernel.validate(p);
     if(p.n*p.m*(p.samples*5+40)>32000000)throw Error("Batch too large");
   }
   return {question:source.question.trim(),p};
 }
 function audit(record,source){
   const a={revision:source.revision,sameVersion:source.revision===record.revision,
     n:record.rows?.length||0,compared:0,mismatches:0,examples:[],state:"failed"};
   if(record.error||!record.rows)return a;
   // Bound traversal by the locally generated structure. Never descend into extra file data.
   const display=v=>v===null?"null":typeof v==="object"?"[…]":String(v).slice(0,90);
   function diff(label,value,file){
     a.mismatches++;
     if(a.examples.length<8)a.examples.push([label,display(file),display(value)]);
   }
   function compare(value,file,key){
     if(value&&typeof value==="object"){
       if(!file||typeof file!=="object"||Array.isArray(value)!==Array.isArray(file))return diff(key,value,file);
       const keys=Object.keys(value);
       if(keys.length!==Object.keys(file).length)diff(key+".length",keys.length,Object.keys(file).length);
       for(const k of keys)compare(value[k],Object.hasOwn(file,k)?file[k]:undefined,key+"."+k);
       return;
     }
     if(typeof value==="number"){
       a.compared++;
       const flux=["geothermal","ccus"].includes(record.p.domain)&&key.endsWith(".values.flow");
       const tol=flux?1e-7:1e-9*Math.max(1,Math.abs(value));
       if(!Number.isFinite(file)||Math.abs(value-file)>tol)diff(key,value,file);
     }else if(file!==value)diff(key,value,file);
   }
   for(const key of ["p","rows",...(record.columns?["columns","verdicts","plot"]:["stats"])])
     compare(record[key],source[key],key);
   if(record.columns){
     const flags=x=>Array.isArray(x)?x.map(v=>({label:v?.label,pass:v?.pass})):null;
     compare(flags(record.checks),flags(source.checks),"checks");
   }
   a.state=a.mismatches?"different":!a.sameVersion?"version":record.stats.failed?"partial":"verified";
   return a;
 }
 return {inputs,audit};
})();
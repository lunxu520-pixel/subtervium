"use strict";
(function(){
 const {modules,defaults,validate,run,check}=Eng;
 const ids=Object.keys(modules),schema="PetroStudy.Engineering/1";
 const make=(name="Field 01")=>({schema,name,linked:true,inputs:Object.fromEntries(ids.map(id=>[id,defaults(id)])),results:{},dirty:ids.slice()});
 function importProject(raw){
   check(raw&&raw.schema===schema&&typeof raw.name==="string"&&raw.name.trim()&&raw.name.length<=80&&typeof raw.linked==="boolean"&&raw.inputs,"Invalid project / 项目格式不正确");
   const p=make(raw.name);p.linked=raw.linked;
   for(const id of ids){check(raw.inputs[id]&&typeof raw.inputs[id]==="object",id);p.inputs[id]=validate(id,raw.inputs[id]);}
   return p;
 }
 function affected(id,linked=true){
   const seen=new Set([id]);if(linked)for(const key of ids)if(modules[key].deps?.some(d=>seen.has(d)))seen.add(key);
   return [...seen];
 }
 function invalidate(p,id){
   for(const k of affected(id,p.linked)){delete p.results[k];if(!p.dirty.includes(k))p.dirty.push(k);}
 }
 function change(p,id,patch){
   const x=validate(id,{...p.inputs[id],...patch});
   if(JSON.stringify(x)!==JSON.stringify(p.inputs[id])){p.inputs[id]=x;invalidate(p,id);}
 }
 function calculate(p,id){
   const spec=modules[id];check(!!spec,"Invalid module");
   if(p.linked)for(const dep of spec.deps||[])if(!p.results[dep])calculate(p,dep);
   const r=run(id,p.inputs[id],p.linked?p.results:{});
   p.results[id]=r;p.dirty=p.dirty.filter(a=>a!==id);return r;
 }
 function recalc(p){
   const failures={};
   for(const id of ids)if(p.dirty.includes(id)){
     try{calculate(p,id);}catch(e){failures[id]=e.message;}
   }return failures;
 }
 function pack(p){
   const results={};for(const [key,r] of Object.entries(p.results))results[key]={metrics:r.metrics,effective:r.effective,note:r.note||"",out:r.out};
   return JSON.parse(JSON.stringify({...p,results,saved:new Date().toISOString()}));
 }
 // Align by quantity and unit even if an optional diagnostic changes the row order.
 function compare(p,prior,id){
   const before=prior?.results?.[id]?.metrics||[],after=p.results[id]?.metrics||[];
   const key=([n,,u])=>JSON.stringify([n,u??""]);
   const byKey=new Map(before.map(row=>[key(row),row]));
   const rows=after.map(row=>{
     const [name,x,u]=row,y=byKey.get(key(row))?.[1]??null;
     byKey.delete(key(row));
     return [name,y,x,Number.isFinite(x)&&Number.isFinite(y)?x-y:null,u];
   });
   for(const [name,y,u] of byKey.values())rows.push([name,y,null,null,u]);
   return rows;
 }
 function differences(p,prior,id){
   const changes=[];
   for(const [key,,,,u,name] of modules[id].fields){
     const a=prior.inputs[id][key],b=p.inputs[id][key];
     if(a!==b)changes.push(["input",name,a,b,u]);
     const prev=prior.results[id],now=p.results[id];
     if(!prev||!now)continue;
     const x=prev.effective?.[key]??a,y=now.effective?.[key]??b;
     if(x!==y&&(x!==a||y!==b))changes.push(["effective",name,x,y,u]);
   }
   return changes;
 }
 function delta(a,b,u,field){
   if(!Number.isFinite(a)||!Number.isFinite(b))return null;
   // Offsets (e.g. °F) apply to absolute readings only.
   return field?Eng.convert(b,u,true)-Eng.convert(a,u,true):b-a;
 }
 Eng.workspace={ids,make,pack,change,affected,invalidate,calculate,recalc,importProject,compare,differences,delta};
})();

"use strict";
(function(){
 const M=Phase3Math,L=Phase3Learn,modules={},arr=(n,f)=>Array.from({length:n},(_,i)=>f(i)),sum=a=>a.reduce((x,y)=>x+y,0),avg=a=>sum(a)/a.length;
 const bound=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),check=(ok,msg)=>{if(!ok)throw RangeError(msg);};
 function register(id,name,fields,formula,scope,refs,compute,options={}){
   modules[id]={id,name,fields,formula,scope,refs:refs.split(" ").filter(Boolean),compute,...options};
 }
 function defaults(id){return Object.fromEntries(modules[id].fields.map(([key,x])=>[key,x]));}
 function validate(id,raw){
   const x=defaults(id);
   for(const [key,v,min,max,u,title,options] of modules[id].fields){
     if(Object.hasOwn(raw,key))x[key]=raw[key];
     const a=x[key];
     if(options)check(options.some(([k])=>k===a),title);
     else if(typeof v==="string")check(typeof a==="string"&&a.length<1500000,"File too large / 文件太大");
     else {M.bounded(a,min,max,key);if(["int","seed","count"].includes(u))check(Number.isInteger(a),key+" ∈ ℤ");}
   }
   return x;
 }
 const custom={"Sm³/d oil":["Sm³/d","STB/d",6.289810770432105],"Sm³ oil":["Sm³","STB",6.289810770432105],"m³/d/MPa":["m³/d/MPa","bbl/d/psi",6.28981077/145.0377377],"GPa":["GPa","Mpsi",.1450377377],"m³":["m³","bbl",6.28981077],"mN/m":["mN/m","dyn/cm",1],"m³/d gas":["Sm³/d","scf/d",35.31466672],"MPa/m":["MPa/m","psi/ft",44.207507],"int":["","",1],"seed":["","",1],"count":["","",1],"deg":["°","°",1],"kg/d":["kg/d","lb/d",2.20462262],"μs/ft":["μs/ft","μs/ft",1]};
 const unit=(u,field)=>custom[u]?custom[u][+field]:Phase3Display.label(u,field);
 const convert=(v,u,field,reverse=false)=>!field||typeof v!=="number"?v:custom[u]?v*custom[u][2]**(reverse?-1:1):Phase3Display[reverse?"raw":"value"](v,u,true);
 const section=(title,cols,rows,plots=[])=>({title,cols:cols.map(s=>s.split("@")),rows,plots});
 const choice=(k,name,opts)=>[k,opts[0][0],0,0,"",name,opts];
 const file=(k,name,s="")=>[k,s,0,0,"",name];
 function run(id,raw={},context={}){
   check(Object.hasOwn(modules,id),"Unknown model");
   const v=validate(id,raw),r=modules[id].compute(v,context);
   for(const row of [...r.metrics,...r.tables.flatMap(a=>a.rows)])for(const n of row)if(typeof n==="number")check(Number.isFinite(n),"Nonfinite result / 数值越界");
   return {...r,v};
 }
 function parse(text,n){
   const data=text.trim().replace(/^\uFEFF/,"").split(/\r?\n/).filter(a=>a.trim()&&!a.trim().startsWith("#"));
   if(data.length&&/[a-df-zA-DF-Z]/.test(data[0]))data.shift();
   check(data.length>0&&data.length<=10000,"1–10000 rows / 检查数据行数");
   return data.map((s,i)=>{const a=s.trim().split(/[,;\t]/);check(a.length===n&&a.every(x=>x.trim()&&Number.isFinite(+x)),`CSV · ${i+1} · ${n} columns`);return a.map(Number);});
 }
 function solve(A,b){
   const a=A.map((r,i)=>[...r,b[i]]),n=a.length;
   for(let j=0;j<n;j++){
     let k=j;for(let i=j+1;i<n;i++)if(Math.abs(a[i][j])>Math.abs(a[k][j]))k=i;
     check(Math.abs(a[k][j])>1e-12,"Singular matrix / 矩阵奇异");[a[k],a[j]]=[a[j],a[k]];
     const d=a[j][j];for(let t=j;t<=n;t++)a[j][t]/=d;
     for(let i=0;i<n;i++)if(i!==j){const m=a[i][j];for(let t=j;t<=n;t++)a[i][t]-=m*a[j][t];}
   }return a.map(r=>r[n]);
 }
 const dims={m:[1,0,0],mm:[1,0,0],"m³":[3,0,0],"m³/d":[3,0,-1],"m³/d gas":[3,0,-1],MPa:[-1,1,-2],kPa:[-1,1,-2],kW:[2,1,-3],"kg/s":[0,1,-1],"°C":"temperature","mPa·s":"viscosity","%":"percent",mD:"permeability"};
 function transfer(x,from,to){
   check(dims[from]&&JSON.stringify(dims[from])===JSON.stringify(dims[to]),"Dimension mismatch / 量纲不一致");
   const scale={mm:.001,kPa:.001};return x*(scale[from]||1)/(scale[to]||1);
 }
 globalThis.Eng={M,L,modules,register,defaults,run,validate,arr,sum,avg,bound,check,section,choice,file,unit,convert,parse,solve,transfer};
})();

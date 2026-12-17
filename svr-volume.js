"use strict";
// All functions used in the offline worker are closed over these two existing engines.
function studioPhysics(engine,volume){
 const E=engine(),D=volume(E),{nx,ny,nz,dx,dy,dz,top,times}=D.config;
 const version="SV3-1",dimensions=[nx,ny,nz],N=nx*ny*nz;
 const index=([x,y,z])=>(y*nz+z)*nx+x;
 const coords=i=>[i%nx,Math.floor(i/(nx*nz)),Math.floor(i/nx)%nz];
 const metres=([x,y,z])=>[(x+.5)*dx,(y-(ny-1)/2)*dy,top+(z+.5)*dz];
 const K=[10,20,40,80,160,320,640],Phi=[.06,.10,.14,.18,.22,.26,.30];
 const defaults=()=>({version,seed:41321,background:"seeded",boxes:[
   {lo:[4,3,7],hi:[15,7,11],k:80,phi:.18}
 ],well:[6,5,9],gauge:[8,5,9],check:[11,6,9],rate:45,noise:2,logNoise:.025,step:1});
 function validate(raw){
   function check(ok,name){if(!ok)throw RangeError("Invalid · "+name)}
   function num(v,min,max,n){check(Number.isFinite(v)&&v>=min&&v<=max,n+" ["+min+", "+max+"]");return v}
   function integer(v,min,max,n){check(Number.isInteger(v),n);return num(v,min,max,n)}
   function point(p,n){
     check(Array.isArray(p)&&p.length===3,n);
     return dimensions.map((s,i)=>integer(p[i],0,s-1,n+"."+"xyz"[i]));
   }
   check(raw?.version===version,version);
   const {seed,background,well,gauge,rate,noise,logNoise,step}=raw;
   integer(seed,1,99999999,"seed");
   check(["seeded","uniform"].includes(background),"background");
   check([1,.5].includes(step),"Δt");
   check(Array.isArray(raw.boxes)&&raw.boxes.length>0&&raw.boxes.length<=12,"1–12 zones");
   const boxes=raw.boxes.map(b=>{
     const lo=point(b?.lo,"lo"),hi=point(b?.hi,"hi");
     check(lo.every((a,j)=>a<=hi[j]),"lo ≤ hi");
     return {lo,hi,k:num(b.k,1,1000,"k (mD)"),phi:num(b.phi,.02,.4,"φ")};
   });
   const points=[point(well,"W"),point(gauge,"A"),point(raw.check,"B")];
   check(new Set(points.map(index)).size===3,"W ≠ A ≠ B");
   num(rate,0,150,"Q (m³/d)");num(noise,.001,500,"σp (kPa)");num(logNoise,.001,.2,"σφ");
   return {version,seed,background,boxes,well:points[0],gauge:points[1],check:points[2],rate,noise,logNoise,step};
 }
 function apply(g,b){
   const [x0,y0,z0]=b.lo,[x1,y1,z1]=b.hi;
   for(let y=y0;y<=y1;y++)for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++){
     const i=index([x,y,z]);g.k[i]=Math.log10(b.k);g.phi[i]=b.phi;
   }
 }
 function prepare(input){
   const m=validate(input);
   const g=m.background==="uniform"?{k:new Float64Array(N).fill(2),phi:new Float64Array(N).fill(.2)}:D.world(m.seed);
   for(const b of m.boxes)apply(g,b);
   return g;
 }
 function runner(m){
   // discoveryVolume indexes stations relative to the central row. The source
   // component is in units of two x-cells and the row stride is 13 stations.
   const [x,y,z]=m.well;
   const source=(y-(ny-1)/2)*E.config.stations+x/2;
   const sim=volume({...E,config:{...E.config,source,screen:z}});
   if(sim.cell(sim.config.origin,z)!==index(m.well))throw Error("Source index");
   return (g,progress)=>{
     const {log,snapshots}=sim.solve(g,{rate:m.rate,step:m.step,progress});
     const volumeError=Math.max(...log.map(l=>Math.abs(l.closure)));
     const residual=Math.max(...log.map(l=>l.relativeResidual));
     const curve=p=>snapshots.map(a=>a[index(p)]);
     const maxDrop=Math.max(...snapshots.at(-1));
     if(![volumeError,residual,maxDrop].every(Number.isFinite))throw Error("Nonfinite solution");
     return {log,snapshots,volumeError,residual,maxDrop,A:curve(m.gauge),B:curve(m.check),W:curve(m.well)};
   };
 }
 function forward(raw,progress){const m=validate(raw);return runner(m)(prepare(m),progress)}
 function ensemble(raw,progress){
   const m=validate(raw),g=prepare(m),calc=runner(m),target=m.boxes.at(-1);
   const samples=[];
   for(const phi of Phi)for(const k of K){
     apply(g,{...target,k,phi});
     const {A,B,volumeError,residual}=calc(g);
     samples.push({phi,k,A,B,volumeError,residual});
     progress?.(samples.length,Phi.length*K.length);
   }
   return samples;
 }
 function posterior(samples,obs,noise,logNoise,mode="joint"){
   if(!["late","pressure","joint"].includes(mode)||!(noise>0&&logNoise>0)||samples.length!==Phi.length*K.length)throw Error("Likelihood");
   const series=a=>Array.isArray(a)&&a.length===times.length&&a.every(Number.isFinite);
   if(![noise,logNoise].every(Number.isFinite)||!series(obs.A)||!series(obs.B)||
     (mode==="joint"&&!(Number.isFinite(obs.phi)&&obs.phi>0&&obs.phi<1))||
     samples.some((s,i)=>s.k!==K[i%K.length]||s.phi!==Phi[Math.floor(i/K.length)]||!series(s.A)||!series(s.B)))throw Error("Invalid survey");
   const loss=s=>{
     let sum=mode==="joint"?((obs.phi-s.phi)/logNoise)**2:0;
     for(let j=mode==="late"?times.length-1:0;j<times.length;j++)sum+=((obs.A[j]-s.A[j])/noise)**2;
     return sum/2;
   };
   const costs=samples.map(loss),min=Math.min(...costs);
   if(!Number.isFinite(min))throw Error("Nonfinite likelihood");
   const w=costs.map(x=>Math.exp(min-x)),sum=w.reduce((a,b)=>a+b,0);
   const weights=w.map(v=>v/sum);
   const avg=f=>samples.reduce((a,v,i)=>a+weights[i]*f(v),0);
   function stats(key,grid){
     const mean=avg(a=>a[key]);
     const sd=Math.sqrt(avg(a=>(a[key]-mean)**2));
     const mass=grid.map(v=>avg(a=>+(a[key]===v)));
     function quantile(q){let c=0;return grid.find((_,i)=>(c+=mass[i])>=q)??grid.at(-1)}
     return {mean,sd,mass,uninformed:Math.max(...mass)-Math.min(...mass)<1e-8,low:quantile(.025),high:quantile(.975)};
   }
   const k=stats("k",K),phi=stats("phi",Phi);
   const denom=k.sd*phi.sd;
   const rho=denom<1e-10?null:Math.max(-1,Math.min(1,avg(a=>(a.k-k.mean)*(a.phi-phi.mean))/denom));
   const predict=x=>times.map((_,j)=>avg(s=>s[x][j]));
   const A=predict("A"),B=predict("B");
   const rmse=Math.sqrt(B.reduce((s,b,i)=>s+(b-obs.B[i])**2,0)/B.length);
   const information=weights.reduce((s,p)=>s+(p>0?p*Math.log2(p*weights.length):0),0);
   const winners=samples.filter((s,i)=>costs[i]-min<1e-8);
   const unique=key=>new Set(winners.map(s=>s[key])).size===1?winners[0][key]:null;
   return {mode,k,phi,rho,weights,A,B,rmse,mapK:unique("k"),mapPhi:unique("phi"),ties:winners.length,flat:Math.max(...costs)-min<1e-8,
     chi2:2*min,information:Math.max(0,information),map:winners.length===1?costs.indexOf(min):null};
 }
 function record(raw,sol,samples,mode="joint"){
   const model=validate(raw);
   const {snapshots,...diagnostics}=sol||{};
   const report={synthetic:true,model,indices:"zero-based XYZ",units:"mD, fraction, m³/d, h, kPa, m³",times,
     solver:D.config.version,dimensions,spacing_m:[dx,dy,dz],top_m:top,
     diagnostics,mode,samples:samples??null,posterior:null};
   if(samples)report.posterior=posterior(samples,{A:sol.A,B:sol.B,phi:model.boxes.at(-1).phi},model.noise,model.logNoise,mode);
   return report;
 }
 // Compare the complete solver output with a fresh run. File values never enter the solver.
 function differences(actual,saved){
   const errors=[];
   function compare(a,b,path){
     if(errors.length>=12)return;
     if(typeof a==="number"){
       if(!Number.isFinite(b)||Math.abs(a-b)>1e-8*Math.max(1,Math.abs(a)))errors.push(path);
     }else if(a&&typeof a==="object"){
       if(!b||typeof b!=="object"||Array.isArray(a)!==Array.isArray(b)||(Array.isArray(a)&&a.length!==b.length)){errors.push(path);return}
       for(const key of Object.keys(a))compare(a[key],b[key],path+"."+key);
     }else if(a!==b)errors.push(path);
   }
   compare(actual,saved,"record");
   return errors;
 }
 function worker(e){
   const {cmd,model}=e.data;
   const progress=(done,total)=>postMessage({done,total});
   try{
     const data=cmd==="solve"?forward(model,progress):ensemble(model,progress);
     postMessage({cmd,data});
   }catch(err){postMessage({error:err.message})}
 }
 return {version,defaults,validate,prepare,index,coords,metres,dimensions,K,Phi,times,forward,ensemble,posterior,record,differences,worker};
}
if(typeof module!=="undefined")module.exports=studioPhysics(require("./geo/discovery-engine.js"),require("./geo/discovery-volume.js"));

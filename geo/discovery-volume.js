"use strict";
// 3D survey. Flat order: x fastest, then depth z, then traverse y.
function discoveryVolume(E){
 const {nx,ny,nz,dx,dy,dz,source,screen,stations,times,top,N}=E.config;
 const size=nx*nz,n=size*ny,mid=(ny-1)/2,ns=stations*ny,origin=mid*stations+source;
 const V=dx*dy*dz,channels=[4,9,14],tolerance=1e-9,version="3D-FV-1",sigma=.25;
 const config={nx,ny,nz,stations,times,dx,dy,dz,top,N,channels,origin,version,sigma,budget:100,drill:18,price:12,rate:45,step:1,tolerance};
 const vec=len=>new Float64Array(len),arr=(len,f)=>Array.from({length:len},(_,i)=>f(i));
 const cell=(s,z)=>Math.floor(s/stations)*size+z*nx+2*(s%stations);
 const well=cell(origin,screen);
 const mean=a=>a.reduce((s,v)=>s+v,0)/a.length;
 // Reserve codes 0..428 for pressure so archived pressure-only experiments replay unchanged.
 const types=["phi","sand","temp","resistivity","reflection"];
 const sensors={
   pressure:{unit:"kPa",sigma,fee:config.price},
   phi:{unit:"1",sigma:.014,fee:10},sand:{unit:"1",sigma:.11,fee:8},
   temp:{unit:"°C",sigma:.6,fee:6},resistivity:{unit:"log10(Ω·m)",sigma:.06,fee:12},
   reflection:{unit:"R",sigma:.014,fee:9}
 };
 function encode(site,type,layer=1){
   if(!Number.isInteger(site)||site<0||site>=ns)throw Error("site");
   if(type==="pressure"&&[0,1,2].includes(layer))return site*3+layer;
   const j=types.indexOf(type);if(j<0)throw Error("channel");
   return 1000+j*ns+site;
 }
 function decode(q){
   if(!Number.isInteger(q)||q<0||(q>=ns*3&&q<1000)||q>=1000+types.length*ns)throw Error("observation");
   if(q<1000)return {site:Math.floor(q/3),type:"pressure",layer:q%3};
   return {site:(q-1000)%ns,type:types[Math.floor((q-1000)/ns)],layer:null};
 }
 function billFor(q,wells){
   const {type,site}=decode(q);
   return sensors[type].fee+(type==="reflection"||wells.has(site)?0:config.drill);
 }
 function validateActions(actions){
   if(!Array.isArray(actions)||actions.length>Math.floor(config.budget/6))throw Error("actions");
   const used=new Set([3*origin+1]),wells=new Set([origin]);
   let spent=0;
   for(const q of actions){
     const {type,site}=decode(q);
     spent+=billFor(q,wells);
     if(used.has(q)||spent>config.budget)throw Error("budget / duplicate");
     if(type!=="reflection")wells.add(site);
     used.add(q);
   }
   return spent;
 }
 function profile(fields,q){
   const {type,site}=decode(q);
   if(type==="pressure")throw Error("pressure requires FV");
   return arr(type==="reflection"?nz-1:nz,j=>{
     const i=cell(site,j);
     if(type==="resistivity")return Math.log10(.08/(fields.phi[i]*fields.water[i])**2);
     if(type==="reflection"){
       const a=fields.impedance[i],b=fields.impedance[i+nx];
       return (b-a)/(b+a);
     }
     return fields[type][i];
   });
 }
 const limits={temp:60,water:.65};
 // Each prior model is generated only once. Keep the log responses lazy by channel.
 function logLibrary(samples,rows,cells){
   const observed=new Map(),targets={};
   function observation(q){
     const {type}=decode(q);
     if(type==="pressure")return rows[q];
     if(!observed.has(q)){
       const a=samples.map(s=>profile(s,q));
       observed.set(q,a[0].map((_,i)=>E.feature(a.map(col=>col[i]))));
     }
     return observed.get(q);
   }
   function target(key){
     if(key==="k")return cells;
     if(!Object.hasOwn(limits,key))throw Error("attribute");
     return targets[key]??=arr(n,i=>E.feature(samples.map(s=>key==="temp"?s.temp[i]:Math.log10(s.water[i]))));
   }
   return {observation,target};
 }
 function world(seed,extended=false){
   const slice=E.geology(seed),k=vec(n),phi=vec(n);
   const out={k,phi};
   if(extended)for(const key of ["temp","sand","water","impedance"])out[key]=vec(n);
   if(extended==="truth")for(const key of ["oil","gas","fault","fracture","p0"])out[key]=vec(n);
   for(let y=0;y<ny;y++){
     const m=slice(y-mid);
     for(const key of Object.keys(out))out[key].set(m[key],y*size);
   }
   return out;
 }
 // Positive drawdown, no-flow faces. S is cell storage divided by dt.
 function solve({k,phi},{step=config.step,rate=config.rate,yScale=1,tol=tolerance,maxIt=500,progress}={}){
   if(![.125,.25,.5,1].includes(step)||!Number.isFinite(rate)||!Number.isFinite(yScale)||yScale<0||
     !(tol>0&&tol<1)||!Number.isInteger(maxIt)||maxIt<1||k.length!==n||phi.length!==n)throw Error("FV input");
   const S=vec(n),A=vec(n),inv=vec(n),X=vec(n),Y=vec(n),Z=vec(n);
   const Q=rate/86400,dt=step*3600;
   for(let j=0;j<n;j++){
     if(!(phi[j]>0&&phi[j]<1&&k[j]>=-12&&k[j]<=8))throw Error("rock");
     inv[j]=1e-3/(9.869233e-16*10**k[j]);
     A[j]=S[j]=phi[j]*1.4e-9*V/dt;
     function face(a,d,h,scale){
       const t=2*scale*V/(h*h*(inv[j]+inv[j-d]));
       a[j]=-t;A[j]+=t;A[j-d]+=t;
     }
     if(j%nx)face(X,1,dx,1);
     if(j>=size)face(Y,size,dy,yScale);
     if(j%size>=nx)face(Z,nx,dz,1);
   }
   // IC(0) is diagonal compensation by squared lower factors on this bipartite stencil.
   const L=vec(n),lx=vec(n),ly=vec(n),lz=vec(n);
   for(let i=0;i<n;i++){
     if(i)lx[i]=X[i]*L[i-1];
     if(i>=nx)lz[i]=Z[i]*L[i-nx];
     if(i>=size)ly[i]=Y[i]*L[i-size];
     const d=A[i]-lx[i]**2-ly[i]**2-lz[i]**2;
     if(!(d>0))throw Error("IC pivot");
     L[i]=1/Math.sqrt(d);
   }
   const u=vec(n),r=vec(n),z=vec(n),p=vec(n),ap=vec(n),rhs=vec(n);
   function multiply(v,out){
     for(let i=0;i<n;i++){
       let a=A[i]*v[i];
       if(i)a+=X[i]*v[i-1];
       if(i+1<n)a+=X[i+1]*v[i+1];
       if(i>=nx)a+=Z[i]*v[i-nx];
       if(i+nx<n)a+=Z[i+nx]*v[i+nx];
       if(i>=size)a+=Y[i]*v[i-size];
       if(i+size<n)a+=Y[i+size]*v[i+size];
       out[i]=a;
     }
   }
   function precondition(){
     for(let i=0;i<n;i++){
       let a=r[i];
       if(i)a-=lx[i]*z[i-1];
       if(i>=nx)a-=lz[i]*z[i-nx];
       if(i>=size)a-=ly[i]*z[i-size];
       z[i]=a*L[i];
     }
     let rz=0;
     for(let i=n-1;i>=0;i--){
       let a=z[i];
       if(i+1<n)a-=lx[i+1]*z[i+1];
       if(i+nx<n)a-=lz[i+nx]*z[i+nx];
       if(i+size<n)a-=ly[i+size]*z[i+size];
       z[i]=a*L[i];rz+=z[i]*r[i];
     }
     return rz;
   }
   function residual(){
     multiply(u,ap);let norm=0;
     for(let i=0;i<n;i++){r[i]=rhs[i]-ap[i];norm+=r[i]*r[i]}
     return Math.sqrt(norm);
   }
   const snapshots=[],log=[];
   const total=times.at(-1)/step;
   for(let j=1;j<=total;j++){
     for(let i=0;i<n;i++)rhs[i]=S[i]*u[i];
     rhs[well]+=Q;
     const norm=Math.sqrt(E.dot(rhs,rhs))||1;
     let err=residual()/norm,iterations=0,prev=0;
     while(err>tol&&iterations<maxIt){
       const rz=precondition(),beta=prev?rz/prev:0;
       for(let i=0;i<n;i++)p[i]=z[i]+beta*p[i];
       multiply(p,ap);
       const alpha=rz/E.dot(p,ap);prev=rz;
       let sum=0;
       for(let i=0;i<n;i++){
         u[i]+=alpha*p[i];r[i]-=alpha*ap[i];sum+=r[i]*r[i];
       }
       iterations++;err=Math.sqrt(sum)/norm;
       if(err<=tol){err=residual()/norm;prev=0}
     }
     if(!(err<=tol))throw Error("PCG · t="+j*step+" h · residual="+err);
     const closure=dt*(E.dot(S,u)-Q*j);
     log.push({hour:j*step,iterations,relativeResidual:err,closure});
     if(times.includes(j*step))snapshots.push(u.map(v=>v/1000));
     progress?.(j,total);
   }
   const signals=arr(ns*channels.length,id=>snapshots.map(a=>a[cell(Math.floor(id/3),channels[id%3])]));
   return {snapshots,signals,log};
 }
 // For each pilot station cache only prior responses, never experimental truth.
 function pilot(i){return world(0x71000000+i)}
 function responses(i){return solve(pilot(i)).signals.flat().map(v=>+v.toFixed(7))}
 function prior(cache,progress){
   if(cache.version!==version||cache.values?.length!==N)throw Error("prior");
   const samples=arr(N,i=>{
     if(cache.values[i].length!==ns*3*times.length||!cache.values[i].every(Number.isFinite))throw Error("prior row");
     const k=world(0x71000000+i,true);
     progress?.("prior",i+1,N);
     return k;
   });
   const cells=arr(n,j=>E.feature(samples.map(k=>k.k[j])));
   const rows=arr(ns*3,q=>arr(times.length,t=>E.feature(cache.values.map(a=>a[q*times.length+t]))));
   // Gram matrix of the log k anomalies, averaged over the volume.
   const gram=arr(N,()=>vec(N));
   for(const {v} of cells)for(let a=0;a<N;a++){
     const g=gram[a],scale=v[a]/n;
     for(let b=0;b<N;b++)g[b]+=scale*v[b];
   }
   return {cells,rows,gram,...logLibrary(samples,rows,cells)};
 }
 function plan(C,rows,gram,sigma){
   const factors=[];let gain=0,drop=0;
   for(const {v} of rows){
     const u=E.mul(C,v);
     for(const f of factors){
       const a=E.dot(f,v);for(let j=0;j<N;j++)u[j]-=a*f[j];
     }
     const d=sigma*sigma+Math.max(0,E.dot(v,u));
     gain+=.5*Math.log2(d/(sigma*sigma));
     const a=Math.sqrt(d);
     for(let j=0;j<N;j++)u[j]/=a;
     drop+=E.dot(u,E.mul(gram,u));
     factors.push(u);
   }
   return {gain,drop};
 }
 function experiment(seed,library,progress){
   if(!Number.isInteger(seed)||seed<1||seed>99999999)throw Error("seed");
   const hidden=world(seed,"truth"),truth=solve(hidden,{progress:(i,total)=>progress?.("solve",i,total)});
   const C=E.identity(),m=vec(N),wells=new Set([origin]),history=[],used=new Set();
   const initial=library.cells.map(c=>c.center);
   let budget=config.budget,result=null,estimate=null,extras=null;
   const designCache=new Map();
   function stats(rows){
     const k=vec(rows.length),sd=vec(rows.length);let vSum=0;
     for(let j=0;j<rows.length;j++){
       const {v,center}=rows[j],v2=Math.max(0,E.dot(v,E.mul(C,v)));
       k[j]=center+E.dot(m,v);sd[j]=Math.sqrt(v2);vSum+=v2;
     }
     return {k,sd,variance:vSum/rows.length};
   }
   function price(q){return billFor(q,wells)}
   function collect(q,free=false){
     if(result||used.has(q))throw Error("observation");
     const {site,type}=decode(q),{sigma,unit}=sensors[type];
     const bill=free?0:price(q);
     if(bill>budget)throw Error("budget");
     const rng=E.rng(seed^Math.imul(q+1,0x9e3779b1));
     const data=(type==="pressure"?truth.signals[q]:profile(hidden,q)).map(x=>x+sigma*rng.g());
     const rows=library.observation(q),{k,sd}=stats(rows);
     const {gain,drop}=plan(C,rows,library.gram,sigma);
     const {kl}=E.update(C,m,rows,sigma,data);
     budget-=bill;
     if(type!=="reflection")wells.add(site);
     used.add(q);
     const extra=type==="reflection"?{relativeZ:E.impedance(data),interfaces:data.flatMap((v,i)=>Math.abs(v)>3*sigma?[top+(i+1)*dz]:[])}:{};
     history.push({q,bill,gain,drop,kl,data,before:Array.from(k),sd:Array.from(sd),type,site,sigma,unit,...extra});
     estimate=null;extras=null;designCache.clear();
   }
   collect(origin*3+1,true);
   function current(){
     if(!estimate){
       estimate=stats(library.cells);
       estimate.probability=estimate.k.map((k,i)=>E.cdf((k-2)/Math.max(1e-12,estimate.sd[i])));
       estimate.expectedVolume=mean(estimate.probability)*n*V;
     }
     return estimate;
   }
   // Derived thermophysical proxies are evaluated separately from Darcy pressure.
   function resources(){
     if(!extras){
       const t=stats(library.target("temp")),w=stats(library.target("water"));
       const heat=t.k.map((v,i)=>E.cdf((v-limits.temp)/Math.max(t.sd[i],1e-12)));
       const hc=w.k.map((v,i)=>E.cdf((Math.log10(limits.water)-v)/Math.max(w.sd[i],1e-12)));
       extras={heat,hc,meanTemp:t.k,sdTemp:t.sd,meanLogSw:w.k,sdLogSw:w.sd};
     }
     return extras;
   }
   function scores(){
     const a=resources();
     const calc=(p,indicator)=>({
       volume:indicator.reduce((s,v)=>s+(v?V:0),0),
       expected:mean(p)*n*V,
       brier:mean(p.map((v,i)=>(v-indicator[i])**2))
     });
     return {hot:calc(a.heat,hidden.temp.map(v=>+(v>=limits.temp))),
       hydrocarbon:calc(a.hc,hidden.water.map(v=>+(v<=limits.water))),
       temperatureRMSE:Math.sqrt(mean(a.meanTemp.map((v,i)=>(v-hidden.temp[i])**2))),
       logSwRMSE:Math.sqrt(mean(a.meanLogSw.map((v,i)=>(v-Math.log10(hidden.water[i]))**2)))};
   }
   function reveal(target){
     if(result||!Number.isInteger(target)||target<0||target>=n)throw Error("target");
     const a=current(),k=hidden.k;
     const pre=k.map((x,i)=>(initial[i]-x)**2),err=k.map((x,i)=>a.k[i]-x);
     const slices=arr(ny,j=>{
       const sq=err.slice(j*size,(j+1)*size).map(x=>x*x);
       return {y:(j-mid)*dy,rmse:Math.sqrt(mean(sq)),prior:Math.sqrt(mean(pre.slice(j*size,(j+1)*size)))};
     });
     const volume=x=>x.reduce((sum,v)=>sum+(v>=2?V:0),0);
     const held=[],wellMSE=arr(ns,()=>null);
     library.rows.forEach((rows,q)=>{
       if(wells.has(Math.floor(q/3)))return;
       const pred=stats(rows).k;
       truth.signals[q].forEach((p,t)=>{
         const e=(p-pred[t])**2;
         held.push(e);wellMSE[Math.floor(q/3)]+=e/(times.length*channels.length);
       });
     });
     result={target,truth:k,err,slices,snapshots:truth.snapshots,log:truth.log,
       before:Math.sqrt(mean(pre)),after:Math.sqrt(mean(err.map(v=>v*v))),
       covered:mean(err.map((v,i)=>+(Math.abs(v)<=1.96*a.sd[i]))),
       inferred:volume(a.k),actual:volume(k),wellMSE,heldCount:held.length,heldRMSE:Math.sqrt(mean(held))};
   }
   function view(type="pressure",extended=false){
     if(!Object.hasOwn(sensors,type))throw Error("channel");
     const choices=designCache.get(type)||[];
     if(!result&&!designCache.has(type)){
       const count=type==="pressure"?ns*3:ns;
       for(let i=0;i<count;i++){
         const q=type==="pressure"?i:encode(i,type);
         if(!used.has(q))choices.push({q,bill:price(q),...plan(C,library.observation(q),library.gram,sensors[type].sigma)});
       }
     }
     if(!result)designCache.set(type,choices);
     const state={seed,initial,estimate:current(),choices:result?[]:structuredClone(choices),budget,history:structuredClone(history),result};
     if(extended){
       state.sensor=type;state.attributes=resources();
       if(result)state.result={...result,geology:hidden,quality:scores()};
     }
     return state;
   }
   return {view,collect:q=>collect(q),reveal};
 }
 return {config,world,solve,responses,prior,experiment,cell,sensors,limits,encode,decode,billFor,validateActions,profile};
}
function volumeWorker(){
 const engine=discoveryVolume(discoveryEngine());
 let game,lib;
 const progress=(phase,i,total)=>{if(i%4===0||i===total)postMessage({phase,i,total})};
 onmessage=({data:d})=>{
   try{
     if(d.cmd==="start"){
       lib??=engine.prior(d.cache,progress);
       const pending=engine.experiment(d.seed,lib,progress);
       for(const q of d.actions)pending.collect(q);
       if(d.target!=null)pending.reveal(d.target);
       game=pending;
     }else if(d.cmd==="collect")game.collect(d.q);
     else if(d.cmd==="reveal")game.reveal(d.target);
     else if(d.cmd!=="sensor")throw Error("command");
     postMessage({state:game.view(d.sensor||"pressure",true)});
   }catch(e){postMessage({error:e.message})}
 };
}
if(typeof module!=="undefined")module.exports=discoveryVolume;


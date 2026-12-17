"use strict";
// The worker owns the truth. Only observation rows, estimates and diagnostics cross the boundary.
function discoveryEngine(){
 const nx=25,nz=18,n=nx*nz,dx=40,dz=10,top=1200,ny=11,dy=40,
       N=96,source=6,screen=9,stations=13,times=[1,4,12,36],budget=100,
       cost={pressure:12,porosity:10,temperature:6,seismic:9,core:8},drill=18,
       noise={pressure:1.2,porosity:.014,temperature:.6,seismic:.014,core:.11};
 const arr=(m,f)=>Array.from({length:m},(_,i)=>f(i)),vec=m=>new Float64Array(m);
 const mean=a=>a.reduce((s,v)=>s+v,0)/a.length;
 const dot=(a,b)=>{let s=0;for(let i=0;i<a.length;i++)s+=a[i]*b[i];return s};
 const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
 function rng(seed){
   let s=seed>>>0;
   const u=()=>{s=(s+0x6d2b79f5)>>>0;let a=Math.imul(s^s>>>15,s|1);a^=a+Math.imul(a^a>>>7,a|61);return ((a^a>>>14)>>>0)/4294967296};
   return {u,g:()=>Math.sqrt(-2*Math.log(1-u()))*Math.cos(2*Math.PI*u())};
 }
 // Random Fourier series sampled at cell centres. y=0 is the actual exploration section.
 function geology(seed){
   const {u,g}=rng(seed);
   const field=(lx,lz)=>{const a=arr(20,()=>[g()/lx,g()/lz,g()/6,u()*Math.PI*2]);
     return (x,z,y)=>{let s=0;for(const [kx,kz,ky,p] of a)s+=Math.cos(x*kx+z*kz+y*ky+p);return s/Math.sqrt(10)}};
   const geo=field(7,10),sand=field(4.5,2.4),texture=field(2.5,1.4);
   const fx=12+6*u(),throwZ=1+2*u(),lens=4+16*u(),phase=u()*6.28;
   return function slice(y=0){
     const m={};
     for(const key of ["k","phi","temp","sand","oil","gas","water","fracture","p0","impedance","fault"])m[key]=vec(n);
     for(let i=0;i<n;i++){
       const x=i%nx,z=Math.floor(i/nx),w=geo(x,z,y),v=sand(x,z,y),r=texture(x,z,y);
       const offset=x-fx-.21*(z-9)-.16*y;
       const h=z-1.45*Math.sin(.27*x+.12*y)-.65*w-(offset>0?throwZ:0);
       const bed=Math.max(1.4-Math.abs(h-3),2.15-Math.abs(h-8),1.25-Math.abs(h-14));
       const l=Math.exp(-((x-lens)**2/38+(h-8)**2/10+y*y/40));
       const f=1/(1+Math.exp(-2.7*(bed+.36*v+.55*l)));
       const crack=Math.abs(offset+.25*r)<.78 && v>-.8?1:0;
       const phi=clamp(.065+.14*f+.012*r+.024*l,.035,.31);
       m.k[i]=clamp(-.38+2.2*f+.22*v+.11*r+.47*l+.5*crack,-1,3.3);
       m.sand[i]=f;m.phi[i]=phi;m.fracture[i]=crack;m.fault[i]=offset>0?1:0;
       const hc=.78*f*Math.exp(-((x-lens)**2/48+y*y/28))*clamp((11-z)/2,0,1);
       m.gas[i]=hc*clamp((8-z)/2,0,1);m.oil[i]=hc-m.gas[i];m.water[i]=1-hc;
       const depth=top+(z+.5)*dz;
       m.p0[i]=.101325+depth*.00980665;
       m.temp[i]=12+.032*depth+8*l+1.1*w+1.6*Math.sin(phase+.13*x)*f;
       m.impedance[i]=(2.68-1.67*phi)*(4.35-5.1*phi-.25*f);
     }
     return m;
   }
 }
 // Single-phase pressure drawdown, SI units. Backward Euler, closed boundaries.
 // Ordering by column keeps the Cholesky half-bandwidth equal to nz.
 function solve(model,{rate=45,step=.5,scale=1}={}){
   if(![.125,.25,.5,1].includes(step)||!(scale>0)||!Number.isFinite(scale)||!Number.isFinite(rate))throw Error("solver");
   const width=nz+1,A=vec(n*width),S=vec(n),B=vec(n),q=rate/86400;
   const index=j=>Math.floor(j/nz)+(j%nz)*nx;
   for(let j=0;j<n;j++){
     const i=index(j);
     S[j]=model.phi[i]*1.4e-9*dx*dz*dy/(step*3600);
     A[j*width]+=S[j];
     function face(d,areaOverLength){
       const b=index(j-d);
       const T=scale*9.869233e-16/.001*areaOverLength*2/(10**(-model.k[i])+10**(-model.k[b]));
       A[j*width]+=T;A[(j-d)*width]+=T;A[j*width+d]=-T;
     }
     if(j>=nz)face(nz,dz*dy/dx);
     if(j%nz)face(1,dx*dy/dz);
   }
   for(let j=0;j<n;j++){
     const a=j*width;
     for(let d=Math.min(j,nz);d>=0;d--){
       let s=A[a+d],b=(j-d)*width;
       for(let k=d+1;k<=Math.min(j,nz);k++)s-=A[a+k]*A[b+k-d];
       if(!d&&!(s>0))throw Error("SPD");
       A[a+d]=d?s/A[b]:Math.sqrt(s);
     }
   }
   const pressure=arr(stations,()=>[]),snapshots=[];
   for(let t=1;t<=36/step;t++){
     for(let j=0;j<n;j++){
       const a=j*width;
       let s=B[j]*S[j]+(j===source*nz+screen?q:0);
       for(let d=1;d<=Math.min(j,nz);d++)s-=A[a+d]*B[j-d];
       B[j]=s/A[a];
     }
     for(let j=n-1;j>=0;j--){
       let s=B[j];for(let d=1;d<=Math.min(n-1-j,nz);d++)s-=A[(j+d)*width+d]*B[j+d];
       B[j]=s/A[j*width];
     }
     if(times.includes(t*step)){
       pressure.forEach((p,x)=>p.push(B[x*2*nz+screen]/1000));
       const m=vec(n);B.forEach((p,j)=>m[index(j)]=p/1000);snapshots.push(m);
     }
   }
   return {pressure,snapshots,closure:dot(B,S)*step*3600-q*36*3600};
 }
 function forward(m){
   const {pressure,snapshots,closure}=solve(m);
   const col=(x,key)=>arr(nz,z=>m[key][2*x+z*nx]);
   const stationsData=arr(stations,x=>{
     const a=col(x,"impedance");
     return {pressure:pressure[x],core:col(x,"sand"),temperature:col(x,"temp"),porosity:col(x,"phi"),
       seismic:arr(nz-1,j=>(a[j+1]-a[j])/(a[j]+a[j+1]))};
   });
   return {stationsData,snapshots,closure};
 }
 function impedance(r){
   if(r.some(v=>!Number.isFinite(v)||Math.abs(v)>=1))throw Error("reflection");
   const z=[1];for(const v of r)z.push(z.at(-1)*(1+v)/(1-v));return z;
 }
 // Gaussian ensemble regression in anomaly coordinates. No hidden model in this ensemble.
 function feature(values){
   const center=mean(values);
   return {center,v:Float64Array.from(values,x=>(x-center)/Math.sqrt(N-1))};
 }
 function identity(){return arr(N,i=>{const v=vec(N);v[i]=1;return v})}
 function mul(C,v){const u=vec(N);for(let j=0;j<N;j++)u[j]=dot(C[j],v);return u}
 function update(C,m,rows,sigma,obs){
   let bits=0,kl=0;
   const start=obs?C.map(r=>r.slice()):null,old=obs?m.slice():null;
   // Conditional innovations add to the log determinant, including correlated channels.
   for(let j=0;j<rows.length;j++){
     const {center,v}=rows[j],u=mul(C,v),s2=sigma*sigma+Math.max(0,dot(v,u));
     bits+=.5*Math.log2(s2/(sigma*sigma));
     const e=obs?(obs[j]-center-dot(v,m))/s2:0;
     for(let i=0;i<N;i++){
       if(obs)m[i]+=e*u[i];
       const a=C[i],w=u[i]/s2;for(let k=0;k<N;k++)a[k]-=w*u[k];
     }
   }
   if(obs){
     // KL(post || prior) = E_post[log likelihood] - log marginal likelihood.
     const c=start;
     for(let j=0;j<rows.length;j++){
       const {center,v}=rows[j],u=mul(c,v),s2=sigma*sigma+dot(v,u);
       const e=obs[j]-center-dot(v,old);
       kl+=e*e/s2-((obs[j]-center-dot(v,m))**2+dot(v,mul(C,v)))/(sigma*sigma);
       for(let i=0;i<N;i++){
         old[i]+=e*u[i]/s2;
         for(let k=0;k<N;k++)c[i][k]-=u[i]*u[k]/s2;
       }
     }
   }
   return {bits,kl:obs?Math.max(0,bits+kl/(2*Math.LN2)):null};
 }
 function prior(progress){
   const samples=arr(N,i=>{
     const m=geology(0x71000000+i)(0);
     if(i%8===0)progress?.(i,N);
     return {k:m.k,data:forward(m).stationsData};
   });
   const cells=arr(n,j=>feature(samples.map(a=>a.k[j])));
   const design=arr(stations,x=>Object.fromEntries(Object.keys(cost).map(type=>[type,
     samples[0].data[x][type].map((_,j)=>feature(samples.map(a=>a.data[x][type][j]))) ])));
   progress?.(N,N);
   return {cells,design};
 }
 const config={nx,nz,ny,dx,dz,dy,top,times,screen,stations,budget,cost,drill,noise,N,source:source/2};
 // Normal CDF, A&S 26.2.17. Probability is conditional on the fitted Gaussian model.
 function cdf(x){
   if(!x)return .5;
   const t=1/(1+.2316419*Math.abs(x));
   const tail=.3989422804014327*Math.exp(-x*x/2)*t*(.319381530+t*(-.356563782+t*(1.781477937+t*(-1.821255978+t*1.330274429))));
   return x>0?1-tail:tail;
 }
 function game(seed,library){
   if(!Number.isInteger(seed)||seed<1||seed>99999999)throw Error("seed");
   const section=geology(seed),hidden=section(),obs=forward(hidden);
   const {cells,design}=library,C=identity(),m=vec(N),history=[],wells=new Set([source/2]);
   let remaining=budget,results=null;
   const calc=()=>{const k=[],sd=[];
     for(const {center,v} of cells){k.push(center+dot(v,m));sd.push(Math.sqrt(Math.max(0,dot(v,mul(C,v)))))}
     const probability=k.map((v,j)=>cdf((v-2)/Math.max(1e-12,sd[j])));
     return {k,sd,avg:mean(sd),probability,expectedArea:mean(probability)*n*dx*dz};
   };
   let estimate=calc();const initial=estimate;
   const used=(x,type)=>history.some(a=>a.x===x&&a.type===type);
   function price(x,type){return cost[type]+(type==="seismic"||wells.has(x)?0:drill)}
   function collect(x,type,first=false){
     if(results||!Number.isInteger(x)||x<0||x>=stations||!Object.hasOwn(cost,type)||used(x,type))throw Error("invalid observation");
     const bill=first?0:price(x,type);
     if(bill>remaining)throw Error("budget");
     const sigma=noise[type],rows=design[x][type],random=rng(seed^Math.imul(x+1,2654435761)^Math.imul(Object.keys(cost).indexOf(type)+1,0x45d9f3b));
     const data=obs.stationsData[x][type].map(v=>v+sigma*random.g());
     const before=estimate.avg,predicted=rows.map(a=>a.center+dot(a.v,m));
     const {bits,kl}=update(C,m,rows,sigma,data);
     estimate=calc();remaining-=bill;
     if(type!=="seismic")wells.add(x);
     history.push({type,x,bill,data,predicted,bits,kl,before,after:estimate.avg,
       ...(type==="seismic"?{relativeZ:impedance(data),interfaces:data.map((v,j)=>Math.abs(v)>3*sigma?top+(j+1)*dz:null).filter(Boolean)}:{})});
   }
   collect(source/2,"pressure",true);
   function reveal(target){
     if(results||!Number.isInteger(target)||target<0||target>=n)throw Error("target");
     const truth=Array.from(hidden.k),err=truth.map((k,i)=>estimate.k[i]-k);
     const rmse=k=>Math.sqrt(mean(truth.map((v,j)=>(v-k[j])**2)));
     const hi=solve(hidden,{scale:1.1}),lo=solve(hidden,{scale:.9});
     const max=Math.max(...truth),area=k=>k.filter(x=>x>=2).length*dx*dz;
     results={target,err,brier:mean(estimate.probability.map((v,i)=>(v-Number(truth[i]>=2))**2)),before:rmse(initial.k),after:rmse(estimate.k),truth,fields:hidden,area:area(truth),inferredArea:area(estimate.k),
       best:truth.indexOf(max),covered:mean(err.map((e,i)=>+(Math.abs(e)<=1.96*estimate.sd[i]))),
       pressure:obs.snapshots,closure:obs.closure,
       sensitivity:hi.pressure.map((r,i)=>r.map((v,t)=>(v-lo.pressure[i][t])/.2)),
       slices:arr(ny,j=>section(j-Math.floor(ny/2)))};
   }
   function view(){
     const choices=[];
     if(!results)for(let x=0;x<stations;x++)for(const type of Object.keys(cost)){
       if(used(x,type))continue;
       const bill=price(x,type),{bits}=update(C.map(r=>r.slice()),null,design[x][type],noise[type]);
       choices.push({x,type,bill,bits,ratio:bits/bill});
     }
     choices.sort((a,b)=>b.ratio-a.ratio);
     return {seed,remaining,history:structuredClone(history),wells:[...wells],estimate,initial,choices,results};
   }
   return {view,reveal,collect:(x,type)=>collect(x,type)};
 }
 return {config,cdf,geology,solve,forward,impedance,game,prior,update,feature,identity,mul,dot,rng};
}
function discoveryWorker(){
 const engine=discoveryEngine();
 let game,library;
 onmessage=({data:d})=>{
   try{
     if(d.cmd==="new"){
       library??=engine.prior((i,n)=>postMessage({progress:[i,n]}));
       const next=engine.game(d.seed,library);
       for(const a of d.actions||[])next.collect(a.x,a.type);
       if(d.target!=null)next.reveal(d.target);
       game=next;
     }else if(d.cmd==="observe")game.collect(d.x,d.type);
     else if(d.cmd==="reveal")game.reveal(d.target);
     else throw Error("command");
     postMessage({state:game.view()});
   }catch(e){postMessage({error:e.message})}
 };
}
if(typeof module!=="undefined")module.exports=discoveryEngine;


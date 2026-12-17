"use strict";
// Shared by the dedicated offline worker and the benchmark suite.
// Discovery order is x,z,y. The reservoir engine instead expects x,y,z.
function floodModel(E,D){
 const {nx,ny,nz,N,dx,dy,dz,top}=D.config;
 const X=9,Y=7,Z=5,L=X*Y,M=L*Z;
 const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
 const seq=(n,f)=>Array.from({length:n},(_,i)=>f(i));
 const index=(x,y,z)=>x+nx*(z+nz*y);
 const locate=i=>[i%nx,Math.floor(i/(nx*nz)),Math.floor(i/nx)%nz];
 const local=i=>[i%X,Math.floor(i/X)%Y,Math.floor(i/L)];
 function sector(target){
   if(!Number.isInteger(target)||target<0||target>=nx*ny*nz)throw Error("target");
   const [x,y,z]=locate(target);
   const start=[clamp(x-4,0,nx-X),clamp(y-3,0,ny-Y),clamp(z-2,0,nz-Z)];
   const ids=seq(M,i=>index(...local(i).map((v,j)=>v+start[j])));
   return {start,ids,focus:ids.indexOf(target)};
 }
 const position=i=>{
   const [x,y,z]=locate(i);return [(x+.5)*dx,(y-(ny-1)/2)*dy,top+(z+.5)*dz];
 };
 function wellLog(seed,x,y){
   const a=E.geology(seed)(y-5);
   const phi=seq(nz,j=>a.phi[x+j*nx]),imp=seq(nz,j=>a.impedance[x+j*nx]);
   return {phi,reflection:seq(nz-1,j=>(imp[j+1]-imp[j])/(imp[j+1]+imp[j]))};
 }
 function condition(v,C,m){
   const k=[],sd=[];
   for(const {center,v:a} of v){
     k.push(center+E.dot(a,m));sd.push(Math.sqrt(Math.max(0,E.dot(a,E.mul(C,a)))));
   }
   return {k,sd};
 }
 function prepare(s,cache,progress=()=>{},onPosterior){
   if(!s||s.meta!=="SYNTHETIC · "+D.config.version)throw Error("3D JSON");
   const {seed,actions,target}=s,box=sector(target),{ids,focus}=box;
   D.validateActions(actions);
   const lib=D.prior(cache,(phase,i,total)=>{if(i%8===0)progress(i,total)});
   const game=D.experiment(seed,lib);
   for(const q of actions)game.collect(q);
   game.reveal(target);
   const state=game.view(),C=E.identity(),m=new Float64Array(N);
   const cells=ids.map(i=>lib.cells[i]);
   for(const o of state.history)if(o.type==="pressure")E.update(C,m,lib.rows[o.q],D.config.sigma,o.data);
   const pressure=condition(cells,C,m);
   for(const o of state.history)if(o.type!=="pressure")E.update(C,m,lib.observation(o.q),o.sigma,o.data);
   const [x,y]=locate(target),truth=D.world(seed),trueLog=wellLog(seed,x,y);
   const logs=seq(N,j=>wellLog(0x71000000+j,x,y));
   const evidence={};
   for(const type of ["phi","reflection"]){
     const sigma=.014,random=E.rng(seed^Math.imul(y*nx+x+1,0x9e3779b1)^(type==="phi"?4117:8609));
     const rows=trueLog[type].map((_,i)=>E.feature(logs.map(v=>v[type][i])));
     const data=trueLog[type].map(value=>value+sigma*random.g());
     const before=condition(rows,C,m).k;
     const info=E.update(C,m,rows,sigma,data);
     evidence[type]={data,before,sigma,...info};
   }
   const joint=condition(cells,C,m);
   if(onPosterior)onPosterior(C,cells);
   const k=ids.map(i=>truth.k[i]),phi=ids.map(i=>truth.phi[i]);
   for(const model of [pressure,joint]){
     model.rmse=Math.sqrt(model.k.reduce((s,v,i)=>s+(v-k[i])**2,0)/M);
     model.coverage=model.k.filter((v,i)=>Math.abs(v-k[i])<=1.96*model.sd[i]).length/M;
   }
   // Defaults are candidate placements, not an optimum. A and B share a producer.
   const [cx,cy,cz]=local(focus);
   const far=cx>=4?cx-3:cx+3,side=cy>=3?cy-3:cy+3;
   const defaults={a:cz*L+cy*X+far,b:cz*L+side*X+cx,p:focus,rate:80,days:720,bhp:12,maxDt:8};
   return {...box,source:{meta:s.meta,seed,actions,target},truth:{k},phi,pressure,joint,evidence,defaults};
 }
 function config(g,v,id){
   if(!["A","B","P","J"].includes(id))throw Error("case");
   for(const key of ["a","b","p"])if(!Number.isInteger(v[key])||v[key]<0||v[key]>=M)throw Error("cell");
   if(new Set([v.a,v.b,v.p]).size!==3)throw Error("overlap");
   for(const [key,lo,hi] of [["rate",10,160],["days",60,1800],["bhp",10,12.9],["maxDt",1,12]]){
     if(!Number.isFinite(v[key])||v[key]<lo||v[key]>hi)throw Error(key);
   }
   const model=id==="P"?g.pressure:id==="J"?g.joint:g.truth;
   return {nx:X,ny:Y,nz:Z,length:X*dx,width:Y*dy,thickness:Z*dz,kyRatio:1,kzRatio:1,
     cells:model.k.map((log,i)=>({k:10**log,phi:g.phi[i]})),
     wells:[{type:"inject",cell:id==="B"?v.b:v.a,value:v.rate},{type:"produce",cell:v.p,value:v.bhp}],
     initialPressure:13,initialSw:.2,heterogeneity:0,rockC:.0006,fluidC:.0007,capillary:0,
     muOil:3,muWater:.7,days:v.days,maxDt:v.maxDt,frames:24};
 }
 function digest(r){
   const frames=r.frames.map(f=>{
     const q=f.oilRate+f.waterRate;
     return {day:f.t,oil:f.cumOil,water:f.cumWater,qo:f.t?f.oilRate:null,qw:f.t?f.waterRate:null,
       cut:q>0?100*f.waterRate/q:null,rf:100*f.recovery,iw:f.wells[0]?.bhp??null,
       sw:f.sw,p:f.pressure,error:f.materialError};
   });
   return {frames,bt:r.breakthrough,steps:r.steps,retries:r.rejected,oil0:r.oilInPlace,pv:r.poreVolume,
     injected:r.injectVolume,balance:r.materialError,residual:r.pressureResidual,
     maxBhp:Math.max(...frames.slice(1).map(f=>f.iw))};
 }
 function candidates(v){
   const [x,y,z]=local(v.p);
   const c=new Set([v.a,v.b]);
   for(const [a,b] of [[x+3,y],[x-3,y],[x,y+3],[x,y-3]])
     if(a>=0&&a<X&&b>=0&&b<Y)c.add(a+X*b+L*z);
   return [...c];
 }
 function frontier(rows){
   return rows.map(a=>({...a,efficient:!a.error&&!rows.some(b=>!b.error&&b.oil>=a.oil&&b.maxBhp<=a.maxBhp&&
     (b.oil>a.oil||b.maxBhp<a.maxBhp))})).sort((a,b)=>Number(!!a.error)-Number(!!b.error)||(b.oil-a.oil)||a.cell-b.cell);
 }
 return {X,Y,Z,L,M,candidates,frontier,prepare,config,sector,position,local,digest};
}
function floodPrepWorker(){
 const E=discoveryEngine(),D=discoveryVolume(E),F=floodModel(E,D);
 onmessage=({data:{source,cache}})=>{
   try{postMessage({model:F.prepare(source,cache,(i,total)=>postMessage({i,total}))})}
   catch(e){postMessage({error:e.message})}
 };
}
if(typeof module!=="undefined")module.exports=floodModel;


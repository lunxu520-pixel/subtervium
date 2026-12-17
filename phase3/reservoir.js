"use strict";
globalThis.Phase3Reservoir=(function createReservoir(){
"use strict";
const version="3.0.0", darcy=9.869233e-16*1e9*86400, water0=.2, residualOil=.2;
const defaults={nx:12,ny:8,nz:1,length:480,width:320,thickness:12,k:120,phi:.23,kyRatio:.65,kzRatio:.08,heterogeneity:.45,seed:42,initialPressure:22,injectRate:75,producerBhp:20,days:500,maxDt:6,initialSw:.2,rockC:.0006,fluidC:.0007,muOil:3,muWater:.7,capillary:.04,single:false,rateLimit:1e6,frames:35};
const bounds={nx:[2,48],ny:[1,48],nz:[1,6],length:[20,1e5],width:[10,1e5],thickness:[1,2000],k:[.01,1e5],phi:[.01,.65],kyRatio:[.001,100],kzRatio:[.0001,100],heterogeneity:[0,2],seed:[0,0xffffffff],initialPressure:[.1,150],injectRate:[0,1e5],producerBhp:[.1,150],days:[.001,3650],maxDt:[.001,180],initialSw:[.2,.8],rockC:[0,.05],fluidC:[0,.05],muOil:[.1,500],muWater:[.1,50],capillary:[0,2],rateLimit:[0,1e7],frames:[1,100]};
const integers=["nx","ny","nz","seed","frames"];
const sum=a=>a.reduce((s,x)=>s+x,0),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const fail=(en,zh)=>{throw new RangeError(en+" / "+zh);};
function validate(input){
 const c={...defaults,...input};
 for(const [key,[lo,hi]] of Object.entries(bounds))if(!Number.isFinite(c[key])||c[key]<lo||c[key]>hi||(integers.includes(key)&&!Number.isInteger(c[key])))fail("Invalid parameter "+key,"参数超出范围 "+key);
 if(c.nx*c.ny*c.nz>1600)fail("Grid limit: 1600 cells","网格上限 1600 格");
 return c;
}
function configure(input={}){
 const c=validate(input),n=c.nx*c.ny*c.nz,dx=c.length/c.nx,dy=c.width/c.ny,dz=c.thickness/c.nz;
 const arrays=()=>new Float64Array(n),k=arrays(),phi=arrays(),pv=arrays(),sw=arrays(),p=arrays();
 let seed=c.seed>>>0;
 function rand(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;}
 const modes=Array.from({length:8},()=>[.6+rand()*3.1,.6+rand()*3.1,.2+rand()*1.2,rand()*2*Math.PI]);
 for(let z=0;z<c.nz;z++)for(let y=0;y<c.ny;y++)for(let x=0;x<c.nx;x++){
  const i=x+c.nx*(y+c.ny*z),field=modes.reduce((s,[a,b,d,e])=>s+Math.cos(Math.PI*(a*(x+.5)/c.nx+b*(y+.5)/c.ny+d*(z+.5)/c.nz)+e),0)/2;
  const cell=c.cells?.[i]||{};
  k[i]=cell.k??c.k*Math.exp(c.heterogeneity*field);phi[i]=cell.phi??Math.max(.01,Math.min(.65,c.phi*(1+.12*c.heterogeneity*field)));
  if(!Number.isFinite(k[i])||k[i]<=0||k[i]>1e6||!Number.isFinite(phi[i])||phi[i]<.01||phi[i]>.65)fail("Invalid cell geology","单元地质参数无效");
  sw[i]=c.single?0:(cell.sw??c.initialSw);p[i]=cell.p??c.initialPressure;
  if(!Number.isFinite(sw[i])||(!c.single&&(sw[i]<water0||sw[i]>1-residualOil))||!Number.isFinite(p[i])||p[i]<.1||p[i]>150)fail("Invalid initial cell state","初始单元状态无效");
  pv[i]=dx*dy*dz*phi[i];
 }
 const edges=[],borders=[];
 const dirs=[[1,dx,dy*dz,1,"east","west"],[c.nx,dy,dx*dz,c.kyRatio,"north","south"],[c.nx*c.ny,dz,dx*dy,c.kzRatio,"bottom","top"]];
 for(let i=0;i<n;i++){
  const xyz=[i%c.nx,Math.floor(i/c.nx)%c.ny,Math.floor(i/(c.nx*c.ny))],dims=[c.nx,c.ny,c.nz];
  for(let a=0;a<3;a++){
   const [stride,d,area,ratio,pos,neg]=dirs[a];
   if(xyz[a]+1<dims[a]){
    const j=i+stride, fault=c.faces?.[i+":"+a]??1;
    if(!Number.isFinite(fault)||fault<.001||fault>1e3)fail("Invalid face multiplier","面传导倍率无效");
    edges.push({i,j,a,T:darcy*area/d*2*k[i]*k[j]/(k[i]+k[j])*ratio*fault});
   }
   for(const side of [xyz[a]===0&&neg,xyz[a]===dims[a]-1&&pos]){
    if(!side)continue;
    const b=c.boundaries?.[side];if(!b||b.type==="closed")continue;
    if(!["pressure","rate"].includes(b.type)||!Number.isFinite(b.value)||Math.abs(b.value)>1e6||(b.type==="pressure"&&b.value<=0)||!Number.isFinite(b.water??1)||(b.water??1)<0||(b.water??1)>1)fail("Invalid boundary","边界输入无效");
    borders.push({i,side,type:b.type,value:b.value,water:c.single?0:b.water??1,area,T:2*darcy*area/d*k[i]*ratio});
   }
  }
 }
 const sideArea={};for(const b of borders)sideArea[b.side]=(sideArea[b.side]||0)+b.area;
 for(const b of borders)if(b.type==="rate")b.value*=b.area/sideArea[b.side];
 const wells=(c.wells??[{cell:0,type:"inject",value:c.injectRate},{cell:n-1,type:"produce",value:c.producerBhp}]).map((w,j)=>{
  if(!Number.isInteger(w.cell)||w.cell<0||w.cell>=n||!Number.isFinite(w.value)||!(w.type==="inject"&&w.value>=0||w.type==="produce"&&w.value>0)||w.value>1e6)fail("Invalid well control","井控参数无效");
  const re=.28*Math.sqrt(Math.sqrt(c.kyRatio)*dx**2+dy**2/Math.sqrt(c.kyRatio))/(c.kyRatio**.25+c.kyRatio**-.25);
  if(re<=.1)fail("Well radius exceeds cell drainage radius","网格等效半径小于井径");
  return {...w,id:(w.type==="inject"?"I":"P")+(j+1),wi:darcy*2*Math.PI*k[w.cell]*Math.sqrt(c.kyRatio)*dz/Math.log(re/.1)};
 });
 if(wells.length>64)fail("Maximum 64 completions","最多 64 个完井单元");
 return {c,n,k,phi,pv,sw,p,pRef:p.slice(),edges,borders,wells,dx,dy,dz};
}
// Preconditioned conjugate gradient on the diagonal + symmetric face stencil.
function pressureSolve(diag,edges,trans,rhs,initial){
 const n=diag.length,x=new Float64Array(initial),r=new Float64Array(n),z=new Float64Array(n),d=new Float64Array(n),ad=new Float64Array(n);
 function apply(v,out){for(let i=0;i<n;i++)out[i]=diag[i]*v[i];for(let e=0;e<edges.length;e++){const {i,j}=edges[e];out[i]-=trans[e]*v[j];out[j]-=trans[e]*v[i];}}
 apply(x,ad);for(let i=0;i<n;i++){r[i]=rhs[i]-ad[i];d[i]=z[i]=r[i]/diag[i];}
 const tol=1e-8*Math.max(1,Math.sqrt(dot(r,r)))*.01+1e-10;let rz=dot(r,z),count=0,res=Math.sqrt(dot(r,r));
 while(res>tol&&count++<Math.min(5000,4*n+100)){
  apply(d,ad);const denom=dot(d,ad);
  if(!(denom>0))fail("Pressure matrix lost positive definiteness","压力矩阵失去正定性");
  const alpha=rz/denom;
  for(let i=0;i<n;i++){x[i]+=alpha*d[i];r[i]-=alpha*ad[i];z[i]=r[i]/diag[i];}
  const next=dot(r,z),beta=next/rz;for(let i=0;i<n;i++)d[i]=z[i]+beta*d[i];
  rz=next;res=Math.sqrt(dot(r,r));
 }
 if(res>tol||!Number.isFinite(res))fail("Pressure solve did not converge","压力迭代未收敛");
 return {x,count,res};
}
function step(g,dt){
 const {c,n,k,pv,p,sw,edges,borders,wells}=g,arr=()=>new Float64Array(n);
 const mob=arr(),fw=arr(),pc=arr(),seg=arr(),diag=arr(),rhs=arr(),volume=arr(),ct=c.fluidC+c.rockC;
 for(let i=0;i<n;i++){
  const s=Math.max(0,Math.min(1,(sw[i]-water0)/(1-water0-residualOil)));
  const lw=c.single?0:s*s/c.muWater,lo=c.single?1/c.muOil:(1-s)**2/c.muOil;
  mob[i]=lw+lo;fw[i]=lw/mob[i];seg[i]=lw*lo/mob[i];pc[i]=c.capillary*(1-s);
  diag[i]=pv[i]*ct/dt;rhs[i]=diag[i]*p[i];volume[i]=pv[i]*(1+ct*(p[i]-g.pRef[i]));
 }
 const trans=new Float64Array(edges.length);
 edges.forEach(({i,j,T},e)=>{trans[e]=T*2*mob[i]*mob[j]/(mob[i]+mob[j]);diag[i]+=trans[e];diag[j]+=trans[e];});
 for(const b of borders){if(b.type==="pressure"){const t=b.T*mob[b.i];diag[b.i]+=t;rhs[b.i]+=t*b.value;}else rhs[b.i]+=b.value;}
 const prods=wells.filter(w=>w.type==="produce"),share=c.rateLimit/Math.max(1,prods.length);
 for(const w of wells)if(w.type==="inject")rhs[w.cell]+=w.value;
 let sol,ctrl=prods.map(()=>1),converged=false;
 for(let iter=0;iter<32;iter++){
  const a=diag.slice(),b=rhs.slice();
  prods.forEach((w,j)=>{const i=w.cell,J=w.wi*mob[i];if(ctrl[j]===1){a[i]+=J;b[i]+=J*w.value;}else if(ctrl[j]===2)b[i]-=share;});
  if(ct===0&&!borders.some(b=>b.type==="pressure")&&!ctrl.some(s=>s===1)){
   if(Math.abs(sum(b))>1e-7)fail("Closed incompressible case has unbalanced rates","封闭不可压系统的净流量必须为零");
   const gauge=Math.max(1,a[0]);a[0]+=gauge;b[0]+=gauge*p[0];
  }
  sol=pressureSolve(a,edges,trans,b,p);
  const next=prods.map(w=>{const q=w.wi*mob[w.cell]*(sol.x[w.cell]-w.value);return q< -1e-8?0:q>share+1e-8?2:1;});
  if(next.every((v,j)=>v===ctrl[j])){converged=true;break;}ctrl=next;
 }
 if(!converged)fail("Well controls did not converge","井控迭代未收敛");
 const pn=sol.x,dw=arr(),out=arr(),capConductance=arr(),vx=arr(),vy=arr(),vz=arr(),vel=[vx,vy,vz];
 let inj=0,oilRate=0,waterRate=0,boundaryWater=0,boundaryOil=0;
 const external=(i,q,f)=>{dw[i]+=q*f;if(q<0)out[i]-=q;};
 for(const b of borders){
  const q=b.type==="rate"?b.value:b.T*mob[b.i]*(b.value-pn[b.i]),frac=q>=0?b.water:fw[b.i];
  external(b.i,q,frac);boundaryWater+=q*frac;boundaryOil+=q*(1-frac);
 }
 const wellRates=wells.map(w=>{
  const i=w.cell;if(w.type==="inject"){external(i,w.value,c.single?0:1);inj+=w.value;return {id:w.id,cell:i,oil:0,water:0,inj:w.value,bhp:pn[i]+w.value/(w.wi*mob[i])};}
  const rate=Math.min(share,Math.max(0,w.wi*mob[i]*(pn[i]-w.value))),oil=rate*(1-fw[i]),water=rate*fw[i];external(i,-rate,fw[i]);oilRate+=oil;waterRate+=water;
  return {id:w.id,cell:i,oil,water,inj:0,bhp:pn[i]-rate/(w.wi*mob[i])};
 });
 edges.forEach(({i,j,T,a},e)=>{
  const q=trans[e]*(pn[i]-pn[j]);
  const capFlux=T*(seg[i]+seg[j])/2*(pc[j]-pc[i]);
  const diffusion=T*(seg[i]+seg[j])/2*c.capillary/(1-water0-residualOil);
  capConductance[i]+=diffusion;capConductance[j]+=diffusion;
  const water=q*(q>=0?fw[i]:fw[j])+capFlux;
  dw[i]-=water;dw[j]+=water;out[q>=0?i:j]+=Math.abs(q);out[i]+=Math.abs(capFlux);out[j]+=Math.abs(capFlux);
  // Cell-centred flow vector; convert face rates to superficial velocity.
  const area=[g.dy*g.dz,g.dx*g.dz,g.dx*g.dy][a];
  vel[a][i]+=.5*q/area;vel[a][j]+=.5*q/area;
 });
 const sn=arr();let cfl=0,valid=true,invalidPressure=false;
 const mobilityRatio=Math.sqrt(c.muOil/c.muWater);
 const fractionSlopeBound=(mobilityRatio+1/mobilityRatio)/(1-water0-residualOil);
 for(let i=0;i<n;i++){
  const vn=pv[i]*(1+ct*(pn[i]-g.pRef[i]));sn[i]=(sw[i]*volume[i]+dt*dw[i])/vn;
  if(pn[i]<=0||vn<=0)invalidPressure=true;
  if(!Number.isFinite(sn[i])||sn[i]<-1e-10||sn[i]>1+1e-10||Math.abs(sn[i]-sw[i])>.10)valid=false;
  cfl=Math.max(cfl,dt*out[i]/Math.max(1e-10,volume[i]));
  if(!c.single&&dt*(out[i]*fractionSlopeBound+capConductance[i])/Math.max(1e-10,volume[i])>.85)valid=false;
 }
 return {pn,sn,valid:valid&&!invalidPressure&&(c.single||cfl<=.35),invalidPressure,cfl,vx,vy,vz,inj,oilRate,waterRate,boundaryWater,boundaryOil,wellRates,res:sol.res,iterations:sol.count};
}
function run(config={},progress=()=>{}){
 const g=configure(config),{c,n,pv}=g,ct=c.rockC+c.fluidC;
 // Optional single change of controls between saved frames. Reuse well validation
 // and indices only. Storage, saturation, pressure and the time step stay continuous.
 const change=c.wellChange;
 let replacement;
 if(change!=null){
  if(!Number.isInteger(change.afterFrame)||change.afterFrame<1||change.afterFrame>=c.frames||!Array.isArray(change.wells)||!change.wells.length)fail("Invalid well change","无效的井位切换");
  replacement=configure({...c,wellChange:null,wells:change.wells}).wells;
 }
 const poreVolume=sum(pv),oilInPlace=pv.reduce((v,cellPV,i)=>v+cellPV*(1-g.sw[i]),0),water0vol=poreVolume-oilInPlace;
 let t=0,dt=c.maxDt,steps=0,rejected=0,iterations=0,cumOil=0,cumWater=0,totalInject=0,boundW=0,boundO=0,breakthrough=null,materialError=0,pressureResidual=0;
 const frames=[],initial={oilRate:0,waterRate:0,wellRates:[],vx:new Float64Array(n),vy:new Float64Array(n),vz:new Float64Array(n)};
 function frame(s){
  frames.push({t,pressure:g.p.slice(),sw:g.sw.slice(),vx:s.vx,vy:s.vy,vz:s.vz,oilRate:s.oilRate,waterRate:s.waterRate,cumOil,cumWater,recovery:cumOil/oilInPlace,wells:s.wellRates.map(w=>({...w})),materialError});
  progress(t/c.days);
 }
 frame(initial);
 for(let f=1;f<=c.frames;f++){
  if(replacement&&f===change.afterFrame+1)g.wells=replacement;
  const target=c.days*f/c.frames;let s;
  while(target-t>1e-11*Math.max(1,c.days)){
   if(steps+rejected>=20000)fail("Time-step budget reached. Reduce duration or refine controls","超过步数预算，请缩短模拟时间或调整工况");
   dt=Math.min(dt,c.maxDt,target-t);s=step(g,dt);
   if(!s.valid){dt*=.5;rejected++;if(dt<1e-6)fail("Unstable step or nonpositive absolute pressure","时间步不可稳定推进或绝压非正");continue;}
   t+=dt;steps++;iterations+=s.iterations;pressureResidual=Math.max(pressureResidual,s.res);
   cumOil+=s.oilRate*dt;cumWater+=s.waterRate*dt;totalInject+=s.inj*dt;boundW+=s.boundaryWater*dt;boundO+=s.boundaryOil*dt;
   g.p=s.pn;g.sw=s.sn;
   let vo=0,vw=0;for(let i=0;i<n;i++){const v=pv[i]*(1+ct*(g.p[i]-g.pRef[i]));vw+=v*g.sw[i];vo+=v*(1-g.sw[i]);}
   const waterError=vw-water0vol-totalInject*(c.single?0:1)-boundW+cumWater;
   const oilError=vo-oilInPlace-totalInject*(c.single?1:0)-boundO+cumOil;
   materialError=Math.max(materialError,Math.abs(waterError)/poreVolume,Math.abs(oilError)/poreVolume);
   if(materialError>1e-6)fail("Phase inventory tolerance exceeded","相体积守恒超限");
   if(breakthrough===null&&s.waterRate>0&&s.waterRate/(s.oilRate+s.waterRate)>=.01)breakthrough=t;
   dt=Math.min(c.maxDt,dt*1.35);
  }
  frame(s||initial);
 }
 return {version,frames,oilInPlace,poreVolume,cumOil,cumWater,recovery:cumOil/oilInPlace,breakthrough,materialError,pressureResidual,steps,rejected,iterations,injectVolume:totalInject,boundaryOil:boundO,boundaryWater:boundW,nx:c.nx,ny:c.ny,nz:c.nz,k:g.k,phi:g.phi,wells:g.wells};
}
function workerSource(){
 return "const M=("+createReservoir.toString()+")();onmessage=e=>{try{const result=M.run(e.data,f=>postMessage({progress:f}));postMessage({result});}catch(err){postMessage({error:err.message});}};";
}
return {version,defaults,bounds,configure,run,workerSource};
})();
if(typeof module!=="undefined")module.exports=globalThis.Phase3Reservoir;

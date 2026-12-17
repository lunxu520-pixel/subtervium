globalThis.Phase3WorkerMain=function(){
globalThis.Phase3Math=(function(){
"use strict";
function bounded(x,lo,hi,name="input"){if(!Number.isFinite(x)||x<lo||x>hi)throw RangeError(`${name} ∉ [${lo}, ${hi}]`);return x;}
function bisect(f,a,b,tol=1e-9){let fa=f(a),fb=f(b);if(!Number.isFinite(fa+fb)||fa*fb>0)throw RangeError("Root not bracketed");if(!fa)return a;if(!fb)return b;for(let i=0;i<100;i++){const c=(a+b)/2,fc=f(c);if(!Number.isFinite(fc))throw RangeError("Nonfinite residual");if(Math.abs(fc)<tol||b-a<tol)return c;if(Math.sign(fc)===Math.sign(fa)){a=c;fa=fc;}else b=c;}return (a+b)/2;}
function rng(seed){let s=seed>>>0;return ()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return (s+.5)/4294967296;};}
function normal(r){return Math.sqrt(-2*Math.log(r()))*Math.cos(2*Math.PI*r());}
function quantile(sorted,p){bounded(p,0,1);if(!sorted.length)throw RangeError("Empty sample");const pos=p*(sorted.length-1),i=Math.floor(pos);return sorted[i]+(pos-i)*((sorted[i+1]??sorted[i])-sorted[i]);}
function rk4(f,t,y,h){const a=f(t,y),b=f(t+h/2,y+h*a/2),c=f(t+h/2,y+h*b/2),d=f(t+h,y+h*c);return y+h*(a+2*b+2*c+d)/6;}
function interpolate(xs,ys,x){if(xs.length<2||xs.length!==ys.length||xs.some((v,i)=>i&&v<=xs[i-1]))throw RangeError("Interpolation axis");bounded(x,xs[0],xs.at(-1));let j=1;while(j<xs.length-1&&xs[j]<x)j++;return ys[j-1]+(ys[j]-ys[j-1])*(x-xs[j-1])/(xs[j]-xs[j-1]);}
function integrate(xs,ys){if(xs.length!==ys.length||xs.length<2)throw RangeError("Integration axis");let s=0;for(let j=1;j<xs.length;j++){if(xs[j]<=xs[j-1])throw RangeError("Unordered axis");s+=(xs[j]-xs[j-1])*(ys[j-1]+ys[j])/2;}return s;}
function regress(x,y){if(x.length<2||x.length!==y.length)throw RangeError("Insufficient data");const mean=a=>a.reduce((s,n)=>s+n,0)/a.length,xb=mean(x),yb=mean(y),xx=x.reduce((s,v)=>s+(v-xb)**2,0);if(!xx)throw RangeError("No predictor variance");const slope=x.reduce((s,v,j)=>s+(v-xb)*(y[j]-yb),0)/xx,intercept=yb-slope*xb;return {slope,intercept,rmse:Math.sqrt(mean(x.map((v,j)=>(y[j]-slope*v-intercept)**2)))};}
function cg(multiply,b,tol=1e-10,max=500){const n=b.length,x=new Float64Array(n),r=Float64Array.from(b),p=r.slice(),dot=(a,c)=>a.reduce((s,v,j)=>s+v*c[j],0);let rr=dot(r,r),scale=Math.max(1,Math.sqrt(rr)),k=0;while(Math.sqrt(rr)>tol*scale&&k++<max){const ap=multiply(p),den=dot(p,ap);if(!(den>0))throw RangeError("Matrix must be positive definite");const alpha=rr/den;for(let j=0;j<n;j++){x[j]+=alpha*p[j];r[j]-=alpha*ap[j];}const next=dot(r,r);for(let j=0;j<n;j++)p[j]=r[j]+next/rr*p[j];rr=next;}if(Math.sqrt(rr)>tol*scale)throw RangeError("CG failed to converge");return {x,iterations:k,residual:Math.sqrt(rr)};}
function fvStep(amount,flux,dt){if(flux.length!==amount.length+1)throw RangeError("Face count");return Float64Array.from(amount,(v,i)=>v+dt*(flux[i]-flux[i+1]));}
function optimize1(f,lo,hi){for(let k=0;k<70;k++){let a=lo+(hi-lo)/3,b=hi-(hi-lo)/3;if(f(a)<f(b))hi=b;else lo=a;}return (lo+hi)/2;}
function gasDensity(pMPa,tempC,molarMass,z=1){return bounded(pMPa,1e-6,200)*1e6*molarMass/(8.314462618*(bounded(tempC,-270,650)+273.15)*z);}
return {bounded,bisect,rng,normal,quantile,rk4,interpolate,integrate,regress,cg,fvStep,optimize1,gasDensity,version:"3.0.0"};
})();
if(typeof module!=='undefined')module.exports=Phase3Math;

;
"use strict";
globalThis.Phase3Suite=(()=>{
 const labs={};
 const bi=s=>s.split("|");
 function input(key,label,unit,value,min,max,choices){return {key,label:bi(label),unit,value,min,max,choices:choices?.map(bi)};}
 function column(key,label,unit=""){return {key,label:bi(label),unit};}
 function register(id,spec){labs[id]={...spec,id};}
 function validate(spec,v){for(const f of spec.inputs){if(f.type==="text"){if(typeof v[f.key]!=="string"||v[f.key].length>30000)throw RangeError(f.key);continue;}
 const n=v[f.key];Phase3Math.bounded(n,f.min,f.max,f.key);if((f.choices||f.integer)&&!Number.isInteger(n))throw RangeError(f.key);}}
 function run(id,v,progress=()=>{}){const spec=labs[id];validate(spec,v);const r=spec.run(v,progress);if(!r.rows.length||r.rows.some(row=>r.columns.some(c=>!Number.isFinite(row[c.key]))))throw Error("Nonfinite output / 输出超出模型范围");return r;}
 const defaults=id=>Object.fromEntries(labs[id].inputs.map(f=>[f.key,f.value]));
 return {labs,input,column,bi,register,validate,run,defaults};
})();

;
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

;
"use strict";
// Inputs use engineering SI. The steady march is second-order in space; the
// transient advances fluid + wall energy in finite-volume cells at CFL <= 0.8.
function createPhase3Flow(){
  const defaults = Object.freeze({
    lengthKm:12, liquidM3d:2400, gasKgS:1.2, inletMPa:12, inletC:60, seaC:4,
    diameter:.24, wallMm:14, insulationMm:36, jacketMm:5, insulationK:.16,
    elevationM:80, sagM:30, oilDensity:850, waterCut:20, oilVisc:12,
    gasZ:.9, gasMW:18, jt:1.5, roughMm:.045, waxC:28, gasCp:2300,
    hydrateLowP:4, hydrateHighP:15, hydrateLowC:5, hydrateHighC:18,
    asphLowP:6, asphHighP:9, asphTestC:45, asphBandC:5,
    thicknessLoss:.24, corrosionLimit:.3, viscosityLimit:100,
    shutHours:10, restartHours:5, shutMPa:10, cells:60
  });
  const ranges={
    lengthKm:[.1,100],liquidM3d:[1,30000],gasKgS:[0,20],inletMPa:[.5,40],inletC:[0,120],seaC:[-2,40],
    diameter:[.08,.9],wallMm:[2,60],insulationMm:[0,180],jacketMm:[0,30],insulationK:[.035,1],
    elevationM:[-1500,1500],sagM:[0,600],oilDensity:[650,1050],waterCut:[0,100],oilVisc:[.5,3000],
    gasZ:[.5,1.2],gasMW:[16,45],jt:[0,8],roughMm:[.001,1],waxC:[-10,80],gasCp:[1300,4000],
    hydrateLowP:[.1,60],hydrateHighP:[.1,60],hydrateLowC:[-15,50],hydrateHighC:[-15,50],
    asphLowP:[.1,60],asphHighP:[.1,60],asphTestC:[0,100],asphBandC:[.1,30],
    thicknessLoss:[0,10],corrosionLimit:[.01,5],viscosityLimit:[1,1e4],
    shutHours:[0,120],restartHours:[0,72],shutMPa:[.2,45],cells:[8,200]
  };
  const refs=[
    ["Lienhard & Lienhard · A Heat Transfer Textbook","https://ahtt.mit.edu/"],
    ["Beggs & Brill · A study of two-phase flow in inclined pipes","https://doi.org/10.2118/4007-PA"],
    ["Whitson · Revised horizontal flow-pattern map","https://wiki.whitson.com/pipeflow/correlations/beggs_brill/index.html"],
    ["Ruppel & Waite · Hydrate formation and breakdown","https://doi.org/10.1029/2018JB016459"],
    ["ASTM D8420 · Wax appearance temperature","https://www.astm.org/d8420-21.html"]
  ];
  function configuration(raw={}){
    const c={...defaults,...raw};
    for(const [k,[lo,hi]] of Object.entries(ranges))if(!Number.isFinite(c[k])||c[k]<lo||c[k]>hi)throw RangeError(k+" ∉ ["+lo+", "+hi+"]");
    if(!Number.isInteger(c.cells)||c.hydrateHighP<=c.hydrateLowP||c.hydrateHighC<=c.hydrateLowC||c.asphHighP<=c.asphLowP)throw RangeError("Invalid grid or laboratory envelope / 网格或实验包络无效");
    return c;
  }
  function thermal(c){
    const ri=c.diameter/2,rs=ri+c.wallMm/1000,rf=rs+c.insulationMm/1000,rj=rf+c.jacketMm/1000,pi=Math.PI;
    const riFilm=1/(2*pi*ri*550);
    const resistance=riFilm+Math.log(rs/ri)/(2*pi*45)+Math.log(rf/rs)/(2*pi*c.insulationK)+Math.log(rj/rf)/(2*pi*.4)+1/(2*pi*rj*120);
    const wallCapacity=pi*((rs**2-ri**2)*7850*490+(rf**2-rs**2)*700*1800+(rj**2-rf**2)*950*1800);
    return {resistance,riFilm,wallCapacity,area:pi*ri*ri};
  }
  function material(c,p,t,h,properties={}){
    if(!(p>.15&&p<75&&t>-30&&t<165))throw RangeError("Pressure/temperature outside marching domain · 压力或温度超出积分范围");
    const fw=c.waterCut/100;
    const oilMass=c.liquidM3d/86400*(1-fw)*c.oilDensity,waterMass=c.liquidM3d/86400*fw*1000,ml=oilMass+waterMass;
    const oilRho=properties.oilRho??c.oilDensity*Math.exp(.0007*(p-c.inletMPa)-.0007*(t-c.inletC)),rhoG=p*1e6*c.gasMW/(8314.462618*c.gasZ*(t+273.15));
    const gl=c.gasKgS/rhoG,liq=oilMass/oilRho+waterMass/1000,q=liq+gl;
    const velocity=q/h.area,liquidFrac=liq/q,rho=(ml+c.gasKgS)/q;
    const muOil=properties.muOil??c.oilVisc*Math.exp(.025*(c.inletC-t));
    const muL=(oilMass/oilRho*muOil+waterMass/1000*1)/liq;
    const mu=(liquidFrac*muL+(1-liquidFrac)*.014)*.001,re=rho*velocity*c.diameter/mu;
    let f=64/re;
    if(re>1000){
      const a=(2.457*Math.log(1/((7/re)**.9+.27*c.roughMm*.001/c.diameter)))**16,b=(37530/re)**16;
      f=8*((8/re)**12+(a+b)**-1.5)**(1/12);
    }
    const heatFlow=oilMass*2150+waterMass*4180+c.gasKgS*c.gasCp;
    return {rho,rhoG,velocity,liquidFrac,muOil,re,f,heatFlow,capacity:h.wallCapacity+h.area*heatFlow/q,jtEff:c.jt*c.gasKgS*c.gasCp/heatFlow};
  }
  function elevation(c,x){return c.elevationM*x-c.sagM*Math.sin(Math.PI*x);}
  function gradient(c,p,t,x,h){
    const f=material(c,p,t,h),dzdx=(c.elevationM-c.sagM*Math.PI*Math.cos(Math.PI*x))/(c.lengthKm*1000);
    const pSlope=-(f.f*f.rho*f.velocity**2/(2*c.diameter)+f.rho*9.80665*dzdx)/1e6;
    return [pSlope,-(t-c.seaC)/(h.resistance*f.heatFlow)+f.jtEff*pSlope];
  }
  function risk(c,p,t,w,m,flowing=true){
    const hydrateEq=p<c.hydrateLowP||p>c.hydrateHighP?null:c.hydrateLowC+(c.hydrateHighC-c.hydrateLowC)*Math.log(p/c.hydrateLowP)/Math.log(c.hydrateHighP/c.hydrateLowP);
    const gasWet=c.gasKgS>0&&c.waterCut>0;
    const l=m.liquidFrac,fr=m.velocity**2/(9.80665*c.diameter);
    const slug=flowing&&c.gasKgS>0&&l>=.01&&fr>.1*l**-1.4516&&fr<=(l<.4?316*l**.302:.5*l**-6.738);
    const inThermalBand=Math.abs(t-c.asphTestC)<=c.asphBandC;
    return {hydrate:!gasWet?false:hydrateEq===null?null:t<=hydrateEq,hydrateEq,
      wax:c.waterCut<100&&w<=c.waxC,asphaltene:c.waterCut>=100?false:!inThermalBand?null:p>=c.asphLowP&&p<=c.asphHighP,
      intermittent:slug,corrosion:c.waterCut>0&&c.thicknessLoss>=c.corrosionLimit,viscous:c.waterCut<100&&m.muOil>=c.viscosityLimit};
  }
  function solve(raw={}){
    const c=configuration(raw),h=thermal(c),dx=c.lengthKm*1000/c.cells,profile=[];
    let p=c.inletMPa,t=c.inletC;
    for(let i=0;i<=c.cells;i++){
      const x=i/c.cells,m=material(c,p,t,h),wall=t-(t-c.seaC)*h.riFilm/h.resistance;
      profile.push({km:x*c.lengthKm,pMPa:p,tempC:t,wallC:wall,zM:elevation(c,x),...m,risk:risk(c,p,t,wall,m)});
      if(i===c.cells)break;
      const [dp,dt]=gradient(c,p,t,x,h),[dp2,dt2]=gradient(c,p+dp*dx/2,t+dt*dx/2,x+.5/c.cells,h);
      p+=dp2*dx;t+=dt2*dx;
    }
    return {config:c,profile,outletMPa:p,outletC:t,lossMPa:c.inletMPa-p,thermal:h};
  }
  function cycle(raw={},progress=()=>{}){
    const steady=solve(raw),c=steady.config,h=steady.thermal,dx=c.lengthKm*1000/c.cells;
    // A cell carries temperature at its downstream sample. Coefficients are frozen at steady state.
    const cells=steady.profile.slice(1),t=cells.map(r=>r.tempC),frames=[];
    function record(hours,restart){
      const inlet=restart?c.inletC:t[0];
      const profile=cells.map((r,i)=>{
        const p=restart?r.pMPa:c.shutMPa,wall=restart?t[i]-(t[i]-c.seaC)*h.riFilm/h.resistance:t[i];
        const m=material(c,p,t[i],h);
        return {km:r.km,pMPa:p,tempC:t[i],wallC:wall,risk:risk(c,p,t[i],wall,m,restart)};
      });
      frames.push({hours,stage:restart?"restart":"shutdown",inletC:inlet,tempC:t.slice(),outletC:t.at(-1),profile});
    }
    record(0,false);
    if(c.shutHours>0){
      const dt=c.shutHours*3600/20;
      for(let k=1;k<=20;k++){
        for(let i=0;i<t.length;i++)t[i]=c.seaC+(t[i]-c.seaC)*Math.exp(-dt/(cells[i].capacity*h.resistance));
        record(c.shutHours*k/20,false);progress(k/44);
      }
    }
    if(c.restartHours>0){
      const frameSeconds=3600*c.restartHours/24;
      const speed=Math.max(...cells.map(r=>r.heatFlow/r.capacity));
      const steps=Math.max(1,Math.ceil(frameSeconds*speed/(.8*dx)));
      if(steps*24*c.cells>4e6)throw RangeError("Transient cell-step budget exceeded · 请减少时间或网格");
      const dt=frameSeconds/steps;
      for(let k=1;k<=24;k++){
        for(let n=0;n<steps;n++){
          for(let i=t.length-1;i>=0;i--){
            const r=cells[i],up=i?t[i-1]:c.inletC,pUp=i?cells[i-1].pMPa:c.inletMPa;
            const courant=r.heatFlow/r.capacity*dt/dx;
            const advected=t[i]+courant*(up-t[i]+r.jtEff*(r.pMPa-pUp));
            t[i]=c.seaC+(advected-c.seaC)*Math.exp(-dt/(r.capacity*h.resistance));
          }
        }
        record(c.shutHours+c.restartHours*k/24,true);progress((20+k)/44);
      }
    }
    return {...steady,frames};
  }
  function intervals(profile,key){
    const out=[];let current=null;
    for(let i=1;i<profile.length;i++){
      const active=profile[i].risk[key];
      if(active===true){if(current)current[1]=profile[i].km;else{current=[profile[i-1].km,profile[i].km];out.push(current);}}else current=null;
    }
    return out;
  }
  return {version:"3.0.0",defaults,ranges,refs,solve,cycle,thermal,intervals,configuration,material,risk,elevation};
}
globalThis.Phase3Flow=createPhase3Flow();
if(typeof module!=="undefined")module.exports=globalThis.Phase3Flow;


;
"use strict";
// Directed gathering trees with optional separator branches. Pressures are solved
// backward, masses and sensible enthalpy forward; active wells use bounded linear IPR.
globalThis.Phase3Network=(()=>{
  const types=["reservoir","producer","injector","tree","manifold","pipe","pump","separator","compressor","riser","fpso","platform","control"];
  const names={reservoir:["油藏","Reservoir"],producer:["生产井","Producer"],injector:["注入井","Injector"],tree:["水下采油树","Subsea tree"],manifold:["管汇","Manifold"],pipe:["回接管线","Flowline"],pump:["海底增压泵","Subsea pump"],separator:["气液分离器","Separator"],compressor:["压缩机","Compressor"],riser:["立管","Riser"],fpso:["FPSO","FPSO"],platform:["固定平台","Fixed platform"],control:["控制模块","Controller"]};
  const labels=[["浅海固定平台","Shallow fixed platform"],["深海 FPSO","Deepwater FPSO"],["多油藏联合回接","Multi-field tieback"],["海底增压","Subsea boosting"],["海底工厂","Subsea factory"],["全电式水下系统","All-electric subsea"]];
  const refs=[["EPANET 2.2 User Manual (continuity, pipe and pump curves)","https://nepis.epa.gov/Exe/ZyPURL.cgi?Dockey=P10113EM.txt"],["Economides et al. · Petroleum Production Systems","https://eu.pearson.com/petroleum-production-systems/9780137033256"],["Equinor · Åsgard subsea compression","https://www.equinor.com/news/20250926-phase-2-asgard-subsea-compression"]];
  function node(type,id,x=50,y=50){
    if(!types.includes(type))throw RangeError("Unknown component");
    const common={id,type,x,y,online:true};
    switch(type){
      case "reservoir":return {...common,pressure:22,temp:65};
      case "producer":return {...common,pi:300,potential:3500,gasRatio:.02,lift:8};
      case "injector":return {...common,inject:800,boost:10,eff:.75};
      case "pipe":case "riser":return {...common,length:type==="pipe"?15:.8,d:.22,rise:type==="pipe"?0:600,f:.02,u:3};
      case "pump":case "compressor":return {...common,boost:3,free:type==="pump"?8000:12000,eff:.75};
      case "fpso":case "platform":return {...common,pressure:2,cap:5200};
      case "separator":return {...common,cap:4500,loss:.15};
      case "tree":case "manifold":return {...common,loss:.08};
      default:return common;
    }
  }
  function template(idx=1){
    const g={version:1,sea:4,rho:850,gasDensity:70,nodes:[],edges:[]};
    function put(type,id,x,y,override){g.nodes.push({...node(type,id,x,y),...override});}
    function connect(a,b,phase="mix"){g.edges.push({from:a,to:b,phase});}
    put("reservoir","R1",7,32);put("producer","W1",22,32);put("tree","XT",37,32);put("manifold","M",53,32);
    connect("R1","W1","context");connect("W1","XT");connect("XT","M");
    let tail="M";
    if(idx===2){put("reservoir","R2",7,67,{pressure:24});put("producer","W2",25,67,{potential:2800,pi:220});connect("R2","W2","context");connect("W2","M");}
    if(idx===3||idx===5){put("pump","P",68,32);connect(tail,"P");tail="P";}
    if(idx===4){
      put("separator","SEP",66,31);put("compressor","C",80,14);put("pump","P",80,50);connect(tail,"SEP");connect("SEP","P","liquid");connect("SEP","C","gas");tail="P";
    }
    put("pipe","L",idx===4?63:72,69,{length:idx===0?3:15});connect(tail,"L");
    put("riser","RIS",83,77,{rise:idx===0?50:600,length:idx===0?.08:.8});connect("L","RIS");
    put(idx===0?"platform":"fpso","HOST",92,48);connect("RIS","HOST");if(idx===4)connect("C","HOST");
    if(idx===5){put("control","SCM",45,10);connect("SCM","P","signal");put("injector","I",10,72);connect("I","R1","injection");}
    return g;
  }
  const bounds={pressure:[.2,70],temp:[-2,150],pi:[.1,20000],potential:[0,50000],gasRatio:[0,.2],lift:[0,40],inject:[0,40000],boost:[0,20],eff:[.05,1],length:[.01,200],d:[.06,1.2],rise:[-1500,2200],f:[.005,.12],u:[0,30],free:[1,3e5],cap:[1,1e5],loss:[0,5]};
  const fail=(en,zh)=>{throw new RangeError(en+" · "+zh);};
  const isHost=n=>n.type==="platform"||n.type==="fpso";
  const isSurface=n=>!["reservoir","injector","control"].includes(n.type);
  function prepare(g){
    if(!g||!Array.isArray(g.nodes)||!Array.isArray(g.edges)||g.nodes.length<2||g.nodes.length>32||g.edges.length>60)fail("Use 2–32 components and at most 60 links","最多 32 个设备、60 条连接");
    for(const [key,lo,hi] of [["sea",-2,40],["rho",500,1300],["gasDensity",1,350]]){
      if(!Number.isFinite(g[key])||g[key]<lo||g[key]>hi)fail("Invalid "+key,"物性不在范围内");
    }
    const map=new Map(),into=Object.create(null),out=Object.create(null),reservoir=Object.create(null),controlled=Object.create(null),injector=Object.create(null);
    for(const n of g.nodes){
      if(!n||!types.includes(n.type)||!/^([A-Za-z][A-Za-z0-9_-]{0,24})$/.test(n.id)||["constructor","prototype","toString","valueOf","hasOwnProperty"].includes(n.id)||map.has(n.id)||typeof n.online!=="boolean")fail("Invalid or duplicate component","无效或重复设备");
      for(const key of Object.keys(node(n.type,n.id)))if(bounds[key]&&(!Number.isFinite(n[key])||n[key]<bounds[key][0]||n[key]>bounds[key][1]))fail("Invalid "+n.id+"."+key,"参数超出范围");
      if(n.type==="riser"||n.type==="pipe")if(Math.abs(n.rise)>1000*n.length)fail("Rise must fit line length","高程差不能超过管长");
      map.set(n.id,n);into[n.id]=[];out[n.id]=[];
    }
    const edges=new Set();
    for(const e of g.edges){
      const a=map.get(e.from),b=map.get(e.to),k=e.from+">"+e.to+":"+e.phase;
      if(!a||!b||a===b||edges.has(k))fail("Invalid or duplicate connection","连接无效或重复");
      edges.add(k);
      if(e.phase==="context"){if(a.type!=="reservoir"||b.type!=="producer"||reservoir[b.id])fail("One reservoir per producer","每口生产井连接一个油藏");reservoir[b.id]=a;continue;}
      if(e.phase==="signal"){if(a.type!=="control"||b.type==="control")fail("Control signal must start at a controller","信号发自控制模块");if(!a.online)controlled[b.id]=true;continue;}
      if(e.phase==="injection"){if(a.type!=="injector"||b.type!=="reservoir"||injector[a.id])fail("Injector must target one reservoir","注入井须连接一个油藏");injector[a.id]=b;continue;}
      if(!["gas","liquid","mix"].includes(e.phase)||!isSurface(a)||!isSurface(b)||b.type==="producer"||isHost(a))fail("Invalid process connection","物流连接方向无效");
      into[b.id].push(e);out[a.id].push(e);
    }
    const surface=g.nodes.filter(isSurface),wells=surface.filter(n=>n.type==="producer");
    if(!wells.length||wells.length>10||!surface.some(isHost))fail("Add 1–10 producers and a host","需要 1 至 10 口生产井及接收设施");
    for(const n of surface){
      if(n.type==="producer"&&!reservoir[n.id])fail(n.id+" needs a reservoir context link","生产井缺少油藏");
      if(n.type!=="producer"&&!into[n.id].length)fail(n.id+" has no feed","设备缺少进料");
      if(isHost(n))continue;
      const branches=out[n.id];
      if(n.type==="separator"&&branches.length===2&&new Set(branches.map(e=>e.phase)).size===2&&branches.every(e=>e.phase!=="mix"))continue;
      if(branches.length!==1||branches[0].phase!=="mix")fail(n.id+" needs one mixed outlet or a paired separator split","设备须有一条混合出口，分离器也可使用气液双出口");
    }
    for(const n of g.nodes.filter(n=>n.type==="injector"))if(!injector[n.id])fail(n.id+" needs a target reservoir","注入井缺少目标油藏");
    const indegree=Object.fromEntries(surface.map(n=>[n.id,into[n.id].length])),order=surface.filter(n=>!indegree[n.id]);
    for(let i=0;i<order.length;i++)for(const e of out[order[i].id])if(--indegree[e.to]===0)order.push(map.get(e.to));
    if(order.length!==surface.length)fail("Process recirculation is outside this solver","此求解器不支持流程回路");
    const blocked=new Set();
    for(const n of order.slice().reverse())if(!n.online||controlled[n.id]||out[n.id].some(e=>blocked.has(e.to)))blocked.add(n.id);
    return {map,order,wells,out,into,reservoir,controlled,injector,blocked};
  }
  function solve(g){
    const {map,order,wells,out,reservoir,controlled,injector,blocked}=prepare(g);
    const q=Object.fromEntries(wells.map(w=>[w.id,0])),limits=[];
    const localCeiling=w=>blocked.has(w.id)||!reservoir[w.id].online||controlled[reservoir[w.id].id]?0:w.potential;
    function traverse(){
      const state=Object.fromEntries(order.map(n=>[n.id,{liquid:0,gas:0,enthalpy:0,sources:new Set(),power:0,delta:0}]));
      const streams=[];
      for(const w of wells){
        const s=state[w.id],r=reservoir[w.id];s.liquid=q[w.id]*g.rho/86400;s.gas=s.liquid*w.gasRatio;
        s.enthalpy=(s.liquid*2200+s.gas*2300)*r.temp;s.sources.add(w.id);
      }
      for(const n of order){
        const s=state[n.id],total=s.liquid+s.gas,Q=s.liquid/g.rho+s.gas/g.gasDensity,fc=s.liquid*2200+s.gas*2300;
        s.qLiquid=s.liquid/g.rho*86400;s.qActual=Q*86400;s.temp=fc?s.enthalpy/fc:g.sea;s.outTemp=s.temp;
        if(n.type==="pipe"||n.type==="riser"){
          const v=4*Q/(Math.PI*n.d**2),rho=Q?total/Q:g.rho;
          s.delta=(n.f*n.length*1000/n.d*v*v/2+9.80665*n.rise)*rho/1e6;
          if(fc)s.outTemp=g.sea+(s.temp-g.sea)*Math.exp(-n.u*Math.PI*n.d*n.length*1000/fc);
        }else if(n.type==="pump"||n.type==="compressor"){
          if(n.type==="compressor"&&s.liquid>1e-9)fail("Compressor requires separated gas","压缩机需接分离器气相出口");
          s.delta=-n.boost*Math.max(0,1-(s.qActual/n.free)**2);
          if(n.type==="pump"){
            s.power=-s.delta*1000*Q/n.eff;
            // Hydraulic machinery is isothermal; shaft losses leave the model boundary.
          }
        }else if(n.loss)s.delta=total?n.loss:0;
        for(const e of out[n.id]){
          const liquid=e.phase==="gas"?0:s.liquid,gas=e.phase==="liquid"?0:s.gas,d=state[e.to];
          d.liquid+=liquid;d.gas+=gas;d.enthalpy+=(liquid*2200+gas*2300)*s.outTemp;
          for(const id of s.sources)d.sources.add(id);
          streams.push({from:e.from,to:e.to,phase:e.phase,liquidKgS:liquid,gasKgS:gas,tempC:s.outTemp});
        }
      }
      for(const n of order.slice().reverse()){
        const s=state[n.id];
        const downstream=isHost(n)?n.pressure:Math.max(...out[n.id].map(e=>state[e.to].inlet));
        s.inlet=Math.max(.2,downstream+s.delta);s.outlet=s.inlet-s.delta;
        // If a booster would pull below 0.2 MPa it throttles its delivered head.
        if(s.delta<0){s.outlet=downstream;s.delta=s.inlet-downstream;
          if(n.type==="pump")s.power=Math.max(0,-s.delta)*1000*(s.qActual/86400)/n.eff;
          if(n.type==="compressor"&&s.gas)s.power=s.gas*(8314.462618/18)*(s.temp+273.15)*Math.log(s.outlet/s.inlet)/(1000*n.eff);}
      }
      return {state,streams};
    }
    // A well equation is monotone in its own rate for forward collection. Solve
    // each scalar equation by bisection and repeat for backpressure coupling.
    let iterations=0,converged=false;
    for(;iterations<50;iterations++){
      for(const w of wells){
        const hi0=localCeiling(w);let lo=0,hi=hi0;
        const residual=rate=>{q[w.id]=rate;return rate-w.pi*(reservoir[w.id].pressure-w.lift-traverse().state[w.id].inlet);};
        if(!hi||residual(0)>=0){q[w.id]=0;continue;}
        if(residual(hi)<=0){q[w.id]=hi;continue;}
        for(let j=0;j<29;j++){const mid=(lo+hi)/2;if(residual(mid)>0)hi=mid;else lo=mid;}
        q[w.id]=(lo+hi)/2;
      }
      const s=traverse().state;
      const error=Math.max(...wells.map(w=>Math.abs(q[w.id]-Math.min(localCeiling(w),Math.max(0,w.pi*(reservoir[w.id].pressure-w.lift-s[w.id].inlet))))));
      if(error<.03){converged=true;break;}
    }
    if(!converged)fail("No coupled rate convergence","联立流量未收敛");
    for(const n of order){
      if(!n.cap)continue;const s=traverse().state[n.id];
      if(s.qLiquid>n.cap){const f=n.cap/s.qLiquid;for(const id of s.sources)q[id]*=f;limits.push(n.id);}
    }
    const {state,streams}=traverse(),hosts=order.filter(isHost);
    let power=0;
    const rows=order.map(n=>{const s=state[n.id];power+=s.power;return {id:n.id,type:n.type,liquidM3d:s.qLiquid,gasKgS:s.gas,inletMPa:s.inlet,outletMPa:s.outlet,tempC:s.outTemp,powerKW:s.power,status:blocked.has(n.id)?"isolated":limits.includes(n.id)?"capacity":"online"};});
    let injectionM3d=0;
    for(const [id,r] of Object.entries(injector)){
      const n=map.get(id),qinj=n.online&&r.online&&!controlled[id]&&!controlled[r.id]?n.inject:0;
      const kw=qinj/86400*n.boost*1000/n.eff;power+=kw;injectionM3d+=qinj;
      rows.push({id,type:n.type,liquidM3d:qinj,gasKgS:0,inletMPa:r.pressure,outletMPa:r.pressure+n.boost,tempC:r.temp,powerKW:kw,status:qinj?"online":"isolated"});
    }
    const liquidM3d=hosts.reduce((s,n)=>s+state[n.id].qLiquid,0),gasKgS=hosts.reduce((s,n)=>s+state[n.id].gas,0);
    const error=Math.abs((wells.reduce((s,w)=>s+q[w.id],0)-liquidM3d)*g.rho/86400)+Math.abs(wells.reduce((s,w)=>s+q[w.id]*g.rho/86400*w.gasRatio,0)-gasKgS);
    return {liquidM3d,gasKgS,injectionM3d,powerKW:power,iterations:iterations+1,massResidualKgS:error,nodes:rows,edges:streams,bottlenecks:limits,wellRates:{...q}};
  }
  function capacity({potentialM3d=3500,lengthKm=15,boostMPa=0,hostCapacityM3d=5200}={}){
    const g=template(3),n=id=>g.nodes.find(x=>x.id===id);
    n("W1").potential=potentialM3d;n("L").length=lengthKm;n("P").boost=boostMPa;n("HOST").cap=hostCapacityM3d;
    return solve(g);
  }
  return {version:"3.0.0",types,names,labels,refs,bounds,node,template,solve,capacity};
})();
if(typeof module!=="undefined")module.exports=globalThis.Phase3Network;


;
(function(){
const {register,input:i,column:c,bi}=Phase3Suite,{rng,normal,quantile,bisect}=Phase3Math;
const choices=["回接现有平台|Tieback","独立固定平台|Standalone platform","租赁 FPSO|Leased FPSO","购买 FPSO|Purchased FPSO"];
const inputs=[i("architecture","开发架构|Development concept","",0,0,3,choices),i("years","最长生产期|Production horizon","yr",15,1,30),i("wells","生产井数|Producing wells","",4,1,35),i("dayRate","每井首年日产油|Year-one oil per well","m³/d",450,1,20000),i("capacity","主机处理上限|Host oil capacity","m³/d",2500,1,1e5),i("decline","年有效递减|Effective annual decline","%",9,0,50),i("oil","首年油价|Initial oil price","USD/m³",420,1,3000),i("gas","气价|Gas price","USD/Sm³",.16,0,5),i("gor","产出气油比|Produced gas/oil ratio","Sm³/m³",35,0,1000),i("vol","油气价格年波动率|Annual price volatility","%",22,0,100),i("drift","年名义价格漂移|Nominal price drift","%",2,-20,30),i("geo","地质成功概率|Geological success","%",75,0,100),i("market","发现后商业成功概率|Commercial success given discovery","%",85,0,100),i("explore","当期勘探支出|Exploration at year zero","M USD",18,0,500),i("facility","共用处理设施投资|Common processing CAPEX","M USD",80,0,2000),i("wellCost","每口井投资|Capital per well","M USD",16,0,500),i("lease","FPSO 年租金|Annual FPSO lease","M USD/yr",10,0,250),i("fixed","固定运维成本|Fixed annual operating cost","M LC/yr",6,0,300),i("variable","变动成本|Variable lifting cost","LC/m³",35,0,500),i("fx","本币兑换美元|Currency conversion","USD/LC",1,.01,10),i("inflation","成本通胀率|Cost inflation","%",2,-5,20),i("royalty","销售额权利金|Gross royalty","%",8,0,50),i("tax","正现金利润税率|Positive cash margin tax","%",25,0,80),i("retire","弃置费|Abandonment","M USD",14,0,500),i("discount","名义折现率|Nominal discount rate","%",9,0,40),i("delay","开建前等待|Delay to construction","yr",0,0,5),i("trials","样本数|Trials","",250,50,2000),i("seed","随机种子|Random seed","",914,1,1e8)];
const costOptions=[i("tieKm","回接管线长度|Tieback pipeline length","km",12,.1,100),i("pipeCost","回接管线单位造价|Tieback installed cost","M USD/km",1,.01,10),i("jacket","固定平台导管架投资|Fixed jacket capital","M USD",45,0,1500),i("mobilize","租船动员费|Leased vessel mobilization","M USD",12,0,400),i("hull","FPSO 船体购置|FPSO hull purchase","M USD",90,0,2000)];
costOptions.forEach((f,j)=>{f.optionKey="architecture";f.modes=[[0],[0],[1],[2],[3]][j];inputs.push(f);});
for(const f of inputs.filter(f=>["years","wells","delay","trials","seed"].includes(f.key)))f.integer=true;
const columns=[c("year","项目年份|Project year","yr"),c("oil","产油|Produced oil","m³"),c("revenue","销售额|Revenue","M USD"),c("capex","投资|Capital expenditure","M USD"),c("opex","运营费|Operating cost","M USD"),c("tax","税费及权利金|Tax and royalties","M USD"),c("abandon","弃置支出|Abandonment","M USD"),c("cash","净现金流|Net cash","M USD")];
function ledger(v,series,price=v.oil,skipExploration=false){
const rows=[];const add=(year,extra={})=>{const row={year,oil:0,revenue:0,capex:0,opex:0,tax:0,abandon:0,...extra};row.cash=row.revenue-row.capex-row.opex-row.tax-row.abandon;rows.push(row);};
add(0,{capex:skipExploration?0:v.explore});for(let j=1;j<=v.delay;j++)add(j);
const first=v.delay+1,nom=y=>(1+v.inflation/100)**y,df=y=>(1+v.discount/100)**-y;
const facility=v.facility+[v.tieKm*v.pipeCost,v.jacket,v.mobilize,v.hull][v.architecture];
add(first,{capex:(facility*.6+v.wells*v.wellCost*.25)*nom(first)});
add(first+1,{capex:(facility*.4+v.wells*v.wellCost*.75)*nom(first+1)});
let pv=rows.reduce((s,r)=>s+r.cash*df(r.year),0),best=-Infinity,end=0;
for(let j=0;j<v.years;j++){
 const year=first+2+j,oil=365*Math.min(v.capacity,v.wells*v.dayRate*(1-v.decline/100)**j);
 const [po,pg]=series?.[j]||[(1+v.drift/100)**j,(1+v.drift/100)**j];
 const revenue=oil*(price*po+v.gor*v.gas*pg)/1e6,opex=((v.fixed+oil*v.variable/1e6)*v.fx+(v.architecture===2?v.lease:0))*nom(year);
 const royalty=revenue*v.royalty/100,tax=royalty+Math.max(0,revenue-royalty-opex)*v.tax/100;
 add(year,{oil,revenue,opex,tax});pv+=rows.at(-1).cash*df(year);
 const withRetirement=pv-v.retire*nom(year)*df(year);if(withRetirement>best){best=withRetirement;end=j+1;}
}
// Production cessation uses the deterministic plan, so Monte Carlo does not look ahead.
const take=series?series.horizon:end;rows.length=first+2+take;
const last=rows.at(-1);last.abandon=v.retire*nom(last.year);last.cash-=last.abandon;
let cumulative=0,peak=0;for(const row of rows){cumulative+=row.cash;peak=Math.max(peak,-cumulative);}
return {npv:rows.reduce((s,r)=>s+r.cash*df(r.year),0),rows,life:take,peak};
}
function run(v,progress){const plan=ledger(v),r=rng(v.seed),p=v.geo*v.market/10000,npvs=[];
for(let k=0;k<v.trials;k++){if(k%100===0)progress(k/v.trials);const success=r()<p,paths=[[1,1]],vol=v.vol/100,log=Math.log1p(v.drift/100)-vol**2/2;
 for(let y=1;y<v.years;y++){const z=normal(r),zg=.6*z+.8*normal(r);paths.push([paths[y-1][0]*Math.exp(log+vol*z),paths[y-1][1]*Math.exp(log+vol*zg)]);}paths.horizon=plan.life;npvs.push(success?ledger(v,paths).npv:-v.explore);}
npvs.sort((a,b)=>a-b);
const emv=(s)=>{const a=ledger(s);return s.geo*s.market/10000*(a.npv+s.explore)-s.explore;};
const value=emv(v),prices=x=>ledger(v,null,x).npv;let be=null;if(prices(0)>=0)be=0;else if(prices(10000)>0)be=bisect(prices,0,10000,1e-7);
const draw=[-1,1].map(s=>v.oil*Math.exp(Math.log1p(v.drift/100)-.5*(v.vol/100)**2+s*v.vol/100));
const defer=draw.reduce((s,price)=>s+Math.max(0,emv({...v,oil:price}))/2,0)/(1+v.discount/100);
const risk=Array.from({length:51},(_,k)=>({pct:2*k,npv:quantile(npvs,k/50)}));
const sens=["oil","facility","dayRate","wellCost","fx"].map(key=>({label:inputs.find(i=>i.key===key).label,low:emv({...v,[key]:v[key]*.85})-value,high:emv({...v,[key]:v[key]*1.15})-value})).sort((a,b)=>Math.abs(b.high-b.low)-Math.abs(a.high-a.low));
return {columns,rows:plan.rows,charts:[{name:bi("风险累计分布|Risk quantiles"),columns:[c("pct","升序百分位|Ascending percentile","%"),c("npv","净现值|NPV","M USD")],rows:risk}],bars:sens,
metrics:[[bi("成功方案 NPV|Success-case NPV"),plan.npv,"M USD"],[bi("决策树 EMV|Decision-tree EMV"),value,"M USD"],[bi("样本亏损概率|Simulated loss frequency"),100*npvs.filter(x=>x<0).length/npvs.length,"%"],[bi("资金需求峰值|Peak funding"),plan.peak,"M USD"],[bi("经济生产期|Economic producing life"),plan.life,"yr"],[bi("盈亏平衡油价|Break-even oil price"),be,"USD/m³"],[bi("等一年后择机投资的现值|One-year wait-and-decide value"),defer,"M USD"]]};
}
register("economics",{inputs,run,formula:"EMV = pgeo pcommercial (NPVsuccess + Cexpl) − Cexpl; Pt+1/Pt = exp[ln(1+g) − σ²/2 + σZ]",
limits:bi("建设投资分两年支付；共用处理设施资本之外，回接、固定平台、租船与购船分别计管线、导管架、动员或船体购置费；租船另计年租金。税制为可调教学现金利润税，无折旧与亏损结转。成本随通胀和汇率计算；气价与油价冲击相关系数 0.6。先按期望价格选定退役年份，随机路径使用同一生产计划。等待选项为等概率两情景决策值，无风险中性定价。|Capital is staged over two years. Add installed line, jacket, mobilization or hull cost to common processing CAPEX for the selected concept; leasing incurs annual rent. Adjustable illustrative cash-margin tax without depreciation or loss carryforward. Costs reflect inflation and FX. Oil and gas log shocks have correlation 0.6. The deterministic retirement plan is held fixed across random paths. Deferral uses a two-state decision tree with equal weights and no risk-neutral pricing."),refs:[["Fair market valuation","https://www.boem.gov/oil-gas-energy/resource-evaluation/fair-market-valuation-methodology"]]});globalThis.Phase3Ledger=ledger;
})();

;
(function(){
const {register,input:i,column:c,bi}=Phase3Suite;
const titles=["深海管道水合物窗口|Deepwater hydrate margin","注水井组过早见水|Early water breakthrough","高含水井经营收益|High-water-cut economics","FPSO 接收瓶颈|FPSO throughput constraint","增压泵性能衰减|Booster degradation","海管腐蚀与复检|Corrosion inspection","深海平台开发方案|Deepwater architecture choice","低油价投资决策|Downside oil price","枯竭藏封存改造|Depleted-field CO₂ conversion"];
const descriptions=["在 12 km 回接管线上，末端流体须高于输入平衡温度至少 2 °C；比较保温与流量改变的费用。|Maintain 2 °C above an assumed equilibrium temperature over a 12 km tieback; compare insulation and throughput costs.","500 天内采出至少 18,000 m³ 油，并控制产出水率；调整注入和生产压差。|Produce 18,000 m³ of oil in 500 days while limiting produced water. Change injection and drawdown.","含水 85% 的井组，可降低日产液或水处理成本。扣除固定和变动成本后的目标日收益为 8,000 USD。|The field has 85% water cut. Vary liquid rate and water-handling cost to target USD 8,000/day after fixed and variable costs.","三千方日供液潜能要求至少交付 2,000 m³/d。比较主机扩容和泵扬程的负担。|A 3,000 m³/d potential needs at least 2,000 m³/d delivered. Compare host expansion and boost.","泵扬程衰减后仍需交付 1,800 m³/d。比较修复后的可用扬程和回接距离。|After pump head degradation, deliver 1,800 m³/d. Compare restored pump head and tieback length.","当前壁厚 13 mm、最低壁厚 8 mm。下次复检时保留至少 1 mm 裕量。|Present wall is 13 mm, minimum wall is 8 mm. Keep at least a 1 mm margin at reinspection.","相同产量下，独立主机成本现值为 210 M USD。选择海底回接距离和运营费，使成本降至基准以下。|The standalone host cost PV is USD 210 M for the same output. Choose tieback distance and annual OPEX to beat this benchmark.","在 30% 油价波动情景和地质风险下，将亏损频率控制到 50% 以下。|Keep simulated loss frequency below 50% with 30% price volatility and geological risk.","枯竭藏可回填空间 8 百万 m³。15 年注入目标 2 Mt；达到目标并满足可用回填空间。|Net refill space is 8 million m³. Deliver 2 Mt in 15 years within the available refill fraction."].map(bi);
const inputs=[i("mode","工程挑战|Engineering challenge","",0,0,8,titles)];
const params=[[["ins","保温层厚度|Insulation","mm",40,5,150],["rate","液体流量|Liquid rate","m³/d",2000,500,4500]],[["inj","注入量|Injection","m³/d",65,10,150],["draw","压差|Drawdown","MPa",2,.3,4]],[["liquid","日产液|Liquid rate","m³/d",220,50,500],["water","水处理单位成本|Water handling","USD/m³",9,2,35]],[["cap","FPSO 处理能力|FPSO capacity","m³/d",2100,1000,4000],["boost","泵扬程|Pump boost","MPa",1.5,0,6]],[["degrade","可用扬程比例|Available head","%",75,20,100],["km","回接长度|Tieback length","km",15,2,45]],[["cr","测得腐蚀速率|Measured corrosion","mm/yr",.5,.05,1.5],["interval","复检间隔|Inspection interval","yr",5,1,12]],[["tie","回接长度|Tieback length","km",18,2,100],["opex","年度运维费|Annual OPEX","M USD",6,1,20]],[["oil","油价|Oil price","USD/m³",270,120,600],["capital","设施投资|Facility cost","M USD",90,20,180]],[["inject","注入量|Injection rate","t/d",500,100,1000],["refill","可用回填比例|Accessible fraction","%",55,10,95]]];
params.forEach((pair,j)=>pair.forEach(args=>{const field=i(...args);field.modes=[j];inputs.push(field);}));
const names=[["最低温差|Minimum thermal margin","Δ°C","成本代理|Cost proxy","USD/d"],["累计产油|Cumulative oil","m³","累计产水|Produced water","m³"],["日经营收益|Daily margin","USD/d","日产水|Produced water","m³/d"],["交付量|Delivered rate","m³/d","容量与功耗费用|Capacity and energy charge","USD/d"],["交付量|Delivered rate","m³/d","修复与能耗费用|Repair and energy charge","USD/d"],["剩余裕量|Wall margin","mm","年均检测费|Annual inspection cost","USD/yr"],["节约现值|PV savings","M USD","回接成本现值|Tieback cost PV","M USD"],["非亏损频率|Non-loss frequency","%","投入资本|Capital at risk","M USD"],["可封存质量|Stored mass","Mt","注入总费用|Injection spend","M USD"]];
function evaluate(v){switch(v.mode){
 case 0:{const f=Phase3Flow.solve({insulationMm:v.ins,liquidM3d:v.rate,lengthKm:12}),known=f.profile.filter(x=>Number.isFinite(x.risk.hydrateEq)),margin=known.length===f.profile.length?Math.min(...known.map(x=>x.tempC-x.risk.hydrateEq)):NaN;if(!Number.isFinite(margin))throw RangeError("Outside measured equilibrium bracket / 超出平衡点压力范围");return [margin,18*v.ins+.35*v.rate,2,6000];}
 case 1:{const r=Phase3Reservoir.run({nx:8,ny:6,days:500,frames:5,injectRate:v.inj,producerBhp:22-v.draw,heterogeneity:1,seed:12});return [r.cumOil,r.cumWater,18000,80000];}
 case 2:return [v.liquid*(.15*420-.85*v.water-14)-1200,v.liquid*.85,8000,500];
 case 3:{const r=Phase3Network.capacity({potentialM3d:3000,hostCapacityM3d:v.cap,boostMPa:v.boost});return [r.liquidM3d,.8*v.cap+24*.13*r.powerKW,2000,7000];}
 case 4:{const r=Phase3Network.capacity({potentialM3d:2800,lengthKm:v.km,boostMPa:4*v.degrade/100});return [r.liquidM3d,12*v.degrade+24*.13*r.powerKW,1800,4500];}
 case 5:return [5-v.cr*v.interval,18000/v.interval,1,20000];
 case 6:{const pv=38+v.tie*3+v.opex*(-Math.expm1(-12*Math.log1p(.08))/.08);return [210-pv,pv,1,210];}
 case 7:{const p={...Phase3Suite.defaults("economics"),oil:v.oil,facility:v.capital,vol:30,trials:120,seed:943};const r=Phase3Suite.run("economics",p);return [100-r.metrics[2][1],v.capital,50,180];}
 case 8:{const mass=v.inject*365*15*.9/1e6,cap=8e6*v.refill/100*650/1e9;return [Math.min(mass,cap),18*mass,2,90];}
}}
function run(v,progress){const pair=params[v.mode],key=pair[0][0],field=inputs.find(f=>f.key===key),n=names[v.mode];
 const calc=x=>{const [a,cost,target,budget]=evaluate({...v,[key]:x}),feasible=a>=target&&cost<=budget;
 const score=70*Math.max(0,Math.min(1,a/target))+30*Math.max(0,1-cost/budget);
 return {x,a,cost,target,budget,score,feasible:+feasible};};
 const rows=[];for(let j=0;j<=12;j++){rows.push(calc(field.min+(field.max-field.min)*j/12));progress(j/12);}
 const chosen=calc(v[key]);return {rows,columns:[c("x",field.label.join("|"),field.unit),c("a",n[0],n[1]),c("cost",n[2],n[3]),c("score","评分|Score","/100"),c("feasible","约束通过|Constraints met","0/1")],metrics:[[bi(n[0]),chosen.a,n[1]],[bi(n[2]),chosen.cost,n[3]],[bi("最低工程目标|Minimum performance target"),chosen.target,n[1]],[bi("费用约束上限|Cost ceiling"),chosen.budget,n[3]],[bi("当前工况评分|Selected case score"),chosen.score,"/100"],[bi("当前约束通过|All constraints met"),chosen.feasible,"0/1"]],message:descriptions[v.mode],extraNote:bi("评分 = 70×达标比（限制在 0 至 1）＋30×预算余量占比（最低为零）。约束通过要求工程目标与成本上限均满足。|Score = 70 × target attainment (clipped to 0–1) + 30 × unused budget fraction (floor zero). Feasibility requires both the performance target and the budget cap.")};}
register("challenges",{inputs,run,descriptions,formula:"score=70 clamp(performance/target,0,1)+30 max(0,1−cost/budget)",limits:bi("项目背景、费用和约束均为虚拟教学案例。工程输出用于评估多种解，扫描曲线只改变第一个决策变量。|All case data, costs and constraints are synthetic. Multiple solutions can satisfy a case. The sweep varies the first decision only."),refs:[["Offshore carbon storage","https://www.netl.doe.gov/projects/files/EstimatingCarbonStorageResourcesinOffshoreGeologicEnvironments_081418.pdf"],["Project evaluation","https://www.boem.gov/oil-gas-energy/resource-evaluation/fair-market-valuation-methodology"]]});})();

};
Phase3WorkerMain();
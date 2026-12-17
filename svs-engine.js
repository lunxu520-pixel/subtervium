"use strict";
// Offline research workflows. Bundled after the same solvers used by Studio and GeoLab.
globalThis.StudyRun=(()=>{
 const M=studioPhysics(discoveryEngine,discoveryVolume),G=GeoLab;
 const seq=(n,f)=>Array.from({length:n},(_,i)=>f(i)),mean=a=>a.reduce((s,x)=>s+x,0)/a.length;
 const variance=a=>{const mu=mean(a);return a.reduce((s,x)=>s+(x-mu)**2,0)/(a.length-1)};
 const rms=a=>Math.sqrt(mean(a.map(x=>x*x)));
 const quantile=(sorted,p)=>{
   const x=p*(sorted.length-1),j=Math.floor(x);
   return sorted[j]+(x-j)*(sorted[Math.ceil(x)]-sorted[j]);
 };
 const interval=a=>{
   const sorted=a.slice().sort((x,y)=>x-y);
   return [.025,.5,.975].map(p=>quantile(sorted,p));
 };
 function bound(v,min,max,k,integer=false){
   if(!Number.isFinite(v)||v<min||v>max||integer&&!Number.isInteger(v))throw RangeError(k+" ∉ ["+min+", "+max+"]");
   return v;
 }
 const rng=seed=>discoveryEngine().rng(seed);
 // Classical split R-hat and non-overlapping batch means ESS, not rank-normalized.
 function diagnose(chains){
   const halves=chains.flatMap(a=>[a.slice(0,a.length/2),a.slice(a.length/2)]);
   const W=mean(halves.map(variance)),n=halves[0].length,B=n*variance(halves.map(mean));
   const rhat=W>0?Math.sqrt((n-1)/n+B/(n*W)):null;
   const m=Math.floor(Math.sqrt(n*2));
   const batches=chains.flatMap(a=>seq(Math.floor(a.length/m),j=>mean(a.slice(j*m,j*m+m))));
   const spectral=m*variance(batches),total=chains.length*n*2;
   return {rhat,ess:spectral>0?Math.min(total,total*variance(chains.flat())/spectral):0};
 }
 function sample(names,decode,loglike,opts,progress=()=>{}){
   const seed=bound(opts.seed,1,99999999,"seed",true);
   const count=bound(opts.draws,400,6000,"draws",true);
   if(count%2)throw Error("draws ∈ 2ℕ");
   const burn=Math.max(400,count/2),iterations=burn+count,d=names.length;
   let calls=0;
   const chains=seq(4,c=>{
     const R=rng((seed+Math.imul(c,0x9e3779b1))>>>0);
     let x=seq(d,()=>.05+.9*R.u()),cur=loglike(decode(x));calls++;
     if(!Number.isFinite(cur))throw Error("initial log likelihood");
     const draws=[];
     for(let j=0;j<iterations;j++){
       // Slice sampling along an independent direction. Bracket the entire
       // segment inside the unit box, then shrink toward the current state.
       const axis=R.u()<.4?Math.floor(R.u()*d):-1;
       const dir=axis<0?seq(d,()=>R.g()):seq(d,i=>+(i===axis));
       const threshold=cur+Math.log(1-R.u());
       let low=-Infinity,high=Infinity;
       for(let a=0;a<d;a++){
         if(!dir[a])continue;
         const u=-x[a]/dir[a],v=(1-x[a])/dir[a];
         low=Math.max(low,Math.min(u,v));high=Math.min(high,Math.max(u,v));
       }
       for(let h=0;;h++){
         if(h>180)throw Error("Slice bracket · chain "+(c+1)+" · "+j);
         const at=low+(high-low)*R.u();
         const candidate=x.map((v,i)=>v+dir[i]*at),value=loglike(decode(candidate));calls++;
         if(!Number.isFinite(value))throw Error("log likelihood");
         if(value>=threshold){x=candidate;cur=value;break}
         if(at>0)high=at;else low=at;
       }
       if(j>=burn)draws.push(decode(x));
       if((j+1)%100===0||j===iterations-1)progress((c*iterations+j+1)/(4*iterations));
     }
     return draws;
   });
   const points=chains.flat();
   const stats=names.map((name,i)=>{
     const col=points.map(v=>v[i]),diag=diagnose(chains.map(a=>a.map(v=>v[i])));
     return {name,mean:mean(col),interval:interval(col),...diag,pass:diag.rhat!=null&&diag.rhat<=1.05&&diag.ess>=100};
   });
   const cov=mean(points.map(x=>(x[0]-stats[0].mean)*(x[1]-stats[1].mean)));
   const sd=Math.sqrt(variance(points.map(x=>x[0]))*variance(points.map(x=>x[1])));
   return {seed,burn,count,calls,chains,stats,pass:stats.every(s=>s.pass),correlation:sd?cov*points.length/((points.length-1)*sd):null};
 }
 function history(p,progress=()=>{},vol=G.production[p.field]){
   if(!Object.hasOwn(G.production,p.field)||!Array.isArray(vol))throw Error("field");
   if(p.start!==0)bound(p.start,2015,2019,"start",true);bound(p.hold,6,36,"hold",true);
   bound(p.sigma,50,10000,"σ");bound(p.maxD,.05,2,"Dmax");
   // Inner validation precedes every outer test month. Never select on test RMSE.
   const windows=seq(Math.min(5, 1+Math.floor((120-p.hold-12-24)/12)),j=>{
     const start=2015+j;
     const v=G.history(vol,{...p,start,hold:p.hold+12},true);
     return {start,rmse:rms(v.test.map((row,i)=>v.arps[i]-row.q))};
   });
   const start=p.start||windows.reduce((a,b)=>a.rmse<=b.rmse?a:b).start;
   const h=G.history(vol,{...p,start});
   progress(.05);
   // Priors fixed by user and units. No test observation in likelihood or prior bounds.
   const decode=x=>[30000*x[0],p.maxD*x[1],x[2]];
   const q=(row,a)=>a[0]*G.factor(a[1],a[2],row.t,row.days/365.25);
   const likelihood=a=>{
     let s=0;
     for(const row of h.train)s+=((row.q-q(row,a))/p.sigma)**2;
     return -.5*s;
   };
   const mc=sample(["qi · Sm³/d","D · yr⁻¹","b"],decode,likelihood,p,f=>progress(.05+.68*f));
   const all=mc.chains.flat(),months=h.train.concat(h.test);
   const rows=months.map((r,i)=>{
     const rates=all.map(a=>q(r,a)),[lo,mid,hi]=interval(rates);
     progress(.73+.27*(i+1)/months.length);
     return {month:r.date,days:r.days,test:i>=h.train.length,obs:r.q,arps:h.rows[i][3],flat:h.rows[i][6],lo,mid,hi,fit:mean(rates)};
   });
   const held=rows.filter(r=>r.test);
   const compare=["fit","arps","flat"].map(id=>{
     const err=held.map(r=>r[id]-r.obs);
     return {id,rmse:rms(err),mae:mean(err.map(Math.abs)),bias:err.reduce((s,e,i)=>s+held[i].days*e,0)};
   });
   return {mc,rows,compare,windows,start,leastSquares:h.best,train:h.train.length,negative:rows.filter(r=>r.obs<0).map(r=>r.month)};
 }
 function interpolate(samples,k,phi){
   const x=Math.max(0,Math.min(6,Math.log2(k/10))),y=Math.max(0,Math.min(6,(phi-.06)/.04));
   const i=Math.min(5,Math.floor(x)),j=Math.min(5,Math.floor(y)),u=x-i,v=y-j;
   const a=7*j+i;
   const vec=key=>M.times.map((_,h)=>
     (1-v)*((1-u)*samples[a][key][h]+u*samples[a+1][key][h])+
     v*((1-u)*samples[a+7][key][h]+u*samples[a+8][key][h]));
   return {A:vec("A"),B:vec("B")};
 }
 function inversion(p,progress=()=>{}){
   if(typeof p.log!=="boolean")throw Error("log");
   const m=M.validate(p.model),target=m.boxes.at(-1);
   const truth=M.forward(m);progress(.02);
   const grid=M.ensemble(m,(j,n)=>progress(.02+.76*j/n));
   const decode=x=>[10*2**(6*x[0]),.06+.24*x[1]];
   const loglike=([k,phi])=>{
     const q=interpolate(grid,k,phi);
     let cost=p.log?((target.phi-phi)/m.logNoise)**2:0;
     q.A.forEach((v,i)=>cost+=((truth.A[i]-v)/m.noise)**2);
     return -.5*cost;
   };
   const mc=sample(["k · mD","φ"],decode,loglike,p,f=>progress(.78+.1*f));
   const draws=mc.chains.flat().map(([k,phi])=>interpolate(grid,k,phi));
   const rows=M.times.map((hour,j)=>{
     const pred=draws.map(s=>s.B[j]),[lo,mid,hi]=interval(pred);
     return {hour,obs:truth.B[j],fit:mean(pred),lo,mid,hi,A:truth.A[j]};
   });
   const probes=[mc.stats.map(s=>s.interval[1]),[Math.sqrt(40*80),.16],[Math.sqrt(160*320),.24]];
   const validation=probes.map(([k,phi],i)=>{
     const model={...m,boxes:[...m.boxes.slice(0,-1),{...target,k,phi}]};
     const direct=M.forward(model),estimate=interpolate(grid,k,phi);
     const error=key=>rms(direct[key].map((v,j)=>v-estimate[key][j]));
     progress(.88+.12*(i+1)/probes.length);
     return {k,phi,A:error("A"),B:error("B"),maxResidual:direct.residual};
   });
   return {mc,rows,rmse:rms(rows.map(r=>r.fit-r.obs)),validation,
     outside:target.k<10||target.k>640||target.phi<.06||target.phi>.3,
     interpolationWarning:validation.some(a=>a.A>m.noise),truth:[target.k,target.phi]};
 }
 const dims=[13,9,5],N=dims.reduce((a,b)=>a*b,1);
 const index=([x,y,z])=>x+dims[0]*(y+dims[1]*z);
 const locate=i=>[i%13,Math.floor(i/13)%9,Math.floor(i/117)];
 function sector(p){
   const m=M.validate(p.model),rock=M.prepare(m);
   const start=m.well.map((v,i)=>Math.max(0,Math.min(v-(dims[i]-1)/2,M.dimensions[i]-dims[i])));
   const ids=seq(N,i=>M.index(locate(i).map((n,j)=>n+start[j])));
   const P=m.well.map((x,i)=>x-start[i]),I=[p.x-1,p.y-1,p.z-1];
   I.forEach((v,j)=>bound(v,0,dims[j]-1,"XYZ"[j],true));
   if(index(P)===index(I))throw RangeError("I = P");
   bound(p.rate,0,180,"Q");bound(p.days,30,1800,"days");
   bound(p.bhp,10,13,"BHP");bound(p.dt,1,12,"Δt");bound(p.mu,1,10,"μo");bound(p.ratio,.02,1,"kz/kx");
   const cells=ids.map(i=>({k:10**rock.k[i],phi:rock.phi[i]}));
   const config={nx:13,ny:9,nz:5,length:520,width:360,thickness:50,cells,
     wells:[{cell:index(I),type:"inject",value:p.rate},{cell:index(P),type:"produce",value:p.bhp}],
     kyRatio:1,kzRatio:p.ratio,initialPressure:13,initialSw:.2,rockC:.0006,fluidC:.0007,
     capillary:0,muOil:p.mu,muWater:.7,days:p.days,maxDt:p.dt,frames:24};
   return {start,I,P,config};
 }
 function flood(p,progress=()=>{}){
   const {config,start,I,P}=sector(p);
   const r=Phase3Reservoir.run(config,f=>progress(f*.5));
   const fine=Phase3Reservoir.run({...config,maxDt:p.dt/2},f=>progress(.5+.5*f));
   const rows=fine.frames.map((v,i)=>{
     const total=v.oilRate+v.waterRate;
     return {day:v.t,oil:v.cumOil,water:v.cumWater,qo:i?v.oilRate:null,qw:i?v.waterRate:null,
       cut:i&&total?100*v.waterRate/total:null,rf:100*v.recovery,coarse:r.frames[i].cumOil,
       pi:i?v.wells[0].bhp:null};
   });
   const inventory=fine.frames.at(-1),phase=(water)=>fine.phi.reduce((s,phi,i)=>{
     const pv=16000*phi*(1+.0013*(inventory.pressure[i]-13));
     return s+pv*(water?inventory.sw[i]:1-inventory.sw[i]);
   },0);
   const oilError=phase(false)-fine.oilInPlace+fine.cumOil;
   const waterError=phase(true)-(fine.poreVolume-fine.oilInPlace)-fine.injectVolume+fine.cumWater;
   const summary=t=>({steps:t.steps,rejected:t.rejected,oil:t.cumOil,water:t.cumWater,injected:t.injectVolume,
     pv:t.poreVolume,rf:100*t.recovery,bt:t.breakthrough,residual:t.pressureResidual,balance:t.materialError});
   return {start,I,P,rows,coarse:summary(r),fine:summary(fine),oilError,waterError,
     maxInjectorBhp:Math.max(...rows.map(r=>r.pi??0)),
     maxDtDifference:Math.max(...rows.map(r=>Math.abs(r.coarse-r.oil))),
     frames:fine.frames.map(f=>({sw:f.sw,p:f.pressure})),k:fine.k,phi:fine.phi};
 }
 const defaults={
   field:{field:"GRANE",start:2015,hold:24,maxD:.8,sigma:1500,draws:1800,seed:2026},
   flood:{model:M.defaults(),rate:90,bhp:11,days:600,dt:6,mu:3,ratio:.2,x:10,y:5,z:3},
   bayes:{model:M.defaults(),log:true,draws:1800,seed:2026}
 };
 function run(kind,p,progress){
   if(kind==="field")return history(p,progress);
   if(kind==="flood")return flood(p,progress);
   if(kind==="bayes")return inversion(p,progress);
   throw Error("study");
 }
 return {run,history,sector,flood,inversion,interpolate,sample,diagnose,M,defaults,dims,index,locate};
})();

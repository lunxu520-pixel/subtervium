"use strict";
// Serial ensemble square root filter. Observations are appended to a state
// vector so cross-covariances update the remaining predictions in this batch.
globalThis.EnsembleLab=(()=>{
 const seq=(n,f)=>Array.from({length:n},(_,i)=>f(i)),avg=a=>a.reduce((s,v)=>s+v,0)/a.length;
 const rmse=a=>Math.sqrt(avg(a.map(x=>x*x)));
 const sd=a=>{const m=avg(a);return Math.sqrt(a.reduce((s,v)=>s+(v-m)**2,0)/(a.length-1))};
 function stats(a){
   const b=a.slice().sort((x,y)=>x-y);
   const q=p=>{const u=p*(b.length-1),j=Math.floor(u);return b[j]+(u-j)*(b[Math.ceil(u)]-b[j])};
   return {mean:avg(a),sd:sd(a),lo:q(.1),mid:q(.5),hi:q(.9)};
 }
 function range(v,lo,hi,name,integer=false){
   if(!Number.isFinite(v)||v<lo||v>hi||(integer&&!Number.isInteger(v)))throw RangeError(name+" ∉ ["+lo+", "+hi+"]");
 }
 function update(X,j,y,sigma){
   if(!(sigma>0&&Number.isFinite(sigma)&&Number.isFinite(y)&&X.length>=2))throw Error("Observation / σ / N");
   const m=X[0].map((_,i)=>avg(X.map(x=>x[i]))),n=X.length;
   const a=X.map(x=>x[j]-m[j]),v=a.reduce((s,w)=>s+w*w,0)/(n-1);
   const den=v+sigma*sigma,alpha=1/(1+sigma/Math.sqrt(den));
   const K=m.map((mu,i)=>X.reduce((s,x,l)=>s+(x[i]-mu)*a[l],0)/((n-1)*den));
   const residual=y-m[j];
   if(!Number.isFinite(residual)||!K.every(Number.isFinite))throw Error("Covariance");
   X.forEach((x,l)=>K.forEach((k,i)=>{x[i]+=k*(residual-alpha*a[l])}));
   return {forecast:m[j],residual,innovationSD:Math.sqrt(den),gain:K[j]};
 }
 const defaults={history:{phase:"oil",count:120,hold:6,sigma:.3,process:.12,seed:2031},
   match:{count:16,seed:2031,rate:52,bhp:11.5,sigmaQ:1.2,sigmaP:.08,risk:1,water:.25,custom:0}};
 function history(p,progress=()=>{},d=VolveMonths){
   range(p.seed,1,99999999,"seed",true);range(p.count,40,500,"N",true);
   range(p.hold,3,12,"test",true);range(p.sigma,.05,1,"σ");range(p.process,0,.4,"τ");
   if(!["oil","water"].includes(p.phase))throw Error("phase");
   const n=d.wells.length,T=d.months.length,split=T-p.hold,phase=p.phase==="oil"?0:1;
   const rng=discoveryEngine().rng(p.seed),g=rng.g;
   const toRate=x=>100*Math.max(0,Math.sinh(x)),toObs=q=>Math.asinh(q/100);
   const X=seq(p.count,()=>{const shared=.05*g();return [...seq(n,()=>2+1.4*g()),...seq(n,()=>shared+.09*g())]});
   const wells=d.wells.map(({name,code})=>({name,code,rows:[]}));
   const totals=[],hourFlags=[];
   d.months.forEach((date,t)=>{
     const days=new Date(Date.UTC(Math.floor(date/100),date%100,0)).getUTCDate(),test=t>=split;
     if(t)for(const x of X){
       const common=.6*p.process*g();
       for(let i=0;i<n;i++){
         x[i]+=x[n+i]+common+.8*p.process*g();
         x[n+i]=.85*x[n+i]+.15*p.process*g();
       }
     }
     const data=d.wells.map(w=>w.values[t]);
     if(data.some(r=>!Array.isArray(r)||r.length!==3||r.some(x=>!Number.isFinite(x)||x<0)))throw Error("Missing / invalid · "+date);
     data.forEach((v,i)=>{if(v[2]>days*24)hourFlags.push({date,name:wells[i].name,hours:v[2],calendar:days*24})});
     const obs=data.map(v=>v[phase]/days),prior=X.map(x=>x.slice(0,n).map(toRate));
     if(!test)obs.forEach((q,i)=>update(X,i,toObs(q),p.sigma));
     const post=X.map(x=>x.slice(0,n).map(toRate));
     const row=(obs,before,after,rows)=>{
       const flat=test?avg(rows.slice(split-3,split).map(v=>v.obs)):null;
       return {date,test,days,obs,forecast:avg(before),...stats(after),flat};
     };
     wells.forEach((w,i)=>w.rows.push({...row(obs[i],prior.map(x=>x[i]),post.map(x=>x[i]),w.rows),hours:data[i][2]}));
     const sum=a=>a.reduce((s,v)=>s+v,0);
     totals.push(row(sum(obs),prior.map(sum),post.map(sum),totals));
     progress((t+1)/T);
   });
   const all=[{name:"Σ",code:null,rows:totals},...wells];
   for(const w of all){
     const test=w.rows.slice(split),score=key=>rmse(test.map(v=>v[key]-v.obs));
     w.metrics={rmse:score("mean"),flat:score("flat"),bias:test.reduce((a,v)=>a+v.days*(v.mean-v.obs),0),
       train:rmse(w.rows.slice(0,split).map(v=>v.mean-v.obs))};
   }
   return {all,split,hourFlags,digest:d.sha256,phase:p.phase};
 }
 const dims=[5,4,3],idx=([x,y,z])=>x+5*y+20*z,xyz=i=>[i%5,Math.floor(i/5)%4,Math.floor(i/20)];
 const marks={I:[0,1,1],A:[4,0,0],B:[4,3,2]};
 const sites=[[1,0,0],[2,1,0],[3,2,0],[3,3,0],[2,3,1],[3,1,1],[3,0,2],[3,2,2]];
 const truth=[155,58,108],decode=x=>20+200/(1+Math.exp(-x));
 function config(k,p,frames,site){
   const cells=seq(60,i=>{
     const [x,y,z]=xyz(i);
     return {k:k[z]*(.82+.06*x+.04*y),phi:.19+.01*z+.005*y};
   });
   const wells=Object.values(marks).map((v,j)=>({cell:idx(v),type:j?"produce":"inject",value:j?p.bhp:p.rate}));
   const c={nx:5,ny:4,nz:3,length:125,width:100,thickness:18,cells,wells,
     kyRatio:.8,kzRatio:.13,initialPressure:13,initialSw:.2,rockC:.0006,fluidC:.0007,
     capillary:0,muOil:3,muWater:.7,days:20*frames,maxDt:5,frames};
   if(site)c.wellChange={afterFrame:3,wells:[...wells,{cell:idx(site),type:"produce",value:p.bhp}]};
   return c;
 }
 const measure=f=>[f.wells[1].oil,f.wells[2].oil,f.wells[0].bhp];
 function rank(records,risk,water){
   range(risk,0,4,"λ");range(water,0,2,"γ");
   return records.map(({id,site,samples})=>{
     const net=samples.map(x=>x.oil-water*x.water),s=stats(net);
     return {id,site,...s,score:s.mean-risk*s.sd,oil:avg(samples.map(x=>x.oil)),water:avg(samples.map(x=>x.water)),
       positive:net.filter(x=>x>0).length/net.length};
   }).sort((a,b)=>b.score-a.score||a.id-b.id);
 }
 function match(p,progress=()=>{},observations=null){
   range(p.seed,1,99999999,"seed",true);range(p.count,8,40,"N",true);
   range(p.rate,25,70,"Q");range(p.bhp,10,12.5,"P");
   range(p.sigmaQ,.1,10,"σq");range(p.sigmaP,.01,1,"σp");
   rank([],p.risk,p.water);
   range(p.custom,0,60,"cell",true);
   const candidates=sites.slice();
   if(p.custom){
     if(Object.values(marks).some(v=>idx(v)===p.custom-1))throw RangeError("I / A / B");
     if(!sites.some(v=>idx(v)===p.custom-1))candidates.push(xyz(p.custom-1));
   }
   const rng=discoveryEngine().rng(p.seed),n=p.count;
   let solves=0,balance=0,residual=0;
   function run(k,frames=6,site=null){
     const r=Phase3Reservoir.run(config(k,p,frames,site));
     balance=Math.max(balance,r.materialError);residual=Math.max(residual,r.pressureResidual);
     progress(++solves/(1+n*(4+candidates.length)+candidates.length));
     return r;
   }
   const ref=run(truth),obs=observations??ref.frames.slice(1).map(measure);
   if(obs.length!==6||obs.some(v=>v.length!==3||!v.every(Number.isFinite)))throw Error("6 × 3");
   const X=seq(n,()=>seq(3,()=>-.55+rng.g()*1.1));
   const prior=X.map(x=>run(x.map(decode)));
   const states=()=>seq(3,j=>stats(X.map(x=>decode(x[j]))));
   const track=[{day:0,layers:states()}],log=[];
   for(let t=1;t<=3;t++){
     // Reintegrate from the same initial state under the updated rock model;
     // assimilate ONLY this time's observations. No reuse of earlier likelihoods.
     const augmented=X.map((x,i)=>[...x,...measure(t===1?prior[i].frames[t]:run(x.map(decode),t).frames[t])]);
     obs[t-1].forEach((v,j)=>log.push({day:t*20,j,obs:v,...update(augmented,3+j,v,j===2?p.sigmaP:p.sigmaQ)}));
     augmented.forEach((a,i)=>X[i]=a.slice(0,3));
     track.push({day:20*t,layers:states()});
   }
   const memberK=X.map(x=>x.map(decode)),post=memberK.map(k=>run(k));
   const rows=obs.map((o,j)=>o.map((y,l)=>{
     const signal=r=>measure(r.frames[j+1])[l];
     return {day:(j+1)*20,j:l,test:j>=3,obs:y,prior:avg(prior.map(signal)),...stats(post.map(signal))};
   }));
   const errors=seq(3,j=>{
     const err=(key,test)=>rmse(rows.filter(r=>r[j].test===test).map(r=>r[j][key]-r[j].obs));
     return {j,train0:err("prior",false),train:err("mean",false),test0:err("prior",true),test:err("mean",true)};
   });
   const records=[null,...candidates].map((site,id)=>({id,site,samples:memberK.map((k,i)=>{
     const base=post[i],r=site?run(k,6,site):base;
     return {oil:r.cumOil-base.cumOil,water:r.cumWater-base.cumWater};
   })}));
   // Truth is evaluated separately. rank() consumes member differences only.
   const benchmark=[null,...candidates].map((site,id)=>{
     const t=site?run(truth,6,site):ref;
     return {id,oil:t.cumOil-ref.cumOil,water:t.cumWater-ref.cumWater};
   });
   const field=(runs,i)=>seq(60,l=>stats(runs.map(r=>r.k[l]))[i]);
   return {truth,solves,balance,residual,track,log,rows,errors,records,memberK,benchmark,
     fields:{prior:field(prior,"mean"),post:field(post,"mean"),spread:field(post,"sd"),truth:Array.from(ref.k)},
     ranked:rank(records,p.risk,p.water)};
 }
 return {defaults,history,update,rank,match,marks,config,measure,idx,dims,sites,xyz};
})();

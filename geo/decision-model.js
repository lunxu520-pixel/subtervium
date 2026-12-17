"use strict";
// Decisions are made at a saved IMPES state. All cash flows are incremental from that date.
function floodDecision(E,D,F){
 const version="Synthetic FD-1",plans=["A","B"],frames=24,cut=8;
 const demo={version,source:{meta:"SYNTHETIC · 3D-FV-1",seed:81017,actions:[100,101,277],target:2487},
   settings:{a:154,b:130,p:157,rate:80,bhp:12,days:720,maxDt:8},count:12,randomSeed:42019};
 const bounds={oil:[0,1500],water:[0,400],inject:[0,400],fixed:[0,50000],capital:[0,20],discount:[0,60],sigmaQ:[.1,100],sigmaP:[.01,50]};
 const defaults={oil:370,water:15,inject:5,fixed:2500,capital:.25,discount:10,sigmaQ:6,sigmaP:1,match:true};
 const arr=(n,f)=>Array.from({length:n},(_,i)=>f(i)),sum=a=>a.reduce((x,y)=>x+y,0);
 const avg=(a,w)=>a.reduce((s,v,i)=>s+v*w[i],0);
 function check(v,m){if(!v)throw Error(m)}
 function validate(input){
   check(input?.version===version,"version");
   const {source:s,settings:v,count,randomSeed}=input;
   check(Number.isInteger(count)&&count>=4&&count<=32&&Number.isInteger(randomSeed)&&randomSeed>0&&randomSeed<=99999999,"ensemble");
   check(s?.meta===demo.source.meta&&Number.isInteger(s.seed)&&s.seed>0&&s.seed<=99999999,"survey");
   D.validateActions(s.actions);
   F.sector(s.target);
   check(v&&Object.keys(demo.settings).every(k=>Number.isFinite(v[k])),"settings");
   return {version,source:{meta:s.meta,seed:s.seed,actions:s.actions.slice(),target:s.target},
     settings:Object.fromEntries(Object.keys(demo.settings).map(k=>[k,v[k]])),count,randomSeed};
 }
 function factor(C){
   const L=C.map(row=>new Float64Array(row.length));
   for(let i=0;i<C.length;i++)for(let j=0;j<=i;j++){
     let v=C[i][j];for(let h=0;h<j;h++)v-=L[i][h]*L[j][h];
     if(i===j){check(v>0,"covariance");L[i][i]=Math.sqrt(v)}
     else L[i][j]=v/L[j][j];
   }
   return L;
 }
 function prepare(input,cache,progress=()=>{}){
   const conf=validate(input);
   let L,cells;
   const g=F.prepare(conf.source,cache,progress,(C,v)=>{L=factor(C);cells=v});
   F.config(g,conf.settings,"A");
   const rng=E.rng(conf.randomSeed);
   const models=arr(conf.count,()=>{
     const b=E.mul(L,Float64Array.from(L,()=>rng.g()));
     let clipped=0;
     const k=cells.map(({v},i)=>{
       const raw=g.joint.k[i]+E.dot(v,b);
       if(raw< -1||raw>3.3)clipped++;
       return Math.max(-1,Math.min(3.3,raw));
     });
     return {k,clipped};
   });
   // Index 0 generates the synthetic history and is excluded from prediction weights.
   function config(index,plan){
     check(Number.isInteger(index)&&index>=0&&index<=conf.count&&plans.includes(plan),"case");
     const geo=index?{...g,truth:models[index-1]}:g;
     const a=F.config(geo,conf.settings,"A");
     if(plan==="B")a.wellChange={afterFrame:cut,wells:F.config(geo,conf.settings,"B").wells};
     return a;
   }
   return {conf,config,positions:["a","b","p"].map(k=>F.position(g.ids[conf.settings[k]])),clipped:models.map(m=>m.clipped)};
 }
 function pack(r){
   check(r.frames.length===frames+1&&r.materialError<=1e-6,"closure");
   return {balance:r.materialError,steps:r.steps,series:r.frames.slice(1).map((f,i)=>{
     const oil=f.cumOil-r.frames[i].cumOil,water=f.cumWater-r.frames[i].cumWater,dt=f.t-r.frames[i].t;
     const bhp=f.wells[0].bhp;
     check(dt>0&&oil>=0&&water>=0&&[oil,water,bhp].every(Number.isFinite),"interval");
     return {end:f.t,dt,oil,water,inj:f.wells[0].inj*dt,bhp};
   })};
 }
 function assemble(job,runs){
   check(runs.length===job.conf.count+1,"ensemble");
   for(const r of runs){
     check(r.A.series.length===frames&&r.B.series.length===frames,"frames");
     for(let i=0;i<cut;i++)for(const key of ["oil","water","bhp","inj","end","dt"])
       check(r.A.series[i][key]===r.B.series[i][key],"pilot mismatch");
   }
   const random=E.rng(job.conf.source.seed^0x6f94d09b);
   const history=runs[0].A.series.slice(0,cut).map(a=>({day:a.end,q:a.oil/a.dt+defaults.sigmaQ*random.g(),p:a.bhp+defaults.sigmaP*random.g()}));
   return {conf:job.conf,positions:job.positions,clipped:job.clipped,runs,history};
 }
 function odds(data,history,e){
   check(history.length===cut,"history");
   const ref=data.runs[0].A.series;
   history.forEach((a,i)=>check(Number.isFinite(a.day)&&Math.abs(a.day-ref[i].end)<1e-5&&Number.isFinite(a.q)&&Number.isFinite(a.p)&&Math.abs(a.q)<1e5&&Math.abs(a.p)<1e6,"history"));
   const ll=data.runs.slice(1).map(r=>-.5*sum(history.map((o,i)=>{
     const f=r.A.series[i];
     return ((o.q-f.oil/f.dt)/e.sigmaQ)**2+((o.p-f.bhp)/e.sigmaP)**2;
   })));
   const peak=Math.max(...ll),a=ll.map(v=>e.match?Math.exp(v-peak):1),s=sum(a);
   return a.map(u=>u/s);
 }
 // Left-continuous weighted inverse CDF, and lower-tail mean with partial atom at the cutoff.
 function distribution(a,w){
   const pairs=a.map((value,i)=>({value,mass:w[i]})).filter(p=>p.mass>0).sort((x,y)=>x.value-y.value);
   const quantile=p=>{
     let cumulative=0;
     for(const item of pairs){cumulative+=item.mass;if(cumulative>=p-1e-14)return item.value}
     return pairs.at(-1).value;
   };
   let remaining=.2,tail=0;
   for(const {value,mass} of pairs){const take=Math.min(remaining,mass);tail+=take*value;remaining-=take}
   return {low:quantile(.1),mid:quantile(.5),high:quantile(.9),tail:tail/.2,mean:avg(a,w),loss:sum(pairs.map(d=>d.value<0?d.mass:0))};
 }
 function ledger(run,e,move){
   const date=run.series[cut-1].end,flow=[{day:date,cash:move?-e.capital*1e6:0,pv:move?-e.capital*1e6:0}];
   let npv=flow[0].pv,oil=0,water=0;
   for(const f of run.series.slice(cut)){
     const cash=f.oil*e.oil-f.water*e.water-f.inj*e.inject-f.dt*e.fixed;
     const pv=cash/(1+e.discount/100)**((f.end-date)/365.25);
     npv+=pv;oil+=f.oil;water+=f.water;flow.push({day:f.end,cash,pv});
   }
   return {npv,oil,water,flow};
 }
 function evaluate(data,e,history=data.history){
   for(const [k,[a,b]] of Object.entries(bounds))check(Number.isFinite(e[k])&&e[k]>=a&&e[k]<=b,k);
   check(typeof e.match==="boolean","match");
   const w=odds(data,history,e),cases=data.runs.map(r=>{
     const A=ledger(r.A,e,false),B=ledger(r.B,e,true);
     return {A,B,delta:B.npv-A.npv};
   });
   const rows=cases.slice(1),delta=rows.map(d=>d.delta);
   const scores=Object.fromEntries(plans.map(k=>[k,distribution(rows.map(d=>d[k].npv),w)]));
   const meanDelta=avg(delta,w);
   const evpi=avg(delta.map(x=>Math.max(0,x)),w)-Math.max(0,meanDelta);
   const trace=arr(frames,i=>{
     const rates=data.runs.slice(1).map(r=>r.A.series[i].oil/r.A.series[i].dt),ref=data.runs[0].A.series[i];
     return {day:ref.end,q:ref.oil/ref.dt,p:ref.bhp,prior:sum(rates)/rates.length,
       predictedP:avg(data.runs.slice(1).map(r=>r.A.series[i].bhp),w),...distribution(rates,w)};
   });
   const rmse=key=>Math.sqrt(sum(trace.slice(cut).map(r=>(r[key]-r.q)**2))/(frames-cut));
   return {weights:w,ess:1/sum(w.map(v=>v*v)),scores,delta:distribution(delta,w),win:avg(delta.map(x=>Number(x>0)),w),
     evpi:Math.max(0,evpi),breakEven:e.capital+meanDelta/1e6,trace,priorRMSE:rmse("prior"),rmse:rmse("mean"),rows,reference:cases[0]};
 }
 function readHistory(csv){
   const lines=csv.trim().split(/\r?\n/);
   check(lines.length===cut+1&&lines.shift().trim()==="day,oil_rate_m3_d,injector_bhp_MPa","CSV · day,oil_rate_m3_d,injector_bhp_MPa");
   return lines.map((line,i)=>{
     const raw=line.split(",").map(s=>s.trim());
     check(raw.length===3&&raw.every(v=>/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[Ee][+-]?\d+)?$/.test(v)&&Number.isFinite(+v)),"CSV #"+(i+2));
     const [day,q,p]=raw.map(Number);
     return {day,q,p};
   });
 }
 return {version,demo,cut,plans,defaults,bounds,readHistory,validate,prepare,pack,assemble,distribution,ledger,evaluate};
}
if(typeof module!=="undefined")module.exports=floodDecision;


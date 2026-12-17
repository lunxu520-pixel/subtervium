"use strict";
// Out-of-sample diagnostics. No extra information feeds the CRM or allocator.
globalThis.VolveAudit=(()=>{
 const sum=a=>a.reduce((s,x)=>s+x,0),avg=a=>sum(a)/a.length;
 const loss=(a,k)=>a.length?Math.sqrt(avg(a.map(r=>(r[k]-r.obs)**2))):null;
 function deltas(w,cut){
   const base=avg(w.series.slice(cut-3,cut).map(r=>r.mean));
   return w.series.slice(cut).map(r=>r.mean-base);
 }
 function audit(fit,p,progress=()=>{},gauges=VolveGauges){
   const {rows,split}=fit;
   // Three non-overlapping validation blocks wholly inside the training period.
   const cuts=[split-9,split-6,split-3];
   const folds=cuts.map((cut,j)=>VolveStudy.run({...p,hold:3},t=>progress((j+t)/3),rows.slice(0,cut+3)));
   const wells=fit.wells.map((w,i)=>{
     const g=gauges[i];
     if(g.code!==VolveMonths.wells[i].code||g.data.length!==rows.length)throw Error("Gauge ID / length");
     const validation=folds.flatMap((v,j)=>{
       const well=v.wells[i],cut=cuts[j],diff=deltas(well,cut);
       return well.series.slice(cut).map((r,k)=>({cut,month:r.month,delta:diff[k],target:r.obs-r.flat}));
     });
     const den=sum(validation.map(r=>r.delta**2));
     const beta=den?Math.min(1,Math.max(0,sum(validation.map(r=>r.delta*r.target))/den)):0;
     const diff=deltas(w,split);
     const series=w.series.map((r,j)=>{
       const [hours,valid,bar]=g.data[j];
       if(!(hours>=0&&valid>=0&&valid<=hours&&Number.isFinite(hours)&&
         (valid===0?bar===null:bar>0&&Number.isFinite(bar))))throw Error("Invalid gauge · "+w.name);
       const u=hours/(24*rows[j].days),coverage=hours?valid/hours:0;
       const ok=coverage>=.9&&u>=.25;
       return {well:w.name,month:r.month,test:r.test,obs:r.obs,flat:r.flat,crm:r.mean,
         blend:r.test?Math.max(0,r.flat+beta*diff[j-split]):null,
         hours,valid,bar,coverage,u,ok};
     });
     const train=series.slice(0,split).filter(x=>x.ok),test=series.slice(split);
     // Least squares on rates per producing day, weighted by operating hours.
     const weight=sum(train.map(x=>x.hours));
     const center=k=>sum(train.map(r=>r.hours*k(r)))/weight;
     let J=null,ref=null,rate=null;
     if(train.length>=6){
       ref=center(r=>r.bar);rate=center(r=>r.obs/r.u);
       const variance=center(r=>(r.bar-ref)**2);
       if(variance>=1)J=Math.max(0,-center(r=>(r.bar-ref)*(r.obs/r.u-rate))/variance);
     }
     const comparable=test.filter(x=>x.ok&&J!==null);
     for(const r of comparable){
       r.online=rate*r.u;r.pressure=Math.max(0,rate-J*(r.bar-ref))*r.u;
       r.extrapolate=r.bar<Math.min(...train.map(t=>t.bar))||r.bar>Math.max(...train.map(t=>t.bar));
     }
     return {name:w.name,beta,J,ref,rate,n:train.length,m:comparable.length,validation,series,
       flat:loss(test,"flat"),crm:loss(test,"crm"),blend:loss(test,"blend"),
       online:loss(comparable,"online"),pressure:loss(comparable,"pressure")};
   });
   const test=wells.flatMap(w=>w.series.slice(split));
   return {cuts,wells,scores:["flat","crm","blend"].map(k=>loss(test,k))};
 }
 return {audit};
})();
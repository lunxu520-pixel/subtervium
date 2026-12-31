"use strict";
(()=>{
 const fields={crosswell:[["well",0,0,7,1,"–"],["start",2021,2015,2021,1,"yr"],["neighbors",12,1,40,1,"–"],["exposure",1,0,5,.25,"–"]]};
 const mean=a=>a.reduce((s,x)=>s+x,0)/a.length;
 const valid=a=>Array.isArray(a)&&a.length===2&&Number.isFinite(a[0])&&a[0]>=0&&Number.isInteger(a[1])&&a[1]>=0&&a[1]<=12;
 const feature=a=>({y:a.map(z=>Math.log1p(z[0]/100)),m:a.map(z=>z[1]/12),level:mean(a.map(z=>z[0]))});
 const distance=(x,y,g)=>mean(x.y.map((u,i)=>(u-y.y[i])**2+g*(x.m[i]-y.m[i])**2));
 // Precompute historical windows. The driver passes data strictly before the origin.
 function archive(past){
   const windows=[];
   for(const [api,a] of Object.entries(past)){
     for(let i=5;i+4<=a.length;i++){
       const b=a.slice(i-5,i+4);
       if(b.every(valid))windows.push({api,end:2001+i+3,f:feature(b.slice(0,5)),future:b.slice(5).map(z=>z[0])});
     }
   }
   return windows;
 }
 function forecast(api,history,windows,v){
   const x=feature(history),nearest=new Map();
   for(const a of windows){
     if(api===a.api)continue;
     const d=distance(x,a.f,v.exposure);
     const old=nearest.get(a.api);
     if(!old||d<old.d)nearest.set(a.api,{d,a});
   }
   if(nearest.size<v.neighbors)throw Error("Too few distinct donor wells");
   const donors=[...nearest.values()].sort((l,r)=>l.d-r.d||(l.a.api<r.a.api?-1:1)).slice(0,v.neighbors)
     .map(({d,a})=>({api:a.api,through:a.end,dist:Math.sqrt(d),factor:(x.level+100)/(a.f.level+100),vol:a.future}));
   const pred=Array.from({length:4},(_,i)=>mean(donors.map(d=>d.vol[i]*d.factor)));
   return {api,donors,pred,average:x.level,last:history.at(-1)[0]};
 }
 function evaluate(panel,v,display){
   for(const [k,,lo,hi] of fields.crosswell)if(!Number.isFinite(v[k])||v[k]<lo||v[k]>hi||k!=="exposure"&&!Number.isInteger(v[k]))throw Error("Invalid "+k);
   const cutoff=v.start-2001,past={};
   for(const [api,a] of Object.entries(panel)){
     if(!/^\d{14}$/.test(api)||a.length!==24||Array.from(a).some(z=>z!==null&&!(Array.isArray(z)&&z.length===0)&&!valid(z)))throw Error("Invalid panel");
     past[api]=a.slice(0,cutoff);
   }
   const library=archive(past),folds=[];
   let chosen=null;
   for(const [api,history] of Object.entries(past)){
     const input=history.slice(-5);
     if(!input.every(valid))continue;
     const f=forecast(api,input,library,v);
     if(api===display)chosen={...f,input};
     const reported=panel[api].slice(cutoff,cutoff+4).map(z=>valid(z)?z[0]:null);
     folds.push({api,reported,pred:f.pred,average:f.average,last:f.last,donorIds:f.donors.map(d=>d.api)});
   }
   if(!chosen)throw Error("No complete context for selected well");
   const target=folds.find(d=>d.api===display);
   if(!target.reported.every(Number.isFinite))throw Error("Selected diagnostic has missing test records");
   const score=h=>{
     const errors=[];
     for(const w of folds)w.reported.forEach((value,i)=>{
       if(value!==null&&(h===null||h===i))errors.push([w.pred[i]-value,w.last-value,w.average-value]);
     });
     if(!errors.length)throw Error("No reported years for evaluation");
     const rmse=[0,1,2].map(j=>Math.sqrt(mean(errors.map(e=>e[j]**2))));
     const mae=[0,1,2].map(j=>mean(errors.map(e=>Math.abs(e[j]))));
     return {rmse,mae,n:errors.length};
   };
   const summary=score(null),horizons=[0,1,2,3].map(score);
   const rows=target.reported.map((q,i)=>[v.start+i,q,chosen.pred[i],chosen.last,chosen.average,q-chosen.pred[i],...horizons[i].rmse,...horizons[i].mae,horizons[i].n]);
   return {well:display,chosen,folds,summary,horizons,windows:library.length,rows,
     metrics:[...summary.rmse,summary.n],
     columns:["year","reported_Mcf","analog_Mcf","last_Mcf","mean_Mcf","residual_Mcf","analog_RMSE","last_RMSE","mean_RMSE","analog_MAE","last_MAE","mean_MAE","scored_count"]};
 }
 globalThis.CrosswellLab={fields,archive,forecast,evaluate,run(id,v){
   if(id!=="crosswell"||!v||Object.keys(v).length!==4)throw Error("Crosswell inputs");
   return {...evaluate(RipleyData.panel,v,MedinaData.wells[v.well]?.api),source:RipleyData.source};
 }};
})();

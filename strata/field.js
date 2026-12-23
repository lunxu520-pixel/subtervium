"use strict";
(()=>{
 // Field-level rates in bbl/year. Observations integrate one whole calendar year.
 const fields={field:[
   ["fieldId",0,0,1,1,""],["basis",0,0,1,1,""],
   ["start",2010,1996,2013,1,""],["hold",5,2,7,1,"yr"],["tol",5,0,25,1,"%"]
 ]};
 const sites=[["1000146901","El Dorado"],["1000147775","Bemis-Shutts"]];
 const url="https://chasm.kgs.ku.edu/ords/oil.ogf4.IDProdQuery?FieldNumber=";
 const sum=a=>a.reduce((p,q)=>p+q,0);
 // Annual integral with q0=1. Evaluate endpoint limits without cancellation.
 function annual(j,D,b){
   if(D===0)return 1;
   if(b===0)return Math.exp(-D*j)*(-Math.expm1(-D))/D;
   const base=1+b*D*j,ratio=Math.log1p(b*D/base);
   if(b===1)return ratio/D;
   const e=(b-1)/b;
   return Math.exp(e*Math.log(base))*Math.expm1(e*ratio)/((b-1)*D);
 }
 function fitAt(y,b){
   const logs=y.map(Math.log);
   function evaluate(D){
     const offsets=logs.map((a,i)=>a-Math.log(annual(i,D,b)));
     const m=sum(offsets)/y.length;
     return {b,D,q0:Math.exp(m),loss:Math.sqrt(sum(offsets.map(o=>(o-m)**2))/offsets.length)};
   }
   // Profile out ln q0 analytically, bracket the minimum, then refine locally.
   const choose=(a,c)=>a.loss<=c.loss?a:c;
   const best=Array.from({length:51},(_,i)=>evaluate(i/100)).reduce(choose);
   let lo=Math.max(0,best.D-.01),hi=Math.min(.5,best.D+.01);
   for(let i=0;i<48;i++){
     const a=lo+(hi-lo)/3,c=hi-(hi-lo)/3;
     if(evaluate(a).loss<=evaluate(c).loss)hi=c;else lo=a;
   }
   return choose(best,evaluate((lo+hi)/2));
 }
 function invert(data,v){
   if(data.length!==2026-v.start||data.some(([yr,o,w],i)=>yr!==v.start+i||!Number.isFinite(o)||o<=0||!Number.isInteger(w)||w<1))
     throw Error("Invalid or missing field year, barrels or well count");
   const m=data.length-v.hold,train=data.slice(0,m),y=train.map(([,o,w])=>o/(v.basis?w:1));
   const scan=Array.from({length:41},(_,i)=>fitAt(y,i/40));
   const best=scan.reduce((a,b)=>a.loss<=b.loss?a:b);
   const near=scan.filter(f=>f.loss<=best.loss*(1+v.tol/100)+1e-13);
   // Never consume future well counts in a prediction.
   const wellFactor=i=>v.basis?train[Math.min(i,m-1)][2]:1;
   const predict=(f,i)=>f.q0*annual(i,f.D,f.b)*wellFactor(i);
   const rows=data.map(([yr,obs,w],i)=>{
     const a=predict(best,i),e=predict(scan[0],i),path=near.map(f=>predict(f,i));
     return [yr,obs,a,e,obs-a,obs-e,w,Math.min(...path),Math.max(...path),i<m?0:1];
   });
   const score=(rr,f)=>Math.sqrt(sum(rr.map(row=>(f(row)-row[1])**2))/rr.length);
   const test=rows.slice(m);
   const rmse=score(test,r=>r[2]),expRMSE=score(test,r=>r[3]),flatRMSE=score(test,()=>train.at(-1)[1]);
   return {columns:["year","observed_bbl","arps_bbl","exponential_bbl","residual_bbl","exp_residual_bbl","oil_wells","near_min_bbl","near_max_bbl","holdout"],
     rows,metrics:[best.q0,100*best.D,best.b,rmse],scan,best,nearB:[near[0].b,near.at(-1).b],
     trainRMSE:score(rows.slice(0,m),r=>r[2]),expRMSE,flatRMSE,lastTrain:train.at(-1)[0],
     lastCount:train.at(-1)[2],bias:sum(test.map(r=>r[2]-r[1]))/test.length};
 }
 function run(id,v){
   if(id!=="field"||!v)throw Error("field");
   for(const [k,,min,max] of fields.field)if(!Number.isInteger(v[k])||v[k]<min||v[k]>max)throw Error(k);
   const [number,name]=sites[v.fieldId];
   const data=FieldSeries.filter(r=>String(r[0])===number&&r[1]>=v.start).map(r=>r.slice(1));
   const selected=invert(data,v),alternate=invert(data,{...v,basis:1-v.basis});
   const ratings=[selected,alternate].map(f=>({D:f.best.D,q0:f.best.q0,b:f.best.b,
     trainRMSE:f.trainRMSE,holdRMSE:f.metrics[3],expRMSE:f.expRMSE,bias:f.bias}));
   if(v.basis)ratings.reverse();
   return {...selected,byBasis:{whole:ratings[0],perWell:ratings[1]},source:{name,number,url:url+number,through:"2026-08",firstYear:1996,lastYear:2025,quantity:"annual oil production (bbl), reported oil wells"}};
 }
 globalThis.FieldLab={fields,run,invert,annual,fitAt};
})();
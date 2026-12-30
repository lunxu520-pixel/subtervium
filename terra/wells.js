"use strict";
(()=>{
 const fields={wells:[["well",0,0,7,1,"–"],["hold",4,2,8,1,"yr"],["alpha",10,0,200,1,"yr²"],["grid",0,0,2,1,"–"]]};
 const sq=x=>x*x,sum=a=>a.reduce((x,y)=>x+y,0);
 function best(values){
   let k=0;for(let j=1;j<values.length;j++)if(values[j]<values[k])k=j;
   return k;
 }
 // At any fixed population slope the eight profile objectives are separable.
 // Profile over non-negative amplitudes analytically on training years only.
 function invert(wells,v){
   for(const [key,,lo,hi] of fields.wells){
     const x=v[key];
     if(!Number.isFinite(x)||x<lo||x>hi||key!=="alpha"&&!Number.isInteger(x))throw Error("Invalid "+key);
   }
   if(wells.length!==8||new Set(wells.map(a=>a.api)).size!==8)throw Error("Expected eight unique wells");
   const train=24-v.hold,spacing=[.002,.001,.005][v.grid];
   const D=Array.from({length:Math.round(.5/spacing)+1},(_,k)=>(k*Math.round(spacing*1000)-100)/1000);
   const basis=D.map(d=>Array.from({length:train},(_,t)=>Math.exp(-d*t)));
   const norms=basis.map(b=>sum(b.map(sq)));
   const loss=wells.map(({vol,months})=>{
     if(vol.length!==24||months.length!==24||Array.from(vol).some(x=>!Number.isFinite(x)||x<0)||
        Array.from(months).some(x=>!Number.isInteger(x)||x<0||x>12))throw Error("Missing or invalid annual record");
     const trainVol=vol.slice(0,train),norm=sum(trainVol.map(sq));
     if(!norm)throw Error("No training signal");
     return basis.map((b,k)=>{
       const A=sum(b.map((x,j)=>x*trainVol[j]))/norms[k];
       return {a:A,L:sum(b.map((x,j)=>sq(A*x-trainVol[j])))/norm};
     });
   });
   const individual=loss.map(a=>best(a.map(x=>x.L)));
   const pooled=best(D.map((_,k)=>sum(loss.map(a=>a[k].L))));
   let minimum=Infinity,center=null,joint;
   for(const c of D){
     const penalty=D.map(d=>v.alpha*sq(d-c));
     let s=0;
     const indices=loss.map(a=>{
       let min=Infinity,idx=0;
       for(let k=0;k<a.length;k++){
         const val=a[k].L+penalty[k];if(val<min){min=val;idx=k}
       }
       s+=min;return idx;
     });
     if(s<minimum){minimum=s;center=v.alpha?c:null;joint=indices}
   }
   const details=wells.map(({vol,months,api},i)=>{
     const params=[joint[i],individual[i],pooled].map(k=>({A:loss[i][k].a,D:D[k],edge:k===0||k===D.length-1}));
     const predictions=params.map(({A,D})=>vol.map((_,t)=>A*Math.exp(-D*t)));
     const rmse=predictions.map(y=>Math.sqrt(sum(y.slice(train).map((z,t)=>sq(z-vol[train+t])))/v.hold));
     return {api,vol,months,params,predictions,rmse};
   });
   const metrics=[details[v.well].params[0].D,...[0,1,2].map(k=>Math.sqrt(sum(details.map(a=>sq(a.rmse[k])))/8))];
   const w=details[v.well];
   const rows=w.vol.map((q,i)=>[2001+i,q,...w.predictions.map(a=>a[i]),q-w.predictions[0][i],w.months[i],
     sum(details.map(a=>a.vol[i])),sum(details.map(a=>a.predictions[0][i])),Number(i>=train)]);
   return {metrics,details,spacing,center,minimum,well:w.api,lastTrain:2000+train+.5,rows,
     columns:["year","reported_Mcf","joint_Mcf","independent_Mcf","common_Mcf","reported_minus_joint_Mcf","producing_months","subset_Mcf","subset_joint_Mcf","test"]};
 }
 globalThis.WellsLab={fields,invert,run(id,v){
   if(id!=="wells")throw Error("Unknown study");
   return {...invert(MedinaData.wells,v),source:MedinaData.source};
 }};
})();

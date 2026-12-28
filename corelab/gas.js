"use strict";
(()=>{
 const fields={gas:[["windowId",0,0,3,1,""],["ratio",.35,0,.85,.05,"–"],
   ["hold",12,3,18,1,"mo"],["tol",2,0,20,.5,"%"]]};
 const windows=[[2000,2004],[2013,2017],[2023,2025],[2000,2025]];
 function months(data,windowId){
   const [start,end]=windows[windowId];
   const out=[];
   for(let i=12*(start-2000);i<12*(end-1999);i++){
     const y=2000+Math.floor(i/12),m=i%12;
     const days=(Date.UTC(y,m+1,1)-Date.UTC(y,m,1))/86400000;
     const volume=data[i];
     if(!Number.isFinite(volume)||volume<0)throw Error("DGASPROKSM · "+(y*100+m+1));
     out.push({ym:y*100+m+1,days,volume,q:volume/days});
   }
   return out;
 }
 // x=p/pi=1-Gp/G, dx/dt=-lambda*(x²-r²)/(1-r²). lambda in 1/yr.
 // The primitive of q/qi in days is (1-x)*365.25/lambda.
 function integral(t,lambda,r,exp=false){
   if(lambda===0)return t;
   const a=lambda/365.25;
   if(exp)return -Math.expm1(-a*t)/a;
   if(!r)return t/(1+a*t);
   const z=-Math.expm1(-2*r*a*t/(1-r*r));
   return (1-r*r)*z/(a*(2*r+(1-r)*z));
 }
 // At a profiled minimum the residual is orthogonal to the rate shape.
 // Use its derivative to avoid comparing nearly equal floating-point losses.
 function slope(t,lambda,r,exp){
   if(lambda===0)return -t*t/365.25*(exp ? .5 : 1/(1-r*r));
   const cum=integral(t,lambda,r,exp),x=1-cum*lambda/365.25;
   const rate=exp?Math.exp(-lambda*t/365.25):(x*x-r*r)/(1-r*r);
   return (t*rate-cum)/lambda;
 }
 function solve(data,m,r,exp=false){
   // Day-weighted least squares for calendar-average rates. Profile out qi.
   function sample(lambda){
     let t=0,S=0,R=0,prev=0;
     const b=[];
     for(let j=0;j<m;j++){
       const {days,q}=data[j];
       t+=days;
       const c=integral(t,lambda,r,exp),a=(c-prev)/days;
       prev=c;b.push(a);S+=days*q*a;R+=days*a*a;
     }
     const qi=S/R;
     const loss=Math.sqrt(b.reduce((s,x,i)=>s+data[i].days*(qi*x-data[i].q)**2,0)/t);
     return {lambda,qi,loss};
   }
   const scan=Array.from({length:121},(_,i)=>sample(3*(i/120)**2));
   const bestOf=a=>a.reduce((s,p)=>p.loss<s.loss?p:s);
   const pick=bestOf(scan),i=scan.indexOf(pick);
   let lo=scan[Math.max(i-1,0)].lambda,hi=scan[Math.min(i+1,120)].lambda;
   function derivative(a){
     const {qi}=sample(a);
     let t=0,prev=0,ds=0,score=0;
     for(let j=0;j<m;j++){
       const {days,q}=data[j];
       t+=days;
       const c=integral(t,a,r,exp),d=slope(t,a,r,exp);
       score+=(qi*(c-prev)/days-q)*(d-ds);
       prev=c;ds=d;
     }
     return score;
   }
   if(derivative(lo)>=0)hi=lo;
   else if(derivative(hi)<=0)lo=hi;
   else for(let n=0;n<50;n++){
     const mid=(lo+hi)/2;
     if(derivative(mid)>0)hi=mid;else lo=mid;
   }
   const minimum=sample((lo+hi)/2);
   const best=minimum.loss<=pick.loss+1e-11*Math.max(1,pick.loss)?minimum:pick;
   return {best,scan};
 }
 function run(id,v,values=SaltData.monthly){
   if(id!=="gas"||!v||Object.keys(v).length!==fields.gas.length)throw Error("Gas fit inputs");
   for(const [k,,a,b] of fields.gas)if(!Number.isFinite(v[k])||v[k]<a||v[k]>b||
     (["windowId","hold"].includes(k)&&!Number.isInteger(v[k])))throw Error(k);
   const data=months(values,v.windowId),m=data.length-v.hold;
   const {best,scan}=solve(data,m,v.ratio),exponential=solve(data,m,0,true).best;
   const {lambda,qi,loss}=best;
   if(!(qi>0))throw Error("No training production");
   const sum=(a,k)=>a.reduce((s,x)=>s+x[k],0);
   const train=data.slice(0,m),flat=sum(train,"volume")/sum(train,"days");
   let t=0,V=0,pred=0,expVol=0;
   const rows=data.map(({q,days,ym,volume},i)=>{
     t+=days;V+=volume;
     const total=qi*integral(t,lambda,v.ratio);
     const control=exponential.qi*integral(t,exponential.lambda,0,true);
     const rate=(total-pred)/days,expRate=(control-expVol)/days;
     pred=total;expVol=control;
     return [i+1,q,rate,expRate,flat,V/1000,pred/1000,q-rate,100*(1-pred*lambda/(qi*365.25)),volume,days,ym,+(i>=m)];
   });
   const test=rows.slice(m),rmse=k=>Math.sqrt(test.reduce((s,a)=>s+a[10]*(a[k]-a[1])**2,0)/sum(test,10));
   const metrics=[qi,lambda,loss,rmse(2)];
   const near=[best,...scan].filter(x=>x.loss<=loss*(1+v.tol/100)).map(x=>x.lambda);
   const sensitivity=[0,.2,.4,.6,.8].map(r=>{
     const p=solve(data,m,r).best;return [r,p.qi,p.lambda,p.loss];
   });
   return {rows,columns:["month","reported_ksm3_d","fit_ksm3_d","exp_ksm3_d","flat_ksm3_d","reported_MSm3","fit_MSm3","residual_ksm3_d","model_p_over_pi_pct","DGASPROKSM","days","PERIODYRMN","holdout"],
     best,metrics,scan,near:[Math.min(...near),Math.max(...near)],lastTrain:m+.5,exponential,
     sensitivity,flatRMSE:rmse(4),expRMSE:rmse(3),zeros:data.filter(x=>!x.volume).length,source:SaltData.source};
 }
 globalThis.SaltLab={fields,run,months,solve,integral};
})();

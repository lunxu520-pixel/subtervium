"use strict";
globalThis.VolveStudy=(()=>{
 const seq=(n,f)=>Array.from({length:n},(_,i)=>f(i)),sum=x=>x.reduce((a,b)=>a+b,0),mean=x=>sum(x)/x.length;
 const col=(a,j)=>a.map(row=>row[j]),center=x=>{const u=mean(x);return x.map(v=>v-u)};
 const dot=(x,y)=>x.reduce((s,v,i)=>s+v*y[i],0),sd=x=>Math.sqrt(sum(center(x).map(v=>v*v))/(x.length-1));
 function stats(x){
   const a=x.slice().sort((a,b)=>a-b);
   const q=t=>{const i=t*(a.length-1),j=Math.floor(i);return a[j]+(i-j)*(a[Math.ceil(i)]-a[j])};
   return {mean:mean(a),sd:sd(a),p10:q(.1),p90:q(.9)};
 }
 function check(ok,msg){if(!ok)throw Error(msg)}
 const defaults={n:64,passes:4,seed:2031,hold:5,sigma:180,total:9200,cap:7800,limit:6200,penalty:.2,risk:.75};
 function validate(p){
   for(const [k,lo,hi,int] of [["n",16,160,1],["passes",1,8,1],["seed",1,99999999,1],["hold",3,9,1],["sigma",20,1500],["total",0,16000],["cap",0,18000],["limit",0,12000],["penalty",0,1],["risk",0,4]]){
     const v=p[k];check(Number.isFinite(v)&&lo<=v&&v<=hi&&(!int||Number.isInteger(v)),k+" ∉ ["+lo+", "+hi+"]");
   }
   check(p.limit*2>=p.total,"2 × Imax < Itotal");
 }
 function load(prod=VolveMonths,inj=VolveInjection){
   check(prod.wells.length===5&&inj.months.length===24&&inj.volumes.length===24,"well / month count");
   return inj.months.map((m,j)=>{
     check(m===prod.months[j]&&m===new Date(Date.UTC(2014,j+3)).toISOString().slice(0,7).replace("-","")*1,"YYYYMM");
     const days=new Date(Date.UTC(Math.floor(m/100),m%100,0)).getUTCDate();
     const rates=a=>{
       check(Array.isArray(a)&&a.length===2&&a.every(v=>Number.isFinite(v)&&v>=0),"Missing data "+m);
       return a.map(v=>v/days);
     };
     const iw=rates(inj.volumes[j]),obs=prod.wells.map(w=>rates(w.values[j]?.slice(0,2)));
     return {m,days,iw,oil:col(obs,0),water:col(obs,1),q:obs.map(sum)};
   });
 }
 // Dense SPD solve in ensemble space. Rows of X, Y are members.
 function update(X,Y,obs,sig,alpha,normal){
   const n=X.length,m=obs.length;
   check(n>1&&Y.length===n&&alpha>=1&&Number.isFinite(alpha)&&sig.length===m&&sig.every(s=>s>0&&Number.isFinite(s)),"ES-MDA R");
   const D=seq(m,j=>center(col(Y,j)).map(v=>v/sig[j]));
   const A=seq(X[0].length,j=>center(col(X,j)));
   const L=seq(n,()=>new Float64Array(n));
   for(const d of D)for(let i=0;i<n;i++)for(let j=0;j<=i;j++)L[i][j]+=d[i]*d[j];
   for(let i=0;i<n;i++){
     L[i][i]+=(n-1)*alpha;
     for(let j=0;j<=i;j++){
       let v=L[i][j];for(let k=0;k<j;k++)v-=L[i][k]*L[j][k];
       if(i===j){check(v>0&&Number.isFinite(v),"Cholesky");L[i][j]=Math.sqrt(v)}
       else L[i][j]=v/L[j][j];
     }
   }
   return X.map((x,i)=>{
     const w=new Float64Array(n);
     for(let j=0;j<m;j++){
       const residual=(obs[j]-Y[i][j])/sig[j]+Math.sqrt(alpha)*normal();
       for(let k=0;k<n;k++)w[k]+=D[j][k]*residual;
     }
     for(let j=0;j<n;j++){for(let k=0;k<j;k++)w[j]-=L[j][k]*w[k];w[j]/=L[j][j]}
     for(let j=n-1;j>=0;j--){for(let k=j+1;k<n;k++)w[j]-=L[k][j]*w[k];w[j]/=L[j][j]}
     const next=x.map((v,j)=>v+dot(A[j],w));
     check(next.every(Number.isFinite),"Non-finite ES-MDA state");return next;
   });
 }
 // Two injection columns, five producer rows and an unassigned sink per injector.
 function decode(x,scale){
   const gains=[0,1].map(j=>{
     const logits=[...x.slice(5*j,5*j+5),0],mx=Math.max(...logits);
     const w=logits.map(v=>Math.exp(v-mx)),s=sum(w);
     return w.slice(0,5).map(v=>v/s);
   });
   return seq(5,i=>({a:gains[0][i],b:gains[1][i],tau:5+235/(1+Math.exp(-x[10+i])),base:scale[i]/(1+Math.exp(-x[15+i]))}));
 }
 function next(model,prev,iw,days){
   const end=[],q=model.map(({a,b,tau,base},i)=>{
     const T=base+a*iw[0]+b*iw[1],u=days/tau,h=-Math.expm1(-u);
     end.push(prev[i]+(T-prev[i])*h);
     return T+(prev[i]-T)*h/u;
   });
   return {q,end};
 }
 function forward(model,rows){
   let last=rows[0].q;
   return rows.map((row,t)=>{
     if(!t)return {q:last,end:last};
     const r=next(model,last,row.iw,row.days);last=r.end;return r;
   });
 }
 function optimize(p,train,models,runs){
   const last=train.length-1,recent=train.slice(-3);
   const cut=seq(5,i=>{
     const v=sum(recent.map(x=>x.q[i]*x.days));
     check(v>0,"No recent liquid · "+i);return sum(recent.map(x=>x.water[i]*x.days))/v;
   });
   const order=seq(5,i=>i).sort((i,j)=>cut[i]-cut[j]);
   const lower=Math.max(0,p.total-p.limit),upper=p.total-lower;
   const prior=recent.map(r=>r.iw[0]*r.days),base=Math.min(upper,Math.max(lower,p.total*sum(prior)/sum(recent.map(x=>sum(x.iw)*x.days))));
   const splits=[...new Set([base,...seq(21,j=>lower+(upper-lower)*j/20)])];
   const grid=[];
   for(const a of splits){
     const iw=[a,p.total-a];
     const policy=models.map((model,k)=>{
       const {q}=next(model,runs[k][last].end,iw,30);
       const ratio=Math.min(1,p.cap/(sum(q)||1)),pro=q.map(v=>v*ratio),best=q.slice();
       let left=p.cap;
       for(const i of order){best[i]=Math.min(q[i],left);left-=best[i]}
       return {pro,best};
     });
     for(const beta of [0,.25,.5,.75,1]){
       const decisions=policy.map(({pro,best})=>pro.map((v,i)=>v+(best[i]-v)*beta));
       const water=decisions.map(q=>dot(q,cut)),oil=decisions.map((q,j)=>sum(q)-water[j]);
       const u=oil.map((v,j)=>v-p.penalty*water[j]),s=stats(u);
       grid.push({a,b:iw[1],beta,oil:mean(oil),water:mean(water),...s,score:s.mean-p.risk*s.sd,rates:seq(5,i=>mean(col(decisions,i))),values:u});
     }
   }
   const best=grid.reduce((a,b)=>b.score>a.score+1e-8?b:a);
   return {best,base:grid[0],grid:grid.map(({values,rates,...v})=>v),cut,
     gain:stats(best.values.map((v,j)=>v-grid[0].values[j]))};
 }
 function run(p,progress=()=>{},rows=load()){
   validate(p);const split=rows.length-p.hold,train=rows.slice(0,split);
   const rng=discoveryEngine().rng(p.seed),g=rng.g;
   const scale=train[0].q.map(v=>Math.max(500,v*1.5));
   const y=train.slice(1).flatMap(r=>r.q),sig=y.map(()=>p.sigma);
   let X=seq(p.n,()=>seq(20,i=>i<10?-1.5+g():-1+g()));
   const trace=[];let prior,models,runs;
   for(let iter=0;iter<=p.passes;iter++){
     models=X.map(x=>decode(x,scale));runs=models.map(m=>forward(m,rows));
     const Y=runs.map(v=>v.slice(1,split).flatMap(r=>r.q)),est=y.map((_,i)=>mean(col(Y,i)));
     const err=est.map((v,i)=>v-y[i]);
     trace.push({iter,rmse:Math.sqrt(dot(err,err)/err.length),spread:mean(y.map((_,i)=>sd(col(Y,i))))});
     if(!iter)prior=runs;
     if(iter<p.passes)X=update(X,Y,y,sig,p.passes,g);
     progress((iter+1)/(p.passes+2));
   }
   const wells=VolveMonths.wells.map(({name},i)=>{
     const flat=mean(train.slice(-3).map(r=>r.q[i]));
     const series=rows.map((row,j)=>({month:row.m,test:j>=split,obs:row.q[i],flat,prior:mean(prior.map(v=>v[j].q[i])),...stats(runs.map(v=>v[j].q[i]))}));
     const rmse=(key,start,end)=>Math.sqrt(mean(series.slice(start,end).map(v=>(v[key]-v.obs)**2)));
     const pars=Object.fromEntries(["a","b","tau","base"].map(k=>[k,stats(models.map(m=>m[i][k]))]));
     return {name,series,pars,train0:rmse("prior",1,split),train:rmse("mean",1,split),test0:rmse("prior",split),test:rmse("mean",split),flat:rmse("flat",split)};
   });
   const [u,v]=[0,1].map(i=>center(train.slice(1).map(x=>x.iw[i]))),den=Math.sqrt(dot(u,u)*dot(v,v));
   const decision=optimize(p,train,models,runs);
   progress(1);
   return {split,trace,wells,decision,rho:den?dot(u,v)/den:null,models,rows};
 }
 return {run,load,defaults,update,next,forward,decode,stats,optimize};
})();
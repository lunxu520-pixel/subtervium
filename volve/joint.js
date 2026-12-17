"use strict";
globalThis.JointStudy=(()=>{
 const seq=(n,f)=>Array.from({length:n},(_,i)=>f(i)),sum=a=>a.reduce((s,x)=>s+x,0);
 const check=(v,k)=>{if(!v)throw Error(k)};
 const avg=a=>{check(a.length,"Empty observations");return sum(a)/a.length};
 const rms=a=>Math.sqrt(avg(a.map(x=>x*x))),diff=(a,b)=>a.map((v,j)=>v-b[j]);
 const bounds={seed:[1,999999],members:[24,96],factor:[.01,1],noise:[.001,.04],cells:[32,88],hold:[3,8],samples:[32,160],pool:[256,2048],audit:[0,1]};
 const defaults={seed:2032,members:48,factor:.15,noise:.005,cells:56,hold:5,samples:80,pool:1024,audit:1};
 function validate(p){
   for(const [k,[a,b]] of Object.entries(bounds))check(Number.isFinite(p[k])&&p[k]>=a&&p[k]<=b&&(["factor","noise"].includes(k)||Number.isInteger(p[k])),k+" · "+a+" – "+b);
 }
 const names=["I-F-4","I-F-5","P-F-12","P-F-14","P-F-15D"];
 function locate(g,d){
   return names.map(name=>{
     const open=VolveWells.last(d.events,name,"2014-04-01").filter(c=>c.status==="OPEN");
     check(open.length>0,name);
     const corners=open.flatMap(c=>CornerGrid.corners(g,c.i-1,c.j-1,c.k-1));
     return {name,count:open.length,x:avg(corners.map(x=>x[0])),y:avg(corners.map(x=>x[1]))};
   });
 }
 const limit=(x,l,h)=>Math.min(h,Math.max(l,x));
 function correlate(a,b){
   const ma=avg(a),mb=avg(b),da=a.map(x=>x-ma),db=b.map(x=>x-mb),den=rms(da)*rms(db);
   return den>1e-12?avg(da.map((x,i)=>x*db[i]))/den:null;
 }
 function inverse(m,p,progress=()=>{}){
   const L=VolveLoop,sw=new Float64Array(75).fill(.2),g=discoveryEngine().rng(p.seed).g,err=discoveryEngine().rng(p.seed+1100000).g;
   const truth=[.52,-.48,-.31,.37,-.35,.59,.42,-.55,.43,.2,-.57,.31,Math.log(p.factor)];
   const model=x=>L.alter(m,x.slice(0,12),Math.exp(x[12]));
   const predict=x=>{const mesh=model(x);return [0,1,2].flatMap(i=>L.probe(mesh,sw,i))};
   const sig=seq(39,i=>i%13===12 ? .6:p.noise),y=predict(truth).map((v,i)=>v+sig[i]*err());
   const clamp=x=>x.map((a,i)=>i===12?limit(a,Math.log(.005),0):limit(a,-1.5,1.5));
   let X=seq(p.members,()=>clamp(seq(13,j=>j===12?Math.log(.25)+g():.55*g())));
   const trace=[],prior=X.map(a=>a.slice());
   for(let a=0;a<=3;a++){
     const Y=X.map(predict),pred=y.map((_,j)=>avg(Y.map(z=>z[j])));
     const stats=truth.map((_,j)=>VolveStudy.stats(X.map(x=>x[j])));
     trace.push({pass:a,corr:seq(12,j=>correlate(X.map(x=>x[j]),X.map(x=>x[12]))),fit:rms(diff(pred,y).map((v,j)=>v/sig[j])),kError:rms(diff(stats.slice(0,12).map(s=>s.mean),truth)),M:VolveStudy.stats(X.map(x=>Math.exp(x[12]))),stats,pred});
     if(a<3)X=VolveStudy.update(X,Y,y,sig,3,g).map(clamp);
     progress((a+1)/4);
   }
   const ref=L.probe(model(truth),sw,3);
   const verify=ensemble=>{
     const Z=ensemble.map(x=>L.probe(model(x),sw,3));
     const pred=ref.map((_,j)=>avg(Z.map(v=>v[j])));
     return {pred,kPa:1000*rms(diff(pred.slice(0,12),ref)),rate:Math.abs(pred[12]-ref[12])};
   };
   return {truth,y,sig,prior,X,trace,ref,start:verify(prior),end:verify(X),corr:seq(12,j=>correlate(X.map(x=>x[j]),X.map(x=>x[12]))),
     fault:m.edges.filter(e=>e.fault).map(e=>[e.i,e.axis]),cells:m.cells.map((c,i)=>[c.kx,L.region(i)])};
 }
 // Clip each polygon by the bisector of the generator pair in local metres.
 function voronoi(points,w,h){
   check(w>0&&h>0&&points.length>=2&&points.length<=150,"Domain");
   const edges=[],outer=[];
   const polygons=points.map(([x,y],i)=>{
     check(x>0&&y>0&&x<w&&y<h,"XY "+i);
     let poly=[[0,0],[w,0],[w,h],[0,h]];
     points.forEach(([u,v],j)=>{
       if(i===j)return;
       const dx=u-x,dy=v-y;check(Math.hypot(dx,dy)>1e-6,"Duplicate XY");
       const side=([a,b])=>(a-.5*(u+x))*dx+(b-.5*(v+y))*dy;
       const next=[];
       poly.forEach((a,k)=>{
         const b=poly[(k+1)%poly.length],s=side(a),t=side(b);
         if(s<=0)next.push(a);
         if((s<=0)!==(t<=0))next.push(a.map((q,l)=>q+s/(s-t)*(b[l]-q)));
       });
       poly=next;
     });
     let area=0;
     poly.forEach((a,k)=>{
       const b=poly[(k+1)%poly.length],len=Math.hypot(a[0]-b[0],a[1]-b[1]);
       area+=(a[0]*b[1]-a[1]*b[0])/2;
       if(len<1e-7)return;
       const mx=(a[0]+b[0])/2,my=(a[1]+b[1])/2;
       if(Math.min(mx,my,w-mx,h-my)<1e-7){
         outer.push({i,len,mx,my,d:Math.abs((x-a[0])*(b[1]-a[1])-(y-a[1])*(b[0]-a[0]))/len});return;
       }
       const d=Math.hypot(mx-x,my-y);
       const j=points.findIndex(([u,v],j)=>i!==j&&Math.abs(Math.hypot(mx-u,my-v)-d)<1e-7);
       check(j>=0,"Voronoi face");
       if(j>i)edges.push({i,j,a,b,len,d:Math.hypot(points[j][0]-x,points[j][1]-y)});
     });
     check(area>0,"Voronoi area");return {poly,area};
   });
   check(Math.abs(sum(polygons.map(c=>c.area))-w*h)<1e-6*w*h,"Σ A");
   return {points,w,h,polygons,edges,outer};
 }
 function halton(i,b){
   let v=0,f=1;
   for(;i>0;i=Math.floor(i/b)){f/=b;v+=f*(i%b)}
   return v;
 }
 function domain(wells,count){
   const w=2200,h=1800,x0=434600,y0=6477400,cut=435550-x0;
   const pts=wells.map(({x,y})=>[x-x0,y-y0]);
   for(let i=1;pts.length<count;i++){
     const x=w*halton(i,2),y=h*halton(i,3);
     if(pts.every(([a,b])=>Math.hypot(x-a,y-b)>85))pts.push([x,y]);
     check(i<10000,"Grid");
   }
   const m=voronoi(pts,w,h);
   m.zone=pts.map(([x])=>+(x>cut));m.x0=x0;m.y0=y0;
   for(const e of m.edges)e.fault=m.zone[e.i]!==m.zone[e.j];
   return m;
 }
 // Cholesky factor stored in-place. Reuse for all equal-duration steps.
 function factor(A,n){
   for(let i=0;i<n;i++)for(let j=0;j<=i;j++){
     let v=A[i*n+j];
     for(let k=0;k<j;k++)v-=A[i*n+k]*A[j*n+k];
     if(i===j){check(v>0&&Number.isFinite(v),"SPD");A[i*n+j]=Math.sqrt(v)}
     else A[i*n+j]=v/A[j*n+j];
   }
   return b=>{
     const x=Float64Array.from(b);
     for(let i=0;i<n;i++){for(let j=0;j<i;j++)x[i]-=A[i*n+j]*x[j];x[i]/=A[i*n+i]}
     for(let i=n-1;i>=0;i--){for(let j=i+1;j<n;j++)x[i]-=A[j*n+i]*x[j];x[i]/=A[i*n+i]}
     return x;
   };
 }
 function history(rows=VolveStudy.load(),gauges=VolveGauges){
   check(gauges[3].code===5351&&gauges[4].code===7289,"Bore ID");
   return rows.map((r,t)=>{
     const q=[...r.iw,...r.q.slice(2).map(v=>-v)];
     check(q.length===5&&q.every(Number.isFinite),"Rate");
     const obs=[3,4].map(j=>{
       const [h,v,bar]=gauges[j].data[t];
       return h>=6*r.days&&v>=.9*h&&bar>0?bar*.1:null;
     });
     return {m:r.m,days:r.days,q,obs};
   });
 }
 const darcy=.08527017312; // mD, MPa, cP to m²/d · pressure gradient
 function forward(mesh,param,rows,detail=false,steps=4){
   const {points,polygons,edges,outer,zone}=mesh,n=points.length;
   const [k1,k2,M]=param;
   check([k1,k2,M].every(x=>x>0&&Number.isFinite(x))&&M<=1,"k / M");
   const scale=darcy*40/1.0,k=zone.map(s=>s?k2:k1),C=polygons.map(c=>c.area*40*.2*.0015);
   const A=new Float64Array(n*n),out=new Float64Array(n);
   for(const e of edges){
     const {i,j}=e,T=scale*e.len/e.d*2/(1/k[i]+1/k[j])*(e.fault?M:1);
     A[i*n+i]+=T;A[j*n+j]+=T;A[j*n+i]-=T;A[i*n+j]-=T;
   }
   for(const {i,len,d} of outer){const T=scale*len/d*k[i];out[i]+=T;A[i*n+i]+=T}
   const cache=new Map(),rhs=new Float64Array(n);
   let old=new Float64Array(n),maxImbalance=0;
   const values=rows.map(({days,q})=>{
     const dt=days/steps;
     if(!cache.has(dt)){
       const a=A.slice();for(let i=0;i<n;i++)a[i*n+i]+=C[i]/dt;
       cache.set(dt,factor(a,n));
     }
     const solve=cache.get(dt),value=new Float64Array(detail?n:2);
     for(let j=0;j<steps;j++){
       for(let i=0;i<n;i++)rhs[i]=C[i]/dt*old[i]+(q[i]??0);
       const x=solve(rhs);
       if(detail){
         let balance=-sum(q);
         for(let i=0;i<n;i++){
           balance+=C[i]*(x[i]-old[i])/dt+out[i]*x[i];
           value[i]+=x[i]/steps;
         }
         maxImbalance=Math.max(maxImbalance,Math.abs(balance));
       }else{value[0]+=x[3]/steps;value[1]+=x[4]/steps}
       old=x;
     }
     return Array.from(value);
   });
   check(Number.isFinite(maxImbalance)&&maxImbalance<1e-5,"Mass residual");
   return {values,maxImbalance};
 }
 function score(pred,obs){
   const offsets=[0,1].map(j=>avg(obs.flatMap((r,i)=>r.obs[j]==null?[]:[r.obs[j]-pred[i][j]])));
   const error=rms(obs.flatMap((r,i)=>r.obs.flatMap((v,j)=>v==null?[]:[v-pred[i][j]-offsets[j]])));
   check(Number.isFinite(error),"RMSE");return {offsets,error};
 }
 function diagnose(mesh,param,rows,split,steps){
   const f=forward(mesh,param,rows,true,steps),q=f.values.map(v=>[v[3],v[4]]),train=rows.slice(0,split);
   const {offsets,error}=score(q,train);
   const flat=offsets.map((_,j)=>avg(train.flatMap(r=>r.obs[j]==null?[]:[r.obs[j]]).slice(-3)));
   const series=rows.map((r,i)=>({...r,pred:q[i].map((x,j)=>x+offsets[j]),test:i>=split}));
   const residual=(base,well)=>rms(series.slice(split).flatMap(r=>r.obs.flatMap((v,j)=>v==null||(well!=null&&j!==well)?[]:[v-(base?flat[j]:r.pred[j])])));
   return {...f,offsets,flat,error,series,test:residual(false),baseline:residual(true),wells:[0,1].map(j=>[residual(false,j),residual(true,j)])};
 }
 const decode=u=>[40*50**u[0],40*50**u[1],.02*50**u[2]];
 function kernel(a,b){
   const d=(a[0]-b[0])**2+(a[1]-b[1])**2+(a[2]-b[2])**2;
   return Math.exp(-d/(2*.42**2));
 }
 function learn(z,y){
   const n=z.length,K=new Float64Array(n*n),logs=y.map(Math.log),mean=avg(logs);
   for(let i=0;i<n;i++)for(let j=0;j<=i;j++)K[i*n+j]=kernel(z[i],z[j])+(i===j?1e-5:0);
   const w=factor(K,n)(logs.map(v=>v-mean));
   return x=>{
     let v=mean;for(let j=0;j<n;j++)v+=kernel(x,z[j])*w[j];
     const e=Math.exp(v);check(Number.isFinite(e),"RBF");return e;
   };
 }
 function screen(mesh,rows,p,progress=()=>{}){
   const split=rows.length-p.hold,train=rows.slice(0,split);
   const points=(offset,n)=>seq(n,i=>[2,3,5].map(b=>halton(i+offset,b)));
   const design=points(1,p.samples),checkset=points(251,24),pool=points(501,p.pool);
   const exact=u=>score(forward(mesh,decode(u),train).values,train).error;
   const best=a=>a.reduce((x,y)=>x.value<=y.value?x:y);
   const rank=a=>a.map((value,i)=>({value,i})).sort((a,b)=>a.value-b.value);
   // Both paths begin after the same untimed warm-up. Blind labels never enter ranking.
   exact(design[0]);
   const t=performance.now();
   const labels=design.map((u,j)=>{const v=exact(u);if(j%8===0)progress(.2*j/design.length);return v});
   const fit=learn(design,labels);
   const validation=checkset.map(u=>({param:decode(u),exact:exact(u),approx:fit(u)}));
   const t1=performance.now();
   const ranking=rank(pool.map(fit)),t2=performance.now();
   const shortlist=ranking.slice(0,12).map(({i,value})=>({i,pred:value,value:exact(pool[i])}));
   const chosen=best(shortlist),t3=performance.now();
   const approx={error:rms(validation.map(v=>v.exact-v.approx)),validation,shortlist,chosen,
     totalMs:t3-t,trainCheckMs:t1-t,predictMs:t2-t1,verifyMs:t3-t2};
   progress(.25);
   let audit=null;
   if(p.audit){
     const start=performance.now();
     const direct=pool.map((u,i)=>{const value=exact(u);if(i%32===0)progress(.25+.7*i/pool.length);return {i,value}});
     const opt=best(direct);
     audit={ms:performance.now()-start,best:opt,param:decode(pool[opt.i]),regret:chosen.value-opt.value};
   }
   const param=decode(pool[chosen.i]);
   const result=diagnose(mesh,param,rows,split,4);
   const refinement=diagnose(mesh,param,rows,split,8);
   const open=diagnose(mesh,[param[0],param[1],1],rows,split,4);
   const ref=diagnose(mesh,[350,350,1],rows,split,4);
   progress(1);
   return {split,param,approx,audit,result,training:labels,ref:{error:ref.error,test:ref.test},open:{error:open.error,test:open.test},fine:{error:refinement.error,test:refinement.test}};
 }
 function run(m,wells,p,progress=()=>{}){
   validate(p);
   const joint=inverse(m,p,v=>progress(v*.18));
   const mesh=domain(wells,p.cells);
   const rows=history();
   const field=screen(mesh,rows,p,v=>progress(.18+.76*v));
   const refined=domain(wells,p.cells+24);
   const q=diagnose(refined,field.param,rows,field.split,4);
   field.meshCheck={cells:p.cells+24,error:q.error,test:q.test};
   field.profile=[.02,.05,.1,.25,.5,1].map(M=>{
     const a=diagnose(mesh,[...field.param.slice(0,2),M],rows,field.split,4);
     return {M,train:a.error,test:a.test};
   });
   progress(1);
   return {p,wells,joint,mesh,field};
 }
 return {run,defaults,bounds,validate,locate,inverse,voronoi,domain,forward,history,score,screen,diagnose,learn,factor,decode};
})();
"use strict";
// Deterministic local experiments. Row-major cells, x to the right, y down.
globalThis.SVModels=(()=>{
 const nx=16,ny=10,N=nx*ny,version="SV-flow-1";
 const array=(n,fn)=>Array.from({length:n},(_,i)=>fn(i));
 const initial=()=>({version,left:25,right:20,mu:1,k:array(N,i=>{
   const x=i%nx,y=Math.floor(i/nx);
   return x===10&&y>1?10:Math.abs(y-4-2*Math.sin(x/3))<1?500:100;
 })});
 function requireRange(value,min,max,key){
   if(!Number.isFinite(value)||value<min||value>max)throw RangeError(key+" ∉ ["+min+", "+max+"]");
 }
 function validate(m){
   if(m?.version!==version||!Array.isArray(m.k)||m.k.length!==N)throw Error(version+" · 16 × 10");
   for(const v of m.k)requireRange(v,1,2000,"k [mD]");
   for(const v of [m.left,m.right])requireRange(v,1,100,"p [MPa]");
   requireRange(m.mu,.1,20,"μ [mPa·s]");
 }
 function solve(m){
   validate(m);
   // Orthogonal 20 m squares, thickness 10 m. Transmissibilities in m³/d/MPa.
   const c=9.869233e-16*10*1e6*86400/(m.mu*1e-3);
   const A=array(N,()=>new Float64Array(nx+1)),b=new Float64Array(N),edges=[];
   for(let i=0;i<N;i++){
     const x=i%nx,k=m.k[i];
     const link=j=>{
       const t=c*2*k*m.k[j]/(k+m.k[j]);
       A[i][0]+=t;A[j][0]+=t;A[j][j-i]=-t;edges.push([i,j,t]);
     };
     if(x<nx-1)link(i+1);
     if(i<N-nx)link(i+nx);
     if(x===0||x===nx-1){A[i][0]+=2*c*k;b[i]=2*c*k*(x===0?m.left:m.right)}
   }
   // Banded Cholesky, then L y = b and Lᵀ p = y.
   const p=Array(N).fill(0);
   for(let i=0;i<N;i++){
     const lo=Math.max(0,i-nx);
     for(let j=lo;j<=i;j++){
       let v=A[i][i-j];
       for(let h=lo;h<j;h++)v-=A[i][i-h]*A[j][j-h];
       if(j===i&&!(v>0))throw Error("Cholesky pivot "+i);
       A[i][i-j]=j===i?Math.sqrt(v):v/A[j][0];
     }
     let v=b[i];for(let j=lo;j<i;j++)v-=A[i][i-j]*p[j];
     p[i]=v/A[i][0];
   }
   for(let i=N-1;i>=0;i--){
     for(let j=i+1;j<=Math.min(N-1,i+nx);j++)p[i]-=A[j][j-i]*p[j];
     p[i]/=A[i][0];
   }
   const balance=Array(N).fill(0);
   for(const [i,j,t] of edges){
     const q=t*(p[i]-p[j]);balance[i]-=q;balance[j]+=q;
   }
   let qL=0,qR=0;
   for(let i=0;i<N;i+=nx){
     const j=i+nx-1;
     const inflow=2*c*m.k[i]*(m.left-p[i]);balance[i]+=inflow;qL+=inflow;
     const out=2*c*m.k[j]*(p[j]-m.right);
     balance[j]-=out;qR+=out;
   }
   const residual=Math.max(...balance.map(Math.abs));
   if(!Number.isFinite(residual)||residual>1e-7*Math.max(1,Math.abs(qL)))throw Error("Flux residual "+residual);
   return {p,qL,qR,residual};
 }
 const candidates=[5,10,20,40,70,100,150,200,300,400,500,600,800,1000,1500];
 // Infer the permeability of one facies. Synthetic data are noiseless; sigma is the assumed error.
 function survey(m,facies,sites,sigma){
   validate(m);requireRange(sigma,.001,5,"σ [MPa]");
   if(!m.k.includes(facies)||!Array.isArray(sites)||!sites.length||sites.length>12||new Set(sites).size!==sites.length||
     sites.some(i=>!Number.isInteger(i)||i<0||i>=N))throw Error("facies / sensors");
   const truth=solve(m),runs=candidates.map(k=>{
     const r=solve({...m,k:m.k.map(v=>v===facies?k:v)});
     const loss=sites.reduce((s,i)=>s+((r.p[i]-truth.p[i])/sigma)**2,0)/2;
     return {k,loss,q:r.qL,p:r.p};
   });
   const best=runs.reduce((a,b)=>a.loss<=b.loss?a:b),sum=runs.reduce((a,r)=>a+Math.exp(best.loss-r.loss),0);
   for(const r of runs)r.weight=Math.exp(best.loss-r.loss)/sum;
   const mean=f=>runs.reduce((s,r)=>s+f(r)*r.weight,0);
   const estimate=mean(r=>r.k),meanP=array(N,i=>mean(r=>r.p[i]));
   const sd=array(N,i=>Math.sqrt(mean(r=>(r.p[i]-meanP[i])**2)));
   const holdout=sd.map((_,i)=>i).filter(i=>!sites.includes(i));
   const rmse=Math.sqrt(holdout.reduce((s,i)=>s+(meanP[i]-truth.p[i])**2,0)/holdout.length);
   const next=holdout.reduce((a,b)=>sd[a]>sd[b]?a:b);
   return {estimate,sdK:Math.sqrt(mean(r=>(r.k-estimate)**2)),rmse,sd,meanP,
     observations:sites.map(i=>[i,truth.p[i]]),next:sd[next]<1e-9||sites.length===12?null:next,
     runs:runs.map(({k,loss,q,weight})=>({k,loss,q,weight})),flat:Math.max(...runs.map(r=>r.loss))-best.loss<1e-8};
 }
 // Skogestad, Chemical and Energy Process Engineering, Table 7.2 and Example 7.22.
 const abc=[[3.97786,1064.840,-41.136],[4.00139,1170.875,-48.833],[3.93002,1182.774,-52.532]];
 function flash(T,bar,rounded=false){
   requireRange(T,380,400,"T [K]");requireRange(bar,4,6,"p [bar]");
   const z=[.5,.3,.2],K=abc.map(([a,b,c])=>10**(a-b/(T+c))/bar);
   if(rounded)K.splice(0,3,...K.map(v=>+v.toFixed(3)));
   const r=globalThis.PVT.rr(z,K);
   const ref=[.6915,.3393,.3651,.2956,.5717,.2709,.1574];
   const values=[r.beta,...(r.x||[null,null,null]),...(r.y||[null,null,null])];
   const delta=T===390&&bar===5?values.map((v,i)=>v-ref[i]):null;
   return {T,bar,z,K,...r,values,ref,delta,rounded,abc};
 }
 function challenge(mode,values){
   requireRange(mode,0,8,"mode");
   if(!Number.isInteger(mode))throw Error("mode");
   const S=globalThis.Phase3Suite,fields=S.labs.challenges.inputs.filter(f=>f.modes?.includes(mode));
   const v={...S.defaults("challenges"),mode};
   fields.forEach(f=>v[f.key]=values[f.key]);
   const {metrics}=S.run("challenges",v);
   const [performance,cost,target,budget,score,pass]=metrics.map(m=>m[1]);
   if(![performance,cost,target,budget,score,pass].every(Number.isFinite))throw Error("Invalid metrics");
   return {mode,inputs:Object.fromEntries(fields.map(f=>[f.key,v[f.key]])),performance,cost,target,budget,score,pass,points:pass?score:0,units:[metrics[0][2],metrics[1][2]]};
 }
 return {nx,ny,N,initial,validate,solve,survey,flash,challenge};
})();
if(typeof module!=="undefined")module.exports=globalThis.SVModels;

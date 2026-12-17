"use strict";
// Deterministic experiment kernel. No classifier, DOM, network or model-generated outputs.
globalThis.ResearchKernel=(()=>{
 const {tri,seq,sum,assert}=PetroScience,{rng,quantile}=Phase3Math;
 const variables=["B","S","L"];
 const defaults={
   flow:{B:1e-7,S:2e-7,L:100,t:1600,A:1e6,left:2e7,right:2e7},
   heat:{B:2.5,S:2.5e6,L:10,t:8e6,A:30,left:320,right:320}
 };
 const initial=domain=>({...defaults[domain],domain,n:24,m:128,seed:20261213,samples:32,spread:.2,method:"BE"});
 const dim={flow:{B:[0,0,1,0],S:[0,-2,2,0]},heat:{B:[1,1,-3,-1],S:[1,-1,-2,-1]}};
 // Dimensions ordered as kg, m, s, K. Require B/S in m²/s.
 const dimensions=d=>d.B.every((x,i)=>x-d.S[i]===[0,2,-1,0][i]);
 function validate(p){
   assert(Object.hasOwn(defaults,p.domain),"Unknown domain");
   assert(dimensions(dim[p.domain]),"DIM B/S");
   for(const k of ["B","S","L","A","t","left","right","spread"])assert(Number.isFinite(p[k]),"Nonfinite "+k);
   for(const k of ["B","S","L","t","left","right"])assert(p[k]>0,k+" must be positive");
   assert(p.A>=0,"A must be nonnegative");
   for(const [k,lo,hi] of [["n",4,128],["m",1,2048],["seed",1,4294967295],["samples",8,256]])
     assert(Number.isInteger(p[k])&&p[k]>=lo&&p[k]<=hi,k+" outside "+lo+"…"+hi);
   assert(p.n%2===0,"Use even n");
   assert(["BE","CN","FE"].includes(p.method),"Unknown scheme");
   assert(p.spread>0&&p.spread<=.8,"0 < spread ≤ 0.8");
   const D=p.B/p.S,Fo=D*p.t/p.L**2;
   assert([D,Fo,p.A+Math.max(p.left,p.right)].every(v=>v>0&&Number.isFinite(v)),"Out of numerical range");
   return {D,Fo};
 }
 function solve(p){
   const {D,Fo}=validate(p),{n,m,L,t,A,B,S,left,right,method}=p;
   const dx=L/n,dt=t/m,r=Fo*n*n/m,theta={BE:1,CN:.5,FE:0}[method];
   assert(method!=="FE"||r<=.5+1e-14,"FTCS r = "+r+" > 0.5");
   const f=i=>left+(right-left)*i/n;
   let u=seq(n+1,i=>i===0||i===n?0:A*Math.sin(Math.PI*i/n));
   const start=sum(u),off=seq(n-1,()=>-theta*r),diag=off.map(x=>1-2*x);
   let out=0,peak=0;
   for(let j=0;j<m;j++){
     const rhs=off.map((_,i)=>u[i+1]+(1-theta)*r*(u[i]-2*u[i+1]+u[i+2]));
     const v=[0,...(theta?tri(off,diag,off,rhs):rhs),0];
     assert(v.every(Number.isFinite),"Nonfinite state @ "+(j+1));
     assert(v.every(x=>x>=-1e-10*Math.max(A,1)&&x<=A+1e-10*Math.max(A,1)),"Maximum principle @ "+(j+1));
     out+=B*dt/dx*((1-theta)*(u[1]+u[n-1])+theta*(v[1]+v[n-1]));
     const balance=Math.abs(S*dx*(sum(v)-start)+out)/Math.max(S*dx*start,1e-100);
     assert(Number.isFinite(balance)&&balance<1e-8,"Conservation @ "+(j+1)+" = "+balance);
     peak=Math.max(peak,balance);u=v;
   }
   const y=u[n/2],exact=A*Math.exp(-(Math.PI**2)*Fo);
   const semi=A*Math.exp(-4*n*n*Fo*Math.sin(Math.PI/(2*n))**2);
   const profile=u.map((v,i)=>[dx*i,f(i)+v,f(i)+(i===n?0:exact*Math.sin(Math.PI*i/n))]);
   assert(profile.flat().every(Number.isFinite)&&profile[0][1]===left&&Math.abs(profile[n][1]-right)<=1e-10*right,"Boundary mismatch");
   return {D,Fo,r,y,exact,error:Math.abs(y-exact),timeError:Math.abs(y-semi),peak,out,
     stored:S*dx*(sum(u)-start),profile,extrapolation:Fo<.001||Fo>1||(p.domain==="heat"?Math.max(left,right)+A>650:Math.max(left,right)+A>1e8)};
 }
 function design(p){
   const jobs=[],add=(group,id,params={},challenge=false)=>jobs.push({group,id,p:{...p,...params},challenge});
   add("base","base");
   for(const k of variables){
     for(const a of [-1,-.5,0,.5,1])add("scan",k+":"+a,{[k]:p[k]*(1+p.spread*a)});
     for(const a of [-1,1])add("local",k+":"+a,{[k]:p[k]*(1+.01*a)});
   }
   add("scale","2B,2S",{B:p.B*2,S:p.S*2});
   for(const n of [8,16,32,64])add("grid","n="+n,{n,m:512,method:"CN"});
   for(const m of [16,32,64,128,256])add("time","m="+m,{m,n:32,method:"BE"});
   for(const method of ["BE","CN","FE"])add("method",method,{method});
   add("boundary","equilibrium",{A:0,method:"BE"});
   add("boundary","gradient",{right:p.left*3,A:0,method:"BE"});
   add("boundary","cold",{left:1,right:1,method:"BE"});
   add("challenge","negative S",{S:-p.S},true);
   add("challenge","invalid boundary",{left:0},true);
   add("challenge","unstable FE",{method:"FE",m:1,t:p.S*p.L**2/p.B/p.n**2},true);
   const rand=rng(p.seed),draw=()=>Object.fromEntries(variables.map(k=>[k,p[k]*(1+p.spread*(2*rand()-1))]));
   for(let i=0;i<p.samples;i++){
     const a=draw(),b=draw();
     add("mc","A"+i,a);add("mc","B"+i,b);
     for(const k of variables)add("hybrid",k+i,{...a,[k]:b[k]});
   }
   return jobs;
 }
 const mean=a=>sum(a)/a.length;
 function summarize(rows){
   const pick=g=>rows.filter(v=>v.group===g),base=rows[0].result;
   const mc=pick("mc"),hybrid=pick("hybrid"),local=pick("local");
   let distribution=null,global=null;
   if(mc.every(v=>v.result)){
     const values=mc.map(v=>v.result.y),s=values.slice().sort((a,b)=>a-b),mu=mean(values);
     const variance=sum(values.map(y=>(y-mu)**2))/(values.length-1);
     distribution={mean:mu,p05:quantile(s,.05),p95:quantile(s,.95),variance};
     if(variance>0&&hybrid.every(v=>v.result)){
       const pairs=values.length/2;
       global=variables.map((_,k)=>mean(seq(pairs,i=>(values[2*i]-hybrid[3*i+k].result.y)**2))/(2*variance));
     }
   }
   const sensitivity=variables.map((_,j)=>{
     const a=local[2*j].result,b=local[2*j+1].result;
     return a&&b&&base?.y>0?(b.y-a.y)/(.02*base.y):null;
   });
   const slopes=(g,k)=>pick(g).map((row,i,a)=>{
     const cur=row.result?.[k],prev=a[i-1]?.result?.[k];
     return prev>0&&cur>0?Math.log2(prev/cur):null;
   });
   const tests=variables.map((key,j)=>{
     const a=pick("scan").slice(5*j,5*j+5);
     if(a.some(r=>!r.result))return null;
     const vals=a.map(r=>r.result.y);
     return vals.slice(1).every((y,i)=>(j?1:-1)*(y-vals[i])>1e-10*Math.max(1,a[0].p.A));
   });
   const scale=pick("scale")[0].result;
   tests.push(base&&scale?Math.abs(base.y-scale.y)<=1e-9*Math.max(1,base.y):null);
   const bad=rows.filter(v=>!v.challenge&&v.error),guards=pick("challenge");
   return {distribution,global,sensitivity,tests,grid:slopes("grid","error"),time:slopes("time","timeError"),
     failed:bad.length,rejected:guards.filter(v=>v.error).length,extra:rows.filter(v=>v.result?.extrapolation).length,
     peak:rows.reduce((m,r)=>r.result?Math.max(m??0,r.result.peak):m,null)};
 }
 function run(p,progress=()=>{}){
   validate(p);
   assert(p.n*p.m*(p.samples*5+40)<=32000000,"Batch too large: reduce n, m or samples");
   const jobs=design(p),rows=[];
   for(const [i,job] of jobs.entries()){
     try{
       const result=solve(job.p);
       if(i)delete result.profile;
       rows.push({...job,result});
     }catch(e){rows.push({...job,error:String(e.message)})}
     if(i%8===0||i===jobs.length-1)progress(i+1,jobs.length);
   }
   return {rows,stats:summarize(rows)};
 }
 return {initial,solve,run,variables,validate,dimensions,dim,design,summarize};
})();

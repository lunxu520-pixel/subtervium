"use strict";
globalThis.PVT=(function createFluid(){
 "use strict";
 // Critical point K, MPa, acentric factor and molar mass g/mol. V in L/mol, P in MPa.
 const components=[
   ["CH₄",190.564,4.5992,.01142,16.043],["C₂H₆",305.322,4.8722,.0995,30.070],
   ["C₃H₈",369.89,4.2512,.1521,44.097],["n-C₄",425.125,3.796,.2002,58.124],
   ["n-C₆",507.82,3.044,.3003,86.178],["n-C₁₀",617.7,2.103,.4884,142.286]
 ];
 const presets={oil:[32,10,9,8,13,28],condensate:[82,7,4,3,2.5,1.5],gas:[93,5,2,0,0,0],propane:[0,0,100,0,0,0]};
 const R=.008314462618, sum=a=>a.reduce((s,v)=>s+v,0),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
 const check=(v,lo,hi,k)=>{if(!Number.isFinite(v)||v<lo||v>hi)throw RangeError(k+" ∈ ["+lo+", "+hi+"]");};
 function normalize(a){
   if(!Array.isArray(a)||!a.length||a.some(x=>!Number.isFinite(x)||x<0)||!(sum(a)>0)||!Number.isFinite(sum(a)))throw RangeError("Invalid composition / 组分无效");
   const s=sum(a);return a.map(x=>x/s);
 }
 function rr(feed,K){
   const z=normalize(feed);
   if(!Array.isArray(K)||K.length!==z.length||K.some(v=>!(v>0)||!Number.isFinite(v)))throw RangeError("K > 0");
   const f=b=>z.reduce((s,v,i)=>s+(v===0?0:v*(K[i]-1)/(1-b+b*K[i])),0);
   if(K.every((k,i)=>z[i]===0||Math.abs(k-1)<1e-13))return {beta:null,phase:"indeterminate",steps:0,residual:0};
   if(f(0)<=0)return {beta:0,phase:"liquid",x:z,steps:0,residual:null};
   if(f(1)>=0)return {beta:1,phase:"vapor",y:z,steps:0,residual:null};
   let a=0,b=1;
   for(let n=1;n<=90;n++){
     const beta=(a+b)/2,v=f(beta);
     if(Math.abs(v)<1e-12){
       const x=z.map((zi,i)=>zi/(1-beta+beta*K[i]));
       return {beta,phase:"two",x,y:x.map((xi,i)=>xi*K[i]),steps:n,residual:Math.abs(v)};
     }
     if(v>0)a=beta;else b=beta;
   }
   throw Error("RR iteration limit / RR 未收敛");
 }
 // Solve Z³ + a Z² + b Z + c = 0 using the depressed cubic.
 function cubic(a,b,c){
   const p=b-a*a/3,q=2*a*a*a/27-a*b/3+c,D=q*q/4+p**3/27;
   if(D>=0)return [Math.cbrt(-q/2+Math.sqrt(D))+Math.cbrt(-q/2-Math.sqrt(D))-a/3];
   const u=2*Math.sqrt(-p/3),alpha=Math.acos(Math.max(-1,Math.min(1,-4*q/u**3)));
   return [0,1,2].map(j=>u*Math.cos((alpha+2*Math.PI*j)/3)-a/3).sort((x,y)=>x-y);
 }
 function fluid(model,T){
   if(!["PR","SRK"].includes(model))throw RangeError("PR / SRK");check(T,150,700,"T (K)");
   const pr=model==="PR",d1=pr?1+Math.SQRT2:1,d2=pr?1-Math.SQRT2:0;
   const ai=[],bi=[],wilson=[];
   for(const [,tc,pc,w] of components){
     const m=pr?.37464+1.54226*w-.26992*w*w:.48+1.574*w-.176*w*w;
     ai.push(Math.sqrt((pr?.457235529:.427480234)/pc)*(tc/T)*(1+m*(1-Math.sqrt(T/tc))));
     bi.push((pr?.077796074:.08664035)*tc/(pc*T));
     wilson.push(pc*Math.exp(5.373*(1+w)*(1-tc/T)));
   }
   function eos(z,P,branch="stable"){
     // Classical quadratic mixing with kij=0, so sqrt(amix)=Σxi sqrt(ai).
     const sa=dot(z,ai),sb=dot(z,bi),A=sa*sa*P,B=sb*P;
     const roots=cubic(pr?B-1:-1,pr?A-2*B-3*B*B:A-B-B*B,pr?B**3+B*B-A*B:-A*B).filter(x=>x>B);
     if(!roots.length)throw Error("No physical EOS root / 无有效体积根");
     const state=Z=>{
       const term=A/(B*(d1-d2))*Math.log((Z+d1*B)/(Z+d2*B));
       const ln=bi.map((b,i)=>b/sb*(Z-1)-Math.log(Z-B)-term*(2*ai[i]/sa-b/sb));
       return {Z,ln,V:Z*R*T/P,g:dot(z,ln),roots:roots.length};
     };
     const l=state(roots[0]);if(roots.length===1||branch==="liquid")return l;
     const v=state(roots.at(-1));if(branch==="vapor")return v;
     return l.g<v.g?l:v;
   }
   // Stationary tangent-plane iteration, normalized trial composition.
   function trial(z,P,kind,parent,limit=90){
     const gas=kind==="bubble";
     let u=normalize(z.map((v,i)=>v*(gas?wilson[i]/P:P/wilson[i])));
     for(let n=1;n<=limit;n++){
       const phase=eos(u,P,gas?"vapor":"liquid");
       const w=z.map((v,i)=>v*Math.exp(parent.ln[i]-phase.ln[i]));
       const S=sum(w),next=w.map(x=>x/S);
       const err=Math.max(...u.map((x,i)=>z[i]?Math.abs(Math.log(x/next[i])):0));
       if(err<2e-8){
         // The denser liquid can have a larger molar volume in a rich mixture.
         const mw=components.map(c=>c[4]);
         const dz=(gas?1:-1)*(dot(z,mw)/parent.V-dot(next,mw)/phase.V);
         return {score:Math.log(S),u:next,phase,err,n,dz};
       }
       u=next;
     }
     return null;
   }
   function saturation(z,kind,P){
     const parent=eos(z,P,kind==="bubble"?"liquid":"vapor");
     const trialPhase=trial(z,P,kind,parent,240);
     if(!trialPhase||trialPhase.dz<.01)return null;
     return trialPhase;
   }
   return {eos,trial,saturation,wilson,T,model};
 }
 function composition(input){
   if(!Array.isArray(input)||input.length!==components.length)throw RangeError("6 components / 需要六个组分");
   return normalize(input);
 }
 function flash(model,T,P,feed,maxIterations=160){
   check(P,.0001,150,"P (MPa)");const z=composition(feed),F=fluid(model,T),ref=F.eos(z,P);
   const trials=["bubble","dew"].map(k=>F.trial(z,P,k,ref,180));
   const init=trials.findIndex(s=>s&&s.score>2e-8);
   if(init<0){
     if(trials.some(v=>!v))throw Error("Stability test did not converge / 稳定性检验未收敛");
     const pure=z.findIndex(v=>v===1),crit=dot(z,components.map(c=>c[1]));
     const l=F.eos(z,P,"liquid"),v=F.eos(z,P,"vapor");
     const saturated=pure>=0&&v.Z-l.Z>1e-5&&Math.abs(l.g-v.g)<1e-7;
     if(saturated)return {phase:"saturated",beta:null,L:l,G:v,x:z,y:z,steps:1,error:0,balance:0};
     const gas=ref.roots>1?ref.Z===v.Z:trials[1].dz>.01?true:trials[0].dz>.01?false:(T>=crit||ref.V>3*R*crit/dot(z,components.map(c=>c[2])));
     const single={phase:gas?"vapor":"liquid",beta:gas?1:0,V:ref.V,balance:0,error:Math.max(...trials.map(s=>s.err)),steps:Math.max(...trials.map(s=>s.n)),dense:ref.roots===1&&T>=crit&&P>=dot(z,components.map(c=>c[2]))&&trials.every(s=>Math.abs(s.dz)<.01)};
     return gas?{...single,G:ref,y:z}:{...single,L:ref,x:z};
   }
   const lnK=z.map((_,i)=>trials[0]&&trials[1]&&trials[0].score>0&&trials[1].score>0?trials[1].phase.ln[i]-trials[0].phase.ln[i]:init===0?ref.ln[i]-trials[0].phase.ln[i]:trials[1].phase.ln[i]-ref.ln[i]);
   for(let n=1;n<=maxIterations;n++){
     const K=lnK.map(k=>Math.exp(k)),s=rr(z,K);
     if(s.beta===null)break;
     const x=s.x||normalize(z.map((v,i)=>v/K[i])),y=s.y||normalize(z.map((v,i)=>v*K[i]));
     const L=F.eos(x,P,"liquid"),G=F.eos(y,P,"vapor");
     const delta=lnK.map((k,i)=>L.ln[i]-G.ln[i]-k),error=Math.max(...delta.map((d,i)=>z[i]?Math.abs(d):0));
     if(error<1e-8&&s.phase==="two"&&Math.max(...x.map((a,i)=>Math.abs(a-y[i])))>1e-7){
       const balance=Math.max(...z.map((v,i)=>Math.abs(v-(1-s.beta)*x[i]-s.beta*y[i])));
       return {...s,L,G,K,V:(1-s.beta)*L.V+s.beta*G.V,error,balance,steps:n};
     }
     for(let i=0;i<lnK.length;i++)lnK[i]+=delta[i];
   }
   throw Error("Flash did not converge / 闪蒸未收敛");
 }
 function boundaries(model,T,feed){
   const z=composition(feed),F=fluid(model,T),pure=z.findIndex(v=>v===1),out={bubble:[],dew:[],skipped:0};
   if(pure>=0&&T>=components[pure][1])return out;
   for(const kind of ["bubble","dew"]){
     const grid=Array.from({length:75},(_,i)=>.0001*Math.pow(1e6,i/74));
     if(pure>=0){
       const est=F.wilson[pure];
       for(let i=-35;i<=35;i++)grid.push(est*Math.exp(i*.006));
     }
     let prev=null;
     for(let P of grid.filter(p=>p>=.0001&&p<=100).sort((a,b)=>a-b)){
       let s=F.saturation(z,kind,P);
       if(!s){
         // Locate the end of the non-trivial stationary branch before discarding it.
         if(prev&&prev.score>0){
           let a=prev.P,b=P;
           for(let j=0;j<18;j++){
             const mid=Math.sqrt(a*b),m=F.saturation(z,kind,mid);
             if(!m)b=mid;
             else if(m.score>0)a=mid;
             else {s=m;P=mid;break;}
           }
         }
         if(!s){prev=null;continue;}
       }
       if(prev&&prev.score*s.score<=0){
         let a=prev.P,b=P,value=null;
         for(let j=0;j<45;j++){
           const mid=Math.sqrt(a*b),m=F.saturation(z,kind,mid);
           if(!m)break;
           if(Math.abs(m.score)<2e-8){value={P:mid,error:Math.abs(m.score),trialError:m.err,steps:j+1};break;}
           if(m.score*prev.score>0)a=mid;else b=mid;
         }
         if(value){if(!out[kind].some(r=>Math.abs(Math.log(r.P/value.P))<1e-5))out[kind].push(value);}
         else out.skipped++;
       }
       prev={score:s.score,P};
     }
     if(pure>=0){out.dew=out.bubble.slice();break;}
   }
   return out;
 }
 function experiment(model,T,feed,type,start,end,count){
   if(!["CCE","DLE","CVD"].includes(type))throw RangeError("CCE / DLE / CVD");
   check(start,.01,100,"P start");check(end,.001,start,"P end");check(count,2,100,"steps");
   if(end>=start||!Number.isInteger(count))throw RangeError("P start > P end, integer steps");
   const original=composition(feed),rows=[];let n=1,z=original,initial,removed=original.map(()=>0);
   for(let i=0;i<=count;i++){
     const P=start*(end/start)**(i/count);
     let s;try{s=flash(model,T,P,z);}catch(e){return {rows,stop:P,reason:e.message};}
     if(s.beta===null)return {rows,stop:P,reason:"Pure saturation: quality unspecified / 纯物质饱和点缺少干度"};
     const V=n*s.V;if(!i)initial=V;
     let dn=0;
     if(type==="DLE"){
       if(i===0&&s.beta>1e-6)return {rows,stop:P,reason:"DLE requires an initial liquid / DLE 需要单液相初态"};
       dn=n*s.beta;
     }
     if(type==="CVD"&&i>0){
       dn=(V-initial)/(s.G?.V||1);
       if(V<initial-1e-8||(!s.G&&V>initial+1e-8)||dn>n*s.beta+1e-8)return {rows,stop:P,reason:"Gas withdrawal cannot restore cell volume / 仅排气无法恢复初始容积"};
       dn=Math.max(0,Math.min(dn,n*s.beta));
     }
     const inventory=z.map((x,j)=>n*x-dn*(s.y?.[j]||0));
     removed=removed.map((x,j)=>x+dn*(s.y?.[j]||0));
     const cell=V-dn*(s.G?.V||0),liquid=n*(1-s.beta)*(s.L?.V||0);
     n-=dn;
     if(n<1e-10)return {rows,stop:P,reason:"No retained liquid / 无剩余液相"};
     if(inventory.some(x=>x< -1e-9))throw Error("Component deficit / 组分亏空");
     z=normalize(inventory.map(v=>Math.max(0,v)));
     const balance=Math.max(s.balance,...original.map((v,j)=>Math.abs(v-removed[j]-n*z[j])));
     if(balance>1e-7||(type==="CVD"&&Math.abs(cell/initial-1)>1e-6))throw Error("Material or volume check failed / 物料或容积平衡失败");
     rows.push({P,V,cell,relative:cell/initial,liquid:liquid/initial,n,dn,beta:s.beta,z,x:s.x,y:s.y,error:s.error,balance,steps:s.steps});
   }
   return {rows};
 }
 function oil(P,T,api,sg){
   check(api,10,50,"API");check(sg,.55,1.5,"SG");check(T,293.15,422.04,"T");check(P,.101325,48,"P");
   const f=(T-273.15)*1.8+32,psi=P*145.03773773;
   const rs=sg*((psi/18.2+1.4)*10**(.0125*api-.00091*f))**1.2048;
   const bo=.9759+.00012*(rs*Math.sqrt(sg*(api+131.5)/141.5)+1.25*f)**1.2;
   const dead=10**(10**(3.0324-.02023*api)*f**-1.163)-1;
   const viscosity=10.715*(rs+100)**-.515*dead**(5.44*(rs+150)**-.338);
   return {rs,bo,viscosity,dead};
 }
 function gasViscosity(T,vapor,y){
   const mw=dot(y,components.map(c=>c[4])),rho=mw/vapor.V/1000,tr=1.8*T;
   const k=(9.379+.01607*mw)*tr**1.5/(209.2+19.26*mw+tr),x=3.448+986.4/tr+.01009*mw;
   return {mw,rho,mu:1e-4*k*Math.exp(x*rho**(2.447-.2224*x))};
 }
 function workerSource(){
   return "const M=("+createFluid.toString()+")();onmessage=e=>{const {model,z,T}=e.data;try{const points=[];for(let i=0;i<=36;i++){const t=190+10*i;points.push({T:t,...M.boundaries(model,t,z)});}postMessage({points,at:M.boundaries(model,T,z)});}catch(err){postMessage({error:err.message});}}";
 }
 return {components,presets,normalize,rr,flash,fluid,boundaries,experiment,oil,gasViscosity,workerSource};
})();
if(typeof module!=='undefined')module.exports=globalThis.PVT;

"use strict";
(()=>{
 // Symmetric block with a constant-pressure fracture at x=0 and no flow at L.
 const fields={oil:[
   ["spacing",60,24,120,1,"m"],["k",4,.5,50,.1,"µD"],["phi",.08,.03,.2,.005,"–"],
   ["ct",.002,.001,.006,.0001,"MPa⁻¹"],["mu",.9,.4,3,.1,"cP"],["days",730,180,3650,1,"d"]
 ]};
 function slab(Fo,profile){
   if(Fo===0)return {depletion:0,mid:0,field:profile?Array.from({length:65},(_,j)=>j?0:100):[]};
   // Truncate when even the first omitted mode is smaller than exp(-38).
   const count=Math.ceil(Math.sqrt(38/Fo)/Math.PI)+1;
   let avg=0,mid=0;
   const a=profile?new Float64Array(65):null;
   for(let i=0;i<count;i++){
     const lambda=(i+.5)*Math.PI,b=2*Math.exp(-lambda*lambda*Fo)/lambda;
     avg+=b/lambda;mid+=(i%2?-1:1)*b;
     if(a)for(let j=1;j<=64;j++)a[j]+=b*Math.sin(lambda*j/64);
   }
   const fraction=x=>100*(1-x);
   return {depletion:fraction(avg),mid:fraction(mid),field:a?Array.from(a,fraction):[]};
 }
 function run(id,v){
   if(id!=="oil")throw Error("oil");
   for(const [k,,lo,hi] of fields.oil)if(!Number.isFinite(v[k])||v[k]<lo||v[k]>hi)throw Error(k+" ∈ ["+lo+", "+hi+"]");
   const alpha=.08527017312*.001*v.k/(v.phi*v.ct*v.mu),tau=(v.spacing/2)**2/alpha;
   const rows=[],frames=[];
   for(let i=0;i<=80;i++){
     const t=v.days*i/80,Fo=t/tau,r=slab(Fo,true),wide=slab(Fo/4,false);
     rows.push([t,r.depletion,wide.depletion,200*Math.sqrt(Fo/Math.PI),r.mid]);
     frames.push(r.field);
   }
   const a=rows.at(-1);
   return {columns:["time_d","released_D_pct","released_2D_pct","isolated_extrapolation_pct","mid_drawdown_pct"],rows,frames,
     metrics:[alpha,tau,a[1],a[1]-a[2]]};
 }
 globalThis.OilLab={fields,run};
})();

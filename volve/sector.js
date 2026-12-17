"use strict";
// Conforming 5 × 5 × 3 corner-point sector. Coordinates in m, permeability in mD.
globalThis.VolveSector=(()=>{
 const seq=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)),sum=a=>a.reduce((s,x)=>s+x,0);
 const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],sub=(a,b)=>a.map((x,i)=>x-b[i]);
 const cross=([x,y,z],[u,v,w])=>[y*w-z*v,z*u-x*w,x*v-y*u];
 const avg=a=>seq(3,i=>sum(a.map(x=>x[i]))/a.length);
 const check=(x,msg)=>{if(!x)throw Error(msg)};
 const unit=9.869233e-16*1e9*86400;
 const defaults={i:27,j:30,k:2,dPin:4,bhp:24,limit:100,kv:.05,days:360,dt:4,pattern:0};
 const bounds={i:[1,104],j:[1,96],k:[1,61],dPin:[.1,12],bhp:[5,50],limit:[1,500],kv:[.001,1],days:[10,1800],dt:[.1,20],pattern:[0,1]};
 function validate(p){
   for(const [k,[a,b]] of Object.entries(bounds))check(Number.isFinite(p[k])&&p[k]>=a&&p[k]<=b&&
     (!["i","j","k","pattern"].includes(k)||Number.isInteger(p[k])),"IJK / "+k);
 }
 // Integrate the determinant of the trilinear mapping at 2 × 2 × 2 Gauss nodes.
 function volume(c){
   const t=.5/Math.sqrt(3),pts=[.5-t,.5+t];
   let v=0;
   for(const x of pts)for(const y of pts)for(const z of pts){
     const r=[x,y,z];
     const J=seq(3,a=>seq(3,b=>sum(c.map((p,i)=>{
       let w=1;
       for(let d=0;d<3;d++)w*=a===d?(i>>d&1?1:-1):(i>>d&1?r[d]:1-r[d]);
       return w*(p[b]-c[0][b]);
     }))));
     const det=dot(J[0],cross(J[1],J[2]));
     check(det>1e-5,"Jacobian ≤ 0 / pinch");v+=det/8;
   }
   return v;
 }
 function mesh(g,p){
   validate(p);check(g.external&&g.PORO&&g.PERMX,"Volve2OPM ACTNUM_2013 / PORO / PERMX");
   const cells=seq(75,n=>{
     const i=p.i-1+n%5,j=p.j-1+Math.floor(n/5)%5,k=p.k-1+Math.floor(n/25),ix=i+g.nx*(j+g.ny*k);
     const phi=g.PORO[ix],kx=g.PERMX[ix];
     check(g.external[ix]&&phi>0&&kx>0,"ACTNUM / φ / k · "+[i+1,j+1,k+1]);
     const c=CornerGrid.corners(g,i,j,k),v=volume(c);
     return {i:i+1,j:j+1,k:k+1,c,x:avg(c),v,phi,kx,pv:phi*v};
   });
   const edges=[];let skew=0;
   for(const [i,a] of cells.entries())for(const [axis,stride] of [1,5,25].entries()){
     if(Math.floor(i/stride)%[5,5,3][axis]===[4,4,2][axis])continue;
     const j=i+stride,b=cells[j],face=[];
     for(let k=0;k<8;k++)if(k>>axis&1){
       check(Math.hypot(...sub(a.c[k],b.c[k-(1<<axis)]))<.002,"Fault / gap · "+[a.i,a.j,a.k]+" → "+[b.i,b.j,b.k]);
       face.push(a.c[k]);
     }
     const w=cross(sub(face[3],face[0]),sub(face[2],face[1])),A=Math.hypot(...w)/2;
     const u=w.map(x=>x/(2*A)),center=avg(face);
     const da=dot(sub(center,a.x),u),db=dot(sub(b.x,center),u);
     check(da*db>0&&A>0,"Face geometry");
     const diff=sub(b.x,a.x);
     skew=Math.max(skew,Math.acos(Math.min(1,Math.abs(dot(diff,u))/Math.hypot(...diff)))*180/Math.PI);
     edges.push({i,j,left:(Math.abs(da)/a.kx)/(Math.abs(da)/a.kx+Math.abs(db)/b.kx),T:unit*A*(axis===2?p.kv:1)/(Math.abs(da)/a.kx+Math.abs(db)/b.kx)});
   }
   return {cells,edges,skew,pv:sum(cells.map(c=>c.pv)),inj:p.pattern?29:25,prod:p.pattern?45:49};
 }
 // Lower band Cholesky. I fastest, maximum neighbor offset 25.
 function solve(A,b,n){
   const x=b.slice(),w=25;
   for(let i=0;i<n;i++){
     const start=Math.max(0,i-w);
     for(let j=start;j<=i;j++){
       let s=A[i*n+j];
       for(let k=start;k<j;k++)s-=A[i*n+k]*A[j*n+k];
       if(i===j){check(s>0,"Cholesky");A[i*n+i]=Math.sqrt(s)}
       else A[i*n+j]=s/A[j*n+j];
     }
     for(let k=start;k<i;k++)x[i]-=A[i*n+k]*x[k];
     x[i]/=A[i*n+i];
   }
   for(let i=n-1;i>=0;i--){
     for(let j=i+1;j<Math.min(n,i+w+1);j++)x[i]-=A[j*n+i]*x[j];
     x[i]/=A[i*n+i];
   }
   return x;
 }
 function flux(m,p,sw){
   const {cells,edges,inj,prod}=m,n=cells.length;
   const mob=new Float64Array(n),fw=new Float64Array(n);
   for(let i=0;i<n;i++){
     const s=(sw[i]-.2)/.6,lw=s*s/.7,lo=(1-s)**2/3;
     mob[i]=lw+lo;fw[i]=lw/mob[i];
   }
   const A=new Float64Array(n*n),b=new Float64Array(n);
   const tr=edges.map(({i,j,T})=>{
     const t=2*T*mob[i]*mob[j]/(mob[i]+mob[j]);
     A[i*n+i]+=t;A[j*n+j]+=t;A[j*n+i]=-t;return t;
   });
   // Linear, constant productivity / injectivity (m³/d/MPa). Solve for unit BHP spread.
   const J=120;
   A[inj*n+inj]+=J;A[prod*n+prod]+=J;b[inj]=J;
   const h=solve(A,b,n);
   const q1=h[prod]*J;check(q1>0,"q ≤ 0");
   const dp=Math.min(p.dPin,p.limit/q1),q=dp*q1;
   const out=new Float64Array(n),dw=new Float64Array(n),balance=new Float64Array(n);
   dw[inj]=q;dw[prod]=-q*fw[prod];out[prod]=q;balance[inj]=q;balance[prod]=-q;
   edges.forEach(({i,j},e)=>{
     const rate=tr[e]*dp*(h[i]-h[j]),up=rate>=0?i:j;
     out[up]+=Math.abs(rate);dw[i]-=rate*fw[up];dw[j]+=rate*fw[up];
     balance[i]-=rate;balance[j]+=rate;
   });
   const residual=Math.max(...balance.map(Math.abs));
   check(residual<1e-7*Math.max(1,q),"Flux residual · "+residual);
   const dt=Math.min(...cells.map((c,i)=>out[i] ? .12*c.pv/out[i]:Infinity));
   return {dt,dw,q,wc:fw[prod],pin:p.bhp+dp,pressure:h.map(x=>p.bhp+x*dp),residual};
 }
 function run(m,p,progress=()=>{},refine=1,initial=null){
   validate(p);
   const sw=new Float64Array(m.cells.length).fill(.2),frames=[];
   if(initial){
     check(initial.length===sw.length&&initial.every(v=>v>=.2-1e-7&&v<=.8+1e-7),"Initial Sw");
     sw.set(initial);
   }
   let day=0,steps=0,oil=0,water=0,injected=0,error=0,residual=0,capDays=0;
   let f=flux(m,p,sw);
   for(let j=0;j<=24;j++){
     const target=p.days*j/24;
     while(day<target-1e-9){
       check(++steps<=25000,"Δt / 25000");
       const dt=Math.min(f.dt/refine,p.dt/refine,target-day);
       check(dt>1e-9,"Δt ≤ 10⁻⁹");
       for(const [i,c] of m.cells.entries()){
         sw[i]+=dt*f.dw[i]/c.pv;
         check(sw[i]>=.2-1e-7&&sw[i]<=.8+1e-7,"Sw · "+[c.i,c.j,c.k]);
       }
       day+=dt;injected+=dt*f.q;oil+=dt*f.q*(1-f.wc);water+=dt*f.q*f.wc;
       if(f.pin<p.bhp+p.dPin-1e-8)capDays+=dt;
       const stored=sum(m.cells.map((c,i)=>c.pv*(sw[i]-(initial?initial[i]:.2))));
       error=Math.max(error,Math.abs(stored-oil)/m.pv,Math.abs(stored+water-injected)/m.pv);
       check(error<1e-7,"PV · "+error);
       residual=Math.max(residual,f.residual);f=flux(m,p,sw);
     }
     frames.push({day,sw:sw.slice(),pressure:f.pressure,oil,water,injected,wc:f.wc,q:f.q,pin:f.pin});
     progress(j/24);
   }
   return {frames,steps,error,residual,capDays,oil,water,injected};
 }
 return {defaults,bounds,mesh,run,volume,flux};
})();
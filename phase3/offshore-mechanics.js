"use strict";
const createMechanics=function(math){
 const pi=Math.PI,g=9.80665,rho=1025,E=2e11,air=1.225;
 const defaults={H:2,T:9,h:60,U:.55,wind:18,area:240,cw:1.1,cd:1,cm:2,D:.45,wall:22,bottom:350,inside:850,leg:1.2,jwall:35,width:22,deck:5000,
   length:36,beam:20,height:12,mass:4200,kg:7,added:.5,damping:.15,horizontal:220,wet:1.4,
   sn:90,cycles:2e6,m:3,hours:1500,st:.2,ca:1};
 const ranges={H:[0,12],T:[3,25],h:[8,400],U:[-3,3],wind:[-60,60],area:[0,3000],cw:[.1,3],cd:[.1,3],cm:[0,4],D:[.1,2],wall:[2,100],bottom:[0,1e4],inside:[0,1500],leg:[.2,4],jwall:[4,150],width:[3,80],deck:[0,1e5],length:[5,200],beam:[3,90],height:[2,40],mass:[20,2e5],kg:[0,55],added:[0,4],damping:[.01,1],horizontal:[5,5000],wet:[.05,10],sn:[1,500],cycles:[100,1e10],m:[2,8],hours:[0,8760],st:[.05,.4],ca:[0,3]};
 function wave(H,T,h){
   const w=2*pi/T,k=math.bisect(x=>g*x*Math.tanh(x*h)-w*w,0,4,1e-13);
   return {w,k,L:2*pi/k,ka:k*H/2,c:w/k,residual:Math.abs(g*k*Math.tanh(k*h)-w*w)};
 }
 function section(D,wall){
   const d=D-wall/500;
   if(d<=0)throw RangeError("2t < D / 两倍壁厚应小于外径");
   return {A:pi*(D*D-d*d)/4,I:pi*(D**4-d**4)/64,disp:pi*D*D/4,bore:pi*d*d/4};
 }
 function kinematics(c,w,d,theta){
   const ratio=Math.exp(-w.k*d)*(1+Math.exp(-2*w.k*(c.h-d)))/(-Math.expm1(-2*w.k*c.h));
   const amp=c.H/2*w.w*ratio;
   return {u:amp*Math.cos(theta),a:amp*w.w*Math.sin(theta)};
 }
 function morison(c,D,u,a){
   const v=c.U+u,drag=.5*rho*c.cd*D*Math.abs(v)*v,inertia=rho*c.cm*pi*D*D/4*a;
   return {drag,inertia,q:drag+inertia};
 }
 function hydro(c,w){
   const volume=c.mass*1000/rho,draft=volume/(c.beam*c.length),KB=draft/2,BM=c.beam**2/(12*draft),GM=KB+BM-c.kg;
   if(draft>=Math.min(c.height,c.h))throw RangeError("Draft exceeds hull or water depth / 吃水超出型深或水深");
   const K=rho*g*c.beam*c.length,wn=Math.sqrt(K/(c.mass*1000*(1+c.added))),r=w.w/wn,b=w.k*c.length/2;
   const amplitude=c.H/2*Math.sin(b)/b/Math.hypot(1-r*r,2*c.damping*r),lag=Math.atan2(2*c.damping*r,1-r*r);
   return {volume,draft,KB,BM,GM,K,wn,buoyancy:volume*rho*g/1000,amplitude,lag};
 }
 // Horizontal tension controlled by ideal payout. Vertical datum is the bed.
 function line(h,H,wet){
   if(h<=0||H<=0||wet<=0)throw RangeError("Invalid catenary / 悬链线参数无效");
   const a=H/wet,reach=a*Math.acosh(1+h/a),length=Math.sqrt(h*h+2*a*h);
   const at=x=>({x,z:2*a*Math.sinh(x/(2*a))**2,tension:H*Math.cosh(x/a)});
   return {a,reach,length,vertical:wet*length,top:H+wet*h,points:Array.from({length:49},(_,i)=>at(reach*i/48))};
 }
 // Cholesky factorization for small positive-definite stiffness matrices.
 function factor(K){
   const L=K.map(r=>r.slice()),n=L.length;
   for(let i=0;i<n;i++)for(let j=0;j<=i;j++){
     let s=K[i][j];for(let k=0;k<j;k++)s-=L[i][k]*L[j][k];
     if(i===j&&!(s>0))throw Error("Singular stiffness / 刚度矩阵奇异");
     L[i][j]=i===j?Math.sqrt(s):s/L[j][j];
   }
   return rhs=>{
     const x=rhs.slice();
     for(let i=0;i<n;i++){for(let j=0;j<i;j++)x[i]-=L[i][j]*x[j];x[i]/=L[i][i];}
     for(let i=n-1;i>=0;i--){for(let j=i+1;j<n;j++)x[i]-=L[j][i]*x[j];x[i]/=L[i][i];}
     return x;
   };
 }
 const arr=(n,f)=>Array.from({length:n},(_,i)=>f(i)),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
 function jacket(c){
   const nodes=[[-c.width/2,0],[c.width/2,0],[-c.width/2,c.h],[c.width/2,c.h]],A=section(c.leg,c.jwall).A;
   const K=arr(4,()=>arr(4,()=>0));
   const members=[[0,2],[1,3],[2,3],[0,3],[1,2]].map(([i,j])=>{
     const dx=nodes[j][0]-nodes[i][0],dy=nodes[j][1]-nodes[i][1],L=Math.hypot(dx,dy);
     const b=arr(4,k=>((Math.floor(k/2)+2===j?1:0)-(Math.floor(k/2)+2===i?1:0))*(k%2?dy:dx)/L);
     for(let r=0;r<4;r++)for(let s=0;s<4;s++)K[r][s]+=E*A/L*b[r]*b[s];
     return {i,j,L,b,dx,dy};
   });
   const solve=factor(K);
   return {nodes,solve:(left,right)=>{
     const loads=[left,-500*c.deck,right,-500*c.deck],u=solve(loads);
     const bars=members.map(({i,j,L,b,dx,dy})=>{
       const strain=dot(b,u)/L,N=E*A*strain;
       return {i,j,L,N:N/1000,stress:E*strain/1e6,rx:i<2?-N*dx/L/1000:0,ry:i<2?-N*dy/L/1000:0};
     });
     return {bars,u,residual:Math.max(...K.map((row,i)=>Math.abs(dot(row,u)-loads[i])))};
   }};
 }
 function riser(c,n=80,modes=20){
   const s=section(c.D,c.wall),dry=7850*s.A+c.inside*s.bore,weight=(dry-rho*s.disp)*g;
   const tension=d=>c.bottom*1000+weight*(c.h-d);
   if(tension(0)<0)throw RangeError("Compressive riser / 立管出现压缩，超出受拉模型");
   const dx=c.h/n,q=arr(modes,i=>(i+1)*pi/c.h),grid=arr(n+1,i=>i*dx);
   const basis=grid.map(d=>q.map(k=>Math.sin(k*d))),slopes=grid.map(d=>q.map(k=>k*Math.cos(k*d)));
   if(n%2||modes>=n/2)throw RangeError("Even grid and modes < n/2");
   const integral=f=>grid.reduce((a,d,i)=>a+dx*f(i,d)*(!i||i===n?1:i%2?4:2)/3,0);
   const K=q.map((k,i)=>q.map((v,j)=>(i===j?E*s.I*k**4*c.h/2:0)+integral((l,d)=>tension(d)*slopes[l][i]*slopes[l][j])));
   const solve=factor(K),mu=dry+c.ca*rho*s.disp;
   const fn=Math.sqrt(K[0][0]/(mu*c.h/2))/(2*pi);
   return {s,weight,mu,fn,grid,integral,solve:loads=>{
     const a=solve(q.map((_,j)=>integral(i=>loads[i]*basis[i][j])));
     const curvature=a.map((v,i)=>-v*q[i]**2);
     return grid.map((d,i)=>({d,tension:tension(d)/1000,axial:tension(d)/s.A/1e6,
       extension:(tension(0)*d-weight*d*d/2)/(E*s.A)*1000,y:dot(a,basis[i])*1000,
       stress:dot(curvature,basis[i])*E*c.D/2/1e6}));
   }};
 }
 function fatigue(range,c){
   const N=range>0?c.cycles*(c.sn/range)**c.m:Infinity,annual=c.hours*3600/c.T/N;
   return {N,annual,years:annual?1/annual:Infinity};
 }
 function run(raw={}){
   const c={...defaults,...raw};
   for(const [k,v] of Object.entries(ranges))math.bounded(c[k],...v,k);
   const w=wave(c.H,c.T,c.h);
   if(w.ka>.25||c.H/c.h>.3)throw RangeError("Small-wave screen: ka ≤ 0.25, H/h ≤ 0.30 / 超出小振幅筛查界限");
   if(Math.max(c.D,c.leg)>=.2*w.L)throw RangeError("Morison: D / L < 0.2");
   const b=hydro(c,w),r=riser(c),j=jacket(c),wind=.5*air*c.cw*c.area*c.wind*Math.abs(c.wind);
   if(c.h-b.draft<=Math.abs(b.amplitude))throw RangeError("Fairlead reaches bed / 导缆孔触底");
   const frames=arr(97,k=>{
     const time=c.T*k/96,phase=w.w*time;
     const profile=r.grid.map(d=>{
       const v=kinematics(c,w,d,-phase);return {...v,...morison(c,c.D,v.u,v.a)};
     });
     const bend=r.solve(profile.map(v=>v.q));
     profile.forEach((v,i)=>Object.assign(v,bend[i]));
     const legs=[-1,1].map(sign=>{
       const theta=sign*c.width*w.k/2-phase;
       const q=r.grid.map(d=>{const v=kinematics(c,w,d,theta);return morison(c,c.leg,v.u,v.a).q;});
       const top=r.integral((i,d)=>q[i]*(1-d/c.h));
       return {top,total:r.integral(i=>q[i])};
     });
     const truss=j.solve(...legs.map(v=>v.top+wind/2));
     const heave=b.amplitude*Math.cos(phase-b.lag);
     return {time,phase,profile,heave,eta:c.H/2*Math.cos(phase),truss,legs,
       mooring:line(c.h-b.draft+heave,c.horizontal,c.wet),
       drag:r.integral(i=>profile[i].drag)/1000,inertia:r.integral(i=>profile[i].inertia)/1000,
       force:r.integral(i=>profile[i].q)/1000,moment:r.integral((i,d)=>profile[i].q*(c.h-d))/1000};
   });
   const rangesByDepth=r.grid.map((d,i)=>{
     const stress=frames.map(a=>a.profile[i].stress);
     return {d,range:Math.max(...stress)-Math.min(...stress)};
   });
   const hot=rangesByDepth.reduce((a,v)=>v.range>a.range?v:a);
   const peak=key=>Math.max(...frames.map(a=>Math.max(...a.profile.map(v=>Math.abs(v[key])))));
   const maxY=peak("y"),maxQ=peak("q"),maxStress=peak("stress");
   const fs=c.st*Math.abs(c.U)/c.D;
   return {c,w,b,frames,wind:wind/1000,nodes:j.nodes,steel:r.s,weight:r.weight,mu:r.mu,
     fn:r.fn,fs,vr:Math.abs(c.U)/(r.fn*c.D),hot,damage:fatigue(hot.range,c),maxY,maxQ,maxStress,
     currentOnly:.5*rho*c.cd*c.D*c.U*Math.abs(c.U)*c.h/1000};
 }
 return {defaults,ranges,wave,section,kinematics,morison,riser,jacket,hydro,line,fatigue,run};
};
if(typeof module!=="undefined")module.exports=createMechanics(require("./math.js"));
else globalThis.OffshoreMechanics=createMechanics(Phase3Math);

"use strict";
(()=>{
 const {add,table,map,constants:{rad}}=GeoLab,{arr,check}=Eng;
 const {sin,cos,atan2,hypot}=Math;
 const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
 const rotate=(A,B)=>B.map(x=>B.map(y=>dot(A.map(r=>dot(r,y)),x)));
 // Orthogonal Jacobi rotations for a symmetric 3 x 3 stress tensor.
 function eigen(A){
   let V=[[1,0,0],[0,1,0],[0,0,1]];
   for(let it=0;it<40;it++){
     const [i,j]=[[0,1],[0,2],[1,2]].sort(([i,j],[k,l])=>Math.abs(A[k][l])-Math.abs(A[i][j]))[0];
     if(Math.abs(A[i][j])<1e-10)return V.map((v,k)=>[A[k][k],...v]).sort((a,b)=>b[0]-a[0]);
     const a=atan2(2*A[i][j],A[i][i]-A[j][j])/2;
     const R=[[1,0,0],[0,1,0],[0,0,1]];
     R[i][i]=R[j][j]=cos(a);R[i][j]=sin(a);R[j][i]=-sin(a);
     A=rotate(A,R);V=R.map(r=>V[0].map((_,k)=>dot(r,V.map(x=>x[k]))));
   }
   throw Error("Jacobi > 40");
 }
 function rock(v){
   const e=v.alpha*v.pp,d=v.pw-e,i=v.inc*rad,b=v.az*rad;
   const A=[[v.X-e,v.xy,v.xz],[v.xy,v.Y-e,v.yz],[v.xz,v.yz,v.Z-e]];
   const B=[[cos(i)*cos(b),cos(i)*sin(b),-sin(i)],[-sin(b),cos(b),0],[sin(i)*cos(b),sin(i)*sin(b),cos(i)]];
   const [[X,S,U],[,Y,V],[,,Z]]=rotate(A,B);
   const m=(X+Y)/2,h=(X-Y)/2,f=v.f*rad;
   function at(r,t,full=true){
     const w=1/r**2,H=h*cos(2*t)+S*sin(2*t);
     const rr=m*(1-w)+H*(1-4*w+3*w*w)+d*w,tt=m*(1+w)-H*(1+3*w*w)-d*w;
     const zz=Z-4*v.nu*w*H,rt=(S*cos(2*t)-h*sin(2*t))*(1+2*w-3*w*w);
     const rz=(U*cos(t)+V*sin(t))*(1-w),tz=(V*cos(t)-U*sin(t))*(1+w);
     if(!full)return tt;
     const a=eigen([[rr,rt,rz],[rt,tt,tz],[rz,tz,zz]]);
     const hi=a[0][0],lo=a[2][0],mc=2*v.c*cos(f)+lo*(1+sin(f))-hi*(1-sin(f)),tensile=lo+v.T;
     return {rr,tt,zz,rt,rz,tz,a,mc,tensile,margin:Math.min(mc,tensile)};
   }
   return {A,B,at,d};
 }
 Object.assign(GeoLab,{eigen,rock});
 add("rock","定向井应力|Borehole stress|坑井周辺応力|Contraintes du puits",[
   ...["X","Y","Z","xy","xz","yz"].map((s,i)=>[s,[62,48,70,2,0,0][i],i<3?0:-50,i<3?150:50,"MPa","σ"+s]),
   ["inc",25,0,90,"deg","井斜|Inclination|傾斜角|Inclinaison"],["az",30,0,360,"deg","从 X 到 Y 方位角|Azimuth X to Y|方位角 X→Y|Azimut X→Y"],
   ["pp",26,0,100,"MPa","孔隙压力|Pore pressure|間隙圧|Pression interstitielle"],
   ["pw",33,0,120,"MPa","井内压力|Well pressure|坑内圧|Pression du puits"],
   ["alpha",1,0,1,"–","Biot α"],["nu",.25,.01,.49,"–","Poisson ν"],
   ["c",17,.1,80,"MPa","黏聚力|Cohesion|粘着力|Cohésion"],["f",32,0,60,"deg","摩擦角|Friction angle|摩擦角|Angle de frottement"],["T",4,0,30,"MPa","抗拉强度|Tensile strength|引張強度|Résistance en traction"],
   ["theta",45,0,360,"deg","井壁取样角|Wall angle|坑壁角度|Angle de paroi"]
 ],"S′ = B(σ − αpI)Bᵀ → σθ = m(1+w) − H(1+3w²) − (pw−αp)w\nw = (a/r)², m = (S′xx+S′yy)/2, H = (S′xx−S′yy)cos(2θ)/2 + S′xy sin(2θ)\nF = min[2c cosφ + σ₃(1+sinφ) − σ₁(1−sinφ), σ₃ + T]",
 "压正，Z 向下。B 的局部 x 指向井斜增大方向。无限均质线弹性、圆孔、均匀孔压，远场固定，壁面无剪力。逐点 Jacobi 求主值，F<0 为潜在破坏。无塑性、热应力或渗漏，不用于井控。|Compression positive, Z down. Local x follows increasing inclination. Infinite elastic medium, circular hole, uniform pore pressure, fixed far field, shear-free wall. Jacobi principal values. F<0 indicates potential failure. No plasticity, heating or leakoff. Never use for well control.|圧縮正、Z は下向き。均質弾性体の円孔、間隙圧一定、坑壁せん断なし。F<0 は破壊の可能性。塑性・浸透なし。現場判断不可。|Compression positive, Z vers le bas. Milieu élastique infini, puits circulaire, pression interstitielle uniforme. F<0 indique une rupture possible. Ni plasticité ni fuite. Aucun usage opérationnel.",
 ["Espinoza · Wellbore stability","https://dnicolasespinoza.github.io/ch6_WellboreGeomech.html"],v=>{
   const {at,d}=rock(v),n=75;
   const cells=arr(n*n,j=>{const x=(j%n-37)/12,y=(Math.floor(j/n)-37)/12,r=hypot(x,y);return r<1?null:at(r,atan2(y,x))});
   const w=arr(361,i=>at(1,i*rad)),s=at(1,v.theta*rad),a=s.a.map(x=>x[0]);
   const wallError=Math.max(...w.map(x=>hypot(x.rr-d,x.rt,x.rz)));
   const low=Math.min(...w.map(x=>x.margin)),fine=Math.min(...arr(720,j=>at(1,j*rad/2).margin));
   const circles=arr(181,j=>{const t=j*2*rad;return [j*2,...[[0,2],[0,1],[1,2]].flatMap(([k,l])=>{const R=(a[k]-a[l])/2;return [a[l]+R*(1+cos(t)),R*sin(t)]})]});
   return {metrics:[["最小壁面余量 F|Min wall F",low,"MPa"],["剪切超限角占比|Shear exceedance",w.slice(0,-1).filter(x=>x.mc<0).length/3.6,"%"],["拉伸超限角占比|Tensile exceedance",w.slice(0,-1).filter(x=>x.tensile<0).length/3.6,"%"],["σθ",s.tt,"MPa"]],
   checks:[["壁面牵引误差|Traction error",wallError,"MPa"],["ΔF · 0.5° − 1°",fine-low,"MPa"]],
   maps:[["margin","破坏余量 F|Failure margin F|破壊余裕 F|Marge de rupture F"],["tt","σθ"],["zz","σz"]].map(([k,l])=>map(l,"MPa",n,n,cells.map(z=>z?.[k]??null),[n/12,n/12,"x/a","y/a"],{center:true,risk:k==="margin",rim:k==="margin"?w.map(s=>s.margin):null})),
   tables:[table("井壁|Wall",["θ@deg","σθ@MPa","σz@MPa","F@MPa"],w.map((z,j)=>[j,z.tt,z.zz,z.margin]),[[0,1,2,3]]),
    table("莫尔圆|Mohr circles|モール円|Cercles de Mohr",["2β@deg","σ13@MPa","τ13@MPa","σ12@MPa","τ12@MPa","σ23@MPa","τ23@MPa"],circles,[[1,2],[3,4],[5,6]]),
    table("井壁主方向|Wall eigenvectors",["σ′@MPa","r","θ","z"],s.a)]};
 },["labs/engineering-geomechanics","labs/drilling-well","rd-thm"]);
})();

"use strict";
(()=>{
 const G=GeoLab,{sum,avg,check,arr}=Eng;
 // Quadratic Corey end points shared with the legacy analytical reference.
 const swc=.2,mobile=.6;
 function displace(v,n=v.n,stage=11,save=true){
   const {L,H,h,phi,q,muOil,muWater,krOil,krWater}=v;
   const N=n*n,pv=L*H*h*phi,cell=pv/N,M=krWater*muOil/(krOil*muWater);
   const end=pv*v.pvi/q,bound=(1+M)/Math.sqrt(M);
   const s=Array(N).fill(0),cfg={...v,p0:1,p1:0,q:0,mu:1,xi:0,yi:0,xp:0,yp:0};
   const k=G.flow(cfg,n).perm;
   let t=0,produced=0,closure=0,worst=0,steps=0,courant=0;
   const rows=[],frames=[],vectorFrames=[];
   for(let j=0;j<=v.m;){
     const lw=s.map(z=>krWater*z*z/muWater);
     const total=lw.map((z,i)=>z+krOil*(1-s[i])**2/muOil),fw=lw.map((z,i)=>z/total[i]);
     // Linear pressure problem. Solve with a 1 MPa drop then scale to total rate.
     const a=G.flow(cfg,n,k.map((z,i)=>z*total[i])),dp=q/a.Qin;
     check(dp>0&&Number.isFinite(dp),"Δp");
     worst=Math.max(worst,a.residual*dp);
     let waterRate=0,maxOut=0;
     const net=a.flux.map(([l,r,b,u],i)=>{
       // West and south positive into cell, east and north positive out.
       const left=i%n===0?1:l>=0?fw[i-1]:fw[i];
       const right=r>=0||i%n===n-1?fw[i]:fw[i+1];
       const bottom=b>0?fw[i-n]:fw[i],top=u<0?fw[i+n]:fw[i];
       if(i%n===n-1)waterRate+=r*fw[i]*dp;
       maxOut=Math.max(maxOut,dp*(Math.max(-l,0)+Math.max(r,0)+Math.max(-b,0)+Math.max(u,0)));
       return dp*(l*left-r*right+b*bottom-u*top);
     });
     const inventory=sum(s)*mobile*cell;
     closure=Math.max(closure,Math.abs(q*t-produced-inventory)/pv);
     if(t>=end*j/v.m-1e-10){
       const volume=q*t-produced;
       rows.push([t,t*q/pv,waterRate/q,100*volume/(pv*(1-swc)),volume,produced,dp,steps]);
       if(save){
         frames.push([s.map(z=>swc+mobile*z),a.p.map(z=>v.p1+dp*z),fw,k,a.u.map(z=>Math.hypot(...z)*dp)]);
         vectorFrames.push(a.u.map(([x,y])=>[x*dp,y*dp]));
       }
       G.progress?.(stage,j+1,v.m+1);
       if(++j>v.m)break;
     }
     const dt=Math.min(end*j/v.m-t,v.cfl*cell*mobile/(bound*maxOut));
     check(dt>0&&++steps<=6000,"CFL · >6000");
     courant=Math.max(courant,dt*bound*maxOut/(cell*mobile));
     for(let i=0;i<N;i++)s[i]+=net[i]*dt/(cell*mobile);
     check(s.every(z=>z>=-1e-8&&z<=1+1e-8),"Sw ∉ [0.2,0.8]");
     produced+=waterRate*dt;t+=dt;
   }
   return {rows,last:rows.at(-1),frames,vectorFrames,closure,worst,courant,steps};
 }
 G.displace=displace;
 G.add("displace","二维油水驱替|2D waterflood|二次元水攻法|Injection d’eau 2D",[
   ["n",10,6,16,"int","每边网格数|Cells per side|格子数|Mailles par côté"],
   ["m",24,10,60,"int","输出间隔数|Output intervals|出力区間|Intervalles"],
   ["q",450,30,1000,"m³/d","西侧总注入率|West injection rate|西端圧入量|Injection à l’ouest"],
   ["pvi",.55,.05,1,"–","注入孔隙体积比|Injected pore volumes|注入孔隙体積比|Volumes poreux injectés"],
   ...G.models.darcy.fields.filter(f=>["L","H","h","k","p1"].includes(f[0])),
   ["ratio",.12,.05,5,"–","透镜体渗透率比|Lens k ratio|レンズ浸透率比|Contraste k"],
   ["phi",.2,.05,.45,"–","孔隙度|Porosity|孔隙率|Porosité"],
   ["muOil",3,.4,10,"mPa·s","油黏度|Oil viscosity|油粘度|Viscosité huile"],
   ["muWater",.65,.3,2,"mPa·s","水黏度|Water viscosity|水粘度|Viscosité eau"],
   ["krOil",.85,.4,1,"–","油相端点|Oil endpoint|油端点|Point terminal huile"],
   ["krWater",.38,.1,.8,"–","水相端点|Water endpoint|水端点|Point terminal eau"],
   ["cfl",.8,.35,.95,"–","CFL 上限|CFL cap|CFL 上限|Plafond CFL"]
 ],"s=(Sw−0.2)/0.6, λw=krw s²/μw, λo=kro(1−s)²/μo\nu=−k(λw+λo)∇p, ∇·u=0, φ∂Sw/∂t + ∇·(u fw)=0, fw=λw/(λw+λo)\nRF=Np/(0.8φL H h), Np=Q t−Wp",
 "教学模型。水平不可压两相，初始 Sw=0.2，残余油 0.2。西侧均压注纯水并调压维持总流量，东侧定压流出，南北封闭。中心椭圆半轴 0.2L、0.29H。逐步解压力，面传导系数调和平均，分流率显式迎风。无重力、毛管或井筒。均质解析解仅作对照。|Horizontal incompressible flow. Initial Sw and residual oil both 0.2. Pure water at uniform west pressure scaled to fixed total rate. Fixed east pressure, sealed sides. Centred lens radii 0.2L, 0.29H. Sequential pressure, harmonic faces and explicit upstream fractions. No gravity, capillarity or wells. Homogeneous analytic reference only.|初期水・残留油は各0.2。西は等圧で総流量一定の水圧入、東定圧、南北閉鎖。中央楕円半径0.2L、0.29H。調和平均と陽的風上。重力・毛管・坑井なし。解析解は均質比較用。|Écoulement horizontal incompressible. Eau initiale et huile résiduelle 0,2. Pression ouest uniforme ajustée au débit, est à pression fixe, côtés fermés. Lentille centrale 0,2L et 0,29H. Moyennes harmoniques, transport amont explicite. Sans gravité, capillarité ni puits. Référence homogène.",
 ["MRST · Incompressible flow","https://www.sintef.no/projectweb/mrst/modules/incomp/"],v=>{
   const {n,L,H}=v,a=displace(v),b=displace(v,2*n,12,false),c=displace({...v,cfl:v.cfl/2},n,13,false);
   const ref=G.waterflood(v),uniform=v.ratio===1?a:displace({...v,ratio:1},n,14,false);
   const maps=[["Sw","–"],["p","MPa"],["fw","–"],["k","mD"],["‖u‖","m/d"]].map(([name,u],i)=>{
     const frames=a.frames.map(z=>z[i]),all=frames.flat();
     return G.map(name,u,n,n,frames.at(-1),[L,H,"m","m"],{frames,vectorFrames:i===1?a.vectorFrames:null,
       range:i===0?[.2,.8]:i===2?[0,1]:[Math.min(...all),Math.max(...all)]});
   });
   const rows=a.rows.map((z,j)=>{
     const exact=G.waterflood({...v,pvi:z[1]});
     return [...z,exact.waterCut,100*exact.recovery,b.rows[j][3],c.rows[j][3],uniform.rows[j][3]];
   });
   return {maps,notice:"合成算例 · 图层随时间变化，指标为末期。解析曲线假定无透镜体。|Synthetic. Maps follow time, metrics are final. Analytic curves exclude the lens.|合成例。指標は最終値、解析曲線は均質。|Cas synthétique. Indicateurs finaux, courbes analytiques sans lentille.",
     metrics:[["采收率|Recovery|回収率|Récupération",a.last[3],"%"],["出口含水率|Water cut|含水率|Fraction d’eau",a.last[2]*100,"%"],["Np",a.last[4],"m³"],["Δp",a.last[6],"MPa"],["均质解析采收率|Uniform recovery|均質回収率|Récupération homogène",100*ref.recovery,"%"]],
     checks:[["max abs ΔVw / PV",a.closure],["max abs ∇·Q",a.worst,"m³/d"],["CFL ≤",a.courant],["ΔRF · 2N",b.last[3]-a.last[3],"pp"],["ΔRF · CFL/2",c.last[3]-a.last[3],"pp"],["ΔRF · lens − uniform",a.last[3]-uniform.last[3],"pp"],["ΔRF · uniform − 1D",uniform.last[3]-100*ref.recovery,"pp"],["Steps",a.steps]],
     tables:[G.table("生产响应|Production response|生産応答|Production",["t@d","PVI","fw","RF@%","Np@m³","Wp@m³","Δp@MPa","Steps","fw 1D","RF 1D@%","RF 2N@%","RF CFL/2@%","RF uniform@%"],rows,[[0,2,8],[0,3,12,9],[0,3,10,11],[0,6]]),
       G.table("末期网格|Final grid|最終格子|Grille finale",["x@m","y@m","Sw","p@MPa","fw","k@mD","ux@m/d","uy@m/d"],G.grid(n,n,L,H).cells.map((p,i)=>[...p,...a.frames.at(-1).slice(0,4).map(z=>z[i]),...a.vectorFrames.at(-1)[i]]))]};
 },["waterflood","rd-reservoir"]);
})();

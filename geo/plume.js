"use strict";
(()=>{
 const G=GeoLab,{arr,sum,avg,check}=Eng;
 // Linear 1D displacement with prescribed reservoir-volume flux.
 function flood(v,n=v.n,m=v.m,save=true){
   const pv=v.L*v.area*v.phi,move=1-v.swr,M=v.kg*v.muw/(v.kw*v.mug);
   const f=s=>M*s*s/(M*s*s+(1-s)**2);
   const df=s=>2*M*s*(1-s)/(M*s*s+(1-s)**2)**2;
   const shock=1/Math.sqrt(M+1),speed=f(shock)/shock;
   const mobile=pv*move,bt=mobile/(speed*v.q),end=v.pvi*pv/v.q;
   const maxDf=(1+M)/Math.sqrt(M);
   const sub=Math.ceil(v.pvi*n*maxDf/(m*move*v.cfl));
   const c=v.pvi*n/(m*move*sub);
   const exact=(x,t)=>{
     if(!t)return 0;
     const z=x*v.L**-1*mobile/(v.q*t);
     if(z>speed)return 0;
     let l=shock,h=1;
     for(let j=0;j<42;j++){const mid=(l+h)/2;if(df(mid)>z)l=mid;else h=mid}
     return (l+h)/2;
   };
   const s=Array(n).fill(0),rows=[],sat=[],flow=[],ref=[],error=[];
   let output=0,closure=0,worst=0;
   for(let j=0;j<=m;j++){
     if(j)for(let l=0;l<sub;l++){
       let face=1;
       for(let i=0;i<n;i++){
         const right=f(s[i]);s[i]+=c*(face-right);face=right;
       }
       output+=face*v.q*end/(m*sub);
     }
     check(s.every(x=>x>=-1e-10&&x<=1+1e-10),"Sg range");
     const t=end*j/m,stored=mobile*avg(s),input=v.q*t;
     const dp=v.q/G.constants.day/v.area*v.L/(v.k*G.constants.mD)*1e-9*
        avg(s.map(x=>1/(v.kg*x*x/v.mug+v.kw*(1-x)**2/v.muw)));
     closure=Math.max(closure,Math.abs(input-output-stored)/pv);
     const toTonnes=v.rho/1000;
     rows.push([t,f(s.at(-1)),input*toTonnes,output*toTonnes,stored*toTonnes,dp,t/bt]);
     if(save||j===m){
       const u=s.map((_,i)=>exact((i+.5)*v.L/n,t));
       const diff=s.map((z,i)=>(z-u[i])*move);
       sat.push(...s.map(x=>x*move));flow.push(...s.map(f));ref.push(...u.map(x=>x*move));error.push(...diff);
       worst=Math.max(worst,avg(diff.map(Math.abs)));
     }
   }
   return {sat,flow,ref,error,rows,closure,sub,bt,M,shock,worst,last:rows.at(-1),l1:avg(error.slice(-n).map(Math.abs)),cfl:c*maxDf};
 }
 G.flood=flood;
 G.add("plume","CO₂–盐水两相驱替|CO₂–brine displacement|CO₂・塩水二相流|Déplacement CO₂–saumure",[
   ["q",350,1,1500,"m³/d","地层体积注入率|In-situ injection rate|地層体積流量|Débit en place"],
   ["pvi",.65,.05,1.5,"–","累计注入孔隙体积比|Pore volumes injected|注入孔隙体積比|Volumes poreux injectés"],
   ["L",600,50,3000,"m","长度|Length|長さ|Longueur"],
   ["area",1800,100,10000,"m²","横截面积|Area|断面積|Section"],
   ...G.models.thm.fields.filter(x=>["phi","k"].includes(x[0])),
   ["swr",.22,.02,.45,"–","残余盐水饱和度|Residual brine|残留塩水飽和率|Saumure résiduelle"],
   ["kg",.55,.2,1,"–","CO₂ 相渗端点|CO₂ endpoint|CO₂ 端点|Point terminal CO₂"],
   ["kw",.9,.4,1,"–","盐水相渗端点|Brine endpoint|塩水端点|Point terminal saumure"],
   ["mug",.06,.03,.2,"mPa·s","CO₂ 黏度|CO₂ viscosity|CO₂ 粘度|Viscosité CO₂"],
   ["muw",.65,.2,1.5,"mPa·s","盐水黏度|Brine viscosity|塩水粘度|Viscosité saumure"],
   ["rho",650,250,900,"kg/m³","假定 CO₂ 密度|Assumed CO₂ density|仮定 CO₂ 密度|Masse volumique CO₂"],
   ["n",100,30,200,"int","网格数|Cells|セル数|Mailles"],["m",80,20,160,"int","输出间隔数|Output intervals|出力区間|Intervalles"],
   ["cfl",.8,.2,.95,"–","CFL 上限|CFL cap|CFL 上限|Plafond CFL"]
 ],"s=Sg/(1−Swr), M=(kg/μg)/(kw/μw), f=Ms²/[Ms²+(1−s)²]\nφ(1−Swr) ∂s/∂t + (Q/A) ∂f/∂x = 0\ns*=1/√(1+M), tBT=φAL(1−Swr)s*/[Q f(s*)]\nΔp=(Q/A) ∫ dx/[k(kg s²/μg+kw(1−s)²/μw)]",
 "一维水平均质，初始全盐水，西端纯 CO₂ 定流量，东端自由流出、定参考压。二次相渗，显式迎风有限体积，CFL 子步。用激波与稀疏波解验证。两相不可压、不混溶，无重力、毛管、溶解或滞后。压差只计黏性项。|Horizontal 1D, initially brine. Pure CO₂ at fixed rate on the left, open right at reference pressure. Quadratic relative permeability, explicit upwind FV with CFL substeps. Shock and rarefaction benchmark. Immiscible incompressible fluids. Viscous drop only. No gravity, capillarity, dissolution or hysteresis.|水平一次元。初期塩水、左は純 CO₂ 定流量、右は定圧流出。二次相対浸透率、陽的風上有限体積、CFL 分割。衝撃波・希薄波と比較。非圧縮、非混和。重力・毛管・溶解・履歴なし。|Milieu horizontal 1D initialement en saumure. CO₂ pur à débit imposé à gauche, sortie à pression fixe. Perméabilités quadratiques, volumes finis amont explicites avec sous-pas CFL. Choc et détente analytiques. Phases incompressibles non miscibles, sans gravité, capillarité, dissolution ni hystérésis.",
 ["Buckley & Leverett (1942) · two-phase displacement","https://doi.org/10.2118/942107-G"],v=>{
   const {n,m}=v,a=flood(v),b=flood(v,2*n,m,false),d=flood({...v,cfl:v.cfl/2},n,m,false);
   const axes=[v.L,a.last[0],"m","d"];
   return {notice:"合成算例 · 库存是当前域内游离相质量，不代表永久封存量或安全注入上限。|Synthetic. In-domain free phase only. No permanence or injection safety assessment.|合成例。領域内遊離相のみ。永久貯留や安全上限の評価外。|Cas synthétique. Phase libre présente uniquement. Aucun calcul de permanence ni de sécurité.",
     metrics:[["解析突破时间|Analytic breakthrough|解析突破時間|Percée analytique",a.bt,"d"],["域内 CO₂|In-domain CO₂|域内 CO₂|CO₂ présent",a.last[4],"t"],["出口分流率|Outlet fraction|出口分率|Fraction en sortie",a.last[1],"–"],["Δp",a.last[5],"MPa"],["M",a.M,"–"]],
     checks:[["max abs ΔV / PV",a.closure],["CFL ≤",a.cfl],["Sg shock",a.shock*(1-v.swr)],["L1 Sg",a.l1],["L1 Sg · 2N",b.l1],["L1 Sg · CFL/2",d.l1],["max L1 Sg",a.worst]],
     maps:[["Sg",a.sat],["Sg exact",a.ref],["ΔSg",a.error],["f CO₂",a.flow]].map(([name,data],i)=>G.map(name,"–",n,m+1,data,axes,{time:true,symmetric:i===2,range:i===2?null:[0,i===3?1:1-v.swr]})),
     tables:[G.table("注采平衡|Mass balance|物質収支|Bilan",["t@d","f out","In@t","Out@t","Inventory@t","Δp@MPa","t/tBT"],a.rows,[[0,2,3,4],[0,1],[0,5]]),
       G.table("末期剖面|Final profile|最終分布|Profil final",["x@m","Sg","Exact","ΔSg"],arr(n,i=>[(i+.5)*v.L/n,a.sat[m*n+i],a.ref[m*n+i],a.error[m*n+i]]),[[0,1,2],[0,3]]),
       G.table("离散检验|Refinement|細分化|Raffinement",["N","Steps","CFL ≤","L1 Sg","Inventory@t"],[a,b,d].map((z,j)=>[j===1?2*n:n,m*z.sub,z.cfl,z.l1,z.last[4]]))]};
 },["rd-storage","ccus","rd-verify"]);
})();

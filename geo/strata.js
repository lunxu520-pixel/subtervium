"use strict";
(()=>{
 const G=GeoLab,{arr,avg,sum}=Eng;
 // Three equal-thickness beds. No random heterogeneity; point completions in opposite corners.
 function strata({n=3,m=12,k=120,phi=.22,kv=.05,mid=.2,q=80,days=600,dt=10},progress){
   const cfg={nx:n,ny:n,nz:3,length:200,width:200,thickness:18,k,phi,
     cells:arr(3*n*n,i=>({k:k*[1,mid,1.6][Math.floor(i/(n*n))],phi})),
     initialPressure:22,initialSw:.2,heterogeneity:0,capillary:0,
     muOil:3,muWater:.7,kyRatio:1,kzRatio:kv,rockC:.0006,fluidC:.0007,
     producerBhp:20,injectRate:q,days,frames:m,maxDt:dt};
   return Phase3Reservoir.run(cfg,progress);
 }
 G.strata=strata;
 const common=[
   ["k",120,60,260,"mD","顶层渗透率|Top permeability|上層浸透率|Perméabilité supérieure"],
   ["phi",.22,.15,.32,"–","孔隙度|Porosity|孔隙率|Porosité"],
   ["kv",.05,.005,.5,"–","垂向比 kz/kx|Vertical ratio|鉛直比|Rapport vertical"],
   ["mid",.2,.05,2,"–","中层相对顶层 k|Middle/top k|中層/上層 k|Rapport milieu/haut"],
   ["q",80,30,110,"m³/d","顶层注入量|Top injection|上層圧入|Injection haute"]
 ];
 G.add("strata","三维层间水驱|3D interlayer flow|三次元層間流動|Écoulement interstrate 3D",[
   ["n",5,5,8,"int","每层每边格数|Cells per layer side|各層の格子数|Mailles par côté"],
   ...common,["days",600,100,900,"d","模拟期|Duration|期間|Durée"],
   ["m",24,12,40,"int","输出间隔|Output intervals|出力区間数|Intervalles"],
   ["dt",8,1,12,"d","最大时间步|Step limit|最大時間刻み|Pas maximal"]
 ],"PV(p)=φV[1+ct(p−22)], ct=0.0013 MPa⁻¹\nΣ Tᵢⱼλₜ(pᵢ−pⱼ)+φV ct Δp/Δt = qᵢ\nΔ(PV·Sw)/Δt = qw − Σ Fᵢⱼ fw,up\ns=clip[(Sw−0.2)/0.6], λw=s²/0.7, λo=(1−s)²/3",
 "200×200×18 m，封闭三层，层厚 6 m，kx=ky，底层 k 为顶层 1.6 倍。顶层西南注纯水，底层东北定井底压 20 MPa。初压 22 MPa，Sw=0.2，黏度单位 mPa·s。隐式压力、显式迎风饱和度，动态减步。无重力、毛管或相变。速度为格心总流速。|Closed 200×200×18 m block, three 6 m beds, kx=ky. Bottom k is 1.6× top. Inject water at SW top, produce at NE bottom at 20 MPa. Initial 22 MPa and Sw=0.2. Viscosities in mPa·s. IMPES with adaptive upwind steps. No gravity, capillarity or phase change. Cell-centred total velocity.|密閉 200×200×18 m、各層6 m。最下層 k は上層の1.6倍。上層南西に水圧入、下層北東20 MPa定圧生産。初期22 MPa、Sw=0.2。陽的風上・陰的圧力。重力・毛管・相変化なし。|Bloc fermé 200×200×18 m, trois couches de 6 m. k du bas égal à 1,6 fois celui du haut. Injection SO en haut, production NE en bas à 20 MPa. Initialement 22 MPa et Sw=0,2. IMPES amont adaptatif sans gravité, capillarité ni changement de phase.",
 ["Incompressible flow and transport","https://www.sintef.no/projectweb/mrst/modules/incomp/"],v=>{
   const {n,m}=v,N=n*n;
   const run=(cfg,i)=>strata(cfg,f=>G.progress?.(i,Math.round(m*f),m));
   const a=run(v,17),b=run({...v,mid:1},18),c=run({...v,dt:v.dt/2},19),fine=run({...v,n:n+1},21);
   const last=a.frames.at(-1),xyz=i=>[(i%n+.5)*200/n,(Math.floor(i/n)%n+.5)*200/n,6*Math.floor(i/N)+3];
   const layers=f=>arr(3,k=>avg(Array.from(f.sw.slice(k*N,(k+1)*N))));
   const rows=a.frames.map((f,j)=>[f.t,f.cumOil,b.frames[j].cumOil,f.cumWater,100*f.recovery,...layers(f),f.wells[0]?.bhp??null,f.oilRate,f.waterRate,f.materialError,fine.frames[j].cumOil]);
   const maps=[["Sw","–","sw"],["p","MPa","pressure"],["k","mD","k"],["uz","m/d","vz"]].map(([title,u,key])=>{
     const frames=a.frames.map(f=>Array.from(key==="k"?a.k:f[key])),flat=frames.flat();
     return G.map(title,u,n,3*n,frames.at(-1),[200,200,"m","m"],{frames,stack:3,symmetric:key==="vz",range:[Math.min(...flat),Math.max(...flat)]});
   });
   const cut=a.breakthrough??"期内未达|Not reached|未到達|Non atteinte";
   return {maps,notice:"合成网格 · 垂向放大分层显示，深度向下。见水阈值 1%。初始帧无井流量。|Synthetic grid. Exploded layers, depth positive down. 1% water cut threshold. No initial well rates.|合成格子。鉛直方向を拡大、深度は下向き。含水率1%が閾値。|Grille synthétique éclatée, profondeur vers le bas. Seuil d’eau 1 %. Débits initiaux non calculés.",
     metrics:[["Np",a.cumOil,"m³"],["RF",100*a.recovery,"%"],["见水|Breakthrough|水到達|Percée",cut,"d"],["ΔNp · mid=1",a.cumOil-b.cumOil,"m³"],["Wp",a.cumWater,"m³"]],
     checks:[["max abs ΔV / PV",a.materialError],["CG residual",a.pressureResidual],["ΔNp · Δtmax/2",c.cumOil-a.cumOil,"m³"],["ΔNp · N+1",fine.cumOil-a.cumOil,"m³"],["Steps",a.steps],["Retries",a.rejected]],
     tables:[G.table("产量与分层响应|Layer response|層別応答|Réponse par couche",["t@d","Np@m³","Np mid=1@m³","Wp@m³","RF@%","Sw 1","Sw 2","Sw 3","I BHP@MPa","qo@m³/d","qw@m³/d","ΔV/PV","Np N+1@m³"],rows,[[0,1,2,12],[0,5,6,7],[0,9,10]]),
       G.table("末期三维网格|Final 3D grid|最終格子|Grille finale",["x@m","y@m","z@m","k@mD","p@MPa","Sw","uz@m/d"],arr(3*N,i=>[...xyz(i),a.k[i],last.pressure[i],last.sw[i],last.vz[i]]))]};
 },["labs/reservoir","rd-reservoir"]);
})();

"use strict";
(()=>{
 const {add,table,map,constants:C}=GeoLab,{arr,check,sum}=Eng;
 const sq=x=>x*x;
 function seismic(v){
   const z=[1,2,3].map(i=>v["v"+i]*v["d"+i]/1e6);
   const R=[0,1].map(i=>(z[i+1]-z[i])/(z[i+1]+z[i]));
   const b=v.v2*Math.sin(v.angle*C.rad)/v.v1;
   const t1=2*v.h1/v.v1,dt=2*v.h2/v.v2;
   const wave=t=>{const a=sq(Math.PI*v.f*t);return (1-2*a)*Math.exp(-a)};
   const trace=(x,t)=>R[0]*wave(t-t1)+R[1]*wave(t-t1-dt*(1+v.s*(2*x-1)));
   return {z,R,b,t1,dt,trace};
 }
 GeoLab.seismic=seismic;
 add("seismic","地震反射|Seismic reflection|反射法地震探査|Réflexion sismique",[
   ...[1,2,3].flatMap((i)=>[["v"+i,[2100,3200,4000][i-1],1000,7000,"m/s","Vp "+i],["d"+i,[2050,2250,2450][i-1],1000,4000,"kg/m³","ρ "+i]]),
   ["h1",280,50,600,"m","第一层厚度|Top thickness|上層厚|Épaisseur 1"],["h2",110,5,300,"m","中部层厚|Middle thickness|中間層厚|Épaisseur 2"],
   ["sample",.5,0,1,"–","取样道 x/L|Trace x/L|選択トレース x/L|Trace x/L"],["s",.55,0,.9,"–","楔形变化率|Wedge variation|くさび変化率|Variation du biseau"],
   ["f",28,8,80,"Hz","Ricker f"],["angle",20,0,89,"deg","入射角|Incidence|入射角|Incidence"]
 ],"Z = ρVp, Rᵢ = (Zᵢ₊₁−Zᵢ)/(Zᵢ₊₁+Zᵢ), sinθ₂ = V₂ sinθ₁/V₁\nt = Σ 2h/Vp → s(t) = Σ Rᵢ(1−2aᵢ²)exp(−aᵢ²), aᵢ = πf(t−tᵢ)",
 "三层独立垂直道，基底半空间，中层厚度 h₂[1+s(2x/L−1)]。零偏移一次反射，忽略透射损失、多次波及横向传播。入射角仅用于界面 1 折射；超临界无实数透射角。|Independent vertical traces over a half-space. Middle thickness h₂[1+s(2x/L−1)]. Zero-offset primaries only, no transmission losses, multiples or lateral propagation. Incidence affects refraction at interface 1 only. No real angle above critical.|基盤上の独立した垂直トレース。一次反射のみ。入射角は第1境界の屈折のみに使用。臨界超過では実数解なし。|Traces verticales sur demi-espace. Réflexions primaires à déport nul, sans multiples. Incidence réservée à la réfraction sur la première interface.",
 ["Yilmaz · Synthetic sonic logs","https://wiki.seg.org/wiki/Synthetic_sonic_logs"],v=>{
   const {z,R,b,t1,dt,trace}=seismic(v),end=t1+dt*(1+v.s)+2/v.f,depth=v.h1+v.h2*(1+v.s)+100;
   const nx=61,ny=Math.ceil(end*v.f*10),rows=arr(ny+1,j=>[j*end/ny,trace(v.sample,j*end/ny)]);
   const section=arr(nx*ny,j=>trace((j%nx+.5)/nx,(Math.floor(j/nx)+.5)*end/ny));
   const layer=arr(nx*200,j=>{const h=depth*(Math.floor(j/nx)+.5)/200;return z[h<v.h1?0:h<v.h1+v.h2*(1+v.s*(2*(j%nx+.5)/nx-1))?1:2]});
   return {metrics:[["R₁",R[0]],["R₂",R[1]],["θ₂",b<=1?Math.asin(b)/C.rad:"全反射|Supercritical|全反射|Supercritique","deg"],["TWT₁",t1,"s"],["TWT₂",t1+dt*(1+v.s*(2*v.sample-1)),"s"]],
    checks:[["abs(1 − R² − Tenergy)",Math.abs(1-R[0]**2-4*z[0]*z[1]/sq(z[0]+z[1])),""],["Δ peak · Δt/2",Math.max(...arr(ny,j=>Math.abs(trace(v.sample,(j+.5)*end/ny))),...rows.map(a=>Math.abs(a[1])))-Math.max(...rows.map(a=>Math.abs(a[1]))),""]],
    maps:[map("合成记录|Synthetic section|合成記録|Section synthétique","–",nx,ny,section,[1,end,"x/L","s"],{down:true,symmetric:true,sample:v.sample}),map("阻抗|Impedance|音響インピーダンス|Impédance","MRayl",nx,200,layer,[1,depth,"x/L","m"],{down:true,sample:v.sample})],
    tables:[table("选中道|Selected trace|選択トレース|Trace sélectionnée",["TWT@s","A"],rows,[[0,1]]),table("层|Layer",["i","Z@MRayl","TWT@s","R"],z.map((x,i)=>[i+1,x,[t1,t1+dt,null][i],R[i]??null]))]};
 },["offshore-engineering","labs/engineering-logs","petrophysics"]);
 // Horizontal two-layer image solution for an equidistant A-M-N-B array.
 function wenner(a,h,r1,r2){
   const k=(r2-r1)/(r2+r1);
   check(Math.abs(k)<=.96,"|K| ≤ 0.96");
   let f=1,p=k;
   for(let j=1;Math.abs(p)>1e-13;j++,p*=k){
     const x=2*j*h/a;f+=4*p*(1/Math.hypot(1,x)-1/Math.hypot(2,x));
   }
   return r1*f;
 }
 function invert(data,r1,r2){
   check(r1!==r2,"ρ₁ = ρ₂ · h ?"); 
   const err=h=>Math.sqrt(sum(data.map(([a,y])=>sq(Math.log(wenner(a,h,r1,r2)/y))))/data.length);
   const scan=arr(81,i=>[10**(-1+i/20),err(10**(-1+i/20))]);
   const best=scan.reduce((a,b)=>a[1]<b[1]?a:b),j=scan.indexOf(best);
   let l=scan[Math.max(0,j-1)][0],u=scan[Math.min(80,j+1)][0];
   for(let i=0;i<50;i++){const m=(2*l+u)/3,n=(l+2*u)/3;if(err(m)<err(n))u=n;else l=m}
   const h=(l+u)/2;return {h,scan,rmse:err(h),coarse:best[0]};
 }
 Object.assign(GeoLab,{wenner,invert});
 add("ves","电阻率反演|Resistivity inversion|比抵抗逆解析|Inversion électrique",[
   ["r1",90,1,3000,"Ω·m","ρ₁"],["r2",25,1,3000,"Ω·m","ρ₂"],
   ["h",18,.1,1000,"m","合成层厚|Synthetic thickness|合成層厚|Épaisseur synthétique"],
   ["tol",.03,0,.5,"–","容许额外对数误差|Extra log RMS tolerance|追加対数誤差許容値|Tolérance logarithmique supplémentaire"],
   ["data","",0,0,"","观测 a(m),ρa(Ω·m) 每行一对，留空合成|Observed a(m),ρa(Ω·m) per row or blank for synthetic|観測 a(m),ρa(Ω·m) 各行、空欄で合成|Mesures a(m),ρa(Ω·m) par ligne ou vide pour synthèse"]
 ],"K = (ρ₂−ρ₁)/(ρ₂+ρ₁), xₙ = 2nh/a\nρa = ρ₁{1 + 4Σ Kⁿ[(1+xₙ²)⁻½−(4+xₙ²)⁻½]} → min RMS[ln(ρcalc/ρobs)]",
 "水平双层，点电极等距 Wenner，底层无限。固定两层电阻率，镜像系数幂低于 10⁻¹³ 截断。0.1–1000 m 对数扫描后局部三分搜索。容许厚度为扫描及最优点中误差不超过最优值加 tol 的极值，无统计置信含义。低反差或边界解可能不可辨。合成数据使用同一正演，仅检验算法。|Two horizontal layers, infinite basement, Wenner point electrodes. Fixed resistivities. Image series stops below 10⁻¹³. Log scan over 0.1–1000 m then local ternary search. Accepted bounds span sampled points with RMS ≤ best + tol. No statistical confidence implied. Low contrast or boundary fits may be unresolved. Synthetic self-test uses the same forward model.|水平二層、等間隔電極。比抵抗固定、対数走査後に三分探索。許容範囲は最小誤差 + tol 以下の標本範囲で、信頼区間ではない。低コントラストでは識別困難。合成は同じ順解析を使用。|Deux couches horizontales, électrodes Wenner, résistivités fixes. Balayage puis recherche ternaire. Bornes des échantillons sous le minimum + tol, sans confiance statistique. Faible contraste mal résolu. Même modèle pour les données synthétiques.",
 ["Two-layer interpretation · OFR 83-915","https://pubs.usgs.gov/of/1983/0915/report.pdf"],v=>{
   const calc=(a,h)=>wenner(a,h,v.r1,v.r2);
   const data=v.data.trim()?v.data.trim().split(/\r?\n/).map(row=>row.split(",").map(Number)):arr(21,i=>{const a=10**(i/8);return [a,calc(a,v.h)]});
   check(data.length>=3&&data.length<=80&&data.every(row=>row.length===2&&row.every(a=>a>0&&a<1e7))&&new Set(data.map(a=>a[0])).size>=3,"3–80 · a,ρa > 0 · CSV");
   data.sort((a,b)=>a[0]-b[0]);
   const {h,scan,rmse,coarse}=invert(data,v.r1,v.r2);
   // A user tolerance defines a deterministic misfit envelope, not a confidence level.
   const accepted=[h,...scan.filter(([,e])=>e<=rmse+v.tol).map(([x])=>x)];
   return {metrics:[["h",h,"m"],["RMS ln",rmse],["n",data.length],
    ["最小容许厚度|Min accepted h|許容最小層厚|h min admissible",Math.min(...accepted),"m"],
    ["最大容许厚度|Max accepted h|許容最大層厚|h max admissible",Math.max(...accepted),"m"],["边界解|Boundary fit",h<.10001||h>999.99?1:0]],
    checks:[["Δh · scan",h-coarse,"m"],["ρ₁ = ρ₂ · Δρa",wenner(10,10,v.r1,v.r1)-v.r1,"Ω·m"]],
    tables:[table("视电阻率|Apparent resistivity",["a@m","ρa obs@Ω·m","ρa fit@Ω·m","Δρ@Ω·m"],data.map(([a,y])=>[a,y,calc(a,h),calc(a,h)-y]),[[0,1,2],[0,3]]),table("目标函数|Objective",["h@m","RMS ln","RMS min + tol"],scan.map(row=>[...row,rmse+v.tol]),[[0,1,2]])]};
 },["labs/engineering-logs","rd-inverse"]);
})();

(()=>{
 const {add,table,map,constants:C}=GeoLab,{arr,check}=Eng;
 add("anomaly","重磁与电磁|Gravity and magnetics|重力・磁気探査|Gravité et magnétisme",[
   ["a",100,1,500,"m","球半径|Radius|球半径|Rayon"],["z",250,2,5000,"m","中心埋深|Centre depth|中心深度|Profondeur"],
   ["rho",350,-2000,2000,"kg/m³","密度差|Density contrast|密度差|Contraste de densité"],
   ["M",1,-20,20,"A/m","垂直磁化|Vertical magnetization|鉛直磁化|Aimantation verticale"],
   ["res",50,1,5000,"Ω·m","背景电阻率|Host resistivity|母岩比抵抗|Résistivité"],["freq",100,1,10000,"Hz","EM f"]
 ],"V = 4πa³/3, r² = x²+y²+z², gz = GΔρVz/r³, Bz = μ₀MV(3z²−r²)/(4πr⁵)\nδ = √[ρ/(πfμ₀)], |E(z)/E₀| = exp(−z/δ)",
 "地表观测，均质埋藏球，向下为正，外场等效点质量和偶极子。趋肤深度另按均匀非磁良导体平面波估算，不代表探测极限或球体电磁响应。|Surface survey of a buried homogeneous sphere, positive down. Exterior point mass and dipole. Independent plane-wave skin depth in a uniform conductive nonmagnetic host, not a detection limit or sphere EM response.|均質球体の地表異常、下向き正。均質導体の表皮深さは別計算、探査限界ではない。|Sphère homogène enfouie, positif vers le bas. Profondeur de peau indépendante en milieu conducteur homogène, sans limite de détection.",
 ["Blakely · Potential Theory in Gravity and Magnetic Applications","https://doi.org/10.1017/CBO9780511549816"],v=>{
   check(v.z>v.a,"z > a");
   const {a,z,M,rho}=v,V=4*Math.PI*a**3/3,delta=Math.sqrt(v.res/(Math.PI*v.freq*C.mu0));
   const field=(x,y)=>{const r=Math.hypot(x,y,z);return [1e5*C.G*rho*V*z/r**3,1e9*C.mu0*M*V*(3*z*z-r*r)/(4*Math.PI*r**5)]};
   const [g,b]=field(0,0),n=81,dx=z/10,points=arr(n*n,i=>field((i%n-40)*dx,(Math.floor(i/n)-40)*dx));
   return {metrics:[["gz",g,"mGal"],["Bz",b,"nT"],["δ",delta,"m"],["E/E₀",Math.exp(-z/delta)]],
    checks:[["Δgz · x=0",g-1e5*C.G*V*rho/z**2,"mGal"],["Bz · x=√2 z",field(Math.SQRT2*z,0)[1],"nT"]],
    maps:["gz","Bz"].map((k,j)=>map(k,j?"nT":"mGal",n,n,points.map(x=>x[j]),[dx*n,dx*n,"m","m"],{center:true,symmetric:true})),
    tables:[table("测线|Profile",["x@m","gz@mGal","Bz@nT"],arr(n,i=>[(i-40)*dx,...points[40*n+i]]),[[0,1],[0,2]]),table("衰减|Attenuation",["z@m","E/E₀"],arr(101,i=>[i*z/50,Math.exp(-i*z/50/delta)]),[[0,1]])]};
 },["labs/engineering-geology","petrophysics"]);
})();

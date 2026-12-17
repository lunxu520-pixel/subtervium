"use strict";
(function(){
 const {seq,sum,assert,tri,newton}=PetroScience,{def,res,seed,md,day}=PetroRD,pi=Math.PI;
 def("field","A · 海上油田注采寻优|A · Offshore waterflood optimization",[["k","背景渗透率|Background k","mD",120,50,220],["days","开发天数|Horizon","d",60,10,180],["bhp","井底流压|BHP","MPa",21,18,23],["rate","基准注水量|Base injection","m³/d",70,10,250],["upper","注水上限|Injection limit","m³/d",160,20,280],["step","等分数|Intervals","–",6,2,15,1],["cap","平台液量上限|Host liquid limit","m³/d",300,20,2000],["minimum","最低末期均压|Minimum final pressure","MPa",21,5,30],seed],
 "max qₒ,host=min(qnode,qseparator,qcap)·(1−fw) · min qinj · p̄end ≥ pmin",
 "复用项目网格→油藏→完井→节点→管线→FPSO。均匀枚举 [0,上限] 并加入基准，最大化末期接收油率，同率取低注水。约束为末压和平台接收上限，超量截流不反馈上游。未求深水立管瞬态，非全局最优。|Existing grid → reservoir → well → node → line → FPSO. Enumerate [0,limit] plus baseline. Maximize terminal accepted oil, break ties by lower injection. Curtailment does not feed back upstream. No transient deepwater riser or global optimum.",
 ["mrst","darcy"],(c,progress)=>{
  assert(c.rate<=c.upper,"Base > upper / 基准超出上限");
  const W=Eng.workspace,p=W.make("A");
  W.change(p,"geology",{k:c.k,seed:c.seed});W.change(p,"reservoir",{days:c.days,bhp:c.bhp});W.calculate(p,"geology");
  const rates=[...new Set([...seq(c.step+1,i=>i*c.upper/c.step),c.rate])].sort((a,b)=>a-b);
  const rows=[],failures=[];
  for(const rate of rates){
   try{
    W.change(p,"reservoir",{injection:rate});
    W.calculate(p,"process");
    const r=p.results,node=r.production.out,pipe=r.pipeline.out,process=r.process.metrics;
    const oil=Math.min(node.q,process[2][1],c.cap)*(1-node.wc/100);
    rows.push([rate,r.reservoir.out.pr,node.q,node.wc,pipe.p,pipe.T,oil,process[3][1],Number(r.reservoir.out.pr>=c.minimum)]);
   }catch(e){failures.push([rate,e.message])}
   progress((rows.length+failures.length)/rates.length)
  }
  const base=rows.find(a=>a[0]===c.rate),valid=rows.filter(a=>a[8]);
  assert(base,failures.find(a=>a[0]===c.rate)?.[1]||"Baseline failed");
  assert(valid.length,"无可行候选，请核查最低末压 / No feasible terminal pressure");
  const best=valid.reduce((a,b)=>a[6]>=b[6]?a:b);
  const pareto=valid.filter(a=>!valid.some(b=>b[0]<a[0]&&b[6]>=a[6]));
  return res([["基准油率|Base oil",base[6],"m³/d"],["入选注水|Selected injection",best[0],"m³/d"],["入选油率|Selected oil",best[6],"m³/d"],["油率增量|Oil gain",best[6]-base[6],"m³/d"],["非支配点|Pareto count",pareto.length],["失败|Failed",failures.length]],["Qinj (m³/d)","P (MPa)","Qnode (m³/d)","WC (%)","Pout (MPa)","Tout (°C)","Qoil (m³/d)","Compression (kW)","Feasible 1/0"],rows,[[0,6],[0,1],[0,3]],{failures,pareto,base,best,project:{...p.inputs,reservoir:{...p.inputs.reservoir,injection:best[0]}}})
 });
 def("gas","B · 凝析气与 FLNG|B · Condensate & FLNG",[["feed","地面两相进料|Surface feed","kg/s",12,1,120],["P","入口绝压|Inlet pressure","MPa",8,3,14],["T","入口温度|Inlet T","°C",55,25,90],["sea","海水温度|Sea T","°C",5,-1,20],["UA","总传热系数乘面积|Line UA","kW/K",30,1,120],["loss","管线压降|Line loss","MPa",1,.1,2],["target","压缩目标绝压|Discharge","MPa",16,5,25],["stages","级数|Stages","–",3,1,6,1],["eta","等熵效率|Isentropic efficiency","–",.78,.55,.94],["cold","液化比功|Liquefaction work","kWh/kg",.35,.2,.9],["bog","蒸发比例|Boil-off fraction","%",.2,0,5]],
 "T(x)=Ts+(Tin−Ts)e^(−UA·x/ṁcp) · ṁg=ṁβMg/Mz · W=Σṁg cp Ti(r^[(γ−1)/γ]−1)/η",
 "采用原有六组分凝析气 PR 闪蒸，沿程线性压降、固定 cp=2.3 kJ/kgK，忽略潜热反馈。出口气等压比压缩，γ=1.28，级间冷却至 30°C。净化后假设气全部液化，BOG 为单次质量比例。非混合制冷剂循环，未模拟气井积液。|Six-component PR condensate flash, linear pressure loss, cp=2.3 kJ/kgK, no latent feedback. Equal stage ratios, γ=1.28, intercooling to 30°C. Assume treated gas liquefies fully before a one-pass BOG split. No refrigerant cycle or well loading.",
 ["pr","lng"],c=>{
  const z=PVT.presets.condensate,MW=a=>sum(a.map((v,i)=>v*PVT.components[i][4]))/sum(a);
  const rows=seq(17,i=>{
   const x=i/16,T=c.sea+(c.T-c.sea)*Math.exp(-c.UA*x/(c.feed*2.3)),p=c.P-x*c.loss,F=PVT.flash("PR",T+273.15,p,z);
   const gas=F.beta===0?0:F.beta===1?c.feed:c.feed*F.beta*MW(F.y)/MW(z);
   return [x,p,T,F.beta,gas,c.feed-gas]
  });
  const [,p,T,,g,liquid]=rows.at(-1);assert(c.target>p&&g>0,"Check vapor and target P / 核对气相与压缩目标");
  const ratio=(c.target/p)**(1/c.stages);
  const history=seq(c.stages,i=>{
   const ti=i?303.15:T+273.15,to=ti*(1+(ratio**(.28/1.28)-1)/c.eta);
   return [i+1,p*ratio**(i+1),ti-273.15,to-273.15,g*2.3*(to-ti),i<c.stages-1?g*2.3*(to-303.15):0]
  });
  const work=sum(history.map(a=>a[4])),cool=sum(history.map(a=>a[5])),bog=g*c.bog/100,lng=g-bog;
  return res([["净 LNG|Net LNG",lng,"kg/s"],["凝液|Condensate",liquid,"kg/s"],["BOG",bog,"kg/s"],["压缩功|Compression",work,"kW"],["液化功|Liquefaction",g*c.cold*3600,"kW"],["质量残差|Mass residual",c.feed-liquid-bog-lng,"kg/s"],["压缩热平衡差|Compressor balance",work-cool-g*2.3*(history.at(-1)[3]-T),"kW"]],["x/L","P (MPa)","T (°C)","β mol/mol","Gas (kg/s)","Liquid (kg/s)"],rows,[[0,2],[0,4,5],[0,3]],{history,historyCols:["Stage","Pout MPa","Tin °C","Tout °C","W kW","Cooling kW"],feed:z})
 });
 def("shale","C · 页岩水平井与裂缝|C · Fractured shale lateral",[["len","水平段|Lateral","m",1500,300,4000],["stages","等距裂缝数|Fracture count","–",20,2,80,1],["half","裂缝半长|Half length","m",85,15,300],["h","有效高度|Height","m",22,5,100],["k","基质渗透率|Matrix k","µD",4,.01,100],["phi","孔隙度|Porosity","–",.08,.02,.25],["p","初压|Initial pressure","MPa",36,10,65],["bhp","裂缝压力|Fracture pressure","MPa",18,3,45],["mu","黏度|Viscosity","mPa·s",.9,.2,6],["ct","总压缩系数|Compressibility","MPa⁻¹",.002,.0005,.005],["days","预测期|Horizon","d",720,10,3000],["n","半间距网格|Cells per half spacing","–",36,8,120,1]],
 "φcₜ ∂p/∂t=(k/μ) ∂²p/∂x² · p(0)=pfrac · ∂p/∂x(s/2)=0 · Q=2N·2xƒh·u",
 "线性微可压单相油，均匀横缝、无限导流。基质半间距有限体积、120 步后向欧拉，缝间分水岭无流。三维几何为理想缝阵列，不代表 DFN 或真实 SRV。|Single slightly compressible oil, identical transverse infinite-conductivity fractures. Half-spacing finite volumes, 120 backward Euler steps, no flow at midplane. Geometry is idealized, not a measured DFN or effective SRV.",
 ["darcy","mrst"],c=>{
  assert(c.p>c.bhp,"Initial P > fracture P");
  const {n}=c,L=c.len/c.stages/2,h=L/n,A=4*c.h*c.half*c.stages,dt=c.days/120,conduct=c.k*md*1e-3/(c.mu*.001)*1e6*day/h,M=c.phi*c.ct*h/dt;
  let p=Array(n).fill(c.p),cum=0;const rows=[],history=[];
  for(let s=1;s<=120;s++){
   p=tri(p.map(()=>-conduct),p.map((_,i)=>M+conduct*(i===0?3:i===n-1?1:2)),p.map(()=>-conduct),p.map((v,i)=>M*v+(i===0?2*conduct*c.bhp:0)));
   const q=2*conduct*(p[0]-c.bhp)*A;cum+=q*dt;rows.push([s*dt,q,cum,sum(p)/n])
  }
  p.forEach((v,i)=>history.push([(i+.5)*h,v]));
  const storage=A*h*c.phi*c.ct*sum(p.map(v=>c.p-v));
  return res([["裂缝间距|Spacing",2*L,"m"],["累计地层油|Reservoir oil",cum,"m³"],["末期流量|Final rate",rows.at(-1)[1],"m³/d"],["守恒差|Balance",Math.abs(cum-storage),"m³"]],["d","q (m³/d)","Np (m³)","P (MPa)"],rows,[[0,1],[0,2],[0,3]],{history,historyCols:["x (m)","P (MPa)"]})
 });
 def("storage","D · 海上 CO₂ 注入与监测|D · Offshore CO₂ injection",[["q","注入通量|Injection","t/d",800,10,4000],["rho","CO₂ 密度|CO₂ density","kg/m³",680,400,900],["k","盐水层渗透率|Aquifer k","mD",160,10,1000],["h","厚度|Thickness","m",45,10,150],["phi","孔隙度|Porosity","–",.22,.08,.38],["sg","平均气饱和度|Mean gas saturation","–",.35,.1,.65],["p","原始压力|Initial P","MPa",18,10,40],["entry","毛管入口压力|Entry pressure","MPa",2,.1,8],["monitor","监测井距离|Observation radius","m",500,10,4500],["days","注入期|Injection duration","d",365,10,3000],["line","输送长度|Line length","km",40,1,150],["D","管径|Pipe ID","m",.16,.08,.4]],
 "φct ∂p/∂t=(k/μr)∂ᵣ(r∂ᵣp) · rp²=rw²+V/(πhφSg) · Δpbuoy=(ρb−ρg)gh",
 "径向 60 格对数网格，外界 5 km 定压，井径半径 0.1 m，μ=0.6 mPa·s，ct=0.001 MPa⁻¹。注入后关井等时长。平管定摩阻 f=0.018，盐水 1030 kg/m³。等效体积前缘与浮力单算，未求两相迁移、断层或破裂。|60 radial log cells, fixed pressure at 5 km, well radius 0.1 m, μ=0.6 mPa·s, ct=0.001 MPa⁻¹. Equal shut-in period. Level line f=0.018, brine 1030 kg/m³. Volume-equivalent plume and buoyancy only. No multiphase migration, faults or fracture prediction.",
 ["co2","darcy"],c=>{
  const n=60,edges=seq(n+1,i=>.1*50000**(i/n)),r=seq(n,i=>Math.sqrt(edges[i]*edges[i+1])),Q=c.q*1000/c.rho,dt=c.days/80;
  const g=2*pi*c.h*c.k*md/.0006*day*1e6,face=edges.map((_,i)=>g/Math.log((r[i]||5000)/(r[i-1]||.1)));
  const C=r.map((x,i)=>pi*(edges[i+1]**2-edges[i]**2)*c.h*c.phi*.001);
  const idx=r.reduce((j,x,i)=>Math.abs(x-c.monitor)<Math.abs(r[j]-c.monitor)?i:j,0);
  let p=Array(n).fill(0),leak=0,V=0;
  const u=Q/day/(pi*c.D*c.D/4),dp=.018*1000*c.line/c.D*c.rho*u*u/2e6;
  const rows=seq(160,j=>{
   const q=j<80?Q:0;V+=q*dt;
   p=tri(p.map((_,i)=>-face[i]),p.map((_,i)=>C[i]/dt+(i?face[i]:0)+face[i+1]),p.map((_,i)=>-face[i+1]),p.map((v,i)=>C[i]/dt*v+(i?0:q)));
   leak+=face[n]*p[n-1]*dt;
   return [(j+1)*dt,c.p+p[0]+q/face[0],c.p+p[idx],Math.sqrt(.01+V/(pi*c.h*c.phi*c.sg)),q?dp:0]
  });
  assert(rows.at(-1)[3]<5000,"Front outside domain / 前缘越界");
  return res([["峰值井压|Peak BHP",rows[79][1],"MPa"],["监测单元半径|Monitor cell",r[idx],"m"],["管输压降|Line loss",dp,"MPa"],["仅浮力入口余量|Buoyancy-only margin",c.entry-(1030-c.rho)*9.80665*c.h/1e6,"MPa"],["体积相对残差|Volume residual",Math.abs(V-leak-sum(p.map((v,i)=>v*C[i])))/V]],["d","BHP (MPa)","Monitor (MPa)","Rvol (m)","ΔP line (MPa)"],rows,[[0,1,2],[0,3],[0,4]],{history:r.map((v,i)=>[v,c.p+p[i]]),historyCols:["r (m)","P (MPa)"]})
 });
 def("cold","E · 寒区停输与重启|E · Cold-region shutdown",[["sea","海水温度|Seawater","°C",-1,-2,12],["km","回接距离|Tieback","km",15,1,45],["ins","保温厚度|Insulation","mm",45,5,110],["time","停产时间|Shutdown","h",20,1,100],["restart","重启时长|Restart","h",6,1,24],["q","液量|Liquid flow","m³/d",2400,500,4500],["wat","析蜡温度|WAT","°C",26,10,40],["band","温差不确定带|Temperature band","K",3,0,12],["alpha","热膨胀系数|Expansion coefficient","µ/K",12,5,24],["restraint","约束比例|Restraint","–",.4,0,1],["Hs","有效波高|Significant height","m",3,.1,10],["Tp","谱峰周期|Peak period","s",10,5,20],["compliance","等效连接刚度|Joint stiffness","kN/m",75,0,500],["area","连接有效截面|Joint area","m²",.03,.005,.3]],
 "C′Tₜ + ṁcpTₓ = −(T−Tsea)/R′ · Δσ=−ηEα(Twall−Twall,0) · σjoint=Δσinlet + Kheave·z/A · margin=Twall−WAT",
 "复用原有管线热循环，停输指定压力、重启恢复稳态水力剖面。E=210 GPa。显示的风险带是输入温度扰动，非统计置信区间。另用原海况引擎的合成升沉极值与首段热应力作包络叠加，无相位同步。未求压力波、堵塞概率或低温断裂；持液率只取流动参考值。|Existing thermal cycle with prescribed shut-in pressure and steady hydraulic restart. E=210 GPa. Risk band is an input perturbation, not a confidence interval. Synthetic heave extrema from the environment model combine with first-segment thermal stress as an envelope without phase matching. No pressure wave, blockage probability or brittle fracture. Flowing liquid fraction is a reference only.",
 ["flow","steel","sea"],(c,progress)=>{
  const r=Phase3Flow.cycle({seaC:c.sea,lengthKm:c.km,insulationMm:c.ins,shutHours:c.time,restartHours:c.restart,liquidM3d:c.q,waxC:c.wat},progress);
  const field=r.frames.map(f=>({t:f.hours,values:f.profile.map((v,i)=>[v.pMPa,v.tempC,v.wallC,v.wallC-c.wat,-c.restraint*210000*c.alpha*1e-6*(v.wallC-r.profile[i+1].wallC),f.stage==="shutdown"?0:r.profile[i+1].velocity,r.profile[i+1].liquidFrac])}));
  const env=Eng.run("environment",{...Eng.defaults("environment"),hs:c.Hs,tp:c.Tp});
  const history=env.tables[0].rows.map(a=>[a[0],a[4],a[4]*c.compliance/c.area/1000]);
  const stresses=history.map(a=>a[2]),lo=Math.min(...stresses),hi=Math.max(...stresses);
  const rows=field.map(f=>[f.t,f.values.at(-1)[1],Math.min(...f.values.map(a=>a[3])),Math.max(...f.values.map(a=>Math.abs(a[4]))),f.values[0][4]+lo,f.values[0][4]+hi]);
  const min=Math.min(...rows.map(a=>a[2]));
  return res([["最低裕量|Min margin",min,"K"],["下界|Lower",min-c.band,"K"],["上界|Upper",min+c.band,"K"],["热应力幅值|Peak stress",Math.max(...rows.map(a=>a[3])),"MPa"],["升沉应力范围|Heave stress range",hi-lo,"MPa"]],["h","Tout (°C)","Min WAT ΔT (K)","Peak σ (MPa)","Joint min (MPa)","Joint max (MPa)"],rows,[[0,1],[0,2],[0,3],[0,4,5]],{history,historyCols:["s","Heave (m)","Joint wave stress (MPa)"],seaConfig:env.v,field,grid:[r.profile.length-1,1,1,c.km*1000/(r.profile.length-1),1,1],fieldCols:["P_MPa","T_C","Twall_C","WAT_margin_K","stress_MPa","velocity_m_s","reference_liquid_fraction"],first:r.config})
 });
})();


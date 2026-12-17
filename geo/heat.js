"use strict";
(()=>{
 const {add,table,map,solve,constants:C,grid}=GeoLab,{arr,sum,check}=Eng;
 const capacity=v=>(1-v.phi)*v.cr*1e6+v.phi*C.water;
 // Backward Euler, positive upwind advective flux, half cell inlet conduction.
 function heat(v,n,m,save=false){
   const {L,A,Ti,Tin,lambda}=v,dx=L/n,dt=v.years*C.year/m;
   const U=v.q/C.day/A,H=C.water*U,D=lambda/dx,S=capacity(v)*dx/dt;
   const low=arr(n,i=>i?-D-H:0),diag=arr(n,i=>S+H+D*(!i?3:i===n-1?1:2)),upper=arr(n,i=>i<n-1?-D:0);
   let T=arr(n,()=>Ti),balance=0,delivered=0,breakthrough=null,npv=-v.cost;
   const history=[[0,Ti,H*A*(Ti-Tin)/1e6,0,0,-v.cost]],frames=[T];
   const pressure=U*v.mu*.001*L/(v.k*C.mD)/1e6,pump=pressure*v.q/C.day/v.eta;
   for(let j=1;j<=m;j++){
     const rhs=T.map(x=>S*x);rhs[0]+=(H+2*D)*Tin;
     const old=T[n-1];T=solve.tri(low,diag,upper,rhs);
     const outlet=T[n-1],P=H*A*(outlet-Tin)/1e6,time=j*dt/C.year,net=P*v.eff-pump;
     if(breakthrough===null&&outlet<=Ti-v.loss*(Ti-Tin))breakthrough=(j-1+(old-Ti+v.loss*(Ti-Tin))/(old-outlet))*dt/C.year;
     delivered+=P*dt/3.6e6;
     balance+=(H*(Tin-outlet)+2*D*(Tin-T[0]))*dt;
     npv+=(net*1e3*v.price*dt/3600/1e6-v.opex*dt/C.year)/(1+v.rate)**time;
     if(save){frames.push(T);history.push([time,outlet,P,net,delivered,npv])}
   }
   history[0][4]=0;history[0][3]=history[0][2]*v.eff-pump;
   const stored=capacity(v)*dx*sum(T.map(x=>x-Ti));
   return {T,history,frames,pressure,breakthrough,npv,closure:Math.abs(stored-balance)/(capacity(v)*L*(Ti-Tin))};
 }
 // Discrete solution of a sine initial perturbation, zero Dirichlet endpoints.
 function conduction(n,m){
   const r=n*n*.08/m;
   let y=arr(n-1,i=>Math.sin(Math.PI*(i+1)/n));
   const a=y.map(()=>-r),b=y.map(()=>1+2*r);
   for(let j=0;j<m;j++)y=solve.tri(a,b,a,y);
   return Math.abs(y[n/2-1]-Math.exp(-(Math.PI**2)*.08));
 }
 Object.assign(GeoLab,{heat,conduction});
 add("heat","地热注采|Geothermal doublet|地熱圧入・生産|Doublet géothermique",[
   ["L",500,50,3000,"m","井距|Spacing|坑井間隔|Distance"],["A",5000,100,100000,"m²","过流面积|Flow area|断面積|Section"],
   ["Ti",155,30,300,"°C","初始温度|Initial temperature|初期温度|Température initiale"],["Tin",55,1,200,"°C","入口温度|Inlet temperature|入口温度|Température d’entrée"],
   ["surface",15,-40,50,"°C","地表温度|Surface temperature|地表温度|Température de surface"],["depth",3500,100,10000,"m","深度|Depth|深度|Profondeur"],
   ["lambda",2.6,.1,10,"W/(m·K)","有效导热率|Conductivity|熱伝導率|Conductivité"],["cr",2.2,.5,5,"MJ/(m³·K)","岩石体积热容|Rock heat capacity|岩石体積熱容量|Capacité de la roche"],
   ["phi",.17,.01,.6,"–","孔隙度|Porosity|孔隙率|Porosité"],["k",300,1,5000,"mD","渗透率|Permeability|浸透率|Perméabilité"],
   ["mu",.45,.05,5,"mPa·s","黏度|Viscosity|粘度|Viscosité"],["q",500,0,5000,"m³/d","循环流量|Flow rate|循環流量|Débit"],
   ["loss",.1,.01,.95,"–","突破温降比例|Breakthrough fraction|温度低下比|Seuil relatif"],
   ["years",15,1,80,"yr","模拟年数|Duration|年数|Durée"],["n",60,10,140,"int","空间网格|Cells|セル数|Mailles"],["m",180,20,600,"int","时间步数|Steps|時間ステップ|Pas"],
   ["bulk",14,1,60,"GPa","排水体积模量|Drained bulk modulus|体積弾性率|Module drainé"],["alpha",.9,0,1,"–","Biot α"],["beta",9,0,40,"µ/K","线膨胀系数|Linear expansion|線膨張率|Dilatation"],
   ["eta",.75,.1,1,"–","泵效率|Pump efficiency|ポンプ効率|Rendement pompe"],["eff",.09,0,.3,"–","发电效率|Power efficiency|発電効率|Rendement électrique"],
   ["price",.11,0,1,"USD/kWh","电价|Tariff|売電単価|Tarif"],["cost",5,0,500,"M USD","CAPEX"],["opex",.12,0,10,"M USD/yr","OPEX"],["rate",.06,0,.5,"–","折现率|Discount rate|割引率|Actualisation"]
 ],"G = (T₀−Ts)/z, q↑ = λG, C = (1−φ)Cr + φCw, u = Q/A, Δp = μuL/k\nC∂T/∂t + ∂(CwuT − λ∂T/∂x)/∂x = 0 → CΔx ΔT/Δt = Fw − Fe\nΔεᵥ = αΔp(x)/K + 3βΔT, Pnet = ηₑ CwQ(Tout−Tin) − QΔp/ηp",
 "一维定流量，岩石与液态水局部热平衡，Cw=4.18 MJ/(m³·K)。全域初温 T₀，入口定温、出口零导热通量。隐式迎风有限体积。出口取末格，出口温降达到 loss×(T₀−Tin) 定义为突破，按相邻步线性插值。固定总应力，出口压不变，体应变膨胀为正，单向 TH→M，无反馈。忽略相变、旁通、热补给。满负荷，负净电量按同价购入，期末现金流，税前无残值。|1D constant flow, local rock–liquid equilibrium, Cw=4.18 MJ/(m³·K). Uniform T₀, fixed inlet, zero exit diffusion. Implicit upwind FV, last-cell outlet, linear crossing of loss × (T₀−Tin). Fixed total stress and outlet pressure. Expansion positive, one-way TH→M. No phase change, bypass or recharge. Full uptime, equal import tariff, end-step cash flows before tax, no salvage.|一次元定流量、岩石と水の熱平衡。初温一様、入口定温、出口断熱。陰的風上有限体積。全応力一定、片方向 TH→M。相変化なし。全稼働、税引前、残価なし。|Débit constant, équilibre roche–eau. Température initiale uniforme, entrée imposée, sortie sans diffusion. Volumes finis implicites amont. Contrainte totale fixe, TH→M unidirectionnel. Sans changement de phase. Pleine disponibilité, avant impôt, sans valeur résiduelle.",
 ["OpenGeoSys · advection–diffusion","https://www.opengeosys.org/stable/docs/benchmarks/th2m/ogata-banks/"],v=>{
   check(v.Tin<v.Ti,"Tin < T₀");
   const {n,m,L,years}=v,r=heat(v,n,m,true),end=r.T.at(-1),G=(v.Ti-v.surface)/v.depth;
   const space=heat(v,2*n,m),time=heat(v,n,2*m);
   const x=grid(n,1,L,1).cells.map(a=>a[0]);
   const strain=(t,i)=>v.alpha*r.pressure*(1-x[i]/L)/(1000*v.bulk)*1e6+3*v.beta*(t-v.Ti);
   const trace=r.frames.flatMap(row=>row);
   const profile=(row)=>row.map((t,i)=>[x[i],t,r.pressure*(1-x[i]/L),strain(t,i)]);
   return {metrics:[["末温|Final T",end,"°C"],["热突破|Breakthrough",r.breakthrough??"期内未达|Not reached|未到達|Non atteint","yr"],["Δp",r.pressure,"MPa"],["G",G*1000,"K/km"],["q↑",v.lambda*G*1000,"mW/m²"],["初始显热|Heat in place",capacity(v)*L*v.A*(v.Ti-v.Tin)/1e12,"TJ"],["净电功率|Final net",r.history.at(-1)[3],"MW"],["NPV",r.npv,"M USD"]],
    checks:[["能量相对残差|Energy residual",r.closure,"–"],["ΔTout · 2N",space.T.at(-1)-end,"Δ°C"],["ΔTout · 2M",time.T.at(-1)-end,"Δ°C"],["sin(πx) · Fo=0.08 · N=40 M=400",conduction(40,400),"–"]],
    maps:[map("温度|Temperature|温度|Température","°C",n,m+1,trace,[L,years,"m","yr"],{time:true}),map("体应变|Volumetric strain|体積ひずみ|Déformation volumique","µε",n,m+1,trace.map((t,i)=>strain(t,i%n)),[L,years,"m","yr"],{time:true})],
    tables:[table("生产动态|Production",["t@yr","Tout@°C","Pth@MW","Pnet@MW","Eth@GWh","NPV@M USD"],r.history,[[0,1],[0,2,3],[0,4],[0,5]]),
     table("末期剖面|Final profile",["x@m","T@°C","Δp@MPa","εv@µε"],profile(r.T),[[0,1],[0,2],[0,3]]),
     table("网格及时间步对比|Refinement study|細分化の比較|Étude de raffinement",
       ["N","M","Δx@m","Δt@yr","Tout@°C","突破|Breakthrough|熱突破|Percée@yr","NPV@M USD","εE"],
       [r,space,time].map((a,j)=>{const nx=j===1?2*n:n,nt=j===2?2*m:m;return [nx,nt,L/nx,years/nt,a.T.at(-1),a.breakthrough,a.npv,a.closure]}))]};
 },["rd-thm","labs/subsurface","rd-storage","ccus","labs/economics"]);
})();

"use strict";
(()=>{
 const outlet="出口温度|Outlet temperature|出口温度|Température de sortie";
 const flow="循环流量|Circulation rate|循環流量|Débit de circulation";
 const opening="平均开度|Mean aperture|平均開口幅|Ouverture moyenne";
 const power="热功率|Thermal power|熱出力|Puissance thermique";
 const heat="累计取热|Heat extracted|累積採熱量|Chaleur extraite";
 const pair=(label,unit,index)=>[label,unit,index,index+5];
 globalThis.ThmGuide={
   label:"地热热流固|Geothermal THM|地熱 THM|Géothermie THM",
   params:[
     "流道长度 L|Path length L|流路長 L|Longueur L",
     "参考开度 b₀|Reference aperture b₀|基準開口幅 b₀|Ouverture de référence b₀",
     "恒定压差 Δp|Fixed drop Δp|一定圧力差 Δp|Écart imposé Δp",
     "法向刚度 Kₙ|Normal stiffness Kₙ|垂直剛性 Kₙ|Raideur normale Kₙ",
     "线膨胀系数 α|Linear expansion α|線膨張係数 α|Dilatation linéaire α",
     "初始岩温 T₀|Initial rock T₀|初期岩温 T₀|Température initiale T₀",
     "注水温度|Inlet temperature|注入温度|Température d’injection",
     "循环历时|Duration|循環期間|Durée",
     "沿程网格数|Axial cells|流路の格子数|Mailles axiales"
   ],
   integers:["cells"],
   metrics:[[outlet,"°C"],[flow,"L/s"],[opening,"µm"],[heat,"GWhₜₕ"]],
   x:["时间|Time|時間|Temps","yr"],
   cols:["THM","THM","THM","THM","THM","α = 0","α = 0","α = 0","α = 0","α = 0"],
   views:[pair(outlet,"°C",1),pair(flow,"L/s",2),pair(opening,"µm",3),pair(power,"MWₜₕ",4),pair(heat,"GWhₜₕ",5)],
   eq:"b = b₀ + [p − pₒ + 0.1 E α (T₀ − T)/(1 − ν)] / Kₙ\nq = Δp / [12 μ ∑(Δx / b³)] · Q = W q\nCᵣ ∂ₜTᵣ = k ∂²Tᵣ/∂z² · Tᵣ(x,0,t) = T(x,t)\nρ cₚ q ∂ₓT = 2 k (∂Tᵣ/∂z)(x,0,t) · P = ρ cₚ Q (Tₒ − Tᵢ)\npₒ = 15 MPa · W = 250 m · E = 30 GPa · ν = 0.25\nμ = 0.4 mPa·s · ρ = 980 kg/m³ · cₚ = 4180 J/(kg·K)\nCᵣ = 2.4 MJ/(m³·K) · k = 2.8 W/(m·K)",
   note:[
     "水平单缝，两端定压，恒温注入。初始岩温均匀，两侧各 60 m，外缘绝热，z 正向指入岩体。b₀ 取出口压力及初温下的开度。降温使两壁收缩，按局部线弹簧和假定的 10% 约束度增大开度，改变流阻与取热。α = 0 对照保留压力变形。有限体积迎风、每侧 32 层、320 个后向欧拉时间步，逐步迭代至开度相对差小于 10⁻¹⁰。仅计流体携热与围岩导热，忽略缝内储热、流体储集、相变、泵耗与三维应力重分布。仅作教学。",
     "Horizontal fracture, fixed end pressures and inlet temperature. Rock starts uniform, with 60 m on each side and insulated outer faces. z points into rock. Reference b₀ applies at outlet pressure and initial temperature. A local spring with assumed 10% restraint converts cooling into opening, feeding back on resistance and heat extraction. The α = 0 control retains pressure deformation. Upwind finite volumes, 32 layers per wall, 320 backward Euler steps, relative opening tolerance 10⁻¹⁰. Neglects fracture heat and mass storage, phase change, pump demand and 3D stress redistribution. Educational model.",
     "水平単一亀裂の両端圧力と注入温度は一定。岩体は初期温度一様、両側各 60 m、外端断熱。z は岩体の内向き。b₀ は出口圧力・初期温度での開口幅。局所ばねと仮定した拘束率 10% により、冷却時の収縮が開口幅・流動抵抗・採熱量を変える。α = 0 でも圧力変形を維持。風上有限体積法、片側 32 層、後退オイラー法 320 ステップ、開口幅の相対差 10⁻¹⁰ 未満まで反復。亀裂内の蓄熱・貯留、相変化、ポンプ動力、三次元応力再配分を除外。教育用。",
     "Fracture horizontale, pressions aux extrémités et température injectée fixes. Roche initialement uniforme, 60 m de chaque côté, bords externes isolés. z pointe vers la roche. b₀ correspond à la pression de sortie et à la température initiale. Un ressort local avec 10 % de contrainte supposée relie la contraction au refroidissement à l’ouverture, qui modifie la résistance et la chaleur extraite. Le témoin α = 0 conserve la déformation sous pression. Volumes finis amont, 32 couches par face, 320 pas d’Euler implicite, tolérance relative de 10⁻¹⁰ sur l’ouverture. Stockage thermique et massique dans la fracture, changement de phase, pompage et redistribution 3D des contraintes exclus. Modèle pédagogique."
   ].join("|"),
   refs:[
     ["Vik et al. (2018) · Heat transport","https://doi.org/10.1016/j.renene.2018.01.039"],
     ["Ghassemi et al. (2008) · Thermoelasticity","https://doi.org/10.1016/j.geothermics.2008.06.001"],
     ["Parallel plates · §5.2","https://doi.org/10.3390/en15197106"]
   ]
 };
})();

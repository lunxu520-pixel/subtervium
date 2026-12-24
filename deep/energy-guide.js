"use strict";
(()=>{
 const time=["时间|Time|時間|Temps","d"];
 const pressure="绝对压力|Absolute pressure|絶対圧|Pression absolue";
 const add="累计注氢|H₂ injected|累積水素圧入|H₂ injecté";
 const remove="累计采氢|H₂ withdrawn|累積水素回収|H₂ soutiré";
 const held="在库 H₂|Stored H₂|貯蔵 H₂|Stock H₂";
 const dp="孔压增量|Pore pressure rise|間隙圧増分|Surpression";
 const margin="库仑裕度|Coulomb margin|クーロン余裕|Marge de Coulomb";
 const cfs="库仑应力变化|Coulomb stress change|クーロン応力変化|Variation de contrainte de Coulomb";
 globalThis.DeepEnergyGuide={
   cycles:{
     label:"循环储氢|H₂ cycles|水素サイクル|Cycles H₂",
     params:[
       "有效气体孔隙体积|Gas pore volume|ガス孔隙体積|Volume poreux gazeux",
       "近井区占比 a|Near-well fraction a|坑井近傍率 a|Fraction proche a",
       "混合速率 λ|Mixing rate λ|混合速度 λ|Taux de mélange λ",
       "上限绝压|Upper absolute P|絶対圧上限|Pression absolue max.",
       "注采摩尔流量上限|Molar flow cap|注採モル流量上限|Débit molaire max.",
       "注入期|Charge|圧入期間|Injection",
       "静置期|Hold|静置期間|Repos",
       "采出期|Withdrawal|生産期間|Soutirage",
       "循环次数|Cycles|サイクル数|Cycles"
     ],
     integers:["cycles"],
     metrics:[[add,"t"],[held,"t"],["累计氢回收率|H₂ recovery|累積水素回収率|Récupération H₂","%"],
       ["末轮采出氢纯度|Final cycle purity|最終回の回収純度|Pureté du dernier cycle","mol%"]],
     x:time,
     cols:[pressure,"近井区|Near zone|近傍|Zone proche","远区|Far zone|遠方|Zone éloignée",add,remove,held,
       "累计采出 CH₄|CH₄ withdrawn|累積回収 CH₄|CH₄ soutiré","在库 CH₄|Stored CH₄|貯蔵 CH₄|Stock CH₄"],
     views:[
       ["分区氢摩尔分数|Zone H₂ fraction|水素モル分率|Fraction H₂ par zone","mol%",2,3],
       [pressure,"MPa",1],
       ["氢质量收支|H₂ mass balance|水素質量収支|Bilan H₂","t",4,5,6],
       ["甲烷质量收支|CH₄ mass balance|メタン質量収支|Bilan CH₄","t",7,8]
     ],
     eq:"P = nRT/V · T = 323 K · P₀ = Pₘᵢₙ = 6 MPa\n"+
       "n(H₂) = n [a x + (1−a)y] · J = λ n a(1−a)(x−y)\n"+
       "dn/dt = Q · F = (1−a)Q · z = x (Q ≥ 0), y (Q < 0)\n"+
       "d(anx)/dt = max(Q,0) + min(Q,0) x − Fz − J\n"+
       "d[(1−a)ny]/dt = Fz + J · M(H₂, CH₄) = (2.016, 16.043) kg/kmol",
     note:[
       "初始纯 CH₄ 垫底。定容等温理想混合气，两区等压、区内完全混合。x、y 分别为近井与远区氢摩尔分数。Q 为有符号摩尔流量，近井注纯氢、静置后采出混合气。触及给定压力边界即停止本阶段流动，区间交换继续。每阶段 128 个子步，交换和置换分步解析积分。末轮纯度按采出摩尔数加权。未计水相、反应、重力、压降和真实气体效应。仅作合成演示，压力边界不代表安全限值。",
       "Initially pure CH₄ cushion. Fixed pore volume and temperature. Two well-mixed ideal-gas zones share pressure. x and y are near and far H₂ mole fractions. Signed molar flow Q adds pure H₂ near the well, then stops for a hold before mixed-gas withdrawal. External flow ceases at the pressure bounds while mixing continues. Symmetric splitting of exact exchange and displacement, 128 steps per phase. Final purity is weighted by withdrawn moles. No water, reactions, gravity, pressure losses or real-gas effects. Synthetic bounds have no safety significance.",
       "初期は純 CH₄。定容等温の理想気体、等圧で各領域は完全混合。x、y は坑井近傍と遠方の水素モル分率。符号付きモル流量 Q で純水素を圧入、静置後に混合ガスを回収。圧力境界で外部流動を止め、内部混合は継続。各期128ステップで交換と置換の解析解を対称分割。最終回の純度は回収モル数で加重。水相、反応、重力、圧損、実在気体効果を無視。境界は安全限界を示しません。",
       "Coussin initial de CH₄ pur. Deux zones homogènes de gaz parfait à pression commune, volume et température fixes. x et y désignent les fractions molaires de H₂ proche et éloignée. Débit molaire signé Q, injection de H₂ pur, repos puis soutirage du mélange. Aux bornes de pression, le flux externe cesse et le mélange continue. Décomposition symétrique des solutions exactes, 128 pas par phase. Pureté finale pondérée par les moles soutirées. Sans eau, réactions, gravité, pertes de charge ni effets de gaz réel. Bornes simulées sans valeur de sécurité."
     ].join("|"),
     refs:[["Cushion gas · storage studies","https://www.sciencedirect.com/science/article/pii/S0920410522001930"],
       ["Compositional simulation","https://www.sciencedirect.com/science/article/pii/S0360319923028082"]]
   },
   slip:{
     label:"地热诱发地震|Induced seismicity|誘発地震|Sismicité induite",
     params:["注入流量|Injection rate|圧入流量|Débit injecté","注入时间 T|Injection time T|圧入期間 T|Durée d’injection T",
       "渗透率 k|Permeability k|浸透率 k|Perméabilité k","断层距离 r|Fault distance r|断層距離 r|Distance à la faille r",
       "法线与 σ₁ 夹角 θ|Normal to σ₁ angle θ|法線と σ₁ の角度 θ|Angle normale–σ₁ θ",
       "摩擦系数 f|Friction f|摩擦係数 f|Frottement f","黏聚力 c|Cohesion c|粘着力 c|Cohésion c"],
     integers:[],
     metrics:[["峰值孔压增量|Peak pressure rise|最大間隙圧増分|Surpression maximale","MPa"],
       ["停注后峰值时滞|Post-stop peak lag|停止後の遅れ|Retard après arrêt","d"],
       ["最大 ΔCFS|Peak ΔCFS|最大 ΔCFS|ΔCFS max.","MPa"],
       ["最小库仑裕度|Min. margin|最小余裕|Marge minimale","MPa"]],
     x:time,cols:[dp,cfs,margin,"滑移阈值|Slip threshold|滑り閾値|Seuil de glissement",
       "有效正应力|Effective normal stress|有効垂直応力|Contrainte normale effective",
       "剪应力幅值|Shear magnitude|せん断応力絶対値|Cisaillement absolu","抗剪强度|Shear strength|せん断強度|Résistance au cisaillement"],
     views:[[margin,"MPa",3,4],["压力与应力增量|Pressure and stress changes|圧力と応力の変化|Variations de pression et contrainte","MPa",1,2],
       ["断层面应力|Fault traction|断層面応力|Contraintes sur faille","MPa",5,6,7]],
     eq:"D = k/(φμcₜ) · W(t) = E₁[r²/(4Dt)] (t > 0), 0 (t ≤ 0)\n"+
        "Δp = Qμ [W(t) − W(t−T)] / (4πkh) · ΔCFS = f Δp\n"+
        "σₙ = σ₁ cos²θ + σ₃ sin²θ · τ = (σ₁−σ₃) sinθ cosθ\n"+
        "M = c + f(σₙ−p₀−Δp) − |τ| · σ₁ = 85, σ₃ = 45, p₀ = 25 MPa\n"+
        "μ = 0.5 mPa·s · φ = 0.08 · cₜ = 10⁻⁹ Pa⁻¹ · h = 100 m",
     note:[
       "合成地热情景。无限均质承压层，初压均匀，全贯穿线源恒流注入后停注，继续观察 60 天。断层法线在最大与最小主应力平面内，压应力为正，总应力固定。用指数积分叠加求孔压，二分求断层处脉冲响应峰值，零注入时延迟记零。M≤0 仅表示理想摩擦阈值已达到，之后仍按未破裂弹性背景外推。忽略热应力、孔弹性应力转移、既有断层水力连通及破裂动力学。不能预测地震发生、震级或概率，禁止用于现场安全决策。",
       "Synthetic geothermal study. Uniform initial pressure, infinite homogeneous confined layer, fully penetrating line source, constant injection followed by 60 days of shut-in. Fault normal lies in the major–minor principal plane. Total compressive stresses stay fixed. Exponential-integral superposition and bisection for the peak at the receiver. Zero lag by convention at zero injection. M ≤ 0 indicates the ideal friction threshold only. Subsequent curves extrapolate intact conditions. Omits thermal stresses, poroelastic transfer, fault hydraulics and rupture dynamics. Cannot predict earthquakes, magnitude or probability. Never use for field safety.",
       "合成地熱例。均質無限被圧層に一様な初期圧、全貫通線源から定流量で圧入後、停止60日間を計算。法線は最大・最小主応力面内、圧縮正で全応力一定。指数積分の重ね合わせと二分法で断層のピークを計算。流量ゼロなら遅れをゼロと定義。M≤0 は摩擦閾値への到達のみ。その後も破壊前の状態を外挿。熱応力、間隙弾性応力移動、断層の通水性、破壊力学は未考慮。地震の発生・規模・確率の予測や現場判断には使えません。",
       "Cas géothermique synthétique. Couche captive homogène infinie, pression initiale uniforme, source linéaire complète, injection constante puis arrêt de 60 jours. Normale dans le plan principal majeur–mineur. Compression positive, contraintes totales fixes. Superposition des intégrales exponentielles et dichotomie pour le pic à la faille. Retard nul par convention à débit nul. M ≤ 0 signale seulement le seuil de frottement. Les courbes extrapolent ensuite le milieu intact. Sans effets thermiques, transfert poroélastique, hydraulique des failles ni dynamique de rupture. Aucune prévision de séisme, magnitude ou probabilité. Usage opérationnel exclu."
     ].join("|"),
     refs:[["Theis · 1935","https://doi.org/10.1029/TR016i002p00519"],
       ["Ge & Saar · 2022","https://doi.org/10.1029/2021JB023141"],
       ["Basel · Shut-in","https://doi.org/10.1002/2016JB013338"]]
   }
 };
})();

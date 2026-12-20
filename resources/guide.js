"use strict";
(()=>{
 const time="时间|Time|時間|Temps",P="压力|Pressure|圧力|Pression",days="历时|Duration|期間|Durée",phi="孔隙度|Porosity|孔隙率|Porosité",perm="渗透率|Permeability|浸透率|Perméabilité",vis="黏度|Viscosity|粘度|Viscosité";
 const qs="标准态 101325 Pa、288.15 K。|Reference conditions 101325 Pa and 288.15 K.|標準状態 101325 Pa、288.15 K。|Référence à 101325 Pa et 288,15 K.";
 const loss="累计泄失|Leakoff|累積漏失|Pertes",out="出口温度|Outlet temperature|出口温度|Température de sortie",power="热功率|Heat rate|熱出力|Puissance thermique",heat="累计取热|Extracted heat|累積採熱|Chaleur extraite",gas="自由气释放|Free gas release|遊離ガス放出|Gaz libre libéré",ads="动力学解吸|Delayed release|遅延脱着|Désorption retardée",inventory="库存|Inventory|在庫|Stock",cushion="垫底气|Cushion gas|クッションガス|Gaz coussin";
 const doi=s=>"https://doi.org/"+s;
 globalThis.ResourceGuide={
 oil:{
 label:"裂缝干扰|Interference|亀裂間干渉|Interférences",
 params:["裂缝间距 D|Spacing D|亀裂間隔 D|Espacement D",perm,phi,"总压缩系数|Compressibility|圧縮率|Compressibilité",vis,days],
 metrics:[["扩散系数|Diffusivity|拡散率|Diffusivité","m²/d"],["扩散特征时间|Diffusion time|拡散時間|Temps diffusif","d"],["弹性释放 · D|Released · D|弾性放出 · D|Libération · D","%"],["D 相对 2D 增量|Gain vs 2D|2D 比の増分|Gain sur 2D","pp"]],
 x:[time,"d"],cols:["D","2D","孤立缝外推|Isolated extrapolation|孤立外挿|Extrapolation isolée","缝间中点|Midplane|中央面|Plan médian"],
 views:[["弹性释放比例|Elastic release|弾性放出率|Fraction libérée","%",1,2,3],["中点压降比例|Midplane drawdown|中央面の圧力低下|Baisse à mi-distance","%",4]],
 eq:"α = k/(φμcₜ) · L = D/2 · F = αt/L² · λₙ = (n+½)π\n∂ₜp = α∂ₓₓp · Δp(0,t) = Δp₀ · ∂ₓp(L,t) = 0\nR = 1 − Σ 2 exp(−λₙ²F)/λₙ² · R∞ = 2√(F/π)",
 note:"平行等压裂缝之间为均质微可压缩单相油。初始压力均匀，中点无流。百分比以压降对应的弹性储量为分母，不能视为原油采收率。孤立缝外推可超过 100%，提示有限边界已不可忽略。|Homogeneous, slightly compressible oil between parallel fixed-pressure fractures. Uniform initial pressure and no midpoint flux. The denominator is elastic storage for the imposed pressure drop, not oil in place. Isolated extrapolation above 100% signals a finite-boundary violation.|均質な微圧縮性単相油。初期圧力一様、亀裂は定圧、中央は無流。分母は圧力差に応じた弾性貯留量であり回収率とは異なる。孤立解が100%を超える場合は境界の影響が大きい。|Huile monophasique peu compressible, pression initiale uniforme, fractures à pression imposée et symétrie au centre. Le rapport porte sur la réserve élastique. Une extrapolation isolée supérieure à 100 % ignore les limites physiques.",
 refs:[["Patzek et al. · Pressure diffusion","https://pmc.ncbi.nlm.nih.gov/articles/PMC3856843/"],["Finite volume · 120 Δt","rd-shale.html"]]},
 fracture:{
 label:"水力压裂|Fracturing|水圧破砕|Fracturation",
 params:["半长 a|Half-length a|半長 a|Demi-longueur a","缝高 h|Height h|高さ h|Hauteur h","杨氏模量 E|Young modulus E|ヤング率 E|Module de Young E","泊松比 ν|Poisson ratio ν|ポアソン比 ν|Poisson ν","初始净压力|Initial net pressure|初期正味圧|Pression nette initiale","单面泄失 C|Leakoff C|片面漏失 C|Filtration C",days],
 metrics:[["初始缝体积|Initial volume|初期体積|Volume initial","m³"],["末期中心开度|Final aperture|最終中央幅|Ouverture finale","mm"],["末期净压力|Final net pressure|最終正味圧|Pression nette finale","MPa"],[loss,"m³"]],
 x:[time,"min"],cols:["中心|Centre|中央|Centre","x = a/2","净压力|Net pressure|正味圧|Pression nette","缝内体积|Stored|残存量|Fluide restant",loss],
 views:[["开度|Aperture|開口幅|Ouverture","mm",1,2],[P,"MPa",3],["体积平衡|Volume balance|体積収支|Bilan volumique","m³",4,5]],
 eq:"E′ = E/(1−ν²) · w(x,t) = 4p(t)√(a²−x²)/E′\nV₀ = 2πp₀a²h/E′ · Vₗ = min(V₀, 8ahC√t) · p = p₀(1−Vₗ/V₀)",
 note:"停泵时两翼两面同时开始泄失，按秒计算。固定平面应变几何，闭合后停止泄失。忽略扩展、支撑剂和压缩性。仅用于教学，不能用于制定压裂作业参数。|Both faces of both wings start leaking at shut-in, with time in seconds. Fixed plane-strain geometry until closure. No propagation, proppant or fluid compressibility. Not for treatment design.|停止時から両翼の両面で漏失し秒単位で積算。平面ひずみ、固定形状、閉鎖で停止。進展、支持材、圧縮性は考慮しない。作業設計には使えない。|Pertes sur les deux faces des deux ailes dès la fermeture du puits, en secondes. Géométrie fixe en déformation plane. Propagation, soutènement et compressibilité exclus. Usage pédagogique.",
 refs:[["Plane strain",doi("10.1007/s12182-019-0317-7")],["Carter",doi("10.1007/s11831-021-09653-z")]]},
 tight:{
 label:"致密砂岩气|Tight gas|タイトガス|Gaz compact",
 params:["边界压力|Outer pressure|境界圧|Pression externe","最低井底压力|Minimum BHP|最低坑底圧|Pression minimale au fond",perm,"厚度|Thickness|層厚|Épaisseur","表皮系数|Skin|スキン|Skin","压敏系数 c|Sensitivity c|感度 c|Sensibilité c","惯性系数 β|Inertia β|慣性係数 β|Inertie β"],
 metrics:[["非达西流量|Non-Darcy|非ダルシー|Non-Darcy","Sm³/d"],["达西基准|Darcy reference|ダルシー基準|Darcy","Sm³/d"],["综合降幅|Reduction|減少率|Réduction","%"],["等效渗透率|Effective k|有効浸透率|Perméabilité effective","mD"]],
 x:["压差|Drawdown|圧力差|Rabattement","MPa"],cols:["Darcy","压敏|Sensitive|圧力依存|Sensibilité","压敏与惯性|With inertia|慣性含む|Avec inertie","BHP","kₑ"],
 views:[["产能|Deliverability|産出能力|Débit","Sm³/d",1,2,3],[perm,"mD",5],[P,"MPa",4]],
 eq:"kₑ = k exp(−cΔp/2) · dp/dr = μv/kₑ + βρv²\npₑ²−p𝓌² = A q + B q² · q = 2Δ(p²) / [A+√(A²+4BΔ(p²))]\nT=333 K · Z=0.9 · μ=0.015 cP · r𝓌=0.1 m · rₑ=300 m",
 note:"稳态等温径向甲烷流。采用平均压降近似压敏效应，表皮只修正黏性项。指标取输入压差端点。未考虑瞬态、裂缝与变 Z。|Steady radial methane flow. Mean drawdown approximates pressure sensitivity. Skin affects the viscous term only. Metrics use the final drawdown. Transients, fractures and variable Z are excluded.|定常放射状メタン流。圧力依存性は平均圧力差で近似。スキンは粘性項のみ。指標は最終圧力差。非定常、亀裂、Z 変化なし。|Méthane radial stationnaire. Sensibilité estimée au rabattement moyen, skin visqueux seul. Indicateurs au dernier rabattement. Régime transitoire, fractures et Z variable exclus.",
 standard:qs,refs:[["Forchheimer",doi("10.1007/s13202-021-01222-1")],["PVT","tools/gas-pvt.html"]]},
 shale:{
 label:"页岩气解吸|Shale gas|シェールガス|Gaz de schiste",
 params:["初始压力|Initial pressure|初期圧|Pression initiale","末期压力|Final pressure|最終圧|Pression finale","Langmuir Vʟ","Langmuir Pʟ","解吸时间 τ|Relaxation τ|脱着時間 τ|Relaxation τ",phi,days],
 metrics:[["初始总气量|Initial gas|初期ガス量|Gaz initial","Sm³/t"],[ads,"Sm³/t"],[gas,"Sm³/t"],["总释放比例|Released fraction|放出率|Fraction libérée","%"]],
 x:[time,"d"],cols:["平衡解吸|Equilibrium|平衡脱着|Équilibre",ads,gas,"累计释放|Total released|総放出|Total libéré",P,"吸附余量|Adsorbed|吸着残量|Adsorbé"],
 views:[["解吸量|Desorption|脱着量|Désorption","Sm³/t",1,2],["气量分解|Gas release|放出内訳|Gaz libéré","Sm³/t",2,3,4],["剩余吸附量|Adsorbed stock|吸着量|Gaz adsorbé","Sm³/t",6],[P,"MPa",5]],
 eq:"L(p)=Vʟ p/(Pʟ+p) · τ dA/dt=L(p)−A · A(0)=L(pᵢ)\nF(p)=φ(1−Sw)pTₛ/(ρᵦ pₛ ZT) · Sw=0.30 · ρᵦ=2.45 t/m³ · T=333 K · Z=0.9",
 note:"线性降压，τ 为零时瞬时平衡。用 1600 个子步积分分段线性目标。按每吨岩石计，忽略吸附体积、运移与井筒影响，不能直接预测产量。|Linear pressure decline with instantaneous equilibrium at zero lag. Integrate a piecewise-linear target in 1,600 substeps. Per tonne of rock, excluding adsorbed volume and transport to wells. No production forecast.|線形減圧、τ=0 で瞬時平衡。1600分割の区分線形積分。岩石1トン当たりで吸着相体積、流動、坑井は考慮せず生産量を予測しない。|Décompression linéaire, équilibre instantané à τ nul. Intégration sur 1600 sous-pas. Par tonne de roche, hors volume adsorbé et transport vers le puits. Aucune prévision de débit.",
 standard:qs,refs:[["Langmuir",doi("10.1007/s11242-025-02257-2")],["Linear driving force","https://www.sciencedirect.com/science/article/pii/S138589472101370X"]]},
 hydrogen:{
 label:"地下储氢|Hydrogen|地下水素|Hydrogène",
 params:["盐穴容积|Cavern volume|空洞容積|Volume","下限绝压|Min absolute P|最低絶対圧|P absolue min.","上限绝压|Max absolute P|最高絶対圧|P absolue max.","温度|Temperature|温度|Température","偏差系数斜率 b|Z slope b|Z の傾き b|Pente de Z","循环周期|Cycle length|周期|Durée du cycle","循环次数|Cycles|サイクル数|Cycles"],
 metrics:[[cushion,"t"],["工作气|Working gas|有効容量|Gaz utile","t"],["充放质量流率|Mass rate|質量流量|Débit massique","t/d"],["最大守恒差|Max imbalance|収支誤差|Écart maximal","t"]],
 x:[time,"d"],cols:[P,inventory,cushion,"同压理想气|Ideal at same P|同圧の理想気体|Idéal à même P","累计注入|Injected|累積圧入|Injecté","累计采出|Withdrawn|累積払出|Soutiré"],
 views:[[inventory,"t",2,3,4],[P,"MPa",1],["累计注采|Cumulative flows|累積量|Flux cumulés","t",5,6]],
 eq:"Z = 1 + bP · m(P) = MPV / (ZRT) · M = 0.002016 kg/mol\nm₀=m(Pmin) · Δm=m(Pmax)−m₀ · m=m₀+mᵢₙ−mₒᵤₜ",
 note:"盐穴等温定容，半周期恒定质量速率充入，另半周期采出。Z 斜率和压力上下限是情景输入。未模拟蠕变、传热、泄漏与井筒损失。不能据此判断选址或安全压力。|Isothermal, fixed volume with constant mass rate in each half cycle. User-defined Z slope and pressure range. No creep, thermal effects, leakage or well losses. Not a siting or pressure safety check.|等温定容、半周期ごとに一定質量流量で充放。Z の傾きと圧力は仮定。クリープ、伝熱、漏洩、坑井損失を省略。立地や安全圧力の評価には使えない。|Volume et température fixes, débit massique constant par demi-cycle. Pente de Z et pressions supposées. Fluage, chaleur, fuite et pertes exclus. Ne valide ni le site ni les pressions.",
 refs:[["Cavern inventory · Eq. 10",doi("10.3390/app12126081")]]},
 egs:{
 label:"增强型地热|EGS|強化地熱|Géothermie",
 params:["单面面积 A|One face A|片面積 A|Aire par face A","质量流量|Mass flow|質量流量|Débit massique","初始岩温|Initial rock T|初期岩温|T roche initiale","注水温度|Inlet T|注入温度|T injection","导热系数|Conductivity|熱伝導率|Conductivité","体积热容|Heat capacity|体積熱容量|Capacité volumique",days],
 metrics:[[out,"°C"],[power,"MWₜₕ"],["温差损失 10%|10% decline|温度差10%低下|Baisse de 10 %","yr"],[heat,"GWhₜₕ"]],
 x:[time,"yr"],cols:["A","0.5 A","2 A",power,heat],
 views:[[out,"°C",1,2,3],[power,"MWₜₕ",4],[heat,"GWhₜₕ",5]],
 eq:"B = A√(λCᵥ)/(ṁcₚ) · cₚ=4180 J/(kg·K)\nTout = Tc + (Th−Tc) erf(B/√t) · Q̇=ṁcₚ(Tout−Tc)\nt₁₀ = [B/erf⁻¹(0.9)]² · E=∫ Q̇ dt",
 note:"两面半无限岩体导热，初始岩温均匀，注入温度固定。t₁₀ 表示初始温差损失 10% 的时刻。忽略流体滞时、相变、缝间热干扰与泵耗。输出为热量。|Two semi-infinite rock walls, uniform initial temperature and fixed inlet. t₁₀ marks a 10% loss of initial temperature contrast. No transit delay, phase change, fracture interference or pumping losses. Thermal output only.|両面半無限岩体、初期温度一様、入口温度一定。t₁₀ は初期温度差の10%低下。滞留時間、相変化、熱干渉、ポンプ損失を除外。熱出力のみ。|Deux parois semi-infinies, roche initialement uniforme et entrée fixe. t₁₀ marque la perte de 10 % du contraste thermique. Transport instantané, sans changement de phase, interaction ni pompage. Chaleur uniquement.",
 refs:[["GETEM · Subsurface Heat Exchange","https://www1.eere.energy.gov/geothermal/pdfs/getem_revisions.pdf#page=8"],["THM","geosphere.html#thm"]]},
 inverse:{
 label:"AI 地质反演|AI inversion|AI 逆解析|Inversion IA",
 params:["主频|Frequency|卓越周波数|Fréquence","噪声 / 信号 RMS|Noise / RMS|雑音 / RMS|Bruit / RMS","训练剖面数|Training profiles|訓練断面数|Profils d’entraînement","种子|Seed|シード|Graine"],
 metrics:[["AI · Z RMSE","MRayl"],["Tikhonov · Z RMSE","MRayl"],["AI · d RMS","–"],["Tikhonov · d RMS","–"]],
 x:["双程时间|Two-way time|往復時間|Temps double","ms"],cols:["合成真值|True|合成真値|Vérité","AI","Tikhonov","带噪观测|Observed|観測|Observation","AI","Tikhonov","无噪声|Clean|雑音なし|Sans bruit"],
 views:[["声阻抗|Acoustic impedance|音響インピーダンス|Impédance","MRayl",1,2,3],["地震记录|Seismic trace|地震波形|Trace sismique","–",4,5,6,7]],
 eq:"Z₀ = 6 MRayl · rᵢ = (Zᵢ₊₁−Zᵢ)/(Zᵢ₊₁+Zᵢ) · d = W r + ε\nAI: Y = ln(Z/Z₀) · B = (HᵀH + λI)⁻¹HᵀY\nTikhonov: r̂ = (WᵀW + λI)⁻¹Wᵀd · ln(Z/Z₀) ≈ 2Σ r̂ᵢ",
 note:"一维正入射一次反射，已知 Ricker 子波与首层阻抗。用原始道和 64 个固定随机 tanh 特征训练岭回归。两种方法各在 24 个验证剖面选参，32 个独立盲测剖面计分，图示第一个。三组使用同一合成先验。阻抗整体倍增不改变反射系数。|1D primary reflections, known Ricker wavelet and top impedance. Ridge readout on raw traces and 64 fixed random tanh units. Both methods tune on 24 profiles and score on 32 independent blind profiles. Plot shows the first. All splits share a synthetic prior. Scaling all impedances leaves reflectivity unchanged.|一次元垂直入射、既知のリッカー波と上端値。波形と固定した64個のランダム tanh 特徴でリッジ回帰。両手法とも24例で検証、独立32例で評価し第1例を表示。合成事前分布は共通。全体の倍率は識別不能。|Réflexions primaires 1D, ondelette de Ricker et impédance initiale connues. Régression ridge sur la trace et 64 unités tanh aléatoires fixes. Réglage sur 24 profils puis test indépendant sur 32. Premier cas affiché. Même loi synthétique. Échelle absolue non identifiable.",
 refs:[["Huang et al. · Random features","https://www.sciencedirect.com/science/article/pii/S0925231206000385"],["Post-stack inversion","https://pylops.readthedocs.io/en/v2.7.1/tutorials/poststack.html"]]}
 };
})();

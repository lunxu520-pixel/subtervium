"use strict";
(()=>{
  const time=["时间|Time|時間|Temps","d"];
  const cells="网格数|Cells|格子数|Mailles";
  const matrix="基质|Matrix|マトリクス|Matrice";
  const fractures="裂缝|Fractures|亀裂|Fractures";
  const well="井口产出|Produced|生産|Production";
  const transfer="基质供气|Matrix transfer|移動量|Transfert";
  const release="基质解吸|Desorbed|脱着量|Désorption";
  const volume="Sm³/m²";
  const stock="分组分库存|Component stocks|成分別在庫|Stocks par gaz";
  const mass="kg/m²";
  const H2in="注入 H₂|H₂ in|H₂ 圧入|H₂ injecté";
  const H2out="采出 H₂|H₂ out|H₂ 生産|H₂ produit";
  const CH4in="注入 CH₄|CH₄ in|CH₄ 圧入|CH₄ injecté";
  const CH4out="采出 CH₄|CH₄ out|CH₄ 生産|CH₄ produit";
  const N2out="采出 N₂|N₂ out|N₂ 生産|N₂ produit";
  const H2="在库 H₂|H₂ stock|H₂ 在庫|Stock H₂";
  const CH4="在库 CH₄|CH₄ stock|CH₄ 在庫|Stock CH₄";
  const N2="在库 N₂|N₂ stock|N₂ 在庫|Stock N₂";
  globalThis.TransportGuide={
    multiscale:{
      label:"页岩气多尺度|Shale flow|シェールガス流動|Gaz de schiste",
      params:[
        "井底绝压|Bottomhole P|坑底絶対圧|P absolue au fond",
        "裂缝渗透率|Fracture k|亀裂浸透率|k fractures",
        "基质渗透率|Matrix k|基質浸透率|k matrice",
        "裂缝间距 s|Spacing s|亀裂間隔 s|Espacement s",
        "Langmuir Vʟ","生产时长|Duration|生産期間|Durée",cells,
        "每段子步|Steps per interval|区間内ステップ|Pas par intervalle"
      ],
      integers:["cells","steps"],
      metrics:[
        ["累计产气|Gas produced|累積生産量|Gaz produit",volume],
        ["初始气量采出比|Produced fraction|生産割合|Fraction produite","%"],
        [release,volume],["平均压差|Mean pressure gap|平均圧力差|Écart moyen","MPa"]
      ],
      x:time,cols:[matrix,fractures,well,transfer,release,well,transfer],
      views:[
        ["空间平均压力|Mean pressure|空間平均圧力|Pression moyenne","MPa",1,2],
        ["累计气量|Cumulative volumes|累積ガス量|Volumes cumulés",volume,3,4,5],
        ["分段平均流量|Interval mean rate|区間平均流量|Débit moyen par pas","Sm³/(m²·d)",6,7]
      ],
      eq:"γ = pₛZT/Tₛ · Kⱼ = kⱼ/(2μγ) · J = 12 Kₘ(pₘ² − p𝒻²)/s²\n"+
         "Sₘ = φₘ(1−Sw)pₘ/γ + ρᵦ Vʟ pₘ/(Pʟ+pₘ) · S𝒻 = φ𝒻 p𝒻/γ\n"+
         "∂ₜSₘ = −J · ∂ₜS𝒻 = J + K𝒻 ∂ₓₓ(p𝒻²) · p𝒻(0,t) = pw · ∂ₓp𝒻(100,t) = 0\n"+
         "pᵢ = 30 MPa · Pʟ = 6 MPa · ρᵦ = 2.45 t/m³ · φₘ = 0.06 · Sw = 0.30 · φ𝒻 = 0.004\n"+
         "μ = 0.015 cP · Z = 0.9 · T = 333 K · pₛ = 101325 Pa · Tₛ = 288.15 K",
      note:"一维双孔隙甲烷，初压均匀，井端定压、远端封闭。基质局部平衡吸附，经拟稳态窜流向裂缝供气。仅裂缝沿程导流。气量按单位截面积计，解吸量与基质供气不可相加。平均压差为基质减裂缝。初始流量取开井前值。全隐式有限体积，100 个等分的平方时间节点区间，牛顿迭代。忽略滑脱、变物性及应力敏感性。|1D methane, uniform initial pressure, fixed well pressure and sealed far end. Local equilibrium sorption and pseudo-steady exchange. Only fractures conduct along the slab. Volumes per cross section. Desorption overlaps matrix transfer. Gap is mean matrix minus fracture pressure. Initial rates are pre-opening. Implicit finite volumes and Newton iteration, 100 time intervals graded quadratically. No slip, variable properties or stress sensitivity.|一次元メタン二重孔隙。初期圧は一様、坑井は定圧、遠端は閉鎖。平衡吸着、擬定常交換、軸方向は亀裂流のみ。単位断面積当たり。脱着量と移動量は重複。圧力差は基質から亀裂を引く。初期流量は開井前。完全陰解法の有限体積法とニュートン法、時間を二乗分布の100区間に分割。滑り、物性変化、応力依存なし。|Méthane 1D à double porosité. Pression initiale uniforme, puits à pression imposée, extrémité fermée. Sorption locale à l’équilibre et échange pseudo-stationnaire. Seules les fractures conduisent axialement. Volumes par unité de section. Ne pas additionner désorption et transfert. Écart matrice moins fractures. Débits initiaux avant ouverture. Volumes finis implicites, Newton, 100 intervalles quadratiques. Sans glissement, propriétés variables ni effet des contraintes.",
      refs:[["Shale gas · dual porosity","https://doi.org/10.1007/s12182-013-0304-3"],
            ["Transfer · Eqs. 24–25","https://www.sciencedirect.com/science/article/abs/pii/S0920410520306446"]]
    },
    mixture:{
      label:"储氢输运|H₂ transport|水素輸送|Transport H₂",
      params:[
        "孔隙流速 u|Pore velocity u|間隙流速 u|Vitesse interstitielle u",
        "注氢段塞|H₂ slug|H₂ スラグ|Bouchon H₂",
        "初始 N₂|Initial N₂|初期 N₂|N₂ initial",
        "孔隙度|Porosity|空隙率|Porosité",
        "纵向弥散度 α|Dispersivity α|分散長 α|Dispersivité α",
        "有效扩散 Dₘ|Diffusion Dₘ|有効拡散 Dₘ|Diffusion Dₘ",cells
      ],
      integers:["cells"],
      metrics:[
        ["出口达 10% H₂|Outlet at 10% H₂|出口 H₂ 10% 到達|Sortie à 10 % H₂","d"],
        ["出口 H₂ 峰值|Peak H₂|出口 H₂ 最大値|Pic de H₂","mol%"],
        ["氢回收比例|H₂ recovered|水素回収率|H₂ récupéré","%"],
        [H2,mass]
      ],
      x:time,cols:["H₂","CH₄","N₂",H2in,H2out,H2,CH4,N2,CH4in,CH4out,N2out],
      views:[
        ["出口摩尔组成|Outlet composition|出口組成|Composition en sortie","mol%",1,2,3],
        ["氢质量平衡|H₂ balance|水素収支|Bilan H₂",mass,4,5,6],
        [stock,mass,6,7,8],
        ["垫底气累计注采|Cushion gas flows · cumulative|累積クッションガス注採量|Gaz coussin cumulé",mass,9,10,11]
      ],
      eq:"∂ₜyᵢ = −∂ₓFᵢ · Fᵢ = u yᵢ − D ∂ₓyᵢ · D = αu + Dₘ · Σ yᵢ = 1\n"+
         "Fᵢ(0,t) = u yᵢ,ᵢₙ · ∂ₓyᵢ(L,t) = 0 · PV = ut/L · PeΔ = u Δx/D ≤ 2\n"+
         "mᵢ/A = φ Mᵢ P/(RT) ∫₀ᴸ yᵢ dx · L = 100 m · P = 8 MPa · T = 323 K",
      note:"初始孔隙充满 CH₄ 和 N₂，按设定孔隙体积倍数（PV）注纯氢，再注纯甲烷至累计 2 PV。突破按出口首次达 10 mol% H₂ 线性插值，氢回收比例为累计采出除以累计注入。质量按单位截面积计。一维等温理想气，定摩尔密度，三组分共用弥散系数。中心通量有限体积、两级 SSPRK，2DΔt/Δx² ≤ 0.9。忽略浮力、反应、残余水及压力变化。|Pores initially contain CH₄ and N₂. Inject the specified pore volumes (PV) of pure H₂, then CH₄ to 2 PV total. Breakthrough interpolates the first 10 mol% H₂ crossing. Recovery is cumulative H₂ out divided by H₂ in. Mass per cross section. 1D ideal gas at constant molar density, shared dispersion. Centred finite volumes and SSPRK2 with 2DΔt/Δx² ≤ 0.9. Buoyancy, reactions, residual water and pressure changes excluded.|初期は CH₄ と N₂。指定の間隙体積倍数（PV）まで純 H₂、その後 CH₄ を合計 2 PV まで圧入。出口 H₂ が初めて 10 mol% に達する時刻を線形補間。回収率は累積生産量と圧入量の比。単位断面積当たりの質量。一次元理想気体、モル密度一定、共通分散係数。中心差分の有限体積法と SSPRK2、2DΔt/Δx² ≤ 0.9。浮力、反応、残留水、圧力変化なし。|Pores remplis de CH₄ et N₂. Injection de H₂ pur en volumes de pores (PV), puis de CH₄ jusqu’à 2 PV au total. Premier passage à 10 mol% de H₂ par interpolation. Récupération du H₂ produit sur le H₂ injecté. Masses par unité de section. Gaz parfait 1D à densité molaire constante et dispersion commune. Volumes finis centrés et SSPRK2 avec 2DΔt/Δx² ≤ 0,9. Sans gravité, réactions, eau résiduelle ni variation de pression.",
      refs:[["Kobeissi et al. · Dispersion","https://doi.org/10.1016/j.ijhydene.2024.02.151"],
            ["Danckwerts · Boundary fluxes","https://public.websites.umich.edu/~elements/5e/18chap/Fogler_Web_Ch18_final.pdf#page=12"]]
    }
  };
})();

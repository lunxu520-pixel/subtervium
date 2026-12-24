"use strict";
(()=>{
 const obs="观测|Observed|観測|Observé",fit="模型|Model|モデル|Modèle";
 globalThis.GasFitGuide={
   label:"非常规气藏拟合|Shale history|ガス履歴適合|Calage gaz",
   integers:["seed","hold"],
   params:[
     "井端定压|Well pressure|坑井圧力|Pression au puits",
     "缝距 s|Spacing s|亀裂間隔 s|Espacement s",
     "Langmuir Vʟ","有效截面积 A|Flow area A|流路断面積 A|Section A",
     "末尾留出点数|Final test points|末尾評価点数|Points finaux de test",
     "合成噪声种子|Synthetic noise seed|合成ノイズ種|Graine du bruit simulé",
     "近优容差|Fit tolerance|許容幅|Tolérance"
   ],
   metrics:[
     ["裂缝 k𝒻|Fracture k𝒻|亀裂 k𝒻|Fractures k𝒻","µD"],
     ["等效基质 kₘ|Effective matrix kₘ|等価基質 kₘ|Matrice effective kₘ","nD"],
     ["拟合累产 RMSE|Train cumulative RMSE|適合累積 RMSE|RMSE cumul calage","Sm³"],
     ["留出累产 RMSE|Test cumulative RMSE|評価累積 RMSE|RMSE cumul test","Sm³"]
   ],
   x:["生产时间|Production time|生産時間|Temps de production","d"],
   cols:[obs,fit,"近优下沿|Lower bound|下限|Borne basse","近优上沿|Upper bound|上限|Borne haute",obs,fit,
     "观测减模型|Observed − model|観測 − 推定|Observé − modèle","留出|Held out|評価|Test"],
   views:[
     ["累计产气|Cumulative gas|累積ガス|Gaz cumulé","Sm³",1,2],
     ["分段平均产量|Interval mean rate|区間平均流量|Débit moyen par intervalle","Sm³/d",5,6],
     ["累产残差|Cumulative residual|累積残差|Résidu cumulé","Sm³",7],
     ["近优方案包络|Near-fit envelope|準最適解の幅|Enveloppe de calage","Sm³",1,3,4]
   ],
   eq:"γ = pₛZT/Tₛ · Kⱼ = kⱼ/(2μγ) · Gₘ = 12 Kₘ/s² · J = Gₘ(pₘ² − p𝒻²)\n"+
      "Sₘ = φₘ(1−Sw)pₘ/γ + ρᵦVʟpₘ/(Pʟ+pₘ) · S𝒻 = φ𝒻p𝒻/γ\n"+
      "∂ₜSₘ = −J · ∂ₜS𝒻 = K𝒻 ∂ₓₓ(p𝒻²) + J · Q = A K𝒻 ∫ ∂ₓ(p𝒻²)₀ dt\n"+
      "pᵢ = 30 MPa · L = 100 m · Pʟ = 6 MPa · ρᵦ = 2.45 t/m³ · φₘ = 0.06 · Sw = 0.30 · φ𝒻 = 0.004\n"+
      "μ = 0.015 cP · Z = 0.9 · T = 333 K · pₛ = 101325 Pa · Tₛ = 288.15 K\n"+
      "qᵢ = ΔQᵢ/Δtᵢ · E² = Σᵢ Δtᵢ(qᵢ − qᵢ,obs)² / Σᵢ Δtᵢ · E ≤ Eₘᵢₙ(1 + ε/100)\n"+
      "0.5 ≤ k𝒻 ≤ 60 µD · 0.1 ≤ kₘ ≤ 50 nD",
   note:[
     "一维双孔隙模型，初压均匀，井端定压、远端封闭。等温等物性，不含停井、变压、滑脱或应力敏感性。合成算例用 96 格、800 步，在每个 30 天产气增量上叠加 ±2% 均匀扰动。外部记录从投产零点起算，种子只影响合成数据。拟合用 32 格、200 步全隐式有限体积，线性插值累产。仅以拟合段分时段平均流量的加权误差 E 筛选，对数网格 13×13 后局部细化 5 轮。留出段仅评分。近优包络只覆盖已算样本，无概率含义。只能约束 kₘ/s²，单独的基质渗透率取决于指定缝距。适用于教学与假设检验。",
     "1D dual porosity, uniform initial pressure, constant well pressure and sealed far end. Fixed properties. No downtime, varying pressure, slip or stress effects. The synthetic case uses 96 cells, 800 steps and ±2% uniform errors on 30-day volumes. Imported cumulative volumes start at zero on day 0. Seed affects only synthetic data. Fit with 32 cells, 200 implicit finite-volume steps and linear cumulative interpolation. Minimize time-weighted interval rate error E before the test period using a 13×13 log grid and five local refinements. Test only for scoring. The envelope spans sampled near fits, with no probability coverage. Only kₘ/s² enters transfer. Matrix permeability depends on assumed spacing. Educational use.",
     "一次元二重孔隙モデル。初期圧一様、坑井圧一定、遠端閉鎖。定物性で休止・変圧・滑り・応力効果を除外。合成値は96セル、800ステップ、30日増分に±2%の一様誤差。外部累積値は開始時ゼロ。乱数種は合成例のみ。適合は32セル、200ステップの完全陰解有限体積法、累積量を線形補間。訓練区間の時間加重流量誤差 E を13×13対数格子と5回の局所細分で最小化。末尾は評価のみ。準最適解の幅は計算済み候補に限られ、確率の意味はありません。移動項には kₘ/s² だけが入り、基質浸透率は仮定した間隔に依存します。教育用。",
     "Double porosité 1D, pression initiale uniforme, puits à pression imposée et extrémité fermée. Propriétés constantes, sans arrêts, pression variable, glissement ni effet des contraintes. Cas synthétique à 96 mailles, 800 pas, bruit uniforme ±2 % sur les volumes de 30 jours. Le cumul importé part de zéro. La graine concerne seulement la simulation. Calage par volumes finis implicites, 32 mailles, 200 pas et interpolation linéaire des cumuls. Erreur E des débits pondérée par durée, grille logarithmique 13×13 et cinq raffinements avant le test. Le test sert à l’évaluation seule. L’enveloppe des solutions calculées n’est pas probabiliste. Seul kₘ/s² régit le transfert. La perméabilité dépend de l’espacement supposé. Usage pédagogique."
   ].join("|"),
   refs:[["Warren & Root · 1963","https://doi.org/10.2118/426-PA"],
         ["Yao et al. · 2013","https://doi.org/10.1007/s12182-013-0304-3"],
         ["History matching · 2022","https://doi.org/10.3390/en15176372"],
         ["Dual porosity","strata-multiscale.html"]]
 };
})();

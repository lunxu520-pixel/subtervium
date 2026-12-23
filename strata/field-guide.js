"use strict";
(()=>{
 const field="油田|Field|油田|Gisement",b="井数|Wells|坑井数|Puits";
 globalThis.FieldGuide={
   label:"油田实测反演|Field inversion|実績逆解析|Inversion sur site",
   integers:["fieldId","basis","start","hold","tol"],
   choices:{fieldId:["El Dorado","Bemis-Shutts"],basis:["全油田|Whole field|油田全体|Champ entier","按井归一|Per well|坑井当たり|Par puits"]},
   params:[field,"拟合口径|Fit basis|推定単位|Base de calcul","起始年|Start year|開始年|Début","留出时长|Holdout|評価期間|Période test","近优误差容差|Near-fit tolerance|準最適許容幅|Tolérance relative"],
   metrics:[["初始速率 q₀|Initial rate q₀|初期流量 q₀|Débit initial q₀","bbl/yr"],
     ["初始名义递减 D|Nominal decline D|初期減退率 D|Déclin nominal D","%/yr"],["递减指数 b|Exponent b|指数 b|Exposant b","–"],
     ["留出年 RMSE|Test RMSE|評価 RMSE|RMSE test","bbl"]],
   x:["年份|Year|暦年|Année",""],
   cols:["实测|Observed|実績|Observé","Arps","指数基线|Exponential|指数基準|Exponentielle","Arps","指数基线|Exponential|指数基準|Exponentielle",b,"下沿|Minimum|下限|Minimum","上沿|Maximum|上限|Maximum","留出标记|Test indicator|評価フラグ|Indicateur de test"],
   views:[["年产油量|Annual oil|年間産油量|Pétrole annuel","bbl",1,2,3],["实测减预测|Observed − predicted|実績 − 推定|Observé − prédit","bbl",4,5],["近优方案包络|Near-fit envelope|準最適解の幅|Enveloppe des solutions","bbl",1,7,8],[b,"–",6]],
   eq:"q(t) = q₀ (1 + bDt)⁻¹⁄ᵇ · b → 0 ⇒ q₀ exp(−Dt)\nVⱼ = ∫[j,j+1] q(t) dt · J = √mean[(ln Vⱼ − ln Vⱼ,obs)²]\nb = 0, 0.025, …, 1 · 0 ≤ D ≤ 0.5 yr⁻¹ · J ≤ Jₘᵢₙ (1 + ε/100)",
   note:"堪萨斯州两座陆上油田，1996–2025 完整年，数据源更新至 2026 年 8 月。逐年积分 Arps 速率，仅用拟合期最小化对数误差。按井模式以年产量除以当年报告井数，留出期按拟合末年井数折回全场产量。该口径不等于有效生产井日。近优方案给出误差容差内的解集，不能解释为置信区间。措施、增井和停产可能改变递减趋势。产量不能唯一识别渗透率或地下储量。|Two onshore Kansas fields, full years 1996–2025, source through August 2026. Annual Arps integrals are fitted to training data in log space. Per-well mode divides production by reported wells and freezes the last training count for the test period. Counts do not measure active well-days. The envelope reflects a fit tolerance, with no probability coverage. Interventions and downtime may change decline. Production alone cannot identify permeability or reserves.|カンザス州の陸上2油田。2026年8月版の1996–2025年通年値。Arps 式の年間積分を訓練期間だけで対数適合。坑井別は報告数で割り、評価期間は訓練最終年の井数で全体に換算。稼働日数は不明。準最適幅に確率的な意味はありません。増井や停止で傾向は変化し、浸透率や埋蔵量は一意に定まりません。|Deux champs terrestres du Kansas, années 1996–2025, source à août 2026. Intégrales annuelles d’Arps ajustées en logarithmes avant le test. Par puits, le dernier nombre de puits d’apprentissage reste fixe pendant le test. Il ne décrit pas les jours actifs. L’enveloppe est une tolérance sans couverture probabiliste. Arrêts et interventions peuvent changer le déclin. Perméabilité et réserves ne sont pas identifiables.",
   refs:[["El Dorado","https://chasm.kgs.ku.edu/ords/oil.ogf4.IDProdQuery?FieldNumber=1000146901"],["Bemis-Shutts","https://chasm.kgs.ku.edu/ords/oil.ogf4.IDProdQuery?FieldNumber=1000147775"],["Arps · 1945","https://doi.org/10.2118/945228-G"]]
 };
})();
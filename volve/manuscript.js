"use strict";
// Deterministic reports use only the current experiment.
globalThis.JointPaper=(r,l,revision)=>{
 const {joint:j,field:b,p,mesh:m}=r,{result:d,audit:a,approx:s}=b;
 const n=v=>v==null?"—":String(+v.toPrecision(5));
 const end=j.trace.at(-1);
 const draft=l("自动研究初稿 · 未经同行评议|Generated research draft · not peer reviewed|自動研究草稿・未査読|Ébauche automatique · non évaluée");
 const title=l("断层与渗透率联合反演及 Volve 压力历史检验|Joint fault and permeability inversion and a Volve pressure test|断層・浸透率同時推定と Volve 圧力履歴検証|Inversion conjointe et test des pressions de Volve");
 const refs=[
  ["Volve · production data","https://www.equinor.com/energy/volve-data-sharing"],
  ["Volve2OPM · 8c724cf","https://github.com/dabiged/Volve2OPM/tree/8c724cfca4ec44c0a95ed880d7473eefae0a531a/Includes"],
  ["Emerick & Reynolds (2013) · Ensemble smoother with multiple data assimilation","https://www.sciencedirect.com/science/article/pii/S0098300412000994"],
  ["Optimal error bounds for the two point flux approximation finite volume scheme","https://arxiv.org/abs/2405.16985"],
  ["Kernel ridge regression · method reference","https://scikit-learn.org/stable/modules/kernel_ridge.html"],
  ["CC BY-NC-SA 4.0 · Volve","https://lunxu520-pixel.github.io/subtervium/volve/NOTICE.txt"]
 ];
 const sections=[],h=v=>sections.push({h:l(v)}),txt=v=>sections.push({p:v}),tab=(columns,rows)=>sections.push({columns,rows:rows.map(row=>row.map(v=>typeof v==="number"?n(v):v))});
 const test=l("留出|Test|検証|Test"),train=l("训练|Train|訓練|Calage"),base=l("末三个有效月均值|Last 3 valid months|直近3有効月|3 derniers mois valides");
 h("摘要|Abstract|要旨|Résumé");
 txt(l("两项独立实验分别检验合成试井能否识别断层倍率和分区渗透率，以及二维模型能否用已知流量重建留出期实测压力。|Two independent experiments test identification of fault and permeability factors from synthetic well tests and reconstruction of held-out gauge pressures from known rates.|二つの独立実験で合成試験による断層・浸透率の識別と、既知流量による圧力再現を検証した。|Deux expériences distinctes étudient l’identification de la faille et de la perméabilité sur données synthétiques et la reconstitution des pressions à débits connus."));
 txt(`ES-MDA · M = ${n(end.M.mean)} [P10 ${n(end.M.p10)}, P90 ${n(end.M.p90)}]　·　${test} RMSE = ${n(d.test)} MPa　·　${base} = ${n(d.baseline)} MPa.`);
 txt(l(d.test<d.baseline?"本次合并留出误差小于基线。|Pooled test error was below the baseline.|検証誤差は基準より小さかった。|L’erreur groupée est inférieure à la référence.":"本次合并留出误差未优于基线。|Pooled error did not beat the baseline.|検証誤差は改善しなかった。|L’erreur groupée ne bat pas la référence."));
 h("1　数据与方法|1　Data and methods|1　データと手法|1　Données et méthodes");
 txt(l("A · 在 Volve2OPM 局部三维网格上，联合更新 12 个分区的对数渗透率倍率与断层 ln M。固定初始含水饱和度，三组试井各取 12 个压力和一个流量，加入独立高斯噪声。第四组无噪声试井仅作检验。|A · Update 12 zonal log permeability factors and fault ln M on the 3D sector at initial saturation. Each of three tests supplies 12 pressures and one rate with independent Gaussian errors. A fourth noiseless test is reserved.|A · 初期飽和度で12区分の対数浸透率倍率と ln M を更新。3組の圧力12点と流量1点に独立正規誤差。第4組は無雑音検証。|A · Mise à jour de 12 facteurs logarithmiques et de ln M à saturation initiale. Trois essais avec 12 pressions et un débit, bruit gaussien indépendant. Quatrième essai sans bruit réservé."));
 txt(`5×5×3 · F_S_NW × 21 · kᵢ = k₀ᵢ exp(xᵢ), xᵢ ∈ [−1.5,1.5], M ∈ [0.005,1]. Sw = 0.2, Δp = 1 MPa, α = [3,3,3], N = ${p.members}, σp = ${p.noise} MPa, σq = 0.6 m³/d.`);
 txt(l("B · 按 2014-04-01 模型 OPEN 连接中心均值定位五口井。用两注三采日历月均流量为源汇，油水合计，地面到地层体积比假设为 1。只用训练月拟合每口井的压力偏置。有效压力覆盖 ≥90%，开井 ≥25%。|B · Mean OPEN completion centers on 2014-04-01 locate five wells. Two injectors and three producers supply calendar-day rates with oil and water summed and unit volume conversion. Fit offsets on training only. Gauge coverage ≥90%, uptime ≥25%.|B · 2014-04-01 の OPEN 接続重心で5井を配置。圧入2井・生産3井の暦日平均、油水合計、体積比1。圧力偏差は訓練時のみ推定。網羅率90%以上、稼働25%以上。|B · Centres moyens OPEN au 01/04/2014. Deux injecteurs et trois producteurs, débits calendaires huile et eau, conversion unitaire. Décalages par jauge sur le calage seul. Couverture ≥90 %, activité ≥25 %."));
 txt(`${train} 201404–${d.series[b.split-1].m} · ${test} ${d.series[b.split].m}–201603. Voronoi · N = ${m.points.length} · TPFA · 2200 × 1800 m. Cᵢ Δpᵢ/Δt + Σ Tᵢⱼ(pᵢ−pⱼ) = qᵢ. C = A h φ cₜ, h = 40 m, φ = 0.20, cₜ = 0.0015 MPa⁻¹, μ = 1 cP.`);
 txt(l("单相微可压缩，初始和外边界压差为零，每月四步后向欧拉取步末平均。按 E = 435550 m 两侧生成点分区，跨区面乘 M₂。假设界面与 A 的断层无对应关系。|Single phase, slightly compressible. Initial and boundary perturbations zero. Average four backward Euler endpoints per month. Sites split at E = 435550 m. Cross-zone multiplier M₂ is unrelated to fault A.|単相弱圧縮、初期・境界変動ゼロ。月4回後退オイラー終値平均。E=435550 m で分割、境界面倍率 M₂ は A と無関係。|Monophasique peu compressible. Perturbations initiales et aux limites nulles. Moyenne de quatre fins de pas Euler implicites par mois. Séparation à E=435550 m, M₂ indépendant de A."));
 h("2　反演结果|2　Inverse results|2　逆解析結果|2　Résultats inverses");
 tab(["ES-MDA","RMS/σ","RMSE ln k","M","P10","P90"],j.trace.map(v=>[v.pass,v.fit,v.kError,v.M.mean,v.M.p10,v.M.p90]));
 txt(`M* = ${p.factor} · ${test} RMSE p (kPa) ${n(j.start.kPa)} → ${n(j.end.kPa)} · Δq abs (m³/d) ${n(j.start.rate)} → ${n(j.end.rate)}.`);
 tab(["Zone","x*","E[x]","P10","P90","ρ(x, ln M)"],j.corr.map((v,i)=>[i+1,j.truth[i],end.stats[i].mean,end.stats[i].p10,end.stats[i].p90,v]));
 h("3　历史回放与敏感性|3　Replay and sensitivity|3　履歴と感度|3　Rejeu et sensibilité");
 txt(`kW = ${n(b.param[0])} mD · kE = ${n(b.param[1])} mD · M₂ = ${n(b.param[2])}. max |Σq − storage − outflow| = ${n(d.maxImbalance)} m³/d.`);
 tab(["RMSE · MPa",test,base,"offset · MPa"],d.wells.map((v,j)=>[["F-14","F-15 D"][j],...v,d.offsets[j]]));
 tab(["N / steps",train+" (MPa)",test+" (MPa)"],[[p.cells+" / 4",d.error,d.test],[p.cells+" / 8",b.fine.error,b.fine.test],[b.meshCheck.cells+" / 4",b.meshCheck.error,b.meshCheck.test],["M₂ = 1",b.open.error,b.open.test],["350 mD · M₂ = 1",b.ref.error,b.ref.test]]);
 h("4　代理模型与复核|4　Surrogate audit|4　代理モデル検証|4　Contrôle du modèle de substitution");
 txt(l("在对数参数空间用 Halton 序列生成互不重叠的训练、检查及候选点。高斯核岭回归拟合训练误差的自然对数。排名前 12 的候选由求解器复核。独立检查集和完整扫描不参与选参。|Disjoint Halton sets support training, validation and ranking in log parameter space. Gaussian kernel ridge regression approximates log training RMSE. The solver rechecks the top 12. Validation labels and full sweep are excluded from selection.|対数空間の異なる Halton 点群を使用。ガウス核リッジで訓練 RMSE の対数を推定し上位12件を再計算。検証・全探索は選択に不使用。|Séquences de Halton disjointes dans l’espace logarithmique. Régression ridge à noyau gaussien sur le logarithme de la RMSE. Recalcul des 12 premiers. Validation et balayage complet exclus de la sélection."));
 txt(`kW, kE ∈ [40,2000] mD · M₂ ∈ [0.02,1] · ℓ = 0.42 · λ = 10⁻⁵ · N = ${p.samples} + 24 / ${p.pool}. RMSE (24) = ${n(s.error)} MPa. ${n(s.totalMs)} ms ${a?"/ "+n(a.ms)+" ms · "+n(a.ms/s.totalMs)+"× · ΔRMSE = "+n(a.regret)+" MPa":"· "+l("未全扫|No sweep|全探索なし|Sans balayage")}.`);
 h("5　讨论与局限|5　Discussion and limits|5　考察と制約|5　Discussion et limites");
 const wins=d.wells.filter(([x,y])=>x<y).length;
 const span=b.profile.map(v=>v.train);
 txt(`${l("留出期优于近期均值的井数|Wells beating the recent mean|直近平均を改善した坑井|Puits meilleurs que la moyenne récente")}　${wins}/2. ${l("相对均质对照的留出误差降幅|Test error reduction vs homogeneous case|均質基準からの検証誤差低減|Réduction de l’erreur face au cas homogène")}　${n(100*(b.ref.test-d.test)/b.ref.test)}%.`);
 txt(`${l("固定两区渗透率，改变 M₂ 时训练误差的极差|Range of training RMSE across M₂ at fixed permeability|浸透率固定時の M₂ による訓練誤差幅|Étendue de la RMSE pour M₂ à perméabilité fixe")}　${n(Math.max(...span)-Math.min(...span))} MPa. ${l("该扫描只用于敏感性诊断，不能唯一定位现场断层。|Sensitivity alone cannot identify a field fault.|感度のみで実断層を特定できない。|Cette sensibilité ne suffit pas à identifier une faille réelle.")}`);
 tab(["M₂",train+" (MPa)",test+" (MPa)"],b.profile.map(v=>[v.M,v.train,v.test]));
 txt(l("同一离散模型产生并反演合成观测，可能高估可辨识性。集合分位数未经校准。历史回放依赖同期流量，仪表与网格压力存在差异，忽略井筒、其他井和多相效应。留出检验不证明未来预测能力。计时仅对应本机此次筛选。|Shared synthetic physics can overstate identifiability. Quantiles are uncalibrated. Replay requires concurrent rates. Gauges differ from cell pressure. Wellbores, other wells and multiphase effects are omitted. Holdout does not establish future skill. Timings apply to this screening run only.|同じ合成モデルのため識別性を過大評価し得る。分位点は未校正。既知流量が必要。測定圧と格子圧は異なり、坑内流動、他井、多相効果を省略。将来予測を保証しない。計時は今回のみ。|La physique commune peut surestimer l’identifiabilité. Quantiles non calibrés. Débits contemporains requis. Pressions des jauges et mailles différentes. Puits, autres débits et phases omis. Aucune garantie prédictive. Temps locaux uniquement."));
 h("6　复算与文献|6　Reproduction and references|6　再現と文献|6　Reproduction et références");
 txt("Subtervium · "+JSON.stringify(p));txt("Worker SHA-256 · "+revision);
 const esc=s=>String(s).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");
 const html=`<small>SUBTERVIUM　/　${draft}</small><h1>${title}</h1>`+sections.map(z=>z.h?`<h2>${z.h}</h2>`:z.p?`<p>${esc(z.p)}</p>`:`<div class="svr-scroll"><table>${[z.columns,...z.rows].map(row=>`<tr>${row.map(v=>`<td>${esc(v)}</td>`).join("")}</tr>`).join("")}</table></div>`).join("")+refs.map(([label,url])=>`<p><a href="${url}">${label}</a></p>`).join("");
 const md=["# "+title,draft,...sections.map(z=>z.h?"## "+z.h:z.p||[z.columns,z.columns.map(()=>"---"),...z.rows].map(a=>"| "+a.join(" | ")+" |").join("\n")),refs.map(([k,u])=>"- ["+k+"]("+u+")").join("\n")].join("\n\n");
 return {title,md,html};
};
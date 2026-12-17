"use strict";
(()=>{
 const host=document.getElementById("svs");
 if(!host)return;
 const B=StudyBuild,lang=document.documentElement.lang.slice(0,2),i=["zh","en","ja","fr"].indexOf(lang);
 const L=s=>s.split("|")[i]||s.split("|")[1]||s;
 const esc=x=>String(x).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
 const id=k=>document.getElementById("ss-"+k);
 const f=v=>v==null?"—":typeof v!=="number"?String(v):Math.abs(v)>0&&Math.abs(v)<.001?v.toExponential(3):String(+v.toPrecision(5));
 const btn=(k,v,main=false)=>`<button type="button" id="ss-${k}" class="${main?"svr-primary":""}">${L(v)}</button>`;
 const options=a=>a.map(([key,title])=>`<option value="${key}">${L(title)}</option>`).join("");
 const select=(k,v,a)=>`<label>${L(v)}<select name="${k}" id="ss-${k}">${options(a)}</select></label>`;
 const num=(k,v,lo,hi,s="any")=>`<label title="${lo} – ${hi}">${L(v)}<input name="${k}" id="ss-${k}" type="number" required min="${lo}" max="${hi}" step="${s}"></label>`;
 const table=(heads,rows)=>`<div class="svr-scroll"><table><thead><tr>${heads.map(h=>`<th>${esc(h)}</th>`).join("")}</tr></thead><tbody>${rows.map(a=>`<tr>${a.map(v=>`<td>${esc(f(v))}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
 const kinds={field:"油田历史拟合|Field history|生産履歴|Calage de production",flood:"三维油水两相流|3D oil–water flow|三次元油水流動|Écoulement 3D",bayes:"连续贝叶斯反演|Continuous inversion|連続ベイズ逆解析|Inversion continue"};
 const tags={field:"公开月报 · FactPages|Public records · FactPages|公開月報 · FactPages|Données publiques · FactPages",flood:"合成储层 · 水驱|Synthetic waterflood|合成水攻法|Injection synthétique",bayes:"合成压力 · 代理模型|Synthetic pressure · surrogate|合成圧力・代理モデル|Pression synthétique · modèle réduit"};
 const names={fit:"后验均值|Posterior mean|事後平均|Moyenne a posteriori",arps:"Arps · LS",flat:"末 12 月均值|Last 12M mean|直近12か月平均|Moyenne 12 mois",obs:"观测|Observed|観測|Mesure",oil:"累计产油|Oil produced|累積油量|Pétrole cumulé",water:"累计产水|Water produced|累積水量|Eau cumulée",coarse:"产油 · 粗步长|Oil · coarse|油量・粗刻み|Pétrole · pas large",cut:"含水率|Water cut|含水率|Fraction d’eau",rf:"采收率|Recovery|回収率|Récupération",qo:"日产油|Oil rate|油量|Débit d’huile",qw:"日产水|Water rate|水量|Débit d’eau"};
 const axis={field:"Sm³/d",flood:"m³",bayes:"Δp · kPa"};
 const modelName=s=>L(names[s]||s);
 const modeFromUrl=()=>Object.hasOwn(kinds,location.hash.slice(1))?location.hash.slice(1):"field";
 const key="svs:v1:",title=k=>L(kinds[k]);
 const date=x=>String(x).slice(0,4)+"-"+String(x).slice(4);
 const download=(filename,text,type="text/plain")=>{
   const el=document.createElement("a");el.href=URL.createObjectURL(new Blob([text],{type:type+";charset=utf-8"}));
   el.download="Subtervium-"+kind+"-"+filename;el.click();setTimeout(()=>URL.revokeObjectURL(el.href),3000);
 };
 function read(k,alt){try{return JSON.parse(localStorage.getItem(k))??alt}catch{return alt}}
 function csv(filename,rows){
   const out=rows.map(a=>a.map(x=>'"'+String(x??"").replaceAll('"','""')+'"').join(",")).join("\r\n");
   download(filename+".csv","\ufeff"+out,"text/csv");
 }
 let kind,inputs,active=null,worker=null,play=null,token=0;
 const colors=["#127e80","#2563eb","#c1690e","#8654cc"];
 const visible=()=>kind==="field"?["obs","fit","arps","flat"]:kind==="bayes"?["obs","fit"]:["oil","water","coarse"];
 const stamp=r=>r.month?date(r.month):r.hour!=null?r.hour+" h":f(r.day)+" d";
 function chart(rows,series,unit,showRange=true){
   const band=showRange&&rows[0].lo!=null;
   const values=rows.flatMap(r=>[...series,...(band?["lo","hi"]:[])].map(k=>r[k])).filter(Number.isFinite);
   const lo=Math.min(...values,0),hi=Math.max(...values,0),upper=hi===lo?lo+1:hi;
   const t=r=>r.hour??r.day;
   const x=j=>78+648*(rows[0].month?j/(rows.length-1):(t(rows[j])-t(rows[0]))/(t(rows.at(-1))-t(rows[0])));
   const y=v=>248-205*(v-lo)/(upper-lo);
   const line=k=>rows.flatMap((r,j)=>r[k]==null||(k==="flat"&&!r.test)?[]:[x(j).toFixed(2)+","+y(r[k]).toFixed(2)]);
   const split=rows.findIndex(r=>r.test);
   const ticks=rows.length<6?rows.map((_,j)=>j):[0,1,2,3,4].map(j=>Math.round((rows.length-1)*j/4));
   return `<svg viewBox="0 0 780 290" role="img" aria-label="${unit}" class="ss-graph"><g font-size="13" fill="currentColor">
   <text x="8" y="23">${unit}</text>
   ${split>0?`<rect x="${x(split)}" y="35" width="${726-x(split)}" height="213" fill="#14b8a6" opacity=".08"/><path d="M${x(split)} 35V248" stroke="currentColor" stroke-dasharray="4 4"/><text x="${x(split)}" y="23" text-anchor="middle">${L("留出|Test|検証|Test")}</text>`:""}
   ${[0,1,2,3,4].map(j=>`<path d="M78 ${248-j*51.25}h648" stroke="currentColor" opacity=".16"/><text x="70" y="${252-j*51.25}" text-anchor="end">${f(lo+(upper-lo)*j/4)}</text>`).join("")}
   ${ticks.map(j=>`<text x="${x(j)}" y="273" text-anchor="middle">${stamp(rows[j])}</text>`).join("")}</g>
   ${band?`<polygon points="${line("hi").concat(line("lo").reverse()).join(" ")}" fill="#4384db" opacity=".19"/>`:""}
   ${series.map((k,i)=>`<polyline points="${line(k).join(" ")}" stroke="${colors[i]}" stroke-width="2.4" fill="none" ${i>1?'stroke-dasharray="6 4"':""}/>`).join("")}
   ${rows.map((r,j)=>`<circle cx="${x(j)}" cy="${y(r[series[0]]??lo)}" r="${r[series[0]]==null?0:rows.length>50?2.3:4}" fill="${colors[0]}"><title>${stamp(r)} · ${f(r[series[0]])}</title></circle>`).join("")}
   </svg><div class="ss-legend">${series.map((k,i)=>`<span><i style="background:${colors[i]}"></i>${modelName(k)}</span>`).join("")}${band?" · "+L("95% 模型均值区间|95% latent interval|95%潜在区間|Intervalle latent à 95 %"):""}</div>`;
 }
 function scatter(mc){
   const draws=mc.chains.flat(),ranges=mc.stats.slice(0,2).map((_,i)=>{
     const v=draws.map(x=>x[i]);return [Math.min(...v),Math.max(...v)];
   });
   const pos=(x,i)=>(x[i]-ranges[i][0])/(ranges[i][1]-ranges[i][0]||1);
   return `<svg class="ss-graph" viewBox="0 0 530 240" role="img" aria-label="MCMC"><path stroke="currentColor" opacity=".45" fill="none" d="M82 20V202H510"/>
   <g fill="currentColor" font-size="13"><text x="8" y="14">${mc.stats[1].name}</text><text x="266" y="231">${mc.stats[0].name}</text>
   <text x="78" y="225">${f(ranges[0][0])}</text><text x="510" y="225" text-anchor="end">${f(ranges[0][1])}</text>
   <text x="6" y="34">${f(ranges[1][1])}</text><text x="6" y="202">${f(ranges[1][0])}</text></g>
   ${mc.chains.map((chain,j)=>`<g fill="${colors[j]}" opacity=".48">${chain.filter((_,i)=>i%Math.ceil(chain.length/350)===0).map(v=>`<circle cx="${(82+428*pos(v,0)).toFixed(2)}" cy="${(202-180*pos(v,1)).toFixed(2)}" r="2.1"/>`).join("")}</g>`).join("")}</svg>`;
 }
 const refs={
   arps:["Arps (1945) · Analysis of Decline Curves","https://doi.org/10.2118/945228-G"],
   atlas:["Norwegian Offshore Directorate · FactPages · Net oil · NLOD 2.0","https://factpages.sodir.no/en/field/tableview/production/saleable/monthly"],
   impes:["Reservoir Simulation · SIAM","https://epubs.siam.org/doi/10.1137/1.9780898717075"],
   slice:["Neal (2003) · Slice sampling","https://people.stat.sc.edu/hansont/stat740/Neal2003.pdf"],
   diag:["MCMC diagnostics · Posterior analysis","https://mc-stan.org/docs/reference-manual/analysis.html"]
 };
 function content(study){
   const {kind:k,p,r,created}=study,mc=r.mc;
   const texts=[],tables=[];
   const add=(s,t)=>texts.push([L(s),t]);
   const tab=(s,h,a)=>tables.push([L(s),h,a]);
   const test="验证|Validation|検証|Validation",method="方法|Method|方法|Méthode",limitations="适用范围|Limitations|限界|Limites";
   const base=L("来源与假设|Origin & assumptions|出所と仮定|Source et hypothèses");
   const question={
     field:"历史产量的递减趋势能否比训练末 12 个月均值更准确地预测留出期？|Can a decline model outperform the final 12 training months’ mean on unseen production?|未使用期間で減退モデルは学習末尾12か月平均より良いか。|Le déclin prédit-il mieux la période test que la moyenne des 12 derniers mois d’apprentissage ?",
     flood:"保持井控条件不变，最大步长减半对累计产油和两相守恒有何影响？|At fixed well controls, how does halving the time cap affect cumulative oil and balance?|坑井条件を固定し、最大刻み半減の累積油量と収支への影響を調べる。|À conditions de puits fixes, quel est l’effet du demi-pas maximal sur la production cumulée et les bilans ?",
     bayes:"给定局部观测，目标区的渗透率与孔隙度能约束到什么范围？能否预测 B 点压降？|How tightly are k and φ constrained and how well is B predicted?|局所観測で k と φ はどこまで制約され、B を予測できるか。|Quelle précision pour k et φ et quelle erreur de prédiction en B ?"
   };
   add("研究问题|Research question|研究課題|Question de recherche",L(question[k]));
   if(k==="field"){
     const [fit,ls,flat]=r.compare;
     add(base,p.field+" · "+date(r.rows[0].month)+" – "+date(r.rows.at(-1).month)+" · "+L("训练 / 留出（月）|Train / test (months)|学習 / 検証（月）|Apprentissage / test (mois)")+" "+r.train+" / "+p.hold+" · "+L("历史月报。净油量按日历天数折算，保留负记录。|Monthly public net oil divided by calendar days. Signed records retained.|純油量を暦日で換算。負値は保持。|Pétrole mensuel net divisé par jours calendaires. Signes conservés.")+" "+r.negative.map(date).join(", "));
     add(method,"q(t) = qᵢ(1+bDt)^(−1/b) · "+L("按月积分，b = 0 取指数极限。仅训练期拟合。|Monthly integration, exponential limit at b = 0. Training only.|月積分。b = 0 は指数関数。学習期間のみ。|Intégration mensuelle, limite exponentielle à b = 0. Calage sur apprentissage.")+
       " qᵢ ~ U(0, 30000) Sm³/d · D ~ U(0, "+p.maxD+") yr⁻¹ · b ~ U(0,1) · σ = "+p.sigma+" Sm³/d. "+
       L(p.start===0?"按留出前 12 个月的最小验证误差选起始年。|Start selected by the 12-month validation block before test.|テスト直前の12か月で開始年を選択。|Début choisi sur les 12 mois précédant le test.":"起始年手动指定。|Fixed start.|開始年固定。|Début imposé."));
     add(test,"RMSE · "+date(r.rows[r.train].month)+" – "+date(r.rows.at(-1).month)+" · "+f(fit.rmse)+" vs "+f(flat.rmse)+" Sm³/d · "+L(fit.rmse<flat.rmse?"后验均值的留出误差低于基线。|Posterior mean beats the baseline on this split.|この分割で事後平均の誤差は基準未満。|La moyenne a posteriori bat la référence.":"后验均值的留出误差未低于基线。|Posterior mean does not beat the baseline on this split.|事後平均の誤差は基準以上。|La moyenne a posteriori ne bat pas la référence."));
     add(limitations,L("全田净油量包含停产、调整及作业影响。递减拟合不能识别地质参数。阴影为模型平均日产量的后验区间，未包含未来测量噪声。|Field totals include outages and adjustments. Decline parameters cannot identify geology. The band excludes future observation noise.|操業と補正を含む。地質推定不可。帯は観測ノイズを含まない。|Arrêts et corrections inclus. La géologie reste inconnue. Bande hors bruit futur."));
     add("预测偏差|Forecast bias|予測偏差|Biais de prévision",L("后验均值累计预测量减实测量|Posterior cumulative forecast minus observed|事後平均の累積予測量と実測量の差|Prévision cumulée a posteriori moins observation")+" = "+f(fit.bias)+" Sm³ · ΔRMSE = "+f(fit.rmse-flat.rmse)+" Sm³/d "+L("（相对末 12 月均值）。假设各月误差独立且同方差，未建模作业变化。|(relative to 12M). Independent equal-variance errors. No operational covariates.|（12か月平均比）。独立等分散、操業変化は未考慮。|(référence 12 mois). Erreurs indépendantes et homoscédastiques, hors changements opérationnels."));
     tab(test,["Model","RMSE · Sm³/d","MAE · Sm³/d","Σ(pred−obs) · Sm³"],r.compare.map(v=>[modelName(v.id),v.rmse,v.mae,v.bias]));
     tab("内部验证|Inner validation|内部検証|Validation interne",["Start","12M RMSE · Sm³/d"],r.windows.map(v=>[v.start,v.rmse]));
     tab("最小二乘|Least squares|最小二乗法|Moindres carrés",["qᵢ · Sm³/d","D · yr⁻¹","b","RMSE · train"],[[r.leastSquares.qi,r.leastSquares.D,r.leastSquares.b,r.leastSquares.error]]);
   }else if(k==="flood"){
     const a=r.fine;
     add(base,"13 × 9 × 5 · 40 × 40 × 10 m · "+L("合成分区，封闭边界，初始 13 MPa，初始含水饱和度 0.2。|Synthetic sector, sealed boundaries, initial 13 MPa, Sw = 0.2.|合成領域、閉境界、初期13 MPa、Sw = 0.2。|Secteur synthétique fermé, 13 MPa et Sw = 0,2 initialement.")+" W → P · I ("+r.I.map(x=>x+1)+") · P ("+r.P.map(x=>x+1)+")");
     add(method,"IMPES · Sₑ = clamp((Sw − 0.2)/0.6, 0, 1) · krw = Sₑ² · kro = (1 − Sₑ)² · fw = λw / (λo + λw) · μw = 0.7 mPa·s · μo = "+p.mu+" mPa·s · cₜ = 0.0013 MPa⁻¹ · Qᵢ = "+p.rate+" m³/d · BHP = "+p.bhp+" MPa.");
     add(test,L("细步长累计产油|Fine-step cumulative oil|細刻み累積油量|Pétrole cumulé au pas fin")+" "+f(a.oil)+" m³ · RF "+f(a.rf)+"% · "+L("首次含水率 ≥1%|First water cut ≥1%|初回含水率 ≥1%|Première fraction d’eau ≥1%")+" "+(a.bt==null?L("未达到|Not reached|未到達|Non atteint"):f(a.bt)+" d")+" · max |ΔNp| "+f(r.maxDtDifference)+" m³ · ΔVo "+f(r.oilError)+" m³ · ΔVw "+f(r.waterError)+" m³.");
     add(limitations,L("隐式压力、显式迎风输运，自适应步长。无重力、气相和毛管压。两次最大步长对照不证明空间或时间收敛。注入井不设压力上限。仅教学。|Implicit pressure, explicit upwind transport, adaptive steps. No gravity, gas or capillarity. Two time caps do not establish convergence. Uncapped injector pressure. Educational only.|圧力陰解法、上流陽解法。重力、ガス、毛管圧を無視。二つの刻みは収束証明ではない。圧入圧上限なし。教育用。|Pression implicite et transport explicite amont. Sans gravité, gaz ni capillarité. Deux pas ne prouvent pas la convergence. Pression d’injection non plafonnée. Pédagogique.")+" "+L("输出时刻的最大注入压力|Max sampled injection pressure|記録時の最大圧入圧|Pression maximale aux sorties")+" "+f(r.maxInjectorBhp)+" MPa.");
     const [minSw,maxSw]=swRange(r);
     add("饱和度核查|Saturation check|飽和度確認|Contrôle de saturation","Sw ∈ ["+f(minSw)+", "+f(maxSw)+"] · "+L("按保存帧统计。储集体积随压力变化，Sw 可越过相渗端点 0.2 和 0.8。仅相对渗透率使用截断值，守恒核算和图表保留原值。|Saved frames. Storage varies with pressure. Sw can cross the mobility endpoints 0.2 and 0.8. Only relative permeability is clipped. Balances and plots use raw Sw.|保存時点。貯留体積の変化で端点を超え得る。比浸透率のみ制限し、収支と図は元の値。|Aux instants enregistrés. Le stockage variable peut déplacer Sw au-delà des seuils. Seule la perméabilité relative est bornée. Bilans et figures utilisent Sw brut."));
     add("步长检验|Time-step check|時間刻み検証|Contrôle du pas","Np(Δt/2) − Np(Δt) = "+f(a.oil-r.coarse.oil)+" m³ · max ‖r‖₂ = "+f(a.residual)+" · ΔVo = Vo(t) − Vo(0) + Np · ΔVw = Vw(t) − Vw(0) − Wi + Wp.");
     tab(test,["Δt max · d","Np · m³","Wp · m³","Wi · m³","RF %","Steps","Rejected","max |ΔV|/PV"],[r.coarse,a].map((v,i)=>[p.dt/(1+i),v.oil,v.water,v.injected,v.rf,v.steps,v.rejected,v.balance]));
   }else{
     add(base,L("合成实验。固定背景，估计最后一区的 k 和 φ。A 点参与拟合，B 点仅供验证。|Synthetic experiment. Infer k and φ in the last zone. Fit A, withhold B.|合成実験。最終領域を推定し、Bは検証のみ。|Synthèse. Dernière zone estimée avec A. B réservé au test.")+" k* = "+r.truth[0]+" mD · φ* = "+r.truth[1]);
     add(method,"log₂ k ~ U(log₂ 10, log₂ 640) · φ ~ U(0.06,0.30) · σp = "+p.model.noise+" kPa · "+(p.log?"σφ = "+p.model.logNoise:"A only")+" · "+L("49 组有限体积响应，在 log₂ k 与 φ 坐标双线性插值。|49 finite-volume responses, bilinear interpolation in log₂ k and φ.|49組の有限体積応答を log₂ k とφで双線形補間。|49 réponses par volumes finis, interpolation bilinéaire en log₂ k et φ."));
     add("压力模型|Pressure model|圧力モデル|Modèle de pression","φ cₜ ∂Δp/∂t − ∇·(k/μ ∇Δp) = Q/V · "+L("仅抽采单元含源项。初始压降为零，外边界无流。|Source in withdrawal cell only. Zero initial drawdown and sealed faces.|採取セルのみ源項。初期圧降ゼロ、閉境界。|Source dans la maille de soutirage. Rabattement initial nul, bords fermés.")+" 25 × 11 × 18 · 40 × 40 × 10 m · cₜ = 1.4 × 10⁻⁹ Pa⁻¹ · μ = 1 mPa·s · Δt = "+p.model.step+" h · Q = "+p.model.rate+" m³/d.");
     add("后验区间|Posterior intervals|事後区間|Intervalles a posteriori",mc.stats.map(v=>v.name+" · P50 "+f(v.interval[1])+" · 95% ["+f(v.interval[0])+", "+f(v.interval[2])+"]").join(" / "));
     add(test,"B · RMSE "+f(r.rmse)+" kPa · "+L("后验中位数组合及两组内部点使用原求解器直接复核。|Direct solves at the marginal medians and two interior probes.|中央値と内部2点で再計算。|Calcul direct aux médianes et en deux points intérieurs."));
     add(limitations,L("后验基于插值响应。区间不包含几何误差与模型偏差。对照使用无附加噪声的合成观测。|Posterior uses interpolated responses. No geometry or model error in intervals. Synthetic observations have no added noise.|補間応答に基づく。区間に形状・モデル誤差を含まず、観測に雑音を加えていない。|Réponses interpolées, hors erreurs de géométrie et de modèle. Observations synthétiques sans bruit ajouté."));
     tab(test,["k · mD","φ","A RMSE · kPa","B RMSE · kPa","max ‖r‖/‖b‖"],r.validation.map(v=>[v.k,v.phi,v.A,v.B,v.maxResidual]));
   }
   if(mc){
     add("采样诊断|Sampling diagnostics|サンプリング診断|Diagnostic MCMC","4 × "+mc.count+" · warm-up "+mc.burn+" / chain · seed "+mc.seed+" · log L = −½ Σ [(y−ŷ)/σ]² · ρ₁₂ = "+f(mc.correlation)+" · "+L("随机方向与坐标切片采样。经典分链 R̂ ≤ 1.05、批均值近似 ESS ≥ 100 为筛查条件，不保证收敛。|Directional and coordinate slice sampling. Classical split R̂ ≤ 1.05 and batch ESS ≥ 100 are screening rules only.|方向・座標スライス。分割 R̂ ≤ 1.05 とバッチ ESS ≥ 100 は目安。|Échantillonnage par tranches. R̂ scindé ≤ 1,05 et ESS par lots ≥ 100 restent indicatifs."));
     tab("边际后验|Marginal posteriors|周辺事後分布|Lois marginales",["θ","E[θ]","2.5%","50%","97.5%","R̂","ESS ≈"],mc.stats.map(v=>[v.name,v.mean,...v.interval,v.rhat,v.ess]));
   }
   const warnings=[];
   if(mc&&!mc.pass)warnings.push(L("采样诊断未全部通过，建议增加采样量并更换种子复查。|Sampling diagnostics flagged. Increase draws and repeat with a different seed.|診断未達。標本を増やし別シードで確認。|Diagnostic insuffisant. Augmentez les tirages et changez la graine."));
   if(r.outside)warnings.push(L("真值在先验范围外|Truth outside prior support|真値が事前範囲外|Vérité hors du domaine a priori"));
   if(r.interpolationWarning)warnings.push(L("插值核查误差大于观测 σ|Interpolation error exceeds σ|補間誤差がσ超過|Erreur d’interpolation supérieure à σ"));
   if(k==="bayes"&&!p.model.rate)warnings.push(L("无抽采压力信号，k 不可识别|Zero withdrawal. k is unidentifiable.|圧力信号なし。k は推定不可。|Aucun signal. k non identifiable."));
   return {texts,tables,warnings,links:(k==="field"?["atlas","arps","slice","diag"]:k==="bayes"?["impes","slice","diag"]:["impes"]).map(k=>refs[k])};
 }

 const reportTitle="研究报告|Research report|研究報告|Rapport de recherche";
 const params="复算参数|Reproduction inputs|再計算条件|Paramètres de reproduction";
 const results="计算记录|Numerical results|計算結果|Résultats numériques";
 const refsTitle="参考资料|References|参考文献|Références";
 const info=s=>[s.created,"SHA-256 "+B.studyHash,L(tags[s.kind])].join(" · ");
 const raw=s=>JSON.stringify({kind:s.kind,p:s.p,revision:B.studyHash},null,2);
 const dataRows=rows=>[Object.keys(rows[0]),...rows.map(r=>Object.values(r))];
 function report(s,md=false){
   const {texts,tables,warnings,links}=content(s);
   const {r,kind:k}=s;
   const h=title(k)+(s.p.field?" · "+s.p.field:"");
   if(md){
     const grid=([name,heads,rows])=>"### "+name+"\n\n"+[heads,heads.map(()=>"---"),...rows].map(a=>"| "+a.map(v=>f(v).replaceAll("|","\\|")).join(" | ")+" |").join("\n");
     return ["# Subtervium · "+h,info(s),...warnings.map(v=>"> "+v),...texts.map(([label,v])=>"## "+label+"\n\n"+v),...tables.map(grid),grid([L(results),Object.keys(r.rows[0]),r.rows.map(Object.values)]),"## "+L(refsTitle),links.map(([t,u])=>"- ["+t+"]("+u+")").join("\n"),"## "+L(params),"~~~json\n"+raw(s)+"\n~~~"].join("\n\n");
   }
   return `<h2>Subtervium · ${esc(h)}</h2><p class="ss-meta">${esc(info(s))}</p>
   ${warnings.map(v=>`<p class="ss-warn">${v}</p>`).join("")}
   ${texts.map(([label,v])=>`<h3>${label}</h3><p>${esc(v)}</p>`).join("")}
   ${tables.map(([name,heads,rows])=>`<h3>${name}</h3>${table(heads,rows)}`).join("")}
   <h3>${L(refsTitle)}</h3>${links.map(([t,u])=>`<div><a href="${u}" target="_blank" rel="noopener">${t}</a></div>`).join("")}
   <details><summary>${L(results)}</summary>${table(...[Object.keys(r.rows[0]),r.rows.map(Object.values)])}</details>
   <details><summary>${L(params)}</summary><pre>${esc(raw(s))}</pre></details>`;
 }
 function documentReport(s){
   const figures=chart(s.r.rows,visible(),axis[kind])+(s.r.mc?scatter(s.r.mc):
     `<figure><img alt="3D" src="${id("volume").toDataURL()}"><figcaption>${esc(id("caption").textContent)}</figcaption></figure>`);
   return `<!doctype html><html lang="${lang}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Subtervium · ${title(kind)}</title>
   <style>body{font:15px/1.6 system-ui;color:#172940;max-width:860px;margin:auto;padding:4%;overflow-wrap:anywhere}h2{border-top:4px solid #13797f;padding-top:1em}h3{margin:20px 0 4px;color:#127478}p{margin:4px 0}a{color:#2563eb}svg,img{max-width:100%;display:block;margin:auto}svg:nth-of-type(2){width:65%}svg{width:100%}table{font:12px monospace;width:100%;text-align:right;border-collapse:collapse}th,td{border-bottom:1px solid #cad8e3;padding:6px}tr:nth-child(even){background:#f4f8fb}pre{white-space:pre-wrap;font-size:12px}.svr-scroll{overflow:auto}.ss-meta{color:#53677b;font-size:12px}.ss-warn{color:#9e4814}.ss-legend i{display:inline-block;width:16px;height:3px;vertical-align:middle;margin:0 6px}details{margin:16px 0}summary{font-weight:bold;cursor:pointer}figure{margin:14px auto}svg,figure,tr,table:not(details table){break-inside:avoid}h3{break-after:avoid}@page{size:A4;margin:15mm}@media print{body{padding:0;font-size:13px}button{display:none}.svr-scroll{overflow:visible}table{font-size:8px}td,th{padding:2px}}</style>
   <body><button onclick="window.print()">${L("打印 / PDF|Print / PDF|印刷 / PDF|Imprimer / PDF")}</button>${report(s).replace("<h3>",figures+"<h3>")}</body></html>`;
 }
 function swRange(r){
   const sw=r.frames.flatMap(v=>Array.from(v.sw));
   return [Math.min(...sw),Math.max(...sw)];
 }
 function showVolume(r){
   const index=([x,y,z])=>x+13*(y+9*z);
   let picked=r.P;
   const view=studioView(id("volume"),{dimensions:[13,9,5],index},p=>{picked=p;draw()});
   const all=r.frames.flatMap(v=>Array.from(v.p));
   const range=[Math.min(...all),Math.max(...all)],sw=swRange(r);
   const draw=()=>{
     const t=+id("time").value,row=r.rows[t],frame=r.frames[t],key=id("prop").value;
     const cut=[0,+id("dy").value,+id("dz").value];
     const [lo,hi]=key==="sw"?[Math.min(.2,sw[0]),Math.max(.8,sw[1])]:range;
     const unit=(key==="sw"?"Sw":"P · MPa")+" · "+f(row.day)+" d";
     view.render({values:frame[key],cut,marks:{I:r.I,P:r.P},lo,hi:hi===lo?lo+1:hi,unit});
     id("caption").textContent=unit+" · "+f(lo)+" – "+f(hi===lo?lo+1:hi)+" · Y ≥ "+(cut[1]+1)+" · Z ≥ "+(cut[2]+1);
     const j=index(picked);
     id("point").textContent="XYZ "+picked.map(x=>x+1)+" · k "+f(r.k[j])+" mD · φ "+f(r.phi[j])+" · Sw "+f(frame.sw[j])+" · P "+f(frame.p[j])+" MPa";
   };
   for(const k of ["time","dy","dz","prop"])id(k).oninput=draw;
   id("play").onclick=()=>{
     if(play){clearInterval(play);play=null;id("play").textContent="▶";return}
     id("play").textContent="Ⅱ";
     play=setInterval(()=>{id("time").value=(+id("time").value+1)%r.frames.length;draw()},350);
   };
   id("ramp").style.background="linear-gradient(to right,"+view.ramp.join(",")+")";
   id("cells").onclick=()=>csv("grid",[["day","x","y","z","k_mD","phi","sw","p_MPa"],...r.frames.flatMap((v,t)=>Array.from(v.sw,(sw,j)=>[r.rows[t].day,1+j%13,1+Math.floor(j/13)%9,1+Math.floor(j/117),r.k[j],r.phi[j],sw,v.p[j]]))]);
   draw();
 }
 const volume=()=>`<canvas id="ss-volume" tabindex="0" width="1800" height="966" aria-label="3D · XYZ"></canvas><div id="ss-ramp"></div><div id="ss-caption"></div><div id="ss-point"></div>
   <div class="svr-row">${select("prop","变量|Field|変数|Variable",[["sw","Sw"],["p","P · MPa"]])}${btn("play","▶")}
   ${[["time","t · d",24,24],["dy","Y",8,0],["dz","Z",4,2]].map(([k,label,max,v])=>`<label>${label}<input type="range" min="0" max="${max}" value="${v}" id="ss-${k}"></label>`).join("")}</div>`;

 function display(s){
   const {p,r}=s,mc=r.mc;
   const warnings=content(s).warnings;
   const metrics=kind==="field"?r.compare.map(v=>[modelName(v.id),f(v.rmse),"RMSE · Sm³/d"]):mc?
     [...mc.stats.map(x=>[x.name,f(x.interval[1]),f(x.interval[0])+" – "+f(x.interval[2])]),["B · RMSE",f(r.rmse),"kPa"]]:
     [["Np",f(r.fine.oil),"m³"],["Wp",f(r.fine.water),"m³"],["RF",f(r.fine.rf),"%"]];
   id("out").innerHTML=`<div class="ss-stats">${metrics.map(([k,v,u])=>`<div><span>${k}</span><strong>${v}</strong><small>${u}</small></div>`).join("")}</div>
     ${warnings.map(v=>`<p class="ss-warn">${v}</p>`).join("")}
     ${kind==="flood"?volume()+select("series","曲线|Series|系列|Séries",[["cum","Np · Wp"],["rate","qo · qw"],["cut","WC · RF"]]):""}
     <div id="ss-plot"></div><div id="ss-read"></div>
     ${mc?`<details><summary>${L("后验样本与诊断|Posterior draws & diagnostics|事後標本と診断|Tirages et diagnostic")}</summary>${scatter(mc)}${table(...content(s).tables.at(-1).slice(1))}</details>`:""}
     <div class="svr-row">${btn("html","报告 HTML / PDF|Report HTML / PDF|報告 HTML / PDF|Rapport HTML / PDF",true)}${btn("md","Markdown")}${btn("input","JSON")}${btn("csv","CSV")}${mc?btn("drawsCSV","MCMC · CSV"):btn("cells","XYZ · CSV")}</div>`;
   id("report").innerHTML=report(s);
   id("report").hidden=false;
   const graph=()=>{
     const sel=id("series")?.value;
     const [fields,unit]=sel==="rate"?[["qo","qw"],"m³/d"]:sel==="cut"?[["cut","rf"],"%"]:[visible(),axis[kind]];
     id("plot").innerHTML=chart(r.rows,fields,unit);
     const svg=id("plot").querySelector("svg");
     const show=j=>{
       const row=r.rows[j];
       id("read").textContent=stamp(row)+" · "+fields.filter(k=>k!=="flat"||row.test).map(k=>modelName(k)+" "+f(row[k])).join(" · ")+" "+unit;
     };
     show(r.rows.length-1);
     svg.onpointermove=e=>{
       const box=svg.getBoundingClientRect(),x=780*(e.clientX-box.left)/box.width;
       const dist=a=>Math.abs(+a.getAttribute("cx")-x);
       const circles=[...svg.querySelectorAll("circle")];
       show(circles.reduce((best,c,j)=>dist(c)<dist(circles[best])?j:best,0));
     };
   };
   graph();
   if(mc)id("drawsCSV").onclick=()=>csv("posterior",[["chain","draw",...mc.stats.map(v=>v.name)],...mc.chains.flatMap((ch,i)=>ch.map((v,j)=>[i+1,j+1,...v]))]);
   else{showVolume(r);id("series").onchange=graph}
   id("html").onclick=()=>download("report.html",documentReport(s),"text/html");
   id("md").onclick=()=>download("report.md",report(s,true),"text/markdown");
   id("csv").onclick=()=>csv("series",dataRows(r.rows));
   id("input").onclick=()=>download("inputs.json",raw(s),"application/json");
 }
 const fields=()=>{
   const sample=num("draws","每链样本|Draws / chain|標本数 / 鎖|Tirages / chaîne",400,6000,2)+num("seed","种子|Seed|シード|Graine",1,99999999,1);
   if(kind==="field")return select("field","油田|Field|油田|Champ",["GRANE","OSEBERG","STATFJORD"].map(x=>[x,x]))+
     select("start","起始年|Start|開始年|Début",[[0,"内部验证|Auto · 12M|自動 · 12M|Auto · 12M"],...[2015,2016,2017,2018,2019].map(x=>[x,String(x)])])+
     num("hold","留出月数|Test months|検証月数|Mois de test",6,36,1)+num("maxD","D max · yr⁻¹",.05,2)+num("sigma","σ · Sm³/d",50,10000)+sample;
   const studio=`<div class="ss-full">${btn("studio","载入 Studio 本地模型|Use saved Studio model|保存モデルを読込|Charger Studio")}<div class="svr-note" id="ss-model"></div></div>`;
   if(kind==="bayes")return studio+select("log","观测|Observations|観測|Observations",[[1,"A + φ"],[0,"A"]])+num("noise","σp · kPa",.001,500)+num("logNoise","σφ",.001,.2)+sample;
   return studio+num("rate","I · m³/d",0,180)+num("bhp","P · BHP · MPa",10,13)+num("days","时间 · d|Duration · d|期間 · d|Durée · d",30,1800)+num("dt","Δt max · d",1,12)+num("mu","μo · mPa·s",1,10)+num("ratio","kz / kx",.02,1)+["x","y","z"].map((k,i)=>num(k,"I · "+k.toUpperCase(),1,[13,9,5][i],1)).join("");
 };
 const msg=(v,error=false)=>{id("status").textContent=L(v);id("status").classList.toggle("ss-warn",error)};
 function stop(){
   token++;worker?.terminate();worker=null;clearInterval(play);play=null;active=null;
   id("bar").hidden=id("cancel").hidden=id("report").hidden=true;
   id("report").replaceChildren();id("out").replaceChildren();
   id("run").disabled=false;
 }
 function dirty(){stop();msg("参数已更改，请重新计算。|Inputs changed. Run again.|条件変更。再計算してください。|Paramètres modifiés. Relancez le calcul.")}
 function fail(v){stop();msg("未完成|Run failed|計算失敗|Échec",true);id("status").textContent+=" · "+v}
 function fill(p){
   inputs=structuredClone(p);
   for(const el of id("form").querySelectorAll("[name]")){
     const k=el.name;
     el.value=k==="log"?+p.log:(p[k]??p.model?.[k]??"");
   }
   if(id("model"))id("model").textContent="Studio · "+p.model.boxes.length+" "+L("分区|zones|領域|zones")+" · W "+p.model.well.map(v=>+v+1);
 }
 function solve(){
   if(!id("form").reportValidity())return;
   stop();
   const p=structuredClone(inputs);
   for(const el of id("form").querySelectorAll("[name]")){
     const k=el.name;
     if(["noise","logNoise"].includes(k))p.model[k]=+el.value;
     else p[k]=k==="field"?el.value:k==="log"?!!+el.value:+el.value;
   }
   const task=token;
   id("bar").value=0;id("bar").hidden=id("cancel").hidden=false;id("run").disabled=true;
   msg("正在计算…|Running…|実行中…|Calcul…");
   const start=performance.now();
   try{
     const url=URL.createObjectURL(new Blob([B.studyWorker],{type:"text/javascript"}));
     try{worker=new Worker(url)}finally{URL.revokeObjectURL(url)}
     worker.onerror=e=>{if(token===task)fail(e.message)};
     worker.onmessage=({data})=>{
       if(task!==token)return;
       if(data.error)return fail(data.error);
       if(data.percent!=null){id("bar").value=data.percent;return}
       worker.terminate();worker=null;
       id("bar").hidden=id("cancel").hidden=true;id("run").disabled=false;
       active={kind,p,r:data.result,created:new Date().toISOString()};
       try{display(active)}catch(e){fail(e.message);return}
       msg("完成|Complete|完了|Terminé");id("status").textContent+=" · "+((performance.now()-start)/1000).toFixed(2)+" s";
       try{localStorage.setItem(key+kind,raw(active))}catch{}
     };
     worker.postMessage({kind,p});
   }catch(e){fail(e.message)}
 }

 function mount(){
   if(kind)stop();
   kind=modeFromUrl();
   host.innerHTML=`<div class="ss-tabs">${Object.keys(kinds).map((k,j)=>`<a href="#${k}" ${k===kind?'aria-current="page"':""}>0${j+1}　${title(k)}</a>`).join("")}</div>
     <div class="ss-grid"><form class="svr-panel" id="ss-form">
       <h3 class="ss-full">${L(tags[kind])}</h3>${fields()}
       <div class="ss-full svr-row">${btn("run","运行实验|Run study|実行|Exécuter",true)}${btn("cancel","取消|Cancel|中止|Annuler")}${btn("reset","默认|Defaults|初期値|Défaut")}</div>
       <details class="ss-full"><summary>${L("载入参数|Load inputs|条件の読込|Charger les entrées")}</summary>
       ${btn("prev","上次运行|Last run|前回|Dernier calcul")}<label>JSON<input id="ss-import" type="file" accept=".json"></label></details>
       <div class="ss-full"><progress id="ss-bar" max="100"></progress><div id="ss-status" role="status"></div></div>
     </form><section id="ss-out"></section></div>
     <article id="ss-report" hidden></article>`;
   const defaults=B.defaults[kind];
   fill(defaults);
   id("form").oninput=e=>{if(e.target.name)dirty()};
   id("form").onsubmit=e=>{e.preventDefault();solve()};
   id("run").onclick=solve;
   id("reset").onclick=()=>{fill(defaults);solve()};
   id("cancel").onclick=()=>{stop();msg("已取消|Cancelled|中止|Annulé")};
   function load(data){
     dirty();
     try{
       if(!data)throw Error(L("没有存档|No saved data|保存なし|Aucune sauvegarde"));
       if(data.kind&&data.kind!==kind)throw Error(L("实验类型不同|Wrong study|実験が異なる|Étude différente"));
       const p=data.kind?data.p:{...defaults,model:data.model??data};
       if(!data.kind&&kind==="field"||!p||typeof p!=="object"||Object.keys(defaults).some(k=>typeof p[k]!==typeof defaults[k]))throw Error("JSON");
       fill(Object.fromEntries(Object.keys(defaults).map(k=>[k,p[k]])));
       if(data.revision&&data.revision!==B.studyHash)msg("版本不同，将使用本地引擎复算。|Revision differs. Local engine will be used.|版が違います。ローカルで再計算。|Version différente. Calcul local.",true);
     }catch(e){fill(defaults);fail(e.message)}
   }
   id("prev").onclick=()=>load(read(key+kind,null));
   if(id("studio"))id("studio").onclick=()=>load(read("subtervium.studio.volume.v1",null));
   id("import").onchange=async e=>{
     const file=e.target.files[0];if(!file)return;
     e.target.value="";dirty();const job=token;
     try{
       if(file.size>2000000)throw Error("JSON > 2 MB");
       const src=await file.text();if(job===token)load(JSON.parse(src));
     }catch(e){if(job===token)fail(e.message)}
   };
   solve();
 }
 window.addEventListener("hashchange",()=>{if(kind!==modeFromUrl())mount()});
 mount();
})();

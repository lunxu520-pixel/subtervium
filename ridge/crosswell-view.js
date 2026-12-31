"use strict";
(()=>{
 const gas="Mcf/yr",model="相似井|Analog|類似井|Analogues",last="末年延续|Persistence|前年据置|Dernière valeur",avg="五年均值|Five-year mean|5年平均|Moyenne sur 5 ans",reported="实报|Reported|年報|Déclaré",count="有效井年数|Scored well-years|評価坑井年|Puits-années évalués";
 const tags=[model,last,avg],names=s=>tags.map(a=>a.split("|").map(x=>x+" "+s).join("|"));
 globalThis.CrosswellGuide={
  label:"气田跨井预测|Cross-well gas|坑井間予測|Prévision interpuits",
  params:["诊断井 API|Example well API|表示井 API|Puits témoin API","预测起始年|First forecast year|予測開始年|Première année","相似井数 K|Donors K|類似井数 K|Voisins K","生产月数权重 γ|Months weight γ|稼働月の重み γ|Poids des mois γ"],
  choices:{well:["31013096180000","31013099600000","31013099630000","31013100280000","31013100290000","31013100310000","31013100650000","31013100860000"]},
  integers:["well","start","neighbors"],metrics:[...names("RMSE").map(x=>[x,gas]),[count,"–"]],
  x:["年份|Year|年|Année","–"],cols:[reported,...tags,"残差|Residual|残差|Résidu",...names("RMSE"),...names("MAE"),count],
  views:[["诊断井年产气量|Example well gas|表示井の年産量|Gaz du puits témoin",gas,1,2,3,4],["全样本 RMSE|Cohort RMSE|全体 RMSE|RMSE globale",gas,6,7,8],["全样本 MAE|Cohort MAE|全体 MAE|MAE globale",gas,9,10,11],["实报 − 预测|Reported − predicted|年報 − 予測|Déclaré − prédit",gas,5]],
  eq:"x = ln(1 + q/100), m = months / 12, q in Mcf/yr\nd² = mean₅[(xᵢ − xⱼ)² + γ(mᵢ − mⱼ)²]\nq̂ᵢ(h) = meanⱼ[qⱼ(h) (100 + q̄ᵢ)/(100 + q̄ⱼ)], h = 1…4",
  note:"Ripley 地区 Medina 层 189 口气井的 4,464 条年报中有 4,451 条有效记录。以过去五年产量和生产月数完整的井为目标，逐井排除自身全部资料，只用预测起点前结束的九年片段。每口候选井保留距离最小的片段，取最近 K 口井后四年产量并按前五年均值缩放。100 Mcf/年是固定平滑尺度。缺报不评分，零产保留。八口诊断井仅供切换展示。样本限于同一区域的存量井，无法预测新井。|4,451 usable values in 4,464 Ripley Medina reports across 189 well IDs. Each target has five complete prior years. Exclude its entire history from donors. Match five years of gas and active months using nine-year windows ending before the forecast origin. Keep the closest window per other well, average the next four years of the nearest K after rescaling by five-year means with a fixed 100 Mcf/yr offset. Score available reports only, including zeros. Eight display wells do not define the cohort. Existing wells in one area only. No cold-start inference.|Ripley の Medina 層189井、4,464件中4,451件が有効。直近5年が揃う各井を予測し、その井を候補から完全除外。予測前に終わる9年区間の前5年の年産量と月数で各井の最近傍を選び、上位 K 井の後4年を5年平均と固定値100で補正し平均。欠測は除外しゼロは保持。8井は表示例。既存井のみ対象。|4 451 valeurs exploitables sur 4 464 rapports de 189 puits à Ripley, Medina. Cibles avec cinq ans complets. Exclure chaque puits cible des donneurs. Comparer gaz et mois actifs des cinq premières années de fenêtres de neuf ans finies avant la prévision. Garder une fenêtre par puits, moyenner les quatre années suivantes des K voisins après ajustement par les moyennes avec décalage de 100 Mcf/an. Garder les zéros, ignorer les manquants. Huit exemples affichables. Limité aux puits existants du secteur.",
  refs:[["Lakeshore · mxea-iw3u","https://data.ny.gov/d/mxea-iw3u"],["Open data terms","https://data.ny.gov/d/77gx-ii52"],["Time series cross-validation","https://otexts.com/fpp3/tscv.html"]]
 };
 globalThis.drawCrosswell=({q,v,r,t,n,tab})=>{
   const a=r.chosen;
   const pairs=r.folds.flatMap(w=>w.pred.map((pred,j)=>[w.api,v.start+j,w.reported[j],pred]).filter(b=>b[2]!==null));
   const hi=Math.max(...pairs.flatMap(z=>z.slice(2)),1),x=z=>50+230*z/hi,y=z=>247-230*z/hi;
   const key=t("横轴实报，纵轴预测|Reported x · predicted y|横軸は年報、縦軸は予測|Déclaré en x, prévu en y");
   const sorted=pairs.slice().sort((l,b)=>Number(l[0]===a.api)-Number(b[0]===a.api));
   const dots=sorted.map(([api,year,obs,pred])=>`<circle data-api="${api}" data-year="${year}" style="cursor:pointer" cx="${x(obs)}" cy="${y(pred)}" r="${api===a.api?4:2.3}" fill="var(--${api===a.api?"good":"link"})" fill-opacity="${api===a.api?1:.36}"><title>API ${api} · ${year} · ${obs} / ${n(pred)} Mcf</title></circle>`).join("");
   q("#rs-spatial").innerHTML=`<section class="dp-panel"><div class="rs-row"><b>Lakeshore · ${v.start}–${v.start+3}</b><span>${r.folds.length} / ${r.source.apiCount} ${t("口井有五年历史|wells with prior history|井に履歴あり|puits avec historique")}</span></div>
    <div class="dp-pair"><div><svg id="cw-scatter" viewBox="0 0 320 279" role="img" aria-label="${key}">
    ${[0,.5,1].map(f=>`<path d="M50 ${y(f*hi)}H280 M${x(f*hi)} 17V247" stroke="var(--line)"/><text x="46" y="${y(f*hi)+4}" text-anchor="end">${n(f*hi,4)}</text><text x="${x(f*hi)}" y="265" text-anchor="middle">${n(f*hi,4)}</text>`).join("")}
    <path d="M50 247L280 17" stroke="var(--muted)" stroke-dasharray="4 4"/>${dots}<circle pointer-events="none" id="cw-year" r="7" fill="none" stroke="var(--ink)" stroke-width="2"/></svg>
    <small>${key} · Mcf/yr · 1:1</small></div>
    <div class="dp-read"><b>API ${a.api}</b><div id="cw-read"></div><div class="rs-scroll">${tab(["Mcf/yr","RMSE","MAE"],tags.map((s,j)=>[t(s),n(r.summary.rmse[j]),n(r.summary.mae[j])]))}</div>
    <span>${t("因缺报排除的井年|Missing, not scored|欠測で除外|Données manquantes")} · ${r.folds.length*4-r.summary.n}</span>
    <small>${t("圆环标记当前井年，虚线表示预测与实报一致。表中误差覆盖所有评分井。|Ring marks selected well-year. Dashed line indicates agreement. Errors pool all scored wells.|円は選択井年、破線は完全一致。誤差は評価全井。|Anneau pour le puits et l’année, diagonale pour l’accord. Erreurs sur tous les puits évalués.")}</small></div></div>
    <details id="cw-cohort"><summary>${t("按井核查预测与实报|Inspect any forecast well|全対象井の予測確認|Examiner chaque puits prévu")} · ${r.folds.length}</summary>
    <div class="rs-row"><label>API <select id="cw-api">${r.folds.map(f=>`<option ${f.api===r.well?"selected":""}>${f.api}</option>`).join("")}</select></label><small>Mcf/yr · ${t("空缺以横线表示|Dash means missing|欠測は横線|Tiret si absent")}</small></div>
    <div id="cw-inspect" class="rs-scroll"></div></details>
    <details id="cw-donors"><summary>${t("相似井与历史窗口|Donors and historical windows|類似井と過去の期間|Voisins et fenêtres historiques")} · K = ${a.donors.length}</summary><div class="rs-scroll">${tab(["API",t("前五年|Input years|入力期間|Historique"),t("后四年|Outcome years|結果期間|Cibles"),"d","×"],a.donors.map(d=>[d.api,`${d.through-8}–${d.through-4}`,`${d.through-3}–${d.through}`,d.dist,d.factor]))}</div></details>
   </section>`;
   const api=q("#cw-api");
   function inspect(){
     const f=r.folds.find(w=>w.api===api.value);
     q("#cw-inspect").innerHTML=tab([t(CrosswellGuide.x[0]),t(reported),...tags.map(t)],f.pred.map((value,j)=>[v.start+j,f.reported[j]??"—",value,f.last,f.average]));
   }
   api.onchange=inspect;inspect();
   q("#cw-scatter").onclick=e=>{
     if(!e.target.dataset.api)return;
     api.value=e.target.dataset.api;
     q("#cw-cohort").open=true;inspect();
   };
   return {show(i){
     const [year,obs,pred]=r.rows[i];
     q("#cw-year").setAttribute("cx",x(obs));q("#cw-year").setAttribute("cy",y(pred));
     q("#cw-read").textContent=`${year} · ${t(reported)} ${obs} · ${t(model)} ${n(pred)} Mcf`;
   },stop(){}};
 };
})();

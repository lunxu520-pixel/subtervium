"use strict";
(()=>{
 const gas="气田月报|Monthly gas|月次ガス量|Gaz mensuel",tank="气藏模型|Tank|タンク|Réservoir",exp="指数递减|Exponential|指数減退|Exponentiel",flat="训练均值|Train mean|訓練平均|Moyenne calage";
 const u="10³ Sm³/d",yr="yr⁻¹",q="初始模型日产 qᵢ|Initial rate qᵢ|初期流量 qᵢ|Débit initial qᵢ";
 globalThis.SaltGuide={
  label:"陆上气田反演|Gas field inversion|ガス田逆解析|Inversion du gaz",
  params:["生产区间|Time window|生産期間|Période","假定压力比 r|Assumed ratio r|仮定圧力比 r|Rapport imposé r","留出月数|Test months|評価月数|Mois de test","近优容差|Fit tolerance|許容幅|Tolérance"],
  choices:{windowId:["2000–2004","2013–2017","2023–2025","2000–2025"]},integers:["windowId","hold"],
  metrics:[[q,u],["耗竭参数 λ|Depletion λ|減耗率 λ|Épuisement λ",yr],["训练 RMSE|Train RMSE|訓練 RMSE|RMSE calage",u],["留出 RMSE|Test RMSE|評価 RMSE|RMSE test",u]],
  x:["区间月序|Month index|月番号|Indice mensuel","–"],
  cols:[gas,tank,exp,flat,gas,tank,"残差|Residual|残差|Résidu","p/pᵢ","DGASPROKSM","d","YYYYMM","Test"],
  views:[["月均日产|Calendar rate|月平均日量|Débit journalier",u,1,2,3,4],["区间累产|Window cumulative|期間累積量|Volume cumulé","10⁶ Sm³",5,6],["月均日产残差|Rate residual|流量残差|Résidu de débit",u,7],["模型压力比|Model pressure ratio|圧力比モデル|Pression relative simulée","%",8]],
  eq:"x = p/pᵢ = 1 − Gₚ/G · r = p𝓌/pᵢ · q/qᵢ = (x² − r²)/(1 − r²)\nλ = qᵢ/G · dx/dt = −λ (x² − r²)/(1 − r²) · x(0) = 1\n0 ≤ λ ≤ 3 yr⁻¹ · 1 yr = 365.25 d · q̄ⱼ = ΔGₚ/Δtⱼ · E² = Σ Δtⱼ (q̄ⱼ − qⱼ)² / Σ Δtⱼ",
  note:"PPRS 陆上干气月产量除以实际日历天数。零产月保留。封闭、等温、恒 Z 气藏，井底压力恒定。对 λ 扫描后局部细化，解析求最小二乘 qᵢ。仅用训练段估参，阴影为留出期。无实测压力，r 需假定。全田汇总含生产制度变化，λ 与压力曲线仅用于模型对照，无法据此核定储量。|Monthly dry gas divided by calendar days, including zero months. Closed isothermal tank with constant Z and flowing pressure. Grid search and local refinement of λ with analytical least-squares qᵢ. Shaded test data excluded. No pressure measurements. The imposed r and changing field operations limit interpretation. No reserve estimate.|暦日数で月間乾性ガス量を除し、ゼロ月も保持。密閉、等温、一定 Z と坑底圧を仮定。λ を走査・細分化し qᵢ は最小二乗で求める。着色した評価期間は推定から除外。圧力データなし。操業変更を含むため埋蔵量評価には使用不可。|Gaz sec mensuel divisé par les jours calendaires, mois nuls inclus. Réservoir fermé isotherme, Z et pression de fond constants. Balayage de λ avec raffinement local et qᵢ par moindres carrés. Test ombré exclu du calage. Pression non mesurée et exploitation variable. Aucune estimation de réserves.",
  refs:[["PPRS · DGASPROKSM","https://open-data-ukcs-transition.hub.arcgis.com/datasets/dd38204275a04618ab7ddd00f87224e3_0"],["Dry gas balance","https://blasingame.engr.tamu.edu/z_zCourse_Archive/P663_20B/P663_20B_Lectures_%28web%29/P663_20B_Lec_01_RESENG_%28v20200718%29_%28pdf%29.pdf#page=80"],["p² flow","https://blasingame.engr.tamu.edu/0_TAB_Grad/TAB_Grad_Thesis_Archive/MS_018_KNOWLES_Stephen_TAMU_Thesis_%28Aug_1999%29.pdf#page=121"]]
 };
 globalThis.drawGas=({q,r,t,n,tab,step,read,v})=>{
   const ym=x=>String(x).slice(0,4)+"-"+String(x).slice(4);
   const split=r.rows.length-v.hold;
   const top=Math.max(...r.rows.map(a=>a[1]));
   const chart=r.rows.map((a,i)=>`<rect x="${i*600/r.rows.length}" y="${107-100*a[1]/top}" width="${.88*600/r.rows.length}" height="${a[1]?100*a[1]/top:1}" fill="var(--${!a[1]?"muted":i<split?"link":"good"})"><title>${ym(a[11])} · ${a[9]} ×10³ Sm³</title></rect>`).join("");
   const note=t("留出期|Test period|評価期間|Période de test");
   const years=r.rows.filter((_,i)=>i%12===0);
   const credit=r.source;
   q("#rs-spatial").innerHTML=`<div class="dp-panel">
    <div class="rs-row"><strong>Saltfleetby · ${ym(r.rows[0][11])} – ${ym(r.rows.at(-1)[11])}</strong>
    <small>${t("零产月|Zero months|ゼロ月|Mois nuls")} · ${r.zeros}/${r.rows.length}</small></div>
    <div class="rs-row"><small>0 – ${n(top)} ${u}</small><small><span style="color:var(--link)">■ ${t("训练|Train|訓練|Calage")}</span>　<span style="color:var(--good)">■ ${note}</span>　▁ 0</small></div>
    <svg id="gs-month" viewBox="0 0 600 116" style="cursor:crosshair" aria-label="Saltfleetby · ${u}" role="img">${chart}<path id="gs-mark" d="M0 0V113" stroke="var(--ink)" stroke-width="2"/></svg>
    <div id="gs-read"></div><div class="dp-cycles">${years.map((a,i)=>`<button type="button" data-start="${12*i}">${Math.floor(a[11]/100)}</button>`).join("")}</div>
    <strong>${note} · ${ym(r.rows[split][11])} – ${ym(r.rows.at(-1)[11])} · RMSE / ${u}</strong>
    <div class="rs-scroll">${tab([t(tank),t(exp),t(flat)],[[r.metrics[3],r.expRMSE,r.flatRMSE]])}</div>
    ${r.best.lambda===0||r.best.lambda===3?`<p class="dp-alert">${t("最优点位于搜索边界，参数约束不足。|Optimum at search bound. Weak parameter constraint.|探索端の解。推定に注意。|Optimum en limite de recherche. Paramètre mal contraint.")}</p>`:""}
    </div>`;
   q("#rs-diagnostic").innerHTML=`<details open><summary>${t("压力假设敏感性|Sensitivity to pressure assumption|圧力仮定の感度|Sensibilité à la pression")} · RMSE ≤ ${100+v.tol}% × min → λ ∈ [${r.near.map(x=>n(x,4)).join(", ")}] ${yr}</summary>
    <div class="rs-scroll">${tab(["r","qᵢ / "+u,"λ / "+yr,"RMSE / "+u],r.sensitivity)}</div></details>
    <p>${credit.title} · ${credit.copyright}. ${credit.credit} <a href="${credit.terms}">Non-commercial use ↗</a></p>`;
   const select=i=>{step.value=i;read()};
   q("#gs-month").onpointerdown=e=>{const box=e.currentTarget.getBoundingClientRect();select(Math.floor(r.rows.length*(e.clientX-box.left)/box.width))};
   q(".dp-cycles").onclick=e=>{if(e.target.dataset.start!=null)select(+e.target.dataset.start)};
   return {show(i){const a=r.rows[i];
     q("#gs-read").textContent=ym(a[11])+" · "+a[9]+" ×10³ Sm³ / "+a[10]+" d → "+n(a[1])+" "+u+" · "+(i<split?t("训练|Train|訓練|Calage"):note);
     q("#gs-mark").setAttribute("transform","translate("+((i+.5)*600/r.rows.length)+" 0)");
     for(const b of q(".dp-cycles").children)b.setAttribute("aria-pressed",String(+b.dataset.start===12*Math.floor(i/12)));
   },stop(){}};
 };
})();

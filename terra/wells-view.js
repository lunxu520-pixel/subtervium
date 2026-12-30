"use strict";
(()=>{
 const obs="年报|Reported|年報|Déclaré",joint="联合|Joint|同時|Conjoint",ind="独立|Separate|個別|Individuel",pool="共用 D|Shared D|共通 D|D commun",unit="Mcf/yr";
 const test="留出期|Holdout|評価期間|Test",months="生产月数|Active months|生産月数|Mois productifs";
 globalThis.WellsGuide={
  label:"八井联合反演|Eight-well inversion|8坑井の同時逆解析|Inversion de huit puits",
  params:["查看井号|Display API|表示する坑井|Identifiant API","留出年数|Holdout|評価年数|Années de test","收缩权重 α|Pooling weight α|縮小係数 α|Pondération α","斜率网格间距|Slope increment|刻み幅|Pas sur D"],
  choices:{well:["31013096180000","31013099600000","31013099630000","31013100280000","31013100290000","31013100310000","31013100650000","31013100860000"],grid:["0.002 yr⁻¹","0.001 yr⁻¹","0.005 yr⁻¹"]},integers:["well","grid","hold"],
  metrics:[["本井联合 D|Selected D|選択井 D|D du puits","yr⁻¹"],...[joint,ind,pool].map(s=>[s.split("|").map(x=>x+" RMSE").join("|"),unit])],
  x:["年份|Year|年|Année","–"],cols:[obs,joint,ind,pool,"年报 − 联合|Reported − joint|年報 − 同時|Déclaré − conjoint",months,obs,joint,test],
  views:[["单井年产气量|Annual gas|年間ガス生産量|Gaz annuel",unit,1,2,3,4],["八井合计|Eight-well total|8坑井合計|Total des huit puits",unit,7,8],["单井残差|Residual|残差|Résidu",unit,5],[months,"mo",6]],
  eq:"Gᵢ(t) = Aᵢ exp(−Dᵢt), t = year − 2001, Dᵢ, c ∈ [−0.10, 0.40] yr⁻¹\nAᵢ = Σₜ Gobs,ᵢ(t) exp(−Dᵢt) / Σₜ exp(−2Dᵢt)\nmin Σᵢ [ Σₜ (Gobs,ᵢ − Gᵢ)² / Σₜ Gobs,ᵢ² + α (Dᵢ − c)² ]",
  note:"按 API 号升序选择 Ripley 的 Medina 层前八口年报齐全且 2001–2014 年至少 12 年有产量的气井。保留零产，生产月数仅供诊断。仅在训练期网格搜索，α = 0 时独立拟合。D < 0 表示增长。顶部误差为全部八井留出年均方根误差。完整年报筛选偏向长寿井，停产与措施变化无法由指数模型解释。不能据此推断储量或井间连通性。|First eight Ripley Medina gas wells by API with complete annual reports and at least 12 positive years in 2001–2014. Zero years retained. Active months are diagnostic only. Grid search excludes test years. At α = 0 wells fit separately. Negative D denotes growth. Top RMSE pools eight wells over withheld years. Complete records favor long-lived wells. The exponential model omits interventions and downtime. It cannot identify reserves or connectivity.|Ripley の Medina 層で全年度の記録があり、2001–2014 年中に12年以上生産したガス井を API 番号順に8本採用。ゼロ年を含み、生産月数は参考のみ。評価年を除外して格子探索。α = 0 は個別推定。負の D は増産。上部は全8井の評価 RMSE。長寿命井に偏り、停止や操業変更を表せず、埋蔵量や連結性は推定不可。|Huit premiers puits de gaz de Medina à Ripley par API, séries complètes et au moins 12 années positives en 2001–2014. Zéros inclus, mois actifs à titre indicatif. Recherche sur grille hors test. α = 0 sépare les ajustements. D négatif indique une hausse. RMSE du test sur huit puits en haut. Biais de longévité, arrêts et interventions ignorés. Réserves et connectivité non identifiables.",
  refs:[["Lakeshore · mxea-iw3u","https://data.ny.gov/d/mxea-iw3u"],["Open data terms","https://data.ny.gov/d/77gx-ii52"],["Arps (1945)","https://doi.org/10.2118/945228-G"]]
 };
 globalThis.drawWells=({r,v,q,n,t,tab})=>{
   const first=24-v.hold,top=Math.max(...r.details.flatMap(d=>d.vol));
   const key=i=>r.details[i].api.slice(5,10);
   const strip=r.details.map((d,i)=>`<g data-well="${i}"><text x="7" y="${36+i*22}">${key(i)}</text>${d.vol.map((val,j)=>`<rect x="${57+j*22}" y="${22+i*22}" width="20" height="20" rx="2" fill="var(--link)" fill-opacity="${Math.sqrt(val/top)}"><title>${d.api} · ${2001+j} · ${val} Mcf · ${d.months[j]} mo</title></rect>`).join("")}</g>`).join("");
   const title=t("年产气量 · 平方根色标|Annual gas · square root scale|年産量・平方根目盛|Gaz annuel · échelle racine");
   q("#rs-spatial").innerHTML=`<section class="dp-panel">
    <div class="rs-row"><b>Lakeshore · Ripley / Medina</b><span>${t(test)} ${2001+first}–2024</span></div>
    <div class="rs-row"><span>${title}</span><small>0 ░ ▒ ▓ █ ${top} Mcf</small></div>
    <div class="dp-scroll"><svg id="tw-matrix" viewBox="0 0 590 202" role="img" aria-label="${title}">
    ${[0,4,8,12,16,20,23].map(i=>`<text x="${67+i*22}" text-anchor="middle" y="14">${2001+i}</text>`).join("")}
    ${strip}<path d="M${56+first*22} 18v182" stroke="var(--ink)" stroke-dasharray="3 3"/>
    <rect x="1" y="${21+22*v.well}" width="585" height="22" stroke="var(--good)" stroke-width="2" fill="none" pointer-events="none"/>
    <path id="tw-cursor" d="M0 21v176" stroke="var(--ink)" pointer-events="none"/></svg></div>
    <div id="tw-read" aria-live="polite"></div>
    <div class="dp-cycles">${r.details.map((d,i)=>`<button type="button" data-well="${i}" aria-label="API ${d.api}" aria-pressed="${i===v.well}">${key(i)}</button>`).join("")}</div>
    <small>${t("八井留出 RMSE · 越小越好|Test RMSE over all wells · lower is better|全井の評価 RMSE・小さいほど良好|RMSE test sur huit puits · minimiser")} · c = ${r.center===null?"—":n(r.center)+" yr⁻¹"}</small>
    <details><summary>${t("逐井拟合与留出误差|Well fits and test errors|坑井別推定と評価誤差|Ajustements et erreurs par puits")} · Mcf/yr</summary><div class="rs-scroll">${tab(["API","A","D (yr⁻¹)",...[joint,ind,pool].map(k=>t(k)+" RMSE")],r.details.map(a=>[a.api,a.params[0].A,a.params[0].D,...a.rmse]))}</div></details>
   </section>`;
   q("#rs-spatial").onclick=e=>{
     const target=e.target.closest("[data-well]");if(!target)return;
     const el=q("select[name=well]");el.value=target.dataset.well;el.dispatchEvent(new Event("input",{bubbles:true}));
   };
   return {stop(){q("#rs-spatial").onclick=null},show(i){
     const row=r.rows[i];q("#tw-read").textContent=`API ${r.well} · ${row[0]} · ${row[1]} Mcf · ${t(months)} ${row[6]}/12`;
     q("#tw-cursor").setAttribute("transform","translate("+(67+i*22)+" 0)");
   }};
 };
})();

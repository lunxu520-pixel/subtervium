"use strict";
(()=>{
 const modes={joint:"联合|Joint|同時|Conjoint",pressure:"仅压差|Pressure only|差圧のみ|Pression seule",cut:"仅含水率|Water cut only|含水率のみ|Eau seule"};
 const obs="合成观测|Synthetic data|合成観測|Mesures synthétiques",ref="合成真值|Synthetic truth|合成真値|Vérité synthétique";
 const train="拟合期|Training|推定期間|Calage",test="留出期|Holdout|評価期間|Test";
 const sat="含水饱和度|Water saturation|水飽和率|Saturation en eau";
 const water="产水|Water out|水産出|Eau produite",oil="产油|Oil out|油産出|Huile produite",stored="储水增量|Water stored|貯留水増分|Stockage d’eau";
 const g=globalThis.TwophaseGuide={
   label:"油水两相联合反演|Oil–water inversion|油水二相逆解析|Inversion huile–eau",
   params:["合成渗透率 k|Synthetic k|合成浸透率 k|Perméabilité synthétique k","合成孔隙度 φ|Synthetic φ|合成孔隙率 φ|Porosité synthétique φ","反演网格数|Inversion cells|逆解析セル数|Mailles d’inversion","噪声倍率 η|Noise factor η|雑音倍率 η|Facteur de bruit η","随机种子|Seed|乱数シード|Graine","留出样本数|Held-out samples|評価点数|Points réservés","含水率权重 w|Water cut weight w|含水率の重み w|Poids de la coupe d’eau w"],
   choices:{cells:["20","40","80","160"]},integers:["cells","seed","hold"],
   metrics:[["联合估计 k|Joint k|同時推定 k|Estimation de k","mD"],["联合估计 φ|Joint φ|同時推定 φ|Estimation de φ","–"],["留出压差 RMSE|Test Δp RMSE|評価 Δp RMSE|RMSE test Δp","MPa"],["留出含水率 RMSE|Test cut RMSE|評価含水率 RMSE|RMSE test eau","pp"]],
   x:["时间|Time|時間|Temps","d"],
   cols:[obs,modes.joint,modes.pressure,obs,modes.joint,modes.pressure,modes.cut,ref,ref,water,oil,stored,test],
   views:[["驱替压差|Pressure drop|差圧|Perte de charge","MPa",1,2,3],["出口含水率|Outlet water cut|出口含水率|Coupe d’eau en sortie","%",4,5,6,7],["单位面积收支|Balance per unit area|単位面積収支|Bilan par unité de surface","m³/m²",10,11,12]],
   eq:"L = 100 m, u = 0.12 m/d, S𝓌(x, 0) = 0.2, S𝓌(0, t) = 0.8\ns = (S𝓌 − 0.2)/0.6, μₒ = 3 mPa·s, μ𝓌 = 1 mPa·s\nλ = s²/μ𝓌 + (1−s)²/μₒ, f = s²/(μ𝓌 λ)\nφ ∂ₜS𝓌 + u ∂ₓ f = 0, Δp = (u/k) ∫₀ᴸ dx/λ\nJ² = mean[(δp / 0.1 MPa)²] + w mean[(δf / 0.02)²]\nεp ∼ U(±0.1η MPa), εf ∼ U(±0.02η · 4 f (1−f))",
   note:"合成一维均质、不可压油水驱替，定流速，出口自由流出。忽略重力和毛管压力。显式迎风有限体积，CFL 上界 0.8。160 格生成真值，每 5 天采样。仅用拟合期搜索 33 × 33 个候选，误差按固定尺度归一。J ≤ Jmin + 0.2 仅表示近优范围，不具统计置信度。数值弥散和网格步长影响反演。定流速下含水率不约束 k，突破前也难以确定 φ。|Synthetic 1D homogeneous incompressible displacement at fixed flux with free outflow. No gravity or capillarity. Explicit upwind finite volumes with CFL ≤ 0.8. The 160-cell truth is sampled every 5 days. Search 33 × 33 candidates on training data only using fixed residual scales. J ≤ Jmin + 0.2 is a near-fit criterion without a confidence level. Numerical diffusion and grid spacing affect estimates. At fixed flux water cut cannot identify k and may poorly constrain φ before breakthrough.|均質な一次元非圧縮油水系の合成実験。定流速、自由流出、重力と毛管圧は無視。陽的風上有限体積法で CFL ≤ 0.8。160 セルの真値を 5 日ごとに観測。推定期間だけで固定尺度の誤差を使い 33 × 33 点を探索。J ≤ Jmin + 0.2 は近似適合の目安で信頼区間ではありません。数値拡散や格子幅の影響があります。定流速の含水率だけでは k は識別できず、水到達前は φ も不確かです。|Déplacement synthétique 1D homogène et incompressible à flux fixé, sortie libre. Sans gravité ni capillarité. Volumes finis explicites amont, CFL ≤ 0,8. Référence à 160 mailles échantillonnée tous les 5 jours. Recherche sur 33 × 33 couples en calage seul, échelles fixes. J ≤ Jmin + 0,2 indique une zone proche du minimum sans niveau de confiance. La diffusion numérique et le maillage influent sur les estimations. À flux fixé, la coupe d’eau ne détermine pas k et contraint peu φ avant la percée.",
   refs:[["Buckley & Leverett (1942)","https://doi.org/10.2118/942107-G"],["1D displacement benchmark","https://mooseframework.inl.gov/releases/moose/2021-09-15/modules/porous_flow/tests/buckley_leverett/buckley_leverett_tests.html"]]
 };
 const ranges=a=>a[0]===a[1]?String(a[0]):a.join("–");
 globalThis.drawTwophase=({q,r,t,n,tab,v})=>{
   const title=t("拟合目标 J|Training objective J|目的関数 J|Objectif J");
   const near=t("近优解|Near fits|近似適合|Solutions proches");
   const unavailable=t("不可辨识|Unidentified|識別不能|Non identifié");
   const color=u=>`hsl(${171+48*u} 71% ${70-49*u}%)`;
   const legend=[ref,modes.joint].map((name,i)=>`<span style="color:var(--${i?"link":"ink"})">${i?"━━":"╌╌"} ${t(name)}</span>`).join("　");
   q("#rs-spatial").innerHTML=`<div class="dp-panel">
     <div class="rs-row"><strong>${title} · 33 × 33</strong><select id="tf-mode" aria-label="${title}">${Object.entries(modes).map(([k,label])=>`<option value="${k}">${t(label)}</option>`).join("")}</select></div>
     <div class="dp-pair">
      <div><svg id="tf-map" viewBox="0 0 336 272" role="img" tabindex="0" aria-label="${title} · k ↔ φ ↕" style="cursor:crosshair"></svg>
      <div id="tf-read" style="font-family:var(--mono)"></div></div>
      <div><div class="rs-row"><b>${t(sat)}</b><small id="tf-day"></small></div>
      <svg id="tf-front" viewBox="0 0 330 166" role="img" aria-label="${t(sat)}"></svg>
      <div>${legend}</div><p id="tf-range"></p></div>
     </div>
     <small>${t(train)} 0–${r.rows[r.train-1][0]} d　${t(test)} ${r.rows[r.train][0]}–200 d　·　${t("pp 为百分点|pp = percentage points|pp = パーセントポイント|pp = points de pourcentage")}</small>
   </div>`;
   q("#rs-diagnostic").innerHTML=`<details id="tf-fits" open><summary>${t("独立观测与联合反演|Separate and combined data|単独・同時逆解析|Inversions séparées et conjointe")} · ${t(test)} RMSE</summary>
    <div class="rs-scroll">${tab(["J","k / mD","φ","Δp / MPa","f / pp",near],Object.entries(r.fits).map(([key,f])=>[t(modes[key]),f.k??unavailable,f.phi,f.testP??"—",f.testCut,f.near]))}</div>
    <p>${t("仅含水率时，以首个最优 φ 作图，k 不可辨识。|Cut-only curves use the first minimizing φ. They cannot identify k.|含水率のみでは最初の最適 φ で描画し、k は識別不能です。|Pour l’eau seule, le premier φ optimal est tracé et k reste indéterminé.")}</p>
    <p>${t(modes.joint)} · Δx = ${r.audit.joint.dx} m · CFL ≤ ${n(r.audit.joint.cflBound)} · ${t("最大水量误差|Max water imbalance|最大水収支誤差|Erreur de bilan maximale")} ${n(r.audit.joint.maxBalance)} m³/m²</p>
   </details>`;
   const map=q("#tf-map"),select=q("#tf-mode"),N=r.kGrid.length,H=r.phiGrid.length;
   let index;
   const X=i=>42+(i+.5)*8.5,Y=j=>207-(j+.5)*5.8;
   function inspect(at){
     index=at;
     const x=at%N,y=Math.floor(at/N);
     q("#tf-cursor").setAttribute("transform",`translate(${X(x)} ${Y(y)})`);
     q("#tf-read").textContent=`k ${r.kGrid[x]} mD · φ ${r.phiGrid[y]} · J ${n(r.maps[select.value][at])}`;
   }
   function draw(){
     const id=select.value,fit=r.fits[id],values=r.maps[id],tol=r.constants.nearTolerance,max=Math.max(...values),span=Math.log1p((max-fit.J)/tol);
     const tiles=values.map((value,i)=>{
       const j=Math.floor(i/N),k=i%N,z=span?Math.log1p((value-fit.J)/tol)/span:0;
       return `<rect x="${X(k)-4.25}" y="${Y(j)-2.9}" width="8.5" height="5.8" data-k="${r.kGrid[k]}" data-i="${i}" fill="${color(z)}" ${value<=fit.J+tol?'stroke="#042749" stroke-width=".6"':""}/>`;
     }).join("");
     map.innerHTML=`<g shape-rendering="crispEdges">${tiles}</g>
       ${[0,8,16,24,32].map(i=>`<text x="${i===32?327:X(i)}" y="222" text-anchor="${i===32?"end":"middle"}">${r.kGrid[i]}</text><text x="37" y="${Y(i)+4}" text-anchor="end">${r.phiGrid[i].toFixed(2)}</text>`).join("")}
       <text x="22" y="11">φ</text><text x="181" y="237" text-anchor="middle">k / mD</text>
       ${Array.from({length:64},(_,i)=>`<rect x="${85+i*2.5}" width="2.6" y="249" height="9" fill="${color(i/63)}"/>`).join("")}
       <text text-anchor="end" x="80" y="258">${n(fit.J,4)}</text><text x="250" y="258">${n(max,4)}</text>
       <g id="tf-cursor" pointer-events="none"><circle r="6.5" fill="none" stroke="#0b1935" stroke-width="3"/><circle r="6.5" fill="none" stroke="white" stroke-width="1.5"/></g>`;
     const info=id==="cut"?`k · ${unavailable}`:`k ${ranges(fit.kSpan)} mD`;
     q("#tf-range").innerHTML=`<b>${near} · ${fit.near}</b><br>${info}　φ ${ranges(fit.phiSpan)}<br><small>J ≤ Jmin + ${tol} · ${t("对数色标|Log scale|対数色目盛|Échelle log")} ln(1 + ΔJ/${tol})</small>`;
     inspect(id==="cut"?fit.at+Math.floor(N/2):fit.at);
   }
   select.onchange=draw;
   map.onpointermove=map.onpointerdown=e=>{if(e.target.dataset.i!==undefined)inspect(+e.target.dataset.i)};
   map.onkeydown=e=>{
     const x=index%N,y=Math.floor(index/N);
     const delta={ArrowRight:x<N-1?1:0,ArrowLeft:x?-1:0,ArrowUp:y<H-1?N:0,ArrowDown:y?-N:0}[e.key];
     if(delta!==undefined){e.preventDefault();inspect(index+delta)}
   };
   draw();
   const yScale=s=>129-190*(s-.2);
   const line=(values,truth)=>{
     const points=values.flatMap((s,i)=>[i,i+1].map(j=>`${(36+282*j/values.length).toFixed(2)},${yScale(s).toFixed(2)}`));
     return `<polyline fill="none" stroke-width="${truth?1.8:2}" stroke="var(--${truth?"ink":"link"})" ${truth?'stroke-dasharray="4 3"':""} points="${points.join(" ")}"/>`;
   };
   return {show(i){
     q("#tf-day").textContent=r.rows[i][0]+" d · "+t(i<r.train?train:test);
     q("#tf-front").innerHTML=[.2,.4,.6,.8].map(s=>`<path d="M36 ${yScale(s)}h282" stroke="var(--line)"/><text x="30" y="${yScale(s)+4}" text-anchor="end">${s}</text>`).join("")+
      `<text x="36" y="150">0</text><text x="177" y="150" text-anchor="middle">x / m</text><text x="318" y="150" text-anchor="end">100</text>`+line(r.joint[i],false)+line(r.truth[i],true);
   },stop(){}};
 };
})();

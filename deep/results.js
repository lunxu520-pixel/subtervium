"use strict";
(()=>{
 globalThis.ResourceGuide={coupled:CoupledGuide,gasfit:GasFitGuide,logs:LogGuide,...DeepEnergyGuide};
 function parseCSV(text){
   const lines=text.replace(/^\uFEFF/,"").trim().split(/\r?\n/);
   if(lines.shift()?.replace(/\s/g,"")!=="day,cum_Sm3")throw Error("CSV · day,cum_Sm3");
   if(lines.length<12||lines.length>241)throw Error("CSV · 12–240 (+ 0,0)");
   return lines.map((l,i)=>{
     const parts=l.split(",").map(x=>x.trim());
     if(parts.length!==2||parts.some(a=>!/^[-+]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[-+]?\d+)?$/i.test(a)||!Number.isFinite(+a)))throw Error("CSV · #"+(i+2));
     return parts.map(Number);
   });
 }
 function setup({q,t,change}){
   q("#dp-upload").innerHTML=`<div class="dp-upload">
    <label>${t("导入累产历史|Import cumulative gas|累積産出量を読込|Importer les cumuls")}
    <input id="dp-file" type="file" accept=".csv,text/csv"></label>
    <small>day,cum_Sm3 · 12–240<br>${t("天数递增，累产不减。仅在本机处理。|Increasing days and nondecreasing volume. Stays on device.|昇順の日数と減少しない累積量。端末内で処理。|Jours croissants, cumul non décroissant. Traitement local.")}</small>
    <a href="${document.documentElement.lang.startsWith("zh")?"":"../"}deep/example.csv" download>${t("下载合成示例|Synthetic sample|合成データ例|Exemple simulé")} ↓</a>
    <button type="button" id="dp-default">${t("使用内置算例|Use benchmark|標準例に戻る|Cas de référence")}</button></div>`;
   const file=q("#dp-file");
   let ticket=0;
   file.oninput=e=>e.stopPropagation();
   file.onchange=async()=>{
     const item=file.files[0];if(!item)return;
     const seq=++ticket;
     change(null,t("读取中…|Reading…|読込中…|Lecture…"));
     try{
       if(item.size>65536)throw Error("CSV ≤ 64 KiB");
       const data=parseCSV(await item.text());
       if(seq===ticket)change(data,"");
     }catch(e){if(seq===ticket)change(null,e.message)}
   };
   const reset=()=>{ticket++;file.value="";change(null,"")};
   q("#dp-default").onclick=reset;return reset;
 }
 function fit({r,n,t,q,tab}){
   const min=Math.min(...r.scan.map(s=>s.loss)),max=Math.max(...r.scan.map(s=>s.loss));
   const at=(k,val)=>Math.log(val/r.limits[k][0])/Math.log(r.limits[k][1]/r.limits[k][0]);
   const x=a=>60+300*at("kf",a.kf),y=a=>174-147*at("km",a.km);
   // Coarse 13 x 13 grid, followed by locally refined search.
   const grid=r.scan.slice(0,169).map(s=>{
     const z=Math.log1p(s.loss-min)/Math.max(1e-30,Math.log1p(max-min));
     return `<rect x="${x(s)-12}" y="${y(s)-5.8}" width="24" height="11.6" fill="hsl(${166+56*z} 66% ${72-49*z}%)"><title>k𝒻 ${n(s.kf)} µD · kₘ ${n(s.km)} nD · RMSE ${n(s.loss)} Sm³/d</title></rect>`;
   }).join("");
   const label=t("拟合误差 · 对数参数网格|Rate error · log parameter grid|流量誤差・対数格子|Erreur de débit · grille log");
   q("#rs-spatial").innerHTML=`<div class="dp-panel">
   <div class="rs-row"><strong>${label}</strong><small>${t("留出期|Test period|評価期間|Test")} · t &gt; ${r.lastTrain} d</small></div>
   <div class="dp-pair"><svg id="dp-grid" viewBox="0 0 400 214" role="img" aria-label="${label}">
   <text x="8" y="13">kₘ / nD</text>${grid}
   <circle cx="${x(r.best)}" cy="${y(r.best)}" r="6" stroke="#fff" stroke-width="2.5" fill="#102438"/>
   <text x="12" y="31">50</text><text x="12" y="179">0.1</text><text x="48" y="201">0.5</text><text x="340" y="201">60</text><text x="168" y="202">k𝒻 / µD</text>
   </svg><div class="dp-read">
    <b>● ${t("最优采样点|Best sample|最適点|Meilleur point")} · ${n(min)} Sm³/d</b>
    <div>${t("浅色为低误差|Light = lower error|明色は低誤差|Clair = erreur faible")} · ${n(min)}–${n(max)}</div>
    <div>${t("近优方案|Near fits|準最適解|Solutions proches")} · ${r.near.count} / ${r.scan.length}</div>
    <div>k𝒻 · ${r.near.kf.map(x=>n(x,4)).join("–")} µD<br>kₘ · ${r.near.km.map(x=>n(x,4)).join("–")} nD</div>
    <div>∂lnG / ∂lnk𝒻 · ${n(r.sensitivity.kf)}<br>∂lnG / ∂lnkₘ · ${n(r.sensitivity.km)}</div>
    </div></div>
    ${r.edge?`<b>${t("最优点在搜索边界|Optimum on search boundary|探索境界上の解|Optimum en limite de recherche")}</b>`:""}
    ${r.history.at(-1)[1]>r.initialSm3?`<p class="dp-alert">${t("输入累产超过模型初始气量，请核对面积和单位。|Cumulative volume exceeds initial gas. Check area and units.|累積量が初期量を超過。面積と単位を確認。|Cumul supérieur au stock initial. Vérifier surface et unités.")}</p>`:""}
    </div>`;
   q("#rs-diagnostic").innerHTML=`<p>${t("末段流量持平基线 · 留出累产 RMSE|Last-rate baseline · held-out cumulative RMSE|末期流量一定・評価累積 RMSE|Dernier débit constant · RMSE cumul test")} · ${n(r.flatRMSE)} Sm³</p>
     ${r.truth?`<p>${t("合成真值|Synthetic truth|合成真値|Valeurs simulées")} · k𝒻 = ${r.truth.kf} µD · kₘ = ${r.truth.km} nD · s = ${r.truth.spacing} m</p>`:""}
     <details><summary>${t("参数扫描|Parameter scan|パラメータ探索|Balayage")}</summary><div class="rs-scroll">${tab(["k𝒻 / µD","kₘ / nD","RMSE / Sm³/d"],r.scan.map(s=>[s.kf,s.km,s.loss]))}</div></details>`;
   return {show(){},stop(){}};
 }
 function cycles({q,t,n,r,v,step,read,tab}){
   const labels=[t("注入|Injection|圧入|Injection"),t("静置|Hold|静置|Repos"),t("采出|Withdrawal|払出|Soutirage")];
   const title=t("两区氢摩尔分数|Two-zone H₂ mole fractions|二領域の水素モル分率|Fractions molaires H₂ par zone");
   q("#rs-spatial").innerHTML=`<div class="dp-panel">
    <div class="rs-row"><strong>${title}</strong><b id="dp-phase"></b></div>
    ${[t("近井区|Near|近傍|Proche"),t("远区|Far|遠方|Lointain")].map((l,j)=>`<div class="dp-meter"><span>${l}</span><span><i id="dp-zone${j}"></i></span><b id="dp-pct${j}"></b></div>`).join("")}
    <div class="rs-row"><small>H₂ · 0–100 mol%</small><small>${t("最大组分质量误差|Max mass error|最大質量誤差|Écart maximal")} · ${n(r.balance)} t</small></div>
    <div class="dp-cycles">${r.history.map(a=>`<button type="button" data-cycle="${a[0]}">${a[0]} · ${n(a[4],4)}%</button>`).join("")}</div>
    <small>${t("点击查看各轮末态 · 百分数为当轮采出氢摩尔分数|Select a cycle end · values show period withdrawal purity|各サイクル末を選択・数値は払出水素純度|Sélectionner une fin de cycle · pureté au soutirage")}</small>
    </div>`;
   q(".dp-cycles").onclick=e=>{if(e.target.dataset.cycle){step.value=e.target.dataset.cycle*48;read()}};
   q("#rs-diagnostic").innerHTML=`<details open><summary>${t("逐轮收支|Cycle balances|サイクル別収支|Bilan par cycle")}</summary><div class="rs-scroll">${tab(["#","H₂ ↑ t","H₂ ↓ t","CH₄ ↓ t","H₂ mol%","H₂ ∑ t","P max MPa"],r.history)}</div></details>`;
   return {show(i){
     const row=r.rows[i],cycle=Math.max(1,Math.ceil(i/48)),stage=Math.floor(Math.max(0,i-1)%48/16);
     q("#dp-phase").textContent=cycle+" / "+v.cycles+" · "+labels[stage]+" · "+n(row[0])+" d";
     for(let j=0;j<2;j++){q("#dp-zone"+j).style.width=row[2+j]+"%";q("#dp-pct"+j).textContent=n(row[2+j])+"%"}
     for(const b of q(".dp-cycles").children)b.setAttribute("aria-pressed",String(+b.dataset.cycle===cycle));
   },stop(){}};
 }
 function slip({q,t,n,r,v,step,read}){
   const title=t("径向孔压扩散|Radial pressure response|放射状の間隙圧応答|Diffusion radiale de pression");
   const high=Math.max(...r.profiles.map(a=>a[0][0]));
   const radius=v.radius*108/2000;
   const color=f=>"hsl("+(221-55*f)+" 67% "+(23+49*f)+"%)";
   q("#rs-spatial").innerHTML=`<article class="dp-panel"><div class="rs-row"><strong>${title}</strong><b id="dp-time"></b></div>
    <div class="dp-pair"><svg id="dp-pressure" viewBox="0 0 310 270" role="img" aria-label="${title}">
    <g transform="translate(155 117)">${Array.from({length:80},(_,i)=>`<circle r="${(80-i)*108/80}"/>`).join("")}</g>
    <path d="M155 117h108" stroke="white" stroke-dasharray="3 3"/><circle cx="155" cy="117" r="3" fill="#fff"/><circle cx="${155+radius}" cy="117" r="5" stroke="white" fill="#182e54" stroke-width="2"/>
    <text x="155" y="136" text-anchor="middle" style="fill:white;paint-order:stroke;stroke:#102438;stroke-width:2px">0 → 2 000 m</text>
    ${Array.from({length:100},(_,i)=>`<rect x="${55+i*2}" y="237" width="2.1" height="7" fill="${color(i/99)}"/>`).join("")}
    <text x="55" y="260">0</text><text x="155" y="260" text-anchor="middle">Δp / MPa</text><text x="255" y="260" text-anchor="end">${n(high,4)}</text></svg>
    <div class="dp-read"><b>● r = ${v.radius} m</b><div id="dp-margin"></div>
    <div>D · ${n(r.D)} m²/s</div><div>${t("初始裕度|Initial margin|初期余裕|Marge initiale")} · ${n(r.initialMargin)} MPa</div>
    <div class="rs-row"><button type="button" id="dp-shut">${t("停注|Shut-in|停止|Arrêt")} · ${v.shut} d</button>
    <button type="button" id="dp-peak">${t("峰值|Peak|極大|Pic")} · ${n(r.peakDay)} d</button></div></div></div>
    <p class="dp-alert">${t("仅比较给定断层的摩擦裕度。达到阈值不代表必然发生地震，正裕度也不能证明现场安全。|Friction margin on one assumed fault. Crossing zero does not predict an event. A positive margin cannot certify safety.|仮定した断層の摩擦余裕のみ。閾値到達は地震の予測ではなく、正値も安全を保証しません。|Marge sur une faille supposée. Un seuil franchi ne prédit aucun événement. Une marge positive ne garantit pas la sécurité.")}</p></article>`;
   const rings=q("#dp-pressure g").children;
   const seek=x=>{step.value=r.rows.reduce((j,a,i)=>Math.abs(a[0]-x)<Math.abs(r.rows[j][0]-x)?i:j,0);read()};
   q("#dp-shut").onclick=()=>seek(v.shut);q("#dp-peak").onclick=()=>seek(r.peakDay);
   return {show(i){
     const row=r.rows[i];q("#dp-time").textContent=n(row[0],6)+" d";
     q("#dp-margin").textContent="Δp = "+n(row[1])+" MPa · M = "+n(row[3])+" MPa";
     for(let j=0;j<80;j++){
       const f=high?r.profiles[i][0][79-j]/high:0;
       rings[j].setAttribute("fill",color(f));
     }
   },stop(){}};
 }
 globalThis.DeepView={parseCSV,setup,mount(o){
   if(o.id==="coupled")return drawCoupled(o.q("#rs-spatial"),o.r,o.v,o.t);
   if(o.id==="logs")return drawLogs(o);
   if(o.id==="gasfit")return fit(o);
   return o.id==="cycles"?cycles(o):slip(o);
 }};
})();
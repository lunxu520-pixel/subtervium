"use strict";
(()=>{
 const host=document.querySelector("#svt");if(!host)return;
 const E=EnsembleLab,B=EnsembleBuild,$=k=>document.getElementById("et-"+k);
 const lang=["zh","en","ja","fr"].indexOf(document.documentElement.lang.slice(0,2));
 const L=v=>v.split("|")[lang]||v.split("|")[1]||v;
 const f=x=>x==null?"—":typeof x==="number"?String(+x.toPrecision(5)):String(x);
 const esc=x=>String(x).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"','&quot;');
 const pos=v=>v?v.map(x=>x+1).join(" · "):L("不加井|No infill|追加なし|Sans ajout");
 const cell=i=>pos(E.xyz(i));
 const mapLabel=(v,i)=>`<option value="${i}">${esc(v)}</option>`;
 const selector=(k,values,label)=>`<label>${L(label)}<select id="et-${k}">${values.map(mapLabel).join("")}</select></label>`;
 const button=(k,t,primary=false)=>`<button type="button" class="${primary?"svr-primary":""}" id="et-${k}">${L(t)}</button>`;
 const input=(k,t,a,b,step="any")=>`<label title="${a} – ${b}">${L(t)}<input required type="number" id="et-${k}" name="${k}" min="${a}" max="${b}" step="${step}"></label>`;
 const table=(h,a)=>`<div class="svr-scroll"><table><thead><tr>${h.map(x=>`<th>${esc(x)}</th>`).join("")}</tr></thead><tbody>${a.map(r=>`<tr>${r.map(x=>`<td>${esc(f(x))}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
 const metrics=a=>`<div class="ss-stats">${a.map(([t,v,u])=>`<div><span>${L(t)}</span><strong>${f(v)}</strong><small>${L(u)}</small></div>`).join("")}</div>`;
 const title={history:"Volve · 真实井史|Volve · observed wells|Volve · 実測履歴|Volve · puits réels",match:"三维拟合与井位 · 合成|3D match & infill · synthetic|三次元履歴適合と配置 · 合成|Calage 3D et sites · synthèse"};
 const signal=["A · qo","B · qo","I · BHP"];
 const baseline="末三月均值|Last 3M mean|直近3か月平均|Moyenne 3 mois";
 const prior="先验|Prior|事前|A priori",post="更新后|Updated|更新後|Après calage";
 const test="留出|Test|検証|Test",actual="观测|Observed|観測|Observé";
 const src="https://www.equinor.com/energy/volve-data-sharing";
 const paper="https://journals.ametsoc.org/view/journals/mwre/130/7/1520-0493_2002_130_1913_edawpo_2.0.co_2.xml";
 const integerDate=m=>String(m).slice(0,4)+"-"+String(m).slice(4);
 const modeHash=()=>location.hash==="#match"?"match":"history";
 let mode,worker,job=0,study;
 const download=(name,body,type)=>{
   const el=document.createElement("a");el.download="Subtervium-"+mode+"-"+name;
   el.href=URL.createObjectURL(new Blob([body],{type}));el.click();setTimeout(()=>URL.revokeObjectURL(el.href),4000);
 };
 const csv=(name,rows)=>download(name+".csv","\ufeff"+[Object.keys(rows[0]),...rows.map(x=>Object.values(x))].map(a=>a.map(x=>'"'+String(x??"").replaceAll('"','""')+'"').join(",")).join("\r\n"),"text/csv;charset=utf-8");
 function plot(rows,unit){
   const field=mode==="history",base=field?"flat":"prior";
   const labels=[L(actual),L(field?"同化 / 预测|Analysis / forecast|解析 / 予測|Analyse / prévision":post),L(field?baseline:prior)];
   const colors=["#0e9185","#417ee7","#ab7423"];
   const vals=rows.flatMap(r=>[r.obs,r.mean,r.lo,r.hi,r[base]]).filter(Number.isFinite);
   const min=unit==="MPa"?Math.floor(Math.min(...vals)*10)/10:0,max=Math.max(...vals,min+.01);
   const x=j=>76+j/(rows.length-1)*586,y=v=>238-194*(v-min)/(max-min);
   const split=x(rows.findIndex(v=>v.test)-.5);
   const stamp=r=>field?integerDate(r.date):r.day+" d";
   const line=k=>rows.flatMap((r,j)=>r[k]==null?[]:[x(j)+","+y(r[k])]);
   const svg=`<svg viewBox="0 0 710 284" role="img" aria-label="${unit}"><g fill="currentColor" font-size="13">
   <text x="10" y="24">${unit}</text><rect x="${split}" y="36" width="${672-split}" height="202" fill="#12ac9f" opacity=".09"/><text x="${split+3}" y="24">${L(test)}</text>
   ${[0,1,2,3,4].map(j=>`<text x="68" y="${242-48.5*j}" text-anchor="end">${f(min+(max-min)*j/4)}</text><path d="M76 ${238-48.5*j}h590" stroke="currentColor" opacity=".17"/>`).join("")}
   ${rows.map((r,j)=>field&&j%4?"":`<text x="${x(j)}" y="266" text-anchor="middle">${stamp(r)}</text>`).join("")}</g>
   <polygon fill="#4281f0" opacity=".18" points="${line("hi").concat(line("lo").reverse()).join(" ")}"/>
   ${["obs","mean",base].map((k,j)=>`<polyline fill="none" points="${line(k).join(" ")}" stroke="${colors[j]}" stroke-width="2.5" stroke-dasharray="${j===2?"6 4":"none"}"/>`).join("")}
   ${rows.map((r,i)=>`<circle cx="${x(i)}" cy="${y(r.obs)}" r="3.5" fill="${colors[0]}"><title>${stamp(r)} · ${f(r.obs)}</title></circle>`).join("")}</svg>`;
   $("plot").innerHTML=svg+`<div class="ss-legend">${labels.map((v,j)=>`<span><i style="background:${colors[j]}"></i>${v}</span>`).join("")} · P10–P90</div>`;
   const show=r=>$("readout").textContent=stamp(r)+" · "+labels.map((v,j)=>v+" "+f(r[["obs","mean",base][j]])).join(" · ")+" "+unit;
   const el=$("plot").querySelector("svg");show(rows.at(-1));
   el.onpointermove=e=>{const b=el.getBoundingClientRect();show(rows[Math.min(rows.length-1,Math.max(0,Math.round(((e.clientX-b.left)*710/b.width-76)/586*(rows.length-1))))])};
 }
 function real(s){
   const {r,p}=s;
   const summary=r.all[0].metrics;
   $("main").innerHTML=`<div class="svr-row">${selector("well",r.all.map(w=>w.name),"生产井 · 15/9|Producer · 15/9|生産井 · 15/9|Producteur · 15/9")}<p>${p.phase==="oil"?"qo":"qw"} · 2014-04 → 2016-04</p></div>
   <div id="et-kpi"></div><div id="et-plot"></div><div id="et-readout"></div>`;
   $("detail").innerHTML=`<h3>${L("五井联合检验|Five-well evaluation|5坑井の検証|Évaluation des cinq puits")} · ${integerDate(r.all[0].rows[r.split].date)} → 2016-04</h3>
   ${table(["15/9","NPD","Train RMSE","Test RMSE","3M RMSE","Σ ΔV · Sm³"],r.all.map(w=>[w.name,w.code,w.metrics.train,w.metrics.rmse,w.metrics.flat,w.metrics.bias]))}
   <p class="svr-note">${L("RMSE 单位为 Sm³/d。Σ 为所选五井逐月相加。累计偏差按日历天数加权。|RMSE in Sm³/d. Σ sums only these five wells. Volume bias uses calendar days.|RMSE は Sm³/d。Σ は5坑井合計。暦日数で加重。|RMSE en Sm³/j. Σ représente ces cinq puits. Biais pondéré par jours calendaires.")}</p>
   ${r.hourFlags.length?`<details><summary>${L("开井小时超出日历时长|Hours above calendar duration|暦月の時間超過|Heures supérieures à la durée calendaire")} · ${r.hourFlags.length}</summary>${table(["YYYY-MM","15/9","h","24 × d"],r.hourFlags.map(v=>[integerDate(v.date),v.name,v.hours,v.calendar]))}</details>`:""}
   <details><summary>${L("月度记录与开井时间|Monthly series & hours on stream|月次履歴と稼働時間|Série et heures en service")}</summary><div id="et-months"></div></details>`;
   const update=()=>{
     const w=r.all[+$("well").value],m=w.metrics;
     $("kpi").innerHTML=metrics([["EnKF · RMSE",m.rmse,"Sm³/d"],[baseline,m.flat,"RMSE · Sm³/d"],["Σ ΔV",m.bias,"Sm³"]]);
     plot(w.rows,"Sm³/d");
     $("months").innerHTML=table(["YYYY-MM","h",L(actual),"EnKF−","EnKF+ / test","P10","P90","3M"],w.rows.map(v=>[integerDate(v.date),v.hours,v.obs,v.forecast,v.mean,v.lo,v.hi,v.flat]));
   };
   $("well").onchange=update;update();
   s.series=r.all.flatMap(w=>w.rows.map(v=>({well:w.name,code:w.code,phase:p.phase,...v,hours:v.hours??null})));
 }
 const weights=()=>[["risk","λ",4],["water","γ",2]].map(([k,label,max])=>`<label>${label} <output id="et-${k}Value"></output><input id="et-${k}" type="range" min="0" max="${max}" step=".05"></label>`).join("");
 function synthetic(s){
   const {p,r}=s;
   $("main").innerHTML=`<div class="svr-row">${selector("field",[L(post),L(prior),L("标准差|Std. deviation|標準偏差|Écart type"),L("合成真值|Synthetic truth|合成真値|Vérité synthétique")],"k · mD")}${selector("slice",["1 – 3","2 – 3","3"],"Z")}${selector("candidate",r.records.map(v=>v.id+"　"+pos(v.site)),"井位 P|Infill P|追加井 P|Puits P")}</div>
   <canvas id="et-canvas" width="1800" height="966" tabindex="0" aria-label="3D k · mD"></canvas><div id="et-scale"></div><div id="et-cell"></div>`;
   $("detail").innerHTML=`<h3>${L("井位决策 · 第 60–120 天|Infill decision · days 60–120|配置比較 · 60–120日|Implantation · jours 60–120")}</h3>
   <div class="svr-row">${weights()}<p>U = ΔNp − γ ΔWp　·　S = E[U] − λ s(U)</p></div>
   <div id="et-score"></div><div id="et-ranks"></div>
   <details><summary>${L("事后检验 · 合成真值不参与排名|Audit · synthetic truth excluded from ranking|事後検証 · 真値は順位に未使用|Contrôle · vérité exclue du classement")}</summary><div id="et-audit"></div></details>
   <p class="svr-note">${L("λ 惩罚不确定性，γ 折算增产水。表内体积为 m³，P+ 为 U > 0 的成员比例。未计钻井成本。|λ penalizes spread, γ weights extra water. Volumes in m³. P+ is the fraction with U > 0. Drilling cost excluded.|λ はばらつき、γ は増産水の重み。体積 m³、P+ は U > 0 の割合。掘削費なし。|λ pénalise la dispersion, γ pondère l’eau. Volumes en m³. P+ mesure la part U > 0. Hors forage.")}</p>
   <h3>${L("自动拟合 · 独立留出|Automatic match · withheld data|自動履歴適合と検証|Calage et validation")}</h3>
   ${table(["Signal","Train 0","Train +","Test 0","Test +"],r.errors.map(x=>[signal[x.j]+" · "+(x.j===2?"MPa":"m³/d"),x.train0,x.train,x.test0,x.test]))}
   <p class="svr-note">RMSE · 0 = ${L(prior)} · + = ${L(post)}</p>
   ${selector("response",signal,"响应|Response|応答|Réponse")}<div id="et-plot"></div><div id="et-readout"></div>
   <h3>${L("分层渗透率更新|Per-layer updates|層別の更新|Mise à jour des couches")} · mD</h3>
   ${table(["Z","k*","0 d","20 d","40 d","60 d","P10","P90"],r.truth.map((v,j)=>[j+1,v,...r.track.map(t=>t.layers[j].mean),r.track.at(-1).layers[j].lo,r.track.at(-1).layers[j].hi]))}
   <details><summary>EnSRF · ${L("序贯更新|Serial updates|逐次更新|Mises à jour")}</summary>${table(["t · d","Signal",L(actual),"H x⁻","y − H x⁻","σ innov.","Kyy"],r.log.map(v=>[v.day,signal[v.j],v.obs,v.forecast,v.residual,v.innovationSD,v.gain]))}</details>`;
   const response=()=>{const j=+$("response").value;plot(r.rows.map(v=>v[j]),j===2?"MPa":"m³/d")};
   $("response").onchange=response;response();
   const viewer=studioView($("canvas"),{dimensions:E.dims,index:E.idx,zScale:"2.08"},xyz=>{chosen=xyz;draw()});
   $("scale").style.background="linear-gradient(to right,"+viewer.ramp.join(",")+")";
   let chosen=E.marks.A;
   const max=Math.max(...r.fields.prior,...r.fields.post,...r.fields.truth);
   function draw(){
     const key=["post","prior","spread","truth"][+$("field").value],values=r.fields[key],site=r.records[+$("candidate").value].site;
     const hi=key==="spread"?Math.max(...values,1):max;
     viewer.render({values,marks:{...E.marks,...(site?{P:site}:{})},lo:0,hi,unit:"k · mD",cut:[0,0,+$("slice").value]});
     $("cell").textContent="0 – "+f(hi)+" mD　·　XYZ "+pos(chosen)+"　·　"+f(values[E.idx(chosen)])+" mD";
   }
   for(const k of ["field","slice","candidate"])$(k).onchange=draw;
   const rerank=()=>{
     for(const k of ["risk","water"]){p[k]=+$(k).value;$(k+"Value").textContent=f(p[k])}
     r.ranked=E.rank(r.records,p.risk,p.water);
     const best=r.ranked[0];
     $("score").innerHTML=metrics([["XYZ · #"+best.id,pos(best.site),"S max"],["E[U]",best.mean,"m³"],["P10 – P90",f(best.lo)+" – "+f(best.hi),"m³"]]);
     $("ranks").innerHTML=table(["#","XYZ","ΔNp","ΔWp","E[U]","s(U)","P10","P90","P+ %","S"],r.ranked.map(v=>[v.id,pos(v.site),v.oil,v.water,v.mean,v.sd,v.lo,v.hi,100*v.positive,v.score]));
     const realized=r.benchmark.map(b=>b.oil-p.water*b.water),top=Math.max(...realized);
     $("audit").innerHTML=`<p>${L("所选方案相对真值最优候选的效用损失|Utility loss vs best candidate under truth|真値最良候補との効用差|Perte face au meilleur site réel du modèle")} = ${f(top-realized[best.id])} m³</p>`+table(["#","XYZ","U* · m³","U* − E[U]"],r.ranked.map(v=>[v.id,pos(v.site),realized[v.id],realized[v.id]-v.mean]));
     $("candidate").value=best.id;chosen=best.site||E.marks.A;draw();
     methods(s);
   };
   for(const k of ["risk","water"]){$(k).value=p[k];$(k).oninput=rerank}
   rerank();s.series=r.rows.flat();
 }

 function methods(s){
   const {p,r}=s;
   const field=mode==="history";
   const result=field?r.all[0].metrics:null;
   const info=field?[
     L("五井合计留出 RMSE|Five-well test RMSE|5坑井検証 RMSE|RMSE de test des cinq puits")+" · EnKF "+f(result.rmse)+" / 3M "+f(result.flat)+" Sm³/d · "+L(result.rmse<result.flat?"低于基线|Below baseline|基準未満|Sous la référence":"未优于基线|No gain over baseline|改善なし|Aucun gain"),
     L("2014-04 至 2016-04，125 条公开井月记录。月报量除以日历天数，保留零值，缺测拒绝计算。开井小时仅供核查。|125 public well-months from Apr 2014 to Apr 2016. Monthly volumes divided by calendar days. Zeros retained, missing data rejected. Hours for audit only.|2014年4月から2016年4月、125件の月次記録。暦日平均、ゼロ保持、欠測拒否。稼働時間は参照のみ。|125 relevés mensuels d’avril 2014 à avril 2016. Moyennes calendaires, zéros conservés, valeurs absentes refusées. Heures pour contrôle."),
     "z = asinh(q / 100) · z′ = z + b + τ(0.6 ξ₀ + 0.8 ξᵢ) · b′ = 0.85 b + 0.15 τ εᵢ · q = 100 max(0, sinh z).",
     L("五井共享扰动与集合协方差。σ 为变换域观测误差，τ 为过程尺度。训练期为滤波分析，留出期自由预测，不再更新。带状区域为成员分位数，未校准覆盖率。该统计模型不识别井间连通性。|Shared shocks and ensemble covariance. σ and τ are transformed observation and process scales. Training uses filtering, test runs open-loop. Bands are uncalibrated ensemble quantiles. No connectivity inference.|共通変動と集合共分散。σ と τ は変換後の観測・過程誤差。学習後は更新なし。帯は未校正の分位点。連結性は不明。|Chocs et covariance partagés. σ et τ sont les échelles transformées. Prévision libre après calage. Quantiles non calibrés, sans inférence de connectivité."),
     "Volve · Equinor / ExxonMobil / Bayerngas / NPD · Monthly Production Data · 2014-04 – 2016-04 · SHA-256 "+r.digest
   ]:[
     L("合成封闭储层，5 × 4 × 3 网格，单元 25 × 25 × 6 m。图中 Z 为网格单位放大显示。起始压力 13 MPa，Sw = 0.2。|Synthetic sealed reservoir, 5 × 4 × 3 cells of 25 × 25 × 6 m. Z exaggerated. Initial 13 MPa, Sw = 0.2.|合成閉領域、5 × 4 × 3、25 × 25 × 6 m。深度強調、初期 13 MPa、Sw = 0.2。|Réservoir synthétique fermé, 5 × 4 × 3 mailles de 25 × 25 × 6 m. Z exagéré. Initialement 13 MPa, Sw = 0,2."),
     "IMPES · kᵢⱼ = k_z (0.82 + 0.06 i + 0.04 j) · i,j ≥ 0 · k_z = 20 + 200/(1+exp(−u_z)) mD · ky/kx = 0.8 · kz/kx = 0.13.",
     L("仅更新三个层系数。第 20、40、60 天同化 A、B 日产油及 I 井底压力。合成观测无附加噪声，σ 为假定误差。第 80–120 天用未加井记录检验。曲线为最终参数重新正演。|Three layer factors only. Assimilate A/B oil and I pressure on days 20, 40 and 60. Synthetic data are noise-free, σ assumed. Test unchanged wells on days 80–120. Curves replay final parameters.|更新は3層のみ。20、40、60日で A/B 油量と I 圧力を同化。ノイズなし、σ は仮定。80–120日は追加井なしで検証。最終値で再計算。|Trois couches. Assimilation des débits A/B et pression I aux jours 20, 40, 60. Données sans bruit ajouté, σ supposé. Validation sans ajout aux jours 80–120. Recalcul final."),
     L("第 60 天在同一成员中对比加井和不加井，按总产油水增量评分。只比较列出的候选单元。集合分散度不能涵盖地质结构、价格或施工风险。|Each member pairs an infill at day 60 with no infill. Scores use field increments. Listed candidates only. Spread excludes structural, price and drilling risks.|60日目の追加井を同一メンバーの基準と比較。候補限定。構造・価格・掘削リスクは対象外。|Ajout au jour 60 comparé par membre au cas sans ajout. Incréments totaux, sites listés seulement. Hors risques structurels, de prix et de forage."),
     L("全流程正演次数|Forward solves|順解析回数|Simulations")+" "+r.solves+" · max |ΔV|/PV "+f(r.balance)+" · max ‖r‖₂ "+f(r.residual)
   ];
   $("methods").innerHTML=`<h3>${L("方法、检验与限制|Methods & limitations|手法と限界|Méthodes et limites")}</h3>
    ${info.map(x=>`<p>${esc(x)}</p>`).join("")}
    <p>EnSRF · K = cov(x,h) / [var(h)+σ²] · x̄⁺ = x̄⁻ + K(y−h̄) · δx⁺ = δx⁻ − K δh / (1+σ/√(var(h)+σ²))</p>
    <a href="${paper}" target="_blank" rel="noopener">Whitaker & Hamill (2002)</a>　${field?`<a href="${src}" target="_blank" rel="noopener">Volve · Equinor</a>　<a href="https://creativecommons.org/licenses/by-nc-sa/4.0/" target="_blank" rel="noopener">Data extract · CC BY-NC-SA 4.0</a>`:'<a href="https://epubs.siam.org/doi/10.1137/1.9780898717075" target="_blank" rel="noopener">Reservoir Simulation</a>'}
    <p class="svr-note">${s.created} · SHA-256 ${B.ensembleHash}</p><pre>${esc(JSON.stringify(p))}</pre>`;
 }
 function report(){
   const html=["main","detail","methods"].map(k=>{
     const body=$(k).cloneNode(true);
     body.querySelectorAll("details").forEach(d=>d.open=true);
     body.querySelectorAll("select").forEach(el=>el.parentElement.replaceWith(document.getElementById(el.id).selectedOptions[0].text+"　"));
     body.querySelectorAll("input").forEach(el=>el.remove());
     const canvas=body.querySelector("canvas");
     if(canvas){const img=document.createElement("img");img.src=$("canvas").toDataURL();canvas.replaceWith(img)}
     return body.innerHTML;
   }).join("");
   download("report.html",`<!doctype html><html lang="${document.documentElement.lang}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Subtervium · ${L(title[mode])}</title>
    <style>body{margin:3% auto;padding:12px;font:14px/1.6 system-ui;color:#142d46;max-width:920px;overflow-wrap:anywhere}h2{border-top:5px solid #0e9185;padding-top:12px}h3{color:#127879;break-after:avoid}svg,img{width:100%;max-width:760px;display:block;margin:12px auto;break-inside:avoid}.ss-stats,.ss-legend{display:flex;gap:12px;flex-wrap:wrap;margin:14px 0}.ss-stats strong{margin:0 8px}.ss-legend i{display:inline-block;width:18px;height:3px;margin-right:6px}.svr-scroll{overflow:auto}table{border-collapse:collapse;width:100%;font:12px monospace;text-align:right}th,td{padding:6px;border-bottom:1px solid #cdd7e2}tr{break-inside:avoid}pre{white-space:pre-wrap}summary{cursor:pointer}@page{size:A4;margin:12mm}@media print{button{display:none}.svr-scroll{overflow:visible}body{font-size:12px;padding:0;margin:0}table{font-size:9px}td,th{padding:3px}}</style>
    <body><button onclick="window.print()">PDF</button><h2>Subtervium · ${L(title[mode])}</h2>${html}</body></html>`,"text/html;charset=utf-8");
 }
 function render(s){
   if(mode==="history"){real(s);methods(s)}else synthetic(s);
   $("downloads").hidden=false;
   $("series").onclick=()=>csv("series",s.series);
   $("report").onclick=report;
   $("json").onclick=()=>download("inputs.json",JSON.stringify({mode,p:s.p,revision:B.ensembleHash},null,2),"application/json");
   if(mode==="match")$("members").onclick=()=>csv("placements",s.r.records.flatMap(v=>v.samples.map((a,j)=>({
     id:v.id,benchmarkOil:s.r.benchmark[v.id].oil,benchmarkWater:s.r.benchmark[v.id].water,x:v.site?v.site[0]+1:null,y:v.site?v.site[1]+1:null,z:v.site?v.site[2]+1:null,member:j+1,
     k1:s.r.memberK[j][0],k2:s.r.memberK[j][1],k3:s.r.memberK[j][2],dOil:a.oil,dWater:a.water,U:a.oil-s.p.water*a.water,lambda:s.p.risk,gamma:s.p.water
   }))));
 }
 function stop(message="",error=false){
   job++;worker?.terminate();worker=null;study=null;
   $("bar").hidden=$("cancel").hidden=$("downloads").hidden=true;
   $("submit").disabled=false;
   for(const v of ["main","detail","methods"])$(v).replaceChildren();
   $("status").classList.toggle("ss-warn",error);$("status").textContent=message;
 }
 function run(p){
   stop(L("正在计算…|Computing…|計算中…|Calcul…"));
   const j=job;
   $("bar").hidden=$("cancel").hidden=false;$("bar").value=0;$("submit").disabled=true;
   try{
     const url=URL.createObjectURL(new Blob([B.ensembleWorker],{type:"text/javascript"}));
     try{worker=new Worker(url)}finally{URL.revokeObjectURL(url)}
     worker.onerror=e=>{if(j===job)stop(e.message,true)};
     worker.onmessage=({data})=>{
       if(j!==job)return;
       if(data.error)return stop(data.error,true);
       if(data.percent!=null){$("bar").value=data.percent;return}
       worker.terminate();worker=null;
       $("bar").hidden=$("cancel").hidden=true;$("submit").disabled=false;
       $("status").textContent=L("完成|Complete|完了|Terminé");
       study={p,r:data.result,created:new Date().toISOString()};
       try{render(study)}catch(e){stop(e.message,true)}
     };
     worker.postMessage({mode,p});
   }catch(e){stop(e.message,true)}
 }
 function mount(){
   if(mode)stop();mode=modeHash();const field=mode==="history";
   const controls=field?`<label>${L("月报量|Monthly series|月次量|Série mensuelle")}<select id="et-phase" name="phase"><option value="oil">${L("油|Oil|油|Huile")}</option><option value="water">${L("水|Water|水|Eau")}</option></select></label>`+
     input("hold","留出月数|Test months|検証月数|Mois de test",3,12,1)+input("sigma","σ · asinh",.05,1)+input("process","τ · asinh",0,.4):
     input("rate","I · m³/d",25,70)+input("bhp","A/B/P · MPa",10,12.5)+input("sigmaQ","σq · m³/d",.1,10)+input("sigmaP","σp · MPa",.01,1);
   const sites=field?"":`<label class="et-full">${L("追加候选 · XYZ|Extra site · XYZ|追加候補 · XYZ|Site ajouté · XYZ")}<select name="custom" id="et-custom"><option value="0">${L("默认 8 个|Default 8|既定 8|8 par défaut")}</option>${Array.from({length:60},(_,i)=>Object.values(E.marks).some(v=>E.idx(v)===i)||E.sites.some(v=>E.idx(v)===i)?"":mapLabel(cell(i),i+1)).join("")}</select></label>`;
   host.innerHTML=`<a class="svr-link" href="volve-lab.html">${L("Volve 原始网格与注采优化|Volve grid & optimization|Volve 格子と最適化|Maillage et optimisation Volve")} ↗</a><div class="ss-tabs">${Object.keys(title).map((k,i)=>`<a href="#${k}" ${mode===k?'aria-current="page"':""}>0${i+1}　${L(title[k])}</a>`).join("")}</div>
   <div class="ss-grid"><form id="et-form" class="svr-panel">${controls}${input("count","集合成员|Members|メンバー|Membres",field?40:8,field?500:40,1)}${input("seed","种子|Seed|シード|Graine",1,99999999,1)}${sites}
   <div class="svr-row et-full"><button id="et-submit" class="svr-primary">${L("运行|Run|実行|Exécuter")}</button>${button("cancel","取消|Cancel|中止|Annuler")}${button("reset","默认值|Reset|初期化|Défaut")}</div>
   <label class="et-full">${L("复算 JSON|Replay JSON|再計算 JSON|Rejouer JSON")}<input id="et-load" type="file" accept=".json"></label>
   <div class="et-full"><progress id="et-bar" max="100"></progress><div role="status" id="et-status"></div></div></form>
   <div id="et-main"></div></div>
   <div id="et-downloads" hidden><div class="svr-row">${button("report","报告 HTML / PDF|Report HTML / PDF|報告 HTML / PDF|Rapport HTML / PDF",true)}${button("json","JSON")}${button("series","CSV")}${field?"":button("members","井位样本 CSV|Infill CSV|候補 CSV|Sites CSV")}</div></div>
   <div id="et-detail"></div><div id="et-methods"></div>`;
   const defaults=E.defaults[mode];
   const fill=p=>{for(const el of $("form").querySelectorAll("[name]"))el.value=p[el.name]};
   const reset=()=>{fill(defaults);run({...defaults})};
   $("form").oninput=e=>{if(e.target.name)stop(L("请重新运行|Run again|再実行|Relancez"))};
   $("form").onsubmit=e=>{
     e.preventDefault();const p={...defaults};
     for(const [k,v] of new FormData(e.target))p[k]=k==="phase"?v:+v;
     run(p);
   };
   $("cancel").onclick=()=>stop(L("已取消|Cancelled|中止|Annulé"));
   $("reset").onclick=reset;
   $("load").onchange=async e=>{
     const file=e.target.files[0];if(!file)return;
     e.target.value="";stop();const j=job;
     try{
       if(file.size>16000)throw Error("JSON > 16 KB");
       const o=JSON.parse(await file.text());if(j!==job)return;
       if(o.mode!==mode||o.revision!==B.ensembleHash||Object.keys(defaults).some(k=>typeof defaults[k]!==typeof o.p?.[k]))throw Error("JSON · mode / SHA-256 / parameters");
       const p=Object.fromEntries(Object.keys(defaults).map(k=>[k,o.p[k]]));fill(p);run(p);
     }catch(e){if(j===job)stop(e.message,true)}
   };
   reset();
 }
 window.addEventListener("hashchange",()=>{if(modeHash()!==mode)mount()});mount();
})();

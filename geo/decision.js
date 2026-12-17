"use strict";
// Phase3Reservoir.workerSource supplies the same solver as the waterflood page.
function decisionWorker(R){
 const E=discoveryEngine(),D=discoveryVolume(E),F=floodModel(E,D),dec=floodDecision(E,D,F);
 onmessage=({data:d})=>{
   let run=0,plan=""; 
   try{
     const j=dec.prepare(d.conf,d.prior,(i,n)=>postMessage({init:[i,n]}));
     const rows=[];
     for(run=0;run<=j.conf.count;run++){
       const row={};
       for(plan of dec.plans){
         const result=R.run(j.config(run,plan),fraction=>postMessage({run,plan,fraction}));
         row[plan]=dec.pack(result);
       }
       rows.push(row);
     }
     postMessage({data:dec.assemble(j,rows)});
   }catch(e){postMessage({error:e.message,run,plan})}
 };
}
(()=>{
 const E=discoveryEngine(),D=discoveryVolume(E),F=floodModel(E,D),M=floodDecision(E,D,F);
 const root=document.getElementById("discovery"),$=s=>document.getElementById("dc-"+s);
 const locale=["zh","en","ja","fr"].indexOf(document.documentElement.lang.slice(0,2));
 const L=s=>s.split("|")[locale]||s.split("|")[0];
 const f=(n,d=2)=>n.toFixed(d),mm=(n,d=3)=>f(n/1e6,d),pct=n=>f(n*100,1)+"%",signed=n=>(n>0?"+":"")+mm(n);
 const t={
   A:L("A · 原井续注|A · Keep injector|A · 現井継続|A · Maintien"),B:L("B · 转井注水|B · Switch injector|B · 圧入井変更|B · Transfert"),
   mix:L("历史拟合|History match|履歴照合|Calage"),equal:L("等权|Uniform|等重み|Uniforme"),reset:L("恢复假设|Reset inputs|設定リセット|Réinitialiser"),
   again:L("重新模拟|Recompute|再計算|Recalculer"),cancel:L("停止|Stop|停止|Arrêter"),
   file:L("导入复算|Replay|再現|Rejouer"),demo:L("示例|Demo|例|Exemple"),
   seed:L("地质种子|World seed|地質シード|Graine géologique"),seed2:L("抽样种子|Sampling seed|抽出シード|Graine de tirage"),
   count:L("模型数|Models|モデル数|Modèles"),day:L("决策日|Decision day|判定日|Jour de décision"),
   value:L("期望净现值|Expected NPV|期待 NPV|VAN moyenne"),weight:L("权重|Weight|重み|Poids"),case:L("模型|Model|モデル|Modèle"),
   tail:L("最差 20% 均值|Worst 20% mean|下位20%平均|Moyenne des 20 % bas"),loss:L("亏损权重|Loss weight|損失の重み|Poids en perte"),
   econ:L("经济假设|Economics|経済条件|Hypothèses"),obs:L("观测|Observed|観測|Mesures"),
   estimate:L("加权预测|Weighted|加重予測|Pondération"),ref:L("合成对照|Synthetic reference|合成基準|Référence synthétique"),
   history:L("历史段|History|履歴|Historique"),hold:L("留出段|Holdout|検証|Validation"),
   out:L("净现金流|Cash flow|純収支|Flux net"),error:L("请检查参数或复盘文件|Check inputs or replay file|入力・ファイルを確認|Vérifiez les entrées ou le fichier"),
   synthetic:L("合成数据|Synthetic|合成データ|Synthétique"),export:L("模型表|Models|モデル表|Modèles"),
   snap:L("随包算例|Bundled run|付属例|Calcul fourni"),fresh:L("本地复算|Local run|ローカル計算|Calcul local"),
 };
 const labels={
   oil:[L("原油净回价|Oil netback|原油手取単価|Prix net du brut"),"USD/m³"],
   water:[L("产水处理|Produced water|産出水処理|Eau produite"),"USD/m³"],
   inject:[L("注水成本|Injection|圧入費|Injection"),"USD/m³"],
   fixed:[L("固定运维|Fixed OPEX|固定費|Charges fixes"),"USD/d"],
   capital:[L("转井增量投资|Switch cost|切替投資|Coût du transfert"),"M USD"],
   discount:[L("年折现率|Annual discount|年割引率|Actualisation"),"%"],
   sigmaQ:["σ · qₒ","m³/d"],sigmaP:["σ · pᵢ","MPa"]
 };
 const button=(id,title,cl="")=>`<button type="button" data-action="${id}" class="${cl}">${title}</button>`;
 const head=(name,tools="")=>`<div class="dd-head"><b>${name}</b>${tools}</div>`;
 const stat=(name,x,small)=>`<div><small>${name}</small><strong>${x}</strong><small>${small}</small></div>`;
 let data,e,history,out,worker,active=0,external=false;
 const keys=Object.keys(M.bounds);
 const controls=list=>list.map(k=>`<label>${labels[k][0]} · ${labels[k][1]}<input aria-label="${labels[k][0]}" id="dc-${k}" type="number" required min="${M.bounds[k][0]}" max="${M.bounds[k][1]}" step="any" value="${e[k]}"></label>`).join("");
 root.innerHTML=`<div class="dd-strip"><div><a id="dc-back" href="discovery-flood.html">← ${L("三维水驱|Waterflood|水攻法|Injection 3D")}</a><strong id="dc-meta"></strong></div>
 <div>${button("demo",t.demo)}${button("open",t.file)}<input id="dc-file" type="file" accept=".json" hidden></div></div>
 <div id="dc-job" hidden><span id="dc-progress" role="status"></span><progress id="dc-bar" value="0" max="1"></progress>${button("stop",t.cancel)}</div>
 <div id="dc-warning" role="alert"></div><div id="dc-body"></div>`;
 function cancel(){
   worker?.terminate();worker=null;$("job").hidden=true;$("body").inert=false;
 }
 function fail(err){
   cancel();$("warning").textContent=t.error+" · "+String(err.message).slice(0,240);
 }
 function show(d,settings,obs,cached){
   const next={...M.defaults};
   if(settings)for(const k of Object.keys(next))next[k]=settings[k];
   const a=obs??d.history;
   M.evaluate(d,next,a);
   cancel();data=d;e=next;history=a;active=0;external=obs!=null;
   const c=data.conf;
   $("warning").textContent="";
   $("meta").textContent=t.synthetic+" · #"+c.source.seed+" · "+(cached?t.snap:t.fresh)+" · n="+c.count+" · S="+c.randomSeed;
   $("back").href="discovery-flood.html#"+encodeURIComponent(JSON.stringify({version:"Synthetic WF-1",source:c.source,settings:c.settings}));
   $("body").innerHTML=`<div id="dc-run" class="dd-strip">
      <div><label>${t.count}<input type="number" id="dc-n" min="4" max="32" step="1" value="${c.count}" required></label>
      <label>${t.seed2}<input type="number" id="dc-seed" min="1" max="99999999" step="1" value="${c.randomSeed}" required></label>
      ${button("run",t.again)}</div><div>${button("models",t.export+" CSV ↓")}${button("cash",t.out+" CSV ↓")}${button("json","JSON ↓")}</div>
    </div>
    <div id="dc-info" class="dd-pin">${t.day} · ${f(c.settings.days/3,1)} d / ${c.settings.days} d · ${c.settings.rate} m³/d · ${c.settings.bhp} MPa · ${["A","B","O"].map((k,i)=>k+" ("+d.positions[i].join(", ")+") m").join(" · ")}</div>
    <div id="dc-outputs">
     <div class="dd-stats" id="dc-stats"></div>
     <div class="dc-grid"><section class="dd-card">
       ${head(L("转井的增量净现值|Value of switching|切替の増分価値|Valeur du transfert"),"B − A · M USD")}
       <div id="dc-chart"></div><div id="dc-inspect"></div>
       <p>${L("每行一个地质模型，点大小随权重增大。点击行查看分期现金流。|One row per realization. Larger dots carry more weight. Select a row for cash flows.|1行1モデル。大きな点ほど高い重み。行を選ぶと収支を表示。|Une ligne par modèle. Taille selon le poids. Sélectionnez une ligne pour les flux.")}</p>
     </section><aside class="dd-card">
       ${head(t.mix,`<div class="dd-tabs">${button("equal",t.equal)}${button("match",t.mix)}</div>`)}
       <div id="dc-ess"></div>
       <div class="dc-input">${controls(keys.slice(6))}</div><hr>
       ${head(t.econ,button("reset",t.reset))}
       <div class="dc-input">${controls(keys.slice(0,6))}</div>
       <p>${L("地层体积计价。税前，费用不含已发生的投入。修改假设直接重算，不重复求解流场。|Reservoir volumes, pre-tax, sunk costs excluded. Edits reuse the flow solutions.|地層体積基準・税引前・埋没費用除外。流動解を再利用。|Volumes réservoir, avant impôts, coûts irrécupérables exclus. Calculs de débit réutilisés.")}</p>
     </aside></div>
     <section class="dd-card" id="dc-risk"></section>
     <section class="dd-card">
       ${head(L("产油历史与留出验证 · A|Oil history and validation · A|産油履歴と検証 · A|Historique et validation · A"),"qₒ · m³/d")}
       <div id="dc-trace"></div>
       <details id="dc-hist"><summary>${L("查看或修改前 8 期合成观测|Inspect or edit 8 synthetic observations|合成観測8期を編集|Modifier les 8 observations synthétiques")}</summary>
       <p>${L("仅用于合成扰动实验。修改后的观测与独立对照可能不再同源。|Synthetic perturbations only. Edited observations can differ from the reference experiment.|合成の感度実験用。変更後は基準と異なる場合あり。|Perturbations synthétiques uniquement. Les mesures modifiées peuvent différer de la référence.")}</p>
       <div id="dc-observations"></div><div class="dd-tabs">${button("obs","CSV ↓")}${button("import-obs","CSV ↑")}<input hidden type="file" id="dc-csv" accept=".csv"><small>day,oil_rate_m3_d,injector_bhp_MPa · 8 × 3</small></div></details>
     </section>
     <section class="dd-card" id="dc-ledger"></section>
    </div>
    <details class="dd-card dd-notes"><summary>${L("模型、公式与适用范围|Models, equations & limits|モデル・式・限界|Modèles, équations et limites")}</summary>${notes()}</details>`;
   observationForm();refresh();
 }
 function observationForm(){
   $("observations").innerHTML=`<div class="dd-scroll"><table><tr><th>t / d</th><th>qₒ / m³/d</th><th>pᵢ / MPa</th></tr>
    ${history.map((o,j)=>`<tr><td>${f(o.day,2)}</td>${["q","p"].map(k=>`<td><input type="number" aria-label="${k} · ${j+1}" step="any" required id="dc-${k}-${j}" value="${o[k]}"></td>`).join("")}</tr>`).join("")}</table></div>
    <div class="dd-tabs">${button("apply",L("应用观测|Apply|適用|Appliquer"),"dd-primary")}${button("original",L("原始观测|Original|元の観測|Mesures initiales"))}</div>`;
 }
 function chart(){
   const delta=out.rows.map(v=>v.delta/1e6),min=Math.min(...delta,0),max=Math.max(...delta,0),pad=(max-min||1)*.08;
   const lo=min-pad,hi=max+pad,X=v=>100*(v-lo)/(hi-lo),zero=X(0);
   $("chart").innerHTML=`<div class="dc-axis"><span>#</span><span><i>${f(lo)}</i><i>${f(hi)}</i></span><span>ΔNPV</span><span>${t.weight}</span></div>
   <div class="dc-bars">${delta.map((a,i)=>`<button type="button" class="dc-row" aria-pressed="${active===i}" data-row="${i}">
    <span>${String(i+1).padStart(2,"0")}</span>
    <span class="dc-track" style="--origin:${zero}%;--end:${X(a)}%;--left:${Math.min(zero,X(a))}%;--w:${Math.abs(X(a)-zero)}%;--c:var(${a>=0?"--switch":"--stay"});--r:${5+10*Math.sqrt(out.weights[i])}px"><i></i></span>
    <span>${a>0?"+":""}${f(a,3)}</span><span>${pct(out.weights[i])}</span></button>`).join("")}</div>
   <div class="dc-legend"><span class="dc-a">● ${t.A}</span><span>0</span><span class="dc-b">● ${t.B}</span></div>`;
 }
 function ledger(){
   const r=out.rows[active];
   $("inspect").innerHTML=`<div class="dd-pin">#${active+1} · A ${mm(r.A.npv)} / B ${mm(r.B.npv)} M USD · ΔNp ${f(r.B.oil-r.A.oil,0)} m³</div>`;
   $("ledger").innerHTML=`${head(t.out+" · #"+(active+1),"M USD")}
   <div class="dd-scroll"><table><thead><tr><th>t / d</th><th>A</th><th>B</th><th>PV · A</th><th>PV · B</th></tr></thead><tbody>
   ${r.A.flow.map((a,j)=>`<tr><td>${f(a.day,2)}</td><td>${mm(a.cash,4)}</td><td>${mm(r.B.flow[j].cash,4)}</td><td>${mm(a.pv,4)}</td><td>${mm(r.B.flow[j].pv,4)}</td></tr>`).join("")}</tbody>
   <tfoot><tr><th>NPV</th><td></td><td></td><th>${mm(r.A.npv,4)}</th><th>${mm(r.B.npv,4)}</th></tr></tfoot></table></div>`;
 }
 function trace(){
   const a=out.trace,w=704,x=j=>63+(j+1)*w/a.length;
   const vals=[...a.flatMap(v=>[v.q,v.prior,v.low,v.high,v.mean]),...history.map(h=>h.q)];
   const lo=Math.min(0,...vals),hi=Math.max(...vals,1)*1.06,Y=v=>244-216*(v-lo)/(hi-lo);
   const pts=k=>a.map((v,i)=>x(i)+","+Y(v[k]));
   const curve=(k,col,style)=>`<polyline points="${pts(k).join(" ")}" fill="none" stroke="${col}" stroke-width="2.6" stroke-dasharray="${style}"/>`;
   const mark=x(M.cut-1);
   $("trace").innerHTML=`<div class="dc-trace-grid"><div class="dc-plot"><svg viewBox="0 0 820 302" role="img" aria-label="q / t">
   <g fill="currentColor" font-size="15"><rect x="63" y="28" width="${mark-63}" height="216" fill="var(--stay)" opacity=".07"/>
   ${Array.from({length:5},(_,j)=>`<path d="M63 ${28+54*j}h704" stroke="currentColor" opacity=".16"/><text x="55" y="${33+54*j}" text-anchor="end">${f(hi-(hi-lo)*j/4,1)}</text>`).join("")}
   <text x="90" y="20">${t.history}</text><text x="${mark+18}" y="20">${t.hold}</text>
   ${[3,7,11,15,19,23].map(i=>`<text x="${x(i)}" y="268" text-anchor="middle">${f(a[i].day,1)}</text>`).join("")}
   <text x="406" y="293">t / d</text></g>
   <polygon points="${[...pts("low"),...pts("high").reverse()].join(" ")}" fill="var(--switch)" opacity=".17"/>
   <path d="M${mark} 24V244" stroke="currentColor" stroke-dasharray="4 4"/>
   ${curve("prior","#889bb8","6 4")}${curve("mean","var(--switch)","0")}${curve("q","var(--stay)","0")}
   ${history.map((v,i)=>`<circle cx="${x(i)}" cy="${Y(v.q)}" r="4.8" fill="currentColor"><title>${f(v.day)} d · ${f(v.q)} m³/d</title></circle>`).join("")}</svg></div>
   <div><b>${external?L("对照偏差|Reference deviation|基準との差|Écart de référence"):t.hold} · RMSE</b>
   <p>${t.equal}　${f(out.priorRMSE,3)} m³/d</p><p>${t.estimate}　${f(out.rmse,3)} m³/d</p>
   <div class="dc-legend"><span>● ${t.obs}</span><span class="dc-a">━ ${t.ref}</span><span class="dc-b">━ ${t.estimate} · Q10–90</span><span>┄ ${t.equal}</span></div></div></div>`;
 }
 function refresh(){
   const bad=keys.find(k=>!$(k).checkValidity());
   root.classList.toggle("dc-invalid",!!bad);
   if(bad){$("warning").textContent=labels[bad][0]+" · "+M.bounds[bad].join(" – ");return}
   for(const k of keys)e[k]=$(k).valueAsNumber;
   $("warning").textContent="";
   out=M.evaluate(data,e,history);
   const count=data.conf.count,d=out.delta;
   $("stats").innerHTML=stat("E[ΔNPV] · B − A",signed(d.mean),"M USD")+
     stat(L("转井占优权重|Switch wins|切替優位|Poids favorable à B"),pct(out.win),"NPVᵦ > NPVₐ")+
     stat(L("完全信息价值|Perfect information|完全情報価値|Information parfaite"),mm(out.evpi),"EVPI · M USD")+
     stat(L("转井盈亏平衡投资|Switch ceiling|切替投資上限|Seuil d’investissement"),out.breakEven>=0?f(out.breakEven,3):"—",out.breakEven>=0?"M USD":L("零投资仍不占优|No gain at zero cost|費用ゼロでも不利|Défavorable même sans coût"));
   $("ess").innerHTML=`<div class="dc-sample ${out.ess<count/2?"thin":""}"><b>ESS　${f(out.ess,1)} / ${count}</b>
   <p>${out.ess<count/2?L("权重集中，少数模型主导结果。尾部指标可能不稳定。|Concentrated weights. Tail estimates may be unstable.|少数モデルに重み集中。裾の推定は不安定。|Poids concentrés. Estimations extrêmes fragiles."):L("有效样本量，非新增观测数。|Effective sample size.|有効サンプル数。|Taille effective.")}</p></div>`;
   for(const k of ["match","equal"])root.querySelector('[data-action="'+k+'"]').setAttribute("aria-pressed",String((k==="match")===e.match));
   $("risk").innerHTML=`${head(L("剩余期收益与下行风险|Remaining value and downside|残存価値と下振れ|Valeur résiduelle et risque"),"M USD")}
   <div class="dd-scroll"><table><tr><th>NPV</th><th>${t.value}</th><th>Q10</th><th>Q50</th><th>Q90</th><th>${t.tail}</th><th>P(&lt; 0)</th></tr>
   ${[["A",out.scores.A],["B",out.scores.B],["B − A",d]].map(([k,s])=>`<tr><td>${t[k]||k}</td><td>${mm(s.mean)}</td><td>${mm(s.low)}</td><td>${mm(s.mid)}</td><td>${mm(s.high)}</td><td>${mm(s.tail)}</td><td>${pct(s.loss)}</td></tr>`).join("")}</table></div>
   <p>${t.ref} · ΔNPV ${signed(out.reference.delta)} M USD · ${L("对照结果不参与排名。分位数按从小到大排列。|Reference excluded from ranking. Quantiles are ascending.|基準は順位に不使用。分位は昇順。|Référence hors classement. Quantiles croissants.")}</p>`;
   const prices=[...new Set([e.oil*.8,e.oil,Math.min(e.oil*1.2,M.bounds.oil[1])])];
   $("risk").insertAdjacentHTML("beforeend",`<details><summary>${L("净回价敏感性|Netback sensitivity|手取単価感度|Sensibilité au prix net")}</summary><div class="dd-scroll">
   <table><tr><th>USD/m³</th><th>A · M USD</th><th>B · M USD</th><th>E[ΔNPV] · M USD</th><th>P(B &gt; A)</th></tr>
   ${prices.map(oil=>{
     const r=M.evaluate(data,{...e,oil},history);
     return `<tr><td>${f(oil)}</td><td>${mm(r.scores.A.mean)}</td><td>${mm(r.scores.B.mean)}</td><td>${signed(r.delta.mean)}</td><td>${pct(r.win)}</td></tr>`;
   }).join("")}</table></div></details>`);
   chart();ledger();trace();
 }
 function notes(){
   const n=data.conf.count;
   const entries=[
     [L("共同生产史|Common history|共通の履歴|Historique commun"),
      L("9×7×5 封闭合成区块。前 8 期均由 A 注水，随后 16 期继续 A 或关闭 A 改用 B，保持原压力、饱和度与生产井。转井不设停产期。每期观测为区间平均产油量和期末注井底压。|Closed 9×7×5 synthetic sector. Inject at A for 8 periods, then stay or switch to B for 16 periods. Pressure, saturation and producer persist. No downtime. Observe interval oil rate and end-of-period injector pressure.|閉鎖9×7×5。8期はA、次の16期はAまたはB。圧力・飽和率・生産井を維持、停止なし。期間平均産油量と期末圧入坑底圧を観測。|Secteur fermé 9×7×5. Après 8 périodes avec A, conserver A ou passer à B pendant 16 périodes sans arrêt. Pression, saturation et producteur conservés. Débit moyen de pétrole et pression finale d’injection.")],
     [L("地质集合|Geological ensemble|地質集合|Ensemble géologique"),
      L("在联合反演的潜变量协方差上做 Cholesky 分解，抽取相关 log₁₀ k 场。孔隙度固定为已知合成值。超出原范围的值截至 [−1,3.3]。截限单元数|Cholesky draws from the joint latent covariance produce correlated log₁₀ k fields. Known synthetic porosity. Log values clipped to [−1,3.3]. Cells clipped|複合逆解析の共分散をコレスキー分解して相関場を抽出。孔隙率は既知。log₁₀ k を [−1,3.3] に制限。制限数|Tirages de Cholesky issus de la covariance conjointe, porosité synthétique connue. Log₁₀ k borné à [−1,3.3]. Cellules bornées")+" · "+data.clipped.reduce((a,b)=>a+b,0)+" / "+(n*315)],
     [L("历史似然|History likelihood|履歴尤度|Vraisemblance"),
      L("独立高斯误差，合成观测生成标准差固定为 6 m³/d、1 MPa。输入的 σ 只影响拟合权重。历史后 16 期不用于拟合。灰线为等权，区间为模型分布，不含新增测量噪声。|Independent Gaussian errors. Observations use fixed SDs 6 m³/d and 1 MPa. Input σ changes weights only. Last 16 periods withheld. Grey is uniform. Bands exclude future observation noise.|独立ガウス誤差。生成時は6 m³/d、1 MPa。σ変更は重みのみ。後半16期は検証専用。区間は観測雑音を除外。|Erreurs gaussiennes indépendantes. Génération à 6 m³/j et 1 MPa. σ modifie uniquement les poids. Les 16 dernières périodes sont réservées. Bandes sans bruit futur."),
      "log wᵢ = const − ½ Σ[(Δq/σq)² + (Δp/σp)²] · ESS = 1/Σwᵢ²"],
     [L("口径与限制|Assumptions|前提|Hypothèses"),
      L("只计决策日后的现金流，转井费在当日支付。油价为每地层立方米净回价。固定价格，忽略税费、折旧、通胀、弃置及破裂限制。权重代表离散合成模型，不代表现场概率。EVPI 仅限两个动作和已抽样的地质模型。|Only future cash flows, switching cost at decision. Fixed netback per reservoir m³. No tax, depreciation, inflation, retirement or fracture limits. Weights describe synthetic cases, not field probabilities. EVPI covers only these two actions and sampled geology.|判定後の収支のみ、切替費は判定時点。地層体積当たり単価一定。税・減価・インフレ・廃止・破壊圧を除外。重みは合成例のみ。EVPI は2案限定。|Flux futurs uniquement. Transfert payé à la décision. Prix net constant par m³ réservoir. Hors impôts, amortissement, inflation, abandon et fracturation. Poids synthétiques. EVPI limitée aux deux actions."),
      "NPV = −C₀ + Σ (pₒ ΔNp − cᵥ ΔWp − cᵢ ΔWi − cₑ Δt)/(1+r)^(Δdays/365.25) · EVPI = E[max(A,B)] − max(E[A],E[B])"]
   ];
   return entries.map(([a,b,c])=>`<h3>${a}</h3><p>${b}</p>${c?"<code>"+c+"</code>":""}`).join("")+`<a href="https://doi.org/10.1007/s10596-021-10032-7">History matching and error statistics</a> · <a href="https://onepetro.org/spersc/proceedings-abstract/11RSS/11RSS/SPE-141314-MS/151110">Closed-loop NPV optimization</a>`;
 }
 function compute(conf,settings,obs){
   const v=M.validate(conf);
   cancel();$("body").inert=true;$("job").hidden=false;$("bar").value=0;
   $("warning").textContent="";
   $("progress").textContent="0 / "+(2*v.count+2);
   const src=[discoveryEngine,discoveryVolume,floodModel,floodDecision].map(fn=>fn.toString()).join("\n")+"\n"+Phase3Reservoir.workerSource()+"\n("+decisionWorker.toString()+")(M)";
   const url=URL.createObjectURL(new Blob([src],{type:"text/javascript"}));
   const w=new Worker(url);worker=w;URL.revokeObjectURL(url);
   w.onerror=err=>{if(worker===w)fail(err)};
   w.onmessage=({data:d})=>{
     if(worker!==w)return;
     if(d.error){fail(Error("#"+d.run+" "+d.plan+" · "+d.error));return}
     if(d.init){$("progress").textContent="3D · "+d.init.join(" / ");return}
     if(d.data){try{show(d.data,settings,obs,false)}catch(err){fail(err)}return}
     const done=2*d.run+Number(d.plan==="B"),total=2*(v.count+1);
     $("bar").value=(done+d.fraction)/total;
     $("progress").textContent=(done+1)+" / "+total+" · "+(d.run?"#"+d.run:t.ref)+" · "+d.plan+" · "+pct(d.fraction);
   };
   w.postMessage({conf:v,prior:globalThis.discoveryPrior});
 }
 function output(k){
   let s;
   if(k==="obs")s=["day,oil_rate_m3_d,injector_bhp_MPa",...history.map(o=>[o.day,o.q,o.p].join(","))].join("\r\n");
   else if(k==="json")s=JSON.stringify({version:M.version,conf:data.conf,settings:e,observations:external?history:null},null,2);
   else{
     const rows=[];
     if(k==="models"){
       rows.push(["synthetic_world","sample_seed","model","weight","A_remaining_oil_m3","B_remaining_oil_m3","A_NPV_USD","B_NPV_USD","delta_USD","clipped","max_phase_balance_PV"]);
       out.rows.forEach((r,i)=>rows.push([data.conf.source.seed,data.conf.randomSeed,i+1,out.weights[i],r.A.oil,r.B.oil,r.A.npv,r.B.npv,r.delta,data.clipped[i],Math.max(data.runs[i+1].A.balance,data.runs[i+1].B.balance)]));
     }else{
       rows.push(["synthetic_world","sample_seed","model","day","weight","A_cash_USD","B_cash_USD","A_PV_USD","B_PV_USD"]);
       out.rows.forEach((r,i)=>r.A.flow.forEach((a,j)=>rows.push([data.conf.source.seed,data.conf.randomSeed,i+1,a.day,out.weights[i],a.cash,r.B.flow[j].cash,a.pv,r.B.flow[j].pv])));
     }
     s=rows.map(r=>r.join(",")).join("\r\n");
   }
   const link=document.createElement("a");link.href=URL.createObjectURL(new Blob([s],{type:k==="json"?"application/json":"text/csv"}));
   link.download="synthetic-decision-"+data.conf.source.seed+"-"+k+(k==="json"?".json":".csv");
   link.click();setTimeout(()=>URL.revokeObjectURL(link.href),4000);
 }
 function open(obj){
   if(obj?.version==="Synthetic WF-1")compute({...M.demo,source:obj.source,settings:obj.settings});
   else if(obj?.version===M.version)compute(obj.conf,obj.settings,obj.observations);
   else throw Error("JSON");
 }
 root.addEventListener("input",event=>{
   if(keys.some(k=>event.target===$(k)))refresh();
 });
 root.addEventListener("click",event=>{
   const row=event.target.closest("[data-row]");
   if(row){
     active=Number(row.dataset.row);
     for(const el of root.querySelectorAll("[data-row]"))el.setAttribute("aria-pressed",String(+el.dataset.row===active));
     ledger();return;
   }
   const k=event.target.closest("[data-action]")?.dataset.action;if(!k)return;
   try{
     if(k==="stop"){cancel();$("warning").textContent=L("已停止，未使用未完成的结果。|Cancelled. Partial runs discarded.|中止。途中結果は破棄。|Arrêt, résultats partiels écartés.");return}
     if(k==="demo"){show(globalThis.decisionDemo,null,null,true);return}
     if(k==="import-obs"){$("csv").click();return}
     if(k==="open"){$("file").click();return}
     if(k==="original"){history=data.history;external=false;observationForm();refresh();return}
     if(k==="apply"){
       const next=history.map((o,i)=>({day:o.day,q:$("q-"+i).valueAsNumber,p:$("p-"+i).valueAsNumber}));
       M.evaluate(data,e,next);history=next;external=true;refresh();return;
     }
     if(k==="reset"){for(const key of keys)$(key).value=M.defaults[key];e.match=true;refresh();return}
     if(k==="equal"||k==="match"){e.match=k==="match";refresh();return}
     if(root.classList.contains("dc-invalid"))return;
     if(k==="run"){
       if(!$("n").reportValidity()||!$("seed").reportValidity())return;
       compute({...data.conf,count:$("n").valueAsNumber,randomSeed:$("seed").valueAsNumber},e,external?history:null);
     }
     if(["json","models","cash","obs"].includes(k))output(k);
   }catch(err){fail(err)}
 });
 root.addEventListener("change",async event=>{
   if(event.target!==$("csv"))return;
   const file=event.target.files[0];event.target.value="";if(!file)return;
   try{
     if(file.size>8192)throw Error("CSV · 8 kB");
     const next=M.readHistory(await file.text());
     M.evaluate(data,e,next);history=next;external=true;observationForm();refresh();
   }catch(err){fail(err)}
 });
 $("file").addEventListener("change",async event=>{
   const file=event.target.files[0];event.target.value="";if(!file)return;
   try{if(file.size>200000)throw Error("200 kB");open(JSON.parse(await file.text()))}catch(err){fail(err)}
 });
 function route(){
   try{
     if(location.hash)open(JSON.parse(decodeURIComponent(location.hash.slice(1))));
     else show(globalThis.decisionDemo,null,null,true);
   }catch(err){fail(err)}
 }
 window.addEventListener("hashchange",route);route();
})();

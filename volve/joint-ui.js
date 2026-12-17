"use strict";
globalThis.JointUI=({l,id,f,button,select,table,cards,csv,file,begin,cancel,dispatch,status,fail,grid,getGrid})=>{
 const J=JointStudy;
 const labels={factor:"合成真值 M*|Synthetic M*|合成真値 M*|M* synthétique",noise:"σp · MPa",members:"集合成员|Members|メンバー|Membres",seed:"种子|Seed|シード|Graine",cells:"网格数|Cells|格子数|Mailles",hold:"留出月数|Test months|検証月|Mois test",samples:"训练样本|Samples|標本|Exemples",pool:"候选数|Candidates|候補|Candidats"};
 const aName="三维联合反演|3D joint inversion|三次元同時推定|Inversion 3D",bName="历史约束|History constraints|履歴制約|Calage historique",cName="代理模型|Surrogate|代理モデル|Substitution",dName="论文初稿|Manuscript|論文草稿|Manuscrit";
 const train="训练|Fit|訓練|Calage",test="留出|Test|検証|Test",base="末三月|Last 3|直近3月|3 mois",obs="实测|Observed|測定|Mesure",pred="回放|Replay|再現|Rejeu";
 const form=()=>{
   const inputs=Object.entries(labels).map(([k,label])=>{
     const [min,max]=J.bounds[k];
     return `<label>${l(label)}<input name="${k}" id="vf-j-${k}" type="number" required min="${min}" max="${max}" value="${J.defaults[k]}" step="${["factor","noise"].includes(k)?"any":1}"><small>${min} – ${max}</small></label>`;
   });
   return `<h3>A　${l(aName)}</h3><div class="vf-inputs">${inputs.slice(0,4).join("")}</div>
     <h3>B　${l(bName)}</h3><div class="vf-inputs">${inputs.slice(4).join("")}</div>
     ${select("audit","完整扫描对照|Full sweep|全探索比較|Balayage complet",[[1,"开启|On|有効|Activé"],[0,"关闭|Off|無効|Désactivé"]])}
     <p class="ss-warn">${l("A 使用合成观测。B 使用已知同期流量重建压力。两个实验的断层参数互不通用。|A uses synthetic observations. B reconstructs pressures with known rates. Fault factors are independent.|A は合成観測、B は実流量で圧力再現。断層倍率は共用しない。|A utilise des observations synthétiques. B rejoue les pressions à débits connus. Facteurs distincts.")}</p>`;
 };
 function start(){
   if(!id("form").reportValidity())return;
   if(!getGrid())return grid(null);
   const j=begin();
   try{
     const p={...Object.fromEntries(Array.from(new FormData(id("form")),([k,v])=>[k,+v])),audit:+id("audit").value};
     J.validate(p);
     const mesh=VolveLoop.prepare(VolveSector.mesh(getGrid(),VolveLoop.config),VolveRecords.faults);
     dispatch({kind:"joint",mesh,wells:J.locate(getGrid(),VolveRecords),p},j);
   }catch(e){fail(e.message)}
 }
 function bind(){
   const form=id("form");
   form.oninput=()=>{cancel();id("out").replaceChildren();status(l("参数已改，请重新运行|Inputs changed. Run again.|変更後は再実行|Paramètres modifiés. Relancer."))};
   form.onsubmit=e=>{e.preventDefault();start()};id("run").onclick=start;
   id("reset").onclick=()=>{form.reset();start()};start();
 }
 const colors=["#26467d","#215b9c","#1d77ac","#1698af","#2eb4a5","#7dc79f","#c4d784","#f3ce6a","#ef9b4c","#ce5838"];
 const color=t=>colors[Math.min(9,Math.max(0,Math.floor(t*10)))];
 function curve(b,k){
   const d=b.result,rows=d.series,vals=rows.flatMap(v=>[v.obs[k],v.pred[k],d.flat[k]]).filter(x=>x!=null);
   const lo=Math.min(...vals)-.12,hi=Math.max(...vals)+.12;
   const x=i=>62+i*584/(rows.length-1),y=v=>200-(v-lo)*168/(hi-lo);
   const data=rows.map((r,i)=>[x(i),y(r.pred[k])]).join(" ");
   const split=x(b.split-.5);
   return `<svg class="j-curve" viewBox="0 0 680 246" role="img" aria-label="${k?"F-15 D":"F-14"} MPa">
   <rect x="${split}" y="32" height="168" width="${656-split}" fill="#148795" opacity=".10"/>
   <g font-size="13" fill="currentColor"><text x="14" y="17">${k?"F-15 D":"F-14"} · MPa</text><text x="${split}" y="21">${l(test)}</text>
   ${[0,1,2,3].map(i=>`<text x="54" text-anchor="end" y="${204-56*i}">${(lo+(hi-lo)*i/3).toFixed(2)}</text><path stroke="currentColor" opacity=".15" d="M62 ${200-i*56}H656"/>`).join("")}
   ${[0,6,12,18,23].map(i=>`<text x="${x(i)}" y="223" text-anchor="middle">${rows[i].m}</text>`).join("")}</g>
   <path d="M${split} ${y(d.flat[k])}H656" stroke="#9668cc" stroke-dasharray="5 4" stroke-width="2"/>
   <polyline points="${data}" fill="none" stroke="#4080df" stroke-width="2.5"/>
   ${rows.map((r,i)=>r.obs[k]==null?"":`<circle cx="${x(i)}" cy="${y(r.obs[k])}" r="4" fill="#129789"><title>${r.m} · ${f(r.obs[k])} / ${f(r.pred[k])} MPa</title></circle>`).join("")}</svg>`;
 }
 function show(r){
   const {mesh:m,joint:j,field:b,p,wells}=r,{result:d,approx:s,audit:a}=b;
   const paper=JointPaper(r,l,VolveBuild.volveHash);
   const headings=[bName,aName,cName,dName];
   id("out").innerHTML=`<div id="vf-joint"><div class="svr-row j-tabs">${headings.map((v,i)=>button("jp"+i,v)).join("")}</div><div id="vf-view"></div></div><div id="vf-wide"></div>`;
   const view=id("view"),wide=id("wide");
   const legend=`<div class="ss-legend"><span><i style="background:#129789"></i>${l(obs)}</span><span><i style="background:#4080df"></i>${l(pred)}</span><span><i style="background:#9668cc"></i>${l(base)}</span></div>`;
   const results=()=>table(["MPa",test,base,"Offset"],d.wells.map((x,k)=>[k?"F-15 D":"F-14",...x,d.offsets[k]]));
   const strengths=()=>table(["N / steps",train,test],[[p.cells+" / 4",d.error,d.test],[p.cells+" / 8",b.fine.error,b.fine.test],[b.meshCheck.cells+" / 4",b.meshCheck.error,b.meshCheck.test],["350 mD · M₂=1",b.ref.error,b.ref.test]]);
   function historyView(){
     view.innerHTML=`<h3>Volve　/　${l("非结构化网格压力回放|Unstructured pressure replay|非構造格子の圧力再現|Pression sur maillage non structuré")}</h3>
      ${cards([[train,d.error,"RMSE · MPa"],[test,d.test,"RMSE · MPa"],[base,d.baseline,"RMSE · MPa"]])}
      <div class="svr-row">${select("mapfield","场|Field|物性|Champ",[["dp","Δp · MPa"],["k","k · mD"],["area","A · m²"]])}
      <label><output id="vf-stamp"></output><input id="vf-month" type="range" min="0" max="23" value="23"></label>${button("play","播放|Play|再生|Lecture")}</div>
      <div id="vf-voronoi"></div><div class="vf-scale"></div><div id="vf-key"></div><div id="vf-pick"></div>
      <p>${l("白线为假设分区边界。点为模型完井中心均值。Δp 相对外边界，点击网格查值。|White line marks the assumed interface. Dots are completion centroids. Δp relative to the boundary. Select any cell.|白線は仮想境界、点は仕上げ重心。Δp は境界基準。セルを選択。|Ligne blanche hypothétique, points aux centres de complétion. Δp relatif au bord. Sélectionner une maille.")}</p>`;
     wide.innerHTML=`<div class="svr-row">${button("historycsv","压力与流量 CSV|Pressure & rates CSV|圧力・流量 CSV|Pressions et débits CSV",true)}${button("fieldcsv","Voronoi CSV")}${button("toc","论文初稿|Manuscript|論文草稿|Manuscrit")}</div>
      <h3>${l("井下仪表对照|Gauge comparison|坑内圧力の比較|Comparaison aux jauges")} · ${d.series[b.split].m} – 201603</h3>${legend}
      <div class="j-grid">${[0,1].map(k=>`<div>${curve(b,k)}</div>`).join("")}</div>
      ${results()}<p class="ss-warn">${l("压力偏置仅在训练期拟合。参照为训练末三个有效月的均值。F‑12 无有效压力，保留其产液量。回放需要留出期实际流量，不能当作提前预测。|Offsets fit on training only. Baseline uses the last three valid training months. F‑12 supplies liquid rate only. Replay needs test rates and is not a forward forecast.|偏差と直近3有効月平均は訓練データのみ。F‑12 は液量のみ。検証期間の実流量が必要で将来予測ではない。|Décalages et moyenne des trois derniers mois valides sur calage seul. F‑12 fournit le débit uniquement. Rejeu à débits connus, sans prévision autonome.")}</p>
      <h3>${l("网格与时间步敏感性|Mesh and time sensitivity|格子・時間感度|Sensibilité spatiale et temporelle")}</h3>
      ${strengths()}<p>${l("各行依次比较默认设置、时间步减半、增加 24 个单元、均质对照。每个模型均只在训练期重算井压偏置。|Rows show default, half steps, 24 extra cells and homogeneous control. Refit offsets only on training months.|標準、半刻み、24セル追加、均質対照。圧力偏差は訓練期間のみ再推定。|Cas initial, demi-pas, 24 mailles de plus et témoin homogène. Décalages recalés sur entraînement uniquement.")}</p><p>kW / kE = ${b.param.slice(0,2).map(f).join(" / ")} mD　·　M₂ = ${f(b.param[2])}　·　max ε = ${f(d.maxImbalance)} m³/d</p>
      <details><summary>${l("传导倍率扫描与井位|Multiplier scan & wells|倍率と坑井|Multiplicateur et puits")}</summary>
      ${table(["M₂",train,test],b.profile.map(v=>[v.M,v.train,v.test]))}${table(["COMPDAT","OPEN","E · m","N · m"],wells.map(v=>[v.name,v.count,v.x,v.y]))}</details>`;
     let selected=3;
     function draw(){
       const key=id("mapfield").value,t=+id("month").value;
       const values=key==="dp"?d.values[t]:key==="area"?m.polygons.map(c=>c.area):m.zone.map(z=>b.param[z]);
       const ref=key==="dp"?d.values.flat():values,lo=Math.min(...ref),hi=Math.max(...ref);
       id("stamp").textContent=d.series[t].m+" · "+l(t>=b.split?test:train);
       const path=a=>[a[0],m.h-a[1]];
       id("voronoi").innerHTML=`<svg role="group" aria-label="Voronoi · E / N" viewBox="-18 -18 2236 1836">
       ${m.polygons.map(({poly},i)=>`<polygon tabindex="0" role="button" aria-label="${i+1} · ${f(values[i])}" data-poly="${i}" points="${poly.map(path).join(" ")}" fill="${color((values[i]-lo)/(hi-lo||1))}" stroke="#122d48" stroke-width="4"><title>${i+1} · ${f(values[i])}</title></polygon>`).join("")}
       <g pointer-events="none">${m.edges.filter(e=>e.fault).map(e=>`<polyline points="${[path(e.a),path(e.b)].join(" ")}" stroke="#fff" stroke-width="12"/>`).join("")}
       ${wells.map((v,i)=>{const [x,y]=path(m.points[i]);return `<g transform="translate(${x} ${y})"><circle r="17" fill="#fff" stroke="#0b192c" stroke-width="8"/><rect y="-122" x="-137" width="274" height="84" rx="14" fill="#0b192c"/><text text-anchor="middle" font-size="57" y="-59" fill="white">${v.name}</text></g>`}).join("")}
       <text x="40" y="97" font-size="65" fill="white">N ↑</text></g></svg>`;
       id("key").textContent=f(lo)+" – "+f(hi)+" · "+id("mapfield").selectedOptions[0].text;
       inspect(selected);
     }
     function inspect(i){
       selected=i;const month=+id("month").value,q=d.series[month].q[i]??0;
       id("voronoi").querySelector("[aria-pressed=true]")?.removeAttribute("aria-pressed");
       id("voronoi").querySelector('[data-poly="'+i+'"]').setAttribute("aria-pressed","true");
       id("pick").textContent=`#${i+1}　 A ${f(m.polygons[i].area)} m²　 k ${f(b.param[m.zone[i]])} mD　 Δp ${f(d.values[month][i])} MPa　 q ${f(q)} m³/d`;
     }
     const pick=e=>{if(e.target.hasAttribute("data-poly"))inspect(+e.target.dataset.poly)};
     id("voronoi").onclick=pick;id("voronoi").onkeydown=e=>{if(["Enter"," "].includes(e.key)){e.preventDefault();pick(e)}};
     id("month").oninput=id("mapfield").onchange=draw;draw();
     const play=id("play"),label=play.textContent;
     play.onclick=()=>{
       if(timer){stop();play.textContent=label;return}
       if(+id("month").value===23)id("month").value=0;
       draw();play.textContent="Ⅱ";
       timer=setInterval(()=>{if(!play.isConnected){stop();return}id("month").value=+id("month").value+1;draw();if(+id("month").value===23){stop();play.textContent=label}},350);
     };
     id("historycsv").onclick=()=>csv("gauge-history",d.series.map(v=>({month:v.m,test:v.test,I4:v.q[0],I5:v.q[1],P12:v.q[2],P14:v.q[3],P15D:v.q[4],obs14_MPa:v.obs[0],model14_MPa:v.pred[0],obs15D_MPa:v.obs[1],model15D_MPa:v.pred[1]})));
     id("fieldcsv").onclick=()=>csv("voronoi",d.series.flatMap((v,t)=>m.points.map(([x,y],i)=>({month:v.m,id:i+1,E_m:x+m.x0,N_m:y+m.y0,area_m2:m.polygons[i].area,k_mD:b.param[m.zone[i]],dp_MPa:d.values[t][i]}))));
     id("toc").onclick=()=>switchView(3);
   }
   function inverseView(){
     const end=j.trace.at(-1);
     view.innerHTML=`<h3>F_S_NW　/　${l("合成试井|Synthetic well tests|合成試験|Essais synthétiques")}</h3>
     ${cards([["M",end.M.mean,"P10–90 · "+f(end.M.p10)+" – "+f(end.M.p90)],["RMSE ln k",end.kError,"← "+f(j.trace[0].kError)],["RMSE · p",j.end.kPa,"kPa ← "+f(j.start.kPa)]])}
     <div class="svr-row">${select("pass","迭代|Pass|反復|Passe",j.trace.map(t=>[t.pass,"ES-MDA · "+t.pass]))}${select("show","属性|Property|物性|Propriété",[["est","估计 k|Estimate k|推定 k|k estimé"],["true","合成 k*|Synthetic k*|合成 k*|k synthétique"],["corr","ρ(x, ln M)"],["sd","σ ln k"]])}</div>
     <div id="vf-plates"></div><div class="vf-scale"></div><p id="vf-key"></p><div id="vf-pick"></div>
     <p>${l("白线为 21 个断层面。每层四个分区，x = ln(k/k₀)。相关系数来自所选轮次，不能证明参数唯一。|White lines mark 21 fault faces. Four zones per layer. x = ln(k/k₀). Correlation at the selected pass does not establish uniqueness.|白線は断層21面。各層4区分。x = ln(k/k₀)。選択した反復の相関は一意性を保証しない。|Lignes blanches sur 21 faces. Quatre zones par couche. x = ln(k/k₀). La corrélation ne garantit pas l’unicité.")}</p>`;
     wide.innerHTML=`<div class="svr-row">${button("invout","ES-MDA CSV",true)}</div><h3>${l("独立井对检验|Unseen well pair|未使用坑井ペア|Paire réservée")}</h3>
     ${table(["ES-MDA","RMS/σ","RMSE ln k","M","P10","P90"],j.trace.map(v=>[v.pass,v.fit,v.kError,v.M.mean,v.M.p10,v.M.p90]))}
     <p>M* = ${p.factor}　·　Δq abs = ${f(j.start.rate)} → ${f(j.end.rate)} m³/d</p>
     ${table(["Zone","x*","E[x]","P10","P90","ρ(x, ln M)"],j.corr.map((v,i)=>[i+1,j.truth[i],end.stats[i].mean,end.stats[i].p10,end.stats[i].p90,v]))}`;
     const faults=new Set(j.fault.map(([a,axis])=>a+axis));
     let picked=37;
     function draw(){
       const t=j.trace[+id("pass").value],k=id("show").value;
       const log=["est","true"].includes(k),base=j.cells.map(a=>a[0]);
       const lo=log?Math.log(Math.min(...base))-1.5:k==="corr"?-1:0,hi=log?Math.log(Math.max(...base))+1.5:k==="corr"?1:1.6;
       const vals=j.cells.map(([v,z])=>k==="corr"?t.corr[z]:k==="sd"?t.stats[z].sd:Math.log(v)+(k==="true"?j.truth[z]:t.stats[z].mean));
       id("plates").innerHTML=[0,1,2].map(z=>`<div>K = ${41+z}<div class="vl-sheet">${vals.slice(z*25,z*25+25).map((x,i)=>{
         const n=i+z*25;
         return `<button type="button" data-jcell="${n}" style="background:${x==null?"#758392":color((x-lo)/(hi-lo))};border-right-width:${faults.has(n+"X")?4:0}px;border-bottom-width:${faults.has(n+"Y")?4:0}px" aria-label="${n+1} · ${f(log?Math.exp(x):x)}"></button>`;
       }).join("")}</div></div>`).join("");
       id("key").textContent=log?f(Math.exp(lo))+" – "+f(Math.exp(hi))+" mD · log":lo+" – "+hi;
       function inspect(n){
         picked=n;const [v,z]=j.cells[n];
         id("plates").querySelector("[aria-pressed=true]")?.removeAttribute("aria-pressed");
         id("plates").querySelector('[data-jcell="'+n+'"]').setAttribute("aria-pressed","true");
         id("pick").textContent=`Zone ${z+1}　k* ${f(v*Math.exp(j.truth[z]))}　k̂ ${f(v*Math.exp(t.stats[z].mean))} mD　ρ ${f(t.corr[z])}　σ ${f(t.stats[z].sd)}`;
       }
       id("plates").onclick=e=>{if(e.target.hasAttribute("data-jcell"))inspect(+e.target.dataset.jcell)};inspect(picked);
     }
     id("pass").value="3";id("pass").onchange=id("show").onchange=draw;draw();
     id("invout").onclick=()=>csv("joint-synthetic",j.trace.flatMap(t=>t.stats.slice(0,12).map((v,i)=>({pass:t.pass,zone:i+1,truth:j.truth[i],...v,mTruth:p.factor,mMean:t.M.mean,mP10:t.M.p10,mP90:t.M.p90,rho:t.corr[i]}))));
   }
   function surrogateView(){
     const hi=Math.max(...s.validation.flatMap(v=>[v.exact,v.approx]))*1.03,lo=.97*Math.min(...s.validation.flatMap(v=>[v.exact,v.approx]));
     const X=x=>62+470*(x-lo)/(hi-lo),Y=y=>296-260*(y-lo)/(hi-lo);
     view.innerHTML=`<h3>${l("高斯核岭回归|Gaussian kernel ridge|ガウス核リッジ|Régression ridge à noyau gaussien")}</h3>
      ${cards([["RMSE",s.error,"MPa · n = 24"],["Δt",s.totalMs,"ms · KRR"],["T / Tₖ",a?a.ms/s.totalMs:null,a?f(a.ms)+" ms · direct":"—"]])}
      <svg id="vf-parity" viewBox="0 0 610 358" role="img" aria-label="KRR / TPFA">
      <g font-size="13" fill="currentColor"><text x="15" y="18">KRR · MPa</text><text x="446" y="351">TPFA · MPa</text>
      ${[0,.25,.5,.75,1].map(t=>{const v=lo+t*(hi-lo);return `<text x="55" y="${Y(v)+4}" text-anchor="end">${v.toFixed(3)}</text><text x="${X(v)}" y="320" text-anchor="middle">${v.toFixed(3)}</text><path stroke="currentColor" opacity=".15" d="M62 ${Y(v)}H532 M${X(v)} 36V296"/>`}).join("")}</g>
      <path d="M62 296L532 36" stroke="#228b86" stroke-dasharray="5 4" stroke-width="2"/>
      ${s.validation.map(v=>`<circle r="5" fill="#417deb" opacity=".75" cx="${X(v.exact)}" cy="${Y(v.approx)}"><title>${f(v.exact)} / ${f(v.approx)}</title></circle>`).join("")}</svg>
      <p>${l("每点为一个独立检查样本。预测目标是训练期压力 RMSE，虚线表示预测等于求解器结果。|Independent check points. Predict training pressure RMSE. Dashes indicate equality with the solver.|独立評価点。訓練圧力 RMSE を予測。破線は数値解との一致。|Contrôles indépendants de la RMSE de calage. Les tirets indiquent l’égalité.")}</p>`;
     wide.innerHTML=`<h3>${l("候选筛选耗时|Screening time|候補選択時間|Durée du classement")}</h3>
      ${table(["ms","N","Time"],[["Train + check",p.samples+24,s.trainCheckMs],["KRR",p.pool,s.predictMs],["TPFA",12,s.verifyMs],["Direct",p.pool,a?.ms??null]])}
      <p class="ss-warn">${l("加速比仅比较筛选耗时，包含训练、检查和前 12 项复核。完整扫描仅用于审计，启用时会增加总耗时。关闭时不推算加速比。|Ratio covers training, checks and top-12 re-solves. Optional direct sweep adds runtime and is used only for audit. No ratio without it.|比率は訓練・検証・上位12件再計算込み。全探索は監査用で追加時間。無効時は比率なし。|Rapport incluant apprentissage, contrôle et 12 recalculs. Balayage optionnel pour audit, sans rapport si désactivé.")}</p>
      <p>ΔRMSE = ${f(a?.regret)} MPa　·　#${s.chosen.i+1} / ${p.pool}</p>
      ${table(["ID","KRR · MPa","TPFA · MPa"],s.shortlist.map(v=>[v.i+1,v.pred,v.value]))}`;
   }
   function draftView(){
     const charts=`<h2>${l("图 1 · 井下压力|Figure 1 · Gauge pressure|図1・坑内圧力|Figure 1 · Pressions")}</h2>${legend}${curve(b,0)}${curve(b,1)}`;
     const html=`<!doctype html><html lang="${document.documentElement.lang}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${paper.title}</title><style>body{font:15px/1.65 system-ui;color:#172b44;margin:4% auto;padding:0 4%;max-width:880px;overflow-wrap:anywhere}small,h2{color:#0c6d77}h1{font-size:26px}h2{font-size:18px;break-after:avoid}a{color:#215cb8}table{font-size:13px;border-collapse:collapse;width:100%}td{padding:4px;text-align:right;border-bottom:1px solid #d2dfe8}td:first-child{text-align:left}tr:first-child{font-weight:bold}svg,table{break-inside:avoid}.ss-legend i{display:inline-block;width:13px;height:8px;margin:0 6px;print-color-adjust:exact}svg{width:100%}@page{margin:15mm}@media print{body{font-size:10pt;margin:0;padding:0}button{display:none}td{font-size:9pt}}</style><button onclick="window.print()">PDF / Print</button>${paper.html}${charts}</html>`;
     view.innerHTML=`<div class="svr-row">${button("paperhtml","HTML / PDF",true)}${button("papermd","Markdown")}${button("paperjson","JSON")}</div>
     <p>${l("打开导出的 HTML，点击 PDF / Print 保存论文。|Open the exported HTML and choose PDF / Print.|HTML を開いて PDF / Print を選択。|Ouvrir le fichier HTML et choisir PDF / Print.")}</p>
     <article class="j-article">${paper.html}${charts}</article>`;
     id("paperhtml").onclick=()=>file("draft.html",html,"text/html;charset=utf-8");
     id("papermd").onclick=()=>file("draft.md",paper.md,"text/markdown;charset=utf-8");
     id("paperjson").onclick=()=>file("joint.json",JSON.stringify({revision:VolveBuild.volveHash,...r}),"application/json");
   }
   function switchView(k){
     stop();wide.replaceChildren();headings.forEach((_,i)=>id("jp"+i).setAttribute("aria-pressed",String(i===k)));
     [historyView,inverseView,surrogateView,draftView][k]();
   }
   headings.forEach((_,i)=>id("jp"+i).onclick=()=>switchView(i));switchView(0);
 }
 let timer=null;
 function stop(){clearInterval(timer);timer=null}
 return {form,bind,start,show};
};
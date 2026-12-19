"use strict";
(()=>{
const root=document.getElementById("bench"),q=s=>root.querySelector(s);
const lang=["zh","en","ja","fr"].indexOf(document.documentElement.lang.slice(0,2));
const L=s=>s.split("|")[lang]||s.split("|")[0];
const f=x=>x==null?"—":typeof x==="number"?(x!==0&&Math.abs(x)<.0001?x.toExponential(2):String(+x.toPrecision(5))):x;
const {source,hash,dataHash,inlandHash}=FrontierBuild;
const selectedHash=r=>r.dataset===0?inlandHash:dataHash;
const archives=[
 L("美国内陆三州 · 默认|Three inland US states|米国内陸3州|Trois États intérieurs des États-Unis"),
 L("北海三油田 · 历史对照|North Sea fields · comparison|北海3油田・対照|Mer du Nord · comparaison")
];
const geoType=r=>r.dataset===0?L("州|State|州|État"):L("油田|Field|油田|Champ");
const studies={
 amr:["自适应网格|Adaptive mesh|適応格子|Maillage adaptatif",
 "加密前缘能节省多少单元更新？|How much work does front refinement save?|前線細分化で計算量はどう変わるか？|Quel gain en raffinant le front ?",
 [["mob","流度比 M|Mobility M|流動度比 M|Mobilité M",4,1,6,1],["threshold","跳变阈值|Jump threshold|閾値|Seuil",.025,.005,.15,.005]],
 "一维无量纲油水驱替，初始有效水饱和度为零，左侧注水、右侧自由流出。每四步按邻域饱和度差二分或合并相邻同胞，保持体积守恒。所有网格同时间步，在 256 个中心对照解析熵解。更新次数不含重构开销。|1D effective saturation starts at zero. Water enters at left and exits freely at right. Split or merge siblings conservatively every four steps by local jumps. Same time step for all meshes. Compare with the entropy solution at 256 centres. Counts exclude remeshing.|無次元一次元、初期有効水飽和率ゼロ。左から注水、右は自由流出。4ステップごとに飽和率差で分割・保存的統合。共通時間刻みと256点で解析解を検証。格子再構成費用は除外。|Saturation effective initiale nulle en 1D. Eau à gauche, sortie libre à droite. Division ou fusion conservative tous les quatre pas selon les sauts locaux. Même pas de temps, comparaison à la solution entropique en 256 points. Reconfiguration exclue du comptage.",
 "∂τ S + ∂x f(S) = 0 · f = MS² / [MS² + (1−S)²]\nS★ = 1/√(1+M) · x★ = τ f(S★)/S★ · Δτ = 1/3200",
 "https://doi.org/10.1016/0021-9991(89)90035-1"],
 pinn:["三维两相 PINN|3D phase PINN|三次元 PINN|PINN 3D",
 "仅用输运方程训练，水饱和度误差多大？|Can the transport residual recover saturation?|輸送残差だけで飽和率を再現できるか？|Le résidu de transport suffit-il ?",
 [["epochs","训练轮数|Epochs|反復数|Itérations",800,100,2000,100],["seed","种子|Seed|シード|Graine",37,1,99999,1]],
 "三维无量纲油水输运，等黏度、线性相渗，已知压力场，横向无流。18 个 tanh 节点以 Adam 最小化方程残差，硬约束初始和入口条件。解析解仅作检验。无压力联合训练、重力或毛管力，不能代表非线性前缘。|Dimensionless 3D oil and water transport. Equal viscosity, linear relative permeability, prescribed pressure and no transverse flow. Adam fits the PDE residual with 18 tanh units and hard initial and inlet values. Analytic solution for validation only. No learned pressure, gravity, capillarity or nonlinear shock.|無次元三次元油水輸送。等粘度、線形相対浸透率、既知圧力、横流れなし。初期・入口値を固定し18個の tanh と Adam で残差を学習。解析解は検証専用。圧力学習・重力・毛管力・非線形衝撃波なし。|Transport 3D adimensionnel, viscosités égales, perméabilités relatives linéaires, pression imposée, sans flux transverse. Adam minimise le résidu avec 18 neurones tanh et des conditions initiales et d’entrée imposées. Solution analytique pour validation. Sans apprentissage de pression, gravité, capillarité ni choc.",
 "p=1−x · v=0.17+0.16y+0.13z+0.07yz · ∂t Sw + v ∂x Sw = 0 · So=1−Sw\nS₀=0.16+(0.42+0.11y+0.09z)x² · Sw=S₀+txNθ · S*=S₀(max(0,x−vt),y,z)",
 "https://doi.org/10.1016/j.jcp.2018.10.045"],
 co2:["CO₂ 与盐水|CO₂ and brine|CO₂ と塩水|CO₂ et saumure",
 "停注后，浮力将游离相带到哪里？|Where does CO₂ migrate after shut-in?|圧入停止後に CO₂ はどこへ移動するか？|Où migre le CO₂ après l’arrêt ?",
 [["rate","注入量|Injection|圧入量|Injection",30,5,55,1,"m³/d"],["perm","kh",100,30,200,5,"mD"]],
 "封闭二维剖面。下部注入 CO₂，上部等体积采出混合物，第 180 天停井。分相势迎风、隐式压力、显式饱和度。对照关闭重力并另做时间步加密。两相不可混溶、定密度，无溶解、毛管、滞后或泄漏。域内库存不能作为永久封存量。|Sealed 2D section. Lower CO₂ injection balances upper mixture withdrawal until day 180. Phase-potential upwinding, implicit pressure and explicit saturation. Zero-gravity control and time refinement. Immiscible constant-density phases without dissolution, capillarity, hysteresis or leaks. Inventory does not measure permanent storage.|閉鎖二次元断面。下部圧入と上部等量生産は180日で停止。相ポテンシャル風上法、圧力陰解法、飽和率陽解法。無重力対照と時間細分化。非混和、密度一定。溶解・毛管・履歴・漏洩なし。永久貯留量は評価しない。|Coupe 2D fermée. Injection basse et soutirage égal en haut jusqu’au jour 180. Amont par potentiel de phase, pression implicite, saturation explicite. Contrôle sans gravité et pas raffiné. Phases immiscibles à densité fixe, sans dissolution, capillarité, hystérésis ni fuite. Stock transitoire.",
 "300 × 30 m · W=25 m · φ=0.22 · kv/kh=0.1 · ρg,w=680,1030 kg/m³ · μg,w=0.06,0.55 cP\nqα = T λα,up Δ(p − ραgz) · z ↓ · krg=(Sg/0.8)² · krw=(1−Sg/0.8)²\nPV ΔSg/Δt = Qg − Σ qg · P′ = P − ρwgz − C · P′prod=0",
 "https://sccs.stanford.edu/sites/g/files/sbiybj17761/files/media/file/15m1020988_0.pdf"],
 field:["产量预测与论文|Forecast & paper|生産予測と論文|Prévisions et article",
 "平滑预测能否超过过去一年的均值？|Can smoothing beat a trailing mean?|平滑化は過去12か月平均を上回るか？|Le lissage dépasse-t-il la moyenne mobile ?",
 [["start","起始年|First year|開始年|Début",2020,2020,2022,1],["stop","结束年|Last year|終了年|Fin",2024,2023,2024,1]],
 "每年初用过去两个年度滚动选参，再用全部历史拟合，预测 12 个月。按年份整组重采样。年份少且训练窗重叠，区间仅供探索。|Tune on the two prior annual folds, then refit on all past observations for a 12-month forecast. Resample whole years. Few years and overlapping training windows limit inference.|直前2年の検証で平滑係数を選び、全履歴から12か月予測。年単位で再標本化。年数が少なく学習期間も重なるため探索的評価に限定。|Réglage sur les deux années précédentes, puis ajustement sur le passé pour prédire douze mois. Rééchantillonnage annuel groupé. Peu d’années et fenêtres communes limitent les conclusions.",
 "MAE = Σ |q − q̂| / 12 · Δ (pp) = 100 (MAE_EWMA − MAE_12M) / q̄₁₂\nα ∈ {0.05, 0.1, 0.2, 0.35, 0.5, 0.7, 0.9} · 2015–2024",null]
};
const options=labels=>labels.map((s,i)=>`<option value="${i}">${s}</option>`).join("");
const table=(cols,rows)=>`<div class="bb-scroll" tabindex="0"><table><thead><tr>${cols.map(c=>"<th>"+c+"</th>").join("")}</tr></thead><tbody>${rows.map(r=>"<tr>"+r.map(x=>"<td>"+f(x)+"</td>").join("")+"</tr>").join("")}</tbody></table></div>`;
const colors=["#119493","#5089ed","#b46dc7","#c08c45"];
function chart(rows,cols,labels,axis){
 const vals=rows.flatMap(a=>cols.map(i=>a[i])),hi=Math.max(1e-10,...vals)*1.05,lo=Math.min(0,...vals);
 const px=i=>82+442*(rows[i][0]-rows[0][0])/(rows.at(-1)[0]-rows[0][0]),py=y=>183-162*(y-lo)/(hi-lo);
 return `<div class="bb-key">${axis} ${labels.map((s,i)=>`<span><b style="background:${colors[i]}"></b>${s}</span>`).join("")}</div><svg viewBox="0 0 560 224">
 ${[0,.5,1].map(j=>{const y=lo+(hi-lo)*j;return `<path d="M82 ${py(y)}H524" stroke="currentColor" opacity=".22"/><text x="76" y="${py(y)+5}" text-anchor="end">${+y.toPrecision(3)}</text>`}).join("")}
 ${cols.map((c,i)=>`<polyline fill="none" stroke="${colors[i]}" stroke-width="2.5" stroke-dasharray="${i===0?"none":i===1?"7 3":"3 3"}" points="${rows.map((r,j)=>px(j)+","+py(r[c])).join(" ")}"/>`).join("")}
 ${rows.map((a,i)=>`${(i%Math.ceil(rows.length/5)===0&&i<rows.length-2)||i===rows.length-1?`<text x="${px(i)}" text-anchor="middle" y="207">${+a[0].toPrecision(3)}</text>`:""}<rect x="${px(i)-221/(rows.length-1)}" width="${442/(rows.length-1)}" height="188" fill="transparent"><title>${a[0]} · ${cols.map((c,j)=>labels[j]+" "+f(a[c])).join(" / ")}</title></rect>`).join("")}</svg>`;
}
function map(a,nx,ny,max,unit,signed=false){
 const h=240/ny,w=480/nx;
 return `<svg viewBox="0 0 524 278">${a.map((v,i)=>{
   const s=Math.min(1,Math.abs(v)/max),fill=signed?`hsl(${v<0?206:295} 72% ${96-58*s}%)`:`hsl(${185+42*s} 69% ${92-62*s}%)`;
   return `<rect width="${w-1}" height="${h-1}" x="${22+(i%nx)*w}" y="${6+Math.floor(i/nx)*h}" fill="${fill}"><title>${i%nx+1}, ${Math.floor(i/nx)+1} · ${f(v)} ${unit}</title></rect>`;
 }).join("")}<text x="262" y="269" text-anchor="middle">${unit}</text></svg>
 <div class="bb-key">${signed?"−"+f(max):0} <span class="ft-scale ${signed?"ft-div":""}"></span> ${f(max)}</div>`;
}
function stats(id,r){
 const a=r.rows.at(-1);
 if(id==="amr")return [[L("末期单元数|Final cells|最終格子数|Mailles finales"),a[1]],["L₁ · AMR",a[3]],["L₁ · 256",a[4]],[L("减少的更新量|Updates saved|更新削減|Économie")+" (%)",r.saved*100]];
 if(id==="pinn")return [["RMSE · Sw (t=1)",a[1]],["RMS · PDE",a[3]],["RMSE · S₀",a[2]],["Sw ∉ [0,1]",r.rows.reduce((s,x)=>s+x[6],0)]];
 if(id==="co2")return [["CO₂ · t (600 d)",a[3]],["z̄ · m",a[4]],["z̄ (g=0) · m",a[8]],["max |ΔM| · t",r.balance]];
 return [["EWMA < 12M",r.wins+" / "+r.scores.length],["Δ · pp",r.effect],["P₂.₅ · pp",r.lo],["P₉₇.₅ · pp",r.hi]];
}
function save(name,data){
 const a=document.createElement("a");
 a.href=URL.createObjectURL(new Blob([data],{type:"text/plain;charset=utf-8"}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2500);
}
function fields(r){
 const paper=fieldPaper(r,hash,selectedHash(r));
 const land=r.dataset===0;
 const scope=land
  ?L("美国内陆三州的原油月产量汇总。千桶乘以 1,000 再除以当月天数，单位 bbl/d。州级趋势不能直接代表单个油藏。|Monthly crude totals for three inland US states. Multiply thousands of barrels by 1,000 and divide by calendar days for bbl/d. State trends cannot identify individual reservoirs.|米国内陸3州の月別原油総量。千バレルを1,000倍し月の日数で割ると bbl/d。州集計から個別の油層特性は識別できません。|Totaux mensuels de brut de trois États intérieurs américains. Multiplier les milliers de barils par 1 000 et diviser par les jours du mois pour obtenir des bbl/d. Les totaux ne décrivent pas un réservoir individuel.")
  :L("历史对照采用北海三个油田的净油月产量。标准立方米除以当月天数得到 Sm³/d。|Historical comparison on three North Sea fields. Divide monthly net oil in Sm³ by calendar days for Sm³/d.|北海3油田の比較。月間純産油量を月の日数で割り Sm³/d に換算。|Comparaison sur trois champs de mer du Nord. Diviser les volumes mensuels nets par les jours du mois pour obtenir des Sm³/d.")+" · NLOD 2.0";
 const links=r.sources.map((url,i)=>`<a href="${url}">${land?r.matrix[i][0]:"FactPages"} ↗</a>`).join("　");
 q("#ft-sources").innerHTML=`<p>${scope}</p>${L("数据来源|Data sources|データ出典|Sources")} · ${links}`;
 q("#bb-draw").innerHTML=`<p class="bb-find">${L("Δ 小于零表示 EWMA 误差更低。|Negative Δ favours EWMA.|Δ が負なら EWMA の誤差が小さい。|Un Δ négatif favorise EWMA.")} ${r.lo<=0&&r.hi>=0?L("重采样区间包含零，优势不确定。|The interval spans zero. The advantage is uncertain.|区間はゼロを含み、優位性は不明。|L’intervalle inclut zéro. Gain incertain."):""} N = ${r.draws}</p>
 <div class="bb-pair"><div><select id="ft-year" aria-label="${L("区域与年份|Series and year|地域と年|Série et année")}">${options(r.scores.map(a=>a.name+" · "+a.year))}</select><div id="ft-forecast"></div></div>
 <div><h3>MAE · ${r.unit}</h3>${table([geoType(r),"EWMA","12M","Seasonal","Arps"],r.matrix)}
 <div class="ft-bars">${r.diffs.map((d,i)=>`<div>${r.years[i]}<span><i style="width:${49*Math.abs(d)/(Math.max(...r.diffs.map(Math.abs))||1)}%;${d<0?"right:50%;background:#129995":"left:50%;background:#a473ba"}"></i></span>${f(d)} pp</div>`).join("")}</div></div></div>
 <div class="svr-row"><button id="ft-paper" class="svr-primary">${L("下载英文论文草稿|English manuscript|英語論文草稿|Article en anglais")} · MD</button><button id="ft-print">PDF · ${L("打印草稿|Print draft|印刷|Imprimer")}</button></div>
 <details id="ft-preview"><summary>${L("审阅英文稿与逐年误差|Review draft and annual errors|草稿と各年誤差|Relire le texte et les erreurs")}</summary><article lang="en"></article></details>`;
 const sel=q("#ft-year");sel.onchange=()=>{
   const a=r.scores[sel.value];
   q("#ft-forecast").innerHTML=chart(r.rows.filter(x=>x[0]===a.name&&Math.floor(x[1]/100)===a.year).map(x=>[x[1]%100,...x.slice(2,6).map(v=>land?v/1000:v)]),[1,2,3,4],[L("实测|Observed|実測|Mesure"),"EWMA","12M","Seasonal"],land?"10³ bbl/d":r.unit)+"α = "+a.alpha+" · Δ = "+f(a.delta)+" pp";
 };sel.value=r.scores.length-1;sel.onchange();
 const article=q("#ft-preview article");
 for(const part of paper.trim().split("\n\n")){
   if(part.startsWith("|")){
     const [head,,...values]=part.split("\n").map(row=>row.slice(1,-1).split("|").map(s=>s.trim()));
     article.insertAdjacentHTML("beforeend",table(head,values));
   }else{
     const node=document.createElement(part.startsWith("#")?"h3":"p");
     node.textContent=part.replace(/^#+ /,"");article.append(node);
   }
 }
 q("#ft-paper").onclick=()=>save("field-paper.md",paper);
 q("#ft-print").onclick=()=>{
   const preview=document.createElement("iframe");preview.title="Print";preview.className="ft-print";
   document.body.append(preview);
   const doc=preview.contentDocument;
   doc.title="Subtervium · Production forecasts";
   const style=doc.createElement("style");
   style.textContent="@page{margin:18mm}body{font:11pt/1.45 Georgia;overflow-wrap:anywhere}h3{break-after:avoid}h3:first-child{font-size:17pt}table{border-collapse:collapse;width:100%;font:9pt monospace}td,th{padding:4px;border-bottom:1px solid #ccc;text-align:right}tr{break-inside:avoid}";
   doc.head.append(style);doc.body.append(article.cloneNode(true));
   preview.contentWindow.onafterprint=()=>preview.remove();preview.contentWindow.print();
 };
}
let timer;
function render(id,r){
 if(id==="field")return fields(r);
 const isP=id==="pinn",isC=id==="co2",frames=r.frames;
 q("#bb-draw").innerHTML=`<div class="bb-pair"><div><div class="svr-row">
 ${isP?`<select aria-label="Layer" id="ft-z">${options([1,2,3,4,5,6].map(v=>"z · "+v+"/6"))}</select>`:""}
 ${isC||isP?`<select id="ft-property" aria-label="Property">${options(isC?["Sg","P′ · MPa","Sg (g=0)"]:["Sw","So","Sw*","Sw − Sw*"])}</select>`:""}
 <input id="bb-time" type="range" min="0" max="${frames.length-1}" value="${frames.length-1}" aria-label="Time"><button id="bb-play" aria-label="Play / pause">▶</button><output></output></div>
 <div id="ft-map"></div></div><div id="ft-right"></div></div>`;
 const slider=q("#bb-time"),play=q("#bb-play");
 if(isP)q("#ft-z").value=2;
 const absMax=arr=>Math.max(1e-10,...arr.map(Math.abs));
 const span=isC?absMax(frames.flatMap(a=>a.p)):isP?absMax(frames.flatMap(a=>a.sw.map((v,i)=>v-a.truth[i]))):1;
 function update(){
   const i=+slider.value,a=frames[i],b=r.rows[i],k=+q("#ft-property")?.value;
   q("#bb-draw output").textContent=(isC?"":isP?"t = ":"τ = ")+f(b[0])+(isC?" d":"");
   if(isP){
     const n=r.nx*r.ny,j=n*Number(q("#ft-z").value);
     const x=[a.sw,a.sw.map(s=>1-s),a.truth,a.sw.map((s,i)=>s-a.truth[i])][k];
     q("#ft-map").innerHTML=map(x.slice(j,j+n),r.nx,r.ny,k===3?span:1,"x → · y ↓ · z = "+f((j/n+.5)/r.nz),k===3);
   }else if(isC){
     q("#ft-map").innerHTML=map([a.sg,a.p,r.control.frames[i].sg][k],r.nx,r.nz,k===1?span:.8,"x → 300 m · z ↓ 30 m",k===1);
   }else{
     const points=a.target.map((s,j)=>[(j+.5)/256,s,a.amr[j],a.base[j]]);
     q("#ft-map").innerHTML=chart(points,[1,2,3],["S*","AMR","16"],"S(x)")+
     `<svg viewBox="0 0 560 35">${[...a.edges,256].map(x=>`<path d="M${82+442*x/256} 0v25" stroke="currentColor"/>`).join("")}</svg> N = ${b[1]} · L₁ = ${f(b[3])}`;
   }
 }
 q("#ft-right").innerHTML=isP?chart(r.rows, [1,2,3],["PINN","S₀","PDE"],"RMS(t)")+chart(r.loss,[1],["PDE"],"RMS · epoch"):
 isC?chart(r.rows.slice(1),[4,8,9],["Δt ≤ 1 d","g = 0","Δt ≤ 2 d"],"z̄ (m) · t (d)")+chart(r.rows,[1,3,5],[L("注入|Injected|圧入|Injecté"),L("库存|Inventory|残量|Stock"),L("顶层|Top layer|上層|Sommet")],"t CO₂ · d"):
 chart(r.rows,[2,3,4],["16","AMR","256"],"L₁(τ)")+chart(r.rows,[1],["N"],"N(τ)");
 slider.oninput=update;
 for(const select of q("#bb-draw").querySelectorAll("select"))select.onchange=update;
 play.onclick=()=>{
   if(timer){clearInterval(timer);timer=null;play.textContent="▶";return}
   play.textContent="Ⅱ";timer=setInterval(()=>{slider.value=(+slider.value+1)%frames.length;update();if(slider.value===slider.max)play.click()},380);
 };
 update();
}
let worker;
const cache={},settings={};
function open(){
 const id=Object.hasOwn(studies,location.hash.slice(1))?location.hash.slice(1):"amr";
 const [,question,params,notes,eq,ref]=studies[id];
 const origin=id==="field"?L("公开历史数据|Public production data|公開生産データ|Données publiques"):L("合成数值实验|Synthetic simulation|合成数値実験|Simulation synthétique");
 function stop(){worker?.terminate();worker=null;clearInterval(timer);timer=null}
 stop();
 root.innerHTML=`<div class="bb-tabs">${Object.entries(studies).map(([k,x],i)=>`<a href="#${k}" ${k===id?'aria-current="page"':""}>0${i+1}　${L(x[0])}</a>`).join("")}</div>
 <div class="bb-top"><div><small>${origin}</small><h2>${L(question)}</h2></div>
 <form class="svr-row">${id==="field"?`<label style="flex:1 1 100%">${L("数据集|Dataset|データセット|Jeu de données")}<select name="dataset" id="ft-dataset" style="display:block;width:100%">${options(archives)}</select></label>`:""}${params.map(([name,s,d,min,max,step,u])=>`<label>${L(s)} ${u||""}<input name="${name}" type="number" required min="${min}" max="${max}" step="${step}" value="${settings[id]?.[name]??d}"></label>`).join("")}<button class="svr-primary">${L("重新计算|Run study|再計算|Relancer")}</button></form></div>
 <div role="status"></div><section id="bb-results" hidden><div class="bb-stats"></div><div id="bb-draw"></div>
 <details><summary>${L("数据与版本|Data & revision|データと版|Données et version")}</summary><div id="ft-table"></div></details>
 <div class="svr-row"><button id="ft-csv">CSV</button><button id="ft-json">JSON</button></div></section>
 <div class="bb-note"><div id="ft-sources"></div><p>${L(notes)}</p><code>${eq}</code>${ref?`<a href="${ref}">${L("参考资料|Reference|参考文献|Source")} ↗</a>`:""}　<a href="research-bench.html">${L("科研验证中心|Validation lab|研究検証|Validation")} ↗</a></div>`;
 const form=q("form"),status=q("[role=status]"),result=q("#bb-results");
 function show({v,r}){
   status.textContent="";
   q(".bb-stats").innerHTML=stats(id,r).map(([s,x])=>`<div>${s}<strong>${f(x)}</strong></div>`).join("");
   render(id,r);
   q("#ft-table").innerHTML=table(r.columns,r.rows)+"<code>SHA-256 "+hash+"</code>"+(id==="field"?"<code>Data SHA-256 "+selectedHash(r)+"</code>":"");
   q("#ft-csv").onclick=()=>save(id+".csv",[r.columns,...r.rows].join("\n"));
   q("#ft-json").onclick=()=>save(id+".json",JSON.stringify({id,v,hash,dataHash:id==="field"?selectedHash(r):undefined,origin,ref:ref||r.sources,result:r}));
   result.hidden=false;
 }
 function reset(){stop();result.hidden=true;q("#ft-sources").textContent="";delete cache[id]}
 function run(){
   reset();
   const v=settings[id]=Object.fromEntries([...new FormData(form)].map(([k,s])=>[k,+s]));
   status.textContent=L("正在计算|Running|計算中|Calcul")+" …";
   const url=URL.createObjectURL(new Blob([source],{type:"text/javascript"}));
   const job=worker=new Worker(url);URL.revokeObjectURL(url);
   job.onmessage=({data:d})=>{
     if(job!==worker)return;
     if(d.step){status.textContent=d.step+" / "+d.total;return}
     stop();if(d.error)status.textContent=d.error;else show(cache[id]={v,r:d.result});
   };
   job.onerror=e=>{status.textContent=e.message;stop()};
   job.postMessage({id,v});
 }
 form.onsubmit=e=>{e.preventDefault();run()};
 form.oninput=()=>{reset();status.textContent=L("参数已修改，请重新计算。|Inputs changed. Run again.|再計算してください。|Paramètres modifiés. Relancer.")};
 if(id==="field"){
   const sel=q("#ft-dataset");
   sel.value=settings[id]?.dataset??0;
   sel.onchange=()=>form.requestSubmit();
 }
 if(cache[id])show(cache[id]);else run();
}
window.addEventListener("hashchange",open);open();
})();

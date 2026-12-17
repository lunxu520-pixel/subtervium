"use strict";
(()=>{
 const root=document.getElementById("bench");
 const lang=["zh","en","ja","fr"].indexOf(document.documentElement.lang.slice(0,2));
 const L=s=>s.split("|")[lang]||s.split("|")[0],q=s=>root.querySelector(s);
 const f=x=>typeof x==="number"?Math.abs(x)<.001&&x!==0?x.toExponential(3):String(+x.toPrecision(6)):x;
 const specs={
 drive:["三维水驱|3D waterflood|三次元水攻法|Injection 3D",
 "时间步加密会改变累计产油量吗？|Does time refinement change oil recovery?|時間刻みと累計産油量の関係は？|Le pas de temps change-t-il la récupération ?",
 "三层 Voronoi 棱柱，外边界封闭。顶层注水、底层等量采液。无重力与毛管力，压力隐式、饱和度显式迎风。同步减半步长上限和流出孔隙体积分数。|Three extruded Voronoi layers with sealed boundaries. Balanced top injection and bottom production. Implicit pressure and explicit upwind transport without gravity or capillarity. Halve both step and pore turnover limits.|外周閉鎖の三層ボロノイ柱。上層圧入と下層生産は等量。重力・毛管力なし。圧力陰解法と飽和率陽的風上法。時間刻みと流出率の上限を半減。|Trois couches de prismes de Voronoï fermées au bord. Injection en haut et soutirage égal en bas. Pression implicite et transport amont explicite sans gravité ni capillarité. Deux limites de pas divisées par deux.",
 "400 × 300 × 12 m · φ = 0.20 · μw/o = 0.7 / 3 cP · Pprod = 20 MPa · Sw₀ = Sor = 0.2\nS = (Sw − 0.2)/0.6 · λw = S²/μw · λo = (1−S)²/μo\nΣ Tij(pi−pj) = qi · PV ΔSw/Δt = qw − Σ fw,up qij",
 [["rate","注水量|Injection|圧入量|Débit",200,100,400,10,"m³/d"],["ratio","kv / kh",.05,.001,.2,.001,""]],"research-studies.html#flood"],
 neural:["非均质 PINN|Layered PINN|不均質 PINN|PINN hétérogène",
 "初始化和渗透率反差怎样影响压力误差？|How do initialization and contrast affect pressure error?|初期値と浸透率比が圧力誤差に与える影響は？|Quel effet du contraste et de l’initialisation sur l’erreur ?",
 "在同一方形域对比三组渗透率比和三个种子，硬约束定压边界。用解析解检验稳态单相 PINN 和面心差分。仅适用于连续渗透率。|Three permeability ratios and three seeds on a square with hard pressure boundaries. Check steady single-phase PINN and face-centred differences against an analytic solution. Smooth permeability only.|正方形の固定圧力境界で浸透率比とシードを各三種比較。定常単相の PINN と面中心差分を解析解で検証。連続浸透率のみ。|Trois contrastes et trois graines sur un carré à pressions imposées. PINN monophasique stationnaire et différences aux faces comparés à la solution analytique. Perméabilité lisse.",
 "k = 100 Rʸ mD · ∇²u + ln(R) uᵧ = 0 · p = 18 + 5u MPa\nu* = 1−x + 0.35 sin(πx) R^((1−y)/2) sinh(ωy)/sinh(ω) · ω² = π² + ln²(R)/4\nR ∈ {1/r, 1, r} · 500 m · Adam · 10² → 41² · seeds 37–39",
 [["ratio","r · kN/kS",8,2,20,1,""],["epochs","训练轮数|Epochs|学習回数|Itérations",500,50,2000,50,""]],"geosphere.html#layers"],
 carbon:["地热与 CO₂|Heat & CO₂|地熱と CO₂|Chaleur et CO₂",
 "切换清水后，溶解态示踪剂还剩多少？|How much tracer remains after the flush?|清水置換後の残留量は？|Quelle masse reste après rinçage ?",
 "定压冷水驱，先注溶解态 CO₂ 再切换清水。固定外缘平面应变，渗透率滞后更新。粗网格比较有无反馈，再加密网格和时间步。忽略反应、游离相及密度变化。余量不代表永久封存。|Pressure-driven cold injection switches from dissolved CO₂ to clean water. Fixed-rim plane strain, lagged permeability. Test feedback on the coarse grid, then refine space and time. Passive tracer only, no reaction, free phase or density change. Inventory is not permanent storage.|定圧冷水に溶解 CO₂ を添加後、清水に切替。外縁固定の平面ひずみ、浸透率は逐次更新。粗格子で連成を比較後、時空間を細分化。反応・遊離相・密度変化なし。残量は永久貯留量ではありません。|Injection froide à pression imposée, puis rinçage. Déformation plane à bord fixe et perméabilité retardée. Comparer le couplage à maillage égal puis raffiner. Traceur passif sans réaction, phase libre ni changement de densité. Le stock est transitoire.",
 "400 × 280 × 15 m · 24 → 21 MPa · 150 / 50 °C · 4 → 0 kg/m³\nkⁿ⁺¹ = k₀ exp(γ εᵥⁿ) · φ ∂C/∂t + ∇·(uC) = 0\n10² × 24 → 16² × 48 · ΔM = Min − Mout",
 [["stop","脉冲时长|Pulse length|圧入期間|Durée",6,1,12,1,"yr"],["gamma","γ",120,0,150,5,""]],"geosphere.html#carbon"],
 transfer:["跨油田验证|Field transfer|油田間検証|Transfert",
 "其他油田选出的模型能超过本地基线吗？|Can selection on other fields beat a local baseline?|他油田で選んだモデルは基準を上回るか？|La sélection sur d’autres champs bat-elle la référence ?",
 "轮流留出一个油田。其余两田从 2020 年到目标年前一年滚动验证，按归一化 MAE 选模型。仅用目标田预测年前的历史重新拟合。对照为过去 12 月均值和本地两年选模。仅三个油田。|Hold out each field. Select by normalized MAE on prior years starting in 2020 on the other two fields. Refit on the target’s past only. Compare with its 12-month mean and two-year local selection. Three fields only.|一油田ずつ除外し、残り二油田の2020年から前年までの正規化 MAE でモデルを選択。対象油田の過去のみで再推定。12か月平均と現地2年選択を比較。三油田のみ。|Sélection par MAE normalisée sur les deux autres champs de 2020 à l’année précédente. Réajustement sur le passé de la cible. Comparaison à sa moyenne sur 12 mois et au choix local sur deux ans. Trois champs seulement.",
 "2015–2024 · Sm³/d · 12M / Seasonal / EWMA (α=0.24) / Arps\nMAE = Σ |q − q̂| / 12 · score = mean(MAE / q̄₁₂)",
 [["year","留出年份|Test year|検証年|Année test",2024,2022,2024,1,""]],"geosphere.html#rolling"]
 };
 const ids=Object.keys(specs),title=id=>L(specs[id][0]);
 const source=id=>id==="transfer"?"https://factpages.sodir.no/en/field/tableview/production/saleable/monthly":id==="neural"?"https://doi.org/10.1016/j.jcp.2018.10.045":id==="carbon"?"https://mooseframework.inl.gov/falcon/modules/porous_flow/tutorial_04.html":"";
 const origin=id=>id==="transfer"?L("公开月产量|Public monthly oil|公開月産量|Production publique")+" · NLOD 2.0":L("合成实验|Synthetic study|合成実験|Essai synthétique");
 const table=(cols,rows)=>`<div class="bb-scroll" tabindex="0"><table><thead><tr>${cols.map(c=>"<th>"+c+"</th>").join("")}</tr></thead><tbody>${rows.map(r=>"<tr>"+r.map(x=>"<td>"+f(x)+"</td>").join("")+"</tr>").join("")}</tbody></table></div>`;
 function plot(rows,x,cols,labels,unit){
   const values=rows.flatMap(r=>cols.map(c=>r[c])),hi=Math.max(...values)*1.08||1;
   const px=i=>97+468*i/(rows.length-1),py=v=>192-167*v/hi;
   const colors=["#119e9c","#5089ed","#bd71be","#b08535"];
   return `<div class="bb-key">${unit} ${labels.map((label,i)=>`<span><b style="background:${colors[i]}"></b>${label}</span>`).join("")}</div>
   <svg viewBox="0 0 598 224">${[0,.5,1].map(j=>`<path d="M97 ${py(j*hi)}H570" stroke="currentColor" opacity=".22"/><text x="89" y="${py(j*hi)+5}" text-anchor="end">${+(j*hi).toPrecision(4)}</text>`).join("")}
   ${cols.map((c,j)=>`<polyline stroke="${colors[j]}" fill="none" stroke-width="2.4" stroke-dasharray="${j?"6 4":"none"}" points="${rows.map((r,i)=>px(i)+","+py(r[c])).join(" ")}"/>`).join("")}
   ${rows.map((r,i)=>`<rect x="${px(i)-234/(rows.length-1)}" width="${468/(rows.length-1)}" height="196" fill="transparent"><title>${r[x]} · ${cols.map((c,j)=>labels[j]+" "+f(r[c])).join(" / ")}</title></rect>${(i%Math.ceil(rows.length/5)===0&&i<rows.length-2)||i===rows.length-1?`<text x="${px(i)}" y="215" text-anchor="middle">${r[x]}</text>`:""}`).join("")}</svg>`;
 }
 function stats(id,r){
   const a=r.rows.at(-1);
   if(id==="drive")return [["Np · m³",f(a[1])],["fw · %",f(100*a[2])],["ΔNp · %",f(r.delta)],["max |ΔV| · m³",f(r.balance)]];
   if(id==="neural")return [["max RMSE · MPa",f(r.rows[r.worst][2])],["PINN < FD",r.wins+" / 9"],["R",r.rows[r.worst][0]],["Seed",r.rows[r.worst][1]]];
   if(id==="carbon")return [["CO₂ · t",f(a[7])],["E · GWh",f(a[2])],["Tout · °C",f(a[1])],["max |ΔM| · t",f(r.fine.error)]];
   return [...r.scores.map(s=>[s.id+" · MAE",f(s.mae)]),["MAE < 12M",r.scores.filter(x=>x.mae<x.base).length+" / 3"]];
 }
 const options=a=>a.map((s,i)=>`<option value="${i}">${s}</option>`).join("");
 let timer;
 function finding(id,r){
   if(id==="drive")return L("粗细时间步的累计产油相对差|Relative difference in cumulative oil|累計産油量の相対差|Écart relatif de production cumulée")+" "+f(r.delta)+" % · "+L("未检验空间收敛性。|Spatial convergence untested.|空間収束は未検証。|Convergence spatiale non vérifiée.");
   if(id==="neural")return L("压力 RMSE 低于差分基线的 PINN 实验|PINN runs with lower pressure RMSE than FD|圧力 RMSE が差分より小さい PINN|PINN avec RMSE inférieure aux différences finies")+" "+r.wins+" / 9 · FD 82² → 164²";
   if(id==="carbon"){
     const a=r.rows.at(-1);
     return L("末期余量对离散较敏感，需继续加密。|Check inventory sensitivity with further refinement.|残量の感度には追加の細分化が必要。|Vérifier la sensibilité du stock par raffinement supplémentaire.")+" 10² × 24 → 16² × 48 · "+f(a[9])+" → "+f(a[7])+" t";
   }
   return "ΔMAE (Transfer − 12M) · Sm³/d · "+r.scores.map(s=>s.id+" "+(s.mae>s.base?"+":"")+f(s.mae-s.base)).join(" · ")+" · "+L("负值更好|Negative is better|負値が改善|Négatif = gain");
 }
 function render(id,r){
   const rows=r.rows,draw=q("#bb-draw");
   if(id==="drive"){
     draw.innerHTML=`<div class="bb-pair"><div><div class="svr-row"><select aria-label="z" id="bb-var">${options(["Sw","P · MPa","kh · mD"])}</select><input type="range" aria-label="t" min="0" max="14" value="14" id="bb-time"><button id="bb-play" aria-label="Play / pause">▶</button><output></output></div><div id="bb-map"></div></div><div>${plot(rows,0,[1,5],["Δt ≤ 2.5 d","Δt ≤ 5 d"],"Np (m³) · t (d)")}${plot(rows,0,[2],["fw"],"fw · t (d)")}</div></div>
     <p>Δt ≤ 5 d → 2.5 d · CFL ≤ 0.1 → 0.05 · N = ${r.coarseSteps} → ${r.steps} · max |Σq − Q| = ${f(r.continuity)} m³/d</p>`;
     function update(){
       const t=+q("#bb-time").value,m=+q("#bb-var").value,frame=r.frames[t],data=[frame.sw,frame.p,r.kh][m];
       const lo=[.2,20,0][m],hi=[.8,Math.max(...r.frames.flatMap(x=>x.p)),Math.max(...r.kh)][m];
       q("#bb-draw output").textContent=rows[t][0]+" d";
       const project=([x,y],z)=>[55+x+.28*y,118-.34*y+z*125];
       const color=a=>`hsl(${176+a*54} 67% ${86-54*a}%)`;
       q("#bb-map").innerHTML=`<svg viewBox="0 0 550 375">${[0,1,2].map(z=>`<text x="8" y="${z*125+77}">L${z+1}</text>`+r.polygons.map(({poly},i)=>{
         const j=z*20+i;
         return `<polygon points="${poly.map(p=>project(p,z)).join(" ")}" stroke="#fafafa" stroke-width="1.3" fill="${color((data[j]-lo)/(hi-lo))}"><title>#${j+1} · Sw ${f(frame.sw[j])} · ${f(frame.p[j])} MPa · ${f(r.kh[j])} mD</title></polygon>`;
       }).join("")).join("")}${[0,59].map(j=>`<g transform="translate(${project(r.points[j%20],j?2:0)})"><circle r="12" fill="#122742" stroke="white"/><text text-anchor="middle" y="5" style="fill:white">${j?"P":"I"}</text></g>`).join("")}</svg><div class="bb-key">${f(lo)} ${Array.from({length:15},(_,i)=>`<i style="background:${color(i/14)}"></i>`).join("")} ${f(hi)}</div>`;
     }
     q("#bb-time").oninput=q("#bb-var").onchange=update;update();
     const play=q("#bb-play"),clock=q("#bb-time");
     play.onclick=()=>{
       if(timer){clearInterval(timer);timer=null;play.textContent="▶";return}
       play.textContent="Ⅱ";
       timer=setInterval(()=>{
         clock.value=(Number(clock.value)+1)%15;update();
         if(clock.value==="14")play.click();
       },420);
     };
   }else if(id==="neural"){
     draw.innerHTML=`<div class="bb-pair"><div><select id="bb-case" aria-label="R / seed">${options(rows.map(a=>"R "+a[0]+" · seed "+a[1]))}</select><canvas width="41" height="41"></canvas><div class="bb-key"></div></div><div>${table(r.columns,rows)}</div></div>`;
     const sel=q("#bb-case"),max=Math.max(...r.maps.flat().map(Math.abs));
     sel.value=r.worst;sel.onchange=()=>{
       const c=q("canvas").getContext("2d");
       r.maps[sel.value].forEach((v,i)=>{c.fillStyle=`hsl(${v>0?277:202} 74% ${98-65*Math.abs(v)/(max||1)}%)`;c.fillRect(i%41,40-Math.floor(i/41),1,1)});
       q(".bb-key").innerHTML=`<b style="background:#087ab4"></b>−${f(max)} MPa · Δp · +${f(max)} MPa<b style="background:#823bad"></b>`;
     };sel.onchange();
   }else if(id==="carbon"){
     const key=["16²","10² γ=0","10²"];
     draw.innerHTML=`<div class="bb-pair"><div>${plot(rows,0,[7,8,9],key,"CO₂ (t) · t (yr)")}</div><div>${plot(rows,0,[2,10,11],key,"E (GWh) · t (yr)")}</div></div>`+
     table(["n","γ","t · 12 yr","GWh","εE","max |ΔM| · t"],[r.ref,r.base,r.fine].map((s,i)=>[i===2?16:10,i?r.v.gamma:0,s.rows.at(-1)[7],s.rows.at(-1)[2],s.energy,s.error]));
   }else{
     draw.innerHTML=`<div class="bb-pair"><div><select aria-label="Field" id="bb-case">${options(r.scores.map(s=>s.id))}</select><div id="bb-curves"></div></div><div><h3>MAE · Sm³/d</h3>${table(["Field","Model","MAE","12M","Local"],r.scores.map(s=>[s.id,s.model,s.mae,s.base,s.local]))}<h3>${L("选模得分 · 越低越好|Selection score · lower is better|選択スコア · 小さいほど良い|Score de sélection · minimum préféré")}</h3>${table(["Field",...r.models],r.scores.map(s=>[s.id,...s.loss]))}</div></div>`;
     const sel=q("#bb-case");sel.onchange=()=>{q("#bb-curves").innerHTML=plot(rows.filter(a=>a[0]===sel.selectedOptions[0].text).map(a=>[a[0],a[1]%100,...a.slice(2)]),1,[2,3,4,5],[L("实测|Observed|実測|Mesure"),"Transfer","12M","Local"],"Sm³/d · 01–12")};sel.onchange();
   }
 }
 const hash=BenchBuild.benchHash,records={},settings={};
 function download(name,data){
   const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([data],{type:"text/plain;charset=utf-8"}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);
 }
 function report(){
   const author=q("#bb-name").value.trim().replace(/[^\p{L}\p{M}\p{N} .·-]/gu,"").replace(/[<>\[\]\\*_`#]/g,"");
   const lines=["# Subtervium · "+L("个人科研记录|Research portfolio|研究記録|Portfolio de recherche"),author,"SHA-256 "+hash];
   for(const id of ids)if(records[id]){
     const {v,result:r}=records[id];
     lines.push("## "+title(id)+" · "+origin(id),L(specs[id][1]),JSON.stringify(v),L(specs[id][2]),"~~~\n"+specs[id][3]+"\n~~~",finding(id,r),stats(id,r).map(([k,v])=>"- "+k+" = "+v).join("\n"),"~~~csv\n"+[r.columns,...r.rows].join("\n")+"\n~~~",source(id),"https://lunxu520-pixel.github.io/subtervium/research-bench.html#"+id);
   }
   return lines.join("\n\n");
 }
 let job;
 function cancel(){clearInterval(timer);timer=null;job?.terminate();job=null}
 function open(){
   cancel();
   const id=ids.includes(location.hash.slice(1))?location.hash.slice(1):"drive";
   const [,question,notes,formula,params,ref]=specs[id];
   const author=q("#bb-name")?.value||"";
   root.innerHTML=`<div class="bb-tabs">${ids.map((k,i)=>`<a href="#${k}" ${k===id?'aria-current="page"':""}>0${i+1}　${title(k)}</a>`).join("")}</div>
   <div class="bb-top"><div><small>${origin(id)}</small><h2>${L(question)}</h2></div>
   <form class="svr-row">${params.map(([k,label,d,min,max,step,u])=>`<label>${L(label)} ${u}<input type="number" required name="${k}" min="${min}" max="${max}" step="${step}" value="${settings[id]?.[k]??d}"></label>`).join("")}<button class="svr-primary">${L("运行对照|Run study|実行|Calculer")}</button></form></div>
   <div role="status"></div><section id="bb-results" hidden><div class="bb-stats"></div><div id="bb-draw"></div>
   <details><summary>${L("数据与复算|Results and replay|結果と再現|Données et reproduction")}</summary><div id="bb-table"></div></details>
   <div class="svr-row"><button id="bb-csv">CSV</button><button id="bb-json">JSON</button></div></section>
   <div class="bb-note"><p>${L(notes)}</p><code>${formula}</code><a href="${ref}">${L("相关实验|Related lab|関連実験|Étude liée")} ↗</a>　${source(id)?`<a href="${source(id)}">${L("来源|Reference|出典|Source")} ↗</a>`:""}</div>
   <div class="svr-row bb-book"><label>${L("署名（可选，仅导出）|Author (optional, export only)|氏名（任意、出力のみ）|Auteur (facultatif, export seul)")}<input id="bb-name" maxlength="64"></label><button id="bb-md"></button><a href="research-showcase.html">${L("研究案例|Case gallery|研究事例|Études")} ↗</a></div>`;
   q("#bb-name").value=author;
   const status=q('[role="status"]'),panel=q("#bb-results"),form=q("form");
   function book(){
     const count=Object.keys(records).length;
     q("#bb-md").disabled=!count;
     q("#bb-md").textContent=L("导出科研记录|Export portfolio|研究記録を出力|Exporter le portfolio")+" · "+count+"/4 · MD";
   }
   q("#bb-md").onclick=()=>download("subtervium.md",report());book();
   function show({v,result:r}){
     status.textContent="";
     panel.hidden=false;
     q(".bb-stats").innerHTML=stats(id,r).map(([k,a])=>`<div>${k}<strong>${a}</strong></div>`).join("");
     render(id,r);
     q("#bb-draw").insertAdjacentHTML("afterbegin","<p class=bb-find>"+finding(id,r)+"</p>");
     q("#bb-table").innerHTML=table(r.columns,r.rows)+"<code>SHA-256 "+hash+"</code>";
     q("#bb-csv").onclick=()=>download(id+".csv",[r.columns,...r.rows].join("\n"));
     q("#bb-json").onclick=()=>download(id+".json",JSON.stringify({id,v,hash,origin:origin(id),source:source(id),result:r}));
     book();
   }
   function clear(){cancel();delete records[id];panel.hidden=true;book()}
   form.oninput=()=>{clear();status.textContent=L("输入已变更，请重新运行。|Inputs changed. Run again.|変更後は再実行してください。|Paramètres modifiés. Relancer.")};
   function run(){
     clear();
     const v=settings[id]=Object.fromEntries([...new FormData(form)].map(([k,a])=>[k,+a]));
     status.textContent=L("计算中|Computing|計算中|Calcul")+" …";
     const url=URL.createObjectURL(new Blob([BenchBuild.benchSource],{type:"text/javascript"}));
     const worker=job=new Worker(url);URL.revokeObjectURL(url);
     worker.onmessage=({data:d})=>{
       if(job!==worker)return;
       if(d.step){status.textContent=d.step+" / "+d.total;return}
       worker.terminate();
       if(d.error)status.textContent=d.error;else show(records[id]={v,result:d.result});
     };
     worker.onerror=e=>{status.textContent=e.message;worker.terminate()};
     worker.postMessage({id,v});
   }
   form.onsubmit=e=>{e.preventDefault();run()};
   if(records[id])show(records[id]);else run();
 }
 window.addEventListener("hashchange",open);open();
})();

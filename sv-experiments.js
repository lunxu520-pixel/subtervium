"use strict";
(()=>{
 const root=document.querySelector("#sv-experiment");
 if(!root)return;
 const M=SVModels,kind=root.dataset.kind,lang=document.documentElement.lang.slice(0,2);
 const idx=["zh","en","ja","fr"].indexOf(lang),L=s=>s.split("|")[idx]||s.split("|")[1]||s;
 const name=kind[0].toUpperCase()+kind.slice(1);
 const id=k=>document.getElementById("sx-"+k);
 const term=a=>globalThis.PetroStrings?.[a]||a;
 const label=a=>Array.isArray(a)?term(a[+(idx!==0)]):L(a);
 const f=v=>v==null?"—":v!==0&&(Math.abs(v)<.001||Math.abs(v)>=1e6)?v.toExponential(3):Number(v.toPrecision(5)).toString();
 const btn=(k,s,primary=false)=>`<button type="button" id="sx-${k}" class="${primary?"sx-main":""}">${L(s)}</button>`;
 const reset="恢复示例|Reset example|例に戻す|Réinitialiser",save="保存|Save|保存|Enregistrer",load="读取|Load|読込|Charger";
 const input=(k,s,v,min,max,step="any")=>`<label>${s}<input id="sx-${k}" type="number" min="${min}" max="${max}" step="${step}" required value="${v}"></label>`;
 const select=(k,s,options)=>`<label>${s}<select id="sx-${k}">${options.map(([v,n])=>`<option value="${v}">${n}</option>`).join("")}</select></label>`;
 const table=(cols,rows)=>`<div class="sx-scroll"><table><thead><tr>${cols.map(x=>"<th>"+x+"</th>").join("")}</tr></thead><tbody>${rows.map(r=>"<tr>"+r.map(x=>"<td>"+x+"</td>").join("")+"</tr>").join("")}</tbody></table></div>`;
 const metrics=items=>`<div class="sx-data">${items.map(([k,v])=>`<div>${k}<strong>${v}</strong></div>`).join("")}</div>`;
 function download(data,ext="json"){
   const a=document.createElement("a"),json=ext==="json";
   a.href=URL.createObjectURL(new Blob([json?JSON.stringify(data,null,2):"\ufeff"+data],{type:json?"application/json":"text/csv;charset=utf-8"}));
   a.download="Subtervium-"+name+"."+ext;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2500);
 }
 const key="sv.1."+kind;
 function message(s,bad=false){id("message").textContent=s;id("message").classList.toggle("sx-bad",bad)}
 function read(fallback){try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}}
 function store(value){
   try{localStorage.setItem(key,JSON.stringify(value));message(L("已保存在此浏览器|Saved in this browser|保存しました|Enregistré localement"))}
   catch{message(L("本地存储不可用，请导出|Storage unavailable. Export your work.|保存不可。書き出してください|Stockage indisponible, exportez vos données"),true)}
 }
 function on(k,fn,type="click"){
   id(k).addEventListener(type,e=>{message("");try{fn(e)}catch(err){message(err.message,true)}});
 }
 const titles={studio:"绘制渗透率场与求解压力|Paint permeability and solve pressure|浸透率の描画と圧力計算|Dessiner la perméabilité et calculer la pression",
   discovery:"自动反演与观测设计|Inversion & sensor design|逆解析と観測設計|Inversion et plan de mesure",
   arena:"九站工程挑战赛|Nine-stage engineering league|全9ステージの挑戦|Circuit de neuf défis",
   atlas:"海上项目对比库|Offshore comparison library|海洋プロジェクト比較|Comparaison de projets offshore",
   papers:"文献复算 · 闪蒸精度|Replication · Flash precision|文献再計算 · フラッシュ精度|Reproduction · Précision du flash"};
 const query=new URLSearchParams(location.search);
 const open=query.has("svLab")||query.has("grid")||!["studio","discovery"].includes(kind);
 root.innerHTML=`<details ${open?"open":""}><summary><b>Subtervium ${name}</b> ${L(titles[kind])}</summary><div class="sx-content"><div id="sx-app"></div><div id="sx-message" role="status"></div></div></details>`;
 const host=id("app");
 function gridLab(){
   const inverse=kind==="discovery";
   let m=M.initial(),undo=[],last=null,sites=[4*M.nx+7],field=inverse?"sd":"k",result;
   if(query.has("grid")){
     try{const imported=JSON.parse(query.get("grid"));M.validate(imported);m=imported}
     catch(e){message(e.message,true);return}
   }
   const ks=()=>[...new Set(m.k)].sort((a,b)=>a-b);
   const pressure=L("压力|Pressure|圧力|Pression"),synthetic=L("合成实验|Synthetic study|合成実験|Expérience synthétique");
   const coords=i=>[i%16+1,Math.floor(i/16)+1].join(", ");
   const parameter=L("待反演岩相|Unknown facies|推定対象|Faciès inconnu");
   const info=inverse?"选择一种岩相，点击网格增减测点。根据测点压力检验 15 个渗透率假设，其他岩相已知。|Pick a facies and click to toggle sensors. Test 15 permeability hypotheses against pressure data. Other facies are known.|岩相を選び、観測点を切替。ほかの岩相は既知として15仮説を検証。|Choisissez un faciès et des capteurs. Testez 15 hypothèses, les autres faciès étant connus.":"选择画笔，点击或拖过网格改变岩相。每次编辑都重新求解压力场。|Choose a brush, then click or drag across cells. Each edit solves the pressure field again.|ブラシを選択し、セルをクリックまたはドラッグして圧力を再計算。|Choisissez un pinceau et peignez les cellules pour recalculer la pression.";
   host.innerHTML=`<p><b>${synthetic}</b> · ${L(info)}</p>
   <div class="sx-row">${inverse?select("facies",parameter,ks().map((k,i)=>[k,"F"+(i+1)+" · "+k+" mD"]))+input("sigma","σ [MPa]",.1,.001,5)+btn("next","增加推荐测点|Add suggested sensor|推奨点を追加|Ajouter le capteur suggéré",true)+btn("restart","重置测点|Reset sensors|観測点リセット|Réinitialiser les capteurs"):
   input("brush",L("画笔|Brush|ブラシ|Pinceau")+" [mD]",500,1,2000)+input("left","Pₗ [MPa]",m.left,1,100)+input("right","Pᵣ [MPa]",m.right,1,100)+input("mu","μ [mPa·s]",m.mu,.1,20)+btn("undo","撤销|Undo|元に戻す|Annuler")+btn("flat","均质|Uniform|均質|Uniforme")+btn("reset",reset)}
   </div><div class="sx-split"><div>
   <div class="sx-row">${select("field",L("图层|Layer|表示|Couche"),inverse?[["sd","σp [MPa]"],["meanP","E[p] [MPa]"],["truth",pressure+" · "+synthetic]]:[["k","k [mD]"],["p",pressure+" [MPa]"]])}<span id="sx-cell"></span></div>
   <div id="sx-map" role="group" aria-label="16 × 10"></div><div id="sx-key"></div></div>
   <div><div id="sx-results"></div><div class="sx-row">${inverse?"":btn("save",save)+btn("load",load)+btn("import","导入 JSON|Import JSON|JSON 読込|Importer JSON")}${btn("json","JSON ↓")+btn("csv","CSV ↓")}<a class="sx-jump" id="sx-jump">${inverse?"Studio":"Discovery"} →</a></div></div></div>
   <div id="sx-extra"></div>
   <details><summary>${L("方程、假设与误差|Equations, assumptions & errors|方程式と誤差|Équations et limites")}</summary>
   <p>∇·(k/μ ∇p) = 0 · Σⱼ Tᵢⱼ(pᵢ−pⱼ) = 0 · Tᵢⱼ = (2kᵢkⱼ/(kᵢ+kⱼ)) A/(μΔx)</p>
   <p>${L("单相稳态，无重力。方格边长 20 m，厚 10 m。左右定压，上下无流。两点通量有限体积，边界半格，带状 Cholesky 求解。流量向右为正。残差仅衡量离散守恒，未估计网格误差。|Steady single phase, no gravity. 20 m cells, 10 m thick. Fixed pressures left and right, sealed top and bottom. Two-point finite volumes, half-cell boundaries, banded Cholesky. Rightward flow positive. Residual measures discrete balance only, not grid error.|定常単相、重力なし。20 m 格子、厚さ10 m。左右定圧、上下不透水。二点流束、境界半格子、帯行列コレスキー法。右向き正。残差は格子誤差を含まない。|Monophasique stationnaire sans gravité. Mailles de 20 m, épaisseur 10 m. Pressions latérales imposées, haut et bas étanches. Volumes finis à deux points, demi-mailles aux bords, Cholesky en bande. Flux positif vers la droite. Résidu hors erreur de grille.")}</p>
   <a href="tools/linear-darcy.html">Darcy ↗</a> · <a href="https://www.cambridge.org/core/services/aop-cambridge-core/content/view/7AC2425C73F6F729DB88DB1A504FA1E7/9781316519967AR.pdf/Advanced_Modeling_with_the_MATLAB_Reservoir_Simulation_Toolbox.pdf#page=76">TPFA ↗</a></details>`;
   const cells=Array.from({length:M.N},(_,i)=>{
     const b=document.createElement("button");b.type="button";b.dataset.index=i;
     b.onmouseenter=b.onfocus=()=>inspect(i);id("map").append(b);return b;
   });
   let values,unit,selected=71;
   function inspect(i){selected=i;id("cell").textContent="("+coords(i)+") · "+f(values[i])+" "+unit}
   function update(){
     result=null;id("results").replaceChildren();id("extra").replaceChildren();
     id("jump").removeAttribute("href");
     for(const k of ["json","csv",...(inverse?["next"]:["save"])])id(k).disabled=true;
     id("map").hidden=true;id("key").textContent="";id("cell").textContent="";
     const r=M.solve(m);
     result={model:m,solution:r,grid:{nx:16,ny:10,dx_m:20,dy_m:20,h_m:10,order:"x fastest, row zero at top",boundary:"fixed pressure left/right, no flow top/bottom"},units:{p:"MPa",mu:"mPa·s",k:"mD",q:"m³/d"},synthetic:true};
     if(inverse){
       const facies=+id("facies").value,sigma=id("sigma").valueAsNumber;
       const s=M.survey(m,facies,sites,sigma);
       Object.assign(result,{facies,sigma,sites,prior:"discrete uniform",observations:"noiseless, Gaussian likelihood",survey:s});
       values=field==="truth"?r.p:s[field];unit="MPa";
       id("next").disabled=s.next===null;
       id("results").innerHTML=metrics([["E[k] · mD",f(s.estimate)],["σk · mD",f(s.sdK)],["RMSE · MPa",f(s.rmse)],[L("推荐测点|Next sensor|推奨点|Prochain capteur"),s.next===null?"—":coords(s.next)]])+
         (s.flat?`<p class="sx-bad">${L("压力无法区分这些假设|Pressure cannot distinguish these hypotheses|圧力では識別不能|Hypothèses indiscernables par la pression")}</p>`:"")+
         `<p>${s.observations.map(([i,p])=>"("+coords(i)+") "+f(p)+" MPa").join(" · ")}</p>`;
       id("extra").innerHTML=`<p>${L("已知合成真值，不加噪。等权离散先验，独立高斯误差假设。按未测点后验预测标准差推荐下一点。RMSE 仅用未测点，候选集外的真实值可能有偏。|Known synthetic truth, no noise added. Uniform discrete prior and independent Gaussian errors. Suggest the unmeasured cell with largest posterior predictive spread. RMSE on unmeasured cells only. Off-grid truth can bias estimates.|無雑音の合成値。離散一様事前分布と独立正規誤差。未測点で事後標準偏差最大の点を推奨。RMSEは未測点のみ。候補外は偏りあり。|Vérité synthétique sans bruit. A priori discret uniforme et erreurs gaussiennes indépendantes. Prochain point au plus grand écart-type postérieur. RMSE sur cellules non mesurées. Biais possible hors grille.")}</p>p(k|d) ∝ exp(−Σ(pᵢ−dᵢ)² / 2σ²)
       <div class="sx-bars">${s.runs.map(v=>`<div title="${v.k} mD · ${f(v.weight*100)}%"><i style="height:${100*v.weight/Math.max(...s.runs.map(a=>a.weight))}%"></i>${v.k}</div>`).join("")}</div>
       <details><summary>k [mD] · p(k|d) · Q</summary>${table(["mD","p(k|d)","−log L + C","m³/d"],s.runs.map(v=>[v.k,f(v.weight),f(v.loss),f(v.q)]))}</details>`;
     }else{
       values=field==="k"?m.k:r.p;unit=field==="k"?"mD":"MPa";
       id("results").innerHTML=metrics([["Qₗ · m³/d",f(r.qL)],["Qᵣ · m³/d",f(r.qR)],["max |ΣQ| · m³/d",r.residual.toExponential(2)],["ΔP · MPa",f(m.left-m.right)]]);
       id("undo").disabled=!undo.length;
     }
     const low=Math.min(...values),high=Math.max(...values);
     const uniform=high-low<1e-9;
     const palette=["#14375f","#1d5387","#146e98","#1589a3","#159fa6","#3ebbad","#7dceae","#bddcad","#f2df9c"];
     cells.forEach((b,i)=>{
       const active=inverse&&sites.includes(i),next=inverse&&result.survey.next===i;
       b.style.backgroundColor=palette[uniform?4:Math.round(8*(values[i]-low)/(high-low))];
       b.textContent=active?"●":next?"＋":"";
       b.title="("+coords(i)+") "+f(values[i])+" "+unit;b.setAttribute("aria-label",b.title+(active?" ●":next?" +":""));
     });
     id("key").innerHTML=`${f(low)} <i style="background:${uniform?palette[4]:"linear-gradient(90deg,"+palette.join(",")+")"}"></i> ${f(high)} ${unit}`;
     id("map").hidden=false;inspect(selected);
     for(const k of ["json","csv",...(inverse?[]:["save"])])id(k).disabled=false;
     id("jump").href=(inverse?"engineering":"research-workspace")+".html?grid="+encodeURIComponent(JSON.stringify(m))+"#sv-experiment";
   }
   function commit(newModel){
     M.validate(newModel);
     if(!inverse){undo.push(m);if(undo.length>50)undo.shift()}
     m=newModel;
     for(const k of ["left","right","mu"])if(id(k))id(k).value=m[k];
     update();
   }
   function paint(i,drag=false){
     const k=id("brush").valueAsNumber;
     if(!id("brush").reportValidity()||m.k[i]===k)return;
     const next={...m,k:m.k.slice()};next.k[i]=k;
     if(drag){m=next;update()}else commit(next);
   }
   on("map",e=>{
     if(!e.target.dataset.index)return;
     const i=+e.target.dataset.index;selected=i;
     if(inverse){
       if(sites.includes(i)){if(sites.length===1)return;sites=sites.filter(j=>j!==i)}
       else if(sites.length<12)sites.push(i);
       else throw Error("≤ 12");
       update();
     }else paint(i);
   });
   on("field",()=>{field=id("field").value;update()},"change");
   if(inverse){
     on("next",()=>{sites.push(result.survey.next);update()});
     on("restart",()=>{sites=[71];update()});
     on("facies",update,"change");on("sigma",update,"input");
   }else{
     let dragging=false;
     on("map",e=>{
       if(e.pointerType==="touch"||e.button!==0||!e.target.dataset.index)return;
       dragging=true;last=m;paint(+e.target.dataset.index);
     },"pointerdown");
     on("map",e=>{if(dragging&&e.buttons===1&&e.target.dataset.index)paint(+e.target.dataset.index,m!==last)},"pointerover");
     window.addEventListener("pointerup",()=>dragging=false);
     for(const k of ["left","right","mu"])on(k,()=>{
       if(!id(k).reportValidity()){id(k).value=m[k];return}
       commit({...m,[k]:id(k).valueAsNumber});
     },"change");
     on("undo",()=>{if(undo.length){m=undo.pop();for(const k of ["left","right","mu"])id(k).value=m[k];update()}});
     on("flat",()=>{if(id("brush").reportValidity())commit({...m,k:Array(M.N).fill(id("brush").valueAsNumber)})});
     const picker=document.createElement("input");
     picker.type="file";picker.accept=".json";picker.onchange=async()=>{
       const file=picker.files[0];if(!file)return;
       try{
         if(file.size>200000)throw Error("JSON > 200 kB");
         const parsed=JSON.parse(await file.text());
         const {version,k,left,right,mu}=parsed.model??parsed;
         commit({version,k,left,right,mu});
       }catch(e){message(e.message,true)}
     };
     on("import",()=>{picker.value="";picker.click()});
     on("reset",()=>{id("brush").value=500;commit(M.initial())});on("save",()=>store(m));
     on("load",()=>{const state=read(null);if(!state)throw Error(L("无存档|No save|未保存|Aucune sauvegarde"));commit(state)});
   }
   on("json",()=>download(result));
   on("csv",()=>download(["x_m,y_m,k_mD,p_MPa,sensor,mean_MPa,sd_MPa",...m.k.map((k,i)=>[(i%16+.5)*20,(Math.floor(i/16)+.5)*20,k,result.solution.p[i],inverse&&sites.includes(i)?1:0,result.survey?.meanP[i],result.survey?.sd[i]].join(","))].join("\r\n"),"csv"));
   update();
 }

 function papers(){
   const source="https://skoge.folk.ntnu.no/septek/more-material/flash_from_skogestad_book.pdf#page=16";
   host.innerHTML=`<p><a href="${source}" target="_blank" rel="noopener">Skogestad · Chemical and Energy Process Engineering ↗</a> · Table 7.2 / Eq. 7.50 / Ex. 7.22 · p. 194</p>
    <p>${L("教材基准，检验舍入误差。固定进料摩尔分数，比较 Antoine 系数直接求解与 K 值保留三位小数的结果。|Textbook benchmark. Compare full Antoine coefficients with K rounded to three decimals at fixed feed fractions.|教科書のベンチマーク。固定組成で Antoine 係数と小数3桁の K 値を比較。|Exemple de manuel. Comparez le calcul Antoine et les K arrondis à trois décimales, à composition fixe.")}</p>
    <div class="sx-row">${input("T","T [380–400 K]",390,380,400)}${input("bar","p [4–6 bar]",5,4,6)}${btn("reset",reset)}${btn("json","JSON ↓",true)}</div>
    <div id="sx-results"></div>
    <details><summary>Rachford–Rice · Antoine</summary><p>log₁₀(pˢᵃᵗ / bar) = A − B/(T + C) · K = pˢᵃᵗ/p · Σ zᵢ(Kᵢ−1)/(1+β(Kᵢ−1)) = 0 · yᵢ = Kᵢxᵢ</p>
    <p>${L("理想气液，二分求根。未出现的相不报组成。范围仅用于局部扰动。|Ideal phases, bisection. Missing-phase compositions omitted. Local perturbations only.|理想気液、二分法。存在しない相の組成は非表示。局所摂動のみ。|Phases idéales, dichotomie. Composition absente si phase absente. Perturbations locales.")}</p><div id="sx-constants"></div></details>`;
   let record;
   function run(){
     id("json").disabled=true;
     id("results").replaceChildren();id("constants").replaceChildren();
     const T=id("T").valueAsNumber,p=id("bar").valueAsNumber;
     const a=M.flash(T,p),b=M.flash(T,p,true);
     record={source,example:"7.22",order:["beta","x1","x2","x3","y1","y2","y3"],tolerance:0.00005,direct:a,rounded:b};
     const digits=n=>n==null?"—":n.toFixed(7);
     id("results").innerHTML=metrics([["β · Antoine",digits(a.beta)],["β · K (3 dp)",digits(b.beta)],["|Σ RR|",a.residual?.toExponential(2)??"—"],["max |Δ|",a.delta?Math.max(...a.delta.map(Math.abs)).toExponential(3):"—"]])+
       "<p>"+L(a.delta?"按出版精度检查七项，容差 ±0.00005。|Check seven values at print precision, ±0.00005.|7項目の許容誤差は ±0.00005。|Sept valeurs à ±0,00005 près.":"自定义工况，暂停与原例比较。|Custom case. Reference comparison paused.|条件変更中。原例と比較しません。|Cas personnalisé. Comparaison suspendue.")+"</p>"+
       table(["","Ex. 7.22","Antoine","Δ","K (3 dp)","Δ"],["β","x₁","x₂","x₃","y₁","y₂","y₃"].map((n,i)=>[n,a.delta?a.ref[i]:"—",digits(a.values[i]),digits(a.delta?.[i]),digits(b.values[i]),digits(b.delta?.[i])]));
     id("constants").innerHTML=table(["","z","A","B","C","K"],["n-C₅","n-C₆","cyclo-C₆"].map((n,i)=>[n,a.z[i],...a.abc[i],digits(a.K[i])]));
     id("json").disabled=false;
   }
   on("reset",()=>{id("T").value=390;id("bar").value=5;run()});on("T",run,"input");on("bar",run,"input");on("json",()=>download(record));run();
 }
 function arena(){
   const spec=Phase3Suite.labs.challenges,choices=spec.inputs[0].choices;
   const stages=[
     "深海のハイドレート余裕|Marge face aux hydrates",
     "早期の水到達|Percée d’eau précoce",
     "高含水井の経済性|Rentabilité à forte teneur en eau",
     "FPSO の処理制約|Capacité de traitement du FPSO",
     "昇圧ポンプの劣化|Dégradation de la pompe",
     "腐食検査|Inspection de corrosion",
     "深海開発方式|Architecture en eau profonde",
     "原油価格の下落|Baisse du prix du pétrole",
     "枯渇油田の CO₂ 貯留|Stockage du CO₂ en gisement épuisé"
   ];
   const briefs=[
     "12 km の接続管で平衡温度より2 °C以上高く保つ。断熱と流量の費用を比較。|Maintenez une marge de 2 °C sur 12 km. Comparez isolation et débit.",
     "500日間の累積油量を18,000 m³以上に保ち、産出水量を制限。|Produisez 18 000 m³ de pétrole en 500 jours en limitant le volume d’eau produit.",
     "含水率85%。流量と水処理費を変えて日収益8,000 USDを目指す。|Avec 85 % d’eau, visez 8 000 USD/j de marge en ajustant le débit et le coût de traitement.",
     "潜在量3,000 m³/dのうち2,000 m³/d以上を届ける。|Livrez au moins 2 000 m³/j sur les 3 000 m³/j disponibles.",
     "揚程低下後、昇圧と接続距離を変えて1,800 m³/dを確保。|Après perte de charge de la pompe, livrez 1 800 m³/j en ajustant la hauteur disponible et la distance.",
     "現厚13 mm、最小厚8 mm。再検査時の余裕を1 mm以上確保。|Épaisseur de 13 mm, minimum 8 mm. Conservez 1 mm de marge au prochain contrôle.",
     "独立設備の現在費用210百万USDを基準に、距離と年次運転費を検討。|Comparez distance et charges annuelles à un site autonome de 210 M USD en valeur actuelle.",
     "価格変動率30%と地質リスクの下で、模擬損失頻度を50%以下に制限。|Avec une volatilité de 30 % et un risque géologique, limitez la fréquence de perte à 50 %.",
     "再利用可能な空間800万 m³で15年間に2 Mtの貯留を目指す。|Visez 2 Mt en 15 ans avec un volume de remplacement de 8 millions de m³."
   ];
   const fieldNames=[
     "断熱厚|Épaisseur d’isolation","液体流量|Débit liquide","注入量|Débit injecté","生産差圧|Rabattement de pression",
     "液体流量|Débit liquide","水処理単価|Coût de traitement","FPSO 処理能力|Capacité FPSO","昇圧|Surpression",
     "利用可能揚程|Hauteur disponible","接続距離|Longueur du raccordement","腐食速度|Vitesse de corrosion","再検査間隔|Intervalle d’inspection",
     "接続距離|Longueur du raccordement","年間運転費|Charges annuelles","原油価格|Prix du brut","設備投資|Coût des installations",
     "注入量|Débit injecté","利用可能割合|Fraction accessible"
   ];
   const title=i=>idx<2?label(choices[i]):stages[i].split("|")[idx-2];
   let history=read([]),mode=0,fields;
   if(!Array.isArray(history))history=[];
   history=history.filter(r=>Number.isInteger(r?.mode)&&choices[r.mode]&&Number.isFinite(r.date)&&Math.abs(r.date)<8.64e15&&r.inputs&&[r.points,r.performance,r.cost].every(Number.isFinite));
   const best=i=>history.filter(r=>r.mode===i&&r.pass).sort((a,b)=>b.points-a.points)[0];
   host.innerHTML=`<p>${L("本地单人赛 · 合成案例。每站取达标方案最高分，未同时满足两项约束计零分。总分上限 900。|Local solo league · synthetic cases. Best feasible score per stage. Miss either constraint and earn zero. Maximum 900.|合成例の個人戦。両条件を満たす各ステージの最高点を合算。上限900点。|Défis locaux sur données synthétiques. Meilleur score admissible par étape. Sinon zéro. Maximum 900.")}</p>
   <div id="sx-board"></div><div class="sx-row">${select("mode",L("挑战|Challenge|課題|Défi"),choices.map((_,i)=>[i,i+1+" · "+title(i)]))}</div>
   <p id="sx-brief"></p><div id="sx-form" class="sx-row"></div>
   <div class="sx-row">${btn("submit","提交方案|Submit design|提出|Soumettre",true)}${btn("best","载入最佳|Load best|最高点を読込|Charger le meilleur") }${btn("next","下一站|Next stage|次へ|Étape suivante")}${btn("json","JSON ↓")}</div>
   <div id="sx-results" aria-live="polite"></div><p>${L("达标评分|Feasible score|合格時の点数|Score admissible")} = 70 + 30 × (1 − C / Cₘₐₓ)</p>
   <details><summary>${L("本地记录|Local attempts|記録|Historique")}</summary><div id="sx-log"></div></details>`;
   function board(){
     const leaders=choices.map((_,i)=>best(i));
     id("board").innerHTML=metrics([[L("已通过|Cleared|クリア|Validé"),leaders.filter(Boolean).length+" / 9"],[L("总分|Points|得点|Score"),f(leaders.reduce((s,r)=>s+(r?.points||0),0))+" / 900"],[L("本站最佳|Personal best|最高点|Record"),f(best(mode)?.points)]]);
     id("best").disabled=!best(mode);id("json").disabled=!history.length;
     const rows=history.filter(r=>r.mode===mode).slice(-30).reverse();
     id("log").innerHTML=table(["UTC",...fields.map(a=>a.key),"Q","C","/100"],rows.map(r=>[new Date(r.date).toISOString().slice(0,19),...fields.map(a=>f(+r.inputs[a.key])),f(r.performance),f(r.cost),f(r.points)]));
   }
   function form(){
     mode=+id("mode").value;fields=spec.inputs.filter(a=>a.modes?.includes(mode));
     const defaults={...Phase3Suite.defaults("challenges"),mode};
     const metrics=Phase3Suite.run("challenges",defaults).metrics;
     const r={target:metrics[2][1],budget:metrics[3][1],units:[metrics[0][2],metrics[1][2]]};
     id("brief").textContent=(idx<2?label(spec.descriptions[mode]):briefs[mode].split("|")[idx-2])+" · "+label(metrics[0][0])+" ≥ "+r.target+" "+r.units[0]+" · "+label(metrics[1][0])+" ≤ "+r.budget+" "+r.units[1];
     id("form").innerHTML=fields.map((a,i)=>input(a.key,(idx<2?label(a.label):fieldNames[mode*2+i].split("|")[idx-2])+" ["+a.min+"–"+a.max+" "+a.unit+"]",a.value,a.min,a.max)).join("");
     id("results").replaceChildren();board();
   }
   on("mode",form,"change");on("form",()=>id("results").replaceChildren(),"input");
   on("next",()=>{id("mode").value=(mode+1)%9;form()});
   on("best",()=>{for(const a of fields)id(a.key).value=best(mode).inputs[a.key];id("results").replaceChildren()});
   on("submit",()=>{
     id("results").replaceChildren();
     const values=Object.fromEntries(fields.map(a=>[a.key,id(a.key).valueAsNumber]));
     const r=M.challenge(mode,values);
     history.push({...r,date:Date.now()});store(history);
     id("results").innerHTML=metrics([["Q − Qₘᵢₙ · "+r.units[0],f(r.performance-r.target)],["Cₘₐₓ − C · "+r.units[1],f(r.budget-r.cost)],["/100",f(r.points)]]);
     board();
   });
   on("json",()=>download({version:1,history,leaders:choices.map((_,i)=>best(i))}));form();
 }
 function atlas(){
   const data=Eng.atlas,txt=v=>typeof v==="string"?term(L(v)):v;
   let picks=read([]);
   if(!Array.isArray(picks))picks=[];
   picks=[...new Set(picks)].filter(i=>Number.isInteger(i)&&data[i]).slice(0,4);
   const hostLabel=L("平台|Host|設備|Installation");
   const options=[...new Set(data.map(r=>r[6]))];
   host.innerHTML=`<p>${L("使用原有海域资料，最多收藏四个项目进行对照。水深沿用各自资料口径，? 为未核实。|Compare up to four saved offshore projects. Depth definitions vary by source. ? means unverified.|最大4件を保存・比較。水深の定義は資料別。? は未確認。|Comparez quatre projets au plus. Les profondeurs dépendent de la source. ? indique une donnée non vérifiée.")}</p>
   <div class="sx-row"><label>${L("项目或技术关键词|Project or technology|案件・技術|Projet ou technique")}<input type="search" id="sx-search"></label>${select("type",hostLabel,[["",L("全部|All|すべて|Tous")],...options.map((v,i)=>[i,txt(v)])])}${btn("clear","清空对比|Clear selection|選択解除|Désélectionner")}${btn("csv","CSV ↓",true)}</div>
   <div class="sx-row" id="sx-picks"></div><div id="sx-results"></div>`;
   const cols=["Project","Region","Lon (approx)","Lat (approx)","Depth m","Qualifier","Host","Development","Fluid","Reservoir","Wells","Subsea","Flow assurance","Challenge","Source","URL"];
   const fields=["项目|Project|案件|Projet","海域|Region|海域|Région","","","水深|Depth|水深|Profondeur","",hostLabel,"开发|Concept|開発|Concept","流体|Fluid|流体|Fluide","地质|Geology|地質|Géologie","井|Wells|坑井|Puits","海底|Subsea|海底|Sous-marin","流动保障|Flow assurance|流動保証|Écoulement","难点与技术|Challenge & response|課題と技術|Défis et techniques","资料|Sources|出典|Sources"];
   function render(){
     const q=id("search").value.trim().toLowerCase(),type=id("type").value;
     id("picks").replaceChildren();
     const order=data.map((_,i)=>i).filter(i=>(!type||data[i][6]===options[type])&&data[i].slice(0,14).join(" ").toLowerCase().includes(q));
     for(const i of new Set([...picks,...order])){
       const b=document.createElement("button"),picked=picks.includes(i);
       b.textContent=(picked?"✓ ":"+ ")+txt(data[i][0]);b.setAttribute("aria-pressed",picked);
       b.disabled=!picked&&picks.length>=4;
       b.onclick=()=>{if(picked)picks=picks.filter(j=>j!==i);else picks.push(i);store(picks);render()};
       id("picks").append(b);
     }
     id("csv").disabled=id("clear").disabled=!picks.length;
     id("results").innerHTML=`<p>${L("匹配|Matches|一致|Résultats")} ${order.length} / ${data.length} · ${L("已选|Selected|選択|Sélection")} ${picks.length} / 4</p>`;
     if(!picks.length)return;
     const cell=(r,j)=>j===4?r[5]+r[4]+" m":j===14?`<a href="${r[15]}" rel="noopener" target="_blank">${r[14]} ↗</a>`:txt(r[j]);
     id("results").innerHTML+=table([L(fields[0]),...picks.map(i=>txt(data[i][0]))],fields.flatMap((s,j)=>s&&j?[[L(s),...picks.map(i=>cell(data[i],j))]]:[]));
   }
   on("search",render,"input");on("type",render,"change");
   on("clear",()=>{picks=[];store(picks);render()});
   on("csv",()=>download([cols,...picks.map(i=>data[i].map(txt))].map(row=>row.map(c=>'"'+String(c).replaceAll('"','""')+'"').join(",")).join("\r\n"),"csv"));
   render();
 }
 const init={studio:gridLab,discovery:gridLab,papers,arena,atlas}[kind];
 const details=root.firstElementChild;
 if(kind==="studio"||kind==="atlas"){
   const project=document.getElementById("ew");
   if(project){
     let restore=false;
     function syncProject(){
       if(details.open){
         restore=document.body.classList.contains("ds-inspect");
         if(restore)document.body.classList.remove("ds-inspect");
       }else if(restore&&innerWidth>=1250&&!document.body.classList.contains("ds-inspect")){
         document.getElementById("ds-toggle")?.click();
       }
     }
     details.addEventListener("toggle",syncProject);
     const jump=document.createElement("button");jump.type="button";jump.className="sx-return";
     jump.textContent=L("进入原工程工作台|Go to project workspace|プロジェクト画面へ|Espace projet")+" ↓";
     jump.onclick=()=>{details.open=false;project.scrollIntoView({block:"start"});if(innerWidth>=1250&&!document.body.classList.contains("ds-inspect"))document.getElementById("ds-toggle")?.click()};
     root.querySelector(".sx-content").prepend(jump);
     window.addEventListener("hashchange",()=>{if(location.hash!=="#sv-experiment")jump.click()});
   }
 }
 function start(){
   if(!details.open)return;

   details.removeEventListener("toggle",start);
   try{init()}catch(e){message(e.message,true);throw e}
 }
 details.addEventListener("toggle",start);start();
})();

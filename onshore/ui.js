"use strict";
(()=>{
 const root=document.getElementById("land"),q=s=>root.querySelector(s);
 const locale=["zh","en","ja","fr"].indexOf(document.documentElement.lang.slice(0,2));
 const L=s=>s.split("|")[locale]||s.split("|")[0];
 const f=x=>Number.isFinite(x)?String(+x.toPrecision(5)):"—";
 const {defaults,bounds,run}=OnshoreStudy;
 const params=[
   ["spacing","井距|Spacing|坑井間隔|Espacement","D","m"],
   ["k","渗透率|Permeability|浸透率|Perméabilité","k","mD"],
   ["h","净厚度|Net pay|有効層厚|Épaisseur utile","h","m"],
   ["phi","孔隙度|Porosity|孔隙率|Porosité","φ","–"],
   ["dp","总压差上限|Pressure budget|圧力差上限|Écart maximal","Δp","MPa"],
   ["rate","目标注水量|Target rate|目標圧入量|Débit cible","q*","m³/d"],
   ["muOil","油黏度|Oil viscosity|油粘度|Viscosité","μo","cP"],
   ["skin","表皮系数|Skin|スキン|Facteur de peau","s","–"],
   ["days","生产期|Horizon|生産期間|Durée","T","d"]
 ];
 const links=[
   ["strata-dfn.html","三维裂缝|3D fractures|三次元亀裂|Fractures 3D"],
   ["strata-field.html","真实油田反演|Field inversion|実績逆解析|Inversion sur site"],
   ["resource-oil.html","非常规油气|Unconventional|非在来型資源|Non conventionnel"],
   ["rd-shale.html","页岩水平井|Shale wells|シェール坑井|Puits de schiste"],
   ["tools/gas-material-balance.html","气藏物质平衡|Gas balance|ガス層物質収支|Bilan gaz"],
   ["rd-dual.html","双孔隙介质|Dual porosity|二重孔隙|Double porosité"],
   ["frontier.html#amr","水驱网格加密|Adaptive mesh|適応格子|Maillage adaptatif"],
   ["frontier.html#field","陆上生产数据|Onshore data|陸上データ|Production terrestre"],
   ["geosphere.html#heat","地热注采|Geothermal|地熱|Géothermie"],
   ["geosphere.html#theis","地下水|Groundwater|地下水|Eaux souterraines"],
   ["frontier.html#co2","地质封存|CO₂ storage|CO₂ 貯留|Stockage du CO₂"]
 ];
 const colors=["#108e92","#4384ed","#ad72bd"];
 const labels=["0.75 D","D","1.25 D"];
 const days=L("见水时间|Breakthrough|水到達|Percée");
 const oil=L("地面累产|Stock-tank oil|累計産油量|Cumul de pétrole");
 const fw=L("地层含水率|Reservoir water cut|地層含水率|Fraction d’eau en place");
 const area=L("单位面积产油|Oil per hectare|面積当たり産油量|Pétrole par hectare");
 const ref=L("低渗油藏 · 合成算例|Tight reservoir · Synthetic case|低浸透率油層・合成例|Réservoir compact · Cas synthétique");
 root.innerHTML=`<div class="ld-links">${links.map(([a,b])=>`<a href="${a}">${L(b)} ↗</a>`).join("")}</div>
 <div class="ld-main">
 <form><div class="ld-head"><h3>${L("注采条件|Well pair|注入・生産条件|Paramètres")}</h3><button type="reset">${L("重置|Reset|初期化|Réinitialiser")}</button></div>
 <div class="ld-grid">${params.map(([k,name,symbol,u])=>`<label title="${L(name)} · ${bounds[k].join(" – ")} ${u}"><span>${L(name)} · ${symbol}</span><span class="ld-unit"><input type="number" name="${k}" min="${bounds[k][0]}" max="${bounds[k][1]}" required step="any" value="${defaults[k]}"><small>${u}</small></span></label>`).join("")}</div>
 <p class="ld-sub">${L("注采量均按地层体积计。井组控制面积为 D²。|Rates are at reservoir conditions. Pattern area is D².|流量は地層条件。各区画の面積は D²。|Débits aux conditions du réservoir. Aire par motif égale à D².")}</p>
 <button type="button" id="ld-csv">CSV ↓</button> <button type="button" id="ld-json">JSON ↓</button></form>
 <div><div id="ld-alert" role="status"></div><section id="ld-result">
 <div class="ld-head"><strong>${ref}</strong><select id="ld-plan" aria-label="D">${labels.map((s,i)=>`<option value="${i}" ${i===1?"selected":""}>${s}</option>`).join("")}</select></div>
 <div id="ld-metrics"></div><div id="ld-graphic"></div>
 <div class="ld-row"><button id="ld-play" aria-label="${L("播放或暂停|Play or pause|再生・停止|Lecture ou pause")}">▶</button><input type="range" id="ld-clock" min="0" max="100" value="64" aria-label="${L("生产时间|Time|時間|Temps")}"><output for="ld-clock"></output></div>
 <div id="ld-now"></div><p id="ld-pressure"></p></section></div></div>
 <section id="ld-comparison"><div class="ld-head"><h3>${L("三种井距对比|Spacing comparison|坑井間隔の比較|Comparaison des espacements")}</h3><select id="ld-var" aria-label="${L("图表|Chart|グラフ|Courbe")}"><option>${area}</option><option>${oil}</option><option>${fw}</option></select></div>
 <div id="ld-curves"></div><div id="ld-table" tabindex="0"></div>
 <p class="ld-sub">${L("井距不同，控制的油量也不同。比较土地利用效率时请看每公顷产量。未模拟井组间干扰或投资成本。|Each spacing drains a different volume. Compare oil per hectare for land use. Neighbouring wells and costs are excluded.|坑井間隔で対象油量が変わるため面積当たりの産油量も比較します。隣接井の干渉と費用は対象外です。|Le volume drainé varie avec l’espacement. Comparez les productions par hectare. Les interférences et les coûts sont exclus.")}</p></section>
 <details><summary>${L("方程、假设与复算|Equations and checks|方程式と検証|Équations et vérification")}</summary>
 <p>${L("两口直井的稳态径向阻力串联。按油水端点流度确定恒定流率，独立求解一维 Buckley–Leverett 水驱。初始含水饱和度 0.20，入口纯水，右端自由流出。|Two vertical wells with steady radial resistances in series. Endpoint mobilities set a constant rate for a separate 1D Buckley–Leverett flood. Initial Sw is 0.20, with pure water at inlet and free outflow.|垂直二坑井の定常放射流抵抗を直列化。端点易動度で流量を固定し、一次元水攻法を独立計算。初期 Sw は 0.20、純水流入と自由流出。|Deux puits verticaux avec résistances radiales en série. Mobilités limites et débit constant pour un déplacement 1D de Buckley–Leverett. Sw initiale de 0,20, entrée d’eau pure et sortie libre.")}</p>
 <code>Rα = μᵅ [ln(D/rw)+s] / (2π × 0.08527017312 × k h krα) · q = min(q*, Δp/(Rw+Ro))<br>PV = φhD² · OOIP = PV(1−Swi)/Bo · V = PV(1−Swi−Sor)<br>M = (krw/μw)/(kro/μo) · f(u) = Mu² / [Mu²+(1−u)²] · τ = qt/V<br>x/D = min(1, τ(1+√(1+M))/2) · tᵦ = 2V / [q(1+√(1+M))]<br>t &lt; tᵦ → Np = qt/Bo · t ≥ tᵦ → f′(u)=1/τ, u ≥ 1/√(1+M), Np = V[u+τ(1−f)]/Bo<br>rw = 0.1 m · Swi = 0.20 · Sor = 0.25 · Bo = 1.2 · μw = 0.6 cP · krw = 0.3 · kro = 0.8</code>
 <p>${L("忽略压裂、非均质、重力、毛管力、启动压力梯度及流度反馈，仅作教学筛选。|No fractures, heterogeneity, gravity, capillarity, threshold gradients or mobility feedback. Teaching model only.|破砕、不均質、重力、毛管力、限界勾配と易動度の時間変化を省略。学習用です。|Modèle pédagogique sans fractures, hétérogénéité, gravité, capillarité, gradient seuil ni rétroaction des mobilités.")}</p>
 <p>M = 1, τ = 25/24 → u = 3/4, f = 0.9, Np Bo/V = 41/48</p>
 <p>Dake, <em>Fundamentals of Reservoir Engineering</em>, $4 · <a href="https://www.onetunnel.org/documents/production-technology-a-simplified-method-for-computing-oil-recovery-by-gas-or-water-drive">Welge (1952) ↗</a></p></details>`;
 const clock=q("#ld-clock"),plan=q("#ld-plan"),play=q("#ld-play"),form=q("form");
 let result,timer;
 const stop=()=>{clearInterval(timer);timer=null;play.textContent="▶"};
 function section(p,x){
   const end=70+500*x/p.spacing;
   const well=(a,b,color,isI)=>`<g transform="translate(${a} 0)"><path d="M-16 70h32l-13-34h-6zM-12 59l18-14M12 59l-18-14M-21 70h42M-9 35h18" fill="none" stroke="#183e50" stroke-width="2.8"/>
    <path d="M0 70V189" stroke="#e9eff4" stroke-width="10"/><path d="M0 70V189" stroke="${color}" stroke-width="5"/>
    <path d="M-6 ${isI?114:125}l6 ${isI?11:-11} 6 ${isI?-11:11}" stroke="${color}" fill="none" stroke-width="3"/>
    <text y="22" text-anchor="middle" fill="#103751">${b}</text></g>`;
   return `<svg viewBox="0 0 640 232" role="img" aria-label="D ${f(p.spacing)} m · x ${f(x)} m">
   <rect width="640" height="232" fill="#d7eaf1"/><path d="M0 40l82 21 108-23 112 18 126-18 158 20 54-14v46H0" fill="#9fc4c2"/>
   <path d="M0 64Q80 77 171 64T370 67T580 69L640 63V232H0" fill="#9c8068"/>
   <path d="M0 84Q160 101 300 85T640 89V126H0" fill="#c6ac89"/>
   <path d="M0 114Q160 128 300 113T640 121V204H0" fill="#506676"/>
   <rect y="150" width="640" height="43" fill="#876449"/>
   <rect x="70" y="150" width="500" height="43" fill="#e2bb79"/>
   <rect x="70" y="150" width="${end-70}" height="43" fill="#1988a5"/>
   <path d="M${end} 146v51" stroke="white" stroke-width="2.5" stroke-dasharray="4 3"/>
   <path d="M109 171H530l-11-6m11 6-11 6" stroke="#153654" stroke-width="2.6" fill="none"/>
   <path d="M70 212H570M70 206v12M570 206v12" stroke="white"/>
   <rect x="232" y="200" width="176" height="25" fill="#9c8068"/><text x="320" y="218" text-anchor="middle" fill="#fff">D = ${f(p.spacing)} m</text>
   ${well(70,L("注水井|Injector|圧入井|Injection"),"#006aa4",true)}${well(570,L("生产井|Producer|生産井|Production"),"#8f4a1e",false)}</svg>`;
 }
 function frame(){
   const j=+plan.value,p=result.plans[j],row=result.series[+clock.value],x=row[7+j];
   q("#ld-graphic").innerHTML=section(p,x);
   q("#ld-result output").textContent=f(row[0])+" d";
   q("#ld-now").innerHTML=`<span>${L("前缘|Front|前線|Front")} <b>${f(x)} m</b></span><span>Np <b>${f(row[1+j])} m³</b></span><span>fw <b>${f(100*row[4+j])}%</b></span>`;
   const cursor=q("#ld-cursor");
   if(cursor)cursor.setAttribute("transform","translate("+(74+5.4*clock.value)+" 0)");
 }

 function chart(){
   const idx=q("#ld-var").selectedIndex;
   const values=result.plans.map((p,i)=>result.series.map(a=>idx===0?a[i+1]*1e4/p.area:idx===1?a[i+1]:a[i+4]*100));
   const hi=idx===2?100:Math.max(...values.flat())*1.05, x=i=>74+5.4*i,y=a=>198-168*a/hi;
   // Show the analytical shock jump instead of interpolating across the sampling interval.
   const line=(a,i)=>{
     const p=result.plans[i],points=a.map((v,j)=>x(j)+","+y(v));
     if(idx===2&&p.bt<=result.v.days){
       const loc=100*p.bt/result.v.days,front=x(loc),u=p.shock;
       const cut=p.mobility*u*u/(p.mobility*u*u+(1-u)**2);
       points.splice(Math.ceil(loc),0,front+","+y(0),front+","+y(100*cut));
     }
     return points.join(" ");
   };
   const keys=result.plans.map((p,i)=>`<button type="button" data-plan="${i}" aria-pressed="${i===+plan.value}"><i style="background:${colors[i]}"></i>${f(p.spacing)} m</button>`);
   q("#ld-curves").innerHTML=`<div class="ld-row">${keys.join("")} <b>${["m³/ha","m³","%"][idx]}</b></div><svg viewBox="0 0 650 240">
   ${[0,.25,.5,.75,1].map(a=>`<path d="M74 ${y(a*hi)}H614" stroke="currentColor" opacity=".2"/><text x="68" y="${5+y(a*hi)}" text-anchor="end">${+(a*hi).toPrecision(3)}</text><text x="${x(100*a)}" y="220" text-anchor="middle">${f(result.v.days*a)}</text>`).join("")}
   ${values.map((a,i)=>`<polyline stroke="${colors[i]}" fill="none" stroke-width="${i===+plan.value?3.6:2}" points="${line(a,i)}"/>`).join("")}
   <path id="ld-cursor" stroke="currentColor" d="M0 24V198" stroke-dasharray="4 3" opacity=".55"/>
   ${result.series.map((a,i)=>`<rect x="${x(i)-2.7}" y="24" width="5.4" height="174" fill="transparent" data-t="${i}"><title>${f(a[0])} d · ${values.map(v=>f(v[i])).join(" / ")}</title></rect>`).join("")}
   <text x="345" y="237" text-anchor="middle">t (d)</text></svg>`;
   frame();
 }
 function show(){
   const {v,plans}=result,p=plans[+plan.value];
   const metrics=[["D",f(p.spacing)+" m"],["q",f(p.q)+" m³/d"],[days,f(p.bt)+" d"],["RF ("+f(v.days)+" d)",f(100*p.rf)+"%"]];
   for(const [i,opt] of Array.from(plan.options).entries())opt.textContent=labels[i]+" · "+f(plans[i].spacing)+" m";
   q("#ld-metrics").innerHTML=metrics.map(([k,a])=>`<div>${k}<strong>${a}</strong></div>`).join("");
   const pressure=q("#ld-pressure");pressure.classList.toggle("ld-warning",p.capacity<v.rate);
   pressure.textContent=(p.capacity<v.rate?L("受压差限制|Pressure limited|圧力差で制限|Limité par la pression"):L("达到目标流量|Target met|目標流量を達成|Débit atteint"))+" · "+L("目标所需|Required|必要圧力差|Écart requis")+" "+f(p.dpRequired)+" MPa · Δp = "+f(p.dpI)+" + "+f(p.dpP)+" MPa";
   const heads=["D (m)","ha","q (m³/d)","OOIP (m³)",days+" (d)",oil+" (m³)","m³/ha","RF (%)","fw (%)"];
   q("#ld-table").innerHTML=`<table><caption>t = ${v.days} d</caption><thead><tr>${heads.map(s=>"<th>"+s+"</th>").join("")}</tr></thead><tbody>${plans.map((a,j)=>`<tr class="${+plan.value===j?"ld-selected":""}">${[a.spacing,a.area/1e4,a.q,a.ooip,a.bt,a.oil,a.oilPerHa,100*a.rf,100*a.waterCut].map(x=>"<td>"+f(x)+"</td>").join("")}</tr>`).join("")}</tbody></table>`;
   chart();
 }
 function update(){
   stop();const alert=q("#ld-alert"),invalid=form.querySelector(":invalid");
   result=null;alert.textContent="";
   if(invalid){
     const k=invalid.name;
     alert.textContent=L(params.find(a=>a[0]===k)[1])+" · "+bounds[k].join(" – ");
   }else{
     try{result=run(Object.fromEntries([...new FormData(form)].map(([k,v])=>[k,Number(v)])))}
     catch(e){alert.textContent=e.message}
   }
   q("#ld-result").hidden=q("#ld-comparison").hidden=q("#ld-json").disabled=q("#ld-csv").disabled=!result;
   if(result)show();
 }
 const download=(ext,data)=>{
   const a=document.createElement("a");a.download="onshore."+ext;a.href=URL.createObjectURL(new Blob([data],{type:"text/plain;charset=utf-8"}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);
 };
 q("#ld-csv").onclick=()=>download("csv",[result.columns,...result.series].join("\n"));
 q("#ld-json").onclick=()=>download("json",JSON.stringify({kind:"Synthetic · radial endpoints + Buckley-Leverett",constants:OnshoreStudy.constants,...result}));
 form.oninput=update;form.onsubmit=e=>e.preventDefault();
 form.onreset=()=>{plan.value=1;clock.value=64;q("#ld-var").selectedIndex=0;setTimeout(update,0)};
 plan.onchange=show;q("#ld-var").onchange=chart;clock.oninput=()=>{stop();frame()};
 q("#ld-curves").onclick=e=>{
   const button=e.target.closest("[data-plan]");
   if(button){plan.value=button.dataset.plan;show()}
   if(e.target.dataset.t){stop();clock.value=e.target.dataset.t;frame()}
 };
 play.onclick=()=>{
   if(timer){stop();return}
   if(clock.value==="100")clock.value=0;
   play.textContent="Ⅱ";timer=setInterval(()=>{clock.value=+clock.value+1;frame();if(clock.value==="100")stop()},110);
 };
 update();
})();

"use strict";
(()=>{
 const root=document.getElementById("rs");
 if(!root)return;
 const id=root.dataset.study,g=ResourceGuide[id],{fields,revision,modelSource}=ResourceBuild;
 const lang=["zh","en","ja","fr"].indexOf(document.documentElement.lang.slice(0,2));
 const t=s=>s.split("|")[lang]||s.split("|")[0],q=s=>root.querySelector(s);
 const n=(x,d=5)=>!x||(id==="oil"&&Math.abs(x)<1e-10)?"0":Math.abs(x)<.001||Math.abs(x)>=1e6?x.toExponential(d-2):String(+x.toPrecision(d));
 const advanced=root.hasAttribute("data-strata"),observed=id==="field";
 const ridge=root.hasAttribute("data-ridge"),cross=id==="crosswell",floodFit=id==="twophase",pinn=id==="physics"||id==="planar";
 const terra=root.hasAttribute("data-terra"),multi=id==="wells";
 const core=root.hasAttribute("data-core"),gas=id==="gas";
 const deep=terra||core||root.hasAttribute("data-deep"),logs=id==="logs"||id==="neural",fit=id==="gasfit";
 const local=t("本地 CSV · 未核验|Local CSV · unverified|ローカル CSV・未検証|CSV local · non vérifié");
 const synth=cross?t("公开气井年报与预测|Public gas reports & predictions|公開ガス年報と予測|Rapports publics et prévisions"):multi?t("公开气井年报与拟合|Public gas reports & fits|公開ガス年報と推定|Rapports publics et modèles"):gas?t("气田实测月报与模型估算|Reported gas and estimates|実測月報と推定|Relevés de gaz et estimations"):logs?t("公开实测 · 堪萨斯七井|Public logs · 7 Kansas wells|公開検層・カンザス7坑井|Diagraphies publiques · 7 puits"):observed?t("公开年产量与模型拟合|Public records and model fits|公開年産量とモデル推定|Données publiques et ajustements"):t("教学合成数据|Synthetic study|合成教材データ|Données synthétiques");
 const base=t("基准|Baseline|基準|Référence"),input=t("实验参数|Inputs|実験条件|Paramètres");
 const table=t("数值表|Samples|数値表|Échantillons"),unit=(label,u)=>t(label)+(u&&u!=="–"?" / "+u:"");
 const ctrl=(key,text)=>`<button type="button" id="rs-${key}">${t(text)}</button>`;
 root.innerHTML=`<div class="rs-tabs">${Object.entries(ResourceGuide).map(([k,o])=>`<a ${k===id?'aria-current="page"':""} href="${ridge?"ridge":terra?"terra":core?"core":deep?"deep":advanced?"strata":"resource"}-${k}.html">${t(o.label)}</a>`).join("")}</div>
 <div class="rs-row rs-info"><span><a href="${ridge?"terra-wells.html":terra?"core-gas.html":core?"deep-coupled.html":deep?"strata-dfn.html":advanced?"resource-oil.html":"strata-dfn.html"}">${advanced?t("基础实验|Benchmarks|基礎実験|Études simples"):t("进阶实验|Advanced studies|発展実験|Études avancées")} ↗</a>${deep?"":`　<a href="deep-coupled.html">${t("耦合与验证|Coupling & validation|連成と検証|Couplage et validation")} ↗</a>`}${terra&&!ridge?`　<a href="ridge-crosswell.html">${t("跨井与联合反演|Cross-well & joint studies|坑井間と同時逆解析|Prévision et inversion")} ↗</a>`:core?`　<a href="terra-wells.html">${t("多井与物理反演|Multiwell & physics inversion|多坑井・物理逆解析|Inversion multipuits et physique")} ↗</a>`:deep&&!terra?`　<a href="core-gas.html">${t("气田与耦合实验|Gas & coupled models|ガス田・連成解析|Gaz et couplages")} ↗</a>`:""}　<span id="rs-source">${synth}</span> · ${t("浏览器本地计算|Local computation|ブラウザ内で計算|Calcul local")}</span><span id="rs-status" role="status"></span></div>
 <div class="rs-shell"><form id="rs-inputs" novalidate>
 <div class="rs-row"><h3>${input}</h3><button type="reset">${t("恢复示例|Reset|初期化|Réinitialiser")}</button></div>
 ${fit?`<div id="dp-upload"></div>`:""}<div class="rs-fields">${fields[id].map(([k,v,lo,hi,step,u],i)=>g.choices?.[k]?`<label class="rs-choice"><span>${t(g.params[i])}</span><select name="${k}">${g.choices[k].map((label,j)=>`<option value="${j}" ${v===j?"selected":""}>${t(label)}</option>`).join("")}</select></label>`:`<label><span>${unit(g.params[i],u)}</span>
 <input type="number" name="${k}" required min="${lo}" max="${hi}" value="${v}" step="${step}" title="${lo} … ${hi} ${u}"><small>${lo} … ${hi}</small></label>`).join("")}</div>
 <p id="rs-error" role="alert"></p>
 <div class="rs-row">${ctrl("pin","固定当前方案|Pin baseline|基準に固定|Fixer la référence")}${ctrl("unpin","清除|Clear|解除|Effacer")}</div>
 <div id="rs-changes"></div></form>
 <section id="rs-out" hidden>
 <div id="rs-metrics"></div><div id="rs-spatial"></div>
 <div class="rs-row rs-controls"><select id="rs-view" aria-label="${t("图表|Chart|グラフ|Graphique")}">${g.views.map(([title],i)=>`<option value="${i}">${t(title)}</option>`).join("")}</select>
 <div>${ctrl("csv","CSV")} ${ctrl("json","JSON")} ${ctrl("svg","SVG")}</div></div>
 <div id="rs-plot"></div>
 <input id="rs-step" type="range" min="0" step="1" aria-label="${t(g.x[0])}">
 <div id="rs-values"></div><div id="rs-detail"></div>
 <div id="rs-diagnostic"></div>
 <details id="rs-table"><summary>${table}</summary><div class="rs-scroll"></div></details>
 ${terra?`<div class="rs-row tr-exports"><small>${t("研究草稿未经同行评审。复算包内含当前曲线、数据和离线计算程序。|Unreviewed draft. Replay includes the selected chart, data and offline solver.|未査読の草稿。選択中の図、データ、オフライン計算コードを同梱。|Brouillon non évalué. Archive avec graphique, données et calcul hors ligne.")}</small><div>${ctrl("paper","英文草稿 · MD|English draft · MD|英文草稿 · MD|Brouillon anglais · MD")} ${ctrl("pack","复算包 · ZIP|Replay · ZIP|再現 · ZIP|Rejouer · ZIP")}</div></div>`:""}
 </section></div>
 <section class="rs-notes"><h3>${t("控制方程与适用范围|Equations and limits|支配方程式と適用範囲|Équations et limites")}</h3>
 <div class="rs-math">${g.eq}</div><p>${t(g.note)} ${g.standard?t(g.standard):""}</p>
 <div class="rs-row"><div>${g.refs.map(([title,url])=>`<a href="${url}" target="_blank" rel="noopener">${title} ↗</a>`).join(" · ")}</div><small>SHA-256 · ${revision.slice(0,12)}</small></div></section>`;
 const form=q("form"),out=q("#rs-out"),plot=q("#rs-plot"),step=q("#rs-step"),view=q("#rs-view");
 const pin=q("#rs-pin"),clear=q("#rs-unpin"),error=q("#rs-error"),status=q("#rs-status");
 let current,baseline,worker,timer,drawState,extra;
 let history=null,uploadError="";
 const resetCSV=fit?DeepView.setup({q,t,change:(data,message)=>{
   history=data;uploadError=message;baseline=null;
   form.elements.namedItem("seed").disabled=!!data;
   q("#rs-source").textContent=data||message?local:synth;
   refresh();
 }}):null;
 const colors=["var(--link)","var(--good)","var(--purple)","var(--muted)","var(--ink)", "var(--link)"];
 // Preserve unsampled depth intervals in both displayed and exported logs.
 const segments=rows=>{
   if(!logs)return [rows];
   const series=[[]];
   for(const [i,row] of rows.entries()){
     if(i&&row[0]-rows[i-1][0]>.153)series.push([]);
     series.at(-1).push(row);
   }
   return series;
 };
 const curved=(rows,j,X,Y)=>rows.map(r=>X(r[0]).toFixed(2)+","+Y(r[j]).toFixed(2)).join(" ");
 // The baseline uses its own physical abscissa. No interpolation outside sampled data.
 function chart(){
   if(!current)return;
   const {rows}=current.result,[title,u,...ys]=g.views[view.value];
   const lines=ys.map((j,i)=>({j,rows,color:terra&&i===5?"var(--trace)":colors[i],label:t(g.cols[j-1])}));
   const predicted=cross&&ys.length===4||floodFit&&[1,4].includes(ys[0])||pinn&&ys.length===3||(multi||gas)&&ys.length>1;
   const primary=predicted?1:id==="reactive"&&ys.length===5?1:fit&&ys.length===2?1:observed&&ys.length===3?1:id==="inverse"?1:id==="tight"&&ys.length===3?2:id==="shale"&&view.value==="0"?1:0;
   if(baseline&&!(cross&&(baseline.v.well!==current.v.well||baseline.v.start!==current.v.start))&&!(gas&&baseline.v.windowId!==current.v.windowId)&&!((logs||multi)&&baseline.v.well!==current.v.well))lines.push({j:ys[primary],rows:baseline.result.rows,color:terra&&ys.length>4?"var(--comparison)":colors[4],label:base+" · "+lines[primary].label,alt:true});
   const xs=lines.flatMap(l=>l.rows.map(r=>r[0])),vs=lines.flatMap(l=>l.rows.map(r=>r[l.j]));
   const xmin=Math.min(...xs),xmax=Math.max(...xs),ymin=Math.min(...vs),ymax=Math.max(...vs);
   const flat=ymax-ymin<Math.max(1,Math.abs(ymax))*1e-11;
   const spread=flat?Math.max(.02,Math.abs(ymax)*.05):ymax-ymin;
   const scale=10**Math.floor(Math.log10(spread/4));
   const grid=scale*[1,1.25,1.5,2,2.5,3,4,5,6,8,10].find(s=>s*scale>=spread/4);
   const first=Math.floor((ymin-(flat?spread/2:0))/grid);
   const last=Math.ceil((ymax+(flat?spread/2:0))/grid);
   const lo=first*grid,hi=last*grid;
   const w=Math.max(286,plot.clientWidth),h=w<450?266:300,left=70,right=w-14,bottom=h-48,top=31;
   const X=x=>left+(right-left)*(x-xmin)/(xmax-xmin),Y=y=>bottom-(bottom-top)*(y-lo)/(hi-lo);
   const ticks=(count,fn)=>Array.from({length:count+1},(_,i)=>fn(i/count)).join("");
   const label=unit(title,u),xLabel=unit(...g.x);
   const tickDigits=Math.min(10,Math.max(4,Math.ceil(Math.log10(Math.max(Math.abs(lo),Math.abs(hi))/(hi-lo)))+2));
   const split=pinn?current.result.constants.testStart_d:observed?current.result.lastTrain+.5:fit||gas||multi||floodFit?current.result.lastTrain:0;
   plot.innerHTML=`<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${label}" xmlns="http://www.w3.org/2000/svg">
    <text x="6" y="16">${label}</text>
    ${observed||fit||gas||multi||floodFit||pinn?`<rect x="${X(split)}" y="${top}" width="${right-X(split)}" height="${bottom-top}" fill="var(--soft)"/><path d="M${X(split)} ${top} V${bottom}" stroke="var(--link)" stroke-dasharray="3 4"/>`:""}
    ${ticks(last-first,f=>{const y=(first+Math.round((last-first)*f))*grid;return `<path d="M${left} ${Y(y)}H${right}" stroke="var(--line)"/><text x="${left-8}" y="${Y(y)+4}" text-anchor="end">${n(y,tickDigits)}</text>`})}
    ${ticks((id==="dfn"||gas||cross)?Math.min(w<430?3:5,xmax-xmin):w<430?3:5,f=>{const x=xmin+((observed||gas||multi||cross||id==="dfn")?Math.round((xmax-xmin)*f):(xmax-xmin)*f);return `<text x="${X(x)}" y="${bottom+19}" text-anchor="${f===1?"end":"middle"}">${n(x,4)}</text>`})}
    <text x="${(left+right)/2}" y="${h-5}" text-anchor="middle">${xLabel}</text>
    ${lines.flatMap(l=>segments(l.rows).map(part=>`<polyline fill="none" stroke="${l.color}" stroke-width="2" ${l.alt?'stroke-dasharray="5 4"':observed&&l.j===3?'stroke-dasharray="2 5"':""} points="${curved(part,l.j,X,Y)}"/>`)).join("")}
    <g id="rs-cursor"></g></svg>`;
   drawState={lines,top,bottom,X,Y,u,left,right,w,h,xmin,xmax};
   read();
 }
 function read(){
   if(!current||!drawState)return;
   const {lines,top,bottom,X,Y,u}=drawState,i=+step.value,row=current.result.rows[i],x=row[0];
   let dots=`<path d="M${X(x)} ${top}V${bottom}" stroke="var(--muted)" stroke-dasharray="3 4"/>`;
   let html=`<b>${t(g.x[0])} ${n(x)} ${g.x[1]==="–"?"":g.x[1]}</b>`;
   for(const l of lines){
     const val=l.alt?l.rows.find(r=>r[0]===x)?.[l.j]:row[l.j];
     if(val!=null)dots+=`<circle cx="${X(x)}" cy="${Y(val)}" r="3.5" fill="${l.color}"/>`;
     html+=`<span style="--c:${l.color}" class="${l.alt?"rs-dashed":""}">${l.label} <b>${val==null?"—":(observed&&l.j===1?String(val):n(val,observed?7:5))+(u==="–"?"":" "+u)}</b></span>`;
   }
   q("#rs-cursor").innerHTML=dots;q("#rs-values").innerHTML=html;
   if(extra)extra.show(i);else if(!advanced)profile(i,row);
 }
 plot.onpointermove=plot.onpointerdown=e=>{
   if(!current||!drawState)return;
   const {w,left,right,xmin,xmax}=drawState,r=plot.getBoundingClientRect();
   const x=xmin+((e.clientX-r.left)*w/r.width-left)*(xmax-xmin)/(right-left);
   const samples=current.result.rows;
   step.value=samples.reduce((j,a,i)=>Math.abs(a[0]-x)<Math.abs(samples[j][0]-x)?i:j,0);
   read();
 };
 step.oninput=read;view.onchange=chart;
 new ResizeObserver(()=>{if(current&&drawState?.w!==Math.max(286,plot.clientWidth))chart()}).observe(plot);
 function profile(i,row){
   const {frames,profile}=current.result,detail=q("#rs-detail");
   if(frames){
     const a=frames[i];
     detail.innerHTML=`<div class="rs-row"><b>${t("沿程压降比例|Drawdown profile|圧力低下率|Rabattement relatif")}</b><small>0 → 100 %</small></div><div class="rs-scale">${a.map((y,j)=>`<i title="${n(j*current.v.spacing/128)} m · ${n(y)} %" style="background:hsl(${202-36*y/100} 68% ${94-68*y/100}%)"></i>`).join("")}</div><div class="rs-row"><small>0 m · ${n(a[0])} %</small><small>${n(current.v.spacing/2)} m · ${n(a.at(-1))} %</small></div>`;
   }else if(profile){
     const points=ratio=>[1,-1].map((s,j)=>(j?[...profile].reverse():profile).map(([x,y])=>`${200+196*x/current.v.a},${38+s*34*ratio*y/profile[50][1]}`).join(" ")).join(" ");
     detail.innerHTML=`<div class="rs-row"><b>${t("开度剖面 · 纵向放大|Aperture · exaggerated|開口幅・縦強調|Ouverture · exagérée")}</b><small>${n(row[1])} mm</small></div><svg viewBox="0 0 400 76"><polygon points="${points(1)}" fill="none" stroke="var(--muted)" stroke-dasharray="3 3"/><polygon points="${points(row[1]/current.result.rows[0][1])}" fill="var(--good)" fill-opacity=".4" stroke="var(--good)"/></svg><div class="rs-row"><small>−${current.v.a} m</small><small>0 m</small><small>+${current.v.a} m</small></div>`;
   }
 }
 function tab(headers,rows){
   return `<table><thead><tr>${headers.map(h=>`<th>${h}</th>`).join("")}</tr></thead><tbody>${rows.map(a=>"<tr>"+a.map(x=>`<td>${typeof x==="number"?n(x,7):x}</td>`).join("")+"</tr>").join("")}</tbody></table>`;
 }
 function diagnostics(r){
   if(id==="inverse"){
     const {train,validation,test}=r.counts;
     return `<p>${t("训练 / 选参 / 盲测|Train / tune / blind test|訓練 / 検証 / 評価|Entraînement / validation / test")} · ${train} / ${validation} / ${test}</p>
     <p>${t("指标为盲测集汇总，曲线取第一条盲测道。阻抗误差和地震道拟合残差越低越好。|Metrics pool the blind set. Plot shows trace 1. Lower errors in impedance and seismic fit are better.|指標は評価全体、曲線は最初の波形。インピーダンスと波形の誤差は小さいほど良好。|Scores sur le test complet, première trace affichée. Les deux erreurs sont à minimiser.")}</p>
     <details><summary>${t("正则化选参|Regularization|正則化|Régularisation")} · λ = ${r.lambdaAI} / ${r.lambdaPhysics}</summary><div class="rs-scroll">${tab(["AI λ","Z RMSE (MRayl)","Tikhonov λ","Z RMSE (MRayl)"],r.validation.ai.map(({lambda,rmse},i)=>[lambda,rmse,r.validation.physics[i].lambda,r.validation.physics[i].rmse]))}</div></details>
     <details><summary>${t("逐道盲测误差|Blind errors by trace|各評価波形の誤差|Erreurs par trace")} · ${test}</summary><div class="rs-scroll">${tab(["#",...g.metrics.map(a=>unit(...a))],r.testRMSE.map((s,i)=>[i+1,...s]))}</div><p>RMS [d(2Z) − d(Z)] = ${n(r.scaleMismatch)}</p></details>`;
   }
   if(id==="hydrogen")return `<p>${t("理想气体工作气|Ideal working gas|理想気体での容量|Gaz utile idéal")} · ${n(r.idealWorking)} t　 Z ∈ [${n(r.zMin)}, ${n(r.zMax)}]</p>`;
   if(id==="egs")return `<p>t₁₀ · ${t("按解析式求解|Analytical solution|解析解|Solution analytique")} ${r.reached?"":" · "+t("超过研究时段|Beyond study period|計算期間外|Hors période")}</p>`;
   if(id==="tight")return `<p>${t("仅计压敏|Pressure sensitivity alone|圧力依存のみ|Sensibilité seule")} · ${n(r.rows.at(-1)[2],7)} Sm³/d</p>`;
   if(id==="oil")return `<p>${t("弹性释放比例不等于原油采收率。孤立裂缝外推可超出有限储量。|Elastic release is not oil recovery. Isolated extrapolation can exceed finite storage.|弾性放出率は原油回収率とは異なります。単独亀裂の外挿は有限貯留量を超え得ます。|La fraction libérée diffère du taux de récupération. L’extrapolation isolée peut dépasser le stock fini.")}</p>`;
   return "";
 }
 function dataTable(){
   if(q("#rs-table").open&&current){
     const {columns,rows}=current.result;q("#rs-table .rs-scroll").innerHTML=tab(columns,rows);
   }
 }
 q("#rs-table").ontoggle=dataTable;
 function compare(){
   clear.disabled=!baseline;
   const changes=baseline?fields[id].map(([k,,,,,u],i)=>current.v[k]===baseline.v[k]?"":`<div>${t(g.params[i])} · ${g.choices?.[k]?t(g.choices[k][baseline.v[k]]):baseline.v[k]} → ${g.choices?.[k]?t(g.choices[k][current.v[k]]):current.v[k]} ${u}</div>`).join(""):"";
   q("#rs-changes").innerHTML=baseline?`<b>${base} · Δ</b>${changes||" 0"}`:"";
   q("#rs-metrics").innerHTML=g.metrics.map(([label,u],i)=>{
     if(observed&&i===0&&current.v.basis)u="bbl/(well·yr)";
     const compatible=!baseline||!(cross&&current.v.start!==baseline.v.start||floodFit&&i>=2&&(current.v.seed!==baseline.v.seed||current.v.hold!==baseline.v.hold||current.v.k!==baseline.v.k||current.v.phi!==baseline.v.phi||current.v.noise!==baseline.v.noise)||observed&&(i===0&&current.v.basis!==baseline.v.basis||i===3&&current.v.hold!==baseline.v.hold)||fit&&i>=2&&(current.v.hold!==baseline.v.hold||current.v.seed!==baseline.v.seed)||logs&&(i<3||core)&&current.v.well!==baseline.v.well||multi&&(current.v.hold!==baseline.v.hold||i===0&&current.v.well!==baseline.v.well)||gas&&(current.v.windowId!==baseline.v.windowId||current.v.hold!==baseline.v.hold));
     const value=current.result.metrics[i],delta=baseline?value-baseline.result.metrics[i]:0;
     return `<div><span>${t(label)}</span><strong>${n(value,6)} <small>${u==="–"?"":u}</small></strong>${baseline&&compatible?`<small>Δ ${delta>0?"+":""}${n(delta)} ${u==="%"?"pp":u==="–"?"":u}</small>`:""}</div>`;
   }).join("");
   chart();
 }
 pin.onclick=()=>{baseline=current;compare()};
 clear.onclick=()=>{baseline=null;compare()};
 function download(ext,s,type){
   if(!current)return;
   const a=document.createElement("a");
   a.href=URL.createObjectURL(new Blob([s],{type}));
   a.download="subtervium-"+(multi||cross?"Lakeshore-"+current.result.well+"-":observed?current.result.source.number+"-":gas?"Saltfleetby-":logs?"public-"+current.result.well+"-":current.synthetic?"synthetic-":"local-")+id+"."+ext;a.click();
   setTimeout(()=>URL.revokeObjectURL(a.href),5000);
 }
 q("#rs-json").onclick=()=>download("json",JSON.stringify({...current,baseline},null,2),"application/json");
 function csvData(){
   if(cross){
     const {folds,source}=current.result;
     const data=[["study","origin","well","revision","year","reported_Mcf","analog_Mcf","persistence_Mcf","mean_Mcf","scored","n_donors","source","snapshot_sha256"]];
     for(const w of folds)w.reported.forEach((z,i)=>data.push([id,"public_crosswell",w.api,revision,current.v.start+i,z??"",w.pred[i],w.last,w.average,Number(z!==null),w.donorIds.length,source.url,source.sha256]));
     return data.map(row=>row.join(",")).join("\r\n");
   }
   if(multi){
     const {details,source}=current.result;
     const data=[["study","origin","well","revision","year","reported_Mcf","joint_Mcf","independent_Mcf","common_Mcf","reported_minus_joint_Mcf","producing_months","test","source","snapshot_sha256"]];
     for(const w of details)w.vol.forEach((z,i)=>data.push([id,"public_wells",w.api,revision,2001+i,z,...w.predictions.map(p=>p[i]),z-w.predictions[0][i],w.months[i],Number(i>=24-current.v.hold),source.url,source.sha256]));
     return data.map(row=>row.join(",")).join("\r\n");
   }
   const {columns,rows,source}=current.result;
   const provenance=gas?"public_gas":logs?"public_logs":current.synthetic?"synthetic":"local_unverified";
   const data=deep?[["study","origin","well","revision",...columns],...rows.map(r=>[id,provenance,current.result.well||"",revision,...r])]:observed?[["field_number","fit_basis",...columns],...rows.map(r=>[source.number,current.v.basis?"per_well":"whole_field",...r])]:[columns,...rows];
   if(gas){
     data[0].push("field","dataset","attribution","licence");
     for(const row of data.slice(1))row.push(source.name,source.title+" "+source.copyright,source.credit,source.terms);
   }
   return data.map(r=>r.join(",")).join("\r\n");
 };
 function svgData(){
   const {w,h,lines}=drawState,svg=q("#rs-plot svg").cloneNode(true),height=h+48+lines.length*22;
   svg.querySelector("g").remove();
   svg.setAttribute("viewBox","0 0 "+w+" "+height);
   svg.setAttribute("width",w);svg.setAttribute("height",height);
   svg.insertAdjacentHTML("beforeend",lines.map((l,i)=>`<path d="M12 ${h+20+i*22}h24" stroke="${l.color}" stroke-width="2" ${l.alt?'stroke-dasharray="5 4"':""}/><text x="44" y="${h+24+i*22}">${l.label}</text>`).join("")+`<text x="12" y="${height-10}">${q("#rs-source").textContent} · ${id} · ${revision.slice(0,8)}</text>`);
   svg.insertAdjacentHTML("afterbegin",'<rect width="100%" height="100%" fill="var(--card)"/>');
   svg.setAttribute("font-size","12");
   if(deep){
     const caption=svg.lastElementChild;
     const text=caption.textContent;
     caption.textContent=text.slice(0,text.lastIndexOf(" · "+id));
     const meta=caption.cloneNode();
     meta.textContent=[id,current.result.well,revision.slice(0,10)].filter(Boolean).join(" · ");
     meta.setAttribute("y",height+9);svg.append(meta);
     svg.setAttribute("viewBox","0 0 "+w+" "+(height+20));svg.setAttribute("height",height+20);
   }
   if(multi||cross){
     const a=current.result.source;
     const desc=document.createElementNS("http://www.w3.org/2000/svg","desc");
     desc.textContent=[a.name,a.title,a.url,a.sha256].join(" · ");svg.prepend(desc);
   }
   if(gas){
     const a=current.result.source;
     const desc=document.createElementNS("http://www.w3.org/2000/svg","desc");
     desc.textContent=[a.name,a.title,a.copyright,a.credit,a.terms].join(" · ");svg.prepend(desc);
     svg.lastElementChild.textContent=a.name+" · "+current.result.rows[0][11]+"–"+current.result.rows.at(-1)[11]+" · "+revision.slice(0,8);
   }
   if(observed){
     const caption=svg.lastElementChild;
     caption.textContent=current.result.source.name+" · "+current.v.start+"–2025 · Arps · "+revision.slice(0,8);
     caption.setAttribute("font-size","11");
   }svg.setAttribute("font-family","sans-serif");svg.setAttribute("fill","var(--ink)");
   const css=getComputedStyle(root);
   return svg.outerHTML.replace(/var\((--\w+)\)/g,(_,v)=>css.getPropertyValue(v).trim());
 };
 q("#rs-csv").onclick=()=>download("csv",csvData(),"text/csv;charset=utf-8");
 q("#rs-svg").onclick=()=>download("svg",svgData(),"image/svg+xml");
 if(terra){
   const paper=pack=>TerraReport(current,baseline,g,Number(view.value),pack);
   q("#rs-paper").onclick=()=>download("md",paper(false),"text/markdown;charset=utf-8");
   q("#rs-pack").onclick=()=>download("zip",TerraBundle(current,baseline,modelSource,paper(true),csvData(),svgData()),"application/zip");
 }
 function refresh(delay=0){
   clearTimeout(timer);worker?.terminate();worker=null;
   extra?.stop();extra=null;current=null;drawState=null;out.hidden=true;
   pin.disabled=clear.disabled=true;error.textContent=status.textContent=q("#rs-changes").textContent="";
   if(uploadError){error.textContent=uploadError;return}
   const v={};
   for(const [k,,lo,hi] of fields[id]){
     const el=form.elements.namedItem(k);el.removeAttribute("aria-invalid");
     v[k]=g.choices?.[k]?Number(el.value):el.valueAsNumber;
     if(!Number.isFinite(v[k])||v[k]<lo||v[k]>hi||((id==="inverse"||k==="cycles"||g.integers?.includes(k))&&!Number.isInteger(v[k]))){
       el.setAttribute("aria-invalid","true");
       error.textContent=t("请检查参数范围|Check input ranges|入力範囲を確認|Vérifier les limites");
     }
   }
   const pair={tight:["pe","pw"],shale:["pi","pf"],hydrogen:["pMax","pMin"]}[id];
   if(pair&&v[pair[0]]<=v[pair[1]]){
     error.textContent=pair.map(k=>t(g.params[fields[id].findIndex(f=>f[0]===k)])).join(" > ");
     form.elements[pair[1]].setAttribute("aria-invalid","true");
   }
   if(error.textContent)return;
   status.textContent=t("计算中…|Computing…|計算中…|Calcul en cours…");
   timer=setTimeout(()=>{
     const start=performance.now();
     function stop(message){
       worker?.terminate();worker=null;error.textContent=message;status.textContent="";
     }
     try{
       const url=URL.createObjectURL(new Blob([modelSource],{type:"text/javascript"}));
       let w;try{w=new Worker(url)}finally{URL.revokeObjectURL(url)}
       worker=w;
       w.onerror=e=>{if(w===worker)stop(e.message||"Worker error")};
       w.onmessage=({data:{result,error,progress}})=>{
         if(w!==worker)return;
         if(progress){status.textContent=progress.join(" / ");return}
         stop(error||"");if(error)return;
         status.textContent=t("计算完成|Computed|計算完了|Calcul terminé")+" · "+Math.round(performance.now()-start)+" ms";
         current={id,v,revision,synthetic:fit?result.synthetic:!observed&&!logs&&!gas&&!multi&&!cross,result};out.hidden=false;pin.disabled=false;
         step.max=result.rows.length-1;step.value=id==="seismic"?Math.round(result.peakDay):floodFit?result.train:gas||multi?result.rows.length-v.hold:core&&id==="reactive"?20:id==="slip"?result.rows.reduce((j,row,i)=>Math.abs(row[0]-result.peakDay)<Math.abs(result.rows[j][0]-result.peakDay)?i:j,0):id==="mixture"?Math.floor(+step.max*.45):id==="egs"&&result.reached
           ?result.rows.reduce((j,row,i)=>Math.abs(row[0]-result.metrics[2])<Math.abs(result.rows[j][0]-result.metrics[2])?i:j,0)
           :Math.round(+step.max*(id==="oil" ? .125 : id==="inverse" ? .5 : 1));
         q("#rs-diagnostic").innerHTML=diagnostics(result);
         if(advanced||deep)extra=(terra?TerraView:core?CoreView:deep?DeepView:StrataView).mount({id,r:result,v,t,n,tab,step,read,q});
         compare();dataTable();
       };
       w.postMessage({id,v,history});
     }catch(e){stop(e.message)}
   },delay);
 }
 form.oninput=()=>refresh(260);
 form.onreset=()=>queueMicrotask(()=>fit?resetCSV():refresh());
 form.onsubmit=e=>{e.preventDefault();refresh()};
 refresh();
})();

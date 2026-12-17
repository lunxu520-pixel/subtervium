"use strict";
(()=>{
 const root=document.getElementById("research-cases"),cases=globalThis.researchCases;
 const {esc,fmt,plot,download,csv}=Phase3Learn;
 const locale=["zh","en","ja","fr"].indexOf(document.documentElement.lang.slice(0,2));
 const tr=s=>{const a=s.split("|");return a[locale]||a[1]||a[0]};
 const copy={
 channels:[
 "快速通道会让热突破提前多久？|How much sooner does a fast path cool production?|高速流路は熱到達をどれだけ早めるか|Quel est l’effet d’un trajet rapide sur la percée thermique ?",
 "固定总流量，将 15% 的截面设为 8 倍渗透率。比较混合出口与均质储层降至 145 °C 的时间。|At fixed total flow, 15% of the section has eight times the permeability. Compare time to 145 °C at the mixed outlet and in a uniform reservoir.|断面の15%を浸透率8倍とし、混合出口と均質層が145 °Cに達する時間を比較。|À débit fixé, 15 % de la section a une perméabilité multipliée par huit. Comparer le temps pour atteindre 145 °C.",
 "两条通道之间无侧向换热。加密时间步后，混合突破约为 1.76 年。|No lateral heat exchange. Halving the time step gives about 1.76 years to breakthrough.|側方熱交換なし。時間刻み半減で約1.76年。|Sans échange latéral. Un pas de temps divisé par deux donne environ 1,76 an."],
 strata:[
 "低渗中层如何影响水驱？|How does a tight middle bed affect flooding?|低浸透率の中層は水攻にどう影響するか|Comment une couche peu perméable modifie-t-elle le balayage ?",
 "顶层注水，底层生产。比较中层渗透率为顶层 20% 与 100% 的两个情景。图中是三层平均含水饱和度。|Inject at the top and produce at the bottom. Compare middle-bed permeability at 20% and 100% of the top bed. Lines show layer mean water saturation.|上層圧入・下層生産。中層浸透率を上層の20%と100%に設定。図は層平均水飽和率。|Injection en haut, production en bas. Comparer une couche médiane à 20 % et 100 % de la perméabilité supérieure. Courbes des saturations moyennes.",
 "三层网格未考虑重力与毛管作用。|Three beds without gravity or capillarity.|重力・毛管作用なし。|Trois couches sans gravité ni capillarité."],
 invert:[
 "井底压力和油量能恢复给定参数吗？|Can pressure and oil rate recover known properties?|圧力と油量から物性を復元できるか|Peut-on retrouver les propriétés par pression et débit ?",
 "前 9 期搜索，后 3 期检验。已知输入为 137 mD 和 0.213，图中对照注入井底压力。|Nine periods for fitting, three for testing. Known inputs are 137 mD and 0.213. The plot compares injector pressure.|9期で同定し3期で検証。既知値は137 mD、0.213。図は圧入坑底圧。|Neuf périodes de calage et trois de test. Paramètres connus de 137 mD et 0,213. Comparaison des pressions d’injection.",
 "样本和反演使用同一模型，只验证数值回收。|A same-model synthetic twin tests numerical recovery only.|同一モデルの合成実験のみ。|Vérification numérique sur données issues du même modèle."],
 nested:[
 "自动选模能提高跨井表现吗？|Does model selection transfer across wells?|選択したモデルは他井にも通用するか|La sélection se généralise-t-elle à un autre puits ?",
 "七口井逐一留出，六口开发井内部选模。比较宏 F1 与固定 LDA。横轴为井编号。|Seven outer wells, six inner validation folds. Compare macro F1 against fixed LDA by well ID.|7井を順に保留し6井で選択。井番号別に固定 LDA とマクロ F1 を比較。|Sept puits réservés tour à tour. Sélection sur six puits et comparaison du F1 macro avec LDA fixe.",
 "平均宏 F1 低于基线，不能推断跨盆地表现。|Mean macro F1 falls below baseline. No cross-basin inference.|平均 F1 は基準以下。別盆地には外挿不可。|F1 moyen inférieur à la référence. Aucune extrapolation à un autre bassin."],
 rolling:[
 "逐年回放能否超过均值预测？|Can annual selection beat the mean?|年ごとの選択は平均予測を上回るか|La sélection annuelle dépasse-t-elle la moyenne ?",
 "GRANE 在 2020–2024 年逐年年初预测，比较选中模型和过去 12 个月均值。|At each January from 2020 to 2024, compare the selected forecast against the trailing 12-month mean for GRANE.|GRANE の2020〜2024年を毎年1月に予測し直近12か月平均と比較。|Pour GRANE de 2020 à 2024, comparer chaque janvier la sélection à la moyenne des 12 mois précédents.",
 "保留 2022 年 5 月负净量。五年合计误差较低，仅两年单独胜出。|Negative net volume retained for May 2022. Lower pooled error, but only two annual wins.|2022年5月の負値を保持。総合誤差は小さいが年別では2勝。|Net négatif conservé en mai 2022. Erreur globale inférieure, mais deux années gagnantes."]
 };
 
 const col=([title,u])=>tr(title)+(u?" · "+u.replace(" oil",""):"");
 function display(){
   const a=cases.find(r=>"#"+r.id===location.hash)||cases[0],t=a.table;
   const [title,method,limit]=copy[a.id].map(tr);
   const src=["nested","rolling"].includes(a.id)?tr("公开观测|Public observations|公開観測|Données publiques"):tr("合成算例|Synthetic benchmark|合成例|Cas synthétique");
   const source=a.id==="nested"?["Kansas well logs (2016)","https://github.com/seg/tutorials-2016/tree/master/1610_Facies_classification"]:a.ref;
   root.innerHTML=`<select id="rc-pick" aria-label="${tr("选择研究|Select study|研究選択|Étude")}">${cases.map((r,i)=>`<option value="${r.id}" ${a.id===r.id?"selected":""}>0${i+1}　${tr(r.name)}</option>`).join("")}</select><nav>${cases.map((r,i)=>`<a href="#${r.id}" aria-current="${r===a?"page":"false"}">0${i+1}　${tr(r.name)}</a>`).join("")}</nav>
    <article><small>${src}　 /　 ${tr("默认参数|Default inputs|既定条件|Paramètres par défaut")}</small><h2>${title}</h2><p>${method}</p>
    <div class="rc-grid">${a.metrics.map(([n,x,u])=>`<div>${tr(n)}<strong>${typeof x==="string"?tr(x):fmt(x)} <small>${u?.replace(" oil","")||""}</small></strong></div>`).join("")}</div>
    <div id="rc-chart"></div><p class="rc-note">${limit}</p>
    <footer><a class="rc-open" href="geosphere.html#${a.id}">${tr("打开实验复算|Reproduce in lab|実験を再現|Reproduire")} ↗</a>
    <button id="rc-input">${tr("输入|Inputs|入力|Entrées")} JSON</button><button id="rc-csv">${tr("数据表|Data|データ|Tableau")} CSV</button><button id="rc-print">${tr("打印|Print|印刷|Imprimer")}</button></footer>
    <p><a href="${esc(source[1])}">${esc(source[0])} ↗</a></p></article>`;
   document.getElementById("rc-pick").onchange=e=>{location.hash=e.target.value};
   const lines=a.ys.map(i=>({name:tr(t.cols[i][0]),dots:a.id==="nested"||t.dots?.includes(i),p:t.rows.map(r=>[r[0],r[i]])}));
   plot(document.getElementById("rc-chart"),lines,col(t.cols[0]),t.cols[a.ys[0]][1]?.replace(" oil","")||tr(t.cols[a.ys[0]][0]));
   document.getElementById("rc-input").onclick=()=>download(a.id+".json",JSON.stringify({schema:"geo:v1",id:a.id,inputs:a.inputs},null,2),"application/json");
   document.getElementById("rc-csv").onclick=()=>download(a.id+".csv",csv([t.cols.map(col),...t.rows]),"text/csv;charset=utf-8");
   document.getElementById("rc-print").onclick=()=>window.print();
 }
 window.addEventListener("hashchange",display);
 display();
})();

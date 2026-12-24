"use strict";
(()=>{
 const vote="最高得票率|Winning votes|最多得票率|Votes majoritaires",well="留出井|Held-out well|検証井|Puits réservé";
 const acc="准确率|Accuracy|正解率|Exactitude",base="多数类基线|Majority baseline|多数派基準|Classe majoritaire";
 const names=["SHRIMPLIN","SHANKLE","LUKE G U","CROSS H CATTLE","NOLAN","NEWBY","CHURCHMAN BIBLE"];
 const guide=globalThis.LogGuide={
   label:"测井机器学习|Log classification|検層分類|Diagraphies",
   params:[well,"树数|Trees|木の数|Arbres","最大层数|Max depth|最大深さ|Profondeur max.","叶节点最小样本|Min leaf size|最小葉サイズ|Effectif min. par feuille","光电因子 PE|Photoelectric factor|光電係数|Facteur photoélectrique","种子|Seed|シード|Graine"],
   integers:["well","trees","levels","leaf","pe","seed"],
   choices:{well:names,pe:["不参与训练|Exclude|除外|Exclure","参与训练|Include|使用|Inclure"]},
   metrics:[[acc,"%"],["宏平均 F1|Macro F1|マクロ F1|F1 macro","%"],[base,"%"],["七井平均准确率|Mean across 7 wells|7坑井の平均|Moyenne des 7 puits","%"]],
   x:["深度|Depth|深度|Profondeur","m"],
   cols:[vote,"GR","ILD_log10","DeltaPHI","PHIND","PE","Label","RF","Error"],
   views:[[vote,"%",1],["自然伽马|Gamma ray|自然ガンマ線|Rayons gamma","GR",2],["电阻率对数|Log resistivity|比抵抗対数|Log résistivité","log₁₀",3],["孔隙度曲线|Porosity logs|孔隙率|Porosité","%",4,5],["光电因子|Photoelectric factor|光電係数|Facteur photoélectrique","PE",6]],
   eq:"G = 1 − Σ pₖ² · ΔG = G − (nₗGₗ + nᵣGᵣ)/n\nŷ = arg maxₖ Σⱼ 1[hⱼ(x) = k] · F1ₖ = 2TPₖ/(2TPₖ + FPₖ + FNₖ)",
   note:"堪萨斯公开测井教学数据，排除 Recruit F9，3164 条记录去除 3 条完全重复项。每轮用六井训练、一井检验。每棵树有放回抽样，每个节点随机选两条曲线，按训练集分位点寻找基尼增益最大切分。输入不含井名、深度、解释层位或测试井标签。深度从 ft 转 m，其他曲线按源表刻度。F1 跳过实测和预测都缺失的类别。得票占比未经概率校准。重复调参后须用新井验证。|Public Kansas teaching logs, excluding Recruit F9. Three exact duplicates removed from 3,164 rows. Six wells train and one is held out per fold. Trees bootstrap rows, draw two logs per node and maximize Gini gain over training quantiles. Well name, depth, interpreted horizons and test labels are excluded. Depth converted from ft to m, other logs on source scales. Macro F1 omits jointly absent classes. Votes are uncalibrated. Confirm tuning on new wells.|カンザス州の公開教材から Recruit F9 を除外。3,164行から重複3行を除去。6坑井で学習し1坑井で検証。復元抽出し各節で2変数を無作為に選び、学習分位点でジニ利得を最大化。坑井名、深度、解釈層準、検証ラベルを入力しない。深度のみ ft から m に変換。F1 は両方にない相を除外。得票率は未校正。調整後は別井で検証。|Diagraphies publiques du Kansas hors Recruit F9. Trois doublons exacts retirés des 3 164 lignes. Six puits pour apprendre, un pour tester. Tirage avec remise et deux courbes par nœud. Gain de Gini maximal aux quantiles d’apprentissage. Sans nom, profondeur, horizons interprétés ni étiquettes de test. Seule la profondeur est convertie en mètres. F1 exclut les classes absentes des deux côtés. Votes non calibrés. Après réglage, valider sur de nouveaux puits.",
   refs:[["Hall · 2016","https://github.com/seg/tutorials-2016/tree/master/1610_Facies_classification"],["training_data.csv","https://github.com/seg/tutorials-2016/blob/master/1610_Facies_classification/training_data.csv"],["Breiman · Random Forests","https://doi.org/10.1023/A:1010933404324"]]
 };
 const rocks=["非海相砂岩|Nonmarine sandstone|非海成砂岩|Grès continental","粗粉砂岩|Coarse siltstone|粗粒シルト岩|Siltite grossière","细粉砂岩|Fine siltstone|細粒シルト岩|Siltite fine","海相粉砂岩和页岩|Marine siltstone and shale|海成シルト岩・頁岩|Siltite et argilite marines","泥晶灰岩|Mudstone|マッドストーン|Mudstone","粒泥灰岩|Wackestone|ワッケストーン|Wackestone","白云岩|Dolomite|苦灰岩|Dolomie","颗粒灰岩|Packstone–grainstone|パック・グレインストーン|Packstone–grainstone","藻障积岩|Algal bafflestone|藻類バッフルストーン|Bafflestone algaire"];
 globalThis.drawLogs=({q,r,t,step,n,read,tab})=>{
   const labels=t("标注|Label|正解|Référence"),pred=t("预测|Predicted|推定|Prédit");
   const palette=["#e6bd77","#bb8251","#926a53","#748595","#b7bcc4","#59b5b6","#7662bd","#4682c0","#164674"];
   const first=r.rows[0][0],last=r.rows.at(-1)[0],span=last-first;
   const y=d=>23+291*(d-first)/span;
   const logPaths=[2,3,5,6].map((k,i)=>{
     const a=r.rows.map(row=>row[k]),lo=Math.min(...a),hi=Math.max(...a),x=59+i*82;
     const path=r.rows.map((row,j)=>(j&&row[0]-r.rows[j-1][0]<.153?"L":"M")+(x+74*(row[k]-lo)/(hi-lo||1)).toFixed(1)+" "+y(row[0]).toFixed(2)).join(" ");
     return `<text x="${x+36}" y="14" text-anchor="middle">${guide.cols[k-1]}</text><path d="${path}" stroke="${["var(--good)","var(--link)","var(--purple)","var(--muted)"][i]}" stroke-width="1.2" fill="none"/>
     <text x="${x}" y="332">${n(lo,3)}</text><text x="${x+74}" y="332" text-anchor="end">${n(hi,3)}</text>`;
   });
   const strips=[7,8].map((k,j)=>r.rows.map(row=>`<rect x="${390+j*57}" y="${y(row[0])-.0762*291/span}" height="${.1524*291/span+.1}" width="51" fill="${palette[row[k]-1]}"/>`).join(""));
   const ticks=Array.from({length:6},(_,i)=>`<text x="50" y="${27+291*i/5}" text-anchor="end">${n(first+span*i/5,5)}</text><path d="M56 ${y(first+span*i/5)}h442" stroke="var(--line)"/>`);
   q("#rs-spatial").innerHTML=`<article class="dp-panel">
    <div class="rs-row"><b>${r.well} · ${r.n}</b><small>${t("整井留出 · 空白表示缺测|Blind well · breaks are gaps|検証井・空白は欠測|Puits test · lacunes en blanc")}</small></div>
    <div class="dp-scroll"><svg id="dp-track" viewBox="0 0 510 342" role="img" aria-label="${r.well}">
     <text x="25" y="14">m</text>${ticks.join("")}${logPaths.join("")}
     <text x="416" y="14" text-anchor="middle">${labels}</text><text x="472" y="14" text-anchor="middle">RF</text>${strips.join("")}
     <path id="dp-depth" stroke="var(--ink)" stroke-width="1.7" d="M52 0H500"/></svg></div>
    <div class="dp-key">${r.codes.map((c,i)=>`<span title="${t(rocks[i])}"><i style="background:${palette[i]}"></i>${c}</span>`).join("")}</div>
    <div id="dp-chosen"></div></article>`;
   const track=q("#dp-track");
   track.onpointerdown=track.onpointermove=e=>{
     const box=track.getBoundingClientRect(),d=first+((e.clientY-box.top)*342/box.height-23)/291*span;
     step.value=r.rows.reduce((a,row,i)=>Math.abs(row[0]-d)<Math.abs(r.rows[a][0]-d)?i:a,0);read();
   };
   const detail=(label,headers,rows)=>`<details><summary>${t(label)}</summary><div class="rs-scroll">${tab(headers,rows)}</div></details>`;
   q("#rs-diagnostic").innerHTML=detail("逐井交叉验证|Cross-validation by well|坑井別交差検証|Validation par puits",[t(well),"n",t(acc)+" %","F1 %",t(base)+" %"],r.folds)
     +detail("岩相与 F1|Facies and F1|岩相と F1|Faciès et F1",["ID",t("岩相|Facies|岩相|Faciès"),labels,pred,"F1 %"],r.perClass.map(([code,a,b,s],i)=>[code,t(rocks[i]),a,b,s??"—"]))
     +detail("混淆矩阵|Confusion matrix|混同行列|Matrice de confusion",[labels+" ↓ / RF →",...r.codes],r.cm.map((row,i)=>[r.codes[i],...row]))
     +detail("单曲线循环移位后的准确率降幅（百分点）|Accuracy drop after circular shift (pp)|曲線シフト時の正解率低下 (pp)|Perte après décalage circulaire (points)",["Log","Δ mean","25%","50%","75%"],r.shifts);
   return {show(i){
     const row=r.rows[i],a=row[7]-1,b=row[8]-1;
     q("#dp-depth").setAttribute("transform","translate(0 "+y(row[0])+")");
     q("#dp-chosen").textContent=`${n(row[0],6)} m · ${labels} ${r.codes[a]} ${t(rocks[a])} → RF ${r.codes[b]} ${t(rocks[b])} · ${n(row[1],4)}%`;
   },stop(){}};
 };
})();
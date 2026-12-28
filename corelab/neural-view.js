"use strict";
(()=>{
 const train="训练|Train|学習|Apprentissage",valid="验证|Validation|検証|Validation";
 const test="测试井|Test well|テスト坑井|Puits de test",epoch="轮次|Epoch|エポック|Époque";
 const ref="标注|Label|正解|Réf.",score="最高得分|Max score|最大スコア|Score max.";
 const codes=["SS","CSiS","FSiS","SiSh","MS","WS","D","PS","BS"];
 const facies=["非海相砂岩|Nonmarine sandstone|非海成砂岩|Grès continental","粗粉砂岩|Coarse siltstone|粗粒シルト岩|Siltite grossière","细粉砂岩|Fine siltstone|細粒シルト岩|Siltite fine","海相粉砂岩和页岩|Marine siltstone and shale|海成シルト岩・頁岩|Siltite et argilite marines","泥晶灰岩|Mudstone|マッドストーン|Mudstone","粒泥灰岩|Wackestone|ワッケストーン|Wackestone","白云岩|Dolomite|苦灰岩|Dolomie","颗粒灰岩|Packstone–grainstone|パック・グレインストーン|Packstone–grainstone","藻障积岩|Algal bafflestone|藻類バッフルストーン|Bafflestone algaire"];
 const colors=["#e6bd77","#bb8251","#926a53","#748595","#b7bcc4","#59b5b6","#7662bd","#4682c0","#164674"];
 globalThis.NeuralGuide={
   label:"测井深度学习|Log deep learning|検層深層学習|Réseau de neurones",
   params:[test,"首层神经元|First layer width|第1層の幅|Largeur de la couche 1","训练轮数|Epochs|エポック数|Époques","学习率|Learning rate|学習率|Taux d’apprentissage","光电因子 PE|Photoelectric factor|光電係数|Facteur photoélectrique","种子|Seed|シード|Graine","验证范围|Evaluation|検証範囲|Évaluation"],
   choices:{cross:["仅选中井|Selected well|選択した坑井|Puits choisi","七井轮换|Rotate all 7 wells|全7坑井の交差検証|Rotation sur 7 puits"],well:["SHRIMPLIN","SHANKLE","LUKE G U","CROSS H CATTLE","NOLAN","NEWBY","CHURCHMAN BIBLE"],pe:["排除|Exclude|除外|Exclure","纳入|Include|使用|Inclure"]},
   integers:["well","hidden","epochs","pe","seed","cross"],
   x:["深度|Depth|深度|Profondeur","m"],
   cols:[score,"GR","ILD_log10","DeltaPHI","PHIND","PE",ref,"MLP","RF","Error",...codes],
   views:[[score,"%",1],["自然伽马|Gamma ray|自然ガンマ線|Rayons gamma","GR",2],["电阻率对数|Log resistivity|比抵抗対数|Log résistivité","log₁₀",3],["孔隙度曲线|Porosity logs|孔隙率|Porosité","%",4,5],["光电因子|Photoelectric factor|光電係数|Facteur photoélectrique","PE",6],
     ...codes.map((code,j)=>["Softmax · "+code,"%",11+j])],
   metrics:[["神经网络准确率|MLP accuracy|MLP 正解率|Exactitude MLP","%"],["宏平均 F1|Macro F1|マクロ F1|F1 macro","%"],["随机森林准确率|RF accuracy|RF 正解率|Exactitude RF","%"],["多数类准确率|Majority accuracy|多数派正解率|Classe majoritaire","%"]],
   eq:"x′ = (x − μ)/σ · h₁ = tanh(W₁x′ + b₁) · h₂ = tanh(W₂h₁ + b₂)\n"+
      "z = W₃h₂ + b₃ · pₖ = exp(zₖ) / Σⱼ exp(zⱼ) · L = −(1/N) Σᵢ ln pᵢ,yᵢ\n"+
      "Adam · β₁ = 0.9 · β₂ = 0.999 · ε = 10⁻⁸ · batch = 64",
   note:"堪萨斯测井七井子集，排除 Recruit F9。3,164 行去除 3 条完全重复项。逐深度点分类，模型不读取井名、深度和解释层位。多层感知机与 31 棵树的随机森林用相同五口井和曲线训练。标准化只用训练井。以列表中测试井的下一口井（循环）作为验证井，选择交叉熵最低的轮次。测试井仅用于最终评分。宏 F1 略去实测和预测均缺失的类别。得分未经概率校准，反复调参后应另井验证。|Seven Kansas wells excluding Recruit F9. Three exact repeats removed from 3,164 rows. Pointwise classification omits well ID, depth and interpreted horizons. MLP and 31-tree forest use the same logs and five training wells. Only training data define standardization. The next well in cyclic list order selects the epoch of lowest validation cross-entropy. The test well is only scored. Macro F1 omits jointly absent classes. Scores are uncalibrated. Repeated tuning requires a fresh test well.|カンザス州7坑井。Recruit F9を除外し、3,164行から重複3行を除去。深度点別に分類し、坑井名、深度、解釈層準は入力しない。MLPと31本の決定木による森林は同じ5坑井と検層曲線で学習。標準化は学習データのみ。テスト井の次の坑井（循環）で交差エントロピーが最小のエポックを選び、テスト井で採点。実測と予測が共にない岩相はマクロF1から除外。スコアは未校正。調整後は別井で評価。|Sept puits du Kansas hors Recruit F9. Trois doublons retirés des 3 164 lignes. Classification ponctuelle sans nom, profondeur ni horizon. Le MLP et la forêt de 31 arbres utilisent les mêmes courbes et cinq puits. Normalisation sur les puits d’apprentissage. Le puits suivant dans la liste circulaire sélectionne l’époque à entropie croisée minimale. Le puits test sert à l’évaluation seule. F1 macro exclut les classes absentes des deux côtés. Scores non calibrés. Après réglages, valider sur un puits inédit.",
   refs:[["Hall · 2016","https://github.com/seg/tutorials-2016/tree/master/1610_Facies_classification"],["training_data.csv","https://github.com/seg/tutorials-2016/blob/master/1610_Facies_classification/training_data.csv"],["Glorot & Bengio · 2010","https://proceedings.mlr.press/v9/glorot10a.html"],["Adam · 2015","https://arxiv.org/abs/1412.6980"],["Random forests · 2001","https://doi.org/10.1023/A:1010933404324"]]
 };
 function lossGraph(r,t,n){
   const x=i=>38+236*(i-1)/(r.curve.length-1);
   const max=Math.ceil(10*Math.max(...r.curve.flatMap(a=>a.slice(1))))/10;
   const y=v=>119-105*v/max;
   const point=r.curve[r.bestEpoch-1];
   const line=(idx,color)=>`<polyline fill="none" stroke="var(--${color})" stroke-width="2" points="${r.curve.map(a=>[x(a[0]),y(a[idx])].join(",")).join(" ")}"/>`;
   const caption=t("交叉熵|Cross-entropy|交差エントロピー|Entropie croisée");
   return `<b>${caption}</b>
    <div><span style="color:var(--link)">━ ${t(train)}</span>　<span style="color:var(--good)">━ ${t(valid)}</span></div>
    <svg id="nn-loss" viewBox="0 0 288 143" role="img" aria-label="${caption}">
    ${[0,.5,1].map(f=>`<path d="M38 ${y(max*f)}H274" stroke="var(--line)"/><text x="33" y="${y(max*f)+4}" text-anchor="end">${n(max*f,3)}</text>`).join("")}
    <text x="38" y="138">1</text><text x="156" y="138" text-anchor="middle">${t(epoch)}</text><text x="274" y="138" text-anchor="end">${r.curve.length}</text>
    <path d="M${x(r.bestEpoch)} 14V119" stroke="var(--muted)" stroke-dasharray="3 3"/>
    ${line(1,"link")}${line(2,"good")}<circle cx="${x(r.bestEpoch)}" cy="${y(point[2])}" r="4" fill="var(--good)" stroke="var(--card)"/>
    </svg>
    <div>${t(epoch)} ${r.bestEpoch} / ${r.curve.length} · min L = ${n(point[2])}</div>
    <small>MLP ${r.sizes.join(" → ")} · ${r.parameters} ${t("参数|parameters|パラメータ|paramètres")}</small>`;
 }
 globalThis.drawNeural=({q,r,t,n,tab,step,read})=>{
   const lo=r.rows[0][0],span=r.rows.at(-1)[0]-lo;
   const y=d=>23+264*(d-lo)/span;
   const strips=[7,8,9].map((k,j)=>r.rows.map(row=>`<rect x="${62+60*j}" y="${y(row[0])-.0762*264/span}" height="${.1524*264/span+.1}" width="56" fill="${colors[row[k]-1]}"/>`).join(""));
   const ticks=Array.from({length:6},(_,i)=>`<text x="56" y="${27+264*i/5}" text-anchor="end">${n(lo+span*i/5,5)}</text><path d="M58 ${y(lo+span*i/5)}h238" stroke="var(--line)"/>`);
   const path=r.rows.map((a,i)=>(i&&a[0]-r.rows[i-1][0]<.153?"L":"M")+(244+.5*a[1]).toFixed(2)+" "+y(a[0]).toFixed(2)).join(" ");
   q("#rs-spatial").innerHTML=`<section class="dp-panel">
    <div class="rs-row"><b>${t(test)} · ${r.well} (${r.n})</b><small>${t(valid)} · ${r.validation} (${r.nValid})</small></div>
    <div class="dp-pair">
    <svg id="nn-track" viewBox="0 0 305 298" role="img" aria-label="${r.well}" style="cursor:crosshair;max-width:380px;margin:auto">
     <text x="22" y="14">m</text>${ticks.join("")}
     <text x="90" y="14" text-anchor="middle">${t(ref)}</text><text x="150" y="14" text-anchor="middle">MLP</text><text x="210" y="14" text-anchor="middle">RF</text>
     <text x="269" y="14" text-anchor="middle">0–100%</text>${strips.join("")}
     <path stroke="var(--link)" fill="none" stroke-width="1" d="${path}"/>
     <path id="nn-depth" stroke="var(--ink)" stroke-width="1.5" d="M58 0H296"/></svg>
    <div>${lossGraph(r,t,n)}</div></div>
    <div class="dp-key">${r.codes.map((c,i)=>`<span title="${t(facies[i])}"><i style="background:${colors[i]}"></i>${c}</span>`).join("")}</div>
    <small>${t("右侧曲线为最高得分，空白处缺测|Right track shows max score. Gaps are missing data.|右端は最大スコア、空白は欠測|Courbe à droite = score max. Blancs = lacunes.")}</small>
    <div id="nn-chosen"></div></section>`;
   const track=q("#nn-track");
   track.onpointerdown=track.onpointermove=e=>{
     const box=track.getBoundingClientRect(),d=lo+((e.clientY-box.top)*298/box.height-23)/264*span;
     step.value=r.rows.reduce((j,a,i)=>Math.abs(a[0]-d)<Math.abs(r.rows[j][0]-d)?i:j,0);read();
   };
   const panel=(id,label,headers,rows)=>`<details id="${id}"><summary>${t(label)}</summary><div class="rs-scroll">${tab(headers,rows)}</div></details>`;
   q("#rs-diagnostic").innerHTML=`<p>${t(train)} · ${r.nTrain} · ${r.training.join(" / ")}</p>`
    +panel("nn-cm","混淆矩阵|Confusion matrix|混同行列|Matrice de confusion",[t(ref)+" ↓ / MLP →",...r.codes],r.cm.map((a,i)=>[r.codes[i],...a]))
    +panel("nn-f1","岩相与 F1|Facies and F1|岩相と F1|Faciès et F1",["ID",t("岩相|Facies|岩相|Faciès"),t(ref),"MLP","F1 %"],r.perClass.map(([c,a,b,f],j)=>[c,t(facies[j]),a,b,f??"—"]))
    +panel("nn-input","训练集标准化|Training normalization|学習データの標準化|Normalisation",["Log","μ","σ"],r.features.map((f,i)=>[f,r.mean[i],r.sigma[i]]))
    +panel("nn-curve","逐轮交叉熵|Loss per epoch|エポック別損失|Perte par époque",[t(epoch),t(train),t(valid)],r.curve);
   if(r.folds){
     const headers=[t(test),t(valid),"n",t(epoch),"MLP %","F1 %","RF %",t("多数类|Majority|多数派|Majorité")+" %"];
     const avg=t("逐井平均|Well mean|坑井平均|Moyenne");
     q("#rs-diagnostic").insertAdjacentHTML("afterbegin",`<details id="nn-cross" open><summary>${avg} · MLP ${n(r.meanAcrossWells[0])}% · RF ${n(r.meanAcrossWells[2])}%</summary><div class="rs-scroll">${tab(headers,[...r.folds,[avg,"—",r.source.uniqueRows,"—",...r.meanAcrossWells]])}</div></details>`);
   }
   return {show(i){
     const a=r.rows[i];
     q("#nn-depth").setAttribute("transform","translate(0 "+y(a[0])+")");
     q("#nn-chosen").textContent=`${n(a[0],6)} m · ${t(ref)} ${r.codes[a[7]-1]} · MLP ${r.codes[a[8]-1]} ${t(facies[a[8]-1])} (${n(a[1],4)}%) · RF ${r.codes[a[9]-1]}`;
   },stop(){}};
 };
})();
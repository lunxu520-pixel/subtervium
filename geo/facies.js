"use strict";
(()=>{
 const G=GeoLab,{arr,avg,sum,check}=Eng;
 const wells=Object.keys(G.wells),codes=["SS","CSiS","FSiS","SiSh","MS","WS","D","PS","BS"];
 const logs=["GR","ILD_log10","DeltaPHI","PHIND","PE"];
 const counts=()=>Array(9).fill(0),winner=a=>a.indexOf(Math.max(...a));
 function classify(train,test,k,pe){
   check(train.length>=k&&test.length,"k / n");
   const mean=logs.map((_,i)=>avg(train.map(x=>x[i+1])));
   const sd=mean.map((u,i)=>Math.sqrt(avg(train.map(x=>(x[i+1]-u)**2))));
   check(sd.every(x=>x>0),"σ = 0");
   const freq=counts(),weight=sd.map((x,i)=>(i===4?pe:1)/(x*x));
   train.forEach(x=>freq[x[6]-1]++);
   const base=winner(freq),cm=arr(9,counts);
   const rows=test.map(x=>{
     // No well ID, depth, interpreted indicators or held-out labels in distances.
     const dist=Array(k).fill(Infinity),labels=Array(k);
     for(const y of train){
       let s=0;
       for(let j=0;j<5;j++)s+=weight[j]*(x[j+1]-y[j+1])**2;
       if(s>=dist[k-1])continue;
       let i=k-1;
       while(i&&dist[i-1]>s){dist[i]=dist[i-1];labels[i]=labels[i-1];i--}
       dist[i]=s;labels[i]=y[6]-1;
     }
     const votes=counts();labels.forEach(i=>votes[i]++);
     const pred=winner(votes);cm[x[6]-1][pred]++;
     return [x[0]*.3048,x[6],pred+1,votes[pred]/k,...x.slice(1,6)];
   });
   const scores=cm.map((row,i)=>{
     const n=sum(row),m=sum(cm.map(r=>r[i])),tp=row[i];
     return [i+1,codes[i],n,m,m?tp/m:null,n?tp/n:null,n+m?2*tp/(n+m):null];
   });
   return {rows,scores,cm,mean,sd,freq,baseline:sum(cm[base])/test.length,
     acc:sum(cm.map((x,i)=>x[i]))/test.length,f1:avg(scores.map(x=>x[6]).filter(x=>x!==null))};
 }
 G.classify=classify;
 G.add("facies","测井岩相盲井验证|Blind-well facies test|検層による岩相検証|Faciès sur puits réservé",[
   ["well",2,1,7,"int","留出井|Held-out well|検証井|Puits réservé",wells.map((s,i)=>[i+1,s])],
   ["k",11,1,51,"int","邻居数|Neighbours|近傍数|Voisins"],
   ["pe",1,0,5,"–","光电因子权重|PE weight|PE 重み|Poids PE"]
 ],"d²=Σ wⱼ (xⱼ−x′ⱼ)²/σ²ⱼ, w=(1,1,1,1,wPE)\nŷ=argmax votes(k), F1=2TP/(2TP+FP+FN)\n1 SS · 2 CSiS · 3 FSiS · 4 SiSh · 5 MS · 6 WS · 7 D · 8 PS · 9 BS",
 "堪萨斯测井教学样本（2016），排除 Recruit F9。六井训练、一井盲测，训练集标准差归一化。仅使用 GR、对数电阻率、孔隙度差及均值、PE。并列票取较小编号，投票占比未经概率校准。宏 F1 忽略实测与预测均缺失的类。井深从英尺转米，原始测井列保留源数值。反复调参后需另井复验。|Kansas well log teaching subset (2016) excluding Recruit F9. Six wells train, one held out. Training SD only. GR, log resistivity, porosity difference and mean, PE. Lowest code wins ties. Votes are uncalibrated. Macro F1 omits jointly absent classes. Feet converted to m, logs in source scale. Retest on another well after tuning.|カンザスの検層教材（2016）、Recruit F9 を除く。6井で学習し1井で検証。学習井の標準偏差のみ使用。GR・対数比抵抗・孔隙率差と平均・PE。同票は小さい番号。得票率は未校正。両方にないクラスは平均外。深度は m、検層値は原尺度。調整後は他井で再検証。|Diagraphies du Kansas (2016) sans Recruit F9. Six puits pour apprendre, un réservé. Écarts types sur apprentissage seul. GR, log résistivité, différence et moyenne de porosité, PE. Plus petit code si égalité. Votes non calibrés. F1 macro sans classes absentes des deux côtés. Profondeur en m, logs bruts. Revalider après réglage.",
 ["B. Hall · Kansas well logs (2016) · training_data.csv","https://github.com/seg/tutorials-2016/tree/master/1610_Facies_classification"],v=>{
   const name=wells[v.well-1],test=G.wells[name],train=wells.filter(w=>w!==name).flatMap(w=>G.wells[w]);
   const a=classify(train,test,v.k,v.pe);
   const folds=wells.map((w,i)=>{
     const b=w===name?a:classify(wells.filter(z=>w!==z).flatMap(z=>G.wells[z]),G.wells[w],v.k,v.pe);
     G.progress?.(10,i+1,wells.length);
     return [i+1,w,b.rows.length,100*b.acc,100*b.baseline,b.f1];
   });
   const meanCV=avg(folds.map(r=>r[3]));
   const labels=["砂岩|Sandstone|砂岩|Grès","粗粉砂岩|Coarse siltstone|粗粒シルト岩|Siltite grossière","细粉砂岩|Fine siltstone|細粒シルト岩|Siltite fine","海相粉砂岩及页岩|Marine siltstone and shale|海成シルト岩・頁岩|Siltite et schiste marins","泥晶灰岩|Mudstone|マッドストーン|Mudstone","粒泥灰岩|Wackestone|ワッケストーン|Wackestone","白云岩|Dolomite|苦灰岩|Dolomie","颗粒灰岩|Packstone–grainstone|パックストーン・グレインストーン|Packstone–grainstone","叶状藻障积岩|Phylloid-algal bafflestone|藻類バッフルストーン|Bafflestone à algues"];
   const trace=G.table(name,["MD@m","标注|Label|ラベル|Étiquette","预测|Prediction|予測|Prédiction","得票占比|Vote share|得票率|Part des votes",...logs],a.rows,[[0,1,2],[0,3]]);
   trace.dots=[1,2,3];
   const cross=G.table("逐井留出|Leave one well out|各井の交差検証|Validation par puits",["ID","Well","n","Accuracy@%","Baseline@%","Macro F1"],folds,[[0,3,4]]);cross.dots=[3,4];
   return {notice:"行是岩相标注，列是预测。下方可切换逐井留出结果及分相表现。|Rows are labels and columns predictions. See the well and class breakdowns below.|行は正解、列は予測。下に井別・クラス別評価。|Lignes observées et colonnes prédites. Détail par puits et par classe ci-dessous.",source:"Kansas · 2016 · "+name+" · 6 → 1",
     metrics:[["准确率|Accuracy|正解率|Exactitude",100*a.acc,"%"],["Macro F1",a.f1,"–"],["多数类基线|Majority baseline|多数派基準|Référence majoritaire",100*a.baseline,"%"],["七井等权准确率|Mean of 7 wells|7 井平均正解率|Moyenne des 7 puits",meanCV,"%"],["训练样本|Training rows|学習標本|Apprentissage",train.length],["盲测样本|Blind rows|検証標本|Test",test.length]],
     checks:[["Σ CM",sum(a.cm.flat())],["Δ accuracy",100*(a.acc-a.baseline),"pp"],["min vote",Math.min(...a.rows.map(x=>x[3])),"–"]],
     maps:[G.map("混淆矩阵|Confusion matrix|混同行列|Matrice de confusion","count",9,9,a.cm.flat(),[9,9,"Pred","Label"],{classes:codes,down:true})],
     tables:[trace,cross,
       G.table("分相表现|Per-class scores|クラス別|Par classe",["ID","Code","n","ŷ n","Precision","Recall","F1","Facies"],a.scores.map((row,i)=>[...row,labels[i]])),
       G.table("训练井统计|Training statistics|学習統計|Statistiques d’apprentissage",["Log","μ","σ"],logs.map((s,i)=>[s,a.mean[i],a.sd[i]])),
       G.table("标注 ↓ 预测 →|Label ↓ prediction →|正解 ↓ 予測 →|Réel ↓ prédit →",["ID",...codes],a.cm.map((row,i)=>[codes[i],...row]))]};
 },["rd-inverse","rd-verify"]);
})();

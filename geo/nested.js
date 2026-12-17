"use strict";
(()=>{
 const G=GeoLab,{arr,avg}=Eng,names=Object.keys(G.wells);
 const models=["LDA + PE","NB + PE","LDA − PE","NB − PE"];
 // Each ordered validation pair shares the same training subset as its reverse.
 // No held-out labels enter discriminate(). Scores stay separate by outer well.
 function evaluate(train,test,ridge){
   const y=test.map(x=>x[6]);
   return [1,0].flatMap(pe=>{
     const p=G.discriminate(train,test,pe,ridge);
     return [1,0].map(j=>{
       const labels=p.map(z=>z[j]);
       return {...G.classScores(y,labels),labels};
     });
   });
 }
 function nested(wells,ridge,criterion,progress){
   const splits=arr(7,()=>[]),outer=[];
   let done=0;
   for(let i=0;i<7;i++)for(let j=i+1;j<7;j++){
     const train=names.filter((_,k)=>k!==i&&k!==j).flatMap(w=>wells[w]);
     for(const [o,h] of [[i,j],[j,i]]){
       const scores=evaluate(train,wells[names[h]],ridge);
       splits[o].push({h,scores:scores.map(({acc,f1})=>({acc,f1}))});
       progress?.(++done,49);
     }
   }
   for(let i=0;i<7;i++){
     const cv=models.map((_,k)=>avg(splits[i].map(z=>z.scores[k][criterion])));
     const winner=cv.indexOf(Math.max(...cv)),train=names.filter((_,j)=>i!==j).flatMap(w=>wells[w]);
     const scores=evaluate(train,wells[names[i]],ridge);
     outer.push({winner,cv,scores,selected:scores[winner],base:scores[0]});
     progress?.(++done,49);
   }
   return {splits,outer};
 }
 G.nested=nested;
 G.add("nested","跨井嵌套验证|Nested well validation|坑井別二重検証|Validation imbriquée",[
   G.models.facies.fields[0],G.models.compare.fields.find(f=>f[0]==="ridge"),
   ["target",1,1,2,"int","内层选模指标|Inner criterion|内側の指標|Critère interne",[[1,"Macro F1"],[2,"准确率|Accuracy|正解率|Exactitude"]]]
 ],"Outer: 6 train → 1 test × 7\nInner: 5 train → 1 validation × 6\nm* = argmaxₘ meanᵥ score(m,v), Δ = score(m*,test) − score(LDA+PE,test)",
 "外层整井保留，内层比较 LDA 和高斯朴素贝叶斯，分别保留或移除 PE。训练井独立标准化，按井等权，同分按表中顺序。正则项固定。宏 F1 略过两侧均缺失的相。若根据外层结果反复调参，需另找独立井验证。|Hold out one full well. Within the remaining six, compare LDA and Gaussian NB with and without PE. Fit scaling on training wells only. Equal well weights, ties by column order. Fixed ridge. Macro F1 ignores jointly absent classes. Further tuning requires external wells.|外側で1井を保留。内側で LDA と Gaussian NB を PE 有無で比較。標準化は学習井のみ。各井同重み、同点は列順。正則化は固定。両側にない相は F1 対象外。再調整後は外部検証が必要。|Un puits réservé. Sur les six autres, comparer LDA et NB gaussien avec ou sans PE. Normalisation sur apprentissage seul. Poids égaux, priorité à la première colonne. Régularisation fixe. Classes absentes des deux côtés exclues du F1. Revalider après réglage.",
 ["Nested cross-validation · scikit-learn","https://scikit-learn.org/stable/auto_examples/model_selection/plot_nested_cross_validation_iris.html"],v=>{
   const key=v.target===1?"f1":"acc",u=key==="f1"?"–":"%";
   const {outer,splits}=nested(G.wells,v.ridge,key,(i,n)=>G.progress?.(15,i,n));
   const pick=outer[v.well-1],name=names[v.well-1],data=G.wells[name];
   const rows=outer.map(({selected:s,base:b,winner,cv},i)=>[i+1,names[i],models[winner],cv[winner],s.f1,b.f1,s.acc,b.acc,s.f1-b.f1,s.acc-b.acc]);
   const mean=j=>avg(rows.map(x=>x[j]));
   const table=G.table("外层留出井|Outer test wells|外側の検証井|Tests externes",["ID","Well","Model","Inner@"+u,"F1","LDA F1","Accuracy@%","LDA@%","ΔF1","Δ pp"],rows,[[0,4,5],[0,6,7]]);table.dots=[4,5,6,7];
   const inner=G.table("内层明细|Inner folds|内側明細|Plis internes",["Outer","Inner",...models.map(x=>x+"@"+u)],splits.flatMap((r,i)=>r.map(z=>[names[i],names[z.h],...z.scores.map(s=>s[key])])));
   const trace=G.table(name,["MD@m","Label","Selected","LDA"],data.map((x,i)=>[x[0]*.3048,x[6],pick.selected.labels[i],pick.base.labels[i]]),[[0,1,2],[0,1,3]]);trace.dots=[1,2,3];
   const shape={classes:["SS","CSiS","FSiS","SiSh","MS","WS","D","PS","BS"],down:true};
   return {source:"Kansas well logs (2016) · "+name+" · "+models[pick.winner],
     notice:"七井等权汇总，固定对照为含 PE 的 LDA。矩阵和深度剖面对应选中井。|Seven-well means vs fixed LDA with PE. Matrix and depth use the selected well.|7井平均、対照は PE 付き LDA。行列と深度は選択井。|Moyennes sur sept puits, référence LDA avec PE. Matrice et profil du puits choisi.",
     metrics:[["Macro F1",mean(4),"–"],["LDA F1",mean(5),"–"],["ΔF1",mean(8),"–"],["准确率|Accuracy|正解率|Exactitude",mean(6),"%"],["Δ accuracy",mean(9),"pp"]],
     checks:[["Outer",outer.length],["Inner",inner.rows.length],["ΔF1 > 0",rows.filter(z=>z[8]>1e-12).length],["ΔF1 < 0",rows.filter(z=>z[8]<-1e-12).length]],
     maps:[pick.selected,pick.base].map((z,i)=>G.map(i?"LDA + PE":"选中模型|Selected|選択|Sélection","count",9,9,z.matrix.flat(),[9,9,"Pred","Label"],shape)),
     tables:[table,inner,trace]};
 },["rd-verify","rd-inverse"]);
})();

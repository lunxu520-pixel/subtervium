"use strict";
(()=>{
 const G=GeoLab,{arr,avg,sum,solve}=Eng;
 const wells=Object.keys(G.wells),names=["kNN","Gaussian NB","LDA"];
 // Statistics and priors come exclusively from training wells.
 function discriminate(train,test,pe,ridge){
   const indices=pe>0?[1,2,3,4,5]:[1,2,3,4],p=indices.length;
   const mu=indices.map(i=>avg(train.map(r=>r[i])));
   const sd=indices.map((i,j)=>Math.sqrt(avg(train.map(r=>(r[i]-mu[j])**2)))||1);
   const standard=r=>indices.map((i,j)=>(r[i]-mu[j])/sd[j]);
   const pool=arr(p,()=>Array(p).fill(0)),classes=[];
   for(let id=1;id<=9;id++){
     const a=train.filter(r=>r[6]===id).map(standard);
     if(!a.length)continue;
     const mean=arr(p,j=>avg(a.map(x=>x[j])));
     const variance=arr(p,j=>avg(a.map(x=>(x[j]-mean[j])**2))+ridge);
     for(const x of a)for(let i=0;i<p;i++)for(let j=0;j<p;j++)pool[i][j]+=(x[i]-mean[i])*(x[j]-mean[j])/train.length;
     classes.push({id,mean,variance,prior:Math.log(a.length/train.length)});
   }
   pool.forEach((r,i)=>r[i]+=ridge);
   for(const c of classes)c.w=solve(pool,c.mean);
   return test.map(row=>{
     const x=standard(row);
     const choose=fn=>{
       let id,best=-Infinity;
       for(const c of classes){const z=c.prior+fn(c);if(z>best){best=z;id=c.id}}
       return id;
     };
     return [choose(c=>-.5*sum(x.map((z,i)=>Math.log(c.variance[i])+(z-c.mean[i])**2/c.variance[i]))),
       choose(c=>sum(x.map((z,i)=>(z-.5*c.mean[i])*c.w[i])))];
   });
 }
 function score(y,pred){
   const matrix=arr(9,()=>Array(9).fill(0));
   y.forEach((z,i)=>matrix[z-1][pred[i]-1]++);
   const f=matrix.map((row,i)=>{
     const n=sum(row)+sum(matrix.map(x=>x[i]));
     return n?2*row[i]/n:null;
   });
   return {matrix,acc:100*sum(matrix.map((r,i)=>r[i]))/y.length,f1:avg(f.filter(z=>z!==null))};
 }
 G.discriminate=discriminate;G.classScores=score;
 G.add("compare","测井算法对照|Log classifiers|検層分類比較|Comparatif des classifieurs",[
   ...G.models.facies.fields.slice(0,2),
   ["usePE",1,0,1,"int","光电因子|Photoelectric factor|光電係数|Facteur photoélectrique",[[1,"使用 PE|With PE|PE あり|Avec PE"],[0,"移除 PE|Without PE|PE なし|Sans PE"]]],
   ["ridge",.05,.001,1,"–","方差正则项|Variance ridge|分散正則化|Régularisation"]
 ],"Gaussian NB: log πc − ½Σ [ln vⱼc + (zⱼ−μⱼc)²/vⱼc], v=σ²+λ\nLDA: log πc + (z−μc/2)ᵀ(Σpool+λI)⁻¹μc\nkNN: argmax votes(k), z=(x−μtrain)/σtrain",
 "相同七次整井留出。各轮用六井标准化，先验取训练频率，NB 假定类内特征独立，LDA 共享协方差。kNN 使用相同特征。缺失训练类别不参与预测。平均以井等权，宏 F1 忽略两侧均缺失类。比较固定参数，未做嵌套调参。|Seven identical whole-well folds, training-only scaling and empirical priors. Gaussian NB assumes conditional independence, LDA shared covariance. Same features for kNN. Absent training classes excluded. Equal well means. Macro F1 excludes jointly absent classes. No nested tuning.|同一の7井交差検証。学習井のみ標準化、経験事前分布。NB は条件付き独立、LDA は共通共分散。kNN も同じ特徴量。井別等重み。両側にない相は F1 対象外。調整なし。|Sept plis par puits. Mise à l’échelle et fréquences sur apprentissage seul. NB suppose indépendance conditionnelle et LDA covariance commune. Mêmes variables pour kNN. Moyenne par puits, classes absentes des deux côtés exclues du F1. Sans réglage imbriqué.",
 G.models.facies.ref,v=>{
   let maps,trace;
   const rows=wells.map((w,i)=>{
     const test=G.wells[w],train=wells.filter(z=>z!==w).flatMap(z=>G.wells[z]);
     const kn=G.classify(train,test,v.k,v.usePE),p=discriminate(train,test,v.usePE,v.ridge);
     const y=test.map(x=>x[6]),pred=[kn.rows.map(x=>x[2]),p.map(x=>x[0]),p.map(x=>x[1])];
     const scores=pred.map(x=>score(y,x));
     if(i+1===v.well){
       maps=scores.map((s,j)=>G.map(names[j],"count",9,9,s.matrix.flat(),[9,9,"Pred","Label"],{classes:["SS","CSiS","FSiS","SiSh","MS","WS","D","PS","BS"],down:true}));
       trace=G.table(w,["MD@m","Label",...names],test.map((x,j)=>[x[0]*.3048,y[j],...pred.map(z=>z[j])]),[[0,1,2],[0,1,3],[0,1,4]]);trace.dots=[1,2,3,4];
     }
     G.progress?.(10,i+1,wells.length);
     return [i+1,w,...scores.map(s=>s.acc),kn.baseline*100,...scores.map(s=>s.f1),test.length];
   });
   const mean=j=>avg(rows.map(x=>x[j]));
   const folds=G.table("逐井留出|By well|井別|Par puits",["ID","Well",...names.map(s=>s+"@%"),"Baseline@%",...names.map(x=>x+" F1"),"n"],rows,[[0,2,3,4,5],[0,6,7,8]]);folds.dots=[2,3,4,5,6,7,8];
   return {maps,source:"Kansas well logs (2016) · "+wells[v.well-1],notice:"指标为七井平均，矩阵与深度图为选中井。行是标注，列是预测。|Metrics average seven wells. Matrix and depth plots use the selected well. Rows are labels.|指標は7井平均。行列と深度は選択井。行は正解。|Moyennes sur sept puits. Matrices et profils du puits choisi. Lignes observées.",
     metrics:[["LDA",mean(4),"%"],["Gaussian NB",mean(3),"%"],["kNN",mean(2),"%"],["多数类|Majority|多数派|Majorité",mean(5),"%"]],
     checks:names.map((x,i)=>[x+" · Macro F1",mean(i+6),"–"]),tables:[folds,trace]};
 },["rd-verify","rd-inverse"]);
})();

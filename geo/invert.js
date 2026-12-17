"use strict";
(()=>{
 const G=GeoLab,{check,avg,sum,arr}=Eng;
 // Frozen noise-free twin, rounded to four decimals; derived only once, not refitted on load.
 const observations=`50,26.2805,79.7551
100,25.6350,80.0171
150,25.3035,80.0094
200,25.1021,80.0016
250,24.9632,79.9899
300,24.8629,79.9598
350,24.8017,79.8493
400,24.8277,79.2105
450,25.0258,74.2829
500,25.0922,61.5266
550,24.9191,50.1663
600,24.6991,41.7636`;
 function inverse(v){
   const raw=v.data.trim().split(/\r?\n/);
   check(raw.length===12,"CSV · 12 × 3 · t[d], p[MPa], qo[m³/d]");
   const obs=raw.map((s,i)=>{
     const row=s.split(",").map(z=>z.trim());
     check(row.length===3&&row.every(x=>/^(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(x)),"CSV #"+(i+1));
     const [t,p,q]=row.map(Number);
     check(t===50*(i+1)&&p>0&&p<=200&&q>=0&&q<=1e4,"CSV #"+(i+1)+" · t="+50*(i+1)+" · 0<p≤200 · 0≤q≤10000");
     return [t,p,q];
   });
   const train=obs.slice(0,-v.hold),traces=[],grid=[],cache=new Map();
   let best;
   function sample(k,phi){
     const key=k+";"+phi;
     if(cache.has(key))return cache.get(key);
     const a=G.strata({k,phi}),pred=a.frames.slice(1).map(f=>[f.wells[0].bhp,f.oilRate]);
     const J=avg(train.map(([,p,q],i)=>((p-pred[i][0])/v.sigmaP)**2+((q-pred[i][1])/v.sigmaQ)**2));
     const fit={k,phi,J,pred,balance:a.materialError};
     cache.set(key,fit);
     if(!best||J<best.J)best=fit;
     return fit;
   }
   const n=9;
   for(let y=0;y<n;y++){
     for(let x=0;x<n;x++)grid.push(sample(140+(x-4)*16,.22+(y-4)*.015).J);
     G.progress?.(20,y+1,n+8);
   }
   const baseline=sample(140,.22);
   for(let j=0;j<=8;j++){
     if(j){
       const {k,phi}=best;
       for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++){
         const x=k+dx*16/2**j,y=phi+dy*.015/2**j;
         if(x>=76&&x<=204&&y>=.16-1e-12&&y<=.28+1e-12)sample(x,y);
       }
       G.progress?.(20,n+j,n+8);
     }
     traces.push([j,cache.size,best.k,best.phi,best.J]);
   }
   const rows=obs.map(([t,p,q],i)=>[t,p,best.pred[i][0],q,best.pred[i][1],i<train.length?1:0,best.pred[i][0]-p,best.pred[i][1]-q,baseline.pred[i][0],baseline.pred[i][1]]);
   const rms=(j,fit)=>Math.sqrt(avg((fit?rows.slice(0,-v.hold):rows.slice(-v.hold)).map(row=>row[j]**2)));
   return {rows,best,grid,traces,n,rms,baseline};
 }
 G.inverse=inverse;
 G.add("invert","油藏自动历史拟合|Reservoir history match|貯留層履歴適合|Calage de réservoir",[
   ["sigmaP",.15,.005,5,"MPa","压力误差尺度|Pressure scale|圧力尺度|Échelle de pression"],
   ["sigmaQ",2,.1,30,"m³/d","油量误差尺度|Rate scale|油量尺度|Échelle de débit"],
   ["hold",3,1,6,"int","末尾留出期数|Held-out periods|末尾留保数|Périodes réservées"],
   ["data",observations,0,0,"","无表头 CSV · 天,注井压力 MPa,油量 m³/d|CSV without header · day,injector MPa,oil m³/d|CSV · 日,圧入圧 MPa,油量 m³/d|CSV · jour,pression injecteur MPa,huile m³/j"]
 ],"J=Σtrain [(Δp/σp)²+(Δqo/σq)²]/ntrain\n76 ≤ k ≤ 204 mD, 0.16 ≤ φ ≤ 0.28\n3×3×3 · k=[1,0.2,1.6]k₁, kz/kx=0.05, Q=80 m³/d, Pprod=20 MPa",
 "复用三层模型，网格 3³，200×200×18 m，封闭边界，初压 22 MPa，Sw=0.2。最大步长 10 天。输入为 50 至 600 天、每 50 天的 12 个井底压力和瞬时油量。仅训练段参与 9×9 粗扫和八轮邻域减半搜索。误差尺度为权重，不是置信区间。默认同模型合成，未验证现场泛化。|Closed 200×200×18 m, 3³ cells, initial 22 MPa and Sw=0.2. Max step 10 days. Twelve injector BHP and instantaneous oil rate pairs every 50 days. Train prefix only, 9×9 scan and eight local halvings. Scales are weights. Default synthetic twin from same model, no field validation.|密閉 200×200×18 m、3³ 格子、初期22 MPa、Sw=0.2。最大10日。50日ごとの圧入坑底圧・瞬時油量12組。前半のみ9×9探索と8回の細分化。同一モデルの合成例で実測未検証。|Bloc fermé de 200×200×18 m, 3³ cellules, état initial 22 MPa et Sw=0,2. Pas maximal 10 jours. Douze couples pression de fond et débit instantané tous les 50 jours. Calage sur le début, grille 9×9 puis huit raffinements. Cas synthétique issu du même modèle.",
 ["Reservoir simulation","https://www.sintef.no/en/digital/departments/mathematics-and-cybernetics/applied-computational-science/reservoir-simulation/"],v=>{
   const {rows,best,grid,traces,n,rms,baseline}=inverse(v);
   const t=G.table("观测与预测|Observations and fit|観測と予測|Observations et calage",["t@d","p obs@MPa","p fit@MPa","qo obs@m³/d","qo fit@m³/d","Train=1","Δp@MPa","Δqo@m³/d","p base@MPa","qo base@m³/d"],rows,[[0,1,2,8],[0,3,4,9]]);
   t.dots=[1,3];
   const boundary=best.k===76||best.k===204||best.phi<=.16001||best.phi>=.27999;
   return {source:v.data.trim().replace(/\r/g,"")===observations?"合成反演 · 同模型|Synthetic twin|合成実験|Jumeau synthétique":"自定义数据 · 未核验|Custom data · unverified|入力値・未検証|Données non vérifiées",
     notice:(boundary?"参数触边，结果受范围约束。|Bound reached. |境界に到達。|Borne atteinte. ":"训练截止|Train through|学習終了|Fin du calage").split("|").map((x,i)=>x+(boundary?[" 训练截止"," Train through"," 学習終了"," Fin du calage"][i]:"")+" "+rows.at(-v.hold-1)[0]+" d · "+v.hold+" "+["期留出","held out","期検証","réservées"][i]).join("|"),
     metrics:[["k₁",best.k,"mD"],["φ",best.phi,"–"],["Test RMSE p",rms(6,false),"MPa"],["Test RMSE qo",rms(7,false),"m³/d"]],
     checks:[["J base",baseline.J],["J fit",best.J],["Train RMSE p",rms(6,true),"MPa"],["Train RMSE qo",rms(7,true),"m³/d"],["max ΔV/PV",best.balance],["Solves",traces.at(-1)[1]]],
     maps:[G.map("粗网格目标函数|Coarse objective|粗格子目的関数|Objectif grossier","–",n,n,grid,[16*n,.015*n,"Δk (140 mD)","Δφ (0.22)"],{center:true,marks:[[grid.indexOf(Math.min(...grid)),"★"]]})],
     tables:[t,G.table("搜索过程|Refinement|探索過程|Raffinement",["i","N","k@mD","φ","J"],traces,[[0,4]])]};
 },["labs/matching","labs/reservoir"]);
})();

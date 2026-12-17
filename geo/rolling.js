"use strict";
(()=>{
 const G=GeoLab,{avg,sum,arr}=Eng,names=Object.keys(G.production);
 const models=["12M","3M","6M","24M","Seasonal","EWMA"];
 const mse=(x,y)=>avg(x.map((q,i)=>(q-y[i])**2));
 function level(train,alpha){
   const fixed=n=>Array(12).fill(avg(train.slice(-n)));
   const smoothed=train.reduce((p,q)=>p+alpha*(q-p));
   return [fixed(12),fixed(3),fixed(6),fixed(24),train.slice(-12),Array(12).fill(smoothed)];
 }
 function choose(train,alpha){
   // Two non-overlapping validation years immediately preceding each forecast origin.
   const loss=models.map(()=>0);
   for(const n of [train.length-24,train.length-12]){
     const predictions=level(train.slice(0,n),alpha);
     predictions.forEach((x,i)=>loss[i]+=mse(x,train.slice(n,n+12))/2);
   }
   return {idx:loss.indexOf(Math.min(...loss)),rmse:loss.map(Math.sqrt)};
 }
 function rollYear(vol,year,v){
   const prefix=G.history(vol,{start:2015,hold:12*(2025-year),maxD:v.maxD},true);
   const train=prefix.train.map(z=>z.q),actual=prefix.test.map(z=>z.q);
   const {idx,rmse}=choose(train,v.alpha),levels=level(train,v.alpha);
   const preds=[levels[idx],levels[0],levels[4],levels[5],prefix.arps];
   const monthly=actual.map((q,j)=>[12*(year-2020)+j+1,q,...preds.map(x=>x[j]),year*100+j+1,prefix.test[j].days,models[idx]]);
   return {monthly,idx,rmse,preds,actual,year,fit:prefix.best};
 }
 G.rollYear=rollYear;
 G.add("rolling","油田滚动预测|Rolling forecasts|時系列予測検証|Prévisions glissantes",[
   G.models.fieldfit.fields[0],["alpha",.24,.01,.99,"–","指数平滑权重|EWMA weight|指数平滑係数|Poids du lissage"],
   G.models.fieldfit.fields.find(x=>x[0]==="maxD")
 ],"EWMA: z₁=q₁, zₜ=αqₜ+(1−α)zₜ₋₁\nm*=argminₘ Σᵥ Σₕ(qᵥ₊ₕ−q̂ₘ,ᵥ,ₕ)², v=Y−2,Y−1, h=1…12\nRMSE=√mean[(q̂−q)²], ΔV=Σ days·(q̂−q)",
 "2015 年起逐年扩展训练，每年初一次预测全年。用此前两个完整年度滚动验证，选 3/6/12/24 月均值、去年同月或指数平滑。同分先选 12 月。Arps 仅作独立对照。保留有符号净产量。图示所选油田的 60 个测试月，误差为预测减观测。历史回放，不是未来产量承诺。|Expand from 2015, forecasting a full year each January. Select 3/6/12/24-month mean, seasonal naive or EWMA by two prior annual folds. Ties favour 12M. Arps is a separate benchmark. Retain signed net rates. Errors are forecast minus observed across 60 test months. Historical evaluation only.|2015年から学習期間を拡大し年初に12か月予測。直前2年で移動平均、前年同月、指数平滑を選択。同点は12か月を優先。Arps は別比較。負の純量も保持。誤差は予測−実測。過去の検証のみ。|Apprentissage croissant depuis 2015. Prévision annuelle en janvier. Sélection sur les deux années précédentes entre moyennes de 3/6/12/24 mois, saisonnier et lissage exponentiel. Priorité à 12 mois. Arps séparé. Débits nets signés. Erreur prévue moins observée sur 60 mois. Test historique.",
 G.models.fieldfit.ref,v=>{
   const name=names[v.site-1],vol=G.production[name],rate="Sm³/d oil";
   const folds=arr(5,i=>{const r=rollYear(vol,2020+i,v);G.progress?.(16,i+1,5);return r});
   const rows=folds.flatMap(x=>x.monthly);
   const cols=["Selected","12M","Seasonal","EWMA","Arps"];
   const errors=cols.map((_,i)=>rows.map(r=>r[i+2]-r[1]));
   const scores=errors.map((z,i)=>[cols[i],Math.sqrt(avg(z.map(x=>x*x))),avg(z.map(Math.abs)),sum(z.map((x,j)=>x*rows[j][8]))]);
   const annual=folds.map(r=>[r.year,models[r.idx],...r.preds.map(x=>Math.sqrt(mse(x,r.actual))),r.fit.D,r.fit.b]);
   const header=cols.map(c=>c+"@"+rate),year=G.table("年度误差|Annual RMSE|年別 RMSE|RMSE annuelle",["Year","Model",...header,"D@yr⁻¹","b"],annual,[[0,2,3,6]]);
   const span=Math.max(...errors.flat().map(Math.abs));
   return {source:name+" · 2020–2024",
     notice:"每年 1 月锁定全年预测。GRANE 保留 2022 年 5 月负净量。|Forecasts fixed in January. GRANE retains negative May 2022 net oil.|毎年1月に予測固定。GRANE は2022年5月の負値を保持。|Prévisions figées en janvier. Net négatif de mai 2022 conservé pour GRANE.",
     metrics:[["RMSE",scores[0][1],rate],["12M RMSE",scores[1][1],rate],["Arps RMSE",scores[4][1],rate],["MAE",scores[0][2],rate],["ΔV",scores[0][3],"Sm³ oil"]],
     checks:[["Months",rows.length],["Δ RMSE vs 12M",scores[0][1]-scores[1][1],rate],["RMSE < 12M · yr",annual.filter(r=>r[2]<r[3]).length],["Σ days",sum(rows.map(r=>r[8]))]],
     maps:errors.map((z,i)=>G.map(cols[i]+" · Δq",rate,12,5,z,[12,5,"Month","Year"],{symmetric:true,down:true,range:[-span,span],ticks:[arr(12,i=>i+1),arr(5,i=>i+2020)]})),
     tables:[G.table("逐月回放|Monthly replay|月別予測|Prévisions mensuelles",["月序|Month index|月番号|Mois","Observed@"+rate,...header,"YYYYMM","days","Model"],rows,[[0,1,2,3],[0,1,6]]),
       year,G.table("五年汇总|Five-year scores|5年間の評価|Bilan sur cinq ans",["Model","RMSE@"+rate,"MAE@"+rate,"ΔV@Sm³ oil"],scores),
       G.table("选模依据|Selection RMSE|選択 RMSE|RMSE de sélection",["Year",...models.map(x=>x+"@"+rate)],folds.map(r=>[r.year,...r.rmse]))]};
 },["labs/matching","rd-inverse"]);
})();

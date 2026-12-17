"use strict";
(()=>{
 const G=GeoLab,{arr,avg,sum,check}=Eng,names=Object.keys(G.production);
 // Exact interval mean of the Arps rate divided by qi. t and dt in years.
 function factor(D,b,t,dt){
   if(!D)return 1;
   if(!b)return Math.exp(-D*t)*(-Math.expm1(-D*dt))/(D*dt);
   const h=Math.log1p(b*D*dt/(1+b*D*t)),p=(b-1)/b;
   if(b===1)return h/(D*dt);
   return Math.exp(p*Math.log1p(b*D*t))*Math.expm1(p*h)/((b-1)*D*dt);
 }
 function history(vol,v,forecastOnly=false){
   check(vol.length===120&&vol.every(Number.isFinite),"120 months");
   const end=120-v.hold,start=12*(v.start-2015);
   check(end-start>=24,"≥ 24 months");
   const months=vol.map((x,i)=>{
     const y=2015+Math.floor(i/12),m=i%12,days=new Date(Date.UTC(y,m+1,0)).getUTCDate();
     return {days,t:(Date.UTC(y,m)-Date.UTC(v.start,0))/(365.25*86400000),date:y*100+m+1,q:x/days};
   }).slice(start);
   const train=months.slice(0,-v.hold),test=months.slice(-v.hold);
   const val=({t,days},D,b)=>factor(D,b,t,days/365.25);
   const evaluate=(D,b)=>{
     let ab=0,aa=0;
     const basis=train.map(row=>{const g=val(row,D,b);aa+=g*g;ab+=g*row.q;return g});
     const qi=Math.max(0,ab/aa);
     return {D,b,qi,error:Math.sqrt(avg(train.map((row,j)=>(row.q-qi*basis[j])**2)))};
   };
   // Profile the linear scale exactly, scan D and b, then refine locally.
   const nx=60,ny=40,field=[];
   function fit(b){
     let best=evaluate(0,b),step=v.maxD/nx;
     for(let j=0;j<=nx;j++){
       const z=evaluate(j*step,b);
       if(z.error<best.error)best=z;
     }
     for(let k=0;k<20;k++){
       step/=2;
       const D=best.D;
       for(const x of [D-step,D+step])if(x>=0&&x<=v.maxD){
         const z=evaluate(x,b);if(z.error<best.error)best=z;
       }
     }
     return best;
   }
   let best=fit(0);
   for(let i=0;i<=ny;i++){
     const z=fit(i/ny);if(z.error<best.error)best=z;
   }
   if(!forecastOnly)for(let i=0;i<ny;i++)for(let j=0;j<nx;j++)field.push(evaluate((j+.5)*v.maxD/nx,(i+.5)/ny).error);
   const flat=avg(train.slice(-12).map(x=>x.q));
   const candidates=[best,fit(0),fit(1),{D:0,b:0,qi:flat}];
   const predict=(row,f)=>f.qi*val(row,f.D,f.b);
   if(forecastOnly)return {train,test:test.slice(0,12),best,arps:test.slice(0,12).map(row=>predict(row,best))};
   const score=candidates.map((f,i)=>{
     const rmse=a=>Math.sqrt(avg(a.map(row=>(predict(row,f)-row.q)**2)));
     return [i+1,f.qi,f.D,f.b,rmse(train),rmse(test),sum(test.map(x=>(predict(x,f)-x.q)*x.days))];
   });
   let obs=0,cum=0;
   const rows=months.map((x,i)=>{
     const pred=candidates.map(f=>predict(x,f));
     obs+=x.q*x.days;cum+=pred[0]*x.days;
     return [i+1,i<train.length?x.q:null,i<train.length?null:x.q,...pred,x.date,x.days,obs,cum];
   });
   return {best,score,rows,field,nx,ny,train,test};
 }
 Object.assign(G,{history,factor});
 G.add("fieldfit","北海油田历史拟合|North Sea history fit|北海油田の履歴適合|Calage en mer du Nord",[
   ["site",1,1,3,"int","油田|Field|油田|Champ",names.map((x,i)=>[i+1,x])],
   ["start",2015,2015,2019,"int","起始年|Start year|開始年|Année initiale"],
   ["hold",24,6,36,"int","留出月数|Withheld months|留保月数|Mois réservés"],
   ["maxD",.8,.05,2,"yr⁻¹","初始递减率上限|Initial decline cap|初期減退率上限|Plafond de déclin initial"]
 ],"q=qᵢ(1+bDt)^(−1/b), b→0: q=qᵢ exp(−Dt)\ngⱼ=∫ⱼ (q/qᵢ)dt / Δtⱼ, qᵢ=max(0,Σ gⱼ q̄ⱼ / Σ gⱼ²)\nq̄ⱼ=Vⱼ/daysⱼ, 0≤b≤1, 0≤D≤Dmax",
 "北海油田月度净油量，原始单位百万 Sm³。按日历天数转日均，保留所有有符号记录。仅用前段等权最小二乘，扫描 b、细化 D，按月积分。基线为训练末 12 个月平均日率。油田汇总含作业与停产影响，未反演井底压力或地质参数。|North Sea monthly net oil in million Sm³. Calendar-day means, all signed observations retained. Train prefix only, least squares on exact monthly averages. Scan b and refine D. Baseline: final 12 training rates averaged. Field totals include operational effects. No pressure or geological inversion.|北海油田の月間純油量（百万 Sm³）を暦日で平均。負値も保持。前半のみ最小二乗、b 走査と D 細分化。比較は末尾12か月の日量平均。操業影響を含み地質逆解析ではない。|Volume net mensuel norvégien en millions de Sm³, moyenne calendaire, signes conservés. Moindres carrés sur les premiers mois, intégration mensuelle, balayage de b et affinage de D. Référence sur les 12 derniers mois du calage. Effets opérationnels inclus, sans inversion géologique.",
 ["Monthly net oil by field · 2015–2024 · NLOD","https://factpages.sodir.no/en/field/tableview/production/saleable/monthly"],v=>{
   const name=names[v.site-1],all=names.map(k=>history(G.production[k],v)),a=all[v.site-1],{best,score}=a;
   const summary=G.table("三油田留出 RMSE|Three-field test RMSE|3油田検証 RMSE|RMSE des trois champs",["Field","Arps@Sm³/d oil","Exp@Sm³/d oil","Harmonic@Sm³/d oil","12M@Sm³/d oil"],all.map((r,i)=>[names[i],...r.score.map(z=>z[5])]));
   const trace=G.table("月均日产量|Monthly mean rate|月平均日量|Débit journalier moyen",["月序|Month|月|Mois","拟合观测|Train|学習|Calage@Sm³/d oil","留出观测|Test|検証|Test@Sm³/d oil","Arps@Sm³/d oil","Exp@Sm³/d oil","Harmonic@Sm³/d oil","12M@Sm³/d oil","YYYYMM","days","Σ obs@Sm³ oil","Σ Arps@Sm³ oil"],a.rows,[[0,1,2,3,6],[0,9,10]]);
   trace.dots=[1,2];
   const negative="GRANE 保留 2022-05 净油量 −6330 Sm³，不能解读为物理反向生产。|GRANE May 2022 net −6330 Sm³ retained. Not physical reverse flow.|GRANE 2022年5月の純量 −6330 Sm³ は逆流を意味しない。|GRANE net mai 2022 de −6330 Sm³ conservé, sans interprétation de flux inverse.";
   return {source:name+" · "+a.train[0].date+" → "+a.train.at(-1).date+" / "+a.test[0].date+" → 202412",notice:negative,
    metrics:[["留出 RMSE|Test RMSE|検証 RMSE|Test RMSE",score[0][5],"Sm³/d oil"],["12M RMSE",score[3][5],"Sm³/d oil"],["qᵢ",best.qi,"Sm³/d oil"],["D",best.D,"yr⁻¹"],["b",best.b,"–"],["ΔV test",score[0][6],"Sm³ oil"]],
    checks:[["Train RMSE",best.error,"Sm³/d oil"],["n train",a.train.length],["n test",a.test.length],["D / Dmax",best.D/v.maxD],["Δ RMSE vs 12M",score[0][5]-score[3][5],"Sm³/d oil"]],
    maps:[G.map("训练误差|Training RMSE|学習誤差|Erreur de calage","Sm³/d oil",a.nx,a.ny,a.field,[v.maxD,1,"D (yr⁻¹)","b"])],
    tables:[trace,G.table("模型对照|Model comparison|モデル比較|Comparaison",["Model","qᵢ@Sm³/d oil","D@yr⁻¹","b","Train@Sm³/d oil","Test@Sm³/d oil","ΔV@Sm³ oil"],score.map((r,i)=>[["Arps","Exp","Harmonic","12M"][i],...r.slice(1)])),summary]};
 },["labs/matching","rd-inverse"]);
})();

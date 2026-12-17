"use strict";
(()=>{
 const {add,table,map,constants:C}=GeoLab,{arr,sum,check,E1}=Eng;
 // Selected field observations, in minutes and metres. Wit (1963), reproduced
 // in Kruseman & de Ridder, table 3.1. H30 cross-checked with Water 17, 1271.
 const h30=[[.1,.04],[.5,.13],[1,.23],[1.9,.33],[2.8,.39],[4,.45],[6.8,.54],[8.7,.58],[13.1,.64],[27,.742],[41,.779],[59,.819],[95,.873],[181,.935],[300,.99],[480,1.05],[728,1.072],[830,1.088]];
 const h90=[[1.5,.015],[3,.054],[6,.153],[9,.206],[15,.275],[25,.348],[40,.404],[60,.444],[90,.494],[150,.55],[248,.593],[422,.657],[602,.688],[845,.716]];
 const text=rows=>rows.map(row=>row.join(",")).join("\n");
 function observations(raw,min){
   const lines=raw.trim().split(/\r?\n/);
   check(lines.length>=min&&lines.length<=120,"CSV · "+min+"–120");
   const rows=[];
   for(const [i,line] of lines.entries()){
     const pair=line.split(",").map(x=>x.trim()),[t,s]=pair.map(Number);
     check(pair.length===2&&pair.every(x=>/^(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(x))&&t>0&&t<=1e8&&s>=0&&s<1e5&&(!i||t>rows[i-1][0]),"CSV #"+(i+1)+" · t↑ > 0, s ≥ 0");
     rows.push([t,s]);
   }
   return rows;
 }
 const predict=(T,S,r,Q,t)=>Q/(4*Math.PI*T)*E1(360*r*r*S/(T*t));
 // Fit only the training prefix. For a fixed diffusion time a (minutes)
 // the optimal amplitude B is the scalar least squares projection on E1(a/t).
 function fit(train,r,Q){
   const objective=z=>{
     const a=Math.exp(z),g=train.map(([t])=>E1(a/t));
     const gg=sum(g.map(x=>x*x));
     if(gg<1e-100)return {loss:Infinity};
     const B=sum(g.map((x,i)=>x*train[i][1]))/gg;
     const loss=sum(g.map((x,i)=>(B*x-train[i][1])**2));
     return {a,B,loss,z};
   };
   const left=Math.log(train[0][0]*1e-8),right=Math.log(train.at(-1)[0]*20),step=(right-left)/100;
   const scan=arr(101,i=>objective(left+step*i));
   const best=scan.reduce((a,b)=>a.loss<b.loss?a:b);
   check(best.B>0&&best!==scan[0]&&best!==scan.at(-1),"T / S · "+("unresolved · 参数不可辨"));
   let l=best.z-step,h=best.z+step;
   for(let j=0;j<60;j++){
     const a=(2*l+h)/3,b=(l+2*h)/3;
     if(objective(a).loss<objective(b).loss)h=b;else l=a;
   }
   const {a,B,loss}=objective((l+h)/2),T=Q/(4*Math.PI*B),S=a*T/(360*r*r);
   check(Number.isFinite(T)&&T>0&&S>0&&S<1,"0 < S < 1");
   // Covariance of ln T, ln S from the training Jacobian only.
   let xx=0,xy=0,yy=0;
   for(const [t] of train){
     const u=a/t,y=-B*Math.exp(-u),x=-y-B*E1(u);
     xx+=x*x;xy+=x*y;yy+=y*y;
   }
   const det=xx*yy-xy*xy;
   check(det>1e-10*xx*yy,"JᵀJ · singular");
   const variance=loss/(train.length-2);
   return {T,S,a,B,loss,cor:-xy/Math.sqrt(xx*yy),seT:T*Math.sqrt(variance*yy/det),seS:S*Math.sqrt(variance*xx/det),coarse:best.loss};
 }
 Object.assign(GeoLab,{observations,theis:predict,fitTheis:fit});
 add("theis","实测抽水试验反演|Pumping test inversion|揚水試験の逆解析|Inversion d’essai de pompage",[
   ["Q",788,1,100000,"m³/d","抽水量|Pumping rate|揚水量|Débit pompé"],
   ["r",30,.1,10000,"m","拟合井距|Calibration radius|同定井距離|Distance de calage"],
   ["testR",90,.1,10000,"m","验证井距|Validation radius|検証井距離|Distance de validation"],
   ["hold",5,1,115,"int","末尾留出点数|Last points withheld|末尾の検証点数|Points finaux réservés"],
   ["b",7,.1,500,"m","含水层厚度|Aquifer thickness|帯水層厚|Épaisseur"],
   ["mu",1,.01,10,"mPa·s","假定水黏度|Assumed viscosity|仮定粘度|Viscosité supposée"],
   ["data",text(h30),0,0,"","拟合井 · 分钟,降深(m)|Calibration · min,drawdown(m)|同定井 · 分,水位低下(m)|Calage · min,rabattement(m)"],
   ["testData",text(h90),0,0,"","验证井 · 可留空|Validation · optional|検証井 · 任意|Validation · facultatif"]
 ],"S ∂s/∂t = T(∂²s/∂r² + r⁻¹∂s/∂r)  →  s = Q E₁(u)/(4πT), u = r²S/(4Tt)\ngᵢ = E₁(a/tᵢ), a = r²S/(4T), B = Σgᵢsᵢ / Σgᵢ², T = Q/(4πB), k = Tμ/(ρgb)\nCov(ln T,ln S) ≈ SSE (JᵀJ)⁻¹/(n−2)",
 "承压含水层，无限、均质、初始和远场降深为零，线源定流量。Theis 解析解，t 换算为天。仅用第一井前段，等权最小二乘，按 ln a 扫描再三分搜索。第二井全程不参与。标准误假设独立同方差，仅为局部估计。截止时间表从前 5 点逐次加入观测，空白表示参数不可辨。ρ=1000 kg/m³，g=9.80665 m/s²。忽略越流、井储和边界，场地可能越流。|Infinite homogeneous confined aquifer. Zero initial and far-field drawdown, constant line sink. Theis solution with time in days. Equal-weight least squares on the first well prefix only. Scan ln a then ternary search. Second well excluded. Local standard errors assume independent equal variance. Prefix fits start with five observations. Blank estimates are unresolved. Water density 1000 kg/m³ and g=9.80665 m/s². Leakage, storage in the well and boundaries omitted. Site leakage is possible.|無限均質な被圧帯水層、初期と遠方の水位低下はゼロ。一定揚水、時間は日換算。第一井の前半のみで最小二乗、対数走査と三分探索。第二井は検証専用。独立等分散を仮定した局所標準誤差。漏水・井戸貯留は無視。|Aquifère captif homogène infini, rabattement initial et lointain nul, débit constant. Temps en jours. Moindres carrés sur le début du premier puits, balayage logarithmique puis recherche ternaire. Second puits exclu. Erreurs locales sous hypothèse indépendante homoscédastique. Drainance et stockage du puits négligés.",
 ["Kruseman & de Ridder · Table 3.1 · Wit (1963)","https://aquaknow.jrc.ec.europa.eu/sites/default/files/Kruseman%20-%201994%20-%20Analysis%20and%20evaluation%20of%20pumping%20test%20data.pdf#page=59"],v=>{
   const all=observations(v.data,6),other=v.testData.trim()?observations(v.testData,2):[];
   const train=all.slice(0,-v.hold),test=all.slice(-v.hold);
   check(train.length>=5,"n − hold ≥ 5");
   const {T,S,loss,seT,seS,cor,coarse}=fit(train,v.r,v.Q);
   const estimate=(t,r)=>predict(T,S,r,v.Q,t);
   const residual=(rows,r)=>Math.sqrt(sum(rows.map(([t,y])=>(estimate(t,r)-y)**2))/rows.length);
   const k=T/C.day*v.mu*.001/(1000*9.80665*v.b*C.mD);
   const metrics=[["导水系数 T|Transmissivity T|透水量係数 T|Transmissivité T",T,"m²/d"],["贮水系数 S|Storativity S|貯留係数 S|Emmagasinement S",S,"–"],
    ["拟合 RMSE|Train RMSE|同定 RMSE|Calage RMSE",Math.sqrt(loss/train.length),"m"],["时间留出 RMSE|Time holdout RMSE|時間検証 RMSE|Test temporel RMSE",residual(test,v.r),"m"]];
   if(other.length)metrics.push(["第二井 RMSE|Second well RMSE|第2井 RMSE|Second puits RMSE",residual(other,v.testR),"m"]);
   metrics.push(["等效渗透率|Equivalent k|等価浸透率|Perméabilité équivalente",k,"mD"]);
   const rows=all.map(([t,y],j)=>{
     const p=estimate(t,v.r);return [t,j<train.length?y:null,j>=train.length?y:null,p,p-y];
   });
   const match=table("拟合与预测|History match|履歴適合|Calage et prévision",
     ["t@min","训练|Train|同定|Calage@m","留出|Holdout|検証|Test@m","Theis@m","Δs@m"],rows,[[0,1,2,3],[0,4]]);
   match.dots=[1,2];
   const tables=[match];
   if(other.length){
     const cross=table("第二井外推|Second well|第2井の予測|Second puits",["t@min","观测|Observed|観測|Mesure@m","Theis@m","Δs@m"],
       other.map(([t,y])=>[t,y,estimate(t,v.testR),estimate(t,v.testR)-y]),[[0,1,2],[0,3]]);
     cross.dots=[1];tables.push(cross);
   }
   tables.push(table("局部标准误|Local uncertainty|局所標準誤差|Erreur locale",["T@m²/d","SE(T)@m²/d","S","SE(S)","corr(ln T, ln S)"],[[T,seT,S,seS,cor]]));
   // Prefix stability uses no future samples. An unresolved early window remains blank.
   const prefix=[];
   for(let i=5;i<=train.length;i++){
     let row=[train[i-1][0],i,null,null,null];
     try{
       const f=fit(train.slice(0,i),v.r,v.Q);
       row=[row[0],i,f.T,f.S,Math.sqrt(f.loss/i)];
     }catch(err){if(!(err instanceof RangeError))throw err}
     prefix.push(row);
   }
   if(prefix.length>1)tables.push(table("拟合截止时间敏感性|Cutoff sensitivity|同定期間の感度|Sensibilité à la durée",
     ["t@min","n","T@m²/d","S","RMSE@m"],prefix,[[0,2],[0,3],[0,4]]));
   const n=41,range=[.4,1.2],error=arr(n*n,i=>{
     const t=T*10**((i%n-20)*range[0]/n),s=S*10**((Math.floor(i/n)-20)*range[1]/n);
     return Math.sqrt(sum(train.map(([time,y])=>(predict(t,s,v.r,v.Q,time)-y)**2))/train.length);
   });
   const same=v.data.trim()===text(h30)&&(!other.length||v.testData.trim()===text(h90));
   const site=same&&v.Q===788&&v.r===30&&(!other.length||v.testR===90)&&v.b===7;
   const source=site?"公开地下水观测 · Oude Korendijk|Public groundwater data · Oude Korendijk|地下水公開データ · Oude Korendijk|Mesures publiques · Oude Korendijk":
     same?"公开观测 · 修改试验条件|Public data · modified conditions|公開観測・条件変更|Mesures publiques · conditions modifiées":
     "自定义数据，未经核验|Custom data, unverified|カスタムデータ・未検証|Données personnalisées non vérifiées";
   return {metrics,source,tables,counts:[train.length,test.length,other.length],
     checks:[["E₁(1) · Δ",E1(1)-.21938393439552027],["Δ RMSE · scan",Math.sqrt(coarse/train.length)-Math.sqrt(loss/train.length),"m"],["SE(T)",seT,"m²/d"],["SE(S)",seS],["corr(ln T, ln S)",cor]],
     maps:[map("训练误差 RMSE|Training RMSE|同定誤差 RMSE|RMSE de calage","m",n,n,error,[...range,"log₁₀(T/T*)","log₁₀(S/S*)"],{center:true,marks:[[840,"★"]]})]};
 },["labs/engineering-testing","rd-inverse","labs/matching","rd-thm"]);
})();

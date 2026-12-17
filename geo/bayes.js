"use strict";
(()=>{
 const G=GeoLab,{arr,check,sum}=Eng;
 function posterior(v,train,n){
   const axis=(x,w)=>arr(n,i=>x*10**(w*((2*i+1)/n-1)));
   const T=axis(v.T0,v.wT),S=axis(v.S0,v.wS);
   const cost=arr(n*n,j=>{
     const t=T[j%n],s=S[Math.floor(j/n)];
     return sum(train.map(([time,z])=>(G.theis(t,s,v.r,v.Q,time)-z)**2))/(2*v.sigma**2);
   });
   const best=Math.min(...cost),q=cost.map(c=>Math.exp(best-c)),z=sum(q);
   check(Number.isFinite(z)&&z>0,"Posterior");
   const p=q.map(x=>x/z),pt=Array(n).fill(0),ps=pt.slice();
   let edge=0;
   p.forEach((w,j)=>{
     const a=j%n,b=Math.floor(j/n);
     pt[a]+=w;ps[b]+=w;
     if(!a||!b||a===n-1||b===n-1)edge+=w;
   });
   function marginal(x,m){
     const quantile=f=>{let a=0;return x[m.findIndex(w=>(a+=w)>=f)]};
     return [sum(m.map((w,i)=>w*x[i])),quantile(.025),quantile(.5),quantile(.975)];
   }
   const pred=(r,time)=>sum(p.map((w,i)=>w?w*G.theis(T[i%n],S[Math.floor(i/n)],r,v.Q,time):0));
   return {T,S,pt,ps,p,edge,pred,t:marginal(T,pt),s:marginal(S,ps),mode:cost.indexOf(best)};
 }
 G.posterior=posterior;
 G.add("bayes","贝叶斯试井反演|Bayesian inversion|ベイズ逆解析|Inversion bayésienne",[
   ...G.models.theis.fields.slice(0,4),
   ["sigma",.03,.001,.5,"m","假定误差标准差|Assumed error SD|誤差標準偏差|Écart type supposé"],
   ["T0",400,1,5000,"m²/d","先验中心 T₀|Prior centre T₀|事前中心 T₀|Centre a priori T₀"],
   ["S0",.0002,.000001,.01,"–","先验中心 S₀|Prior centre S₀|事前中心 S₀|Centre a priori S₀"],
   ["wT",.32,.03,1,"dex","T 半宽|T half-width|T 半幅|Demi-largeur T"],
   ["wS",.65,.05,1.5,"dex","S 半宽|S half-width|S 半幅|Demi-largeur S"],
   ...G.models.theis.fields.slice(-2)
 ],"s=Q E₁(r²S/(4Tt))/(4πT), t [d]\nlog₁₀(T/T₀) ~ U(−wT,wT), log₁₀(S/S₀) ~ U(−wS,wS)\nLᵢ=SSEᵢ/(2σ²), Pᵢ ∝ exp(min L−Lᵢ), ŝ=Σ Pᵢ sᵢ",
 "无限均质承压层，初始及远场降深为零，井定流量。仅用第一井前段，独立对数均匀先验和独立同方差高斯误差。101² 中点积分与 51² 对照。等尾区间只反映参数不确定性。边缘质量大或分辨率不足需调整先验或网格，未建模越流。|Infinite homogeneous confined aquifer, zero initial and distant drawdown, constant pumping. First well prefix only. Independent log-uniform priors and iid Gaussian errors. Midpoint grids 101² vs 51². Equal tails for parameters only. Check edge mass and resolution. No leakage model.|無限均質被圧層、初期・遠方の低下ゼロ、定流量。第1井前半のみ。独立な対数一様事前分布と等分散正規誤差。101² と 51² の中点則。等裾区間はパラメータのみ。端の質量と解像度に注意。漏水なし。|Aquifère captif homogène infini, rabattement initial et lointain nul, débit constant. Début du premier puits seul. Lois log-uniformes indépendantes et erreurs gaussiennes iid. Points milieux 101² et 51². Intervalles centraux des paramètres seuls. Vérifier bords et résolution. Sans drainance.",
 G.models.theis.ref,v=>{
   const all=G.observations(v.data,6),train=all.slice(0,-v.hold),test=v.testData.trim()?G.observations(v.testData,2):[];
   check(train.length>=5,"n − hold ≥ 5");
   const n=101,a=posterior(v,train,n),b=posterior(v,train,51);
   const obs=(data,r,k)=>data.map(([t,z],i)=>{
     const y=a.pred(r,t);
     return [t,i<k?z:null,i>=k?z:null,y,y-z];
   });
   const fit=obs(all,v.r,train.length),out=obs(test,v.testR,0);
   const err=rows=>Math.sqrt(sum(rows.map(r=>r[4]**2))/rows.length);
   const series=(name,rows)=>{
     const t=G.table(name,["t@min","训练|Train|同定|Calage@m","留出|Test|検証|Test@m","E[s]@m","Δs@m"],rows,[[0,...(rows===out?[2,3]:[1,2,3])],[0,4]]);
     t.dots=[1,2];return t;
   };
   const tables=[series("第一井|First well|第1井|Premier puits",fit)];
   const metrics=[["E[T]",a.t[0],"m²/d"],["E[S]",a.s[0],"–"],["训练 RMSE|Train RMSE|同定 RMSE|Calage RMSE",err(fit.slice(0,-v.hold)),"m"],["时间留出 RMSE|Time test RMSE|時間検証 RMSE|Test temporel RMSE",err(fit.slice(-v.hold)),"m"]];
   if(out.length){tables.push(series("第二井|Second well|第2井|Second puits",out));metrics.push(["第二井 RMSE|Second well RMSE|第2井 RMSE|Second puits RMSE",err(out),"m"])}
   tables.push(G.table("95% 可信区间|95% credible intervals|95% 信用区間|Intervalles de crédibilité à 95 %",["%","T@m²/d","S"],[2.5,50,97.5].map((q,i)=>[q,a.t[i+1],a.s[i+1]])),
     G.table("边缘概率|Marginal mass|周辺確率|Masse marginale",["T@m²/d","P(T bin)","S","P(S bin)"],a.T.map((t,i)=>[t,a.pt[i],a.S[i],a.ps[i]]),[[0,1],[2,3]]));
   const d=Eng.defaults("theis"),same=v.data.trim()===d.data&&(!out.length||v.testData.trim()===d.testData);
   const site=same&&v.Q===d.Q&&v.r===d.r&&(!out.length||v.testR===d.testR);
   const source=site?"Oude Korendijk · H30 / H90 · Wit (1963)":same?"公开观测 · 条件已改|Public data · changed conditions|公開観測・条件変更|Mesures publiques · conditions modifiées":"自定义数据，未经核验|Custom data, unverified|未検証データ|Données non vérifiées";
   return {source,tables,metrics,notice:a.edge>.01||a.p[a.mode]>.2?"后验触边或过窄，请检查先验和网格分辨率。|Posterior near boundary or narrow. Check prior and grid.|境界と解像度を確認。|Vérifier les bords et la résolution.":null,
     checks:[["ΣP",sum(a.p)],["P edge",a.edge],["max P",a.p[a.mode]],["Δ E[T] · 101−51",a.t[0]-b.t[0],"m²/d"],["Δ E[S] · 101−51",a.s[0]-b.s[0]]],
     maps:[G.map("后验单元概率|Posterior cell mass|事後確率|Masse a posteriori","–",n,n,a.p,[2*v.wT,2*v.wS,"log₁₀(T/T₀)","log₁₀(S/S₀)"],{center:true,marks:[[a.mode,"★"]]})]};
 },["labs/engineering-testing","rd-inverse"]);
})();

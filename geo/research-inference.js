"use strict";
globalThis.ResearchInference=(()=>{
 const seed=["seed","随机种子|Seed","–",37,0,99995,true];
 const confined="无限均质承压含水层，定流量，初始和远场降深为零，独立高斯噪声。|Infinite homogeneous confined aquifer, constant rate, zero initial and distant drawdown, independent Gaussian noise.";
 const square="均质稳态单相正方形，无源，四边定压。|Homogeneous steady single-phase square, no sources, prescribed edge pressures.";
 const models={
   bayes:{
     name:"贝叶斯反演与留井验证|Bayesian inversion and blind-well validation",
     scope:confined,law:"s = Q E₁(r²S/(4Tt))/(4πT), t [d] · π(T,S ∣ s) ∝ exp(−SSE/(2σ²))/(TS)",
     fields:[seed,["T","真值 T|True T","m²/d",420,220,750,false],["S","真值 S|True S","–",.00022,.00006,.0008,false],["sigma","噪声标准差|Noise SD","m",.03,.01,.15,false]],
     claims:[
       {claim:"后验预测比最小二乘更准确|The posterior beats least squares",basis:"E[s] = Σ pᵢ sᵢ",x:"反演方法|Estimator",y:"90 m RMSE (m)",condition:confined,counter:"先验偏差或噪声可能使最小二乘胜出。|Prior bias or noise may favor least squares.",design:"30 m 井合成含噪前缀依次取 6、9、12、15、18 点。90 m 井无噪声真值仅作评估。五组均需胜出。|Use nested noisy synthetic prefixes of 6, 9, 12, 15 and 18 points at 30 m. Require lower error at 90 m on all five noiseless holdouts."},
       {claim:"全部数据的两个 95% 参数区间包含真值|Both final 95% marginal intervals contain truth",basis:"CDF = 0.025, 0.975",x:"样本数|Sample size",y:"T, S",condition:confined,counter:"离散先验与观测噪声可能使区间漏掉真值。|Grid resolution and noise can exclude truth.",design:"对数均匀先验以 400 和 0.0002 为中心，半宽 0.32 和 0.65 dex。对 101² 网格积分。|Use a 101² log-uniform grid centered at 400 and 0.0002, half-widths 0.32 and 0.65 dex."}
     ],
     refs:[["Theis (1935)","https://doi.org/10.1029/TR016i002p00519"]],link:"geosphere.html#bayes"
   },
   pinn:{
     name:"二维储层 PINN 对照|2D reservoir PINN benchmark",scope:square,
     law:"∇²u = 0, p = 18 + Δp u [MPa], u* = 1−x+a sin(πx) sinh(πy)/sinh(π)",
     fields:[seed,["epochs","训练轮数|Epochs","–",250,20,1200,true],["a","北界振幅|Northern amplitude","–",.35,0,.8,false],["dp","压差|Pressure drop","MPa",5,.1,25,false],["n","验证网格边长|Evaluation grid count","–",25,16,60,true]],
     claims:[
       {claim:"PINN 压力误差低于五点差分|PINN pressure error beats five-point differences",basis:"RMSE = √mean[(p−p*)²]",x:"方法与初值|Method and initialization",y:"RMSE (MPa)",condition:square,counter:"训练误差小不保证场误差小。|Low training loss need not imply an accurate field.",design:"在相同 n² 中心点对照解析解。五个连续种子均需优于 2n 差分解。|Compare against the analytic solution on identical n² centers. Require all five consecutive seeds to beat the 2n difference solution."},
       {claim:"差分网格加密后误差缩小约四倍|Difference error drops by about four on refinement",basis:"error ∝ h²",x:"2n → 4n",y:"RMSE₂ₙ / RMSE₄ₙ",condition:square,counter:"振幅为零时解析解为线性，阶数不可辨。|Zero amplitude gives a linear field and no identifiable order.",design:"固定评价点，比值要求在 [3.8, 4.2]。|Use common evaluation points, require ratio in [3.8, 4.2]."}
     ],refs:[["Raissi et al. (2019)","https://doi.org/10.1016/j.jcp.2018.10.045"]],link:"geosphere.html#darcy2d"
   }
 };
 function batch(params,solve,progress){
   return params.map((p,i)=>{
     let row={id:p.domain+"-"+(i+1),params:p,values:{}};
     try{
       const values=solve(p,i);
       if(!Object.values(values).every(x=>x===null||Number.isFinite(x)))throw Error("Nonfinite output");
       row.values=values;
     }catch(e){row.error=e.message||String(e)}
     progress(i+1,params.length);
     return row;
   });
 }
 const all=(rows,f)=>rows.some(r=>r.error)?null:rows.every(r=>f(r.values));
 function bayes(p,progress){
   const G=GeoLab,rnd=Phase3Math.rng(p.seed),times=[.1,.5,1,1.9,2.8,4,6.8,8.7,13.1,27,41,59,95,181,300,480,728,830];
   const fixed={...p,r:30,testR:90,Q:788,T0:400,S0:.0002,wT:.32,wS:.65,grid:101,timesMin:times};
   const truth=(r,t)=>G.theis(p.T,p.S,r,fixed.Q,t);
   const noisy=times.map(t=>[t,truth(30,t)+p.sigma*Phase3Math.normal(rnd)]);
   const rows=batch([6,9,12,15,18].map(n=>({...fixed,n})),v=>{
     const train=noisy.slice(0,v.n),post=G.posterior(v,train,v.grid),coarse=G.posterior(v,train,51),fit=G.fitTheis(train,v.r,v.Q);
     const error=f=>Math.sqrt(Eng.sum(times.map(t=>(f(t)-truth(v.testR,t))**2))/times.length);
     return {n:v.n,bayes:error(t=>post.pred(v.testR,t)),ls:error(t=>G.theis(fit.T,fit.S,v.testR,v.Q,t)),T:post.t[0],S:post.s[0],
       tLo:post.t[1],tHi:post.t[3],sLo:post.s[1],sHi:post.s[3],edge:post.edge,mass:Eng.sum(post.p),gridShift:Math.abs(coarse.t[0]/post.t[0]-1)};
   },progress);
   const last=rows.at(-1),b=last.values;
   return {rows,columns:[["n","样本数|Samples","–"],["bayes","后验 RMSE|Posterior RMSE","m"],["ls","最小二乘 RMSE|LS RMSE","m"],["T","E[T]","m²/d"],["S","E[S]","–"],["tLo","T 2.5%","m²/d"],["tHi","T 97.5%","m²/d"],["sLo","S 2.5%","–"],["sHi","S 97.5%","–"],["mass","ΣP","–"],["edge","边缘概率|Edge mass","–"],["gridShift","ΔT/T","–"]],
     plot:{x:"n",ys:["bayes","ls"]},verdicts:[all(rows,v=>v.bayes<v.ls),last.error?null:b.tLo<=p.T&&b.tHi>=p.T&&b.sLo<=p.S&&b.sHi>=p.S],
     checks:[{label:"归一化|Normalization",pass:all(rows,v=>Math.abs(v.mass-1)<1e-10),detail:"ΣP = 1 ± 10⁻¹⁰"},{label:"网格复核|Grid check",pass:all(rows,v=>v.gridShift<.01&&v.edge<.01),detail:"51² → 101² · ΔT/T < 1% · P(edge) < 1%"}],
     reviews:["时间由分钟换算为天，检查 r²S/(4Tt) 无量纲。|Convert minutes to days and check dimensionless r²S/(4Tt).","检查网格加密与边缘概率，必要时扩大先验。|Inspect grid drift and edge mass. Widen priors if needed.","抽水量 788 m³/d，越流或井储可改变早期响应。|Pumping 788 m³/d. Leakage and well storage can change early response.","90 m 井完全留出，反演只看 30 m 井。|The 90 m well is withheld. Only the 30 m well is fitted.","同一含噪序列的嵌套前缀不独立，单次覆盖不能估计覆盖率。|Nested prefixes are dependent. One interval check cannot estimate coverage."]};
 }
 function pinn(p,progress){
   const G=GeoLab,old=G.progress;
   let rows;
   try{
     G.progress=undefined;
     rows=batch(Array.from({length:5},(_,i)=>({...Eng.defaults("darcy2d"),...p,seed:p.seed+i})),v=>{
       const r=G.run("darcy2d",v),w=r.tables[2].rows.map(a=>a[1]);
       let edge=0;
       for(let i=0;i<=v.n;i++){
         const u=i/v.n;
         for(const [x,y] of [[0,u],[1,u],[u,0],[u,1]])
           edge=Math.max(edge,Math.abs(G.pressure(w,x,y,v.a)[0]-(1-x+v.a*y*Math.sin(Math.PI*x))));
       }
       const fd=r.metrics[2][1],fine=r.checks[4][1];
       return {seed:v.seed,pinn:r.metrics[0][1],fd,fine,ratio:fine>1e-12?fd/fine:null,edge,start:r.checks[0][1],best:r.checks[1][1],residual:r.checks[3][1]};
     },progress);
   }finally{G.progress=old}
   return {rows,columns:[["seed","种子|Seed","–"],["pinn","PINN RMSE","MPa"],["fd","FD 2n","MPa"],["fine","FD 4n","MPa"],["ratio","误差比|Error ratio","–"],["edge","边界误差|Edge error","–"],["start","J₀","–"],["best","min J","–"],["residual","RMS ∇²u","–"]],
     plot:{x:"seed",ys:["pinn","fd","fine"]},verdicts:[all(rows,v=>v.pinn<v.fd),rows.some(r=>r.values.ratio===null)?null:all(rows,v=>v.ratio>=3.8&&v.ratio<=4.2)],
     checks:[{label:"边界|Boundary",pass:all(rows,v=>v.edge<1e-12),detail:"max Δu < 10⁻¹²"},{label:"残差优化|Residual optimization",pass:all(rows,v=>v.best<v.start),detail:"min J < J₀"}],
     reviews:["无源稳态方程，四边为解析解的边界值。|Source-free steady flow, edges fixed by the analytic solution.","差分为五点格式的离散解析解，低残差不等于误差小。|FD uses the exact discrete five-point solution. Check field errors separately from loss.","均质压力基准不能识别绝对渗透率。|Homogeneous pressure cannot identify absolute permeability.","合成边界扰动没有实测地震约束。|The synthetic boundary has no seismic constraints.","种子只改变初始化，不能代表地质不确定性。|Seeds vary initialization only, not geology."]};
 }
 function run(p,progress=()=>{}){
   if(!Object.hasOwn(models,p.domain))throw Error("domain");
   const clean={domain:p.domain};
   for(const [k,,, ,lo,hi,int] of models[p.domain].fields){
     if(!Number.isFinite(p[k])||p[k]<lo||p[k]>hi||(int&&!Number.isInteger(p[k])))throw Error(k+" outside "+lo+"…"+hi);
     clean[k]=p[k];
   }
   return (p.domain==="bayes"?bayes:pinn)(clean,progress);
 }
 return {models,run};
})();

"use strict";
// A matched 3D survey is one statistical unit. No observations from one arm
// influence the other arm. Both use the same prior and the same hidden seed.
globalThis.ResearchDiscovery=(()=>{
 const models={discovery:{
   name:"三维盲勘 · 同预算配对实验|3D discovery · matched survey budgets",
   scope:"合成模型。25 × 11 × 18 格，六面封闭，等温单相抽采 45 m³/d，初始压降为零。用 96 个独立于盲测的固定先验样本做低秩高斯更新。D6 免费测压。P 在 s、83、100 测压。J 在 s 测压和测井，取 s、83 的反射系数，并在 D6 测温。两组各花 90 点。温度与饱和度是合成属性，未求解能量和多相输运。|Synthetic 25 × 11 × 18 grid, sealed faces, isothermal single-phase withdrawal at 45 m³/d and zero initial drawdown. Low-rank Gaussian updates use 96 fixed prior models separate from all test seeds. Both get free D6 pressure. P measures pressure at s, 83 and 100. J takes pressure and logs at s, reflectivity at s and 83 and temperature at D6. Each costs 90 credits. Temperature and saturation are synthetic attributes without energy or multiphase transport.",
   law:"φ cₜ ∂Δp/∂t = ∇·[(k/μ)∇Δp] + Q/V    ·    Δp = p₀ − p    ·    Q = 0 outside D6",
   fields:[
     ["seed","首个合成种子|First synthetic seed","",92001,1,99999999,true],
     ["samples","连续配对数|Paired worlds","",3,1,8,true],
     ["site","共用站 s（E6–M6）|Shared site s (E6–M6)","",69,69,77,true]
   ],
   claims:[
     {
       claim:"联合观测降低未观测井压降的平均预测误差|Joint sensing lowers mean held-out drawdown error",
       basis:"Rₚ = √mean((Δp̂ − Δp)²) · 139 × 3 × 4",
       x:"等成本 P 或 J|Equal-cost P or J",
       y:"共同留井压降 RMSE (kPa)|Common holdout RMSE (kPa)",
       condition:"固定站位及观测噪声模型，成对取相同地质种子。|Matched geological seeds, fixed sites and noise model.",
       counter:"若新增井捕获了压降传播路径，分散测压可能更好。|Distributed pressure data may cover flow paths missed by the logs.",
       design:"剔除 D6、s、83、100。比较 139 站、3 个层位、4 个时刻对无噪声解的逐世界 RMSE，再对配对差 J−P 取均值并检验是否小于 0。|Exclude D6, s, 83 and 100. Compute RMSE vs noiseless solutions over 139 sites, three depths and four times per world. Test mean paired J−P < 0."
     },{
       claim:"每当后验不确定性下降，渗透率误差也下降|Lower posterior uncertainty always reduces permeability error",
       basis:"U = √mean(σ²log₁₀k)  ·  Rₖ = √mean((log₁₀ k̂ − log₁₀ k)²)",
       x:"联合组与测压组的 U 差|Difference in U between J and P",
       y:"全域 Rₖ · log₁₀(k/mD)|Full-grid Rₖ · log₁₀(k/mD)",
       condition:"仅检查 Uⱼ < Uₚ 的配对。|Only pairs with Uⱼ < Uₚ are eligible.",
       counter:"低秩先验可能产生伪相关，让后验过度自信。|Spurious correlations in a low-rank prior can yield overconfidence.",
       design:"比较全部 4,950 个单元的点估计与合成真值。任一入选种子 Rₖⱼ ≥ Rₖₚ 即为反例。|Compare all 4,950 cell estimates to synthetic truth. Any eligible seed with Rₖⱼ ≥ Rₖₚ is a counterexample."
     },{
       claim:"联合观测降低全域平均温度重建误差|Joint sensing lowers mean temperature reconstruction error",
       basis:"Rₜ = √mean((T̂ − T)²)",
       x:"等成本 P 或 J|Equal-cost P or J",
       y:"温度 RMSE (°C)|Temperature RMSE (°C)",
       condition:"温度重建限于同一合成地质生成器。|Temperature reconstruction within this synthetic generator.",
       counter:"局部热异常不一定被两口温度井覆盖。|Two temperature logs may miss a localized anomaly.",
       design:"逐世界在全网格计算 Rₜ，包括采样列。检验平均配对差 J−P 是否小于 0。|Evaluate full-grid Rₜ per world including logged columns. Test mean paired J−P < 0."
     }
   ],
   refs:[
     ["Groundwater flow discretization","https://pubs.usgs.gov/tm/06/a55/tm6a55.pdf"],
     ["Preconditioned conjugate gradients","https://water.usgs.gov/nrp/gwsoftware/modflow2005/PCG-usgs-wrir_90-4048-second_printing.pdf"],
     ["Reflectivity and impedance","https://www.ahay.org/RSF/book/tccs/aii/paper_html/node2.html"]
   ],
   link:"discovery-3d.html"
 }};
 const columns=[
   ["seed","种子|Seed",""],
   ["pP","P 留井压降 RMSE|P holdout RMSE","kPa"],
   ["pJ","J 留井压降 RMSE|J holdout RMSE","kPa"],
   ["dP","压降误差 J−P|Drawdown error J−P","kPa"],
   ["kP","P 渗透率 RMSE|P permeability RMSE","log₁₀(k/mD)"],
   ["kJ","J 渗透率 RMSE|J permeability RMSE","log₁₀(k/mD)"],
   ["uP","P 后验 U|P posterior U","log₁₀(k/mD)"],
   ["uJ","J 后验 U|J posterior U","log₁₀(k/mD)"],
   ["tP","P 温度 RMSE|P temperature RMSE","°C"],
   ["tJ","J 温度 RMSE|J temperature RMSE","°C"],
   ["swP","P 含水率 RMSE|P water saturation RMSE","log₁₀ Sw"],
   ["swJ","J 含水率 RMSE|J water saturation RMSE","log₁₀ Sw"],
   ["costP","P 费用|P cost","credits"],["costJ","J 费用|J cost","credits"],
   ["sites","共同留井|Common sites",""],
   ["closure","最大体积误差|Peak volume imbalance","m³"],
   ["residual","最大相对残差|Peak relative residual","1"]
 ];
 const avg=a=>a.reduce((s,v)=>s+v,0)/a.length;
 const fmt=x=>x==null?"—":Number(x.toPrecision(5)).toString();
 function requireCheck(ok,message){if(!ok)throw new Error(message)}
 function run(p,progress=()=>{}){
   const {domain,seed,samples,site=69}=p;
   requireCheck(domain==="discovery","Expected discovery model");
   const inputs={seed,samples,site};
   for(const [k,,,,lo,hi] of models.discovery.fields){
     requireCheck(Number.isInteger(inputs[k])&&inputs[k]>=lo&&inputs[k]<=hi,k+" outside "+lo+"…"+hi);
   }
   requireCheck(seed+samples-1<=99999999,"Last discovery seed exceeds 99999999");
   // Delay large dependencies until the worker starts the selected experiment.
   const makeEngine=typeof discoveryEngine==="function"?discoveryEngine:require("./discovery-engine.js");
   const makeVolume=typeof discoveryVolume==="function"?discoveryVolume:require("./discovery-volume.js");
   if(!globalThis.discoveryPrior&&typeof require==="function")require("./discovery-prior.js");
   requireCheck(globalThis.discoveryPrior,"Missing 3D pressure prior");
   const D=makeVolume(makeEngine()),cfg=D.config,q=D.encode;
   const designs={
     P:[site,83,100].map(s=>q(s,"pressure")),
     J:["reflection","sand","phi","temp","resistivity","pressure"].map(k=>q(site,k)).concat(q(83,"reflection"),q(cfg.origin,"temp"))
   };
   const excluded=new Set([cfg.origin,...Object.values(designs).flat().map(k=>D.decode(k).site)]);
   const held=Array.from({length:cfg.ny*cfg.stations},(_,i)=>i).filter(i=>!excluded.has(i));
   requireCheck(held.length===139&&Object.values(designs).every(a=>D.validateActions(a)===90),"Unmatched survey plans");
   const lib=D.prior(globalThis.discoveryPrior),total=1+samples*2;
   progress(1,total);
   function evaluate(id,arm){
     const g=D.experiment(id,lib);
     for(const action of designs[arm])g.collect(action);
     g.reveal(2487);
     const {budget,result:r,estimate,history}=g.view("pressure",true);
     const blind=held.map(i=>r.wellMSE[i]);
     requireCheck(history.every(o=>excluded.has(o.site))&&blind.every(x=>Number.isFinite(x)&&x>=0),"Holdout overlap or invalid MSE");
     requireCheck(cfg.budget-budget===90,"Survey budget mismatch");
     const subset={p:Math.sqrt(avg(blind)),k:r.after,u:Math.sqrt(estimate.variance),t:r.quality.temperatureRMSE,sw:r.quality.logSwRMSE,cost:cfg.budget-budget};
     requireCheck(Object.values(subset).every(Number.isFinite),"Nonfinite survey score");
     requireCheck(r.log.length===cfg.times.at(-1)/cfg.step&&r.snapshots.length===cfg.times.length,"Missing pressure steps");
     // Cross-check FV storage independently from the snapshots (kPa to Pa).
     let closure=Math.max(...r.log.map(a=>Math.abs(a.closure)));
     r.snapshots.forEach((field,j)=>{
       const storage=field.reduce((s,dp,i)=>s+dp*1000*r.geology.phi[i]*1.4e-9*cfg.dx*cfg.dy*cfg.dz,0);
       closure=Math.max(closure,Math.abs(storage-cfg.rate*cfg.times[j]/24));
     });
     const residual=Math.max(...r.log.map(a=>a.relativeResidual));
     requireCheck(Number.isFinite(closure)&&Number.isFinite(residual),"Nonfinite physical diagnostic");
     const shared=history.filter(a=>a.type==="pressure"&&[cfg.origin,site].includes(a.site)).map(a=>a.data);
     return {subset,closure,residual,shared};
   }
   const rows=[];
   for(let j=0;j<samples;j++){
     const id=seed+j,values=Object.fromEntries(columns.map(([k])=>[k,null]));
     values.seed=id;
     const row={id:"3D-"+id,params:{domain,seed:id,site,P:designs.P.join(";"),J:designs.J.join(";"),version:cfg.version},values};
     const errors=[],pair={};
     for(const arm of ["P","J"]){
       try{
         pair[arm]=evaluate(id,arm);
         for(const [k,v] of Object.entries(pair[arm].subset))values[k+arm]=v;
       }catch(e){errors.push(arm+" · "+String(e.message||e))}
       progress(2+2*j+Number(arm==="J"),total);
     }
     if(pair.P&&pair.J){
       values.sites=held.length;
       values.closure=Math.max(pair.P.closure,pair.J.closure);
       values.residual=Math.max(pair.P.residual,pair.J.residual);
       if(pair.P.shared.length!==2||JSON.stringify(pair.P.shared)!==JSON.stringify(pair.J.shared))errors.push("Shared pressure observations differ");
       if(values.closure>1e-5)errors.push("Volume imbalance > 1e-5 m³");
       if(values.residual>cfg.tolerance)errors.push("PCG residual > "+cfg.tolerance);
       if(!errors.length)values.dP=values.pJ-values.pP;
     }
     if(errors.length)row.error=errors.join(" / ");
     rows.push(row);
   }
   const complete=rows.every(r=>!r.error);
   const stats=rows.filter(r=>!r.error).map(r=>r.values);
   // Do not silently drop a failed arm from paired means or replace it with zero.
   const meanDelta=k=>complete?avg(stats.map(v=>v[k+"J"]-v[k+"P"])):null;
   const dp=meanDelta("p"),dt=meanDelta("t"),dk=meanDelta("k");
   const eligible=stats.filter(v=>v.uJ<v.uP),counter=eligible.filter(v=>v.kJ>=v.kP);
   const se=complete&&samples>1?Math.sqrt(stats.reduce((s,v)=>s+(v.dP-dp)**2,0)/(samples*(samples-1))):null;
   const check=(label,test,detail)=>({label,pass:rows.some(r=>test(r.values)===false)?false:complete?true:null,detail});
   const bound=(k,limit)=>v=>v[k]===null?null:v[k]<=limit;
   const peak=k=>fmt(complete?Math.max(...stats.map(a=>a[k])):null);
   const checks=[
     check("等费用|Matched costs",v=>v.costP==null||v.costJ==null?null:v.costP===90&&v.costJ===90,"P = J = 90"),
     check("共同留井与共享压力记录|Holdout and paired pressure",v=>v.sites==null?null:v.sites===139,"139 × 3 × 4 = 1668"),
     check("封闭体积守恒|Closed volume balance",bound("closure",1e-5),"max = "+peak("closure")+" m³ · limit 1e−5"),
     check("共轭梯度收敛|PCG convergence",bound("residual",cfg.tolerance),"max = "+peak("residual")+" · limit "+cfg.tolerance)
   ];
   const verdicts=[dp===null?null:dp<0,counter.length?false:complete&&eligible.length?true:null,dt===null?null:dt<0];
   const examples=counter.map(v=>v.seed).join(", ")||"—";
   const reviews=[
     "体积误差峰值 "+peak("closure")+" m³。核对压降的 kPa→Pa 换算和累计采出体积。|Peak volume mismatch "+peak("closure")+" m³. Check kPa to Pa and cumulative withdrawal.",
     "最大相对残差 "+peak("residual")+"。时间步 1 h，未验证近井网格收敛，应加密网格。|Peak relative residual "+peak("residual")+". Hourly stepping does not establish near-well grid convergence. Refine the grid.",
     "平均压降 RMSE 差 J−P 为 "+fmt(dp)+" kPa，渗透率误差差值 "+fmt(dk)+" dex。换井位再核验。|Mean J−P drawdown RMSE difference "+fmt(dp)+" kPa, log-permeability difference "+fmt(dk)+" dex. Repeat at other sites.",
     "温度 RMSE 差 J−P 为 "+fmt(dt)+" °C。反射仅约束相对阻抗，不能唯一确定渗透率。|Temperature RMSE difference J−P "+fmt(dt)+" °C. Reflectivity constrains relative impedance but cannot uniquely determine permeability.",
     "有效配对 "+stats.length+"/"+samples+"。压降差配对标准误 "+fmt(se)+" kPa。低 U 却未降低误差的种子 "+examples+"。勿把站位当独立重复。|Valid pairs "+stats.length+"/"+samples+". Paired drawdown SE "+fmt(se)+" kPa. Seeds with lower U but no error reduction "+examples+". Sites are not independent replicates."
   ];
   return {columns,rows,checks,verdicts,plot:{x:"seed",ys:["kP","kJ"]},reviews};
 }
 return {models,run};
})();

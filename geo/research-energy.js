"use strict";
// Descriptors also run in the UI. Numerical libraries are loaded only in the worker.
globalThis.ResearchEnergy=(()=>{
 const refs=[
   ["Porous Flow Tutorial · Adding solid mechanics","https://mooseframework.inl.gov/falcon/modules/porous_flow/tutorial_04.html"],
   ["Numerical diffusion · Heat and tracer advection","https://mooseframework.inl.gov/releases/moose/2024-11-11/modules/porous_flow/numerical_diffusion.html"]
 ];
 // Base grids are capped so 2N and 2M remain inside the parent lab's input bounds.
 const fields=[
   ["n","每边网格 N|Cells per edge N","–",8,6,8,true],
   ["m","时间步数 M|Steps M","–",16,8,36,true],
   ["years","开发时长|Duration","yr",12,.1,35,false],
   ["k","基质渗透率|Matrix permeability","mD",100,5,600,false],
   ["ratio","透镜体渗透率比|Lens contrast","–",.18,.05,5,false],
   ["phi","孔隙度|Porosity","–",.18,.02,.5,false],
   ["p0","西侧压力|West pressure","MPa",24,2,60,false],
   ["p1","东侧压力|East pressure","MPa",21,1,50,false],
   ["Ti","初始温度|Initial temperature","°C",150,40,250,false],
   ["Tin","入口温度|Inlet temperature","°C",50,5,180,false]
 ];
 const law="∇·v = 0, v = −k∇p/μ, C∂ₜT + ∇·(Cw vT − λ∇T) = 0, ∇·σ = 0, kⁿ⁺¹ = k₀ exp(γ tr εⁿ)";
 const scope="二维合成实验，400 × 280 × 15 m。东西定压，西侧定温，东侧零导热通量，南北封闭绝热，周边位移固定。单相稳态达西、隐式迎风热输运、平面应变线弹性，渗透率按上一步应变更新。固定物性，未解相变。|Synthetic 2D section, 400 × 280 × 15 m. Fixed west/east pressures and west temperature, no east conduction, sealed insulated sides and fixed rim displacement. Steady single-phase Darcy flow, implicit upwind heat transport and plane-strain linear elasticity. Lagged permeability feedback. Constant fluid properties, no phase changes.";
 const refinements="分别使用原网格、每边网格数加倍、时间步数加倍。|Compare base, doubled cells per edge and doubled time steps independently.";
 const models={
   geothermal:{
     name:"地热 · 热流固反馈|Geothermal · THM feedback",scope,law,refs,link:"geosphere.html#thm",
     fields:[...fields,["gamma","反馈上限 γ|Feedback ceiling γ","–",120,1,350,false]],
     claims:[
       {claim:"增强应变反馈会提高末期出口温度|Stronger strain feedback increases final outlet temperature",
        basis:"kⁿ⁺¹ = k₀ exp(γ tr εⁿ)",x:"γ",y:"Tout / °C",condition:refinements,
        counter:"局部膨胀也可能提高流度，使冷水更早到达。|Local dilation can raise mobility and advance the cold front.",
        design:"从零到上限取五点，三组中每相邻两点温升均须超过 10⁻⁶ K。|Sweep five levels from zero to the ceiling. Each adjacent rise must exceed 10⁻⁶ K on all three resolutions."},
       {claim:"反馈温差信号超过离散变化|Feedback signal exceeds refinement shifts",
        basis:"ΔTγ = T(γmax) − T(0)",x:"γ, N, M",y:"ΔTout / K",condition:refinements,
        counter:"迎风格式的数值扩散或透镜边界重采样可能主导变化。|Upwind diffusion or lens resampling can dominate the response.",
        design:"基准网格反馈温差的绝对值须大于最大反馈下两种独立加密带来的最大温差绝对值。|Compare the absolute base-grid response to the larger absolute refinement shift at maximum feedback."}
     ]
   },
   ccus:{
     name:"地热与 CCUS · 溶解示踪|Geothermal & CCUS · dissolved tracer",
     scope:scope.split("|")[0]+" CO₂ 初始增量为零，沿同一面通量单向输运。忽略浮力、弥散、化学反应及溶解度限制。库存不代表永久封存量。|"+scope.split("|")[1]+" Initially zero excess CO₂ is transported one way by the same face fluxes. No buoyancy, dispersion, reactions or solubility limits. Inventory does not imply permanent storage.",
     law:law+", φ∂ₜc + ∇·(vc) = 0, M = ΣφcᵢVᵢ",refs,link:"geosphere.html#carbon",
     fields:[...fields,["gamma","应变反馈 γ|Strain feedback γ","–",120,0,350,false],
       ["cin","入口浓度上限|Inlet concentration ceiling","kg/m³",4,.5,15,false]],
     claims:[
       {claim:"溶解示踪剂库存与入口浓度成正比|Inventory scales with inlet concentration",
        basis:"φ∂ₜc + ∇·(vc) = 0",x:"Cin / kg·m⁻³",y:"M / t",condition:refinements,
        counter:"若溶质改变密度或触发非线性反应，线性关系可失效。|Density feedback or nonlinear reactions can break proportionality.",
        design:"取入口上限的 20% 至 100% 共五点，同一离散下 M/Cin 相对首点偏差不超过 10⁻⁸。|Sweep 20% through 100% of the ceiling in five levels. Within each resolution require M/Cin relative drift ≤ 10⁻⁸ from the first level."},
       {claim:"入口浓度不影响累计取热|Concentration leaves cumulative heat unchanged",
        basis:"E = ∫ Cw Qout (Tout − Tin) dt",x:"Cin / kg·m⁻³",y:"E / GWh",
        condition:"示踪剂不反馈流体物性。|No tracer feedback on fluid properties.",
        counter:"若溶液黏度随浓度变化，同一压差下流量可变。|Concentration-dependent viscosity can alter the flow at fixed pressure drop.",
        design:"每种离散内检查五点累计取热相对首点偏差是否 ≤ 10⁻⁸。|Check whether cumulative heat relative drift stays ≤ 10⁻⁸ within each resolution."},
       {claim:"研究期内几乎没有示踪剂采出|Negligible tracer production during the study",
        basis:"Min − Mout = ΔM",x:"Cin, N, M",y:"Mout / Min",
        condition:"仅检验本期边界通量。|Test only the simulated boundary fluxes.",
        counter:"快速通道或数值扩散可导致提前突破。|A fast path or numerical diffusion can advance breakthrough.",
        design:"所有试验的累计采出比须 ≤ 10⁻⁶。该阈值仅为本研究假设。|Require all produced fractions ≤ 10⁻⁶. This is a study-specific criterion."}
     ]
   }
 };
 const levels=["base","grid","time"],count=5;
 const maxAbs=a=>Math.max(...a.map(Math.abs));
 function columns(tracer){
   const names=["基准|Base","空间加密|2N","时间加密|2M"];
   const unit=tracer?"t":"°C",key=tracer?"M":"Tout";
   return [
     tracer?["cin","入口浓度|Inlet concentration","kg/m³"]:["gamma","应变反馈|Strain feedback","–"],
     ...levels.map((id,i)=>[id,names[i].split("|").map(s=>key+" · "+s).join("|"),unit]),
     ["n","每边网格|Cells per edge","–"],["m","时间步数|Time steps","–"],
     ["T","出口温度|Outlet temperature","°C"],["Q","末期流量|Final flow","m³/d"],
     ["E","累计取热|Heat extracted","GWh"],["U","峰值位移|Peak displacement","mm"],
     ...(tracer?[["Min","注入|Injected","t"],["Mout","采出|Produced","t"],["M","末期库存|Final inventory","t"],
       ["fraction","采出比|Produced fraction","–"],["mass","最大相对质量残差|Max mass residual","–"]]:[]),
     ["energy","累计相对能量残差|Cumulative energy residual","–"],
     ["flow","最大单元流量残差|Max cell imbalance","m³/d"],["mech","力学相对残差|Mechanical residual","–"],
     ["heatError","取热积分相对误差|Heat integral discrepancy","–"]
   ];
 }
 function solve(v,level,tracer){
   const c=tracer?GeoLab.circulate(v,v.n,v.m,1):null;
   const s=tracer?c.state:GeoLab.thm(v,v.n,v.m,false);
   const {check}=Eng;
   const [year,T,Q,,E]=s.last;
   check(Math.abs(year-v.years)<1e-9,"Time horizon / 时间终点");
   // Independent conversion from m³/day, J/(m³ K) and days to GWh.
   let integral=0;
   for(const [j,row] of s.rows.entries()){
     const [,temp,q]=row;
     check(row.every(Number.isFinite)&&q>0,"Flow or state / 流量或状态 · "+j);
     check(temp>=v.Tin-1e-5&&temp<=v.Ti+1e-5,"Temperature bounds / 温度越界 · "+j);
     if(j)integral+=GeoLab.constants.water*(temp-v.Tin)*q*v.years*365.25/v.m/3.6e12;
   }
   const values={n:v.n,m:v.m,T,Q,E,U:s.peak*1000,energy:s.energy,flow:s.worstF,mech:s.worstM,
     heatError:Math.abs(integral-E)/Math.max(Math.abs(E),1e-12)};
   if(tracer){
     const [,,Min,Mout,M]=c.last;
     check(c.rows.every(r=>r.every(Number.isFinite))&&Min>0,"Tracer flux / 示踪通量");
     Object.assign(values,{Min,Mout,M,fraction:Mout/Min,mass:c.error});
   }
   check(Object.values(values).every(Number.isFinite),"Nonfinite result / 非有限结果");
   return {...values,[level]:tracer?values.M:T};
 }
 function assess(rows,tracer){
   const checks=[],verdicts=[];
   const ok=rows.filter(r=>!r.error).map(r=>r.values),complete=ok.length===rows.length;
   const fmt=x=>Number.isFinite(x)?String(+x.toPrecision(5)):"—";
   const check=(label,pass,detail,claim=false)=>{
     // Missing data may reject a universal claim with an observed counterexample,
     // but may never provide positive evidence in place of the failed run.
     if(pass===true&&!complete)pass=null;
     checks.push({label,pass,detail});
     if(claim)verdicts.push(pass);
   };
   check("求解完整性|Complete solves",complete,ok.length+" / "+rows.length);
   const threshold=(label,name,limit,unit="",claim=false)=>{
     const peak=ok.length?Math.max(...ok.map(v=>v[name])):null;
     check(label,peak===null?null:peak<=limit,"max = "+fmt(peak)+" / "+limit+" "+unit,claim);
   };
   threshold("单元流量守恒|Cell flux balance","flow",1e-5,"m³/d");
   threshold("热收支闭合|Energy closure","energy",1e-7);
   threshold("热功率单位复核|Heat unit cross-check","heatError",1e-9);
   threshold("固体平衡|Mechanical equilibrium","mech",1e-8);
   const groups=levels.map((_,i)=>rows.slice(i*count,(i+1)*count).map(r=>r.error?null:r.values));
   const [base,grid,time]=groups.map(g=>g.at(-1));
   if(tracer){
     threshold("示踪质量闭合|Tracer mass balance","mass",1e-7);
     for(const [label,metric] of [
       ["库存线性|Linear inventory",v=>v.M/v.cin],
       ["取热不变|Heat invariance",v=>v.E]
     ]){
       const diffs=groups.flatMap(g=>g[0]&&metric(g[0])>0?g.slice(1).filter(Boolean).map(v=>metric(v)/metric(g[0])-1):[]);
       const peak=maxAbs(diffs);
       check(label,peak>1e-8?false:diffs.length===3*(count-1)?true:null,"max Δrel = "+fmt(peak)+" / 1e−8",true);
     }
     threshold("几乎无采出|Negligible production","fraction",1e-6,"",true);
   }else{
     const d=groups.flatMap(g=>g.slice(1).map((v,i)=>v&&g[i]?v.T-g[i].T:null).filter(v=>v!==null));
     const min=d.length?Math.min(...d):null;
     check("出口温度单调性|Monotonic outlet temperature",min===null?null:min>1e-6,"min ΔT = "+fmt(min)+" K / 1e−6 K",true);
     const zero=groups[0][0];
     const effect=base&&zero?Math.abs(base.T-zero.T):null;
     const shift=base&&grid&&time?maxAbs([grid.T-base.T,time.T-base.T]):null;
     check("反馈信号超过离散变化|Signal exceeds refinement shifts",effect===null||shift===null?null:effect>shift,
       "ΔTγ = "+fmt(effect)+" K · ΔTref = "+fmt(shift)+" K",true);
   }
   const unit=tracer?" t":" K",k=tracer?"M":"T";
   const delta=v=>base&&v?fmt(v[k]-base[k])+unit:"—";
   const reviews=[
     tracer?"库存变化必须等于注入减采出。反应会引入额外收支项。|Inventory change must equal inflow minus production. Reactions add balance terms.":"逐步核查热收支，累计取热由日流量与出口温差独立积分复核。|Check stepwise energy balances and separately integrate heat using daily flow and outlet temperature.",
     "Δ"+k+"(2N) = "+delta(grid)+" · Δ"+k+"(2M) = "+delta(time)+". 两级加密不足以确定收敛阶。|Δ"+k+"(2N) = "+delta(grid)+" · Δ"+k+"(2M) = "+delta(time)+". Two resolutions cannot determine convergence order.",
     tracer?"溶解示踪剂无相态约束。独立检验溶解度和泄漏通道后才可讨论封存。|Dissolved tracer has no phase constraints. Evaluate solubility and leakage separately.":"定压边界允许流量变化。改为定流量边界可检验反馈方向是否改变。|Fixed pressures permit changing flow. Test fixed-rate boundaries for a reversal.",
     "透镜体边缘随剖分移动。用独立几何或地震约束检验通道连通性。|Lens edges move with mesh resolution. Constrain connectivity with independent geometry or seismic data.",
     "同一物理场的离散对照不构成独立抽样，不能估计置信区间。|Resolution comparisons on one field are not independent samples and cannot estimate confidence intervals."
   ];
   return {checks,verdicts,reviews};
 }
 function run(p,progress=()=>{}){
   if(!p||!Object.hasOwn(models,p.domain))throw Error("Domain / 模型");
   const desc=models[p.domain],tracer=p.domain==="ccus",id=tracer?"carbon":"thm";
   const key=tracer?"cin":"gamma",cols=columns(tracer),rows=[];
   for(const [field,label,,fallback,min,max,integer] of desc.fields){
     if(!Number.isFinite(p[field])||p[field]<min||p[field]>max||(integer&&!Number.isInteger(p[field])))
       throw RangeError(label+" ∈ ["+min+", "+max+"]");
   }
   const base=Eng.validate(id,p);
   for(const level of levels)for(let i=0;i<count;i++){
     const x=tracer?p.cin*((i+1)/count):p.gamma*(i/(count-1));
     const params={...base,[key]:x,n:base.n*(level==="grid"?2:1),m:base.m*(level==="time"?2:1)};
     const values=Object.fromEntries(cols.map(([k])=>[k,null]));
     Object.assign(values,{[key]:x,n:params.n,m:params.m});
     const row={id:level+"-"+(i+1),params,values};
     try{
       Eng.validate(id,params);
       Object.assign(values,solve(params,level,tracer));
     }catch(e){row.error=String(e.message||e)}
     rows.push(row);progress(rows.length,levels.length*count);
   }
   return {columns:cols,rows,...assess(rows,tracer),plot:{x:key,ys:levels}};
 }
 return {models,run};
})();

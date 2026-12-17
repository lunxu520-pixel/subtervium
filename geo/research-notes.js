"use strict";
globalThis.ResearchNotes=(()=>{
 const training={
   flow:"reservoir pressure pressure permeability porosity darcy aquifer hydraulic mobility well drawdown storage fluid oil groundwater diffusion oilfield pore pressure head seepage 储层压力 地下水 渗流 渗透率 导流 压力扩散 油藏 井底压力 流体 孔隙 压降 水力 储存",
   heat:"geothermal reservoir thermal heat temperature conduction cooling conductivity heating geothermal diffusivity hot rock thermal capacity diffusion thermal energy temperature 地热热储 温度 热量 热能 热流 冷却 导热系数 热传导 热扩散 热容量 地温 热突破"
 };
 const features=s=>s.toLowerCase().match(/[a-z]+|[\u3400-\u9fff]/g)||[];
 // Two-class multinomial Naive Bayes with Laplace smoothing, no remote inference.
 function classify(q){
   const corpus=Object.values(training).map(features),vocab=new Set(corpus.flat());
   const words=features(q).filter(w=>vocab.has(w));
   const score=corpus.map(a=>sum(words.map(w=>Math.log((1+a.filter(v=>v===w).length)/(a.length+vocab.size)))));
   const focus=/capacity|storage|compressib|容量|热容|储存|压缩/i.test(q)?1:/length|distance|spacing|距离|井距|厚度|长度/i.test(q)?2:/inverse|identif|ratio|反演|辨识|唯一/i.test(q)?3:0;
   return {domain:!words.length||Math.abs(score[0]-score[1])<.3?null:score[0]>score[1]?"flow":"heat",focus,words:[...new Set(words)]};
 }
 const sum=a=>a.reduce((s,x)=>s+x,0);
 const fmt=x=>x==null||!Number.isFinite(x)?"—":x===0?"0":Math.abs(x)>=1e5||Math.abs(x)<.001?x.toExponential(4):String(+x.toPrecision(5));
 const refs=[
 ["Langtangen & Linge · Diffusion Equations (2017)","https://doi.org/10.1007/978-3-319-55456-3_3"],
 ["Saltelli et al. · Variance based sensitivity analysis of model output (2010)","https://publications.jrc.ec.europa.eu/repository/handle/JRC52955"],
 ["Groundwater Storage in Confined Aquifers","https://gw-project.org/wp-content/uploads/download-manager-files/groundwater-storage-in-confined-aquifers.pdf"]
 ];
 function content(record,en){
   const t=(a,b)=>en?b:a,{p,stats:s}=record,heat=p.domain==="heat",unit=heat?"K":"Pa";
   const law="S ∂u/∂t = B ∂²u/∂x²  ·  D = B/S  ·  Fo = Dt/L²";
   const exact="Y(t) = A exp(−π² Fo)";
   const scope=t("均质一维介质，常系数，无源，固定两端值。初值为两端连线加 A sin(πx/L)。Y 为中点相对连线的扰动。","Uniform 1D medium, constant coefficients, no sources, fixed endpoints. Initial state is the linear baseline plus A sin(πx/L). Y is midpoint excess over that baseline.");
   const meanings=heat?t("u 为绝对温度，B 为热导率，S 为体积热容。无热对流或相变。","u is absolute temperature, B thermal conductivity and S volumetric heat capacity. No advection or phase change."):
     t("u 为绝对压力。B = ρk/μ，S = ρφcₜ。微可压缩单相，忽略重力。B 不是直接输入的渗透率。","u is absolute pressure. B = ρk/μ, S = ρφcₜ. Slightly compressible single phase, no gravity. B is mass mobility, not permeability.");
   const claims=[
     [t("提高传输系数会降低残余扰动","Greater transport reduces the residual"),"B","∂Y/∂B = −π²tY/(SL²)",t("非线性导流或内源","Nonlinear transport or internal sources")],
     [t("储存能力增大会延缓衰减","Greater storage delays decay"),"S","∂Y/∂S = π²Fo Y/S",t("储存与传输系数一起改变","Transport changes with storage")],
     [t("更长的介质保留更多扰动","A longer domain retains more excess"),"L","∂Y/∂L = 2π²Fo Y/L",t("若同步放大时间至 L² 比例，差异消失","Scaling time with L² cancels the effect")],
     [t("仅凭衰减不能分别辨识 B 与 S","Decay alone cannot identify B and S separately"),"B, S","D(2B,2S) = D(B,S)",t("边界通量额外约束 B","Boundary flux can separately constrain B")]
   ];
   const hypotheses=claims.map(([claim,x,basis,counter],i)=>({
     id:"H"+(i+1),claim,basis,law,x,y:"Y / "+unit,
     condition:scope+(i<3?" A > 0, t > 0.":""),
     counter,design:i<3?t("固定其余变量，在 ±"+fmt(100*p.spread)+"% 内取五点检查严格单调性。","Hold others fixed. Test strict monotonicity at five levels spanning ±"+fmt(100*p.spread)+"%."):
      t("将 B 与 S 同时加倍，与基准解比较。","Double B and S together and compare against baseline."),
     verdict:!s?"":i<3&&p.A===0?t("超出条件","Out of scope"):s.tests[i]===null?t("证据不足","Insufficient evidence"):s.tests[i]?t("本组未证伪","Not falsified here"):t("未通过数值判据","Numerical criterion failed")
   }));
   const methods=[
     scope,meanings,law,exact,
     t("空间二阶中心差分，时间 θ 法。BE 为后向欧拉，CN 为梯形格式，FE 为显式欧拉，r = DΔt/Δx²。网格组固定 CN 512 步，对照连续解析解。时间组固定 32 格，BE 对照半离散精确解。","Second-order centered space, θ time stepping. BE backward Euler, CN trapezoidal, FE forward Euler, r = DΔt/Δx². Grid study uses CN with 512 steps vs continuum. Time study uses BE on 32 cells vs exact semi-discrete decay."),
     t("判据为单步变化超过 10⁻¹⁰ max(1,A)，等比试验容差 10⁻⁹ max(1,Y)。残差为累计净流出与储量变化之和除以初始扰动储量，每步检查。Fo 超出 [0.001,1]、热峰上界 >650 K 或压力峰上界 >100 MPa 标记复核，仅为示例范围。","Monotonic increments must exceed 10⁻¹⁰ max(1,A). Scaling tolerance 10⁻⁹ max(1,Y). Closure checks cumulative outward flux plus storage change relative to initial excess at every step. Review flags for Fo outside [0.001,1], upper bounds above 650 K or 100 MPa are illustrative."),
     t("独立均匀分布，B、S、L 各在基准值 ±","Independent uniforms for B, S, L within ±")+fmt(p.spread*100)+t("%。局部弹性取 ±1% 中心差分。两组随机矩阵各 N 行，总效应采用 Jansen 估计，逐列替换，有限样本可超过 1。","% of baseline. Local elasticities use ±1% central differences. Two N-row matrices, Jansen total effects via one-column swaps. Finite estimates may exceed 1."),
     "STᵢ = mean[(Y(A) − Y(A_Bⁱ))²] / (2 Var(Y))"
   ];
   const reviews=s?[
     [t("理论物理","Theoretical physics"),t("量纲","Dimensions")+" B/S → m²/s · "+(heat?t("能量","Energy"):t("质量","Mass"))+" εmax = "+fmt(s.peak),
      t("若加入源项，当前收支式即失效。单独积分源项再核算。","A source invalidates this balance. Integrate it separately before checking closure.")],
     [t("数值计算","Numerics"),t("末级网格阶 / 时间阶","Last grid / time order")+" = "+fmt(s.grid.at(-1))+" / "+fmt(s.time.at(-1))+" · "+s.failed+t(" 例未完成"," incomplete"),
      t("阶数偏离 2 和 1 时，分离时间误差与舍入误差，检查 FE 的 r ≤ 0.5。","If orders depart from 2 and 1, separate temporal and roundoff errors. Check FE r ≤ 0.5.")],
     [t("石油工程","Petroleum engineering"),"Fo = "+fmt(record.rows[0]?.result?.Fo)+" · "+t("范围提示 ","Range flags ")+s.extra,
      heat?t("有注采流动时纯热传导会漏掉携热。比较含对流的地热模型。","Injection adds heat advection. Compare with an advective geothermal model."):t("线性压扩散不能表达两相流。改变流度和边界压力复算。","Linear pressure diffusion excludes two-phase flow. Vary mobility and terminal pressure.")],
     [t("地球物理","Geophysics"),"H4 · "+hypotheses[3].verdict,
      t("只有一个衰减模态，内部观测无法单独辨识储存量。增加通量或独立岩心约束。","One decay mode cannot isolate storage. Add flux or independent core measurements.")],
     [t("统计学","Statistics"),"N = "+p.samples+" · ST = "+(s.global?.map(fmt).join(" / ")||"—"),
      t("固定先验不代表现场分布。更换种子、扩大样本，并检查输入相关性。无完整样本或方差为零时不估计总效应。","Chosen priors need not match field distributions. Change seeds, increase N and check input correlations. Total effects require complete data and nonzero variance.")]
   ]:[];
   return {hypotheses,methods,reviews,unit};
 }
 const network=[
   ["渗流 ↔ 热传导","Flow ↔ conduction","S uₜ = B ∇²u","扩散时间由 L²S/B 决定。对流会改变对应关系。","Diffusion time scales with L²S/B. Advection breaks the mapping.","geosphere.html#heat"],
   ["地震波 ↔ 振动","Seismic waves ↔ vibration","ρ uₜₜ = G ∇²u → q″ + ω²q = 0","分离空间模态得到振子。非均质会耦合模态。","Mode separation produces oscillators. Heterogeneity can couple modes.","geosphere.html#seismic"],
   ["岩石变形 ↔ 固体力学","Rock deformation ↔ solids","∇·σ + f = 0, σ = C:ε","可复用弹性平衡方程，破裂需新本构。","Elastic equilibrium transfers. Fracture requires new constitutive laws.","geosphere.html#rock"],
   ["储层反演 ↔ 统计估计","Reservoir inversion ↔ inference","p(m|d) ∝ p(d|m)p(m)","用似然与先验检查非唯一性。","Inspect likelihood and prior for non-uniqueness.","discovery-3d.html"],
   ["工程风险 ↔ 概率","Engineering risk ↔ probability","P(g < 0) = E[𝟙(g < 0)]","失效频率取决于输入分布和失效定义。","Failure frequency depends on distributions and limit states.","discovery-decision.html"],
   ["开发决策 ↔ 最优控制","Development ↔ control","max Σ R(xₜ,aₜ), xₜ₊₁ = F(xₜ,aₜ)","注采是控制变量。候选方案对比不保证全局最优。","Injection and production are controls. Comparing candidates cannot prove optimality.","discovery-flood.html"]
 ];
 return {fmt,classify,content,network,refs};
})();

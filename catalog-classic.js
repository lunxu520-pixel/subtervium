"use strict";

// Each entry uses canonical engineering units at its API boundary. Intermediate
// calculations use Pa, m, s and kg. Unit conversion for presentation is shared.
globalThis.classicTools = (() => {
  const day=86400, md=9.869233e-16;
  const piUnit=["m³/d/MPa","bbl/d/psi",6.28981077/145.0377377,0];
  const gasVol=["Sm³","scf",35.31466672,0];
  const fvfGas=["rm³/Sm³","rb/scf",6.28981077/35.31466672,0];
  const area=d=>Math.PI*d*d/4;
  const lit=(zh,en)=>[zh,en];
  const material=["Material balance equations","https://www.ipt.ntnu.no/~kleppe/TPG4150/matbal.pdf"];
  const production=["Economides et al. · Petroleum Production Systems","https://eu.pearson.com/petroleum-production-systems/9780137033256"];
  const corey=["Brooks & Corey · Hydraulic properties of porous media","https://hdl.handle.net/10217/61288"];
  const flood=["Welge · A simplified method for computing oil recovery","https://doi.org/10.2118/124-G"];
  const arpsRef=["Arps · Analysis of Decline Curves","https://doi.org/10.2118/945228-G"];
  const tools=[];
  const group="reservoir";
  // The first three positions in an input or output are its key and bilingual labels.
  function spec(id,title,description,formula,assumptions,reference,inputs,outputs,calc,extra={}) {
    tools.push({id,group,title,description,formula,assumptions,references:[reference],inputs,outputs,calc,...extra});
  }
  function series(x,y,start,end,fn) {
    const points=Array.from({length:41},(_,i)=>{ const t=start+(end-start)*i/40;return [t,fn(t)]; });
    return {x,y,points};
  }
  const pressure=["dp","压差","Pressure drop","MPa",1,0,100];
  const visc=["mu","动力黏度","Dynamic viscosity","mPaS",2,.01,1000];
  const perm=["k","绝对渗透率","Absolute permeability","mD",100,.001,50000];
  const flowing=["pw","井底流动绝压","Flowing bottomhole pressure","MPa",10,0,200];
  const qOut=["q","体积流量","Volumetric rate","m3d"];
  const rateOut=["q","地面产油量","Stock-tank oil rate","m3d"];
  const prBounds=v=>v.pw>v.pr?lit("井底流压须不高于地层压力。","Bottomhole pressure must not exceed reservoir pressure."):null;
  const lateral=lit("水平、一维、单相不可压缩牛顿流体；截面和岩石性质恒定。","Horizontal one-dimensional flow of an incompressible Newtonian fluid through uniform rock.");
  spec("core-porosity",lit("岩心孔隙度","Core porosity"),lit("用总体积和骨架体积复算孔隙体积与孔隙度。","Infer pore volume and porosity from bulk and grain volumes."),
    "Vp = Vb − Vg; φ = Vp/Vb",lit("干岩心，两个体积须在一致测量条件下取得。","Dry core; measure both volumes under consistent conditions."),production,
    [["bulk","岩心总体积","Bulk volume",["cm³","in³",.0610237441,0],100,.001,1e6],["grain","颗粒体积","Grain volume",["cm³","in³",.0610237441,0],80,0,1e6]],
    [["pv","孔隙体积","Pore volume",["cm³","in³",.0610237441,0]],["phi","孔隙度","Porosity","pct"]],
    v=>({pv:v.bulk-v.grain,phi:100*(1-v.grain/v.bulk)}),{validate:v=>v.grain>v.bulk?lit("颗粒体积超过总体积。","Grain volume exceeds bulk volume."):null});
  spec("core-permeability",lit("液测岩心渗透率","Liquid core permeability"),lit("根据实验室稳态流量反求岩心绝对渗透率。","Invert a steady liquid-flow core test for absolute permeability."),
    "k = μQL/(AΔp)",lateral,production,
    [["flow","实测体积流量","Measured flow",["mL/min","in³/min",.0610237441,0],1,0,1e4],["length","岩心长度","Core length","mm",50,.1,1000],["diam","岩心直径","Core diameter","mm",25,.1,200],visc,["dp","两端压差","Core pressure drop","kPa",100,.001,1e5]],
    [["k","渗透率","Permeability","mD"]],v=>({k:v.mu*.001*v.flow*1e-6/60*(v.length/1000)/(area(v.diam/1000)*v.dp*1000*md)}));
  spec("linear-darcy",lit("线性达西渗流","Linear Darcy flow"),lit("预测均质岩层的稳态液体流量。","Predict steady liquid flow through a homogeneous rock slab."),"Q = k A Δp/(μ L)",lateral,production,
    [pressure,perm,["a","流通面积","Flow area","m2",10,.001,1e6],["length","流动距离","Flow length","m",5,.001,1e5],visc],[qOut],
    v=>({q:v.k*md*v.a*v.dp*1e6/(v.mu*.001*v.length)*day}));
  spec("oil-in-place",lit("容积法原油地质储量","Volumetric oil initially in place"),lit("将地层含油孔隙体积折算为地面原始油量。","Convert oil-filled pore space to initial stock-tank volume."),
    "N = A h φ (1 − Swi)/Boi",lit("输入净厚度，均质参数代表面积加权平均；输出为地质油量。","Use net pay and representative areal properties. Output is oil in place before recovery."),material,
    [["a","含油面积","Oil-bearing area","km2",5,.001,1e5],["h","净厚度","Net pay","m",20,.01,1000],["phi","孔隙度","Porosity","pct",20,0,100],["sw","初始含水饱和度","Initial water saturation","pct",25,0,100],["bo","原油体积系数","Initial oil FVF","one",1.2,.5,5]],
    [["n","地面原始油量","Stock-tank oil in place","m3"]],v=>({n:v.a*1e6*v.h*v.phi/100*(1-v.sw/100)/v.bo}));
  spec("gas-material-balance",lit("封闭气藏物质平衡","Closed gas reservoir material balance"),lit("由两次平均地层压力及累计产气量反推原始气量。","Estimate original gas in place from two average pressures and cumulative gas produced."),
    "G = Gp/[1 − (p/z)/(pi/zi)]",lit("定容、等温、无水侵和注气。早期压降很小时反演尤其敏感。标准气体积须基于相同标准条件。","Volumetric isothermal depletion without water influx or injection. Small early pressure declines amplify errors. Use one standard gas-volume basis."),material,
    [["pi","初始绝对压力","Initial absolute pressure","MPa",30,.01,200],["zi","初始压缩因子","Initial Z","one",.9,.1,2],["p","当前绝对压力","Current absolute pressure","MPa",20,.01,200],["z","当前压缩因子","Current Z","one",.85,.1,2],["gp","累计产气量","Cumulative standard gas produced",gasVol,1e8,1,1e13]],
    [["g","原始标准气量","Original standard gas in place",gasVol],["rem","剩余标准气量","Remaining standard gas",gasVol]],v=>{const gas=v.gp/(1-(v.p/v.z)/(v.pi/v.zi));return {g:gas,rem:gas-v.gp};},
    {validate:v=>v.p/v.z>=v.pi/v.zi?lit("p/Z 必须低于初始值。","Current p/Z must be below its initial value."):null});
  spec("oil-recovery-factor",lit("油藏采出程度与目标采收率","Recovery factor and recovery target"),lit("比较累计产油和目标最终可采油量。","Compare cumulative oil with a specified ultimate recovery target."),"R = Np/N; ΔNp = N·Rtarget − Np",
    lit("所有体积采用同一地面条件，目标采收率由用户提供；负差额表示已超目标。","Use one stock-tank volume basis. A negative remaining target indicates the target was exceeded."),material,
    [["n","原始地质油量","Initial oil in place","m3",1e7,1,1e13],["np","累计产油","Cumulative oil produced","m3",2.5e6,0,1e13],["target","目标最终采收率","Target ultimate recovery","pct",40,0,100]],
    [["rf","当前采出程度","Current recovery","pct"],["left","距目标的油量差","Signed remaining target","m3"]],
    v=>({rf:100*v.np/v.n,left:v.n*v.target/100-v.np}),{validate:v=>v.np>v.n?lit("累计产油超过地质油量。","Cumulative oil exceeds initial oil in place."):null});
  const satInputs=[["sw","含水饱和度","Water saturation","pct",50,0,100],["swi","束缚水饱和度","Connate water saturation","pct",20,0,99],["sor","残余油饱和度","Residual oil saturation","pct",20,0,99],
    ["kw","水相端点相渗","Water endpoint","one",.4,.001,1],["ko","油相端点相渗","Oil endpoint","one",.8,.001,1],["nw","水相指数","Water exponent","one",2,.2,10],["no","油相指数","Oil exponent","one",2,.2,10]];
  function rel(v,sw){const se=Math.max(0,Math.min(1,(sw-v.swi)/(100-v.swi-v.sor)));return {kw:v.kw*se**v.nw,ko:v.ko*(1-se)**v.no};}
  spec("corey-permeability",lit("Corey 相对渗透率","Corey relative permeability"),lit("检验饱和度或端点改变后油水流动能力的变化。","Explore the influence of saturation and endpoints on phase mobility."),
    "Se = (Sw − Swi)/(1 − Swi − Sor); krw = kw Seⁿʷ; kro = ko (1 − Se)ⁿᵒ",lit("两相系统；归一化饱和度限定在 0 至 1。曲线需要岩心驱替资料校准。图示水相，输出同时列出油相。","Two-phase Corey model with effective saturation clipped to [0,1]; calibrate to core floods. The chart tracks water; outputs include oil."),corey,
    satInputs,[["kw","水相相渗","Water relative permeability","one"],["ko","油相相渗","Oil relative permeability","one"]],v=>rel(v,v.sw),
    {validate:v=>v.swi+v.sor>=100?lit("束缚水和残余油之和须小于 100%。","Connate water and residual oil must sum to less than 100%."):null,
      series:v=>series(["含水饱和度","Water saturation","pct"],["水相相渗","Water relative permeability","one"],0,100,x=>rel(v,x).kw)});
  spec("buckley-leverett",lit("水驱突破与采收","Buckley–Leverett breakthrough"),lit("用解析驱替模型估计突破时刻及采收比例。","Calculate analytical water breakthrough and recovery at a specified injected volume."),
    "fw = λw/(λw+λo); vshock = Δfw/ΔSw; PVIbt = 1/vshock",lit("使用原水驱实验同一模型。束缚水和残余油各为 20%，二次 Corey 曲线，忽略毛管力、重力和非均质性。","Uses the original waterflood lab model: 20% connate water and residual oil each, quadratic Corey curves, no capillarity, gravity or heterogeneity."),flood,
    [["muOil","油黏度","Oil viscosity","mPaS",5,.1,100],["muWater","水黏度","Water viscosity","mPaS",1,.1,10],["krOil","油端点相渗","Oil endpoint","one",.8,.01,1],["krWater","水端点相渗","Water endpoint","one",.4,.01,1],["pvi","累计注入孔隙体积倍数","Pore volumes injected","one",.3,0,3]],
    [["bt","突破注入孔隙体积倍数","Pore volumes at breakthrough","one"],["cut","产出含水率","Produced water cut","pct"],["rf","原始油量采出比例","Recovery of initial oil","pct"]],
    v=>{const s=waterflood(v);return {bt:s.breakthrough,cut:100*s.waterCut,rf:100*s.recovery};},
    {lab:"waterflood.html",scripts:["water-model.js"],series:v=>{const s=waterflood(v);return series(["相对井距","Fraction of well spacing","one"],["含水饱和度","Water saturation","pct"],0,1,x=>100*s.saturation(x));}});
  spec("arps-rate",lit("Arps 递减预测","Arps production forecast"),lit("比较名义初始递减率和指数对未来日产量的影响。","Explore the effects of nominal initial decline and exponent on future daily rate."),
    "q(t) = qi (1+b Di t)^(−1/b); b=0: q = qi exp(−Di t)",lit("初始名义年递减率输入为百分数；模型假定同一流动阶段和连续生产。使用单井实验可拟合井史。","Enter nominal initial annual decline as a percentage. Assumes a single flow regime with continuous production. Use the linked lab to fit historical rates."),arpsRef,
    [["qi","初始日产油","Initial daily oil rate","m3d",200,.01,1e6],["di","初始名义年递减率","Initial nominal annual decline","pct",25,0,100],["b","双曲指数","Hyperbolic exponent","one",.6,0,1],["t","预测时长","Forecast horizon","year",5,0,100]],[rateOut],
    v=>({q:arps(v.t,v.qi,v.di/100,v.b)}),{scripts:["model.js"],lab:"production.html",series:v=>series(["时间","Time","year"],["日产油","Oil rate","m3d"],0,Math.max(1,v.t),x=>arps(x,v.qi,v.di/100,v.b))});
  spec("gas-pvt",lit("实际气体 PVT","Real-gas PVT"),lit("用压缩因子计算密度和天然气体积系数。","Estimate real-gas density and formation volume factor from a supplied Z."),
    "ρ = pM/(ZRT); Bg = Z T psc /(Tsc p)",lit("以绝对压力和温度计算。标准条件为 101.325 kPa、15 °C、Zsc=1，气体组成和压缩因子由用户指定。","Use absolute pressure and temperature. Standard basis: 101.325 kPa, 15 °C and Zsc=1. Supply composition and Z."),material,
    [["p","地层绝压","Reservoir absolute pressure","MPa",20,.01,200],["t","地层温度","Reservoir temperature","C",90,-100,300],["z","压缩因子","Compressibility factor","one",.9,.1,2],["mw","摩尔质量","Molar mass",["kg/kmol","lbm/lbmol",1,0],19,2,150]],
    [["rho","气体密度","Gas density","kgm3"],["bg","气体体积系数","Gas FVF",fvfGas]],
    v=>({rho:v.p*1e6*(v.mw/1000)/(v.z*8.314462618*(v.t+273.15)),bg:v.z*(v.t+273.15)*.101325/(288.15*v.p)}));
  spec("radial-productivity",lit("径向流压降与产能","Radial well deliverability"),lit("给定边界压力、井径和表皮系数，估算稳态产能。","Estimate steady-state deliverability from outer-boundary pressure, well radius and skin."),
    "J = 2πkh/[μBo(ln(re/rw)+s)]; q = J(pe−pwf)",lit("定压外边界、均质单相流、垂直全穿透井；输入边界压力而非平均地层压力。","Constant-pressure outer boundary, homogeneous single-phase flow and a fully penetrating vertical well. Use boundary pressure rather than average reservoir pressure."),production,
    [perm,["h","净厚度","Net pay","m",15,.1,1000],visc,["bo","油体积系数","Oil FVF","one",1.2,.5,5],["re","排泄半径","Drainage radius","m",500,1,1e5],["rw","井筒半径","Well radius","m",.1,.01,1],["skin","表皮系数","Skin","one",0,-4,50],["pr","外边界绝压","Boundary absolute pressure","MPa",20,.01,200],flowing],
    [["j","采油指数","Productivity index",piUnit],rateOut],v=>{const j=2*Math.PI*v.k*md*v.h/(v.mu*.001*v.bo*(Math.log(v.re/v.rw)+v.skin))*day*1e6;return {j,q:j*(v.pr-v.pw)};},
    {validate:v=>prBounds(v)||(v.re<=v.rw||Math.log(v.re/v.rw)+v.skin<=0?lit("要求排泄半径大于井径半径且总流阻为正。","Drainage radius must exceed well radius and total flow resistance must be positive."):null)});
  return tools;
})();

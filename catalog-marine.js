"use strict";

// The catalogue is also consumed directly by the static-page builder and the test runner.
globalThis.marineTools = (() => {
  const g = 9.80665;
  const pi = Math.PI;
  const list = [];
  const refs = {
    sea:["Ocean pressure","https://oceanservice.noaa.gov/facts/pressure.html"],
    riser:["DNV-ST-F201 · Riser systems (scope)","https://www.dnv.com/energy/standards-guidelines/dnv-st-f201-riser-systems/"],
    stable:["DNV-RP-F109 · On-bottom stability (scope)","https://www.dnv.com/energy/standards-guidelines/dnv-rp-f109-on-bottom-stability-design-of-submarine-pipelines/"],
    fpso:["SBM Offshore · FPSO ONE GUYANA","https://www.sbmoffshore.com/newsroom/fpso-one-guyana-producing-and-on-hire/"],
    econ:["Equations and variables","https://atb.nrel.gov/electricity/2022/equations_%26_variables"],
  };
  // Inline units use field = canonical * multiplier + offset.
  const lineForce = ["N/m","lbf/ft",0.3048/4.4482216152605,0];
  const seaRho = ["rho","海水密度","Seawater density","kgm3",1025,950,1100];
  const diameter = ["diam","管外径","Outer diameter","m",0.32,0.02,3];
  const length = ["len","管线长度","Flowline length","km",20,0.01,500];
  const years = ["years","评价年限","Evaluation period","year",20,1,100,"integer"];
  const discount = ["discount","实际折现率","Real discount rate","pct",8,0,60];
  const note = [" 仅用于教学筛选，正式设计和现场决策需独立工程验证。",
    " Educational screening only; formal design and field decisions require independent engineering verification."];
  const annualFactor = (r,n) => r === 0 ? n : -Math.expm1(-n*Math.log1p(r))/r;
  const greater = (x,y,zh,en) => x>y ? null : [zh,en];
  function register(id,group,title,description,formula,assumptions,source,inputs,outputs,calc,extra={}) {
    list.push({id,group,title,description,formula,assumptions:assumptions.map((s,i)=>s+note[i]),
      references:source.map(k=>refs[k]),inputs,outputs,calc,...extra});
  }
  function curve(x,y,lo,hi,fn) {
    const points=Array.from({length:41},(_,i)=>{
      const a=lo+(hi-lo)*i/40;
      return [a,fn(a)];
    });
    return {x,y,points};
  }

  register("ocean-pressure","deepwater",["海水静压力与水深","Ocean pressure versus depth"],
    ["计算相对海面和绝对环境压力，沿水深绘制压力剖面。","Calculate gauge and absolute ambient pressure and plot the depth profile."],
    "Pg = ρgh; Pabs = Psurface + Pg",
    ["深度为海面以下垂直距离。密度恒定，忽略盐温分层与可压缩性。","Depth is vertical distance below sea level. Density is constant; stratification and compressibility are omitted."],
    ["sea"],[["depth","垂直水深","Water depth","m",1500,0,11000],seaRho,["surface","海面绝对压力","Absolute surface pressure","MPa",0.101325,0.05,0.15]],
    [["gauge","表压","Gauge pressure","MPa"],["abs","绝压","Absolute pressure","MPa"]],
    v=>({gauge:v.rho*g*v.depth/1e6,abs:v.surface+v.rho*g*v.depth/1e6}),
    {series:v=>curve(["水深","Depth","m"],["绝压","Absolute pressure","MPa"],0,Math.max(v.depth,1),h=>v.surface+v.rho*g*h/1e6)});

  register("vertical-riser","deepwater",["竖直悬垂立管静载","Vertical riser static load"],
    ["由钢管、内流体和排水质量求水中线载荷及顶端有效张力。","Calculate submerged line load and top effective tension from steel, contents and displacement."],
    "w = g[ρsπ(Do²−Di²)/4 + ρfπDi²/4 − ρwπDo²/4]; Te,top = Te,bottom + wL",
    ["恒截面、竖直、完全浸没，无浮力模块。给定底端有效张力；不含动态弯曲、涡激振动、波流或压力端力修正的壁张力。","Uniform fully submerged vertical tube without buoyancy modules. Bottom effective tension is specified. Wall tension, bending, VIV and wave/current loads require separate analyses."],
    ["riser"],[diameter,["wall","壁厚","Wall thickness","mm",20,0.1,200],["steel","钢密度","Steel density","kgm3",7850,7000,8500],
    ["fluid","内流体密度","Contents density","kgm3",820,1,2000],seaRho,["len","悬垂长度","Suspended length","m",900,0,5000],["bottom","底端有效张力","Bottom effective tension","kN",200,0,50000]],
    [["weight","水中线载荷","Submerged line load",lineForce],["top","顶端有效张力","Top effective tension","kN"]],
    v=>{const ao=pi*v.diam**2/4, ai=pi*(v.diam-0.002*v.wall)**2/4;
      const weight=g*(v.steel*(ao-ai)+v.fluid*ai-v.rho*ao);
      return {weight,top:v.bottom+weight*v.len/1000};},
    {validate:v=>greater(v.diam,0.002*v.wall,"内径须大于零。","The inside diameter must be positive.")});

  register("pipeline-stability","deepwater",["海底管道横向静力筛选","Seabed pipeline lateral force screen"],
    ["比较稳态横流的拖曳力、升力及库仑摩擦阻力。","Compare steady cross-current drag and lift against Coulomb friction."],
    "FD = ρCdDU²/2; FL = ρClDU²/2; R = μ max(0, Wsub − FL); margin = R − FD",
    ["裸露直管、与管轴正交的恒定海流；Wsub 为已扣浮力的水下单位长度重量。忽略波致惯性、埋深和循环土抗力。正裕度仅代表本静力工况。","Exposed straight pipe in steady normal current. Wsub already includes buoyancy. Wave inertia, embedment and cyclic soil response are excluded. Positive margin applies only to this force balance."],
    ["stable"],[diameter,seaRho,["vel","横流速度","Cross-current speed","mps",1.2,0,8],
    ["cd","拖曳系数","Drag coefficient","one",1.1,0.01,4],["cl","升力系数","Lift coefficient","one",0.6,0,4],["mu","管土摩擦系数","Pipe-soil friction coefficient","one",0.5,0,2],["weight","水下线重","Submerged weight per length",lineForce,1300,0,50000]],
    [["drag","拖曳力/长度","Drag per length",lineForce],["lift","升力/长度","Lift per length",lineForce],["margin","横向抗力裕度/长度","Lateral margin per length",lineForce]],
    v=>{const scale=v.rho*v.diam*v.vel**2/2,drag=v.cd*scale,lift=v.cl*scale;
      return {drag,lift,margin:v.mu*Math.max(0,v.weight-lift)-drag};});

  register("deepwater-concepts","deepwater",["海底回接与独立浮式设施","Tieback versus standalone host"],
    ["比较接入现有设施与新建浮式设施的成本现值。","Compare tieback and standalone life-cycle costs on a present-value basis."],
    "PVtie = Csub + L·Ckm + F·O1; PVhost = Chost + F·O2; F = Σ(1+r)⁻ʸ",
    ["两方案交付相同产量与年限。回接成本随距离线性变化。采用实值、不计税费、收益和退役成本；压差与热力可行性须另外验证。","Both concepts deliver the same production and life. Tieback cost is linear in distance. Real costs exclude tax, revenue and abandonment. Check hydraulic and thermal feasibility separately."],
    ["fpso","econ"],[length,["sub","回接固定投资","Fixed tieback CAPEX","USD",2e8,0,1e11],["perKm","每公里管线投资","Installed line cost per km",["USD/km","USD/mi",1.609344,0],4e6,0,1e9],
    ["host","独立设施总投资","Standalone CAPEX","USD",6e8,0,1e11],["o1","回接年运营成本","Tieback OPEX","USDyr",2e7,0,1e10],["o2","独立设施年运营成本","Standalone OPEX","USDyr",3e7,0,1e10],years,discount],
    [["tie","回接成本现值","Tieback cost PV","USD"],["stand","独立设施成本现值","Standalone cost PV","USD"],["saving","回接相对节省","Savings from tieback","USD"]],
    v=>{const a=annualFactor(v.discount/100,v.years),tie=v.sub+v.len*v.perKm+a*v.o1,stand=v.host+a*v.o2;return {tie,stand,saving:stand-tie};});

  register("fpso-offloading","deepwater",["FPSO 处理量与卸油周期","FPSO throughput and offloading"],
    ["用油处理能力、总液处理能力和可用储油容积估算稳态产油及装满时间。","Screen oil throughput and time to fill working storage using oil and liquid handling limits."],
    "qo = min(qfeed, qo,max, qliq,max·(1−fw)); Vwork = Vtank·fwork; t = Vwork/qo",
    ["输入地面标准体积流量及体积含水率。工作储量初始为空且连续生产，忽略气处理瓶颈、穿梭油轮天气窗口和装船时的产量变化。","Use surface volumes and volumetric water cut. Empty working storage and steady production. Gas handling, tanker weather windows and simultaneous cargo transfer are omitted."],
    ["fpso"],[["feed","来油量","Incoming oil rate","m3d",18000,0.1,2e5],["oil","油处理上限","Oil processing limit","m3d",20000,0.1,2e5],
    ["liquid","总液处理上限","Liquid processing limit","m3d",30000,0.1,4e5],["wc","体积含水率","Volumetric water cut","pct",45,0,99.9],["tank","总储油容积","Tank volume","m3",200000,1,1e6],["use","可用储罐比例","Working tank fraction","pct",85,0.1,100]],
    [["rate","受限稳态油量","Constrained oil throughput","m3d"],["working","工作储量","Working storage","m3"],["days","从空仓至满工作容积","Working fill time","day"]],
    v=>{const rate=Math.min(v.feed,v.oil,v.liquid*(1-v.wc/100)),working=v.tank*v.use/100;return {rate,working,days:working/rate};});
  return list;
})();

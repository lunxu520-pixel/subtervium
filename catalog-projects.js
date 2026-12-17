"use strict";

globalThis.projectTools = (() => {
  const BOEM = ["Discounted cash flow and discount rates",
    "https://www.boem.gov/sites/default/files/documents/oil-gas-energy/energy-economics/SW_SCRR_Discount_Rate_Paper.pdf"];
  const SAM = ["System Advisor Model financial metrics",
    "https://sam.nrel.gov/images/web_page_files/sam-help-2025-4-16.pdf"];
  const GUM = ["JCGM 101 · Propagation of distributions by Monte Carlo",
    "https://www.bipm.org/documents/20126/2071204/JCGM_101_2008_E.pdf"];
  const FINANCE_ASSUMPTIONS = [
    "教学现金流，全部金额按不变美元计。第 0 年支出开发资本，首年平均日产量从第 2 年起按给定比例逐年下降，每年 365 天。权利金按销售额计。资本按项目年限直线折旧，所得税仅计当年正应税利润，末年弃置费当年抵税。无亏损结转、融资、通胀或提前关停。",
    "Illustrative unlevered cash flow in constant USD. Development capital is spent in year zero. The first-year average rate declines annually from year two; each year has 365 days. Royalties apply to gross sales. Straight-line depreciation spans the project life. Only positive annual taxable income is taxed, with abandonment deductible in the final year. No loss carryforward, inflation, financing or early shutdown."
  ];
  const year = ["项目年","Project year","year"];
  const amount = ["现金流","Cash flow","USD"];
  const npvAxis = ["净现值","Net present value","USD"];
  const npvOut = ["npv","税后净现值","After-tax NPV","USD"];
  const priceAxis = ["油价","Oil price","USDm3"];
  const commonInputs = [
    ["years","生产年限","Production life","year",12,1,40,"integer"],
    ["rate","首年平均日产油","Year-one average oil rate","m3d",1500,1,1e5],
    ["decline","年有效递减率","Annual effective decline","pct",8,0,95],
    ["price","不变油价","Constant oil price","USDm3",450,0,5000],
    ["capex","初始开发资本","Initial development CAPEX","USD",400e6,1,1e11],
    ["fixed","年度固定运营费","Annual fixed OPEX","USDyr",15e6,0,2e10],
    ["variable","单位产油变动成本","Variable OPEX per unit of oil","USDm3",55,0,5000],
    ["retire","末年弃置费","Final-year abandonment cost","USD",20e6,0,1e10],
    ["royalty","销售权利金率","Gross royalty rate","pct",10,0,99],
    ["tax","当年正应税利润税率","Tax on positive annual taxable income","pct",25,0,90],
    ["discount","实际年折现率","Real annual discount rate","pct",10,0,100]
  ];

  function schedule(v) {
    const rows=[{year:0,oil:0,sales:0,opex:0,royalty:0,tax:0,abex:0,cash:-v.capex}];
    for(let t=1;t<=v.years;t++) {
      const oil=v.rate*365*(1-v.decline/100)**(t-1);
      const sales=v.price*oil;
      const royalty=sales*v.royalty/100;
      const opex=v.fixed+v.variable*oil;
      const abex=t===v.years?v.retire:0;
      const preTax=sales-royalty-opex-abex;
      const tax=Math.max(0,preTax-v.capex/v.years)*v.tax/100;
      rows.push({year:t,oil,sales,royalty,opex,abex,tax,cash:preTax-tax});
    }
    return rows;
  }
  const total=(rows,key)=>rows.reduce((sum,r)=>sum+r[key],0);
  function present(rows,r) {
    // Backward discounting avoids large powers for long analysis periods.
    let value=0;
    for(let i=rows.length-1;i>=0;i--) value=rows[i].cash+value/(1+r);
    return value;
  }
  const netPresent=v=>present(schedule(v),v.discount/100);
  const series=(x,y,points)=>({x,y,points});
  function trace(v,key,y) {
    return series(year,y,schedule(v).map(r=>[r.year,r[key]]));
  }
  function cumulative(v,discounted=false) {
    let running=0;
    const points=schedule(v).map(r=>{
      running+=r.cash/(discounted?(1+v.discount/100)**r.year:1);
      return [r.year,running];
    });
    const axis=discounted?["累计折现现金流","Cumulative discounted cash flow","USD"]:
      ["累计现金流","Cumulative cash flow","USD"];
    return series(year,axis,points);
  }
  function taxNotes(zh,en) {
    return [FINANCE_ASSUMPTIONS[0]+" "+zh,FINANCE_ASSUMPTIONS[1]+" "+en];
  }
  const financial={
    group:"economics", inputs:commonInputs, references:[BOEM,SAM], assumptions:FINANCE_ASSUMPTIONS
  };
  const specs=[];
  function add(spec) {specs.push({...financial,...spec});}
  add({
    id:"project-npv",title:["项目净现值","Project net present value"],
    description:["将各年税后项目现金流折现到投资时点。","Discount after-tax project cash flows to the initial investment date."],
    formula:"NPV = Σ CFₜ / (1 + r)ᵗ, t = 0…N",
    outputs:[npvOut,["undiscounted","未折现净现金流","Undiscounted net cash flow","USD"]],
    calc(v){const rows=schedule(v);return {npv:present(rows,v.discount/100),undiscounted:total(rows,"cash")};},
    series:v=>cumulative(v,true),extraSeries:v=>[trace(v,"cash",amount)]
  });
  function irrInputs(v) {
    const flows=schedule(v).map(r=>Math.sign(r.cash)).filter(Boolean);
    const changes=flows.slice(1).filter((sign,i)=>sign!==flows[i]).length;
    if(changes!==1 || flows.at(-1)<=0) return [
      "现金流未形成唯一的常规内部收益率。请查看净现值与现金流符号变化。",
      "This cash-flow sequence does not give a unique conventional IRR. Inspect its NPV and cash-flow signs."
    ];
    return null;
  }
  function irr(v) {
    const rows=schedule(v);
    let low=-1+1e-9,high=1;
    while(present(rows,high)>0) high*=2;
    for(let i=0;i<90;i++) {
      const mid=(low+high)/2;
      if(present(rows,mid)>0) low=mid; else high=mid;
    }
    return (low+high)*50;
  }
  add({
    id:"project-irr",title:["内部收益率","Internal rate of return"],
    description:["由逐年现金流求唯一常规 IRR，并与输入要求回报率比较。","Solve for the conventional IRR and compare it with the hurdle rate."],
    formula:"Σ CFₜ / (1 + IRR)ᵗ = 0",
    assumptions:taxNotes("仅对一次符号变化的常规现金流求根。","The solver requires one cash-flow sign change."),
    validate:irrInputs,outputs:[["irr","年内部收益率","Annual IRR","pct"],npvOut],
    calc:v=>({irr:irr(v),npv:netPresent(v)}),
    series(v){
      const root=irr(v),rows=schedule(v),low=Math.min(0,Math.max(-99.9,root*1.1)),high=Math.max(25,root*1.15);
      return series(["折现率","Discount rate","pct"],npvAxis,
        Array.from({length:41},(_,i)=>{const r=low+(high-low)*i/40;return [r,present(rows,r/100)];}));
    }
  });
  function firstPayback(rows) {
    let sum=rows[0].cash;
    for(const r of rows.slice(1)) {
      if(sum+r.cash>=0 && r.cash>0) return r.year-1-sum/r.cash;
      sum+=r.cash;
    }
    return null;
  }
  add({
    id:"project-payback",title:["简单投资回收期","Simple payback period"],
    description:["从累计现金流首次转正的位置估算资本回收年数。","Estimate when cumulative undiscounted cash flow first recovers the investment."],
    formula:"tₚ = (k − 1) − cumulative CFₖ₋₁ / CFₖ",
    assumptions:taxNotes("采用未折现现金流，回收年份内作线性插值。随后发生的大额支出可再次使累计额为负。","Simple payback is undiscounted, with linear interpolation within the crossing year. Later outflows can reverse the recovery."),
    inputs:commonInputs.filter(f=>f[0]!=="discount"),
    validate:v=>firstPayback(schedule(v))===null?["项目期内未收回初始投资。","Initial capital is not recovered during this project life."]:null,
    outputs:[["payback","简单回收期","Simple payback","year"]],
    calc:v=>({payback:firstPayback(schedule(v))}),series:v=>cumulative(v)
  });
  function breakEven(v) {
    let low=0,high=Math.max(1,v.variable);
    while(netPresent({...v,price:high})<0) high*=2;
    for(let i=0;i<70;i++) {
      const mid=(low+high)/2;
      if(netPresent({...v,price:mid})<0) low=mid; else high=mid;
    }
    return (low+high)/2;
  }
  function priceSweep(v,center,range) {
    const points=Array.from({length:31},(_,i)=>{
      const price=center*(1+(i/15-1)*range);
      return [price,netPresent({...v,price})];
    });
    return series(priceAxis,npvAxis,points);
  }
  add({
    id:"break-even-oil",title:["盈亏平衡油价","Break-even oil price"],
    description:["求解项目税后净现值等于零时的恒定销售油价。","Find the constant sales price producing zero after-tax NPV."],
    formula:"NPV(P*) = 0",inputs:commonInputs.filter(f=>f[0]!=="price"),
    outputs:[["price","盈亏平衡油价","Break-even oil price","USDm3"]],
    calc:v=>({price:breakEven(v)}),series:v=>priceSweep(v,breakEven(v),.5)
  });
  add({
    id:"capex-opex",title:["开发投资与运营成本","CAPEX and OPEX"],
    description:["拆分初始资本、生产期运营成本和弃置费，计算平准化税前成本。","Separate development, operating and abandonment spend and calculate levelized pre-tax cost."],
    formula:"L = PV(CAPEX + OPEX + ABEX) / PV(oil volume)",
    inputs:commonInputs.filter(f=>!["price","tax","royalty"].includes(f[0])),
    assumptions:["第 0 年开发投资，年末发生运营成本，最后一年弃置。产量和成本使用相同实际折现率。成本口径不含税费或销售收入。",
      "Development is paid at year zero, OPEX at year-end and abandonment at the end of the final year. Production and costs use the same real discount rate. Costs exclude taxes, royalties and sales."],
    outputs:[["capital","资本开支","Development CAPEX","USD"],["operating","累计运营开支","Life-of-field OPEX","USD"],
      ["abandonment","弃置开支","Abandonment cost","USD"],["levelized","平准化成本","Levelized cost per unit of oil","USDm3"]],
    calc(v){
      const rows=schedule({...v,price:0,royalty:0,tax:0});
      const volume=rows.reduce((s,r)=>s+r.oil/(1+v.discount/100)**r.year,0);
      return {capital:v.capex,operating:total(rows,"opex"),abandonment:v.retire,levelized:-present(rows,v.discount/100)/volume};
    },
    series(v){return trace({...v,price:0,tax:0,royalty:0},"opex",["年度运营费","Annual OPEX","USD"]);}
  });
  add({
    id:"oil-price-sensitivity",title:["油价敏感性","Oil-price sensitivity"],
    description:["对同一开发计划逐点重算油价变动后的净现值及税费。","Recalculate taxes and project NPV over a range of oil prices."],
    formula:"Pᵢ = Pbase (1 + δᵢ); NPVᵢ = Σ CFₜ(Pᵢ) / (1+r)ᵗ",
    inputs:[...commonInputs,["spread","油价上下浮动范围","Symmetric price range","pct",30,1,100]],
    outputs:[["low","低油价净现值","Low-price NPV","USD"],npvOut,["high","高油价净现值","High-price NPV","USD"]],
    calc:v=>({low:netPresent({...v,price:v.price*(1-v.spread/100)}),npv:netPresent(v),high:netPresent({...v,price:v.price*(1+v.spread/100)})}),
    series:v=>priceSweep(v,v.price,v.spread/100)
  });
  add({
    id:"offshore-cashflow",title:["海上油田全生命周期现金流","Offshore lifecycle cash flow"],
    description:["跟踪建设支出、原油销售、运营费用、权利金、所得税和弃置支出。","Track upfront construction, oil sales, operating costs, royalties, tax and decommissioning."],
    formula:"CF₀ = −CAPEX; CFₜ = Sales − Royalties − OPEX − Tax − ABEX",
    outputs:[npvOut,["oil","累计销售油量","Lifetime oil sales volume","m3"],["sales","累计销售收入","Gross lifetime sales","USD"],
      ["royalty","累计权利金","Total royalties","USD"],["tax","累计所得税","Total income tax","USD"]],
    calc(v){
      const rows=schedule(v);
      return {npv:present(rows,v.discount/100),oil:total(rows,"oil"),sales:total(rows,"sales"),royalty:total(rows,"royalty"),tax:total(rows,"tax")};
    },
    series:v=>trace(v,"cash",amount),
    extraSeries:v=>[cumulative(v),trace(v,"sales",["销售收入","Gross sales","USD"]),trace(v,"opex",["运营成本","OPEX","USD"]),
      trace(v,"royalty",["权利金","Royalties","USD"]),trace(v,"tax",["所得税","Income tax","USD"]),trace(v,"abex",["弃置费","Abandonment","USD"])]
  });
  function randomSource(seed) {
    let state=seed>>>0;
    return ()=>{
      state=(Math.imul(1664525,state)+1013904223)>>>0;
      return (state+.5)/4294967296;
    };
  }
  function triangle(u) {
    return u<.5?Math.sqrt(2*u)-1:1-Math.sqrt(2*(1-u));
  }
  function riskSamples(v) {
    const random=randomSource(v.seed);
    const draws=Array.from({length:v.trials},()=>netPresent({...v,
      price:v.price*(1+triangle(random())*v.priceRange/100),
      capex:v.capex*(1+triangle(random())*v.capexRange/100)}));
    return draws.sort((a,b)=>a-b);
  }
  function percentile(sorted,p) {
    const i=p*(sorted.length-1),lower=Math.floor(i);
    return sorted[lower]+(i-lower)*(sorted[Math.ceil(i)]-sorted[lower]);
  }
  add({
    id:"project-monte-carlo",title:["项目风险蒙特卡洛模拟","Monte Carlo project risk"],
    description:["独立抽样油价和资本开支，查看净现值的经验分布与亏损频率。","Sample oil price and CAPEX independently to estimate the NPV distribution and loss frequency."],
    formula:"P(NPV < 0) ≈ count(NPVᵢ < 0) / N",
    assumptions:taxNotes("每次试验固定一组全周期油价与投资。两者按互相独立、以输入值为众数的对称三角分布抽样；分位数按从小到大排列并线性插值。相同种子复现相同样本。","Each trial holds its oil price and capital estimate fixed for the full project. Independent symmetric triangular distributions are centred on the inputs. Quantiles use ascending NPV with linear interpolation. The same seed reproduces the same draws."),
    references:[BOEM,GUM],
    inputs:[...commonInputs,["priceRange","油价分布半宽","Price distribution half-width","pct",30,0,95],
      ["capexRange","资本分布半宽","CAPEX distribution half-width","pct",20,0,95],
      ["trials","抽样次数","Trial count","count",500,100,3000,"integer"],
      ["seed","可复现随机种子","Reproducible random seed","count",42,0,2147483647,"integer"]],
    outputs:[["q10","净现值第 10 百分位","10th percentile NPV","USD"],["q50","净现值中位数","Median NPV","USD"],
      ["q90","净现值第 90 百分位","90th percentile NPV","USD"],["loss","负净现值频率","Frequency of negative NPV","pct"]],
    calc(v){
      const a=riskSamples(v);
      return {q10:percentile(a,.1),q50:percentile(a,.5),q90:percentile(a,.9),loss:100*a.filter(n=>n<0).length/a.length};
    },
    series(v){const a=riskSamples(v);return series(["累积百分位","Cumulative percentile","pct"],npvAxis,
      Array.from({length:101},(_,i)=>[i,percentile(a,i/100)]));}
  });
  function alternative(v) {return {...v,rate:v.bRate,capex:v.bCapex,fixed:v.bFixed};}
  add({
    id:"development-comparison",title:["开发方案经济性比较","Development alternatives"],
    description:["方案 B 可改变产能、开发投资和年固定成本，与基准方案比较。","Compare a second development concept with a different first-year rate, capital and fixed operating cost."],
    formula:"ΔNPV = NPV(B) − NPV(A)",
    inputs:[...commonInputs,["bRate","B 首年平均日产油","B first-year production","m3d",1900,1,1e5],
      ["bCapex","B 开发资本","B development CAPEX","USD",520e6,1,1e11],
      ["bFixed","B 年固定运营费","B annual fixed OPEX","USDyr",21e6,0,2e10]],
    assumptions:taxNotes("其余输入两方案共用；方案生产起始时点相同。","The two alternatives share all other assumptions and start producing at the same time."),
    outputs:[["a","方案 A 净现值","Alternative A NPV","USD"],["b","方案 B 净现值","Alternative B NPV","USD"],
      ["delta","B 相对 A 的增量净现值","Incremental NPV of B over A","USD"]],
    calc(v){const a=netPresent(v),b=netPresent(alternative(v));return {a,b,delta:b-a};},
    series(v){const s=cumulative(v,true);return {...s,y:["A 累计折现现金流","A cumulative discounted cash flow","USD"]};},
    extraSeries(v){const s=cumulative(alternative(v),true);return [{...s,y:["B 累计折现现金流","B cumulative discounted cash flow","USD"]}];}
  });

  const gasOilRatioUnit=["Sm³/m³","scf/STB",5.6145833333,0];
  const gasPriceUnit=["USD/Sm³","USD/Mscf",28.316846592,0];
  const everyday=["模拟日","Simulation day","day"];
  const fieldInputs=[
    ["days","运行至第几天","Simulate through day","day",180,1,730,"integer"],
    ["p0","初始油藏压力（绝压）","Initial reservoir pressure (absolute)","MPa",25,9,50],
    ["phi","孔隙度","Porosity","pct",20,5,40],
    ["perm","有效渗透率","Effective permeability","mD",50,1,1000],
    ["waterCut","产出液含水率","Produced water cut","pct",35,0,100],
    ["wells","生产井数量","Number of producers","count",4,0,40,"integer"],
    ["injection","目标注水速度","Requested injection rate","m3d",500,0,20000],
    ["line","集输管线绝压","Flowline backpressure (absolute)","MPa",3,.1,35],
    ["online","地面设施状态","Surface facility status","count",1,0,1,"integer",[[0,"停运","Offline"],[1,"运行","Online"]]],
    ["gor","固定溶解气油比","Fixed solution gas/oil ratio",gasOilRatioUnit,60,0,400],
    ["price","原油销售价","Oil sales price","USDm3",450,0,5000],
    ["gasPrice","伴生气销售价","Associated-gas sales price",gasPriceUnit,.12,0,10],
    ["fixed","日固定运行费","Fixed operating cost per day",["USD/d","USD/d",1,0],25000,0,1e7],
    ["lifting","单位采液变动成本","Lifting cost per unit of liquid","USDm3",18,0,1000],
    ["injectionCost","单位注水成本","Cost per unit of injected water","USDm3",7,0,1000]
  ];
  const fieldOut=[
    ["pressure","期末油藏压力","End-of-day reservoir pressure","MPa"],
    ["oil","当日平均产油速度","Daily average oil rate","m3d"],
    ["gas","当日平均伴生气速度","Daily average associated gas rate","gasm3d"],
    ["water","当日产水速度","Daily produced water rate","m3d"],
    ["injected","当日实际注水速度","Actual daily injection rate","m3d"],
    ["cumOil","累计产油","Cumulative produced oil","m3"],
    ["cumGas","累计伴生气","Cumulative associated gas",["Sm³","Mscf",.03531466672,0]],
    ["cumInj","累计注水","Cumulative water injection","m3"],
    ["cumWater","累计产水","Cumulative produced water","m3"],
    ["cost","累计运行费","Cumulative operating cost","USD"],
    ["sales","累计收入","Cumulative sales revenue","USD"],
    ["margin","累计运行收益","Cumulative operating margin","USD"]
  ];
  function virtualField(v) {
    const area=4e6, thickness=25, viscosity=.002, ct=.0015;
    const poreVolume=area*thickness*v.phi/100;
    const storage=poreVolume*ct; // liquid volume in m³ per MPa
    const radius=Math.sqrt(area/(Math.PI*Math.max(1,v.wells)));
    const piWell=2*Math.PI*(v.perm*9.869233e-16)*thickness*86400*1e6/
      (viscosity*(Math.log(radius/.10)-.75));
    const j=v.online*v.wells*piWell;
    const bhp=v.line+8;
    const cut=v.waterCut/100;
    let oilInPlace=.75*poreVolume,waterInPlace=.25*poreVolume;
    const state={pressure:v.p0,oil:0,gas:0,water:0,injected:0,cumOil:0,cumGas:0,
      cumInj:0,cumWater:0,cost:0,sales:0,margin:0};
    const rows=[];
    for(let d=1;d<=v.days;d++) {
      const headroom=Math.max(0,(v.p0-state.pressure)*storage);
      const atCeiling=j*Math.max(0,v.p0-bhp);
      const request=v.online*Math.min(v.injection,headroom+atCeiling);
      // Backward-Euler tank balance with linear productivity at end-of-day pressure.
      let liquid=Math.max(0,j*(state.pressure-bhp+request/storage)/(1+j/storage));
      if(cut<1) liquid=Math.min(liquid,oilInPlace/(1-cut));
      if(cut>0) liquid=Math.min(liquid,(waterInPlace+request)/cut);
      state.injected=Math.min(request,liquid+headroom);
      state.oil=liquid*(1-cut);
      state.water=liquid*cut;
      state.gas=state.oil*v.gor;
      oilInPlace=Math.max(0,oilInPlace-state.oil);
      waterInPlace=Math.max(0,waterInPlace+state.injected-state.water);
      state.pressure+=(state.injected-liquid)/storage;
      state.cumInj+=state.injected;
      state.cumOil+=state.oil;
      state.cumGas+=state.gas;
      state.cumWater+=state.water;
      state.cost+=v.fixed+liquid*v.lifting+state.injected*v.injectionCost;
      state.sales+=state.oil*v.price+state.gas*v.gasPrice;
      state.margin=state.sales-state.cost;
      rows.push({...state,day:d});
    }
    return rows;
  }
  function fieldTrace(rows,out) {
    const [key,zh,en,unit]=out;
    return series(everyday,[zh,en,unit],rows.map(r=>[r.day,r[key]]));
  }
  specs.push({
    id:"virtual-field",group:"twin",title:["虚拟油田运行模拟","Virtual oilfield operations"],
    description:["教学模拟：改变储层、井组、注水与地面状态，逐日追踪压力、油气产量和经营收益。","Teaching simulation: vary the reservoir, wells, injection and facility status to trace daily pressure, oil and gas production and operating margin."],
    formula:"qL = J max(P − Pwf, 0); ΔP = (Qinj − QL) Δt / (PV × ct); qo = qL(1−fw); qg = qo Rs",
    assumptions:[
      "合成教学数据。封闭均质区块面积 4 km²、厚度 25 m，初始油水体积占比 75/25，液体体积系数均近似 1，总压缩系数 0.0015/MPa，等效黏度 2 mPa·s。径向拟稳态模型取井径半径 0.10 m、无表皮、各井等面积圆形泄油区。井底流压为管压加固定举升压差 8 MPa。含水率和气油比恒定，产出气为地面分离的伴生气。日步长隐式计算，限制油水存量及注水压力上限（初始压力）；停运同时停止采注，固定费用继续。收益为销售额减运行费。忽略海况、管网瞬态、自由气、相渗变化、税费和投资。",
      "Synthetic teaching data. Closed homogeneous 4 km² tank, 25 m thick, initially 75% oil and 25% water, liquid volume factors approximated by one, total compressibility 0.0015/MPa and effective viscosity 2 mPa·s. Pseudo-steady radial productivity uses equal-area circular drainage per well, a 0.10 m wellbore radius and zero skin. Bottomhole flowing pressure equals flowline pressure plus a fixed 8 MPa lifting head. Water cut and solution GOR are constant; gas is separated at surface. An implicit daily step enforces fluid inventory and an injection ceiling at initial pressure. A facility outage stops both production and injection while fixed costs continue. Margin is sales less operating cost. Sea state, flowline transients, free gas, relative permeability changes, taxes and capital costs are omitted."
    ],
    references:[
      ["Tank material balance","https://courses.ems.psu.edu/png520/print/m20.html"],
      ["Isothermal compressibility","https://courses.ems.psu.edu/png520/node/2005"],
      ["Radial well productivity research","https://pure.psu.edu/en/publications/dimensionless-solutions-for-the-time-dependent-and-rate-dependent-/"]
    ],
    inputs:fieldInputs,outputs:fieldOut,calc:v=>virtualField(v).at(-1),
    explain(v,r){
      const notes=[];
      if(!v.online) notes.push(["地面设施停运，固定费用仍计入。","Facility offline. Fixed costs continue."]);
      else {
        notes.push(["地面设施运行。","Facility online."]);
        if(v.wells===0) notes.push(["未配置生产井。","No production wells are configured."]);
        else if(v.line+8>=r.pressure) notes.push(["管压与举升压差已耗尽生产压差。","Backpressure and lifting head leave no production drawdown."]);
        if(r.injected+1e-6<v.injection) notes.push(["压力上限限制了注水。","The reservoir pressure ceiling curtailed injection."]);
      }
      if(r.margin<0) notes.push(["本模拟期累计经营收益为负。","Cumulative operating margin is negative in this run."]);
      return [notes.map(n=>n[0]).join(""),notes.map(n=>n[1]).join(" ")];
    },
    series:v=>fieldTrace(virtualField(v),fieldOut[0]),
    extraSeries(v){const rows=virtualField(v);return fieldOut.slice(1).map(out=>fieldTrace(rows,out));}
  });

  // Use the same admissible domain for browser callers and standalone model tests.
  for(const spec of specs) {
    const check=spec.validate;
    spec.validate=v=>{
      for(const [key,zh,en,,,min,max,type] of spec.inputs) {
        if(!Number.isFinite(v[key]) || v[key]<min || v[key]>max || (type==="integer" && !Number.isInteger(v[key]))) {
          return [zh+" 超出有效范围。",en+" is outside the supported range."];
        }
      }
      return check?check(v):null;
    };
  }
  return specs;
})();

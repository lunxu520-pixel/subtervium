(function(){
const {register,input:i,column:c,bi}=Phase3Suite;
const inputs=[i("years","生产年限|Operating life","yr",3,1,8),i("phi","孔隙度|Porosity","fraction",.23,.08,.45),i("perm","平均渗透率|Mean permeability","mD",120,5,2000),i("thick","储层厚度|Pay thickness","m",18,3,80),i("size","油藏边长|Reservoir side length","m",800,250,2500),i("pressure","初始压力|Initial pressure","MPa",22,8,45),i("draw","生产压差|Initial drawdown","MPa",2,.2,6),i("wells","生产井数|Producer count","",2,1,6),i("injection","全场注入量|Field injection rate","m³/d",110,5,800),i("agent","注入方案|Flooding plan","",0,0,1,["注水|Water","增黏水相|Viscosified water"]),i("visc","增黏水相黏度|Viscosified water viscosity","mPa·s",3,.7,15),i("agentCost","处理剂增量成本|Incremental injectant cost","USD/m³",1.8,0,150),i("depth","平均完井测深|Mean drilled depth","m",2400,300,6000),i("drill","钻完井单位成本|Drilling and completion cost","USD/m",1800,100,20000),i("km","回接距离|Tieback length","km",12,.5,60),i("host","主机液量上限|Host liquid capacity","m³/d",220,5,6000),i("boost","增压泵压升|Pump head","MPa",1.5,0,8),i("cap","设施固定投资|Facility CAPEX","M USD",4,.1,250),i("lineCost","管道安装单价|Installed line cost","M USD/km",.12,.01,10),i("platform","平台基础负荷|Platform base load","kW",220,0,15000),i("powerPrice","购电价|Electricity tariff","USD/kWh",.1,.01,1),i("maint","年度维护费|Annual maintenance","M USD",.35,0,60),i("price","原油销售价|Oil price","USD/m³",450,50,2000),i("tax","正运营利润税率|Positive operating margin tax","%",20,0,70),i("royalty","销售权利金|Sales royalty","%",8,0,40),i("discount","折现率|Discount rate","%",8,0,40),i("abex","退役费用|Decommissioning","M USD",1.2,0,100),i("seed","地质实现种子|Geology seed","",42,1,100000)];
for(const f of inputs.filter(f=>["years","wells","seed"].includes(f.key)))f.integer=true;
const cols=[c("t","投产天数|Day on production","d"),c("pr","平均压力|Mean pressure","MPa"),c("oil","油量|Oil rate","m³/d"),c("liquid","总液量|Liquid rate","m³/d"),c("handled","主机接收量|Host throughput","m³/d"),c("cum","累计产油|Cumulative oil","m³"),c("temp","首条回接管线末温|First tieback outlet temperature","°C"),c("power","设备与平台电力|Equipment and base load","kW"),c("energy","累计电耗|Cumulative electricity","MWh"),c("cash","期间净现金流|Period net cash","M USD"),c("npv","累计折现现金流|Cumulative discounted cash","M USD")];
function run(v,progress){
 const R=Phase3Reservoir,N=Phase3Network,F=Phase3Flow,imported=v.transfer||{};
 const years=v.years,nx=10,ny=8,wells=[{cell:0,type:"inject",value:v.injection}];for(let j=0;j<v.wells;j++)wells.push({cell:(ny-1)*nx+Math.floor((j+.5)*nx/v.wells),type:"produce",value:v.pressure-v.draw});
 const cfg={nx,ny,nz:1,length:v.size,width:v.size,thickness:v.thick,phi:v.phi,k:v.perm,initialPressure:v.pressure,injectRate:v.injection,producerBhp:v.pressure-v.draw,wells,seed:v.seed,...(imported.reservoir||{}),days:365*years,frames:Math.min(96,years*12),maxDt:15,muWater:v.agent?v.visc:.7};
 if(imported.reservoir && !imported.reservoir.wells)delete cfg.wells;
 if(imported.reservoir && !v.agent)cfg.muWater=imported.reservoir.muWater??.7;
 if((cfg.nx*cfg.ny*(cfg.nz||1))>900)throw RangeError("Project coupling supports at most 900 cells / 联算网格上限 900 格");
 const baseGraph=imported.network||null,graph=baseGraph?JSON.parse(JSON.stringify(baseGraph)):N.template(3);
 const sources=graph.nodes.filter(n=>n.type==="producer"),pipes=graph.nodes.filter(n=>n.type==="pipe"),hosts=graph.nodes.filter(n=>n.type==="fpso"||n.type==="platform");
 if(!sources.length||!hosts.length)throw RangeError("Need producing well and host / 管网需生产井与接收设施");
 const length=baseGraph?pipes.reduce((s,n)=>s+n.length,0):v.km;
 if(!baseGraph){pipes.forEach(n=>n.length=v.km/pipes.length);hosts.forEach(n=>n.cap=v.host/hosts.length);graph.nodes.filter(n=>n.type==="pump").forEach(n=>n.boost=v.boost);}
 const reservoirNodes=graph.nodes.filter(n=>n.type==="reservoir"),offsets=reservoirNodes.map(n=>baseGraph?n.pressure-cfg.initialPressure:0);
 const mean=f=>f.pressure.reduce((s,x)=>s+x,0)/f.pressure.length;
 const deliver=(q,pr)=>{reservoirNodes.forEach((n,j)=>n.pressure=pr+offsets[j]);for(const n of sources)n.potential=q/sources.length;return N.solve(graph);};
 const trial=R.run({...cfg,rateLimit:1e6},f=>progress(.25*f));
 const peakFrame=trial.frames.reduce((a,b)=>a.oilRate+a.waterRate>b.oilRate+b.waterRate?a:b),peak=peakFrame.oilRate+peakFrame.waterRate,peakNetwork=deliver(peak,mean(peakFrame)),limit=Math.max(0,peakNetwork.liquidM3d);
 const actual=limit<peak-.0001?R.run({...cfg,rateLimit:limit},f=>progress(.25+.45*f)):trial;
 const wellCount=actual.wells.length,capex=v.cap+v.drill*v.depth*wellCount/1e6+v.lineCost*length;
 let npv=-capex,cumulativeEnergy=0,previous=actual.frames[0],previousPower=0;const rows=[];
 for(const [j,f] of actual.frames.entries()){
   const q=f.oilRate+f.waterRate,net=q>1e-7?deliver(q,mean(f)):null,waterCut=q>0?100*f.waterRate/q:0;
   let temp=imported.flow?.seaC??4;
   if(net?.liquidM3d>=1){
     const line=net.nodes.find(n=>n.type==="pipe"&&n.liquidM3d>=1);
     if(line){
       const inlet=net.edges.filter(e=>e.to===line.id),heatCap=e=>e.liquidKgS*2200+e.gasKgS*2300,hc=inlet.reduce((s,e)=>s+heatCap(e),0);
       const inletC=hc?inlet.reduce((s,e)=>s+heatCap(e)*e.tempC,0)/hc:graph.sea;
       const lineConfig=pipes.find(n=>n.id===line.id);
       const flow=F.solve({...imported.flow,lengthKm:imported.flow?.lengthKm??lineConfig.length,liquidM3d:line.liquidM3d,waterCut,gasKgS:line.gasKgS,inletMPa:line.inletMPa,inletC});
       temp=flow.outletC;
     }
   }
   const power=v.platform+(net?.powerKW||0),dt=f.t-previous.t,electricity=(previousPower+power)*.5*dt*24/1000;cumulativeEnergy+=electricity;
   const deliveredFraction=q>0?Math.min(1,(net?.liquidM3d||0)/q):0;
   const sales=(f.cumOil-previous.cumOil)*deliveredFraction*v.price/1e6,injRate=actual.wells.filter(w=>w.type==="inject").reduce((s,w)=>s+w.value,0);
   const cost=electricity*v.powerPrice/1000+v.maint*dt/365+(v.agent?injRate*dt*v.agentCost/1e6:0);
   const margin=sales*(1-v.royalty/100)-cost,tax=Math.max(0,margin)*v.tax/100;
   let cash=margin-tax-(j===actual.frames.length-1?v.abex:0);if(j===0)cash=-capex;else npv+=cash/(1+v.discount/100)**(f.t/365);
   rows.push({t:f.t,pr:mean(f),oil:f.oilRate,liquid:q,handled:net?.liquidM3d||0,cum:f.cumOil,temp,power,energy:cumulativeEnergy,cash,npv});
   previous=f;previousPower=power;progress(.7+.3*j/(actual.frames.length-1));
 }
 const nProducers=actual.wells.filter(w=>w.type==="produce").length;
 const firstYear=rows.find(r=>r.t>=365-1e-7)||rows.at(-1);
 const handoff=nProducers>0&&firstYear.cum>0?{years,wells:nProducers,dayRate:firstYear.cum/365/nProducers,
 capacity:hosts.reduce((s,n)=>s+n.cap,0),oil:v.price,facility:v.cap,architecture:0,tieKm:length,pipeCost:v.lineCost,
 wellCost:v.drill*v.depth*wellCount/1e6/nProducers,fixed:v.maint+firstYear.energy*v.powerPrice/1000,variable:0,
 explore:0,geo:100,market:100,tax:v.tax,royalty:v.royalty,discount:v.discount,retire:v.abex,fx:1,gor:0,gas:0}:null;
 return {columns:cols,rows,handoff,metrics:[[bi("原始地质油量|Initial oil inventory"),actual.oilInPlace,"m³"],[bi("未受管网限制累计油量|Unconstrained cumulative oil"),trial.cumOil,"m³"],[bi("管网反馈液量上限|Network feedback cap"),limit,"m³/d"],[bi("受限累计产油|Constrained cumulative oil"),actual.cumOil,"m³"],[bi("采收率|Recovery"),actual.recovery*100,"%"],[bi("开建投资|Development capital"),capex,"M USD"],[bi("含退役项目净现值|NPV including retirement"),npv,"M USD"],[bi("相体积误差/PV|Phase balance error/PV"),actual.materialError,""]]};
}
register("lifecycle",{inputs,run,formula:"reservoir qpotential → network capacity → min(qpotential,qnetwork) → rerun IMPES → oil, water, power → CF → NPV",
limits:bi("有限体积预测全周期。先按峰值潜能解管网，把可交付液量作为全场井控限额重算，各期平均储层压力与产液量进入管网，首条生产回接管线的流量、入口压力与混合温度进入详细热模型。该支路无液流时显示海温。该单向限额迭代不解全隐式井筒压力耦合。购电含基荷；成本、税和价格恒定，固定期退役。导入的详细地质、网络和管线设置优先于对应简化输入。全年期统一由项目决定。|Full-life finite-volume forecast. Peak potential passes through the network to set a field liquid cap. Rerun the reservoir, then pass period mean reservoir pressure and liquid potential through the network. The first producing tieback supplies stream rates, inlet pressure and mixed temperature to the thermal model; a dormant line displays seawater temperature. One cap update approximates coupled controls. Power includes base load; prices, tax and costs are constant, with retirement at the selected horizon. Imported component settings override the corresponding simplified fields. Project duration sets the simulation horizon."),
refs:[["Peaceman · Grid-block well pressure","https://doi.org/10.2118/6893-PA"],["Fair market valuation model","https://www.boem.gov/oil-gas-energy/resource-evaluation/fair-market-valuation-methodology"]]});
})();

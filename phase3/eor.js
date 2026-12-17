(function(){
const {input:i,column:c,register,bi}=Phase3Suite;
const modes=["常规水驱|Waterflood","聚合物驱|Polymer","表面活性剂驱|Surfactant","CO₂ 驱|CO₂ flood","气水交替|WAG","蒸汽驱|Steamflood","SAGD 热量上限|SAGD heat budget","低矿化度水驱|Low-salinity water"];
const method=i("mode","驱替方案|Displacement method","",1,0,7,modes);
const cols=[c("t","时间|Time","d"),c("oil","方案累计产油|Case cumulative oil","m³"),c("base","基准累计产油|Waterflood cumulative oil","m³"),c("rf","采收率|Recovery","%"),c("increment","增量采收率|Incremental recovery","pp"),c("cost","注入成本|Injection cost","USD"),c("value","增量运营收益|Incremental margin","USD"),c("mob","端点流度比|Endpoint mobility ratio"),c("nc","毛管数|Capillary number"),c("pc","孔喉毛管压差|Throat capillary pressure","kPa")];
const params=[method,i("pv","连通孔隙体积|Connected pore volume","m³",50000,1000,1e7),i("q","注入地层体积率|Reservoir injection rate","m³/d",180,1,1000),i("days","注入时长|Duration","d",150,1,730),i("mu","初始油黏度|Initial oil viscosity","mPa·s",12,.3,100),i("agent","注入相有效黏度|Effective injectant viscosity","mPa·s",4,.025,80),i("sor","处理后实测残余油饱和度|Measured treated residual oil saturation","fraction",.16,.05,.4),i("wet","处理后水相端点相渗|Measured treated water endpoint","fraction",.35,.05,1),i("ift","油与驱替相界面张力|Interfacial tension","mN/m",18,.005,80),i("area","流通横截面积|Flow area","m²",400,25,5000),i("wag","WAG 气段占周期比例|Gas fraction of WAG cycle","%",40,0,100),i("hot","受热油有效黏度|Heated oil viscosity","mPa·s",2,.1,60),i("sorSteam","蒸汽油比（冷水当量）|Steam/oil ratio (cold water equivalent)","m³/m³",3,1,15),i("unitCost","处理注入单价|Treated injection cost","USD/m³",7,0,500),i("price","油价|Oil price","USD/m³",420,0,1500)];
params.push(i("angle","油水接触角（水相侧）|Oil–water contact angle through water","°",55,0,180),i("throat","等效孔喉半径|Effective throat radius","µm",8,.1,100));
for(const f of [i("perm","热区有效绝对渗透率|Heated absolute permeability","mD",800,1,10000),i("contact","有效泄油截面积|Effective drainage area","m²",1400,10,100000),i("contrast","油与蒸汽密度差|Oil–steam density contrast","kg/m³",750,10,1000)]){f.modes=[6];params.push(f);}
function simulate(v,mode){const n=32,sw0=.2,dx=v.pv/n,sw=new Float64Array(n).fill(sw0),rows=[];let time=0,oil=0,balance=0,nsteps=0;
const sor=[2,3,7].includes(mode)?v.sor:.25,krw=[2,7].includes(mode)?v.wet:.35,muOil=[5,6].includes(mode)?v.hot:v.mu;
for(let j=0;j<=40;j++){const end=v.days*j/40;while(time<end-1e-10){
 const gas=mode===3||(mode===4&&time%20<20*v.wag/100);
 const mi=mode===1||gas?v.agent:1,fw=s=>{const z=Math.min(1,Math.max(0,(s-sw0)/(1-sw0-sor))),a=krw*z*z/mi,b=.8*(1-z)**2/muOil;return a/(a+b);};
 const flux=Float64Array.from({length:n+1},(_,k)=>k===0?v.q:v.q*fw(sw[k-1]));
 let dt=Math.min(end-time,.42*dx/v.q,1);
 if(mode===4){const phase=time%20,change=phase<20*v.wag/100?20*v.wag/100:20;if(change-phase>1e-9)dt=Math.min(dt,change-phase);}
 for(let k=0;k<n;k++){const d=flux[k]-flux[k+1];if(d>1e-12)dt=Math.min(dt,.8*Math.max(1e-12,1-sor-sw[k])*dx/d);}
 if(++nsteps>90000||dt<1e-11)throw RangeError("Reduce injected pore volumes / 请降低注入孔隙体积倍数");
 const produced=(v.q-flux[n])*dt;for(let k=0;k<n;k++)sw[k]+=dt*(flux[k]-flux[k+1])/dx;oil+=produced;time+=dt;
 }
 const mi=mode===1||mode===3?v.agent:1;
 balance=Math.abs(oil-sw.reduce((s,x)=>s+(x-sw0)*dx,0));
 // Thermal options report the lesser of the displacement and supplied steam budgets.
 let saleable=mode===5||mode===6?Math.min(oil,v.q*time/v.sorSteam):oil;
 if(mode===6){
   const gravityRate=v.perm*9.869233e-16*.8*v.contact*v.contrast*9.80665/(v.hot*.001)*86400;
   saleable=Math.min(saleable,gravityRate*time);
 }
 rows.push({pc:2*v.ift*.001*Math.cos(v.angle*Math.PI/180)/(v.throat*1e-6)/1000,t:end,oil:saleable,rf:100*saleable/(v.pv*(1-sw0)),cost:v.q*time*(mode===0?1:v.unitCost),mob:krw*muOil/(.8*mi),nc:mi*.001*(v.q/86400/v.area)/(v.ift*.001),balance});}
return rows;}
register("eor",{inputs:params,columns:cols,run(v){const b=simulate(v,0),a=v.mode===0?b:simulate(v,v.mode);return {columns:cols,rows:a.map((r,j)=>({...r,base:b[j].oil,increment:r.rf-b[j].rf,value:(r.oil-b[j].oil)*v.price-(r.cost-b[j].cost)}))};},
formula:"∂Sw/∂t + (q/PV)∂fw/∂x = 0; fw = λw/(λw+λo); Nc = μu/σ",
limits:bi("32 格一维不可压缩上风有限体积；各方案共用初始含水 0.20 与初始油量。聚合物用输入黏度，表活剂与低盐驱用给定实测端点。界面张力与接触角用于计算毛管数和孔喉毛管压力；产量使用给定实测端点。CO₂ 与 WAG 为等效非混相驱替；WAG 周期 20 天。两种热采方案受蒸汽油比约束，SAGD 另受热区垂直达西重力泄油能力限制，未求蒸汽腔、相态或吸附。基准注水成本 1 USD/m³。|32-cell incompressible upwind displacement; initial water saturation 0.20 and oil inventory are shared. Polymer changes viscosity; surfactant and low salinity use supplied measured endpoints. IFT and contact angle determine capillary diagnostics. Oil recovery uses measured endpoints. CO₂ and 20-day WAG cycles approximate immiscible displacement. Both thermal cases are steam/oil constrained; SAGD adds a vertical Darcy gravity-drainage cap on a prescribed heated contact area. No chamber growth, adsorption or phase equilibrium. Baseline water costs 1 USD/m³."),
refs:[["Welge · Fractional flow","https://doi.org/10.2118/124-G"],["EOR methods and mobility control","https://www.netl.doe.gov/sites/default/files/2018-05/NT15533_FinalReport.pdf"]]});
})();

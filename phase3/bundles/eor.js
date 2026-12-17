globalThis.Phase3WorkerMain=function(){
globalThis.Phase3Math=(function(){
"use strict";
function bounded(x,lo,hi,name="input"){if(!Number.isFinite(x)||x<lo||x>hi)throw RangeError(`${name} ∉ [${lo}, ${hi}]`);return x;}
function bisect(f,a,b,tol=1e-9){let fa=f(a),fb=f(b);if(!Number.isFinite(fa+fb)||fa*fb>0)throw RangeError("Root not bracketed");if(!fa)return a;if(!fb)return b;for(let i=0;i<100;i++){const c=(a+b)/2,fc=f(c);if(!Number.isFinite(fc))throw RangeError("Nonfinite residual");if(Math.abs(fc)<tol||b-a<tol)return c;if(Math.sign(fc)===Math.sign(fa)){a=c;fa=fc;}else b=c;}return (a+b)/2;}
function rng(seed){let s=seed>>>0;return ()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return (s+.5)/4294967296;};}
function normal(r){return Math.sqrt(-2*Math.log(r()))*Math.cos(2*Math.PI*r());}
function quantile(sorted,p){bounded(p,0,1);if(!sorted.length)throw RangeError("Empty sample");const pos=p*(sorted.length-1),i=Math.floor(pos);return sorted[i]+(pos-i)*((sorted[i+1]??sorted[i])-sorted[i]);}
function rk4(f,t,y,h){const a=f(t,y),b=f(t+h/2,y+h*a/2),c=f(t+h/2,y+h*b/2),d=f(t+h,y+h*c);return y+h*(a+2*b+2*c+d)/6;}
function interpolate(xs,ys,x){if(xs.length<2||xs.length!==ys.length||xs.some((v,i)=>i&&v<=xs[i-1]))throw RangeError("Interpolation axis");bounded(x,xs[0],xs.at(-1));let j=1;while(j<xs.length-1&&xs[j]<x)j++;return ys[j-1]+(ys[j]-ys[j-1])*(x-xs[j-1])/(xs[j]-xs[j-1]);}
function integrate(xs,ys){if(xs.length!==ys.length||xs.length<2)throw RangeError("Integration axis");let s=0;for(let j=1;j<xs.length;j++){if(xs[j]<=xs[j-1])throw RangeError("Unordered axis");s+=(xs[j]-xs[j-1])*(ys[j-1]+ys[j])/2;}return s;}
function regress(x,y){if(x.length<2||x.length!==y.length)throw RangeError("Insufficient data");const mean=a=>a.reduce((s,n)=>s+n,0)/a.length,xb=mean(x),yb=mean(y),xx=x.reduce((s,v)=>s+(v-xb)**2,0);if(!xx)throw RangeError("No predictor variance");const slope=x.reduce((s,v,j)=>s+(v-xb)*(y[j]-yb),0)/xx,intercept=yb-slope*xb;return {slope,intercept,rmse:Math.sqrt(mean(x.map((v,j)=>(y[j]-slope*v-intercept)**2)))};}
function cg(multiply,b,tol=1e-10,max=500){const n=b.length,x=new Float64Array(n),r=Float64Array.from(b),p=r.slice(),dot=(a,c)=>a.reduce((s,v,j)=>s+v*c[j],0);let rr=dot(r,r),scale=Math.max(1,Math.sqrt(rr)),k=0;while(Math.sqrt(rr)>tol*scale&&k++<max){const ap=multiply(p),den=dot(p,ap);if(!(den>0))throw RangeError("Matrix must be positive definite");const alpha=rr/den;for(let j=0;j<n;j++){x[j]+=alpha*p[j];r[j]-=alpha*ap[j];}const next=dot(r,r);for(let j=0;j<n;j++)p[j]=r[j]+next/rr*p[j];rr=next;}if(Math.sqrt(rr)>tol*scale)throw RangeError("CG failed to converge");return {x,iterations:k,residual:Math.sqrt(rr)};}
function fvStep(amount,flux,dt){if(flux.length!==amount.length+1)throw RangeError("Face count");return Float64Array.from(amount,(v,i)=>v+dt*(flux[i]-flux[i+1]));}
function optimize1(f,lo,hi){for(let k=0;k<70;k++){let a=lo+(hi-lo)/3,b=hi-(hi-lo)/3;if(f(a)<f(b))hi=b;else lo=a;}return (lo+hi)/2;}
function gasDensity(pMPa,tempC,molarMass,z=1){return bounded(pMPa,1e-6,200)*1e6*molarMass/(8.314462618*(bounded(tempC,-270,650)+273.15)*z);}
return {bounded,bisect,rng,normal,quantile,rk4,interpolate,integrate,regress,cg,fvStep,optimize1,gasDensity,version:"3.0.0"};
})();
if(typeof module!=='undefined')module.exports=Phase3Math;

;
"use strict";
globalThis.Phase3Suite=(()=>{
 const labs={};
 const bi=s=>s.split("|");
 function input(key,label,unit,value,min,max,choices){return {key,label:bi(label),unit,value,min,max,choices:choices?.map(bi)};}
 function column(key,label,unit=""){return {key,label:bi(label),unit};}
 function register(id,spec){labs[id]={...spec,id};}
 function validate(spec,v){for(const f of spec.inputs){if(f.type==="text"){if(typeof v[f.key]!=="string"||v[f.key].length>30000)throw RangeError(f.key);continue;}
 const n=v[f.key];Phase3Math.bounded(n,f.min,f.max,f.key);if((f.choices||f.integer)&&!Number.isInteger(n))throw RangeError(f.key);}}
 function run(id,v,progress=()=>{}){const spec=labs[id];validate(spec,v);const r=spec.run(v,progress);if(!r.rows.length||r.rows.some(row=>r.columns.some(c=>!Number.isFinite(row[c.key]))))throw Error("Nonfinite output / 输出超出模型范围");return r;}
 const defaults=id=>Object.fromEntries(labs[id].inputs.map(f=>[f.key,f.value]));
 return {labs,input,column,bi,register,validate,run,defaults};
})();

;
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

};
Phase3WorkerMain();
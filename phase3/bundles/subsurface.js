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
const {register,input:i,column:c,bi}=Phase3Suite;const inputs=[i("mode","地下能源方案|Subsurface pathway","",0,0,3,["CO₂ 地质封存|CO₂ storage","地下储氢|Hydrogen storage","地下储气|Gas storage","退役油井取热|Geothermal well reuse"]),i("days","模拟时长|Duration","d",365,30,2000),i("vol","连通孔隙体积|Connected pore volume","m³",5e6,1e4,1e9),i("phi","孔隙度|Porosity","fraction",.2,.05,.4),i("h","储层厚度|Reservoir thickness","m",35,2,300),i("k","储层渗透率|Permeability","mD",150,1,5000),i("p","初始地层绝压|Initial absolute pressure","MPa",14,1,60),i("temp","地层温度|Reservoir temperature","°C",85,10,240),i("q","CO₂ 注入量|CO₂ injection","t/d",600,1,1e4),i("rho","CO₂ 地层密度|Reservoir CO₂ density","kg/m³",650,100,950),i("visc","盐水黏度|Brine viscosity","mPa·s",.6,.1,4),i("ct","总压缩系数|Total compressibility","1/MPa",.001,.00005,.01),i("sat","羽流等效饱和度|Effective plume saturation","fraction",.35,.05,.85),i("dis","假定溶解份额|Assumed dissolved fraction","%",12,0,80),i("res","假定残余份额|Assumed residual fraction","%",18,0,80),i("cost","CO₂ 输送和注入成本|CO₂ transport and injection cost","USD/t",18,0,300),i("pmax","储气最高绝压|Maximum gas pressure","MPa",21,1,80),i("z","储气平均压缩因子|Storage gas Z","",1,.4,1.7),i("gasRate","注采质量能力|Gas cycling capacity","t/d",40,.01,5000),i("cycle","半周期时长|Half cycle","d",60,1,365),i("flow","地热水流量|Geothermal flow","kg/s",15,.1,200),i("cold","地面回水温度|Return water temperature","°C",25,0,120),i("ua","井筒换热能力 UA|Well exchanger UA","kW/K",60,1,1000),i("retro","退役井改造投资|Well conversion capital","M USD",2,0,100),i("heat","售热价格|Delivered heat price","USD/MWh",45,0,500)];
const filter={q:[0],rho:[0],visc:[0],ct:[0],sat:[0],dis:[0],res:[0],cost:[0],k:[0],h:[0],pmax:[1,2],z:[1,2],gasRate:[1,2],cycle:[1,2],flow:[3],cold:[3],ua:[3],retro:[3],heat:[3],p:[0,1,2],phi:[0,3],temp:[1,2,3]};
for(const f of inputs)if(filter[f.key])f.modes=filter[f.key];
function e1(x){// Integral of exp(-t)/t: convergent series below 1, continued fraction above.
 if(x<1){let term=1,sum=0;for(let j=1;j<=50;j++){term*=-x/j;sum+=term/j;}return -Math.log(x)-.5772156649015329-sum;}
 let b=x+1,c=1e30,d=1/b,h=d;for(let j=1;j<=100;j++){const a=-j*j;b+=2;d=1/(a*d+b);c=b+a/c;const fac=c*d;h*=fac;if(Math.abs(fac-1)<1e-12)break;}return h*Math.exp(-x);}
function run(v){let rows=[],metrics=[],charts=[],columns=[c("day","时间|Time","d")];const dt=v.days/100;
if(v.mode===0){if(v.dis+v.res>100)throw RangeError("Trapping fractions exceed 100% / 封存份额超过 100%");
 const k=v.k*9.869233e-16,mu=v.visc*.001,alpha=k/(mu*v.phi*v.ct/1e6),rate=v.q*1000/v.rho/86400,dp=(r,t)=>t>0?mu*rate/(4*Math.PI*k*v.h)*e1(r*r/(4*alpha*t*86400))/1e6:0;
 columns.push(c("mass","累计注入|Injected mass","t"),c("mobile","构造圈闭内可动份额|Mobile structural inventory","t"),c("dissolved","溶解量|Dissolved","t"),c("residual","残余量|Residual","t"),c("radius","等效羽流半径|Plume radius","m"),c("bhp","井底绝压|Well pressure","MPa"),c("cost","输送与注入支出|Transport and injection spend","USD"));
 for(let j=0;j<=100;j++){const day=dt*j,mass=v.q*day,dissolved=mass*v.dis/100,residual=mass*v.res/100,radius=Math.sqrt((mass-dissolved)*1000/(Math.PI*v.h*v.phi*v.sat*v.rho));rows.push({day,mass,dissolved,residual,mobile:mass-dissolved-residual,radius,bhp:v.p+dp(.1,day),cost:mass*v.cost});}const end=rows.at(-1),maxR=Math.max(100,end.radius*2);charts.push({name:bi("压力扩散剖面|Pressure diffusion profile"),columns:[c("r","径向距离|Radius","m"),c("dp","压力增量|Pressure rise","MPa")],rows:Array.from({length:61},(_,j)=>{const r=.1*(maxR/.1)**(j/60);return {r,dp:dp(r,v.days)};})});metrics=[[bi("占用孔隙体积|Invaded fraction of pore volume"),100*Math.PI*end.radius**2*v.h*v.phi/v.vol,"%"],[bi("末期注入指数|End-time injectivity"),v.q/(end.bhp-v.p),"t/d/MPa"]];}
else if(v.mode===1||v.mode===2){if(v.pmax<=v.p)throw RangeError("Maximum pressure must exceed initial pressure / 最高压力须大于初压");
 const kgmol=v.mode===1?.00201588:.0160425,at=p=>v.vol*Phase3Math.gasDensity(p,v.temp,kgmol,v.z)/1000,base=at(v.p),cap=at(v.pmax);let stored=base,cumIn=0,cumOut=0,last=0;
 columns.push(c("p","库内绝压|Storage pressure","MPa"),c("stored","库内总质量|Total inventory","t"),c("working","已存工作气|Working inventory","t"),c("inj","累计注入|Total injected","t"),c("out","累计采出|Total withdrawn","t"));
 for(let j=0;j<=100;j++){const day=j*dt;while(last<day-1e-9){const phase=Math.floor((last+1e-9)/v.cycle),step=Math.min(day,(phase+1)*v.cycle)-last;if(phase%2===0){const m=Math.min(cap-stored,v.gasRate*step);stored+=m;cumIn+=m;}else{const m=Math.min(stored-base,v.gasRate*step);stored-=m;cumOut+=m;}last+=step;}rows.push({day,p:v.p*stored/base,stored,working:stored-base,inj:cumIn,out:cumOut});}
 metrics=[[bi("工作气容量|Working capacity"),cap-base,"t"],[bi("垫底气量|Cushion gas"),base,"t"],[bi("库存闭合误差|Inventory closure"),stored-base-cumIn+cumOut,"t"]];}
else{if(v.temp<=v.cold)throw RangeError("Reservoir temperature must exceed return / 地层温度须高于回水");
 const C=v.vol/v.phi*((1-v.phi)*2.2e6+v.phi*4.18e6),mcp=v.flow*4180,eff=-Math.expm1(-v.ua*1000/mcp),tau=C/(mcp*eff);
 columns.push(c("reservoir","地层温度|Reservoir temperature","°C"),c("out","产出温度|Produced temperature","°C"),c("power","供热功率|Heat supplied","MW"),c("energy","累计取热|Recovered heat","MWh"),c("cash","售热收入减改造投资|Heat revenue less conversion CAPEX","M USD"));
 for(let j=0;j<=100;j++){const day=j*dt,reservoir=v.cold+(v.temp-v.cold)*Math.exp(-day*86400/tau),out=v.cold+eff*(reservoir-v.cold),energy=C*(v.temp-reservoir)/3.6e9;rows.push({day,reservoir,out,power:mcp*(out-v.cold)/1e6,energy,cash:energy*v.heat/1e6-v.retro});}metrics=[[bi("换热器有效度|Exchanger effectiveness"),eff*100,"%"]];}
return {rows,columns,charts,metrics};}
register("subsurface",{inputs,run,formula:"Δp = μQ E₁[r²/(4αt)]/(4πkh); m = pVM/(ZRT); ε=1−exp(−UA/ṁcp); C dTr/dt=−εṁcp(Tr−Tin)",limits:bi("CO₂ 工况将无限含水层线源压力响应与圆盘羽流库存叠加；固定封存份额仅作物料分配，未模拟地球化学速率。储氢与天然气为恒温定容定 Z 储罐，无泄漏、混合和微生物。地热将岩水热容集总，井筒以恒 UA 换热；售热差额未扣泵耗、税费与运维。|CO₂ combines infinite-aquifer line-source pressure with a disk-shaped inventory. Prescribed trapping fractions are bookkeeping assumptions. Gas cycling uses an isothermal, constant-Z fixed-volume store without leakage, mixing or microbial losses. Geothermal uses lumped rock–water heat capacity and constant well UA; the revenue comparison excludes pump energy, taxes and operating costs."),refs:[["Theis · Pressure response to well discharge","https://doi.org/10.1029/TR016i002p00519"],["CO₂ storage resource estimation","https://www.netl.doe.gov/projects/files/EstimatingCarbonStorageResourcesinOffshoreGeologicEnvironments_081418.pdf"],["Lienhard · Heat transfer","https://ahtt.mit.edu/"]]});})();

};
Phase3WorkerMain();
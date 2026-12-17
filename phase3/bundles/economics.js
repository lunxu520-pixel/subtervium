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
const {register,input:i,column:c,bi}=Phase3Suite,{rng,normal,quantile,bisect}=Phase3Math;
const choices=["回接现有平台|Tieback","独立固定平台|Standalone platform","租赁 FPSO|Leased FPSO","购买 FPSO|Purchased FPSO"];
const inputs=[i("architecture","开发架构|Development concept","",0,0,3,choices),i("years","最长生产期|Production horizon","yr",15,1,30),i("wells","生产井数|Producing wells","",4,1,35),i("dayRate","每井首年日产油|Year-one oil per well","m³/d",450,1,20000),i("capacity","主机处理上限|Host oil capacity","m³/d",2500,1,1e5),i("decline","年有效递减|Effective annual decline","%",9,0,50),i("oil","首年油价|Initial oil price","USD/m³",420,1,3000),i("gas","气价|Gas price","USD/Sm³",.16,0,5),i("gor","产出气油比|Produced gas/oil ratio","Sm³/m³",35,0,1000),i("vol","油气价格年波动率|Annual price volatility","%",22,0,100),i("drift","年名义价格漂移|Nominal price drift","%",2,-20,30),i("geo","地质成功概率|Geological success","%",75,0,100),i("market","发现后商业成功概率|Commercial success given discovery","%",85,0,100),i("explore","当期勘探支出|Exploration at year zero","M USD",18,0,500),i("facility","共用处理设施投资|Common processing CAPEX","M USD",80,0,2000),i("wellCost","每口井投资|Capital per well","M USD",16,0,500),i("lease","FPSO 年租金|Annual FPSO lease","M USD/yr",10,0,250),i("fixed","固定运维成本|Fixed annual operating cost","M LC/yr",6,0,300),i("variable","变动成本|Variable lifting cost","LC/m³",35,0,500),i("fx","本币兑换美元|Currency conversion","USD/LC",1,.01,10),i("inflation","成本通胀率|Cost inflation","%",2,-5,20),i("royalty","销售额权利金|Gross royalty","%",8,0,50),i("tax","正现金利润税率|Positive cash margin tax","%",25,0,80),i("retire","弃置费|Abandonment","M USD",14,0,500),i("discount","名义折现率|Nominal discount rate","%",9,0,40),i("delay","开建前等待|Delay to construction","yr",0,0,5),i("trials","样本数|Trials","",250,50,2000),i("seed","随机种子|Random seed","",914,1,1e8)];
const costOptions=[i("tieKm","回接管线长度|Tieback pipeline length","km",12,.1,100),i("pipeCost","回接管线单位造价|Tieback installed cost","M USD/km",1,.01,10),i("jacket","固定平台导管架投资|Fixed jacket capital","M USD",45,0,1500),i("mobilize","租船动员费|Leased vessel mobilization","M USD",12,0,400),i("hull","FPSO 船体购置|FPSO hull purchase","M USD",90,0,2000)];
costOptions.forEach((f,j)=>{f.optionKey="architecture";f.modes=[[0],[0],[1],[2],[3]][j];inputs.push(f);});
for(const f of inputs.filter(f=>["years","wells","delay","trials","seed"].includes(f.key)))f.integer=true;
const columns=[c("year","项目年份|Project year","yr"),c("oil","产油|Produced oil","m³"),c("revenue","销售额|Revenue","M USD"),c("capex","投资|Capital expenditure","M USD"),c("opex","运营费|Operating cost","M USD"),c("tax","税费及权利金|Tax and royalties","M USD"),c("abandon","弃置支出|Abandonment","M USD"),c("cash","净现金流|Net cash","M USD")];
function ledger(v,series,price=v.oil,skipExploration=false){
const rows=[];const add=(year,extra={})=>{const row={year,oil:0,revenue:0,capex:0,opex:0,tax:0,abandon:0,...extra};row.cash=row.revenue-row.capex-row.opex-row.tax-row.abandon;rows.push(row);};
add(0,{capex:skipExploration?0:v.explore});for(let j=1;j<=v.delay;j++)add(j);
const first=v.delay+1,nom=y=>(1+v.inflation/100)**y,df=y=>(1+v.discount/100)**-y;
const facility=v.facility+[v.tieKm*v.pipeCost,v.jacket,v.mobilize,v.hull][v.architecture];
add(first,{capex:(facility*.6+v.wells*v.wellCost*.25)*nom(first)});
add(first+1,{capex:(facility*.4+v.wells*v.wellCost*.75)*nom(first+1)});
let pv=rows.reduce((s,r)=>s+r.cash*df(r.year),0),best=-Infinity,end=0;
for(let j=0;j<v.years;j++){
 const year=first+2+j,oil=365*Math.min(v.capacity,v.wells*v.dayRate*(1-v.decline/100)**j);
 const [po,pg]=series?.[j]||[(1+v.drift/100)**j,(1+v.drift/100)**j];
 const revenue=oil*(price*po+v.gor*v.gas*pg)/1e6,opex=((v.fixed+oil*v.variable/1e6)*v.fx+(v.architecture===2?v.lease:0))*nom(year);
 const royalty=revenue*v.royalty/100,tax=royalty+Math.max(0,revenue-royalty-opex)*v.tax/100;
 add(year,{oil,revenue,opex,tax});pv+=rows.at(-1).cash*df(year);
 const withRetirement=pv-v.retire*nom(year)*df(year);if(withRetirement>best){best=withRetirement;end=j+1;}
}
// Production cessation uses the deterministic plan, so Monte Carlo does not look ahead.
const take=series?series.horizon:end;rows.length=first+2+take;
const last=rows.at(-1);last.abandon=v.retire*nom(last.year);last.cash-=last.abandon;
let cumulative=0,peak=0;for(const row of rows){cumulative+=row.cash;peak=Math.max(peak,-cumulative);}
return {npv:rows.reduce((s,r)=>s+r.cash*df(r.year),0),rows,life:take,peak};
}
function run(v,progress){const plan=ledger(v),r=rng(v.seed),p=v.geo*v.market/10000,npvs=[];
for(let k=0;k<v.trials;k++){if(k%100===0)progress(k/v.trials);const success=r()<p,paths=[[1,1]],vol=v.vol/100,log=Math.log1p(v.drift/100)-vol**2/2;
 for(let y=1;y<v.years;y++){const z=normal(r),zg=.6*z+.8*normal(r);paths.push([paths[y-1][0]*Math.exp(log+vol*z),paths[y-1][1]*Math.exp(log+vol*zg)]);}paths.horizon=plan.life;npvs.push(success?ledger(v,paths).npv:-v.explore);}
npvs.sort((a,b)=>a-b);
const emv=(s)=>{const a=ledger(s);return s.geo*s.market/10000*(a.npv+s.explore)-s.explore;};
const value=emv(v),prices=x=>ledger(v,null,x).npv;let be=null;if(prices(0)>=0)be=0;else if(prices(10000)>0)be=bisect(prices,0,10000,1e-7);
const draw=[-1,1].map(s=>v.oil*Math.exp(Math.log1p(v.drift/100)-.5*(v.vol/100)**2+s*v.vol/100));
const defer=draw.reduce((s,price)=>s+Math.max(0,emv({...v,oil:price}))/2,0)/(1+v.discount/100);
const risk=Array.from({length:51},(_,k)=>({pct:2*k,npv:quantile(npvs,k/50)}));
const sens=["oil","facility","dayRate","wellCost","fx"].map(key=>({label:inputs.find(i=>i.key===key).label,low:emv({...v,[key]:v[key]*.85})-value,high:emv({...v,[key]:v[key]*1.15})-value})).sort((a,b)=>Math.abs(b.high-b.low)-Math.abs(a.high-a.low));
return {columns,rows:plan.rows,charts:[{name:bi("风险累计分布|Risk quantiles"),columns:[c("pct","升序百分位|Ascending percentile","%"),c("npv","净现值|NPV","M USD")],rows:risk}],bars:sens,
metrics:[[bi("成功方案 NPV|Success-case NPV"),plan.npv,"M USD"],[bi("决策树 EMV|Decision-tree EMV"),value,"M USD"],[bi("样本亏损概率|Simulated loss frequency"),100*npvs.filter(x=>x<0).length/npvs.length,"%"],[bi("资金需求峰值|Peak funding"),plan.peak,"M USD"],[bi("经济生产期|Economic producing life"),plan.life,"yr"],[bi("盈亏平衡油价|Break-even oil price"),be,"USD/m³"],[bi("等一年后择机投资的现值|One-year wait-and-decide value"),defer,"M USD"]]};
}
register("economics",{inputs,run,formula:"EMV = pgeo pcommercial (NPVsuccess + Cexpl) − Cexpl; Pt+1/Pt = exp[ln(1+g) − σ²/2 + σZ]",
limits:bi("建设投资分两年支付；共用处理设施资本之外，回接、固定平台、租船与购船分别计管线、导管架、动员或船体购置费；租船另计年租金。税制为可调教学现金利润税，无折旧与亏损结转。成本随通胀和汇率计算；气价与油价冲击相关系数 0.6。先按期望价格选定退役年份，随机路径使用同一生产计划。等待选项为等概率两情景决策值，无风险中性定价。|Capital is staged over two years. Add installed line, jacket, mobilization or hull cost to common processing CAPEX for the selected concept; leasing incurs annual rent. Adjustable illustrative cash-margin tax without depreciation or loss carryforward. Costs reflect inflation and FX. Oil and gas log shocks have correlation 0.6. The deterministic retirement plan is held fixed across random paths. Deferral uses a two-state decision tree with equal weights and no risk-neutral pricing."),refs:[["Fair market valuation","https://www.boem.gov/oil-gas-energy/resource-evaluation/fair-market-valuation-methodology"]]});globalThis.Phase3Ledger=ledger;
})();

};
Phase3WorkerMain();
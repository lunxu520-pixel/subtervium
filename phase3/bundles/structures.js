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
const {register,input:i,column:c,bi}=Phase3Suite;
const inputs=[i("H","波高|Wave height","m",2,.01,12),i("T","波周期|Wave period","s",9,3,25),i("depth","水深|Water depth","m",80,8,3000),i("z","测点水面下深度|Sensor depth","m",8,0,500),i("u","恒定海流|Steady current","m/s",.5,-3,3),i("D","管外径|Pipe OD","m",.35,.05,2),i("wall","当前壁厚|Measured wall","mm",18,2,100),i("min","允许最低壁厚|Minimum wall","mm",10,1,95),i("cr","腐蚀速率|Corrosion rate","mm/yr",.25,.001,5),i("span","自由悬跨长度|Free span","m",15,1,100),i("cd","阻力系数|Drag coefficient","",1,.1,3),i("cm","惯性系数|Inertia coefficient","",2,.2,4),i("hor","系泊水平分力|Horizontal mooring tension","kN",200,1,5000),i("weight","系泊湿线重|Submerged mooring weight","kN/m",1,.05,10),i("sn","参考应力幅范围|Reference stress range","MPa",100,1,500),i("life","参考应力对应寿命|Reference endurance","cycles",1e6,100,1e9),i("m","S–N 斜率|S–N slope","",3,2,6)];
function run(v){
if(v.z>v.depth||v.wall*.002>=v.D||v.min>v.wall)throw RangeError("Check sensor depth and wall thickness / 检查测点及壁厚");
const g=9.80665,rho=1025,w=2*Math.PI/v.T,k=Phase3Math.bisect(x=>g*x*Math.tanh(x*v.depth)-w*w,1e-9,4),wave=2*Math.PI/k;if(k*v.H/2>.25||v.H/v.depth>.3)throw RangeError("Beyond the small-amplitude envelope / 超出小振幅波范围");
const di=v.D-.002*v.wall,I=Math.PI*(v.D**4-di**4)/64,steel=Math.PI*(v.D**2-di**2)/4,disp=Math.PI*v.D**2/4,E=2e11;
const mass=7850*steel+850*Math.PI*di**2/4+rho*disp,fn=Math.PI/(2*v.span**2)*Math.sqrt(E*I/mass),ratio=1/(v.T*fn),amp=1/Math.hypot(1-ratio**2,.06*ratio);
const decay=Math.exp(-k*v.z)*(1+Math.exp(-2*k*(v.depth-v.z)))/(-Math.expm1(-2*k*v.depth));
const rows=Array.from({length:121},(_,j)=>{const t=3*v.T*j/120,phase=w*t,eta=v.H/2*Math.cos(phase),ux=v.H/2*w*decay*Math.cos(phase),a=-v.H/2*w*w*decay*Math.sin(phase);
const u=v.u+ux,drag=.5*rho*v.cd*v.D*Math.abs(u)*u,inertia=rho*v.cm*disp*a,total=drag+inertia;
return {t,eta,u,a,load:total,deflect:5*total*v.span**4/(384*E*I)*1000,stress:total*v.span**2/8*v.D/(2*I)/1e6};});
const stresses=rows.map(r=>r.stress),stressRange=Math.max(...stresses)-Math.min(...stresses),cycles=stressRange>0?v.life*(v.sn/stressRange)**v.m:Infinity;
for(const r of rows)r.damage=r.t/(v.T*cycles);
const ac=v.hor/v.weight,xTD=ac*Math.acosh(1+v.depth/ac),cat=Array.from({length:61},(_,j)=>{const x=xTD*j/60;return {x,z:ac*(Math.cosh(x/ac)-1),tension:v.hor*Math.cosh(x/ac)};});
return {rows,columns:[c("t","时间|Time","s"),c("eta","水面位移|Surface elevation","m"),c("u","局部水平流速|Horizontal velocity","m/s"),c("a","水平加速度|Horizontal acceleration","m/s²"),c("load","Morison 线载荷|Morison line load","N/m"),c("deflect","跨中准静态位移|Quasistatic midspan displacement","mm"),c("stress","跨中弯曲应力|Midspan bending stress","MPa"),c("damage","线性疲劳损伤|Miner damage")],charts:[{name:bi("系泊悬链线|Mooring catenary"),rows:cat,columns:[c("x","距触地点|Distance from touchdown","m"),c("z","海床以上高度|Height above bed","m"),c("tension","有效张力|Effective tension","kN")]},{name:bi("悬挂立管轴向位移|Suspended riser axial displacement"),rows:Array.from({length:41},(_,j)=>{const depth=v.depth*j/40,wsub=(7850*steel+850*Math.PI*di**2/4-rho*disp)*g;return {depth,tension:wsub*(v.depth-depth)/1000,elongation:wsub*(v.depth*depth-depth*depth/2)/(E*steel)*1000};}),columns:[c("depth","距顶端深度|Depth below top","m"),c("elongation","轴向位移|Axial displacement","mm"),c("tension","静有效张力|Static effective tension","kN")]}],metrics:[[bi("波长|Wavelength"),wave,"m"],[bi("管跨第一固有频率|First span frequency"),fn,"Hz"],[bi("涡脱落频率（St=0.2）|Shedding frequency (St=0.2)"),.2*Math.abs(v.u)/v.D,"Hz"],[bi("线性谐振放大系数|Harmonic amplification"),amp,""],[bi("立管静悬重|Static suspended riser weight"),(7850*steel+850*Math.PI*di**2/4-rho*disp)*g*v.depth/1000,"kN"],[bi("腐蚀剩余寿命|Corrosion remaining life"),(v.wall-v.min)/v.cr,"yr"],[bi("每周期疲劳损伤|Damage per wave cycle"),1/cycles,""]]};
}
register("structures",{inputs,run,formula:"ω²=gk tanh(kh); f=ρCD D|u|u/2 + ρCM πD²a/4; z=a[cosh(x/a)−1]; Dfat=Σn/N",limits:bi("小振幅单色波叠加稳流。局部 Morison 线载荷均布到简支管跨；位移为准静态响应。另报单自由度、阻尼比 3% 的谐振指标。恒力系泊，忽略海床摩擦。恒幅弯曲应力范围用于 S–N 估算，未计热点、海况谱或涡激锁定响应。|Linear monochromatic wave plus current. Local Morison load is uniform along a simply supported span; displacement is quasistatic. A separate 3%-damped oscillator gives a harmonic response indicator. Static catenary neglects seabed friction. Constant-amplitude stress ranges exclude hotspot concentration, sea spectra and VIV lock-in response."),refs:[["Coastal Engineering Manual","https://www.publications.usace.army.mil/USACE-Publications/Engineer-Manuals/"],["Morison et al. · The force exerted by surface waves on piles","https://doi.org/10.2118/950149-G"],["Miner · Cumulative damage","https://doi.org/10.1115/1.4009458"]]});
})();

};
Phase3WorkerMain();
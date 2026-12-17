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
const surveys=["main,0,0,0\nmain,700,0,0\nmain,1250,32,65\nmain,1800,68,80\nmain,2400,88,90","main,0,0,0\nmain,2600,0,0","main,0,0,0\nmain,700,0,0\nmain,1400,60,85\nmain,2100,90,90\nmain,2600,90,90","main,0,0,0\nmain,800,0,0\nmain,1600,55,80\nmain,2300,75,80\nB,1600,55,80\nB,2050,82,130\nB,2450,85,145"];
const inputs=[{key:"survey",label:bi("测站表：井支、测深 m、井斜 °、方位 °。支井首行须与主井分支点一致。|Survey stations: branch, MD m, inclination °, azimuth °. Start branches at a matching main survey station."),type:"text",value:surveys[0],presets:surveys,presetNames:["定向|Directional","直井|Vertical","水平|Horizontal","多分支|Multilateral"].map(bi)},i("mud","泥浆密度|Mud density","kg/m³",1180,700,2400),i("q","泵排量|Pump flow","L/s",25,2,100),i("hole","井眼直径|Hole diameter","m",.216,.1,.55),i("pipe","钻杆外径|Pipe outside diameter","m",.127,.04,.3),i("id","钻杆内径|Pipe inside diameter","m",.103,.02,.28),i("rheo","流变模型|Rheology","",2,0,2,["宾汉|Bingham","幂律|Power law","赫谢尔–巴尔克利|Herschel–Bulkley"]),i("yield","屈服应力|Yield stress","Pa",5,0,50),i("pv","塑性黏度|Plastic viscosity","Pa·s",.025,.001,.5),i("k","稠度系数|Consistency","Pa·sⁿ",.24,.001,3),i("n","流性指数|Flow index","",.65,.3,1),i("mu","钻柱接触摩擦系数|String friction coefficient","",.18,0,.6),i("wob","钻压|Weight on bit","kN",80,1,400),i("rpm","转速|Rotary speed","rpm",95,10,300),i("torque","钻头扭矩|Bit torque","kN·m",4,.1,40),i("rop","实测钻速|Measured penetration rate","m/h",12,.1,100),i("dcut","岩屑粒径|Cuttings diameter","mm",2,.1,8),i("pore","孔压梯度|Pore-pressure gradient","kPa/m",10.5,5,22),i("frac","破裂压力梯度|Fracture gradient","kPa/m",17,8,35),i("span","假定无支撑长度|Unsupported span","m",10,1,40)];
const columns=[c("md","测深|Measured depth","m"),c("tvd","垂深|True vertical depth","m"),c("east","东向|Easting","m"),c("north","北向|Northing","m"),c("ecd","当量循环密度|ECD","kg/m³"),c("p","环空压力|Annulus gauge pressure","MPa"),c("pore","孔压|Pore pressure","MPa"),c("frac","破裂压力|Fracture pressure","MPa"),c("loss","循环沿程压耗|Circulation friction","MPa"),c("drag","累计接触摩阻|Cumulative drag","kN"),c("torque","累计旋转扭矩|Cumulative torque","kN·m")];
function run(v){
 if(v.id>=v.pipe||v.pipe>=v.hole||v.frac<=v.pore)throw RangeError("Require ID < pipe OD < hole and pore < fracture / 检查管径与压力窗口");
 const groups=new Map();for(const line of v.survey.trim().split(/\r?\n/)){const parts=line.trim().split(",");if(parts.length!==4||parts.slice(1).some(s=>!s.trim()))throw RangeError("Survey CSV / 测站四列");const [name,...nums]=parts,[md,inc,az]=nums.map(Number);if(!/^[\w-]{1,16}$/.test(name)||![md,inc,az].every(Number.isFinite)||md<0||md>15000||inc<0||inc>120||az<0||az>360)throw RangeError("Invalid survey station / 测站范围错误");if(!groups.has(name))groups.set(name,[]);groups.get(name).push({md,inc,az});}
 if(v.survey.split("\n").length>120||groups.size>8)throw RangeError("Max 120 stations, 8 branches");
 const area=d=>Math.PI*d*d/4,ann=area(v.hole)-area(v.pipe),vel=v.q*.001/ann,dh=v.hole-v.pipe;
 function loss(d,u,model){const sr=8*u/d,tau=model===0?v.yield+v.pv*sr:(model===2?v.yield:0)+v.k*sr**v.n,ap=tau/sr,re=v.mud*u*d/ap,f=re<2300?64/re:.3164*re**-.25;return {grad:f*v.mud*u*u/(2*d),ap};}
 const annular=loss(dh,vel,v.rheo),inside=loss(v.id,v.q*.001/area(v.id),v.rheo);
 const slip=Phase3Math.bisect(u=>{const re=v.mud*u*v.dcut*.001/annular.ap,cd=re<1000?24/re*(1+.15*re**.687):.44;return .75*cd*v.mud*u*u/((2650-v.mud)*9.80665*v.dcut*.001)-1;},1e-10,10);
 const A=area(v.pipe)-area(v.id),wt=(7850-v.mud)*9.80665*A/1000,EI=2e11*Math.PI*(v.pipe**4-v.id**4)/64;
 const mse=(v.wob*1000+2*Math.PI*(v.rpm/60)*v.torque*1000/(v.rop/3600))/area(v.hole)/1e6;
 const branches=[],mainStations=new Map(),angles=a=>a*Math.PI/180;
 for(const [name,stations] of groups){if(stations.length<2)throw RangeError("At least two surveys per branch");
 const start=stations[0],root=branches.length===0;if(root&&start.md!==0)throw RangeError("Main survey must start at MD 0");
 const tie=root?{md:0,east:0,north:0,tvd:0,drag:0,torque:v.torque}:mainStations.get(start.md);
 if(!tie||(!root&&(tie.inc!==start.inc||tie.az!==start.az)))throw RangeError("Branch tie-in must match main MD, inclination and azimuth");
 const rows=[];let state={...tie},tension=v.wob;
 for(let j=0;j<stations.length;j++){const b=stations[j],a=stations[Math.max(0,j-1)],ds=b.md-a.md;if(j&&ds<=0)throw RangeError("MD must increase in each branch");
 const ia=angles(a.inc),ib=angles(b.inc),aa=angles(a.az),ab=angles(b.az),dog=Math.acos(Math.max(-1,Math.min(1,Math.cos(ia)*Math.cos(ib)+Math.sin(ia)*Math.sin(ib)*Math.cos(aa-ab))));
 if(dog>Math.PI-.01)throw RangeError("Dogleg singularity");const rf=dog<1e-8?1:2*Math.tan(dog/2)/dog;
 const axial=wt*ds*Math.cos((ia+ib)/2),contact=Math.abs(wt*ds*Math.sin((ia+ib)/2))+Math.abs(tension)*dog; tension+=axial;
 const tvd=state.tvd+ds*rf*.5*(Math.cos(ia)+Math.cos(ib));if(tvd<0)throw RangeError("Negative TVD");
 state={md:b.md,east:state.east+ds*rf*.5*(Math.sin(ia)*Math.sin(aa)+Math.sin(ib)*Math.sin(ab)),north:state.north+ds*rf*.5*(Math.sin(ia)*Math.cos(aa)+Math.sin(ib)*Math.cos(ab)),tvd,drag:state.drag+v.mu*contact,torque:state.torque+v.mu*contact*v.pipe/2,inc:b.inc,az:b.az};
 const p=v.mud*9.80665*tvd/1e6+annular.grad*b.md/1e6;
 rows.push({...state,p,pore:v.pore*tvd/1000,frac:v.frac*tvd/1000,ecd:tvd>0?p*1e6/(9.80665*tvd):v.mud,loss:(annular.grad+inside.grad)*b.md/1e6});
 if(root)mainStations.set(b.md,{...state});}
 branches.push({name,rows});}
 const rheology=Array.from({length:40},(_,j)=>{const shear=1+j*12;return {shear,b:v.yield+v.pv*shear,pl:v.k*shear**v.n,hb:v.yield+v.k*shear**v.n};});
 const rate=Array.from({length:21},(_,j)=>{const rpm=40+j*8,den=mse*1e6*area(v.hole)-v.wob*1000;return {rpm,rop:2*Math.PI*rpm/60*v.torque*1000*3600/den};});
 return {columns,rows:branches[0].rows,paths:branches.map(b=>({name:b.name,points:b.rows.map(r=>[r.east,r.north,r.tvd])})),charts:[...branches.slice(1).map(b=>({name:[b.name,b.name],columns,rows:b.rows})),{name:bi("流变曲线|Rheograms"),columns:[c("shear","剪切速率|Shear rate","s⁻¹"),c("b","宾汉|Bingham","Pa"),c("pl","幂律|Power law","Pa"),c("hb","赫谢尔–巴尔克利|Herschel–Bulkley","Pa")],rows:rheology},{name:bi("恒比能转速扫描|Constant-MSE speed scan"),columns:[c("rpm","转速|Rotary speed","rpm"),c("rop","钻速|Penetration rate","m/h")],rows:rate}],metrics:[[bi("钻头机械比能|Bit MSE"),mse,"MPa"],[bi("垂直环空净上返速度|Vertical net transport velocity"),vel-slip,"m/s"],[bi("欧拉屈曲临界载荷|Euler critical load"),Math.PI**2*EI/v.span**2/1000,"kN"],[bi("模型超出压力窗口测站数|Survey stations outside window"),branches.reduce((s,b)=>s+b.rows.filter(r=>r.tvd>0&&(r.p<r.pore||r.p>r.frac)).length,0),""]]};
}
register("drilling-system",{inputs,run,formula:"Δr = ΔMD RF(u₁+u₂)/2; RF=2 tan(β/2)/β; τ=τ₀+Kγⁿ; Pcr=π²EI/L²",limits:bi("每条井支独立循环。水力模型用水力直径、等效剪切速率和表观黏度，转捩采用简化摩阻。钻柱接触采用重量与狗腿张力的标量叠加近似。岩屑为稀相球形单颗粒垂直滑移。屈曲指标针对假定的铰支跨度；不含井壁接触失稳。压力窗口为用户给定静态梯度，没有井控操作程序。|Each branch is circulated separately. Hydraulic diameter and apparent viscosity approximate non-Newtonian friction. Contact force adds weight and tension–dogleg magnitudes. Dilute spherical cuttings settle vertically. Euler load applies to a hypothetical pinned span. Pressure gradients are user supplied and static; field well-control transients require separate models."),refs:[["Shor · Borehole hydraulics","https://romanshor.github.io/Introduction-to-Drilling-Engineering/main/chapters/chapter07_borehole_hydraulics.html"],["Shor · Advanced directional drilling","https://romanshor.github.io/Introduction-to-Drilling-Engineering/main/chapters/chapter13_advanced_dd.html"]]});
})();

};
Phase3WorkerMain();
"use strict";
globalThis.OffshoreFuture=(function(){
 if(typeof module!=="undefined"&&module.exports){
   if(!globalThis.studyLibrary)require("../study-library.js");
   require("../catalog-wells.js");require("../catalog-operations.js");require("../catalog-marine.js");
 }
 const tool=id=>studyLibrary.tools.find(x=>x.id===id).calc;
 const pump=tool("pump-shaft"),electrify=tool("electrification"),ocean=marineTools.find(m=>m.id==="ocean-pressure").calc;
 const cases={};
 const input=(name,unit,value,min,max)=>({name,unit,value,min,max});
 const fixed=u=>[u,u,1],h=fixed("h"),kWh=fixed("kWh"),Lps=["L/s","US gal/min",60/3.785411784],hours=["h","h",1];
 const efficiency=input("效率|Efficiency","pct",75,1,100);
 function add(id,title,formula,scope,inputs,outputs,calc){cases[id]={title,formula,scope,inputs,outputs,calc};}
 add("electric","直流供电压降|DC feeder drop","R=2Lr, ΔV=IR, Ploss=I²R",
 "等截面双导体，恒定电流及工作温度。未计变流器、绝缘和启停瞬态。|Two uniform conductors with fixed current and temperature. Excludes converters, insulation and startup transients.",
 [input("单程距离|One-way length","km",20,0,200),input("负载电流|Load current",fixed("A"),12,0,500),input("单导体单位长度电阻|Resistance per conductor length",fixed("Ω/km"),.15,.001,5)],
 [["回路压降|Loop drop",fixed("V")],["电缆损耗|Cable loss","kW"]],([l,i,r])=>[2*l*i*r,2*l*i*i/1000]);
 add("boost","混合流功率量级|Mixture power estimate","P≈Qmix Δp/η",
 "以入口实际总体积流量作等体积近似，仅适用于体积变化小的筛查。高含气率、气体压缩和段塞需多相泵图。|Treat inlet mixture volume as constant. Only for small volume changes. High gas fractions, compression and slugs require multiphase pump maps.",
 [input("混合流量|Mixture flow",Lps,80,0,500),input("增压压差|Pressure rise","MPa",4,0,25),efficiency],
 [["近似轴功率|Approximate shaft power","kW"]],([q,dp,eff])=>[pump({q:q/1000,dp,eff}).power]);
 add("compression","单级压缩功|Single-stage compression","T₂=T₁[1+(r^((κ−1)/κ)−1)/η], P=ṁcp(T₂−T₁)",
 "压比用绝压。定比热、理想气体、绝热单级，忽略液滴与机械损失。高压湿气需真实气体模型。|Absolute pressure ratio. Ideal gas, constant heat capacity and adiabatic stage. Excludes droplets and mechanical losses. Wet high-pressure gas requires real-gas properties.",
 [input("压比|Pressure ratio","one",1.8,1,4),input("吸入温度|Suction temperature","C",15,-40,120),input("质量流率|Mass flow","kgps",25,0,300),input("比热比 κ|Heat capacity ratio","one",1.3,1.01,1.67),input("比热 cp|Specific heat",fixed("kJ/(kg·K)"),2.3,.1,10),efficiency],
 [["气体压缩功率|Gas power","kW"],["出口温度|Discharge temperature","C"]],([r,t,q,k,cp,e])=>{const dt=(t+273.15)*(r**((k-1)/k)-1)*100/e;return [q*cp*dt,t+dt];});
 add("separation","液相平均停留时间|Liquid residence time","τ=Vliq/Qliq",
 "稳定体积流量、充分利用液相工作容积。结果无法判定夹带率、液滴分离效率或段塞容量。|Steady flow with the full active liquid volume available. Does not resolve carryover, droplet efficiency or slug capacity.",
 [input("液相流量|Liquid flow",Lps,35,1,300),input("液相工作容积|Active liquid volume","m3",6,.1,200)],
 [["平均停留时间|Mean residence",fixed("min")]],([q,v])=>[v*1000/q/60]);
 add("injection","注入指数响应|Injectivity response","q=J max(Pbh−Pr,0)",
 "同一深度基准，稳定单相线性注入，禁止倒流。未计算破裂压力、堵塞及水驱增油。|Common pressure datum and steady single-phase injectivity with no backflow. Excludes fracturing, plugging and oil response.",
 [input("井底压力|Bottomhole pressure","MPa",30,0,70),input("储层压力|Reservoir pressure","MPa",25,0,70),input("注入指数|Injectivity",["m³/d/MPa","bbl/d/psi",6.28981077/145.0377377],180,.1,5000)],
 [["注水量|Water injection","m3d"]],([p,r,j])=>[Math.max(0,p-r)*j]);
 add("unmanned","天气等待对可用率的影响|Weather delay and availability","A=MTBF/(MTBF+Twait+Trepair)",
 "单设备交替运行与修复，等待时间只计一次。未模拟平台联锁、共同失效或远程自主能力。|One alternating renewal process. Waiting is counted once. No platform interlocks, common failures or autonomy prediction.",
 [input("平均等候|Mean delay",h,48,0,480),input("平均运行间隔|Mean up time",h,3000,1,100000),input("平均修复时间|Mean repair time",h,12,0,500)],
 [["稳态可用率|Steady availability","pct"]],([w,m,r])=>[100*m/(m+w+r)]);
 add("auv","电池能量与航程|Energy and track length","t=E(1−f)/P, L=3.6vt",
 "静水、匀速、给定平均总功率，里程包括往返。未扣除潜浮、转弯与重复测线。|Still water at fixed speed and mean total power. Track includes the return. Dives, turns and repeated passes are excluded.",
 [input("电池能量|Battery energy",kWh,40,1,200),input("预留比例|Reserve fraction","pct",20,0,100),input("平均功率|Mean power","kW",2,.1,50),input("航速|Speed","mps",1.5,.1,5)],
 [["总航程|Total track","km"],["航时|Duration",hours]],([e,f,p,v])=>{const t=e*(1-f/100)/p;return [3.6*v*t,t];});
 add("rov","横流缆线阻力|Cross-flow tether drag","F=½ρCdDLu²",
 "均匀垂直横流作用于直缆，海水密度 1025 kg/m³。缆形、自重和车辆阻力另计。|Uniform normal flow over a straight tether in 1,025 kg/m³ seawater. Catenary, weight and vehicle drag are excluded.",
 [input("法向流速|Normal current","mps",.8,0,3),input("浸水长度|Immersed length","m",150,1,5000),input("外径|OD","mm",24,1,100),input("阻力系数|Drag coefficient","one",1.1,.1,3)],
 [["横向力|Transverse force","kN"]],([v,l,d,c])=>[.5*1025*c*d*l*v*v/1e6]);
 add("resident","驻留任务周转时间|Resident mission turnaround","tcharge=E/(ηP), Tcycle=tmission+tcharge+tdock",
 "恒功率补能，任务与补能不重叠。未计电池末段限流、对接失败或自主识别准确率。|Constant charging power with non-overlapping missions. Excludes charge taper, docking failures and perception accuracy.",
 [input("充电输入功率|Charging input","kW",4,.5,20),input("每次消耗|Energy per mission",kWh,9,.1,100),efficiency,input("巡检时长|Inspection time",h,3,.1,30),input("对接时间|Docking time",h,.5,0,10)],
 [["总周期|Cycle duration",h],["充电时间|Charge time",h]],([p,e,eta,t,d])=>{const charge=100*e/(eta*p);return [charge+t+d,charge];});
 add("das","光时延与沿纤距离|Optical delay and range","s=cΔt/(2ng)",
 "Δt 为光脉冲往返时间，c=299792458 m/s。输出为沿纤距离。映射到井深还需校正余缆和起点，声学分辨率另受标距限制。|Round-trip optical delay with c=299792458 m/s. Fibre distance needs slack and origin corrections for well depth. Gauge length also affects acoustic resolution.",
 [input("往返时延|Round-trip delay",fixed("µs"),30,0,200),input("群折射率|Group index","one",1.468,1.3,1.7)],
 [["沿纤距离|Fibre distance","m"]],([dt,n])=>[299792458*dt*1e-6/(2*n)]);
 add("dts","标定后的温度换算|Calibrated temperature conversion","1/T=1/Tref+ln(R/Rref)/γ",
 "R 是经差分衰减修正的斯托克斯与反斯托克斯强度比，温度采用 K 运算。需独立标定 γ 和参考温区，原始强度不可直接代入。|R is the Stokes/anti-Stokes ratio corrected for differential attenuation. Computation uses kelvin. Requires calibrated γ and a reference section. Raw intensities are unsuitable.",
 [input("修正比值 R/Rref|Corrected R/Rref","one",.9,.65,1.45),input("参考温度|Reference temperature","C",20,0,100),input("标定 γ|Calibrated γ",fixed("K"),490,350,750)],
 [["光纤温度|Fibre temperature","C"]],([r,t,g])=>[1/(1/(t+273.15)+Math.log(r)/g)-273.15]);
 add("twin","单测点状态融合|Single-sensor state update","K=σp²/(σp²+σm²), p⁺=p⁻+K(z−p⁻)",
 "单次标量更新，模型与仪表误差独立、零均值。未接入生产系统，系统偏差会破坏该假设。|One scalar update with independent unbiased errors. No live connection. Systematic bias violates the assumptions.",
 [input("仪表读数 z|Sensor reading","MPa",13,0,35),input("先验压力|Prior pressure","MPa",12,0,35),input("先验标准差|Prior standard deviation","MPa",1,.01,10),input("仪表标准差|Sensor standard deviation","MPa",.5,.01,10)],
 [["更新压力|Updated pressure","MPa"],["观测权重|Observation weight","pct"]],([z,p,a,b])=>{const k=a*a/(a*a+b*b);return [p+k*(z-p),100*k];});
 add("maintenance","预测告警阈值评估|Prediction threshold evaluation","Alert ⇔ score ≥ τ, C=FP·Cfp+FN·Cfn",
 "使用同一预测期的独立评分与二元标签。每行权重相同，仅比较误报与漏报代价。这里评估已有分数，不训练设备模型或生成寿命预测。|Use independent scores and binary outcomes at one prediction horizon. Equal row weights and false-alarm/missed-event costs only. This evaluates supplied scores without training a model or estimating remaining life.",
 [input("告警阈值|Alert threshold","one",.6,0,1),input("每次误报|Cost per false alarm","USD",100,0,1e6),input("每次漏报|Cost per miss","USD",900,0,1e7)],
 [["总误判代价|Misclassification cost","USD"],["误报 FP|False positives","count"],["漏报 FN|False negatives","count"],["真阳性 TP|True positives","count"],["真阴性 TN|True negatives","count"]],
 ([threshold,fpCost,fnCost],rows)=>{let fp=0,fn=0,tp=0,tn=0;for(const [score,label] of rows){if(score>=threshold){if(label)tp++;else fp++;}else if(label)fn++;else tn++;}return [fp*fpCost+fn*fnCost,fp,fn,tp,tn];});
 const ef=fixed("kg CO₂/MWh");
 add("power","岸电替代与运行减排|Operational emissions displacement","ΔM=8760·P·f·[EF₀−EF₁/(1−loss)]/1000",
 "同等交付电量，比例按小数入式。负数表示排放上升。未计建设、备用和失去燃机余热的影响。|Equal delivered electricity, fractions in the equation. Negative values indicate an increase. Excludes construction, standby and displaced waste heat.",
 [input("替代份额|Share displaced","pct",65,0,100),input("平均负荷|Mean load","MW",25,0,300),input("原电源因子|Baseline intensity",ef,540,0,2000),input("岸电因子|Grid intensity",ef,90,0,2000),input("输电损失|Grid loss","pct",5,0,50)],
 [["年运行减排|Annual avoided emissions",fixed("t CO₂/yr")]],([share,load,old,n,loss])=>[electrify({share,load,old,new:n,loss}).saved]);
 const throughput=fixed("Mt/yr");
 add("ccus","封存链吞吐量|Storage chain throughput","M=min(Ccapture,Ctransport,Cinjection)·A·t",
 "三个环节共享一个全链可用率，不重复扣减。假设无泄漏、供给充足，未计缓冲、动态容量和全链净减排。|A common chain availability is applied once. Sufficient feed, no losses. Excludes buffering, dynamic capacity and net emissions.",
 [input("年限|Duration","year",10,0,40),input("捕集能力|Capture",throughput,2,0,30),input("运输能力|Transport",throughput,1.5,0,30),input("注入能力|Injection",throughput,1.8,0,30),input("可用率|Availability","pct",90,0,100)],
 [["累计通过量|Cumulative throughput","Mt"],["有效年通过量|Annual throughput",throughput]],([t,c,s,i,a])=>{const q=Math.min(c,s,i)*a/100;return [q*t,q];});
 const volume=["10⁶ rm³","10⁶ rb",6.28981077];
 add("reuse","净亏空体积情景|Net voidage scenario","Vnet=Vprod−Vrepl, M=max(Vnet,0)·f·ρ/1000",
 "流体均按同一地层条件折算为百万立方米。补给含水侵与回注。f 为假设可用比例。质量只作体积等价估算，未验证封存能力。|Volumes in million reservoir m³ on one basis. Replacement includes influx and reinjection. f is an assumed usable fraction. Mass is a voidage equivalent without storage qualification.",
 [input("地层补给|Replacement",volume,12,0,100),input("累计地下采出|Withdrawal",volume,30,0,150),input("假设可用比例|Usable fraction","pct",30,0,100),input("地层 CO₂ 密度|In-situ CO₂ density","kgm3",650,100,1100)],
 [["等价质量|Equivalent mass","Mt"],["净亏空|Net voidage",volume]],([a,b,f,d])=>[Math.max(0,b-a)*f*d/1e5,b-a]);
 add("deepwater","海水外压与压差|External pressure and differential","Pe=Patm+ρgH, ΔP=Pi−Pe",
 "内外压力均为绝压，Patm=0.101325 MPa。正值代表净内压，负值代表净外压。未校核材料、失稳或动态波流。|Absolute pressures with Patm=0.101325 MPa. Positive differential acts outward. Excludes material resistance, instability and wave loading.",
 [input("水深|Water depth","m",2000,0,4500),input("海水密度|Seawater density","kgm3",1025,950,1100),input("内部绝压|Internal absolute pressure","MPa",25,0,200)],
 [["外部绝压|External absolute pressure","MPa"],["内外压差|Differential","MPa"]],([depth,rho,p])=>{const ext=ocean({depth,rho,surface:.101325}).abs;return [ext,p-ext];});
 const example="0.10,0\n0.35,0\n0.45,1\n0.58,0\n0.65,1\n0.73,0\n0.85,1\n0.92,1";
 function labels(text){
   const lines=text.trim().split(/\r?\n/);if(lines.length>5000)throw RangeError("≤ 5000 rows / 行");
   return lines.map((s,i)=>{const pair=s.split(",").map(x=>x.trim());if(pair.length!==2||!pair[0]||!(+pair[0]>=0&&+pair[0]<=1)||!["0","1"].includes(pair[1]))throw RangeError("score [0,1], label 0/1 · "+(i+1));return pair.map(Number);});
 }
 function run(id,values,text=example){
   const m=cases[id];if(!m||!Array.isArray(values)||values.length!==m.inputs.length)throw RangeError("inputs");
   m.inputs.forEach(({min,max},i)=>{const v=values[i];if(!Number.isFinite(v)||v<min||v>max)throw RangeError("["+min+", "+max+"]");});
   const records=id==="maintenance"?labels(text):null;
   const output=m.calc(values,records),{min,max}=m.inputs[0];
   const grid=Array.from({length:41},(_,i)=>min+(max-min)*i/40);
   const sweep=[...new Set([...grid,values[0]])].sort((a,b)=>a-b).map(x=>[x,...m.calc([x,...values.slice(1)],records)]);
   if(sweep.some(row=>row.some(v=>!Number.isFinite(v))))throw RangeError("Non-finite output");
   return {output,sweep};
 }
 return {cases,run,example};
})();
if(typeof module!=='undefined')module.exports=globalThis.OffshoreFuture;

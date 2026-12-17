"use strict";
(function(){
 const {M,register,arr,check,bound,section:S,choice,file,parse,transfer}=Eng,pi=Math.PI,g=9.80665;
 register("completion","井身与完井数据|Trajectory and completion",[file("survey","测站 CSV · MD(m), Inc(°), Az(°)|Survey CSV · MD(m), Inc(°), Az(°)","md,inc,az\n0,0,0\n800,0,0\n1400,35,75\n2000,35,75"),["bore",95,40,250,"mm","完井油管内径|Tubing ID"],["skin",1,0,30,"–","附加表皮|Incremental skin"]],
 "RF=2 tan(β/2)/β · ΔTVD=ΔMD(cos i₁+cos i₂)RF/2","复用最小曲率测站积分。首点从零测深起算，仅下行井段。附加表皮按假设 ln(re/rw)=8 修正 PI。|Minimum-curvature survey from zero MD, descending intervals only. Additional skin adjusts PI with assumed ln(re/rw)=8.","survey",(c)=>{
   const a=parse(c.survey,3);check(a.length>=2&&a.length<=300&&a[0][0]===0&&a.every(([d,i,z],j)=>d<=15000&&(!j||d>a[j-1][0])&&i>=0&&i<=90&&z>=0&&z<=360),"MD ↑, Inc 0–90°, Az 0–360°");
   const rows=WellEngineering.trace(a.map(([md,inc,az])=>({md,inc,az})),0),last=rows.at(-1);
   check(last.tvd>0,"TVD > 0");
   return {out:{md:last.md,tvd:last.tvd,bore:c.bore,skin:c.skin},metrics:[["MD",last.md,"m"],["TVD",last.tvd,"m"],["DLS",Math.max(...rows.map(a=>a.dls)),"°/30m"]],tables:[S("井眼轨迹|Trajectory",["MD@m","East@m","North@m","TVD@m","Inc@deg","Az@deg"],rows.map(r=>[r.md,r.east,r.north,r.tvd,r.inc,r.az]),[[0,3],[1,2]])]};
 });
 const base=[["pr",25,1,100,"MPa","地层压力|Reservoir pressure"],["J",45,.1,1500,"m³/d/MPa","采液指数|Productivity"],["wc",25,0,100,"%","含水率|Water cut"]];
 register("production","采油与人工举升|Production Engineering Lab",[...base,["wh",5,.1,50,"MPa","井口压力|Wellhead pressure"],["md",2000,10,15000,"m","测深|Measured depth"],["tvd",1800,1,15000,"m","垂深|Vertical depth"],["bore",95,40,250,"mm","油管内径|Tubing ID"],["rho",840,650,980,"kg/m³","原油密度|Oil density"],["f",.022,.005,.12,"–","Darcy 摩阻系数|Darcy f"],choice("ipr","流入模型|IPR",[["linear","线性|Linear"],["vogel","Vogel 饱和油|Saturated Vogel"]]),choice("lift","举升|Lift",[["esp","多级电泵|ESP"],["none","自喷|Natural"],["gas","气举|Gas lift"],["rod","杆泵|Rod pump"]]),["stages",70,1,500,"int","电泵级数|ESP stages"],["head",8,1,30,"m","单级关死扬程|Stage shutoff head"],["free",950,10,6000,"m³/d","零扬程排量|Runout"],["rpm",3000,500,5000,"rpm","ESP 转速|Speed"],["gas",4000,0,1e5,"m³/d gas","注气量|Injection"],["stroke",3,1,8,"m","杆泵冲程|Stroke"],["spm",8,1,25,"rpm","冲次|Strokes/min"],["plunger",60,20,100,"mm","柱塞直径|Plunger"],["cap",600,1,1e4,"m³/d","单井设施上限|Facility limit"],["spread",15,0,50,"%","PI 与摩阻均匀半宽|PI & friction half-range"],["seed",54,1,1000000,"seed","蒙特卡洛种子|MC seed"]],
 "q=J(Pr−Pwf) · qmax=JPr/1.8 · q/qmax=1−0.2r−0.8r² · VLP=Pwh+ρgTVD+fρu²MD/(2D)−ΔPpump",
 "r=Pwf/Pr。气举按平均压力下等温理想气体均相减重，不计滑移。ESP 教学曲线 H=nH₀[(rpm/3000)²−(q/Q₀)²]，仅限正扬程。杆泵按简谐运动及 80% 充满率估体积上限，不求杆柱载荷。设备限产量假设可节流。300 次独立均匀抽样改变 J 与 f，报告有效样本的液量分位数，不代表现场概率。|r=Pwf/Pr. Ideal isothermal lift gas at mean pressure without slip. Illustrative ESP H=nH₀[(rpm/3000)²−(q/Q₀)²], positive head only. Rod capacity assumes sinusoidal motion and 80% fill, without rod stress. Curtailment assumes throttling. 300 independent uniform J and f draws. Quantiles exclude unresolved cases and are not field probabilities.","prod lift gas",(raw,ctx)=>{
   const c={...raw,...ctx.reservoir?.out,...ctx.completion?.out};check(c.md>=c.tvd,"MD ≥ TVD");
   const J=c.J*8/(8+(c.skin||0)),qmax=c.pr*J/(c.ipr==="linear"?1:1.8),D=transfer(c.bore,"mm","m"),A=pi*D*D/4,rho=c.rho+(1000-c.rho)*c.wc/100;
   const ipr=q=>c.ipr==="linear"?c.pr-q/J:c.pr*(Math.sqrt(.04+3.2*Math.max(0,1-q/qmax))-.2)/1.6;
   const H=q=>c.stages*c.head*((c.rpm/3000)**2-(q/c.free)**2);
   function vlp(q,lift,gas=c.gas,friction=1){
     const G=lift==="gas"?gas:0,Qg=G*.101325/((c.wh+c.pr)/2),mix=(q+Qg)?(rho*q+.78*G)/(q+Qg):rho,u=(q+Qg)/86400/A;
     return c.wh+(mix*g*c.tvd+friction*c.f*mix*u*u*c.md/(2*D)-(lift==="esp"?rho*g*H(q):0))/1e6;
   }
   const rod=pi*(c.plunger/1000)**2/4*c.stroke*c.spm*1440*.8;
   function rate(l,gas,scale=1,friction=1){
     if(l==="rod")return Math.min(rod,qmax*scale);
     const f=q=>ipr(q/scale)-vlp(q,l,gas,friction),limit=l==="esp"?Math.min(qmax*scale,c.free*c.rpm/3000):qmax*scale;
     if(f(0)<=0)return 0;
     if(f(limit)>0)return null;
     return M.bisect(f,0,limit,1e-8);
   }
   const q=rate(c.lift),available=q===null?null:Math.min(c.cap,q);
   const rows=arr(81,i=>{const x=i*qmax/80;return [x,ipr(x),vlp(x,"none"),H(x)>=0?vlp(x,"esp"):null,vlp(x,"gas"),H(x)>=0?H(x):null,c.pr-ipr(x)];});
   const random=Eng.L.random(c.seed),vary=()=>1+c.spread/100*(2*random.u()-1);
   const draws=arr(300,i=>{const j=vary(),fr=vary(),x=rate(c.lift,c.gas,j,fr);return [i+1,J*j,c.f*fr,x===null?null:Math.min(c.cap,x)];});
   const valid=draws.map(d=>d[3]).filter(Number.isFinite);
   const sensitivity=arr(21,i=>[i*Math.max(1000,c.gas*2)/20,rate("gas",i*Math.max(1000,c.gas*2)/20)]);
   const compare=[["none","自喷|Natural","需地层能量|Reservoir energy"],["esp","电泵|ESP","受排量、自由气和电力限制|Rate, free gas and power limits"],["gas","气举|Gas lift","需压缩气源|Compression required"],["rod","杆泵|Rod pump","体积上限，斜井磨损需复核|Capacity only, check deviation wear"]].map(([id,title,note])=>[title,rate(id),note]);
   return {effective:c,out:{q:available,wc:c.wc,wh:c.wh,rho:c.rho,gas:c.lift==="gas"?c.gas:0},metrics:[["地层压力|Reservoir P",c.pr,"MPa"],["有效 J|Effective PI",J,"m³/d/MPa"],[c.lift==="rod"?"泵容上限|Capacity":"节点产量|Nodal rate",q,"m³/d"],["设施后液量|Capped rate",available,"m³/d"],["流压|Pwf",q>0?ipr(q):null,"MPa"],["方程残差|Residual",q>0&&c.lift!=="rod"?Math.abs(ipr(q)-vlp(q,c.lift)):null,"MPa"],["MC n",valid.length],...[.1,.5,.9].map(p=>["Q"+p*100,valid.length?Eng.L.quantile(valid,p):null,"m³/d"])],
   note:q===null?"工作点超出泵曲线或物理流压域|Operating point beyond pump or pressure domain":q===0?"无正流量交点|No positive-rate intersection":c.ipr==="vogel"&&c.wc>0?"含水井使用 Vogel 属教学外推|Vogel with water is an extrapolation":"",
   tables:[S("节点与泵曲线|Nodal and pump curves",["q@m³/d","IPR@MPa","VLP@MPa","ESP@MPa","Gas lift@MPa","H@m","Δp@MPa"],rows,[[0,1,2,3,4],[0,5],[6,0]]),S("注气敏感性|Lift gas sensitivity",["Gas@m³/d gas","q@m³/d"],sensitivity,[[0,1]]),S("抽油机运动|Rod motion",["t@s","位置|Position@m","速度|Velocity@m/s"],arr(61,i=>[i/c.spm,c.stroke/2*(1-Math.cos(i*pi/30)),c.stroke*pi*c.spm/60*Math.sin(i*pi/30)]),[[0,1],[0,2]]),S("举升对比|Lift comparison",["方式|Lift","q@m³/d","边界|Limits"],compare),S("蒙特卡洛|Monte Carlo",["#","J@m³/d/MPa","f","q@m³/d"],draws,[[1,3]])]};
 },{deps:["reservoir","completion"]});
 register("pipeline","海底管线交接|Flowline transfer",[["q",350,1,30000,"m³/d","入口液量|Liquid rate"],["wc",20,0,100,"%","含水率|Water cut"],["wh",5,.5,40,"MPa","入口压力|Inlet P"],["temp",65,5,120,"°C","入口温度|Inlet T"],["length",6,.1,100,"km","回接距离|Tieback"],["d",.16,.08,.8,"m","内径|Bore"],["rise",20,-500,500,"m","高差|Rise"],["ins",35,0,150,"mm","保温厚度|Insulation"],["gor",60,0,500,"Sm³/m³","气油比|GOR"],["rho",840,650,980,"kg/m³","油密度|Density"],["vis",3,.5,3000,"mPa·s","油黏度|Viscosity"]],
 "Δp=∫(fρu²/2D+ρg dz/dx) dx · dT/dx=−(T−Ta)/(R′ṁcp)+μJT dp/dx",
 "沿用旧管流求解器。均相无滑移、定 Z=0.9、海温 4°C。标准气密度取 0.78 kg/Sm³。无闪蒸，油水质量流率保持不变。联算沿用油藏黏度为入口近似，工况液量以等体积交接，不作地面闪蒸。|Existing homogeneous flow solver. Z=0.9, sea 4°C, standard gas 0.78 kg/Sm³. No phase transfer. Conserve oil and water mass rates. Connected mode uses reservoir viscosity at inlet and transfers volume rates without flash shrinkage.","flow",(v,ctx)=>{
   const c={...v,...ctx.production?.out};check(c.q>=1,"No transferable production / 上游无可输送流量");
   const gas=(c.q*(1-c.wc/100)*c.gor+(c.gas||0))*.78/86400;
   const r=Phase3Flow.solve({liquidM3d:c.q,waterCut:c.wc,gasKgS:gas,inletMPa:c.wh,inletC:c.temp,oilDensity:c.rho,oilVisc:ctx.reservoir?.effective.mu??c.vis,lengthKm:c.length,diameter:c.d,elevationM:c.rise,insulationMm:c.ins});
   return {effective:{...c,vis:r.config.oilVisc},out:{q:c.q,wc:c.wc,p:r.outletMPa,T:r.outletC,gas,rho:c.rho},metrics:[["出口压力|Outlet P",r.outletMPa,"MPa"],["出口温度|Outlet T",r.outletC,"°C"],["输气|Gas",gas,"kg/s"]],tables:[S("温压剖面|Profile",["x@km","P@MPa","T@°C","u@m/s"],r.profile.map(a=>[a.km,a.pMPa,a.tempC,a.velocity]),[[0,1],[0,2]])]};
 },{deps:["production"]});
 register("process","FPSO 工艺网络|Offshore Process Engineering Lab",[["q",600,1,5e4,"m³/d","入口液量|Liquid"],["wc",35,0,100,"%","含水率|Water cut"],["gas",1,0,50,"kg/s","湿气|Wet gas"],["rho",840,650,980,"kg/m³","油密度|Oil density"],["p",4,.15,60,"MPa","入口压力|Inlet P"],["T",42,-15,150,"°C","入口温度|Inlet T"],["volume",8,.1,500,"m³","有效液容积|Liquid holdup"],["time",10,.1,120,"min","要求停留|Required residence"],["out",12,.2,100,"MPa","排气目标|Gas target"],["eta",.76,.2,1,"–","等熵效率|Isentropic η"],["heat",65,0,180,"°C","油温目标|Oil target"],["recover",40,0,100,"%","可回收压缩功比例|Recoverable share"],["power",900,1,1e5,"kW","可用功率|Power limit"],["sal",35,0,250,"g/L","盐度|Salinity"],["inj",150,0,1e4,"m³/d","回注需求|Injection demand"],["rem",98,0,100,"%","分水效率|Free water removal"],["dry",95,0,100,"%","二次脱水率|Polishing removal"]],
 "τ=V/Q · W=ṁcpT[(P₂/P₁)^((κ−1)/κ)−1]/η · Qheat=ṁcpΔT · Σṁin=Σṁout",
 "定相分流，湿气含水 0.2 wt%，脱除 95%，水处理回收 98%。盐随残余水，未模拟洗盐平衡。气体 κ=1.3、cp=2.2，油 2.1，水 4.18 kJ/kg/K。按压缩后冷却至入口温度核算可用余热上限，未校核换热面积和温差。|Fixed phase split. Wet gas carries 0.2 wt% water with 95% removed. Water recovery 98%. Salt follows entrainment. κ=1.3, cp gas/oil/water 2.2/2.1/4.18 kJ/kg/K. Compression heat upper bound assumes aftercooling to feed temperature without pinch or area checks.","proc separate",(raw,ctx)=>{
   const c={...raw,...ctx.pipeline?.out},water=c.q*c.wc/100*1000/86400,oil=c.q*(1-c.wc/100)*c.rho/86400;
   const free=water*c.rem/100,carried=water-free,polish=carried*c.dry/100,res=carried-polish,cond=c.gas*.002*.95,dry=c.gas-cond;
   const feed=free+polish+cond,clean=.98*feed,reject=feed-clean,inject=Math.min(clean,c.inj/86.4),excess=clean-inject;
   const ratio=Math.max(1,c.out/c.p),rise=(c.T+273.15)*(ratio**(3/13)-1)/c.eta,power=dry*2.2*rise;
   const heat=(oil*2.1+res*4.18)*Math.max(0,c.heat-c.T),recovered=Math.min(heat,power*c.recover/100),utility=heat-recovered,cool=power-recovered;
   const balance=oil+water+c.gas-(oil+res+dry+reject+inject+excess),energy=power+utility-heat-cool;
   check(Math.abs(balance)<1e-8&&Math.abs(energy)<1e-7,"Balance closure");
   const tau=c.volume/c.q*1440,cap=c.q*Math.min(1,tau/c.time,c.power/Math.max(power,1e-12));
   const paths=[["三相分离|Separator",oil+water+c.gas,0],["油脱水脱盐|Oil polishing",oil+carried,0],["原油加热|Oil heater",oil+res,heat],["湿气脱水|Gas dryer",c.gas,0],["压缩|Compression",dry,power],["生产水处理|Produced water",feed,0],["回注|Injection",inject,0],["外排余水|Excess water",excess,0],["处理残流|Reject",reject,0]];
   return {effective:c,paths,metrics:[["入口液量|Feed",c.q,"m³/d"],["停留时间|Residence",tau,"min"],["设施可接收|Acceptable feed",cap,"m³/d"],["压缩功|Compressor",power,"kW"],["排气温度|Discharge T",c.T+rise,"°C"],["余热|Recovered",recovered,"kW"],["外供热|Utility",utility,"kW"],["残盐|Salt carryover",res*c.sal*86.4,"kg/d"],["补水需求|Makeup",c.inj-inject*86.4,"m³/d"],["质量残差|Mass residual",balance,"kg/s"],["能量残差|Energy residual",energy,"kW"]],
    note:cap<c.q?"超过处理能力，表中为请求负荷，限流未反馈上游|Over capacity. Requested duties shown without upstream curtailment.":"给定处理量符合停留与功率约束|Residence and power checks pass",
    tables:[S("设备流入及负荷|Equipment throughput",["设备|Equipment","流量|Mass@kg/s","负荷|Duty@kW"],paths),S("液量扫描|Feed sensitivity",["q@m³/d","τ@min","W@kW"],arr(21,i=>{const a=.5+i/20;return [c.q*a,tau/a,power*a];}),[[0,1],[0,2]])]};
 },{deps:["pipeline"]});
})();

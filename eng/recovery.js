"use strict";
(function(){
 const {register,arr,check,section:S,parse,file}=Eng;
 const methods=[
 ["聚合物|Polymer","增黏改善流度比，核实剪切与吸附|Thickening improves mobility. Check adsorption","k<50 mD / T>90°C",c=>c.k<50||c.T>90],
 ["表活剂|Surfactant","降低界面张力，需相态和盐度试验|Lower IFT. Verify salinity and phase behavior","IFT>0.1 mN/m",c=>c.ift>.1],
 ["碱驱|Alkali","与酸性原油反应生成皂|In situ soap requires acidic oil","TAN<0.3",c=>c.acid<.3],
 ["三元复合|ASP","结合乳化、降界面张力和流度控制|Emulsification, IFT and mobility control","k<100 / TAN<0.3 / T>90",c=>c.k<100||c.acid<.3||c.T>90],
 ["CO₂ 混相|Miscible CO₂","对照实测最小混相压力|Compare with measured MMP","P<MMP",c=>c.p<c.mmp],
 ["CO₂ 非混相|Immiscible CO₂","溶胀与降黏，核实气窜|Swelling and dilution. Check bypass","P≥MMP",c=>c.p>=c.mmp],
 ["天然气注入|Gas injection","保压及组分交换，核实气窜|Pressure support and component exchange","μ>30 cP",c=>c.mu>30],
 ["蒸汽吞吐|Cyclic steam","注汽、焖井、回采，评估热损失|Inject, soak, produce. Evaluate losses","μ<100 cP",c=>c.mu<100],
 ["蒸汽驱|Steamflood","热前缘降黏，检查井间连通|Thermal viscosity reduction requires connectivity","k<200 / μ<100",c=>c.k<200||c.mu<100],
 ["SAGD","双水平井蒸汽腔重力泄油，需连续厚层|Twin-well steam chamber needs vertical connectivity","k<500 / h<10 m",c=>c.k<500||c.h<10],
 ["低矿化度|Low salinity","离子交换及润湿性变化，需岩心驱替|Ion exchange and wettability change require corefloods","θ<60°",c=>c.wet<60],
 ["泡沫驱|Foam","降低气体流度，检查原油消泡|Reduce gas mobility. Check oil stability","k<30",c=>c.k<30],
 ["重力辅助|Gravity drainage","密度差驱动垂向分异，需构造高差|Density segregation requires structure","h<10 m",c=>c.h<10]];
 register("recovery","提高采收率研究中心|Enhanced Oil Recovery Lab",[
 ["mu",25,.1,50000,"mPa·s","原油黏度|Oil μ"],["T",65,10,200,"°C","油藏温度|Temperature"],["p",21,.1,100,"MPa","压力|Pressure"],["k",350,.01,1e4,"mD","渗透率|Permeability"],["h",18,1,300,"m","净厚|Net thickness"],["wet",105,0,180,"deg","水相接触角|Contact angle"],["acid",.5,0,10,"mg KOH/g","酸值|Acid number"],["mmp",18,1,100,"MPa","实测混相压力|Measured MMP"],["mw",3,.1,500,"mPa·s","驱替液黏度|Displacing μ"],["kw",.3,.001,1,"–","水相端点|krw"],["ko",.8,.001,1,"–","油相端点|kro"],["ift",.03,.0001,100,"mN/m","界面张力|IFT"],["speed",.25,.001,100,"m/d","达西速度|Darcy speed"],["contact",.6,0,1,"–","接触孔隙体积分数|Contacted PV fraction"],file("data","岩心 CSV · Nc,Sor（教学点）|Core CSV · Nc,Sor (teaching points)","Nc,Sor\n1e-7,0.32\n1e-5,0.29\n1e-4,0.19\n1e-3,0.12")],
 "M=krw μo/(kro μw) · Nc=μw u/σ · Ev=PVcontact/PV · Sor=f(log Nc)",
 "筛选阈值为教学假设，表中 k 用 mD，μ 用 cP。Sor 仅在输入岩心曲线内对数插值。波及分数由接触体积给定，不从 M 推断采收率。|Illustrative flags with k in mD and viscosity in cP. Interpolate only within entered core data. Contact fraction is supplied. No recovery forecast from mobility ratio.","eor recovery",c=>{
   const data=parse(c.data,2);check(data.length>1&&data.every(([x,y],i)=>x>0&&y>=0&&y<=1&&(!i||x>data[i-1][0])),"Nc ↑, 0 ≤ Sor ≤ 1");
   const nc=c.mw*c.speed/86400/c.ift,M=c.kw*c.mu/(c.ko*c.mw),sor=nc<data[0][0]||nc>data.at(-1)[0]?null:Eng.M.interpolate(data.map(a=>Math.log(a[0])),data.map(a=>a[1]),Math.log(nc));
   return {metrics:[["M",M],["Nc",nc],["Sor",sor],["Ev",c.contact]],tables:[S("技术筛选|Method screen",["技术|Method","复核条件|Review if","当前|Flag","机理与限制|Mechanism and limits"],methods.map(([n,why,flag,f])=>[n,flag,f(c)?"优先复核|Review first":"仍需实验|Test required",why])),S("流度敏感性|Mobility",["μw@mPa·s","M"],arr(31,i=>[c.mw*(.25+i/10),M/(.25+i/10)]),[[0,1]]),S("毛管脱饱和|Desaturation",["log₁₀ Nc","Sor"],data.map(([x,y])=>[Math.log10(x),y]),[[0,1]])]};
 });
})();

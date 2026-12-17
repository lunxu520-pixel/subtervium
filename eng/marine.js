"use strict";
(function(){
 const {register,arr,check,section:S,choice,M,sum,bound}=Eng;
 const devices=[
 ["海底电力|Subsea power","绝缘劣化|Insulation aging","供电中断|Power loss","绝缘趋势|Insulation trend"],
 ["脐带缆|Umbilical","导体断续|Intermittent continuity","控制链失效|Lost communications","连续性|Continuity"],
 ["控制模块|SCM","传感器漂移|Sensor drift","状态失真|Incorrect state","冗余读数|Cross-check"],
 ["阀与执行机构|Valve and actuator","卡滞|Sticking","流量受限|Restricted flow","行程趋势|Travel trend"],
 ["采油树|Tree","密封退化|Seal degradation","隔离能力降低|Reduced isolation","压力趋势|Pressure trend"],
 ["连接器|Connector","对中偏差|Misalignment","密封面承载不均|Uneven sealing","几何复测|Alignment survey"],
 ["管汇|Manifold","沉积|Deposits","支路受限|Restricted branch","支路压差|Branch differential"],
 ["分离器|Separator","液位偏移|Level bias","液体夹带|Carryover","物料核对|Balance check"],
 ["多相泵|Multiphase pump","叶轮冲蚀|Impeller erosion","扬程下降|Head loss","扬程曲线|Head trend"],
 ["压缩机|Compressor","轴承退化|Bearing wear","振动增大|Vibration rise","频谱趋势|Spectral trend"]];
 register("equipment","海底设备与可靠性|Subsea Equipment & Reliability",[
 ["scale",25000,100,1e6,"h","特征寿命 η|Characteristic life"],["shape",1.8,.4,6,"–","形状 β（1 为指数）|Shape (1 exponential)"],["repair",96,1,5000,"h","平均修复 MTTR|MTTR"],["mission",8760,1,1e5,"h","任务时长|Mission"],["interval",6000,1,1e5,"h","预防维修周期|Replacement age"],["pm",24,1,500,"h","计划停时|Planned downtime"],["common",.02,0,1,"–","共因失效概率|Common cause probability"],choice("failed","故障传播演练|Failure propagation",[["none","无|None"],...devices.map((d,i)=>["d"+i,d[0]])])],
 "R=exp[−(t/η)ᵝ] · A=MTBF/(MTBF+MTTR) · Ftop=Fc+(1−Fc)F₁F₂ · U(T)=∫₀ᵀR(t)dt",
 "相同独立部件的双机模型，另计共因失效。更换后如新。任务可靠度不计维修，年龄更换可用度按更新周期核算。设备图为单路依赖演练，和双机概率分开。|Identical independent units plus a common cause. As-good-as-new renewal. Mission reliability excludes repair. Age replacement uses renewal reward. The dependency drill is separate from the two-unit FTA.","rel iso api",c=>{
   const R=t=>Math.exp(-((t/c.scale)**c.shape));
   function uptime(t){const top=Math.min(Math.log(1+t/c.scale),Math.log(1+40**(1/c.shape))),n=400;
     return sum(arr(n,i=>{const r=(i+.5)*top/n;return c.scale*Math.exp(r)*R(c.scale*Math.expm1(r));}))*top/n;}
   const mean=c.shape===1?c.scale:uptime(c.scale*40**(1/c.shape)),r=R(c.mission),top=Phase3Reliability.faultTree(c.common,1-r,1-r);
   const age=t=>{const h=uptime(t);return h/(h+(1-R(t))*c.repair+R(t)*c.pm);};
   const links=[[0,1],[1,2],[2,3],[3,4],[4,5],[5,6],[6,7],[7,8],[7,9],[0,8],[0,9]],down=new Set(c.failed==="none"?[]:[+c.failed.slice(1)]);
   for(const [a,b] of links)if(down.has(a))down.add(b);
   return {network:{links,down:[...down],nodes:devices.map(d=>d[0])},metrics:[["MTBF",mean,"h"],["MTTR",c.repair,"h"],["A",mean/(mean+c.repair)],["R",r],["串联|Series",r*r],["并联|Parallel",1-(1-r)**2],["FTA 顶事件|Top failure",top],["年龄更换 A|Age policy A",age(c.interval)]],tables:[S("设备失效模式与影响|Equipment FMEA",["设备|Device","模式|Mode","影响|Effect","监测|Monitor"],devices),S("任务可靠度|Mission survival",["t@h","Weibull","指数|Exponential","串联|Series","并联|Parallel"],arr(61,i=>{const x=c.mission*i/30;return [x,R(x),Math.exp(-x/c.scale),R(x)**2,1-(1-R(x))**2];}),[[0,1,2,3,4]]),S("维护敏感性|Replacement sensitivity",["t@h","A"],arr(40,i=>[(i+1)*c.interval/10,age((i+1)*c.interval/10)]),[[0,1]])]};
 });
 const materials=[
 ["碳钢|Carbon steel","导管架与管线|Jackets and pipe","有水 CO₂ 酸化，H₂S 环境需抗硫化物开裂评定|Wet CO₂ acidification. Sour cracking review","H₂S 分压、pH、硬度及焊缝|H₂S partial pressure, pH, hardness, welds","ISO 15156-1 / DNV-RP-F103"],
 ["双相耐蚀合金|Duplex CRA","海水系统|Seawater systems","氯离子点蚀、缝隙缺氧和应力腐蚀|Chloride pits, crevice chemistry and SCC","温度、氯含量和残余应力|Temperature, chloride and residual stress","worldstainless"],
 ["SAF 2507","Alleima · Charpy V","20 °C ≥100 J","纵向棒钢试样，非焊接许用值|Longitudinal bar, not a weld allowable","Alleima SAF 2507"],
 ["热塑性复合管|Thermoplastic composite","柔性输送|Flexible transport","避免钢壁电化学减薄，需校核渗透、接头和循环|Review permeation, connectors and cycling","介质相容性、压力循环|Compatibility, pressure cycles","DNV-ST-F119"],
 ["海洋防护涂层|Marine coating","水下钢结构|Submerged steel","隔绝电解质，破损后阳极电流需求增加|Barrier damage increases current demand","浸没、附着力和涂层破损率|Immersion, adhesion, breakdown","DNV-RP-B401 / F103"]];
 register("materials","海洋材料与腐蚀|Offshore Materials & Corrosion",[
 ["area",1200,1,1e6,"m²","浸没面积|Submerged area"],["current",.12,.001,2,"A/m²","裸钢电流密度|Bare current density"],["bare",8,0,100,"%","涂层破损|Exposed fraction"],["capacity",2400,100,1e4,"Ah/kg","阳极容量|Anode capacity"],["use",.8,.1,1,"–","利用率|Utilization"],["years",15,1,60,"int","年限|Years"],["wall",18,1,100,"mm","初始壁厚|Initial wall"],["rate",.18,0,5,"mm/yr","均匀腐蚀速率|Uniform loss"],["p",4,.1,100,"MPa","绝压|Absolute pressure"],["co2",3,0,100,"%","气相 CO₂|Gas CO₂"],["sour",150,0,1e5,"ppm","气相 H₂S|Gas H₂S"],["stress",70,1,600,"MPa","应力范围|Stress range"],["dry",110,10,800,"MPa","空气参考范围|Air reference"],["wet",75,10,800,"MPa","海水参考范围|Wet reference"],["slope",3,1,8,"–","S–N 斜率|Slope"]],
 "I=A i f · m=8760 t I/(C u) · pᵢ=yᵢP · tᵣ=t₀−CR Δt · N=2×10⁶(Δσref/Δσ)ᵐ",
 "所有数值为可替换教学输入，参考条件是持续浸没、恒电流、同一焊接试样等幅应力假设，无材料牌号认证。分压不预测腐蚀速率。钢失电子与氧还原形成腐蚀电池，牺牲阳极优先氧化，过保护可能增加氢脆。厚度耗尽即停。|Editable hypothetical inputs for continuous immersion, constant current and constant-range loading of one assumed weld. No grade certification or rate inference from partial pressures. Steel dissolution couples to oxygen reduction. Anodes oxidize preferentially. Overprotection may increase hydrogen damage. Stop at wall exhaustion.","cor pipe h2s steel sn coating norsok steeldata coatingdata",c=>{
   check(c.co2+c.sour/1e4<=100,"CO₂ + H₂S ≤ 100%");
   const I=c.area*c.current*c.bare/100,N=(s,x)=>2e6*(s/x)**c.slope;
   const rows=arr(c.years+1,i=>[i,Math.max(0,c.wall-i*c.rate),I*8760*i/(c.capacity*c.use)]).filter(([i])=>i===0||(i-1)*c.rate<c.wall);
   return {metrics:[["I",I,"A"],["阳极需求|Anode mass",I*8760*c.years/(c.capacity*c.use),"kg"],["pCO₂",c.p*c.co2/100,"MPa"],["pH₂S",c.p*c.sour/1e6,"MPa"],["剩余壁厚|Remaining",rows.at(-1)[1],"mm"],["N air",N(c.dry,c.stress)],["N wet",N(c.wet,c.stress)]],tables:[S("材料索引|Materials",["材料|Class","用途|Service","风险|Risk","需核实|Check","来源|Source"],materials),S("服役趋势|Service trend",["t@yr","壁厚|Wall@mm","阳极|Anode@kg"],rows,[[0,1],[0,2]]),S("假设试样 S–N|Illustrative S–N",["log Δσ (MPa)","log N air","log N wet"],arr(51,i=>{const x=10**(1+i/30);return [Math.log10(x),Math.log10(N(c.dry,x)),Math.log10(N(c.wet,x))];}),[[0,1,2]])]};
 });
 register("robotics","海底机器人巡检|Offshore Robotics & Inspection",[
 choice("type","系统|Vehicle",[["auv","AUV"],["rov","ROV"]]),["length",1200,100,1e4,"m","管线长度|Pipeline"],["speed",1,.1,3,"m/s","对地速度|Ground speed"],["current",.35,-2,2,"m/s","沿线流速|Current"],["area",.4,.01,10,"m²","迎流面积|Area"],["cd",.8,.1,3,"–","阻力系数|Cd"],["max",800,1,2e4,"N","推进力上限|Thrust limit"],["energy",1,.01,200,"kWh","可用电量|Energy budget"],["hotel",180,10,3000,"W","基础功耗|Hotel load"],["alt",5,1,40,"m","离底高度|Altitude"],["angle",70,10,140,"deg","声呐开角|Sonar aperture"],["error",1,0,30,"m","横向偏差|Cross-track bias"],["gate",.45,.1,1,"–","回波提示阈值|Echo threshold"]],
 "F=ρCdA |v−u|²/2 · P=F|v−u|/0.6+P₀ · E=ΣPΔt · W=2h tan(θ/2) · Δtsonar=2r/c",
 "沿管线至管汇再到井口，分段直线航点与恒速准静态阻力，超推力或能量时停止。ROV 按脐带供电，不计缆阻。声速 1500 m/s，底部平坦，定位偏差固定。六自由度含纵荡、横荡、升沉、横摇、纵摇、艏摇，本模型只求平面运动和航向。异常是标注教学事件，不是声呐识别算法。|Pipeline–manifold–tree waypoints, constant speed and quasi-steady drag. Stop at thrust or energy limit. Tether-powered ROV without cable drag. Flat bed, 1500 m/s sound speed, fixed positioning bias. Of surge, sway, heave, roll, pitch and yaw, only planar translation and heading are modeled. Anomalies are labeled teaching events, not sonar inference.","robot",c=>{
   const L=c.length,route=[[0,0],[L,0],[L,55],[L-75,55]],events=[[.28*L,0,.66],[.82*L,0,.36],[L,55,.77],[L-75,55,.59]];
   const rows=[[0,0,c.error,0,0,0,0,0]],detection=new Set(),swath=2*c.alt*Math.tan(c.angle*Math.PI/360);
   let time=0,energy=0,covered=0,stop="到达终点|Complete";
   legs:for(let j=1;j<route.length;j++){
     const [x,y]=route[j-1],dx=route[j][0]-x,dy=route[j][1]-y,d=Math.hypot(dx,dy),n=Math.ceil(d/Math.min(5,swath*.45));
     check(n<15000,"Too many steps / 航段过长");
     const speed=Math.hypot(dx/d*c.speed-c.current,dy/d*c.speed),F=.5*1025*c.cd*c.area*speed**2,P=c.hotel+F*speed/.6,dt=d/n/c.speed;
     for(let i=1;i<=n;i++){
       if(F>c.max){stop="推力不足|Thrust limit";break legs;}
       if(c.type==="auv"&&energy+P*dt/3.6e6>c.energy){stop="电量不足|Energy limit";break legs;}
       time+=dt;energy+=P*dt/3.6e6;
       const X=x+dx*i/n,Y=y+dy*i/n+c.error;
       if(j===1&&c.error<=swath/2)covered+=d/n;
       events.forEach(([xx,yy,e],k)=>{if(Math.hypot(xx-X,yy-Y)<=swath/2&&e>=c.gate)detection.add(k);});
       rows.push([time,X,Y,F,P,energy,Math.atan2(dy,dx)*180/Math.PI,100*covered/L]);
     }
   }
   return {route,events,note:stop,metrics:[["任务时间|Elapsed",time,"s"],["能耗|Energy",energy,"kWh"],["覆盖率|Coverage",bound(100*covered/L,0,100),"%"],["声呐幅宽|Swath",swath,"m"],["正下方时延|Nadir delay",2*c.alt/1500,"s"],["标注事件命中|Event hits",detection.size]],tables:[S("任务记录|Mission",["t@s","x@m","y@m","F@N","P@W","E@kWh","Yaw@deg","覆盖|Coverage@%"],rows,[[0,4],[0,5]]),S("教学异常|Teaching events",["x@m","y@m","回波|Echo","命中|Hit"],events.map((a,i)=>[...a,+detection.has(i)]))]};
 });
})();

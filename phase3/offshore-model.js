"use strict";
globalThis.OffshoreModel=(function(){
 const {finite}=typeof module!=="undefined"&&module.exports?require("./learning-common.js"):Phase3Learn;
 const defaults={depth:900,oil:18,shore:180,route:28,hs:6,current:.8,soil:"surveyed",host:"yes",spare:6000,exportLine:"no",years:12,wellRate:1250};
 const envelope={fixed:[5,300],semi:[150,3000],tlp:[200,1800],spar:[300,2500],fpso:[40,3000],tie:[5,3000]};
 const rules={
 depth:"超出本教学工况的水深区间，需另行建立项目工况。|Outside the classroom depth envelope; build a site-specific case.",
 host:"未指定可接入的生产设施。|No available production host was specified.",
 capacity:"接收端可用油处理能力低于折算日产油量。|Spare host oil capacity is below the equivalent daily oil rate.",
 spare:"已指定接收端且油处理余量满足本算例；仍需核查气、水与外输能力。|Specified host has sufficient oil capacity in this case; gas, water and export capacity still need checking.",
 long:"回接路线超过 50 km 的教学复核点；检查沿程压降、降温、重启和脐带缆供能。|Tieback exceeds the 50 km study trigger. Review pressure loss, cooling, restart and umbilical power.",
 shore:"离岸超过 150 km 的教学复核点；核查物资补给、支援时间与外输路线。|Beyond the 150 km offshore logistics trigger. Review resupply, support time and export routing.",
 seabed:"地基资料不足或土层不均；需要 CPT、取样和基础承载分析。|Uncertain or variable soil calls for CPT, sampling and foundation-capacity analysis.",
 slope:"地形或海床稳定性存疑；需调查路线、海底滑移与基础选址。|Seabed slope or instability calls for route, slide and foundation-site assessment.",
 weather:"输入有效波高 ≥6 m；需联合波周期、风和流复核平台运动与作业窗口。|Input Hs ≥6 m. Check motions and operating windows with joint wave period, wind and current.",
 offload:"卸油受相对运动和海况支配，需核查储油缓冲和穿梭油轮可用率。|Check storage buffer and shuttle availability against relative motion and offloading weather.",
 current:"流速 ≥1 m/s；需复核立管涡激振动和海管在位稳定性。|Current ≥1 m/s triggers a riser VIV and pipeline stability review.",
 pipeline:"尚无输油干线。此构型需新建管线或增加外部储卸油方案。|No oil export line is available. This configuration needs a new line or separate storage/offloading.",
 small:"小于 10 百万标准 m³ 的教学规模提示；核算独立设施的单位开发成本。|Below the 10 million stock-tank m³ study trigger. Evaluate standalone facility cost per unit of oil.",
 tendon:"核验筋腱预张力、疲劳与基础抗拔。|Verify tendon pretension, fatigue and foundation uplift.",
 draft:"核验深吃水浮体的港口、拖航与组装条件。|Check port access, tow draft and integration for the deep-draft hull.",
 fixed:"核验钻井槽口、上部载荷与桩基承载。|Verify well slots, topsides loads and pile resistance.",
 semi:"核验浮体运动、立管布置与工艺模块重量。|Verify hull motions, riser layout and topside weight.",
 fpso:"浮体储卸油可提供独立原油外输，需落实伴生气去向。|Vessel storage and offloading provide an oil export route. Establish associated-gas disposition.",
 jack:"水深位于 5–120 m 教学区间，核验场地腿长、桩靴与气隙。|Within the 5–120 m teaching range. Verify leg length, spudcans and air gap.",
 floatrig:"评估半潜式钻井装置或钻井船，核验定位、隔水管与海底井口载荷。|Study a semisubmersible drilling unit or drillship. Verify station keeping, riser and wellhead loads."
 };
 function screen(input){
   const x={...defaults,...input};
   for(const [k,lo,hi] of [["depth",5,4500],["oil",.001,2000],["shore",0,2000],["route",0,500],["hs",0,25],["current",0,5],["spare",0,1e6],["years",1,50],["wellRate",1,100000]])finite(x[k],lo,hi,k);
   for(const [k,values] of [["soil",["surveyed","unknown","slope"]],["host",["yes","no"]],["exportLine",["yes","no"]]])if(!values.includes(x[k]))throw RangeError(k);
   const rate=x.oil*1e6/(365*x.years),wells=Math.ceil(rate/x.wellRate);
   const choices=Object.entries(envelope).map(([id,[lo,hi]])=>{
     const blocks=[],review=[],basis=[];
     if(x.depth<lo||x.depth>hi)blocks.push("depth");
     if(id==="tie"){
       if(x.host==="no")blocks.push("host");
       else if(x.spare<rate)blocks.push("capacity");else basis.push("spare");
       if(x.route>50)review.push("long");
     }else{
       basis.push(({tlp:"tendon",spar:"draft"})[id]||id);
       if(x.exportLine==="no"&&id!=="fpso")review.push("pipeline");
       if(x.oil<10)review.push("small");
     }
     if(x.shore>150)review.push("shore");
     if(x.soil==="unknown")review.push("seabed");if(x.soil==="slope")review.push("slope");
     if(x.hs>=6){review.push("weather");if(id==="fpso")review.push("offload");}
     if(x.current>=1)review.push("current");
     return {id,blocks,review,basis};
   });
   return {rate,wells,head:1025*9.80665*x.depth/1e6,choices,rig:x.depth<=120?"jack":"floatrig"};
 }
 const defaultPicks="0,800,1600,1640\n1,810,1550,1580\n2,820,1500,1510\n3,830,1540,1565\n4,840,1600,1640";
 function horizons(text,water,overburden,reservoir,hz){
   finite(water,1300,1700,"vw");finite(overburden,1000,6500,"vo");finite(reservoir,1000,6500,"vr");finite(hz,5,180,"f");
   const lines=text.trim().split(/\r?\n/);if(lines.length<2||lines.length>300)throw RangeError("2–300 "+ "行 / rows");
   let previous=-Infinity;
   return lines.map((line,i)=>{
     const cols=line.trim().split(",");if(cols.length!==4||cols.some(s=>!s.trim()||!Number.isFinite(Number(s))))throw RangeError("Row / 行 "+(i+1)+" · x, seabed, top, base");
     const [x,bed,top,base]=cols.map(Number);if(x<=previous||x<0||bed<=0||top<=bed||base<=top||base>30000)throw RangeError("Row / 行 "+(i+1)+" · x↑, 0 < seabed < top < base ≤ 30000");
     previous=x;
     const floor=water*bed/2000,roof=floor+overburden*(top-bed)/2000,thickness=reservoir*(base-top)/2000,resolution=reservoir/(4*hz);
     return {x,bed,top,base,floor,roof,bottom:roof+thickness,thickness,resolution,thin:thickness<resolution};
   });
 }
 function closure({common,dayrate,lift,leave,monitor,term,disc}){
   for(const [key,value,limit] of [["common",common,10000],["dayrate",dayrate,10],["lift",lift,3000],["leave",leave,3000],["monitor",monitor,100],["term",term,100],["disc",disc,30]])finite(value,0,limit,key);
   if(!Number.isInteger(term))throw RangeError("term");
   const r=disc/100,annuity=r===0?term:-Math.expm1(-term*Math.log1p(r))/r;
   const monitorPV=monitor*annuity;
   return {recover:common+dayrate*lift,retain:common+dayrate*leave+monitorPV,monitorPV};
 }
 return {defaults,envelope,rules,screen,horizons,defaultPicks,closure};
})();
if(typeof module!=="undefined") module.exports=globalThis.OffshoreModel;

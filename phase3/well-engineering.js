"use strict";
globalThis.WellEngineering=(function(){
 if(typeof module!=="undefined"&&module.exports){
   if(!globalThis.studyLibrary)require("../study-library.js");
   require("../catalog-wells.js");
 }
 const get=id=>studyLibrary.tools.find(x=>x.id===id).calc;
 const survey=get("survey-path"),friction=get("circulating-loss"),head=get("mud-head"),equivalent=get("equivalent-density");
 const g=9.80665,area=d=>Math.PI*d*d/4,rad=x=>x*Math.PI/180;
 const flowUnit=["L/s","US gal/min",60/3.785411784],rateUnit=["m/h","ft/h",1/.3048];
 // Numeric definition: default, minimum, maximum, unit, Chinese and English label.
 const fields={
   md:[4800,100,18000,"m","测深 MD","Measured depth MD"],
   water:[800,0,4000,"m","水深（陆上为 0）","Water depth (0 on land)"],
   mud:[1250,800,2600,"kgm3","钻井液密度","Mud density"],
   q:[28,0,120,flowUnit,"循环排量","Circulation rate"],
   pipe:[127,40,300,"mm","钻杆外径","Pipe OD"],id:[108,20,295,"mm","钻杆内径","Pipe ID"],
   hole:[216,60,650,"mm","钻头与裸眼直径","Bit and open-hole diameter"],
   kop:[700,1,12000,"m","泥线下造斜点","Kickoff below mudline"],
   build:[950,10,8000,"m","造斜段长度","Build interval"],
   inc:[55,1,90,"deg","目标井斜","Hold inclination"],
   az:[70,0,360,"deg","初始造斜方位","Initial build azimuth"],
   turn:[20,-120,120,"deg","造斜段方位变化","Azimuth change in build"],
   shoe:[55,1,95,"pct","鞋深占泥线下测深","Shoe fraction of sub-mudline MD"],
   viscosity:[21,1,250,"mPaS","参考动力黏度","Reference viscosity"],
   nozzles:[480,50,2500,["mm²","in²",1/645.16],"喷嘴总面积","Total nozzle area"],
   pore:[1140,800,2600,"kgm3","泥线下孔压等效梯度","Sub-mudline pore gradient"],
   frac:[1620,850,3200,"kgm3","泥线下破裂等效梯度","Sub-mudline fracture gradient"],
   margin:[30,0,300,"kgm3","两侧密度裕量","Density margin per side"],
   riser:[480,100,1200,"mm","隔水管内径","Marine riser ID"],
   cold:[4,-2,30,"C","海底环境温度","Seabed temperature"],
   beta:[.025,0,.08,["1/°C","1/°F",1/1.8],"黏温系数","Viscosity temperature slope"],
   mu:[.2,0,.8,"one","井壁摩擦系数","Wall friction coefficient"],
   wob:[80,0,800,"kN","钻压","Weight on bit"],
   rpm:[110,0,350,"rpm","钻头转速","Bit speed"],
   bitTorque:[5,0,100,"kNm","钻头扭矩","Bit torque"],
   mse:[300,1,5000,"MPa","假设破岩比能","Assumed specific energy"],
   casing:[244.5,80,850,"mm","套管外径","Casing OD"],wall:[11,2,65,"mm","名义壁厚","Nominal wall"],
   yieldStress:[552,150,1500,"MPa","钢材屈服强度","Steel yield strength"],
   collapse:[28,1,300,"MPa","给定抗挤额定值","Supplied collapse rating"],
   internal:[26,0,300,"MPa","内压差载荷","Burst differential"],
   external:[19,0,300,"MPa","外压差载荷","Collapse differential"],
   extra:[120,0,10000,"kN","附加轴向拉力","Extra axial tension"],
   offset:[5,0,100,"MPa","局部压力扰动幅度","Local pressure perturbation"],
   minutes:[20,1,120,["min","min",1],"情景时长","Scenario duration"]
 };
 const defaults=Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,v[0]]));
 const presets={vertical:{md:3000,water:0},directional:{md:4000,water:0,kop:900,build:1100,inc:55,turn:35},horizontal:{md:4800,water:800,kop:700,build:950,inc:90,turn:20},erd:{md:9400,water:300,kop:600,build:1500,inc:86,turn:15}};
 const fail=(z,e)=>{throw RangeError(z+" / "+e);};
 const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 function stations(v){
   if(v.mode==="custom"){
     const lines=v.text.trim().split(/\r?\n/);
     if(lines.length<2||lines.length>300)fail("请输入 2–300 个测站","Enter 2–300 stations");
     const rows=lines.map((line,i)=>{
       const cells=line.split(",");const [md,inc,az]=cells.map(Number);
       if(cells.length!==3||cells.some(s=>!s.trim()||!Number.isFinite(+s))||md<0||md>18000||inc<0||inc>90||az<0||az>360)fail("测站无效，行 "+(i+1),"Invalid survey row "+(i+1));
       return {md,inc,az};
     });
     if(rows[0].md!==0||rows.at(-1).md<100||rows.some((p,i)=>i&&p.md<=rows[i-1].md))fail("测深须从 0 严格递增，终深至少 100 m","MD must increase from 0 to at least 100 m");
     if(v.water>0)for(const p of rows)if(Math.abs(p.md-v.water)<1e-8)v.water=p.md;
     if(v.water>0&&(!rows.some(p=>p.md===v.water)||rows.some(p=>p.md<=v.water&&p.inc!==0)))fail("须在海底设测站，隔水管段须垂直","Include a station at the seabed and keep the riser vertical");
     return rows;
   }
   if(!Object.hasOwn(presets,v.mode))throw RangeError("mode");
   const rows=[{md:0,inc:0,az:v.az}];
   if(v.water)rows.push({md:v.water,inc:0,az:v.az});
   if(v.mode!=="vertical"){
     const start=v.water+v.kop,target=v.mode==="horizontal"?90:v.inc;
     if(start+v.build>=v.md)fail("终深须超过水深、造斜点深度及造斜段长度之和","MD must exceed water depth + kickoff + build length");
     rows.push({md:start,inc:0,az:v.az});
     for(let j=1;j<=8;j++)rows.push({md:start+v.build*j/8,inc:target*j/8,az:(v.az+v.turn*j/8+360)%360});
   }
   rows.push({...rows.at(-1),md:v.md});return rows;
 }
 function vector(p){const i=rad(p.inc),a=rad(p.az);return [Math.sin(i)*Math.sin(a),Math.sin(i)*Math.cos(a),Math.cos(i)];}
 function trace(points,shoe,spacing=25){
   const rows=[{...points[0],east:0,north:0,tvd:0,dog:0,dls:0}];
   for(let j=1;j<points.length;j++){
     const a=points[j-1],b=points[j],length=b.md-a.md,u=vector(a),v=vector(b);
     const dog=Math.acos(clamp(u.reduce((s,x,i)=>s+x*v[i],0),-1,1));
     if(dog>Math.PI-.001)fail("测段方向近乎反向","Near-antipodal survey directions");
     const count=Math.max(1,Math.ceil(length/spacing)),cuts=Array.from({length:count},(_,i)=>a.md+length*(i+1)/count);
     cuts[count-1]=b.md;
     if(shoe>a.md&&shoe<b.md&&!cuts.some(x=>Math.abs(x-shoe)<1e-7))cuts.push(shoe);
     // Great-circle interpolation preserves each original minimum-curvature arc.
     for(const md of cuts.sort((x,y)=>x-y)){
       const f=(md-a.md)/length,prev=rows.at(-1),ds=md-prev.md;
       const dir=dog<1e-7?u:u.map((x,i)=>(x*Math.sin((1-f)*dog)+v[i]*Math.sin(f*dog))/Math.sin(dog));
       const inc=md===b.md?b.inc:Math.atan2(Math.hypot(dir[0],dir[1]),dir[2])*180/Math.PI;
       const az=md===b.md?b.az:(Math.atan2(dir[0],dir[1])*180/Math.PI+360)%360;
       const {e,n,z}=survey({md:ds,i1:prev.inc,i2:inc,a1:prev.az,a2:az});
       rows.push({md,inc,az,east:prev.east+e,north:prev.north+n,tvd:prev.tvd+z,dog:dog*ds/length,dls:dog*180/Math.PI*30/length});
     }
   }
   return rows;
 }
 function loss(q,rho,mu,outer,inner,length){
   if(!q)return 0;
   const d=outer-inner,velocity=q/(area(outer)-area(inner));
   return friction({q:velocity*area(d),d,rho,mu,l:length,e:.05}).p;
 }
 function rop(v){
   if(v.wob===0)return 0;
   const denominator=v.mse*1e6*area(v.hole/1000)-v.wob*1000;
   if(denominator<=0)fail("假设比能须大于钻压除以钻头面积","Specific energy must exceed WOB divided by bit area");
   return 2*Math.PI*v.rpm/60*v.bitTorque*1000*3600/denominator;
 }
 function event(gap,minutes){
   // Single lumped liquid storage element. Positive volume denotes influx.
   const storage=.35,conductance=.04;
   return Array.from({length:61},(_,i)=>{
     const t=minutes*i/60,exp=-conductance*t/storage;
     return {t,rate:conductance*gap*Math.exp(exp),volume:-storage*gap*Math.expm1(exp)};
   });
 }
 function solve(input={}){
   const v={...defaults,mode:"horizontal",scenario:"base",text:"",...input};
   for(const [key,[,lo,hi,,z,e]] of Object.entries(fields)){
     if(!Number.isFinite(v[key])||v[key]<lo||v[key]>hi)fail(z+" 超出范围",e+" out of range");
   }
   if(!["base","kick","loss"].includes(v.scenario))throw RangeError("scenario");
   const st=stations(v);v.md=st.at(-1).md;
   if(v.water>=v.md)fail("井底须位于海床以下","TD must be below seabed");
   const casingID=v.casing-2*v.wall;
   if(!(v.id<v.pipe&&v.pipe<v.hole&&v.hole<casingID&&(!v.water||v.riser>v.hole)))fail("需满足钻杆内径 < 外径 < 钻头直径 < 套管内径，隔水管须容纳钻头","Require pipe ID < OD < bit diameter < casing ID and bit clearance in riser");
   if(v.pore>=v.frac)fail("孔压梯度须低于破裂梯度","Pore gradient must be below fracture gradient");
   const shoe=v.water+(v.md-v.water)*v.shoe/100,rows=trace(st,shoe),q=v.q/1000,od=v.pipe/1000;
   const steel=7850,weight=(steel-v.mud)*g*(area(od)-area(v.id/1000))/1000;
   const sea=1025*g*v.water/1e6;
   let ann=0,pipe=0,riserLoss=0,warmLoss=0;
   for(const [i,p] of rows.entries()){
     const ds=i?p.md-rows[i-1].md:0,marine=p.md<=v.water&&v.water>0;
     const temp=marine?20+(v.cold-20)*(p.md-ds/2)/v.water:20;
     const viscosity=v.viscosity*Math.exp(v.beta*(20-temp));
     const bore=(marine?v.riser:p.md<=shoe?casingID:v.hole)/1000;
     const drop=loss(q,v.mud,viscosity,bore,od,ds);
     if(marine){riserLoss+=drop;warmLoss+=loss(q,v.mud,v.viscosity,bore,od,ds);}
     ann+=drop;pipe+=loss(q,v.mud,viscosity,v.id/1000,0,ds);
     const hydro=head({rho:v.mud,z:p.tvd}).p,pressure=hydro+ann,rock=Math.max(0,p.tvd-v.water);
     const inRock=p.tvd>v.water+1e-8,open=p.md>=shoe-1e-7;
     const pore=inRock?sea+g*v.pore*rock/1e6:null,frac=inRock?sea+g*v.frac*rock/1e6:null;
     const ecd=p.tvd>0?equivalent({rho:v.mud,dp:ann,z:p.tvd}).ecd:null;
     const lower=inRock?pore*1e6/g/p.tvd+v.margin:null,upper=inRock?frac*1e6/g/p.tvd-v.margin:null;
     Object.assign(p,{hydro,pressure,ann,pipe,pore,frac,ecd,lower,upper,open,viscosity});
   }
   const bit=rows.at(-1),exposed=rows.filter(p=>p.open);
   if(exposed.some(p=>p.lower===null))fail("裸眼段必须位于泥线以下","Open hole must be below the mudline");
   const low=Math.max(...exposed.map(p=>p.lower)),high=Math.min(...exposed.map(p=>p.upper-(p.ecd-v.mud)));
   const status=low>high?"closed":v.mud<low?"low":v.mud>high?"high":"inside";
   let axial=-v.wob,drag=0,torque=v.bitTorque;
   for(let i=rows.length-1;i>0;i--){
     const p=rows[i],a=rows[i-1],ds=p.md-a.md,inc=rad((a.inc+p.inc)/2);
     const normal=weight*ds*Math.sin(inc)+Math.abs(axial)*p.dog;
     drag+=v.mu*normal;torque+=v.mu*normal*od/2;axial+=weight*(p.tvd-a.tvd);
   }
   const metal=area(v.casing/1000)-area(casingID/1000);
   const casing=[
     {name:"tension",load:(steel-v.mud)*g*metal*(shoe-v.water)/1000+v.extra,capacity:v.yieldStress*1000*metal},
     {name:"burst",load:v.internal,capacity:2*.875*v.wall*v.yieldStress/v.casing},
     {name:"collapse",load:v.external,capacity:v.collapse}
   ].map(c=>({...c,util:c.load/c.capacity}));
   const jet=v.mud/2*(q/(.95*v.nozzles*1e-6))**2/1e6;
   const pp=bit.pore+(v.scenario==="kick"?v.offset:0),fp=bit.frac-(v.scenario==="loss"?v.offset:0);
   const gap=pp>=fp?null:v.scenario==="kick"?Math.max(0,pp-bit.pressure):v.scenario==="loss"?Math.min(0,fp-bit.pressure):Math.max(0,pp-bit.pressure)+Math.min(0,fp-bit.pressure);
   return {v,st,rows,bit,shoe,low,high,status,sea,riserLoss,warmLoss,jet,standpipe:ann+pipe+jet,
     drag,torque,axial,casing,rop:rop(v),gap,history:gap===null?[]:event(gap,v.minutes)};
 }
 return {fields,defaults,presets,solve,trace,rop,event,loss,rateUnit};
})();
if(typeof module!=='undefined')module.exports=globalThis.WellEngineering;

"use strict";
const createAssurance=function(F,M){
 const defaults={...F.defaults,gasModel:"PR",gasMW:16.043,lengthKm:24,liquidM3d:1650,gasKgS:1.8,insulationMm:22,insulationK:.15,shutHours:24,restartHours:24,cells:48,oilCold:140,previousMm:14.6,years:3,inspectionPct:75,periodM:18,asphLowP:10,asphHighP:12};
 const ranges={...F.ranges,oilCold:[.1,1e5],previousMm:[1,100],years:[.01,100],inspectionPct:[0,100],periodM:[1,200]};
 function config(raw={}){
   const c=F.configuration({...defaults,...raw});
   for(const [k,[a,b]] of Object.entries(ranges))if(!(c[k]>=a&&c[k]<=b&&Number.isFinite(c[k])))throw RangeError(k+" ∉ ["+a+", "+b+"]");
   if(!["PR","SRK","fixed"].includes(c.gasModel))throw RangeError("PR / SRK / fixed");
   if(c.gasModel!=="fixed")c.gasMW=M.components[0][4];
   if(c.previousMm<c.wallMm)throw RangeError("Check measurement order / 前次厚度小于本次，请核查测点及误差");
   c.thicknessLoss=(c.previousMm-c.wallMm)/c.years;
   if(c.thicknessLoss>10)throw RangeError("Thickness trend > 10 mm/yr / 测厚差超出分析范围");
   if(c.inletC<c.seaC)throw RangeError("Inlet T ≥ sea T / 入口温度需不低于海温");
   if(Math.abs(c.elevationM)+Math.PI*c.sagM>c.lengthKm*1000)throw RangeError("Elevation / 高程变化超过管长");
   return c;
 }
 // Revised Beggs–Brill horizontal pattern map only, never used as a slip closure.
 function regime(l,fr){
   if(l>=1)return "liquid";
   const L1=316*l**.302,L2=.0009252*l**-2.4684,L3=.1*l**-1.4516,L4=.5*l**-6.738;
   if(l<.01)return fr<L1?"segregated":"distributed";
   if(fr<L2)return "segregated";
   if(fr<=L3)return "transition";
   return fr<=(l<.4?L1:L4)?"intermittent":"distributed";
 }
 function state(c,h,p,t){
   const z=!c.gasKgS?null:c.gasModel==="fixed"?c.gasZ:M.fluid(c.gasModel,t+273.15).eos([1,0,0,0,0,0],p,"vapor").Z;
   const weight=c.inletC===c.seaC?0:Math.max(0,Math.min(1,(c.inletC-t)/(c.inletC-c.seaC)));
   const m=F.material({...c,gasZ:z||1},p,t,h,{oilRho:c.oilDensity,muOil:c.oilVisc*(c.oilCold/c.oilVisc)**weight});
   const friction=m.f*m.rho*m.velocity**2/(2*c.diameter)/1e6;
   return {...m,z,friction};
 }
 function station(c,h,i,p,t,flow=true){
   const x=i/c.cells,m=state(c,h,p,t),wall=flow?t-(t-c.seaC)*h.riFilm/h.resistance:t;
   const fr=flow?m.velocity**2/(9.80665*c.diameter):0,pattern=flow?regime(m.liquidFrac,fr):"stopped";
   const risk=F.risk(c,p,t,wall,m,flow);
   if(!c.gasKgS||!c.waterCut)risk.hydrateEq=null;
   risk.intermittent=pattern==="intermittent";
   risk.corrosion=i===Math.round(c.cells*c.inspectionPct/100)?c.thicknessLoss>=c.corrosionLimit:null;
   risk.waxTransport=risk.wax&&flow&&t>wall;
   return {...m,km:c.lengthKm*x,elevation:F.elevation(c,x),p,t,wall,pattern,fr,risk,
     speed:flow?m.velocity:0,q:flow?m.velocity*h.area*86400:0,hydMargin:risk.hydrateEq===null?null:t-risk.hydrateEq,
     waxMargin:c.waterCut===100?null:wall-c.waxC};
 }
 // Midpoint pressure march. During restart use the current spatial temperature field.
 function march(c,h,temps){
   let p=c.inletMPa,t=c.inletC,loss=0;
   const dx=1000*c.lengthKm/c.cells,profile=[];
   for(let i=0;i<=c.cells;i++){
     const r=station(c,h,i,p,t);profile.push(r);
     if(i===c.cells)break;
     const dz=F.elevation(c,(i+1)/c.cells)-r.elevation;
     const drop=a=>a.friction*dx+a.rho*9.80665*dz/1e6;
     const change=(a,T)=>-(T-c.seaC)*dx/(h.resistance*a.heatFlow)-a.jtEff*drop(a);
     const midT=temps?(t+temps[i+1])/2:t+change(r,t)/2;
     const mid=state(c,h,p-drop(r)/2,midT);
     loss+=mid.friction*dx;p-=drop(mid);t=temps?temps[i+1]:t+change(mid,midT);
   }
   return {profile,friction:loss,gravity:c.inletMPa-p-loss};
 }
 function run(raw={}){
   const c=config(raw),h=F.thermal(c),steady=march(c,h),frames=[{...steady,stage:"steady",hours:0}];
   const initial=steady.profile,dx=1000*c.lengthKm/c.cells;
   let temp=initial.map(r=>r.t);
   if(c.shutHours>0)for(let k=0;k<=24;k++){
     const hours=c.shutHours*k/24;
     temp=initial.map(a=>c.seaC+(a.t-c.seaC)*Math.exp(-3600*hours/(h.resistance*a.capacity)));
     frames.push({stage:"shutdown",hours,profile:temp.map((t,i)=>station(c,h,i,c.shutMPa,t,false)),friction:0,gravity:0});
   }
   if(c.restartHours>0){
     temp[0]=c.inletC;
     let current=march(c,h,temp);
     frames.push({...current,stage:"restart",hours:c.shutHours});
     for(let k=1;k<=32;k++){
       const a=current.profile,seconds=c.restartHours*3600/32;
       const n=Math.max(1,Math.ceil(seconds*Math.max(...a.map(r=>r.heatFlow/r.capacity))/(dx*.8)));
       if(n*c.cells>140000)throw RangeError("Reduce duration or grid / 请缩短重启时长或减少网格");
       const dt=seconds/n;
       for(let step=0;step<n;step++)for(let i=c.cells;i>0;i--){
         const r=a[i],courant=dt*r.heatFlow/(dx*r.capacity);
         const adv=temp[i]+courant*(temp[i-1]-temp[i]+r.jtEff*(r.p-a[i-1].p));
         temp[i]=c.seaC+(adv-c.seaC)*Math.exp(-dt/(h.resistance*r.capacity));
       }
       current=march(c,h,temp);
       frames.push({...current,stage:"restart",hours:c.shutHours+c.restartHours*k/32});
     }
   }
   return {c,h,frames};
 }
 function compare(c){
   const choices=[...new Set([0,10,20,40,60,100,c.insulationMm])].sort((a,b)=>a-b);
   return choices.map(mm=>{
     try{
       const cfg=config({...c,insulationMm:mm}),h=F.thermal(cfg),r=march(cfg,h).profile.at(-1);
       return {mm,R:h.resistance,t:r.t,p:r.p,cold:c.seaC+(r.t-c.seaC)*Math.exp(-3600*c.shutHours/(r.capacity*h.resistance))};
     }catch(e){return {mm,error:e.message};}
   });
 }
 // Idealized translating unit cell, chosen end holdups preserve the mean exactly.
 function slug(r,periodM,seconds){
   if(r.pattern!=="intermittent")return null;
   const mean=r.liquidFrac,film=mean/2,plug=(1+mean)/2;
   const fraction=(mean-film)/(plug-film);
   return {film,plug,fraction,period:periodM/r.speed,offset:(r.speed*seconds/periodM)%1};
 }
 return {defaults,ranges,config,regime,run,compare,slug};
};
if(typeof module!=="undefined")module.exports=createAssurance(require("./flow.js"),require("./pvt-model.js"));
else globalThis.Assurance=createAssurance(Phase3Flow,PVT);

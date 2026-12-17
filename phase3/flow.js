"use strict";
// Inputs use engineering SI. The steady march is second-order in space; the
// transient advances fluid + wall energy in finite-volume cells at CFL <= 0.8.
function createPhase3Flow(){
  const defaults = Object.freeze({
    lengthKm:12, liquidM3d:2400, gasKgS:1.2, inletMPa:12, inletC:60, seaC:4,
    diameter:.24, wallMm:14, insulationMm:36, jacketMm:5, insulationK:.16,
    elevationM:80, sagM:30, oilDensity:850, waterCut:20, oilVisc:12,
    gasZ:.9, gasMW:18, jt:1.5, roughMm:.045, waxC:28, gasCp:2300,
    hydrateLowP:4, hydrateHighP:15, hydrateLowC:5, hydrateHighC:18,
    asphLowP:6, asphHighP:9, asphTestC:45, asphBandC:5,
    thicknessLoss:.24, corrosionLimit:.3, viscosityLimit:100,
    shutHours:10, restartHours:5, shutMPa:10, cells:60
  });
  const ranges={
    lengthKm:[.1,100],liquidM3d:[1,30000],gasKgS:[0,20],inletMPa:[.5,40],inletC:[0,120],seaC:[-2,40],
    diameter:[.08,.9],wallMm:[2,60],insulationMm:[0,180],jacketMm:[0,30],insulationK:[.035,1],
    elevationM:[-1500,1500],sagM:[0,600],oilDensity:[650,1050],waterCut:[0,100],oilVisc:[.5,3000],
    gasZ:[.5,1.2],gasMW:[16,45],jt:[0,8],roughMm:[.001,1],waxC:[-10,80],gasCp:[1300,4000],
    hydrateLowP:[.1,60],hydrateHighP:[.1,60],hydrateLowC:[-15,50],hydrateHighC:[-15,50],
    asphLowP:[.1,60],asphHighP:[.1,60],asphTestC:[0,100],asphBandC:[.1,30],
    thicknessLoss:[0,10],corrosionLimit:[.01,5],viscosityLimit:[1,1e4],
    shutHours:[0,120],restartHours:[0,72],shutMPa:[.2,45],cells:[8,200]
  };
  const refs=[
    ["Lienhard & Lienhard · A Heat Transfer Textbook","https://ahtt.mit.edu/"],
    ["Beggs & Brill · A study of two-phase flow in inclined pipes","https://doi.org/10.2118/4007-PA"],
    ["Whitson · Revised horizontal flow-pattern map","https://wiki.whitson.com/pipeflow/correlations/beggs_brill/index.html"],
    ["Ruppel & Waite · Hydrate formation and breakdown","https://doi.org/10.1029/2018JB016459"],
    ["ASTM D8420 · Wax appearance temperature","https://www.astm.org/d8420-21.html"]
  ];
  function configuration(raw={}){
    const c={...defaults,...raw};
    for(const [k,[lo,hi]] of Object.entries(ranges))if(!Number.isFinite(c[k])||c[k]<lo||c[k]>hi)throw RangeError(k+" ∉ ["+lo+", "+hi+"]");
    if(!Number.isInteger(c.cells)||c.hydrateHighP<=c.hydrateLowP||c.hydrateHighC<=c.hydrateLowC||c.asphHighP<=c.asphLowP)throw RangeError("Invalid grid or laboratory envelope / 网格或实验包络无效");
    return c;
  }
  function thermal(c){
    const ri=c.diameter/2,rs=ri+c.wallMm/1000,rf=rs+c.insulationMm/1000,rj=rf+c.jacketMm/1000,pi=Math.PI;
    const riFilm=1/(2*pi*ri*550);
    const resistance=riFilm+Math.log(rs/ri)/(2*pi*45)+Math.log(rf/rs)/(2*pi*c.insulationK)+Math.log(rj/rf)/(2*pi*.4)+1/(2*pi*rj*120);
    const wallCapacity=pi*((rs**2-ri**2)*7850*490+(rf**2-rs**2)*700*1800+(rj**2-rf**2)*950*1800);
    return {resistance,riFilm,wallCapacity,area:pi*ri*ri};
  }
  function material(c,p,t,h,properties={}){
    if(!(p>.15&&p<75&&t>-30&&t<165))throw RangeError("Pressure/temperature outside marching domain · 压力或温度超出积分范围");
    const fw=c.waterCut/100;
    const oilMass=c.liquidM3d/86400*(1-fw)*c.oilDensity,waterMass=c.liquidM3d/86400*fw*1000,ml=oilMass+waterMass;
    const oilRho=properties.oilRho??c.oilDensity*Math.exp(.0007*(p-c.inletMPa)-.0007*(t-c.inletC)),rhoG=p*1e6*c.gasMW/(8314.462618*c.gasZ*(t+273.15));
    const gl=c.gasKgS/rhoG,liq=oilMass/oilRho+waterMass/1000,q=liq+gl;
    const velocity=q/h.area,liquidFrac=liq/q,rho=(ml+c.gasKgS)/q;
    const muOil=properties.muOil??c.oilVisc*Math.exp(.025*(c.inletC-t));
    const muL=(oilMass/oilRho*muOil+waterMass/1000*1)/liq;
    const mu=(liquidFrac*muL+(1-liquidFrac)*.014)*.001,re=rho*velocity*c.diameter/mu;
    let f=64/re;
    if(re>1000){
      const a=(2.457*Math.log(1/((7/re)**.9+.27*c.roughMm*.001/c.diameter)))**16,b=(37530/re)**16;
      f=8*((8/re)**12+(a+b)**-1.5)**(1/12);
    }
    const heatFlow=oilMass*2150+waterMass*4180+c.gasKgS*c.gasCp;
    return {rho,rhoG,velocity,liquidFrac,muOil,re,f,heatFlow,capacity:h.wallCapacity+h.area*heatFlow/q,jtEff:c.jt*c.gasKgS*c.gasCp/heatFlow};
  }
  function elevation(c,x){return c.elevationM*x-c.sagM*Math.sin(Math.PI*x);}
  function gradient(c,p,t,x,h){
    const f=material(c,p,t,h),dzdx=(c.elevationM-c.sagM*Math.PI*Math.cos(Math.PI*x))/(c.lengthKm*1000);
    const pSlope=-(f.f*f.rho*f.velocity**2/(2*c.diameter)+f.rho*9.80665*dzdx)/1e6;
    return [pSlope,-(t-c.seaC)/(h.resistance*f.heatFlow)+f.jtEff*pSlope];
  }
  function risk(c,p,t,w,m,flowing=true){
    const hydrateEq=p<c.hydrateLowP||p>c.hydrateHighP?null:c.hydrateLowC+(c.hydrateHighC-c.hydrateLowC)*Math.log(p/c.hydrateLowP)/Math.log(c.hydrateHighP/c.hydrateLowP);
    const gasWet=c.gasKgS>0&&c.waterCut>0;
    const l=m.liquidFrac,fr=m.velocity**2/(9.80665*c.diameter);
    const slug=flowing&&c.gasKgS>0&&l>=.01&&fr>.1*l**-1.4516&&fr<=(l<.4?316*l**.302:.5*l**-6.738);
    const inThermalBand=Math.abs(t-c.asphTestC)<=c.asphBandC;
    return {hydrate:!gasWet?false:hydrateEq===null?null:t<=hydrateEq,hydrateEq,
      wax:c.waterCut<100&&w<=c.waxC,asphaltene:c.waterCut>=100?false:!inThermalBand?null:p>=c.asphLowP&&p<=c.asphHighP,
      intermittent:slug,corrosion:c.waterCut>0&&c.thicknessLoss>=c.corrosionLimit,viscous:c.waterCut<100&&m.muOil>=c.viscosityLimit};
  }
  function solve(raw={}){
    const c=configuration(raw),h=thermal(c),dx=c.lengthKm*1000/c.cells,profile=[];
    let p=c.inletMPa,t=c.inletC;
    for(let i=0;i<=c.cells;i++){
      const x=i/c.cells,m=material(c,p,t,h),wall=t-(t-c.seaC)*h.riFilm/h.resistance;
      profile.push({km:x*c.lengthKm,pMPa:p,tempC:t,wallC:wall,zM:elevation(c,x),...m,risk:risk(c,p,t,wall,m)});
      if(i===c.cells)break;
      const [dp,dt]=gradient(c,p,t,x,h),[dp2,dt2]=gradient(c,p+dp*dx/2,t+dt*dx/2,x+.5/c.cells,h);
      p+=dp2*dx;t+=dt2*dx;
    }
    return {config:c,profile,outletMPa:p,outletC:t,lossMPa:c.inletMPa-p,thermal:h};
  }
  function cycle(raw={},progress=()=>{}){
    const steady=solve(raw),c=steady.config,h=steady.thermal,dx=c.lengthKm*1000/c.cells;
    // A cell carries temperature at its downstream sample. Coefficients are frozen at steady state.
    const cells=steady.profile.slice(1),t=cells.map(r=>r.tempC),frames=[];
    function record(hours,restart){
      const inlet=restart?c.inletC:t[0];
      const profile=cells.map((r,i)=>{
        const p=restart?r.pMPa:c.shutMPa,wall=restart?t[i]-(t[i]-c.seaC)*h.riFilm/h.resistance:t[i];
        const m=material(c,p,t[i],h);
        return {km:r.km,pMPa:p,tempC:t[i],wallC:wall,risk:risk(c,p,t[i],wall,m,restart)};
      });
      frames.push({hours,stage:restart?"restart":"shutdown",inletC:inlet,tempC:t.slice(),outletC:t.at(-1),profile});
    }
    record(0,false);
    if(c.shutHours>0){
      const dt=c.shutHours*3600/20;
      for(let k=1;k<=20;k++){
        for(let i=0;i<t.length;i++)t[i]=c.seaC+(t[i]-c.seaC)*Math.exp(-dt/(cells[i].capacity*h.resistance));
        record(c.shutHours*k/20,false);progress(k/44);
      }
    }
    if(c.restartHours>0){
      const frameSeconds=3600*c.restartHours/24;
      const speed=Math.max(...cells.map(r=>r.heatFlow/r.capacity));
      const steps=Math.max(1,Math.ceil(frameSeconds*speed/(.8*dx)));
      if(steps*24*c.cells>4e6)throw RangeError("Transient cell-step budget exceeded · 请减少时间或网格");
      const dt=frameSeconds/steps;
      for(let k=1;k<=24;k++){
        for(let n=0;n<steps;n++){
          for(let i=t.length-1;i>=0;i--){
            const r=cells[i],up=i?t[i-1]:c.inletC,pUp=i?cells[i-1].pMPa:c.inletMPa;
            const courant=r.heatFlow/r.capacity*dt/dx;
            const advected=t[i]+courant*(up-t[i]+r.jtEff*(r.pMPa-pUp));
            t[i]=c.seaC+(advected-c.seaC)*Math.exp(-dt/(r.capacity*h.resistance));
          }
        }
        record(c.shutHours+c.restartHours*k/24,true);progress((20+k)/44);
      }
    }
    return {...steady,frames};
  }
  function intervals(profile,key){
    const out=[];let current=null;
    for(let i=1;i<profile.length;i++){
      const active=profile[i].risk[key];
      if(active===true){if(current)current[1]=profile[i].km;else{current=[profile[i-1].km,profile[i].km];out.push(current);}}else current=null;
    }
    return out;
  }
  return {version:"3.0.0",defaults,ranges,refs,solve,cycle,thermal,intervals,configuration,material,risk,elevation};
}
globalThis.Phase3Flow=createPhase3Flow();
if(typeof module!=="undefined")module.exports=globalThis.Phase3Flow;


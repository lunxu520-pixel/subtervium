"use strict";
globalThis.ReservoirStudies = (() => {
  const node = typeof module !== "undefined" && module.exports;
  const rate = node ? require("../model.js").arps : arps;
  const flood = node ? require("../water-model.js").waterflood : waterflood;
  const {finite, integer, random, quantile} = node ? require("./learning-common.js") : Phase3Learn;

  function decline(qi, di, b, years) {
    finite(qi, 0, 1e7, "qi"); finite(di, 0, 10, "Di"); finite(b, 0, 1, "b"); finite(years, 0, 100, "t");
    const dt = di * years;
    let equivalentYears;
    if (!di || !years) equivalentYears = years;
    else if (b === 0) equivalentYears = -Math.expm1(-dt) / di;
    else if (b === 1) equivalentYears = Math.log1p(dt) / di;
    else equivalentYears = -Math.expm1(((b-1)/b) * Math.log1p(b*dt)) / ((1-b)*di);
    return {q:rate(years,qi,di,b), cumulative:365*qi*equivalentYears};
  }

  function stockTank(area, thickness, phi, sw, boi) {
    finite(area, 1, 1e12, "A"); finite(thickness,.01,5000,"h");
    finite(phi,.001,.8,"φ"); finite(sw,0,1,"Swi"); finite(boi,.5,5,"Boi");
    return area*thickness*phi*(1-sw)/boi;
  }

  function balance(np, boi, bo, target) {
    finite(np,0.001,1e12,"Np"); finite(boi,.5,5,"Boi"); finite(bo,.5,5,"Bo"); finite(target,.5,5,"Bof");
    if (bo<=boi || target<bo) throw RangeError("Boi < Bo ≤ Bof");
    const inPlace = np*bo/(bo-boi), recovery=(target-boi)/target;
    return {inPlace,recovery,cumulative:inPlace*recovery};
  }

  function rock(sw, nw, no, cap) {
    finite(sw,.2,.8,"Sw"); finite(nw,1,8,"nw"); finite(no,1,8,"no"); finite(cap,0,2,"Pc,max");
    const se=Math.max(0,Math.min(1,(sw-.2)/.6));
    return {water:se**nw,oil:(1-se)**no,pc:cap*(1-se)};
  }

  function ensemble({area,thickness,phi,sw,boi,spread,count,seed}) {
    integer(count,2,10000,"N"); finite(spread,0,.9,"δ");
    const rng=random(seed), samples=[];
    // Check both ends of every distribution, independently of the draws.
    for(const factor of [1-spread,1+spread]) stockTank(area*factor,thickness*factor,phi*factor,sw*factor,boi);
    const draw=v=>v*(1+spread*(2*rng.u()-1));
    for(let i=0;i<count;i++){
      const inputs=[draw(area),draw(thickness),draw(phi),draw(sw)];
      samples.push([...inputs,stockTank(...inputs,boi)]);
    }
    const volumes=samples.map(row=>row[4]);
    return {samples,percentiles:[.1,.5,.9].map(p=>quantile(volumes,p))};
  }

  const presets = {
    strip:{nx:16,ny:1,nz:1,days:1,heterogeneity:0,initialSw:.2,gradient:0,swGradient:0,single:true,fluidC:0,rockC:0},
    flood1d:{nx:24,ny:1,nz:1,days:100,heterogeneity:0,initialSw:.2,gradient:0,swGradient:0,
      muOil:1,muWater:1,capillary:0,fluidC:0,rockC:0},
    plane:{nx:11,ny:9,nz:1,days:180,heterogeneity:.45,initialSw:.22,gradient:0,swGradient:0},
    layers:{nx:10,ny:8,nz:3,days:240,heterogeneity:.65,initialSw:.25,gradient:.6,swGradient:.08}
  };
  function field(mode, overrides={}) {
    if(!Object.hasOwn(presets,mode)) throw RangeError("1D / 2D / 3D");
    const c={...presets[mode],seed:42,phi:.23,k:120,initialPressure:22,injectRate:75,producerBhp:20,
      pattern:"five",injectX:.5,injectY:.5,frames:24,maxDt:6,...overrides};
    integer(c.nx,2,48,"Nx"); integer(c.ny,1,48,"Ny"); integer(c.nz,1,6,"Nz");
    if(c.nx*c.ny*c.nz>1600) throw RangeError("Nx × Ny × Nz ≤ 1600");
    if((mode==="strip"||mode==="flood1d")&&(c.ny!==1||c.nz!==1)||mode==="plane"&&c.nz!==1) throw RangeError("Ny / Nz");
    if(!["five","pair"].includes(c.pattern)) throw RangeError("well pattern");
    finite(c.gradient,-20,20,"Δp"); finite(c.swGradient,-.6,.6,"ΔSw");
    finite(c.injectX,0,1,"x/L"); finite(c.injectY,0,1,"y/W");
    c.cells={}; c.wells=[];
    const xy=(x,y)=>x+c.nx*y, corners=[0,c.nx-1,xy(0,c.ny-1),xy(c.nx-1,c.ny-1)];
    if(mode==="strip"){
      if(c.initialPressure<=c.producerBhp) throw RangeError("pW > pE");
      c.boundaries={west:{type:"pressure",value:c.initialPressure},east:{type:"pressure",value:c.producerBhp}};
    }
    const inj=xy(Math.round(c.injectX*(c.nx-1)),Math.round(c.injectY*(c.ny-1)));
    const producers=c.pattern==="five"?[...new Set(corners)]:[corners[3]];
    if(["plane","layers"].includes(mode)&&producers.includes(inj)) throw RangeError("Injector overlaps producer / 注采井重合");
    for(let z=0;z<c.nz;z++){
      const offset=z*c.nx*c.ny, depth=(z+.5)/c.nz-.5;
      for(let i=0;i<c.nx*c.ny;i++) c.cells[offset+i]={p:c.initialPressure+depth*c.gradient,sw:c.initialSw+depth*c.swGradient};
      if(mode==="flood1d"){
        c.boundaries={west:{type:"rate",value:c.injectRate,water:1}};
        c.wells=[{cell:c.nx-1,type:"produce",value:c.producerBhp}];
      }
      if(mode==="plane"||mode==="layers"){
        c.wells.push({cell:offset+inj,type:"inject",value:c.injectRate/c.nz});
        for(const loc of producers)c.wells.push({cell:offset+loc,type:"produce",value:c.producerBhp});
      }
    }
    return c;
  }
  function editCells(c, text) {
    const changes=new Map();
    for(const line of text.trim().split(/\r?\n/).filter(line=>line.trim())){
      const cols=line.split(",").map(s=>s.trim());
      if(cols.length!==7||cols.some(s=>!s))throw RangeError("x,y,z,φ,k,So,p");
      const [x,y,z,phi,k,so,p]=cols.map(Number);
      integer(x,1,c.nx,"x"); integer(y,1,c.ny,"y"); integer(z,1,c.nz,"z");
      finite(phi,.01,.65,"φ");finite(k,.01,1e6,"k");finite(so,.2,.8,"So");finite(p,.1,150,"p");
      const i=x-1+c.nx*(y-1+c.ny*(z-1));
      if(changes.has(i)) throw RangeError("Duplicate cell / 单元重复");
      changes.set(i,{phi,k,sw:Math.max(.2,Math.min(.8,1-so)),p});
    }
    for(const [i,state] of changes)c.cells[i]=state;
  }
  return {editCells,decline,stockTank,balance,rock,ensemble,field,presets,flood};
})();
if(typeof module !== "undefined") module.exports=globalThis.ReservoirStudies;

"use strict";
// Directed gathering trees with optional separator branches. Pressures are solved
// backward, masses and sensible enthalpy forward; active wells use bounded linear IPR.
globalThis.Phase3Network=(()=>{
  const types=["reservoir","producer","injector","tree","manifold","pipe","pump","separator","compressor","riser","fpso","platform","control"];
  const names={reservoir:["油藏","Reservoir"],producer:["生产井","Producer"],injector:["注入井","Injector"],tree:["水下采油树","Subsea tree"],manifold:["管汇","Manifold"],pipe:["回接管线","Flowline"],pump:["海底增压泵","Subsea pump"],separator:["气液分离器","Separator"],compressor:["压缩机","Compressor"],riser:["立管","Riser"],fpso:["FPSO","FPSO"],platform:["固定平台","Fixed platform"],control:["控制模块","Controller"]};
  const labels=[["浅海固定平台","Shallow fixed platform"],["深海 FPSO","Deepwater FPSO"],["多油藏联合回接","Multi-field tieback"],["海底增压","Subsea boosting"],["海底工厂","Subsea factory"],["全电式水下系统","All-electric subsea"]];
  const refs=[["EPANET 2.2 User Manual (continuity, pipe and pump curves)","https://nepis.epa.gov/Exe/ZyPURL.cgi?Dockey=P10113EM.txt"],["Economides et al. · Petroleum Production Systems","https://eu.pearson.com/petroleum-production-systems/9780137033256"],["Equinor · Åsgard subsea compression","https://www.equinor.com/news/20250926-phase-2-asgard-subsea-compression"]];
  function node(type,id,x=50,y=50){
    if(!types.includes(type))throw RangeError("Unknown component");
    const common={id,type,x,y,online:true};
    switch(type){
      case "reservoir":return {...common,pressure:22,temp:65};
      case "producer":return {...common,pi:300,potential:3500,gasRatio:.02,lift:8};
      case "injector":return {...common,inject:800,boost:10,eff:.75};
      case "pipe":case "riser":return {...common,length:type==="pipe"?15:.8,d:.22,rise:type==="pipe"?0:600,f:.02,u:3};
      case "pump":case "compressor":return {...common,boost:3,free:type==="pump"?8000:12000,eff:.75};
      case "fpso":case "platform":return {...common,pressure:2,cap:5200};
      case "separator":return {...common,cap:4500,loss:.15};
      case "tree":case "manifold":return {...common,loss:.08};
      default:return common;
    }
  }
  function template(idx=1){
    const g={version:1,sea:4,rho:850,gasDensity:70,nodes:[],edges:[]};
    function put(type,id,x,y,override){g.nodes.push({...node(type,id,x,y),...override});}
    function connect(a,b,phase="mix"){g.edges.push({from:a,to:b,phase});}
    put("reservoir","R1",7,32);put("producer","W1",22,32);put("tree","XT",37,32);put("manifold","M",53,32);
    connect("R1","W1","context");connect("W1","XT");connect("XT","M");
    let tail="M";
    if(idx===2){put("reservoir","R2",7,67,{pressure:24});put("producer","W2",25,67,{potential:2800,pi:220});connect("R2","W2","context");connect("W2","M");}
    if(idx===3||idx===5){put("pump","P",68,32);connect(tail,"P");tail="P";}
    if(idx===4){
      put("separator","SEP",66,31);put("compressor","C",80,14);put("pump","P",80,50);connect(tail,"SEP");connect("SEP","P","liquid");connect("SEP","C","gas");tail="P";
    }
    put("pipe","L",idx===4?63:72,69,{length:idx===0?3:15});connect(tail,"L");
    put("riser","RIS",83,77,{rise:idx===0?50:600,length:idx===0?.08:.8});connect("L","RIS");
    put(idx===0?"platform":"fpso","HOST",92,48);connect("RIS","HOST");if(idx===4)connect("C","HOST");
    if(idx===5){put("control","SCM",45,10);connect("SCM","P","signal");put("injector","I",10,72);connect("I","R1","injection");}
    return g;
  }
  const bounds={pressure:[.2,70],temp:[-2,150],pi:[.1,20000],potential:[0,50000],gasRatio:[0,.2],lift:[0,40],inject:[0,40000],boost:[0,20],eff:[.05,1],length:[.01,200],d:[.06,1.2],rise:[-1500,2200],f:[.005,.12],u:[0,30],free:[1,3e5],cap:[1,1e5],loss:[0,5]};
  const fail=(en,zh)=>{throw new RangeError(en+" · "+zh);};
  const isHost=n=>n.type==="platform"||n.type==="fpso";
  const isSurface=n=>!["reservoir","injector","control"].includes(n.type);
  function prepare(g){
    if(!g||!Array.isArray(g.nodes)||!Array.isArray(g.edges)||g.nodes.length<2||g.nodes.length>32||g.edges.length>60)fail("Use 2–32 components and at most 60 links","最多 32 个设备、60 条连接");
    for(const [key,lo,hi] of [["sea",-2,40],["rho",500,1300],["gasDensity",1,350]]){
      if(!Number.isFinite(g[key])||g[key]<lo||g[key]>hi)fail("Invalid "+key,"物性不在范围内");
    }
    const map=new Map(),into=Object.create(null),out=Object.create(null),reservoir=Object.create(null),controlled=Object.create(null),injector=Object.create(null);
    for(const n of g.nodes){
      if(!n||!types.includes(n.type)||!/^([A-Za-z][A-Za-z0-9_-]{0,24})$/.test(n.id)||["constructor","prototype","toString","valueOf","hasOwnProperty"].includes(n.id)||map.has(n.id)||typeof n.online!=="boolean")fail("Invalid or duplicate component","无效或重复设备");
      for(const key of Object.keys(node(n.type,n.id)))if(bounds[key]&&(!Number.isFinite(n[key])||n[key]<bounds[key][0]||n[key]>bounds[key][1]))fail("Invalid "+n.id+"."+key,"参数超出范围");
      if(n.type==="riser"||n.type==="pipe")if(Math.abs(n.rise)>1000*n.length)fail("Rise must fit line length","高程差不能超过管长");
      map.set(n.id,n);into[n.id]=[];out[n.id]=[];
    }
    const edges=new Set();
    for(const e of g.edges){
      const a=map.get(e.from),b=map.get(e.to),k=e.from+">"+e.to+":"+e.phase;
      if(!a||!b||a===b||edges.has(k))fail("Invalid or duplicate connection","连接无效或重复");
      edges.add(k);
      if(e.phase==="context"){if(a.type!=="reservoir"||b.type!=="producer"||reservoir[b.id])fail("One reservoir per producer","每口生产井连接一个油藏");reservoir[b.id]=a;continue;}
      if(e.phase==="signal"){if(a.type!=="control"||b.type==="control")fail("Control signal must start at a controller","信号发自控制模块");if(!a.online)controlled[b.id]=true;continue;}
      if(e.phase==="injection"){if(a.type!=="injector"||b.type!=="reservoir"||injector[a.id])fail("Injector must target one reservoir","注入井须连接一个油藏");injector[a.id]=b;continue;}
      if(!["gas","liquid","mix"].includes(e.phase)||!isSurface(a)||!isSurface(b)||b.type==="producer"||isHost(a))fail("Invalid process connection","物流连接方向无效");
      into[b.id].push(e);out[a.id].push(e);
    }
    const surface=g.nodes.filter(isSurface),wells=surface.filter(n=>n.type==="producer");
    if(!wells.length||wells.length>10||!surface.some(isHost))fail("Add 1–10 producers and a host","需要 1 至 10 口生产井及接收设施");
    for(const n of surface){
      if(n.type==="producer"&&!reservoir[n.id])fail(n.id+" needs a reservoir context link","生产井缺少油藏");
      if(n.type!=="producer"&&!into[n.id].length)fail(n.id+" has no feed","设备缺少进料");
      if(isHost(n))continue;
      const branches=out[n.id];
      if(n.type==="separator"&&branches.length===2&&new Set(branches.map(e=>e.phase)).size===2&&branches.every(e=>e.phase!=="mix"))continue;
      if(branches.length!==1||branches[0].phase!=="mix")fail(n.id+" needs one mixed outlet or a paired separator split","设备须有一条混合出口，分离器也可使用气液双出口");
    }
    for(const n of g.nodes.filter(n=>n.type==="injector"))if(!injector[n.id])fail(n.id+" needs a target reservoir","注入井缺少目标油藏");
    const indegree=Object.fromEntries(surface.map(n=>[n.id,into[n.id].length])),order=surface.filter(n=>!indegree[n.id]);
    for(let i=0;i<order.length;i++)for(const e of out[order[i].id])if(--indegree[e.to]===0)order.push(map.get(e.to));
    if(order.length!==surface.length)fail("Process recirculation is outside this solver","此求解器不支持流程回路");
    const blocked=new Set();
    for(const n of order.slice().reverse())if(!n.online||controlled[n.id]||out[n.id].some(e=>blocked.has(e.to)))blocked.add(n.id);
    return {map,order,wells,out,into,reservoir,controlled,injector,blocked};
  }
  function solve(g){
    const {map,order,wells,out,reservoir,controlled,injector,blocked}=prepare(g);
    const q=Object.fromEntries(wells.map(w=>[w.id,0])),limits=[];
    const localCeiling=w=>blocked.has(w.id)||!reservoir[w.id].online||controlled[reservoir[w.id].id]?0:w.potential;
    function traverse(){
      const state=Object.fromEntries(order.map(n=>[n.id,{liquid:0,gas:0,enthalpy:0,sources:new Set(),power:0,delta:0}]));
      const streams=[];
      for(const w of wells){
        const s=state[w.id],r=reservoir[w.id];s.liquid=q[w.id]*g.rho/86400;s.gas=s.liquid*w.gasRatio;
        s.enthalpy=(s.liquid*2200+s.gas*2300)*r.temp;s.sources.add(w.id);
      }
      for(const n of order){
        const s=state[n.id],total=s.liquid+s.gas,Q=s.liquid/g.rho+s.gas/g.gasDensity,fc=s.liquid*2200+s.gas*2300;
        s.qLiquid=s.liquid/g.rho*86400;s.qActual=Q*86400;s.temp=fc?s.enthalpy/fc:g.sea;s.outTemp=s.temp;
        if(n.type==="pipe"||n.type==="riser"){
          const v=4*Q/(Math.PI*n.d**2),rho=Q?total/Q:g.rho;
          s.delta=(n.f*n.length*1000/n.d*v*v/2+9.80665*n.rise)*rho/1e6;
          if(fc)s.outTemp=g.sea+(s.temp-g.sea)*Math.exp(-n.u*Math.PI*n.d*n.length*1000/fc);
        }else if(n.type==="pump"||n.type==="compressor"){
          if(n.type==="compressor"&&s.liquid>1e-9)fail("Compressor requires separated gas","压缩机需接分离器气相出口");
          s.delta=-n.boost*Math.max(0,1-(s.qActual/n.free)**2);
          if(n.type==="pump"){
            s.power=-s.delta*1000*Q/n.eff;
            // Hydraulic machinery is isothermal; shaft losses leave the model boundary.
          }
        }else if(n.loss)s.delta=total?n.loss:0;
        for(const e of out[n.id]){
          const liquid=e.phase==="gas"?0:s.liquid,gas=e.phase==="liquid"?0:s.gas,d=state[e.to];
          d.liquid+=liquid;d.gas+=gas;d.enthalpy+=(liquid*2200+gas*2300)*s.outTemp;
          for(const id of s.sources)d.sources.add(id);
          streams.push({from:e.from,to:e.to,phase:e.phase,liquidKgS:liquid,gasKgS:gas,tempC:s.outTemp});
        }
      }
      for(const n of order.slice().reverse()){
        const s=state[n.id];
        const downstream=isHost(n)?n.pressure:Math.max(...out[n.id].map(e=>state[e.to].inlet));
        s.inlet=Math.max(.2,downstream+s.delta);s.outlet=s.inlet-s.delta;
        // If a booster would pull below 0.2 MPa it throttles its delivered head.
        if(s.delta<0){s.outlet=downstream;s.delta=s.inlet-downstream;
          if(n.type==="pump")s.power=Math.max(0,-s.delta)*1000*(s.qActual/86400)/n.eff;
          if(n.type==="compressor"&&s.gas)s.power=s.gas*(8314.462618/18)*(s.temp+273.15)*Math.log(s.outlet/s.inlet)/(1000*n.eff);}
      }
      return {state,streams};
    }
    // A well equation is monotone in its own rate for forward collection. Solve
    // each scalar equation by bisection and repeat for backpressure coupling.
    let iterations=0,converged=false;
    for(;iterations<50;iterations++){
      for(const w of wells){
        const hi0=localCeiling(w);let lo=0,hi=hi0;
        const residual=rate=>{q[w.id]=rate;return rate-w.pi*(reservoir[w.id].pressure-w.lift-traverse().state[w.id].inlet);};
        if(!hi||residual(0)>=0){q[w.id]=0;continue;}
        if(residual(hi)<=0){q[w.id]=hi;continue;}
        for(let j=0;j<29;j++){const mid=(lo+hi)/2;if(residual(mid)>0)hi=mid;else lo=mid;}
        q[w.id]=(lo+hi)/2;
      }
      const s=traverse().state;
      const error=Math.max(...wells.map(w=>Math.abs(q[w.id]-Math.min(localCeiling(w),Math.max(0,w.pi*(reservoir[w.id].pressure-w.lift-s[w.id].inlet))))));
      if(error<.03){converged=true;break;}
    }
    if(!converged)fail("No coupled rate convergence","联立流量未收敛");
    for(const n of order){
      if(!n.cap)continue;const s=traverse().state[n.id];
      if(s.qLiquid>n.cap){const f=n.cap/s.qLiquid;for(const id of s.sources)q[id]*=f;limits.push(n.id);}
    }
    const {state,streams}=traverse(),hosts=order.filter(isHost);
    let power=0;
    const rows=order.map(n=>{const s=state[n.id];power+=s.power;return {id:n.id,type:n.type,liquidM3d:s.qLiquid,gasKgS:s.gas,inletMPa:s.inlet,outletMPa:s.outlet,tempC:s.outTemp,powerKW:s.power,status:blocked.has(n.id)?"isolated":limits.includes(n.id)?"capacity":"online"};});
    let injectionM3d=0;
    for(const [id,r] of Object.entries(injector)){
      const n=map.get(id),qinj=n.online&&r.online&&!controlled[id]&&!controlled[r.id]?n.inject:0;
      const kw=qinj/86400*n.boost*1000/n.eff;power+=kw;injectionM3d+=qinj;
      rows.push({id,type:n.type,liquidM3d:qinj,gasKgS:0,inletMPa:r.pressure,outletMPa:r.pressure+n.boost,tempC:r.temp,powerKW:kw,status:qinj?"online":"isolated"});
    }
    const liquidM3d=hosts.reduce((s,n)=>s+state[n.id].qLiquid,0),gasKgS=hosts.reduce((s,n)=>s+state[n.id].gas,0);
    const error=Math.abs((wells.reduce((s,w)=>s+q[w.id],0)-liquidM3d)*g.rho/86400)+Math.abs(wells.reduce((s,w)=>s+q[w.id]*g.rho/86400*w.gasRatio,0)-gasKgS);
    return {liquidM3d,gasKgS,injectionM3d,powerKW:power,iterations:iterations+1,massResidualKgS:error,nodes:rows,edges:streams,bottlenecks:limits,wellRates:{...q}};
  }
  function capacity({potentialM3d=3500,lengthKm=15,boostMPa=0,hostCapacityM3d=5200}={}){
    const g=template(3),n=id=>g.nodes.find(x=>x.id===id);
    n("W1").potential=potentialM3d;n("L").length=lengthKm;n("P").boost=boostMPa;n("HOST").cap=hostCapacityM3d;
    return solve(g);
  }
  return {version:"3.0.0",types,names,labels,refs,bounds,node,template,solve,capacity};
})();
if(typeof module!=="undefined")module.exports=globalThis.Phase3Network;


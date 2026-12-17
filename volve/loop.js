"use strict";
// Synthetic pressure tests and sequential decisions on a conforming Volve sector.
// Nothing from the truth model enters the optimizer except observed test values.
globalThis.VolveLoop=(()=>{
 const seq=(n,f)=>Array.from({length:n},(_,i)=>f(i)),mean=a=>a.reduce((x,y)=>x+y,0)/a.length;
 const check=(v,k)=>{if(!v)throw Error(k)};
 const defaults={seed:2032,n:16,fault:.15,risk:.5,water:.6,noise:.005};
 const bounds={seed:[1,999999],n:[16,32],fault:[.005,1],risk:[0,3],water:[0,4],noise:[.001,.05]};
 const config={...VolveSector.defaults,i:58,j:50,k:41,days:30,dt:2,bhp:24};
 const stations=[1,8,16,22,27,36,42,48,53,59,65,71],controls=[1,2,3,4];
 const initial=()=>new Float64Array(75).fill(.2);
 const region=i=>4*Math.floor(i/25)+2*(i%25>=10)+(i%5>=2);
 const clamp=v=>Math.min(1.5,Math.max(-1.5,v));
 const rmse=(a,b)=>Math.sqrt(mean(a.map((x,i)=>(x-b[i])**2)));
 function prepare(m,records){
   // Canonicalize negative faces to the adjacent cell's positive face.
   const keys=new Set();
   for(const [name,x,X,y,Y,z,Z,face] of records){
     if(name!=="F_S_NW")continue;
     for(let i=x;i<=X;i++)for(let j=y;j<=Y;j++)for(let k=z;k<=Z;k++)
       keys.add([i-(face==="X-"),j-(face==="Y-"),k,face[0]].join());
   }
   const edges=m.edges.map(e=>{
     const a=m.cells[e.i],axis=({1:"X",5:"Y",25:"Z"})[e.j-e.i];
     return {...e,axis,fault:keys.has([a.i,a.j,a.k,axis].join())};
   });
   check(edges.some(e=>e.fault),"F_S_NW");
   return {...m,edges};
 }
 function alter(m,logs,mult){
   check(logs.length===12&&logs.every(Number.isFinite)&&mult>0&&mult<=1,"k / multiplier");
   const factor=m.cells.map((_,i)=>Math.exp(logs[region(i)]));
   return {...m,cells:m.cells.map((c,i)=>({...c,kx:c.kx*factor[i]})),
     edges:m.edges.map(e=>({...e,T:e.T*(e.fault?mult:1)/(e.left/factor[e.i]+(1-e.left)/factor[e.j])}))};
 }
 function probe(m,sw,index){
   const [inj,prod]=[[25,49],[4,20],[50,74],[29,45]][index];
   const f=VolveSector.flux({...m,inj,prod},{...config,dPin:1,limit:500},sw);
   return [...stations.map(i=>f.pressure[i]),f.q];
 }
 function advance(m,sw,dp){
   const r=VolveSector.run(m,{...config,dPin:dp,limit:80},undefined,1,sw);
   return {sw:r.frames.at(-1).sw,oil:r.oil,water:r.water,injected:r.injected,error:r.error};
 }
 function forecast(m,p,x,history){
   const model=alter(m,x,p.fault);
   const sw=history.reduce((s,dp)=>advance(model,s,dp).sw,initial());
   return {model,sw,y:probe(model,sw,history.length)};
 }
 const utility=(r,dp,p)=>r.oil-p.water*r.water-.045*dp*r.injected;
 function choose(states,p){
   const options=controls.map(dp=>{
     const flows=states.map(s=>advance(s.model,s.sw,dp));
     const {mean:avg,sd,p10,p90}=VolveStudy.stats(flows.map(r=>utility(r,dp,p)));
     return {dp,oil:mean(flows.map(q=>q.oil)),water:mean(flows.map(q=>q.water)),avg,sd,p10,p90,score:avg-p.risk*sd};
   });
   return {options,dp:options.reduce((x,y)=>x.score>=y.score?x:y).dp};
 }
 function run(m,p,progress=()=>{}){
   for(const [k,[a,b]] of Object.entries(bounds))check(Number.isFinite(p[k])&&p[k]>=a&&p[k]<=b&&(!["n","seed"].includes(k)||Number.isInteger(p[k])),k);
   const rng=discoveryEngine().rng(p.seed),noise=discoveryEngine().rng(p.seed+1000000);
   const hidden=[.52,-.48,-.31,.37,-.35,.59,.42,-.55,.43,.2,-.57,.31];
   const truth=alter(m,hidden,p.fault);
   const sig=[...stations.map(()=>p.noise),.6];
   const records=[],history=[];
   let X=seq(p.n,()=>seq(12,()=>clamp(.5*rng.g())));
   const prior=X.map(x=>x.slice());
   const summarize=()=>seq(12,j=>VolveStudy.stats(X.map(x=>x[j])));
   const before=summarize();
   let state=initial(),fixed=initial();
   for(let t=0;t<3;t++){
     const exact=probe(truth,state,t),obs=exact.map((y,j)=>y+sig[j]*noise.g());
     const trace=[];let states;
     for(let a=0;a<=2;a++){
       states=X.map(x=>forecast(m,p,x,history));
       const Y=states.map(s=>s.y),pred=obs.map((_,j)=>mean(Y.map(y=>y[j])));
       trace.push({pass:a,pred,misfit:Math.sqrt(mean(obs.map((y,j)=>((pred[j]-y)/sig[j])**2)))});
       // Each new test assimilated twice with alpha=2. All prior controls replayed.
       if(a<2)X=VolveStudy.update(X,Y,obs,sig,2,rng.g).map(x=>x.map(clamp));
       progress((t+(a+1)/5)/3.5);
     }
     const {options,dp}=choose(states,p);
     const actual=advance(truth,state,dp),baseline=advance(truth,fixed,2);
     state=actual.sw;fixed=baseline.sw;
     const parameters=summarize();
     records.push({t,obs,trace,options,dp,parameters,logError:rmse(parameters.map(s=>s.mean),hidden),
       actual:{...actual,u:utility(actual,dp,p)},baseline:{...baseline,u:utility(baseline,2,p)}});
     history.push(dp);progress((t+1)/3.5);
   }
   // Unseen fourth probe, same realized control history for both forecasts.
   const hold=probe(truth,state,3);
   const verify=ensemble=>{
     const y=ensemble.map(x=>forecast(m,p,x,history).y);
     const means=hold.map((_,j)=>mean(y.map(row=>row[j])));
     return {means,pressure:rmse(means.slice(0,-1),hold.slice(0,-1)),rate:Math.abs(means.at(-1)-hold.at(-1))};
   };
   const test={hold,prior:verify(prior),post:verify(X)};
   const faultEdges=m.edges.filter(e=>e.fault);
   const noFault=probe(alter(m,seq(12,()=>0),1),initial(),0).at(-1);
   const withFault=probe(alter(m,seq(12,()=>0),p.fault),initial(),0).at(-1);
   const total=k=>records.reduce((v,r)=>v+r[k].u,0);
   progress(1);
   return {p,config,stations,sig,before,hidden,prior,X,records,test,noFault,withFault,faultEdges,
     initialError:rmse(before.map(s=>s.mean),hidden),delta:total("actual")-total("baseline"),
     cells:m.cells.map(({i,j,k,kx},a)=>({i,j,k,kx,region:region(a)}))};
 }
 return {run,config,defaults,bounds,prepare,alter,advance,probe,forecast,choose,region};
})();
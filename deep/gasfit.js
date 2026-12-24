"use strict";
(()=>{
  const fields={gasfit:[
    ["pw",6,3,22,.5,"MPa"],["spacing",8,2,24,.5,"m"],["VL",4,0,12,.1,"Sm³/t"],
    ["area",10000,10,1e7,100,"m²"],["hold",5,2,8,1,"–"],["seed",51,1,99999,1,"–"],
    ["tol",10,0,100,1,"%"]
  ]};

  // Interpolate cumulative quantities, not rates. The transport solver samples
  // at T·(i/100)². Its numerical grid never depends on a held-out observation.
  function interpolate(rows,t){
    const n=rows.length-1;
    const i=Math.min(n-1,Math.floor(n*Math.sqrt(t/rows[n][0])));
    const a=rows[i],b=rows[i+1];
    return a[3]+(b[3]-a[3])*(t-a[0])/(b[0]-a[0]);
  }
  function benchmark(seed){
    const truth={pw:6,spacing:8,VL:4,kf:8.5,km:4.75,days:720,cells:96,steps:8};
    const {rows}=TransportLab.run("multiscale",truth);
    const area=10000,history=[];
    let clean=0,volume=0,state=seed;
    for(let day=30;day<=720;day+=30){
      const q=area*interpolate(rows,day);
      state=(Math.imul(state,1664525)+1013904223)>>>0;
      // ±2% uniform perturbation of each physically simulated interval volume.
      volume+=(q-clean)*(.98+.04*state/4294967296);
      history.push([day,volume]);clean=q;
    }
    return {truth:{...truth,area,seed,relativeNoise:.02},history};
  }
  function parse(input){
    if(!Array.isArray(input)||input.length>241)throw Error("Expected [day,cum_Sm3] pairs");
    const history=[];
    let t=0,y=0;
    for(const [i,row] of input.entries()){
      if(!Array.isArray(row)||row.length!==2||!row.every(Number.isFinite))throw Error("Invalid pair #"+(i+1));
      const [day,volume]=row;
      if(i===0&&day===0&&volume===0)continue;
      if(!(day>t&&day<=1800&&volume>=y&&Number.isFinite((volume-y)/(day-t))))
        throw Error("Record "+(i+1)+" · 0 < day ≤ 1800, Δday > 0, Δcum_Sm3 ≥ 0");
      history.push([day,volume]);t=day;y=volume;
    }
    if(history.length<12||history.length>240||t<30)
      throw Error("12–240 records after day 0 · final day ≥ 30");
    return {truth:null,history};
  }
  function run(id,v){
    if(id!=="gasfit"||!v||Object.keys(v).length!==fields.gasfit.length)throw Error("gasfit");
    for(const [k,,lo,hi] of fields.gasfit)if(!Number.isFinite(v[k])||v[k]<lo||v[k]>hi||
       ((k==="hold"||k==="seed")&&!Number.isInteger(v[k])))throw Error(k+" ∈ ["+lo+", "+hi+"]");
    const {pw,spacing,VL,area,hold,seed,tol}=v;
    const {truth,history}=globalThis.GasHistory==null?benchmark(seed):parse(globalThis.GasHistory);
    const m=history.length-hold,lastTrain=history[m-1][0];
    if(!(history[m-1][1]>0))throw Error("Training production must be positive");
    const times=history.map(r=>r[0]),obs=history.map(r=>r[1]),dt=times.map((x,i)=>x-(i?times[i-1]:0));
    const rates=y=>y.map((x,i)=>(x-(i?y[i-1]:0))/dt[i]);
    const observedRate=rates(obs),grid={cells:32,steps:2,days:1800};
    const limits={kf:[.5,60],km:[.1,50]};
    function model(kf,km){
      const r=TransportLab.run("multiscale",{pw,spacing,VL,kf,km,...grid});
      const cum=times.map(t=>area*interpolate(r.rows,t));
      const rate=rates(cum);
      let total=0;
      for(let i=0;i<m;i++)total+=dt[i]*(rate[i]-observedRate[i])**2;
      const loss=Math.sqrt(total/lastTrain);
      if(!Number.isFinite(loss))throw Error("Non-finite training objective");
      return {cum,rate,params:{kf,km,Gm:r.Gm,loss},initial:r.initial*area,balance:r.balance*area};
    }

    // A coarse logarithmic grid followed by nested 7×7 windows. No gradients,
    // random starting points, or field-specific threshold selection.
    const samples=[],cache=new Map(),n=12,rounds=5,unit=3**rounds;
    const logStep=k=>Math.log(limits[k][1]/limits[k][0])/n;
    const at=(k,i)=>i<=0?limits[k][0]:i>=n?limits[k][1]:limits[k][0]*Math.exp(i*logStep(k));
    let bestSample,center,done=0;
    const total=(n+1)**2+rounds*49+4;
    const progress=()=>{if(++done%10===0||done===total)globalThis.reportProgress?.(done,total)};
    function candidate(i,j){
      const kf=at("kf",i/unit),km=at("km",j/unit),key=kf+","+km;
      if(!cache.has(key)){
        const sample=model(kf,km);
        samples.push(sample);cache.set(key,sample);
        if(!bestSample||sample.params.loss<bestSample.params.loss){
          bestSample=sample;center=[i,j];
        }
      }
      progress();
    }
    for(let i=0;i<=n;i++)for(let j=0;j<=n;j++)candidate(i*unit,j*unit);
    for(let scale=1;scale<=rounds;scale++){
      const [a,b]=center,h=unit/3**scale;
      for(let i=-3;i<=3;i++)for(let j=-3;j<=3;j++)candidate(a+i*h,b+j*h);
    }

    const {params:best,cum,rate,initial,balance}=bestSample;
    const pool=samples.filter(s=>s.params.loss<=best.loss*(1+tol/100));
    const span=xs=>[Math.min(...xs),Math.max(...xs)];
    const ranges=k=>span(pool.map(s=>s.params[k]));
    const near={count:pool.length,kf:ranges("kf"),km:ranges("km")};
    const edge=["kf","km"].some(k=>limits[k].includes(best[k]));
    // Dimensionless local response of the final training cumulative production.
    const sensitivity={};
    for(const k of ["kf","km"]){
      const [min,max]=limits[k];
      const lo=Math.max(min,best[k]/1.01),hi=Math.min(max,best[k]*1.01);
      const estimate=p=>{
        const pars={...best,[k]:p};
        const vol=model(pars.kf,pars.km).cum[m-1];
        progress();
        return vol;
      };
      sensitivity[k]=Math.log(estimate(hi)/estimate(lo))/Math.log(hi/lo);
    }
    const rows=times.map((t,i)=>{
      const [low,high]=span(pool.map(s=>s.cum[i]));
      return [t,obs[i],cum[i],low,high,observedRate[i],rate[i],obs[i]-cum[i],i<m?0:1];
    });
    const rmse=a=>Math.sqrt(a.reduce((s,x)=>s+x*x,0)/a.length);
    const flatRMSE=rmse(times.slice(m).map((t,j)=>obs[m-1]+observedRate[m-1]*(t-lastTrain)-obs[j+m]));
    const errors=rows.map(r=>r[7]);
    const metrics=[best.kf,best.km,rmse(errors.slice(0,m)),rmse(errors.slice(m))];
    if(![...metrics,flatRMSE,...Object.values(sensitivity)].every(Number.isFinite)||!rows.every(row=>row.every(Number.isFinite)))
      throw Error("Non-finite gas history result");
    return {synthetic:truth!==null,truth,history,lastTrain,grid,limits,best,scan:samples.map(s=>s.params),
      near,sensitivity,edge,initialSm3:initial,balanceSm3:balance,flatRMSE,metrics,rows,
      columns:["day","observed_Sm3","predicted_Sm3","near_min_Sm3","near_max_Sm3",
        "observed_Sm3_d","predicted_Sm3_d","residual_Sm3","holdout"]};
  }
  globalThis.GasFitLab={fields,run};
})();

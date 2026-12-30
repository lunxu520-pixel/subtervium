"use strict";
(()=>{
  const fields={partition:[
    ["cells",80,20,160,10,"–"],["sg",.35,.1,.9,.05,"–"],
    ["speed",.8,.1,2,.1,"m/d"],["transfer",.12,0,1,.01,"d⁻¹"],
    ["rate",.035,0,.2,.005,"d⁻¹"],["carbon",.08,0,.5,.005,"mol/m³"],
    ["hold",30,2,90,1,"d"],["feed",1,.1,2,.1,"mol%"]
  ]};
  // Sander (2023) Hcp in mol/(m³ Pa), freshwater and ideal gas.
  const R=8.314462618,T=298.15,P=500000;
  const constants={R,T,P,Kh:7.8e-6*R*T,Km:1.4e-5*R*T,D:.35,length:100,phi:.18,area:1};
  // Exact closed-cell exchange. Each concentration is per volume of its own
  // phase. The signed transfer per pore volume cancels across the interface.
  function exchange(g,w,sg,K,alpha,dt){
    const sw=1-sg,ratio=sg+sw*K;
    const weight=sg*sw/ratio*(-Math.expm1(-alpha*dt*ratio/sg));
    for(let j=0;j<g.length;j++){
      const d=weight*(K*g[j]-w[j]);
      g[j]-=d/sg;
      w[j]+=d/sw;
    }
  }
  const sum=a=>a.reduce((s,x)=>s+x,0);
  function run(id,v,refine=1){
    if(id!=="partition"||!v||Object.keys(v).length!==fields.partition.length)throw Error("Partition inputs");
    for(const [key,,lo,hi] of fields.partition)
      if(!Number.isFinite(v[key])||v[key]<lo||v[key]>hi||(key==="cells"&&!Number.isInteger(v[key])))throw Error(key);
    if(!Number.isInteger(refine)||refine<1||refine>8)throw Error("refine");
    const {move,react}=globalThis.ReactiveLab;
    const {Kh,Km,D,length,phi,area}=constants;
    const {cells:N,sg,speed,transfer,rate,carbon,hold,feed}=v;
    const sw=1-sg,dx=length/N,vg=dx*phi*area*sg,vw=dx*phi*area*sw;
    const inlet=feed*.01*P/(R*T),initialC=carbon*vw*N;
    const blank=()=>new Float64Array(N);
    const hg=blank(),hw=blank(),mg=blank(),mw=blank(),bg=blank(),bw=blank();
    const cap=blank().fill(carbon),face=new Float64Array(N+1);
    const frames=[],rows=[],history=[];
    const columns=["day","in_H2_mol","recovered_H2_mol","passive_recovery_mol","reacted_H2_mol",
      "gas_H2_mol","aqueous_H2_mol","far_H2_mol","gas_CH4_mol","aqueous_CH4_mol","CH4_both_exits_mol",
      "remaining_CO2_mol","passive_stored_mol","passive_far_mol"];
    let input=0,output=0,far=0,mOut=0,bOut=0,bFar=0,time=0,steps=0;
    let maxH=0,maxC=0,maxZ=0,maxCourant=0;
    function save(stage){
      const gas=vg*sum(hg),liquid=vw*sum(hw),gasM=vg*sum(mg),liquidM=vw*sum(mw);
      const remaining=vw*sum(cap),reacted=4*(gasM+liquidM+mOut),passive=vg*sum(bg)+vw*sum(bw);
      maxH=Math.max(maxH,Math.abs(input-output-far-gas-liquid-reacted));
      maxC=Math.max(maxC,Math.abs(initialC-remaining-gasM-liquidM-mOut));
      maxZ=Math.max(maxZ,Math.abs(input-bOut-bFar-passive));
      if(!(Math.max(maxH,maxC,maxZ)<1e-8))throw Error("H₂ / C / tracer balance");
      for(const a of [hg,hw,mg,mw,bg,bw,cap])
        if(!a.every(x=>Number.isFinite(x)&&x>=-1e-12))throw Error("Invalid concentration");
      frames.push({hg:[...hg],hw:[...hw],mg:[...mg],mw:[...mw],stage});
      rows.push([time,input,output,bOut,reacted,gas,liquid,far,gasM,liquidM,mOut,remaining,passive,bFar]);
    }
    function partition(dt){
      exchange(hg,hw,sg,Kh,transfer,dt);
      exchange(mg,mw,sg,Km,transfer,dt);
      exchange(bg,bw,sg,Kh,transfer,dt);
    }
    save(0);
    for(const [stage,days] of [60,hold,60].entries()){
      const u=[speed,0,-speed][stage],start=time;
      const cfl=Math.abs(u)/dx+2*D/dx**2;
      // Bound splitting error even on a coarse mesh with fast local kinetics.
      const scale=Math.max(cfl/.8,4*rate,4*transfer*(1+sw*Km/sg));
      const sub=refine*Math.max(1,Math.ceil(days/20*scale)),dt=days/(20*sub);
      const vol=dt*phi*area*sg;
      maxCourant=Math.max(maxCourant,dt*cfl);
      for(let s=1;s<=20;s++){
        for(let j=0;j<sub;j++){
          partition(dt/2);
          react(hw,cap,mw,rate,dt/2);
          move(hg,face,u,D,dx,dt,inlet);
          if(u>0){input+=face[0]*vol;far+=face[N]*vol}
          if(u<0)output-=face[0]*vol;
          move(bg,face,u,D,dx,dt,inlet);
          bOut-=Math.min(0,face[0])*vol;bFar+=face[N]*vol;
          move(mg,face,u,D,dx,dt,0);
          mOut+=(face[N]-face[0])*vol;
          react(hw,cap,mw,rate,dt/2);
          partition(dt/2);
          steps++;
        }
        time=start+s*days/20;
        save(stage);
      }
      const a=rows.at(-1);
      history.push([time,input,output,far,a[5],a[6],a[4]]);
      globalThis.reportProgress?.(stage+1,3);
    }
    const loss=rows.at(-1)[4];
    return {rows,columns,frames,dx,steps,constants,inlet,history,
      historyColumns:["day","in_mol","recovered_mol","far_mol","gas_mol","aqueous_mol","reacted_mol"],
      metrics:[100*output/input,100*bOut/input,100*loss/input,loss/4],
      audit:{maxH,maxC,maxZ,maxCourant}};
  }
  globalThis.PartitionLab={run,fields,exchange,constants};
})();

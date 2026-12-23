"use strict";
// Two independent 1-D synthetic experiments. Positive x runs into the slab.
// Inventories and throughputs are per square metre of bulk cross section.
(()=>{
  const fields={
    multiscale:[
      ["pw",6,3,22,.5,"MPa"],["kf",8,.5,60,.5,"µD"],
      ["km",5,0,50,.5,"nD"],["spacing",8,2,24,.5,"m"],
      ["VL",4,0,12,.1,"Sm³/t"],["days",720,30,1800,1,"d"],
      ["cells",48,12,120,1,"–"],["steps",4,1,12,1,"–"]
    ],
    mixture:[
      ["speed",1,.2,3,.1,"m/d"],["pulse",.75,.4,1.5,.05,"PV"],
      ["nitrogen",30,0,100,1,"mol%"],["phi",.18,.08,.35,.01,"–"],
      ["alpha",2,1.25,8,.25,"m"],["Dm",.04,0,.15,.01,"m²/d"],
      ["cells",100,40,200,1,"–"]
    ]
  };
  const length=100, intervals=100;
  const mean=a=>a.reduce((s,x)=>s+x,0)/a.length;

  // Dual-porosity shale gas. Based on the balance equations in
  // doi:10.1007/s12182-013-0304-3. Constant Z, viscosity and saturation.
  // Matrix blocks are locally lumped. The exchange shape factor for
  // one family of parallel planes is sigma = 12 / spacing².
  function multiscale({pw,kf,km,spacing,VL,days,cells,steps}){
    const constants={pi:30,PL:6,matrixPorosity:.06,Sw:.3,fracturePorosity:.004,
      bulkDensity_t_m3:2.45,mu_Pa_s:1.5e-5,T:333,Z:.9,Ts:288.15,ps_Pa:101325};
    const {pi,PL,matrixPorosity,Sw,fracturePorosity,bulkDensity_t_m3,mu_Pa_s,T,Z,Ts,ps_Pa}=constants;
    const gamma=ps_Pa*Z*T/Ts; // (pressure in Pa) * Qreservoir = gamma * Qstd
    const Cm=matrixPorosity*(1-Sw)*1e6/gamma,Cf=fracturePorosity*1e6/gamma;
    const A=bulkDensity_t_m3*VL;
    const ads=p=>A*p/(PL+p);
    // Qstd = -Kf grad(p²), MPa² to Pa², seconds to days, µD to m².
    const mobility=9.869233e-19*1e12*86400/(2*mu_Pa_s*gamma);
    const Kf=kf*mobility,Gm=km*.001*mobility*12/(spacing*spacing);
    const dx=length/cells,Uw=pw*pw,Ui=pi*pi;
    const vector=()=>new Float64Array(cells);
    const Um=vector().fill(Ui),Uf=vector().fill(Ui);
    const oldM=vector(),oldF=vector(),R=vector(),M=vector(),diag=vector(),du=vector();
    const initial=length*((Cm+Cf)*pi+ads(pi));
    let balance=0,maxIterations=0,maxResidual=0,produced=0,transfer=0;
    function advance(dt){
      // Backward Euler on U=p². Eliminate each local matrix correction
      // to form a symmetric tridiagonal Schur system for fracture U.
      const a=Gm*dt,b=Kf*dt/(dx*dx);
      const tol=3e-13+16*Number.EPSILON*(a+4*b)*Ui;
      for(let j=0;j<cells;j++){
        const p=Math.sqrt(Um[j]);
        oldM[j]=Cm*p+ads(p);
        oldF[j]=Cf*Math.sqrt(Uf[j]);
      }
      for(let iter=0;iter<=18;iter++){
        let residual=0,net=0;
        for(let j=0;j<cells;j++){
          const pm=Math.sqrt(Um[j]),pf=Math.sqrt(Uf[j]);
          const exchange=a*(Um[j]-Uf[j]);
          // Half cell at x=0 (fixed pressure), zero flux at x=L.
          const left=j?Uf[j]-Uf[j-1]:2*(Uf[j]-Uw);
          const right=j===cells-1?0:Uf[j]-Uf[j+1];
          const rm=Cm*pm+ads(pm)-oldM[j]+exchange;
          const rf=Cf*pf-oldF[j]-exchange+b*(left+right);
          net+=rm+rf;
          residual=Math.max(residual,Math.abs(rm),Math.abs(rf));
          const dSm=(Cm+A*PL/(PL+pm)**2)/(2*pm);
          M[j]=dSm+a;
          R[j]=rm;
          diag[j]=Cf/(2*pf)+b*(j===0?3:j===cells-1?1:2)+a*dSm/M[j];
          du[j]=-rf-a*rm/M[j];
        }
        // Also require cancellation of the signed cell residuals.
        if(residual<=tol && Math.abs(net)<=cells*2e-14+8*Number.EPSILON*b*Ui){
          maxResidual=Math.max(maxResidual,residual);
          maxIterations=Math.max(maxIterations,iter);
          break;
        }
        if(iter===18)throw Error("Newton · 18 iterations · residual "+residual);
        for(let j=1;j<cells;j++){
          const f=b/diag[j-1];
          diag[j]-=f*b;
          du[j]+=f*du[j-1];
        }
        for(let j=cells-1;j>=0;j--){
          du[j]=(du[j]+(j<cells-1?b*du[j+1]:0))/diag[j];
          // Bound Newton trials only. Never accept an unconverged step.
          Uf[j]=Math.max(Uw,Math.min(Ui,Uf[j]+du[j]));
          Um[j]=Math.max(Uw,Math.min(Ui,Um[j]+(a*du[j]-R[j])/M[j]));
        }
      }
      produced+=2*b*dx*(Uf[0]-Uw);
      let stored=0;
      for(let j=0;j<cells;j++){
        transfer+=dx*a*(Um[j]-Uf[j]);
        const pm=Math.sqrt(Um[j]);
        stored+=dx*(Cm*pm+ads(pm)+Cf*Math.sqrt(Uf[j]));
      }
      balance=Math.max(balance,Math.abs(initial-stored-produced));
      if(balance>1e-7*initial)throw Error("Shale · inventory residual "+balance+" Sm³/m²");
    }
    const rows=[],profiles=[],total=intervals*steps;
    function record(t){
      const pm=Array.from(Um,Math.sqrt),pf=Array.from(Uf,Math.sqrt);
      const desorbed=length*mean(pm.map(p=>A*PL*(pi-p)/((PL+pi)*(PL+p))));
      const prev=rows.at(-1);
      rows.push([t,mean(pm),mean(pf),produced,transfer,t?desorbed:0,
        t?(produced-prev[3])/(t-prev[0]):0,t?(transfer-prev[4])/(t-prev[0]):0]);
      profiles.push([pm,pf]);
    }
    record(0);
    for(let it=1;it<=total;it++){
      // t_i = T (i/N)^2 resolves the initial pressure transient.
      advance(days*(2*it-1)/(total*total));
      if(it%steps===0)record(days*(it/total)**2);
    }
    return {
      columns:["day","matrix_MPa","fracture_MPa","well_Sm3_m2","transfer_Sm3_m2",
        "desorbed_Sm3_m2","well_Sm3_m2_d","transfer_Sm3_m2_d"],
      metrics:[produced,100*produced/initial,rows.at(-1)[5],rows.at(-1)[1]-rows.at(-1)[2]],
      rows,profiles,profileColumns:["matrix_MPa","fracture_MPa"],length,cells,
      balance,initial,maxIterations,maxResidual,substeps:total,constants,Kf,Gm
    };
  }

  // A pulse of H2 followed by CH4 in an initially CH4/N2-filled porous
  // column. Common effective dispersion. No variable gas density or gravity.
  // Background: doi:10.1016/j.ijhydene.2024.02.151. These parameters are
  // synthetic, not fits to any of the binary experiments in that study.
  function mixture({speed,pulse,nitrogen,phi,alpha,Dm,cells}){
    const constants={pressure_Pa:8e6,T:323,R:8.31446261815324,
      molarMass_kg_mol:[.002016,.016043,.028014]};
    const {pressure_Pa,T,R,molarMass_kg_mol}=constants;
    const D=alpha*speed+Dm,dx=length/cells,passage=length/speed;
    const peclet=speed*dx/D;
    // Bounds ensure Pe_cell <= 2. Centred flux plus SSPRK2 is monotone
    // under this step limit, without clipping or renormalizing fractions.
    if(peclet>2+1e-12)throw Error("Pe > 2");
    const dtMax=.45*dx*dx/D;
    const moles=length*phi*pressure_Pa/(R*T);
    const unit=molarMass_kg_mol.map(w=>moles*w);
    const start=[0,1-nitrogen/100,nitrogen/100];
    const y=start.map(q=>new Float64Array(cells).fill(q)),temp=new Float64Array(cells);
    const out=[0,0,0],massErrors=[0,0,0];
    const profiles=[],rows=[];
    let peak=0,t10=null,substeps=0,maxClosure=0;
    function step(y,z,inlet,dt,average){
      let incoming=speed*inlet;
      for(let j=0;j<cells;j++){
        const outlet=j===cells-1?speed*y[j]
          :speed*(y[j]+y[j+1])/2+D*(y[j]-y[j+1])/dx;
        const next=y[j]+dt/dx*(incoming-outlet);
        z[j]=average?(z[j]+next)/2:next;
        incoming=outlet;
      }
    }
    function phase(a,b,feed){
      const duration=(b-a)*passage,n=Math.ceil(duration/dtMax),dt=duration/n;
      substeps+=n;
      for(let i=0;i<n;i++){
        const prev=y[0][cells-1];
        for(let k=0;k<3;k++){
          step(y[k],temp,k===feed?1:0,dt,false);
          // Integrate the outlet flux with the same RK weights.
          out[k]+=unit[k]*dt/passage*(y[k][cells-1]+temp[cells-1])/2;
          step(temp,y[k],k===feed?1:0,dt,true);
        }
        const h=y[0][cells-1];
        peak=Math.max(h,peak);
        if(t10===null&&h>=.1)t10=a*passage+dt*(i+(.1-prev)/(h-prev));
      }
    }
    function record(pv){
      const stock=y.map((q,k)=>mean(q)*unit[k]);
      const injected=[Math.min(pv,pulse)*unit[0],Math.max(0,pv-pulse)*unit[1],0];
      for(let k=0;k<3;k++){
        const error=Math.abs(unit[k]*start[k]+injected[k]-stock[k]-out[k]);
        massErrors[k]=Math.max(massErrors[k],error);
        if(error>1e-9*unit[k])throw Error("Component "+k+" · balance "+error+" kg/m²");
      }
      for(let j=0;j<cells;j++){
        const err=Math.abs(y[0][j]+y[1][j]+y[2][j]-1);
        maxClosure=Math.max(maxClosure,err);
        if(err>1e-10||y[0][j]<-1e-10||y[1][j]<-1e-10||y[2][j]<-1e-10)
          throw Error("Σxᵢ · component fractions");
      }
      rows.push([pv*passage,...y.map(q=>100*q[cells-1]),injected[0],out[0],stock[0],
        stock[1],stock[2],injected[1],out[1],out[2]]);
      profiles.push(y.map(q=>Array.from(q,f=>100*f)));
    }
    record(0);
    for(let i=1;i<=intervals;i++){
      const a=2*(i-1)/intervals,b=2*i/intervals;
      // Split exactly at the change of feed, even between two samples.
      if(a<pulse)phase(a,Math.min(b,pulse),0);
      if(b>pulse)phase(Math.max(a,pulse),b,1);
      record(b);
    }
    if(t10===null)throw Error("H₂ < 10 mol% · 2 PV");
    return {
      columns:["day","H2_out_mol_pct","CH4_out_mol_pct","N2_out_mol_pct",
        "H2_injected_kg_m2","H2_produced_kg_m2","H2_stock_kg_m2",
        "CH4_stock_kg_m2","N2_stock_kg_m2","CH4_injected_kg_m2","CH4_produced_kg_m2","N2_produced_kg_m2"],
      metrics:[t10,peak*100,100*out[0]/(pulse*unit[0]),rows.at(-1)[6]],
      rows,profiles,profileColumns:["H2_mol_pct","CH4_mol_pct","N2_mol_pct"],length,cells,
      balance:Math.max(...massErrors),massErrors,maxClosure,constants,substeps,peclet,D
    };
  }

  function run(id,v){
    if(!Object.hasOwn(fields,id)||!v||typeof v!=="object"||Array.isArray(v)
       ||Object.keys(v).length!==fields[id].length)throw Error("TransportLab · inputs");
    for(const [key,,lo,hi] of fields[id]){
      if(!Number.isFinite(v[key])||v[key]<lo||v[key]>hi||
        (["cells","steps"].includes(key)&&!Number.isInteger(v[key])))
        throw RangeError(key+" ∈ ["+lo+", "+hi+"]");
    }
    const r=(id==="mixture"?mixture:multiscale)(v);
    if(!r.rows.every(row=>row.every(Number.isFinite))||!r.metrics.every(Number.isFinite)||
      !Number.isFinite(r.balance))throw Error("TransportLab · nonfinite");
    return r;
  }
  globalThis.TransportLab={fields,run};
})();

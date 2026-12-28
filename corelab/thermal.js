"use strict";
// Two parallel, thermally isolated fractures. The unknown rate split enforces
// equal injection pressure. Temperatures are solved implicitly for every trial.
(()=>{
 const fields={thermal:[
   ["rate",7,2,12,.25,"L/s"],["length",400,300,700,10,"m"],
   ["contrast",12,0,30,1,"%"],["stiff",120,90,480,10,"GPa/m"],
   ["restraint",18,0,30,1,"%"],["inlet",60,35,100,5,"°C"],
   ["years",15,1,30,1,"yr"],["cells",48,16,96,8,"–"]
 ]};
 const constants=Object.freeze({
   width_m:120,wall_m:60,skin_m:5,base_um:280,initial_C:180,outlet_MPa:15,
   rockCv:2.4e6,rockK:2.8,rho:980,cp:4180,mu:.0004,alpha:9e-6,
   E_Pa:30e9,nu:.25,year_s:31557600
 });
 const {width_m:W,wall_m:H,skin_m:D,base_um:base,initial_C:hot,outlet_MPa:p0,
   rockCv:Cr,rockK:k,rho,cp,mu,alpha,E_Pa:E,nu,year_s:year}=constants;
 const Cw=rho*cp,samples=80,vec=n=>new Float64Array(n);
 function integrate(v,nz,sub,record){
   const n=v.cells,dx=v.length/n,Q=v.rate/1000,dT=hot-v.inlet,N=samples*sub;
   const gamma=v.restraint/100*E*alpha*dT/(1-nu)/1e6; // MPa at full cooling
   const h=1000/v.stiff; // µm per MPa
   const paths=[1,-1].map(sign=>({
     b0:base*(1+sign*v.contrast/100),rock:vec(n*nz),avg:vec(n),u:vec(n),trial:vec(n),
     b:vec(n),p:vec(n),stress:vec(n),energy:0
   }));
   // Cooling u=(T0-T)/(T0-Tin). Radial direction here is normal to each
   // planar wall. An insulated outer face gives a finite heat inventory.
   const dz=vec(nz),G=vec(nz+1),weight=vec(nz),a=vec(nz),b=vec(nz),c=vec(nz);
   for(let j=0;j<nz;j++){
     dz[j]=H*(2*j+1)/(nz*nz);
     G[j]=2*k/(dz[j]+(j?dz[j-1]:0));
     weight[j]=Math.max(0,Math.min(dz[j],D-H*(j/nz)**2))/D;
   }
   let avgSlope=0;
   function prepare(dt){
     // Eliminate both identical rock walls from the implicit system.
     // rock_j = source_j + a_j * rock_(j-1), with rock_(-1) = u_fluid.
     for(let j=nz-1;j>=0;j--){
       const cap=Cr*dz[j]/dt,diag=cap+G[j]+G[j+1]*(1-(a[j+1]||0));
       a[j]=G[j]/diag;b[j]=cap/diag;c[j]=G[j+1]/diag;
     }
     // Near-wall averaged cooling is affine in fluid cooling for a given dt.
     avgSlope=0;
     for(let j=0,slope=1;j<nz;j++)avgSlope+=weight[j]*(slope*=a[j]);
     for(const {rock,avg} of paths)for(let i=0;i<n;i++){
       let value=0;
       for(let j=nz-1;j>=0;j--){
         const z=i*nz+j;
         rock[z]=value=b[j]*rock[z]+c[j]*value;
       }
       avg[i]=0;value=0;
       for(let j=0;j<nz&&weight[j];j++)avg[i]+=weight[j]*(value=rock[i*nz+j]+a[j]*value);
     }
   }
   function trial(f,Qf,dt){
     const {u,trial:t,rock,b0,avg}=f,q=Qf/W; // m²/s
     if(dt){
       // Constant fluid inventory at reference aperture. Hydraulic aperture
       // affects flow resistance only, without mechanical work or leakoff.
       const cap=Cw*b0*1e-6*dx/dt,adv=Cw*q,wall=2*dx*G[0];
       const den=cap+adv+wall*(1-a[0]);
       let upstream=1;
       for(let i=0;i<n;i++)upstream=t[i]=(cap*u[i]+adv*upstream+wall*rock[i*nz])/den;
     }
     // Analytically integrate the local cubic resistance from outlet to inlet.
     // At constant thermal stress in a cell, b^4 varies linearly with distance.
     const db4=4*h*12*mu*dx*q*1e12; // (µm)^4
     let dp=0;
     for(let i=n-1;i>=0;i--){
       const sigma=f.stress[i]=gamma*(avg[i]+avgSlope*t[i]);
       const out=b0+h*(sigma+dp),out4=out*out*out*out;
       f.b[i]=Math.sqrt(Math.sqrt(out4+.5*db4));
       f.p[i]=p0+(f.b[i]-b0)/h-sigma;
       dp=(Math.sqrt(Math.sqrt(out4+db4))-b0)/h-sigma;
     }
     f.dp=dp;f.q=Qf;
     return dp;
   }
   const rows=[],frames=[],audit={maxIter:0,maxMismatch_MPa:0,maxRe:0,maxRateError:0};
   let split=.5;
   for(let s=0;s<=N;s++){
     const dt=s?v.years*year*(2*s-1)/(N*N):0;
     if(dt)prepare(dt);
     // Positive prescribed total rate brackets the root at 0 and 1.
     // A safeguarded secant iteration falls back to bisection.
     let lo=0,hi=1,prev=0,err=0;
     for(let it=1;it<=64;it++){
       const diff=trial(paths[0],Q*split,dt)-trial(paths[1],Q*(1-split),dt);
       if(Math.abs(diff)<1e-9){
         audit.maxIter=Math.max(audit.maxIter,it);
         audit.maxMismatch_MPa=Math.max(audit.maxMismatch_MPa,Math.abs(diff));break;
       }
       if(it===64||!Number.isFinite(diff))throw Error("THM · Δp · step "+s);
       if(diff>0)hi=split;else lo=split;
       const next=it===1?split-diff/(paths[0].dp/split+paths[1].dp/(1-split))
         :split-diff*(split-prev)/(diff-err);
       prev=split;err=diff;
       split=it<12&&next>lo&&next<hi?next:(lo+hi)/2;
     }
     let power=0,heat=0;
     for(const f of paths){
       if(dt){
         f.u.set(f.trial);
         for(let i=0;i<n;i++){
           let u=f.u[i];
           if(!(u>=-1e-10&&u<=1+1e-10))throw Error("THM · T · step "+s);
           for(let j=0;j<nz;j++){
             const z=i*nz+j;
             f.rock[z]=u=f.rock[z]+a[j]*u;
           }
         }
       }
       audit.maxRe=Math.max(audit.maxRe,2*rho*f.q/(W*mu));
       f.out=hot-dT*f.u[n-1];
       const P=Cw*f.q*(f.out-v.inlet);
       f.energy+=P*dt;power+=P;heat+=f.energy;
     }
     audit.maxRateError=Math.max(audit.maxRateError,Math.abs((paths[0].q+paths[1].q)/Q-1));
     if(s%sub===0){
       const [A,B]=paths;
       rows.push([v.years*(s/N)**2,v.inlet+power/(Cw*Q),A.dp,100*split,power/1e6,
          heat/3.6e12,A.out,B.out,A.q*1000,B.q*1000]);
       if(record)frames.push(paths.map(f=>({
         T:Array.from(f.u,u=>hot-dT*u),p:Array.from(f.p),b:Array.from(f.b),stress:Array.from(f.stress)
       })));
     }
   }
   audit.energy=paths.map(f=>{
     let loss=0;
     for(let i=0;i<n;i++){
       loss+=Cw*f.b0*1e-6*f.u[i];
       for(let j=0;j<nz;j++)loss+=2*Cr*dz[j]*f.rock[i*nz+j];
     }
     loss*=dx*W*dT;
     const relative=Math.abs(loss/f.energy-1);
     if(!(relative<1e-7))throw Error("THM · energy "+relative);
     return {relative,loss_GWh:loss/3.6e12,extracted_GWh:f.energy/3.6e12};
   });
   return {rows,frames,audit};
 }
 function run(id,v,nz=24,sub=3){
   if(id!=="thermal"||!v||typeof v!=="object"||Object.keys(v).length!==fields.thermal.length)
     throw Error("THM · inputs");
   for(const [name,,min,max] of fields.thermal)
     if(!Number.isFinite(v[name])||v[name]<min||v[name]>max||name==="cells"&&!Number.isInteger(v[name]))
       throw Error("THM · "+name+" ∈ ["+min+", "+max+"]");
   if(!Number.isInteger(nz)||nz<8||nz>96||!Number.isInteger(sub)||sub<1||sub>24)throw Error("THM · grid");
   const main=integrate(v,nz,sub,true);
   const control=v.restraint===0?main:integrate({...v,restraint:0},nz,sub,false);
   const rows=main.rows.map((a,i)=>a.concat(control.rows[i].slice(1,6))),end=rows.at(-1);
   return {columns:["year","mixed_C","drop_MPa","share_A_pct","thermal_MW","extracted_GWh",
     "A_out_C","B_out_C","A_L_s","B_L_s","control_mixed_C","control_drop_MPa",
     "control_share_A_pct","control_MW","control_GWh"],rows,frames:main.frames,
     x_m:Array.from({length:v.cells},(_,i)=>v.length*(i+.5)/v.cells),
     metrics:[end[1],end[2],end[3],end[5]],audit:main.audit,controlAudit:control.audit,
     constants,nz,steps:samples*sub};
 }
 globalThis.ThermalLab={fields,run,constants};
})();

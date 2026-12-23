"use strict";
// One horizontal, water-filled fracture. Rock columns either side are
// thermally identical. Pressure and elastic opening are quasistatic.
// All examples are synthetic. The local spring and the restraint fraction
// are model assumptions, not a reproduction of a field-calibrated FEM.
(()=>{
 const fields={thm:[
   ["path",350,300,900,10,"m"],["b0",280,160,320,5,"µm"],
   ["dp",1.2,.2,1.5,.05,"MPa"],["kn",140,120,600,10,"GPa/m"],
   ["alpha",9,0,12,.5,"10⁻⁶/K"],["hot",180,120,220,5,"°C"],
   ["cold",60,25,90,5,"°C"],["years",12,1,30,1,"yr"],
   ["cells",64,24,128,8,"–"]
 ]};
 const constants=Object.freeze({
   width_m:250,wall_m:60,pOut_MPa:15,rho_kg_m3:980,cp_J_kgK:4180,
   mu_Pas:.0004,rockCv_J_m3K:2.4e6,rockK_W_mK:2.8,young_Pa:30e9,
   nu:.25,restraint:.1,secondsPerYear:365.25*86400
 });
 const {width_m:W,wall_m:H,pOut_MPa:pOut,rho_kg_m3:rho,cp_J_kgK:cp,
   mu_Pas:mu,rockCv_J_m3K:C,rockK_W_mK:k,young_Pa:E,nu,restraint,secondsPerYear}=constants;
 const samples=80,zeros=n=>new Float64Array(n);
 function validate(id,input){
   if(id!=="thm"||!input||typeof input!=="object"||Array.isArray(input))throw Error("THM · input");
   const v=Object.fromEntries(fields.thm.map(([key,d])=>[key,d]));
   for(const key of Object.keys(input)){
     if(!Object.hasOwn(v,key))throw Error("THM · "+key);
     v[key]=input[key];
   }
   for(const [key,,lo,hi] of fields.thm)
     if(!Number.isFinite(v[key])||v[key]<lo||v[key]>hi||(key==="cells"&&!Number.isInteger(v[key])))
       throw Error("THM · "+key+" ∈ ["+lo+", "+hi+"]"+(key==="cells"?" ∩ ℤ":""));
   return v;
 }

 function integrate(v,nz,sub,save){
   const {cells:nx,b0,hot,cold,alpha,dp,kn}=v,dx=v.path/nx,dT=hot-cold;
   const steps=samples*sub,duration=v.years*secondsPerYear,thermalMPa=restraint*E*alpha*1e-12*dT/(1-nu);
   // u=(hot-T)/(hot-cold). Initial rock u=0, injection u=1.
   const dz=zeros(nz),K=zeros(nz+1),rock=zeros(nx*nz),u=zeros(nx);
   for(let j=0;j<nz;j++){
     dz[j]=H*(2*j+1)/(nz*nz); // cell faces z_j=H(j/nz)^2
     K[j]=2*k/(dz[j]+(j?dz[j-1]:0));
   }
   // K[nz]=0 imposes an insulated outer wall. K[0] is wall to first centre.
   const w=zeros(nz),gain=zeros(nz),link=zeros(nz);
   function eliminate(dt){
     // Implicit wall conduction. Eliminate from the far boundary so each
     // temperature equals a known source plus w[j] times its nearer neighbour.
     for(let j=nz-1;j>=0;j--){
       const cap=C*dz[j]/dt;
       const diag=cap+K[j]+K[j+1]*(1-(j+1<nz?w[j+1]:0));
       w[j]=K[j]/diag;gain[j]=cap/diag;link[j]=K[j+1]/diag;
     }
     for(let i=0;i<nx;i++){
       let source=0;
       for(let j=nz-1;j>=0;j--){
         const z=i*nz+j;
         rock[z]=source=gain[j]*rock[z]+link[j]*source;
       }
     }
   }
   const b=zeros(nx).fill(b0),p=zeros(nx),r=zeros(nx),target=zeros(nx);
   let q,heat=0,maxRe=0,maxIterations=0,closureRel=0;
   function couple(step){
     // Solve simultaneous pressure, upwind heat advection and local elastic
     // opening by Picard iteration. q is flow per unit width in m²/s.
     for(let it=1;it<=60;it++){
       let sum=0;
       for(let i=0;i<nx;i++)sum+=r[i]=1/(b[i]*b[i]*b[i]);
       q=dp*1e-12/(12*mu*dx*sum); // MPa to Pa, µm³ to m³
       const adv=rho*cp*q,exchange=2*dx*K[0],den=adv+exchange*(1-w[0]);
       let pressure=dp,inlet=1,residual=0;
       for(let i=0;i<nx;i++){
         const drop=dp*r[i]/sum;
         p[i]=pOut+pressure-drop/2;
         pressure-=drop;
         if(step)inlet=u[i]=(adv*inlet+exchange*rock[i*nz])/den;
         // MPa / (GPa/m) multiplied by 1000 gives µm of opening.
         target[i]=b0+1000*(p[i]-pOut+thermalMPa*u[i])/kn;
         residual=Math.max(residual,Math.abs(target[i]/b[i]-1));
       }
       if(residual<1e-10){
         maxIterations=Math.max(it,maxIterations);
         closureRel=Math.max(closureRel,residual);
         maxRe=Math.max(maxRe,2*rho*q/mu);
         return;
       }
       b.set(target);
     }
     throw Error("THM · Picard > 60 · step "+step);
   }
   const rows=[],frames=[];
   for(let s=0;s<=steps;s++){
     const dt=duration*(2*s-1)/(steps*steps);
     if(s)eliminate(dt);
     couple(s);
     if(s){
       for(let i=0;i<nx;i++){
         let up=u[i];
         if(!Number.isFinite(up)||up< -1e-10||up>1+1e-10)throw Error("THM · T · step "+s);
         for(let j=0;j<nz;j++){
           const z=i*nz+j;
           rock[z]=up=rock[z]+w[j]*up;
         }
       }
     }
     const out=hot-dT*u[nx-1],power=rho*cp*q*W*(out-cold);
     if(s)heat+=power*dt;
     if(s%sub===0){
       const mean=b.reduce((a,y)=>a+y,0)/nx;
       rows.push([v.years*(s/steps)**2,out,q*W*1000,mean,power/1e6,heat/3.6e12]);
       if(save)frames.push({T:Array.from(u,y=>hot-dT*y),p:Array.from(p),b:Array.from(b)});
     }
   }
   // Independent inventory difference across both rock walls.
   let lost=0;
   for(let i=0;i<nx;i++)for(let j=0;j<nz;j++)lost+=rock[i*nz+j]*dz[j];
   const removed=2*W*dx*C*dT*lost,energyRel=Math.abs(removed-heat)/heat;
   if(!(energyRel<1e-7))throw Error("THM · energy "+energyRel);
   return {rows,frames,audit:{maxIterations,maxRe,closureRel,energyRel,rockLossGWh:removed/3.6e12}};
 }

 // Numerical refinement is exposed for independent benchmark tests.
 function run(id,input={},nz=32,sub=4){
   const v=validate(id,input);
   if(!Number.isInteger(nz)||nz<8||nz>96||!Number.isInteger(sub)||sub<1||sub>16)
     throw Error("THM · discretization");
   const a=integrate(v,nz,sub,true);
   const control=v.alpha===0?a:integrate({...v,alpha:0},nz,sub,false);
   const columns=["year","outlet_C","flow_L_s","mean_b_um","power_MWth","heat_GWhth",
     "outlet_alpha0_C","flow_alpha0_L_s","mean_b_alpha0_um","power_alpha0_MWth","heat_alpha0_GWhth"];
   const rows=a.rows.map((row,i)=>row.concat(control.rows[i].slice(1))),end=rows.at(-1);
   const x_m=Array.from({length:v.cells},(_,i)=>(i+.5)*v.path/v.cells);
   return {columns,rows,metrics:[end[1],end[2],end[3],end[5]],x_m,frames:a.frames,
     audit:a.audit,controlAudit:control.audit,constants,nz,steps:sub*samples};
 }
 globalThis.ThmLab=Object.freeze({fields,run,constants});
})();

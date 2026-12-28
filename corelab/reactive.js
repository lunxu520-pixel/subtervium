"use strict";
(()=>{
 const fields={reactive:[
   ["speed",.8,.1,2,.1,"m/d"],["disp",.35,0,2,.05,"m²/d"],
   ["inlet",2,.2,5,.1,"mol/m³"],["capacity",.45,0,2,.05,"mol/m³"],
   ["decay",.012,0,.1,.001,"d⁻¹"],["pause",20,2,90,1,"d"],
   ["turns",2,1,5,1,"–"],["cells",64,16,128,8,"–"]
 ]};
 const constants={length:100,phi:.18,area:1,injectionDays:60,withdrawDays:60};
 // Dissolved tracers per pore-water volume. c is an immobile CO2-equivalent
 // capacity per unit pore volume. h is H2, m is CH4 and z is a passive control.
 function react(h,c,m,k,dt){
   const fraction=-Math.expm1(-k*dt);
   for(let i=0;i<h.length;i++){
     const extent=Math.min(c[i],h[i]*fraction/4);
     h[i]-=4*extent;c[i]-=extent;m[i]+=extent;
   }
 }
 // Upwind face flux and centered dispersion. At reversal the downstream end
 // becomes the inlet for tracer-free brine. Hold uses two impermeable faces.
 function move(a,faces,u,D,dx,dt,feed){
   const n=a.length;
   faces[0]=u*(u>0?feed:a[0]);faces[n]=u*(u<0?0:a[n-1]);
   for(let i=1;i<n;i++)faces[i]=u*(u>0?a[i-1]:a[i])-D*(a[i]-a[i-1])/dx;
   for(let i=0;i<n;i++)a[i]+=dt/dx*(faces[i]-faces[i+1]);
 }
 const sum=a=>a.reduce((s,x)=>s+x,0);
 function run(id,v,refine=1){
   if(id!=="reactive"||!v||Object.keys(v).length!==fields.reactive.length)throw Error("Transport inputs");
   for(const [k,,lo,hi] of fields.reactive)if(!Number.isFinite(v[k])||v[k]<lo||v[k]>hi||
     (["turns","cells"].includes(k)&&!Number.isInteger(v[k])))throw Error(k);
   if(!Number.isInteger(refine)||refine<1||refine>8)throw Error("refine");
   const {length,phi,area,injectionDays,withdrawDays}=constants;
   const n=v.cells,dx=length/n,dV=dx*phi*area;
   const zero=()=>new Float64Array(n);
   const h=zero(),c=zero().fill(v.capacity),m=zero(),z=zero(),faces=new Float64Array(n+1);
   const frames=[],rows=[],history=[];
   let H=0,recovered=0,remote=0,mOut=0,zOut=0,zFar=0,time=0,steps=0;
   let maxH=0,maxC=0,maxZ=0,maxCourant=0;
   const carbon=n*dV*v.capacity;
   function save(cycle,stage){
     const reacted=4*(sum(m)*dV+mOut),stock=dV*sum(h);
     const errH=Math.abs(H-recovered-remote-stock-reacted);
     const errC=Math.abs(carbon-sum(c)*dV-sum(m)*dV-mOut);
     const errZ=Math.abs(H-zOut-zFar-sum(z)*dV);
     maxH=Math.max(maxH,errH);maxC=Math.max(maxC,errC);maxZ=Math.max(maxZ,errZ);
     if(!(Math.max(maxH,maxC,maxZ)<1e-8))throw Error("H₂ / C balance");
     for(const a of [h,c,m,z])if(!a.every(x=>x>=-1e-12&&Number.isFinite(x)))throw Error("Negative concentration");
     frames.push({h:[...h],c:[...c],m:[...m],z:[...z],cycle,stage});
     rows.push([time,H,recovered,zOut,Math.max(0,reacted),stock,remote,mOut,sum(m)*dV,sum(c)*dV,h[0],m[0],z[0]]);
   }
   save(1,0);
   for(let cycle=1;cycle<=v.turns;cycle++){
     const H0=H,out0=recovered,react0=rows.at(-1)[4];
     for(const [stage,days] of [injectionDays,v.pause,withdrawDays].entries()){
       const u=[v.speed,0,-v.speed][stage],start=time;
       const rate=Math.abs(u)/dx+2*v.disp/dx**2;
       const sub=refine*Math.max(1,Math.ceil(days/20*rate/.8)),dt=days/(20*sub);
       maxCourant=Math.max(maxCourant,dt*rate);
       for(let s=1;s<=20;s++){
         for(let j=0;j<sub;j++){
           react(h,c,m,v.decay,dt/2);
           move(h,faces,u,v.disp,dx,dt,v.inlet);
           const a=dt*phi*area;
           if(u>0){H+=faces[0]*a;remote+=faces[n]*a}
           else if(u<0)recovered-=faces[0]*a;
           move(m,faces,u,v.disp,dx,dt,0);
           mOut+=(faces[n]-faces[0])*a;
           move(z,faces,u,v.disp,dx,dt,v.inlet);
           zOut-=Math.min(0,faces[0])*a;zFar+=faces[n]*a;
           react(h,c,m,v.decay,dt/2);steps++;
         }
         time=start+s*days/20;
         save(cycle,stage);
       }
     }
     history.push([cycle,H-H0,recovered-out0,rows.at(-1)[4]-react0,rows.at(-1)[5]]);
     globalThis.reportProgress?.(cycle,v.turns);
   }
   const loss=rows.at(-1)[4];
   return {rows,columns:["day","in_H2_mol","recovered_H2_mol","passive_recovery_mol","reacted_H2_mol",
       "stored_H2_mol","far_H2_mol","CH4_both_exits_mol","stored_CH4_mol","CO2_capacity_mol","near_H2_mol_m3","near_CH4_mol_m3","near_passive_mol_m3"],
     metrics:[100*recovered/H,100*zOut/H,100*loss/H,loss/4],frames,history,steps,constants,dx,
     audit:{maxH,maxC,maxZ,maxCourant},historyColumns:["cycle","in_mol","recovered_mol","reacted_mol","end_stock_mol"]};
 }
 globalThis.ReactiveLab={run,fields,constants,react,move};
})();

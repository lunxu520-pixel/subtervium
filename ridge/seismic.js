"use strict";
(()=>{
 const fields={seismic:[["rate",5,0,8,.25,"L/s"],["days",30,6,90,2,"d"],["rest",12,0,45,1,"d"],["k",18,10,45,1,"mD"],["radius",700,200,2000,50,"m"],["friction",.6,.3,.8,.05,"–"],["B",.12,.05,.5,.01,"MPa"],["ta",60,5,300,5,"d"],["refine",1,0,2,1,"–"]]};
 const constants={mu:.0005,phi:.08,ct:1e-9,h:100};
 // Normalized Dieterich state, analytic update for piecewise-linear Coulomb stress.
 // Integrate the rate directly with log1p to retain tiny background increments.
 const rel=x=>x===0?1:Math.expm1(x)/x;
 function advance(state,dt,ta,dc,B){
   const a=dt/ta,u=a+dc/B;
   return [state*Math.exp(-u)+a*rel(-u),ta*Math.log1p(a*rel(u)/state)];
 }
 function run(id,v){
   if(id!=="seismic"||!v||Object.keys(v).length!==fields.seismic.length)throw Error("Seismic study inputs");
   for(const [name,,lo,hi] of fields.seismic){
     const z=v[name];
     if(!Number.isFinite(z)||z<lo||z>hi||["days","rest","refine"].includes(name)&&!Number.isInteger(z))throw RangeError(name);
   }
   const {mu,phi,ct,h}=constants,k=v.k*9.869233e-16,D=k/(phi*mu*ct),scale=v.rate*.001*mu/(4*Math.PI*k*h)*1e-6;
   const div=4<<v.refine,dt=1/div,end=v.days+v.rest+90,N=end*div;
   const radii=Array.from({length:37},(_,j)=>200+j*50);
   const half=v.days*div/2,gap=v.rest*div;
   function trace(radius,split){
     const u=radius*radius/(4*D*86400);
     const impulse=Array.from({length:N+1},(_,i)=>i&&scale?scale*DeepEnergyLab.E1(u/(i*dt)):0);
     const p=i=>i>0?impulse[i]:0;
     const at=[];
     let old=0,state=1,area=0,peak=1,day=0,peakP=0;
     for(let i=0;i<=N;i++){
       const pressure=split&&gap?p(i)-p(i-half)+p(i-half-gap)-p(i-half*2-gap):p(i)-p(i-half*2);
       const stress=pressure*v.friction;
       if(i){
         const [x,a]=advance(state,dt,v.ta,stress-old,v.B);
         if(!(x>0&&a>=0&&Number.isFinite(x+a)))throw Error("Nonphysical rate state");
         state=x;area+=a;
       }
       if(1/state>peak){peak=1/state;day=i*dt}
       peakP=Math.max(peakP,pressure);
       if(i%div===0)at.push([pressure,stress,1/state,area]);
       old=stress;
     }
     return {at,peak,day,peakP,area};
   }
   const main=trace(v.radius,true),control=trace(v.radius,false);
   const frames=Array.from({length:end+1},()=>[]);
   radii.forEach((radius,j)=>{
     const {at}=radius===v.radius?main:trace(radius,true);
     at.forEach(([p,,ratio],i)=>frames[i].push([p,ratio]));
     globalThis.reportProgress?.(j+1,radii.length);
   });
   const rows=main.at.map(([p,c,r,z],i)=>{
     const b=control.at[i];
     return [i,r,b[2],1,p,b[0],c,b[1],z,b[3],i,z-i,b[3]-i];
   });
   return {rows,frames,radii,D,constants,dt,volume:v.rate*86.4*v.days,
     frameColumns:["dP_MPa","relative_rate"],peakDay:main.day,referencePeakDay:control.day,controlArea:control.area,
     columns:["day","split_rate_ratio","continuous_rate_ratio","background_ratio","split_MPa","continuous_MPa","split_CFS_MPa","continuous_CFS_MPa","split_equiv_d","continuous_equiv_d","background_d","split_excess_d","continuous_excess_d"],
     metrics:[main.peak,control.peak,main.peakP,main.area-end]};
 }
 globalThis.SeismicLab={fields,constants,run,advance};
})();

"use strict";
(()=>{
 const fields={
   cycles:[
     ["volume",1,.5,3,.1,"10⁶ m³"],["active",35,10,95,1,"%"],
     ["mix",.015,0,.08,.001,"d⁻¹"],["cap",11,7,13,.25,"MPa"],
     ["rate",25,5,50,1,"10³ kmol/d"],["charge",60,10,90,1,"d"],
     ["rest",30,1,90,1,"d"],["draw",60,10,90,1,"d"],["cycles",5,1,10,1,"–"]
   ],
   slip:[
     ["rate",24,0,30,.5,"L/s"],["shut",30,5,120,1,"d"],["k",14,10,50,.5,"mD"],
     ["radius",700,100,2000,25,"m"],["angle",60,0,90,1,"°"],
     ["friction",.6,.45,.85,.01,"–"],["cohesion",.2,0,3,.1,"MPa"]
   ]
 };
 // Two perfectly stirred zones. Both occupy fixed connected gas-pore volumes.
 // Equal-pressure limit, common T, ideal binary gas. Inventories are in kmol.
 // Split exact interzone mole exchange and exact advective displacement.
 function cycles(v,sub){
   const constants={R:8314.46261815324,T:323,p0:6,H2_t_kmol:.002016,CH4_t_kmol:.016043};
   const {R,T,p0,H2_t_kmol:H,CH4_t_kmol:C}=constants;
   const a=v.active/100,b=1-a,perMPa=v.volume*1e12/(R*T);
   const lower=p0*perMPa,upper=v.cap*perMPa,rate=v.rate*1000;
   let n=lower,x=0,y=0,hIn=0,hOut=0,cOut=0,balance=0,t=0;
   const rows=[],history=[];
   const h=()=>n*(a*x+b*y);
   function mix(dt){
     const change=(x-y)*(-Math.expm1(-v.mix*dt));
     x-=b*change;y+=a*change;
   }
   function advance(dt,sign){
     const dn=sign>0?Math.min(upper-n,dt*rate):sign<0?-Math.min(n-lower,dt*rate):0;
     const live=Math.abs(dn)/rate;
     if(live){
       mix(live/2);
       const before=h(),z=Math.log1p(dn/n);
       if(dn>0){
         // During injection (1-a)dn goes from the near to the far zone.
         // Near H2 fraction obeys dx/dln(n)=(1-x)/a.
         x+=(1-x)*(-Math.expm1(-z/a));
         n+=dn;
         y=((before+dn)/n-a*x)/b;
         hIn+=dn;
       }else{
         // During withdrawal the far-zone composition is advected intact.
         // dx/dln(n)=(1-a)(x-y)/a. Integrate the produced mixture by balance.
         x+=(x-y)*Math.expm1(z*b/a);
         n+=dn;
         const removed=before-h();
         hOut+=removed;cOut+=-dn-removed;
       }
       mix(live/2);
     }
     mix(Math.max(0,dt-live)); // If a bound is hit mid-step, only exchange continues.
     if(Math.min(x,y)<-1e-10||Math.max(x,y)>1+1e-10||!Number.isFinite(x+y))throw Error("H₂ · fraction");
     balance=Math.max(balance,Math.abs(hIn-hOut-h())*H,Math.abs(lower-cOut-n+h())*C);
     if(balance>1e-6)throw Error("H₂ · balance "+balance+" t");
   }
   function save(day){
     rows.push([day,n/perMPa,100*x,100*y,hIn*H,hOut*H,h()*H,cOut*C,(n-h())*C]);
   }
   function phase(days,sign){
     for(let i=1;i<=16;i++){
       for(let j=0;j<sub;j++)advance(days/(16*sub),sign);
       save(t+days*i/16);
     }
     t+=days;
   }
   save(0);
   for(let i=1;i<=v.cycles;i++){
     const h0=hIn,h1=hOut,c1=cOut;
     phase(v.charge,1);
     const peak=n/perMPa;
     phase(v.rest,0);phase(v.draw,-1);
     const dh=hOut-h1,dc=cOut-c1;
     history.push([i,(hIn-h0)*H,dh*H,dc*C,100*dh/(dh+dc),h()*H,peak]);
   }
   return {columns:["day","pressure_MPa","H2_near_pct","H2_far_pct","H2_in_t","H2_out_t","H2_stock_t","CH4_out_t","CH4_stock_t"],
     rows,metrics:[hIn*H,h()*H,100*hOut/hIn,history.at(-1)[4]],
     historyColumns:["cycle","H2_in_t","H2_out_t","CH4_out_t","H2_produced_mol_pct","end_H2_t","peak_MPa"],
     history,balance,constants,substeps:sub*48*v.cycles};
 }

 // E1(x) = integral from x to infinity of exp(-s)/s ds. Log series for x<=1.
 // For larger arguments evaluate a continued fraction with Lentz iteration.
 function E1(x){
   if(!(x>0))throw RangeError("E1");
   if(x>745)return 0;
   if(x<=1){
     let sum=-Math.log(x)-.5772156649015329,term=1;
     for(let i=1;i<=60;i++){
       term*=-x/i;sum-=term/i;
       if(Math.abs(term/i)<1e-17)return sum;
     }
   }else{
     let b=x+1,c=1e200,d=1/b,h=d;
     for(let i=1;i<=200;i++){
       b+=2;d=1/(b-i*i*d);c=b-i*i/c;
       const delta=d*c;h*=delta;
       if(Math.abs(delta-1)<2e-15)return Math.exp(-x)*h;
     }
   }
   throw Error("E1 · convergence");
 }
 // Infinite radially symmetric layer, line-source pulse and a Coulomb receiver.
 function slip(v){
   const constants={mu:.0005,phi:.08,ct:1e-9,h:100,s1:85,s3:45,p0:25};
   const {mu,phi,ct,h,s1,s3,p0}=constants;
   const k=v.k*9.869233e-16,D=k/(phi*mu*ct),scale=v.rate*.001*mu/(4*Math.PI*k*h)*1e-6;
   const {shut,radius,friction:f,cohesion:c}=v;
   const lag=r=>r*r/(4*D*86400);
   function pulse(r,t){
     if(!t||!scale)return 0;
     const u=lag(r);
     return scale*(E1(u/t)-(t>shut?E1(u/(t-shut)):0));
   }
   // Zero of dP/dt after shut-in. u is the time of the impulse-response peak.
   // The post-injection delay d is bounded by u. Avoid a subtractive derivative.
   const u=lag(radius);
   let lo=0,hi=u;
   for(let j=0;j<64;j++){
     const d=(hi+lo)/2;
     if(u*shut/d/(d+shut)>Math.log1p(shut/d))lo=d;else hi=d;
   }
   const delay=scale?(hi+lo)/2:0,peakDay=shut+delay;
   const theta=v.angle*Math.PI/180;
   const normal=s3+(s1-s3)*Math.cos(theta)**2,tau=(s1-s3)*Math.sin(theta)*Math.cos(theta);
   const initialMargin=c+f*(normal-p0)-Math.abs(tau);
   const peak=pulse(radius,peakDay),minMargin=initialMargin-f*peak;
   const profiles=[],rows=[],cells=80,length=2000;
   const times=Array.from({length:161},(_,i)=>i<=80?shut*(i/80)**2:shut+60*((i-80)/80)**2);
   if(scale&&!times.some(t=>Math.abs(t-peakDay)<1e-9)){times.push(peakDay);times.sort((a,b)=>a-b)}
   for(const t of times){
     const dp=pulse(radius,t),pressure=Array.from({length:cells},(_,i)=>pulse((i+.5)*length/cells,t));
     if(!pressure.every(q=>q>=0&&q<normal-p0))throw Error("Coulomb · invalid effective stress");
     profiles.push([pressure,pressure.map(q=>initialMargin-f*q),pressure.map(q=>f*q)]);
     rows.push([t,dp,f*dp,initialMargin-f*dp,0,normal-p0-dp,Math.abs(tau),c+f*(normal-p0-dp)]);
   }
   return {columns:["day","dP_MPa","dCFS_MPa","margin_MPa","zero_MPa","effective_normal_MPa","abs_shear_MPa","strength_MPa"],
     rows,metrics:[peak,delay,f*peak,minMargin],D,constants,peakDay,initialMargin,normal,tau,
     profiles,profileColumns:["dP_MPa","margin_MPa","dCFS_MPa"],cells,length};
 }
 function run(id,v,sub=8){
   if(!Object.hasOwn(fields,id)||!v||typeof v!=="object"||Array.isArray(v)||Object.keys(v).length!==fields[id].length)
     throw Error("DeepEnergyLab · input");
   for(const [key,,lo,hi] of fields[id])if(!Number.isFinite(v[key])||v[key]<lo||v[key]>hi||
       (key==="cycles"&&!Number.isInteger(v[key])))throw RangeError(key+" ∈ ["+lo+", "+hi+"]");
   if(!Number.isInteger(sub)||sub<1||sub>128)throw RangeError("sub");
   const r=id==="slip"?slip(v):cycles(v,sub);
   if(!r.metrics.every(Number.isFinite)||!r.rows.every(row=>row.every(Number.isFinite)))throw Error(id+" · nonfinite");
   return r;
 }
 globalThis.DeepEnergyLab={fields,run,E1};
})();

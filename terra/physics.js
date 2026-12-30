"use strict";
(()=>{
 const fields={physics:[
   ["truth",.006,.002,.018,.0005,"m²/s"],["sensors",3,1,5,1,"–"],["noise",8,0,80,1,"kPa"],
   ["weight",.1,.01,1,.01,"–"],["epochs",600,50,1600,50,"–"],["seed",51,1,99999,1,"–"]
 ]};
 const constants={length_m:100,duration_s:172800,scale_kPa:1000,testStart_d:1.2,
   inputBound_D:[.0005,.03],sizes:[2,6,6,1],collocation:[8,8],initLambda:1.5};
 const {length_m:L,duration_s:T,scale_kPa:P,sizes}=constants,pi2=Math.PI**2,scale=pi2*T/(L*L);
 const ids=n=>Array.from({length:n},(_,j)=>j);
 function rng(seed){
   let s=seed>>>0;
   return ()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296};
 }
 const initial=x=>x===0||x===1?0:Math.sin(Math.PI*x);
 const exact=(x,t,D)=>initial(x)*Math.exp(-scale*D*t);
 function measurements(v){
   const rand=rng(v.seed^0x530e2777),observations=[];
   for(let j=1;j<=v.sensors;j++)for(let i=1;i<=7;i++){
     const x=j/(v.sensors+1),t=i*.08;
     observations.push([x,t,exact(x,t,v.truth)+v.noise*(2*rand()-1)/P]);
   }
   return observations;
 }
 // Forward automatic differentiation in space/time, reverse differentiation
 // of those jets through every layer. Each neuron stores (v, v_x, v_xx, v_t).
 function network(seed){
   const rand=rng(seed),zeros=n=>new Float64Array(n);
   const y=sizes.map(n=>zeros(4*n)),adj=sizes.map(n=>zeros(4*n)),pre=sizes.map(n=>zeros(4*n));
   let count=0;
   const offset=sizes.map((n,l)=>{
     const start=count;if(l)count+=(sizes[l-1]+1)*n;return start;
   });
   const weights=zeros(count),gradient=zeros(count);
   for(let l=1;l<sizes.length;l++){
     const dim=sizes[l-1],span=Math.sqrt(6/(dim+sizes[l]));
     for(let k=0;k<sizes[l];k++)for(let i=0;i<dim;i++)
       weights[offset[l]+k*(dim+1)+i]=(2*rand()-1)*span;
   }
   const result=zeros(4),last=sizes.length-1;
   function forward(x,t){
     // Symmetry about x=1/2 is a shared architectural prior in both arms.
     const q=2*x-1;
     y[0][0]=2*q*q-1;y[0][1]=8*q;y[0][2]=16;y[0][4]=2*t-1;y[0][7]=2;
     for(let l=1;l<=last;l++){
       const a=y[l-1],b=y[l],z=pre[l],n=sizes[l-1];
       for(let j=0;j<sizes[l];j++){
         const base=offset[l]+j*(n+1),k=j*4;
         let v=weights[base+n],dx=0,dxx=0,dt=0;
         for(let i=0;i<n;i++){
           const w=weights[base+i],p=4*i;
           v+=w*a[p];dx+=w*a[p+1];dxx+=w*a[p+2];dt+=w*a[p+3];
         }
         z[k]=v;z[k+1]=dx;z[k+2]=dxx;z[k+3]=dt;
         if(l===last){b.set(z);continue}
         const s=1/Math.sqrt(1+v*v),d=s*s*s,dd=-3*v*d*s*s;
         b[k]=v*s;b[k+1]=d*dx;b[k+2]=dd*dx*dx+d*dxx;b[k+3]=d*dt;
       }
     }
     const net=y[last],f=4*x*(1-x),fx=4-8*x,ic=initial(x);
     result[0]=ic+t*f*net[0];
     result[1]=Math.PI*Math.cos(Math.PI*x)+t*(fx*net[0]+f*net[1]);
     result[2]=-pi2*ic+t*(-8*net[0]+2*fx*net[1]+f*net[2]);
     result[3]=f*(net[0]+t*net[3]);
     return result;
   }
   function backward(x,t,value,second,time){
     const f=4*x*(1-x),b=adj[last];
     b[0]=t*f*value-8*t*second+f*time;b[1]=2*t*(4-8*x)*second;
     b[2]=t*f*second;b[3]=t*f*time;
     for(let l=last;l>0;l--){
       const a=y[l-1],dz=adj[l],da=adj[l-1],z=pre[l],n=sizes[l-1];
       da.fill(0);
       for(let j=0;j<sizes[l];j++){
         const base=offset[l]+j*(n+1),k=4*j;
         let v=dz[k],dx=dz[k+1],dxx=dz[k+2],dt=dz[k+3];
         if(l!==last){
           const r=z[k],s=1/Math.sqrt(1+r*r),d=s*s*s,dd=-3*r*d*s*s,ddd=3*(4*r*r-1)*d*s*s*s*s;
           const xx=z[k+1];
           v=v*d+dx*dd*xx+dxx*(ddd*xx*xx+dd*z[k+2])+dt*dd*z[k+3];
           dx=dx*d+dxx*2*dd*xx;dxx*=d;dt*=d;
         }
         gradient[base+n]+=v;
         for(let i=0;i<n;i++){
           const p=4*i,w=weights[base+i];
           gradient[base+i]+=v*a[p]+dx*a[p+1]+dxx*a[p+2]+dt*a[p+3];
           if(l>1){da[p]+=w*v;da[p+1]+=w*dx;da[p+2]+=w*dxx;da[p+3]+=w*dt}
         }
       }
     }
   }
   return {weights,gradient,forward,backward};
 }
 const collocation=ids(8).flatMap(i=>ids(8).map(j=>[(i+.5)/8,(j+.5)/8]));
 function objective(net,obs,lambda,weight){
   let data=0,pde=0,grad=0;
   net.gradient.fill(0);
   for(const [x,t,measured] of obs){
     const e=net.forward(x,t)[0]-measured;
     net.backward(x,t,2*e/obs.length,0,0);
     data+=e*e;
   }
   if(weight)for(const [x,t] of collocation){
     const f=net.forward(x,t),e=f[3]-lambda*f[2]/pi2,c=2*e*weight/collocation.length;
     pde+=e*e;grad-=c*f[2]/pi2;
     net.backward(x,t,0,-lambda*c/pi2,c);
   }
   data/=obs.length;pde/=collocation.length;
   return {data,pde,loss:data+weight*pde,grad};
 }
 // The training procedure receives measurements only, never the true D
 // or held-out analytical pressures. The reference arm has no PDE term.
 function train(obs,{seed,epochs,weight},progress){
   const net=network(seed),w=net.weights,n=w.length,curve=[];
   const m=new Float64Array(n+1),s=new Float64Array(n+1);
   let lambda=constants.initLambda;
   const [min,max]=constants.inputBound_D.map(d=>scale*d);
   for(let step=0;step<=epochs;step++){
     const e=objective(net,obs,lambda,weight);
     if(!Number.isFinite(e.loss+lambda))throw Error("PINN · nonfinite objective");
     if(step%10===0||step===epochs)curve.push([step,e.loss,P*Math.sqrt(e.data),Math.sqrt(e.pde),lambda/scale]);
     if(step===epochs)break;
     const factor=.1+.9*(1-step/epochs)**2,b1=1-.9**(step+1),b2=1-.999**(step+1);
     for(let i=0;i<=n;i++){
       const g=i===n?e.grad:net.gradient[i];
       m[i]=.9*m[i]+.1*g;s[i]=.999*s[i]+.001*g*g;
       const update=factor*(m[i]/b1)/(Math.sqrt(s[i]/b2)+1e-8);
       if(i===n)lambda=Math.min(max,Math.max(min,lambda-.035*update));
       else w[i]-=.018*update;
     }
     if(progress&&(step%20===19||step+1===epochs))progress(step+1);
   }
   return {net,curve,D:weight?lambda/scale:null,atBound:weight>0&&(lambda===min||lambda===max)};
 }
 // Independent inverse using the known sine mode. Invert each bounded
 // measurement interval exactly, then intersect with the search range.
 function referenceFit(obs,noise,estimated){
   const [min,max]=constants.inputBound_D;
   let lower=min,upper=max;
   for(const [x,t,p] of obs){
     const a=initial(x),hi=p+noise/P,lo=p-noise/P;
     if(!(hi>0&&t>0&&a>0))throw Error("No compatible decay mode");
     lower=Math.max(lower,Math.log(a/hi)/(scale*t));
     if(lo>0)upper=Math.min(upper,Math.log(a/lo)/(scale*t));
   }
   const tol=1e-12;
   if(lower-upper>tol)throw Error("Inconsistent measurement bounds");
   if(lower>upper)lower=upper=(lower+upper)/2;
   const mse=d=>obs.reduce((s,[x,t,p])=>s+(exact(x,t,d)-p)**2,0)/obs.length;
   const step=(max-min)/256;
   let best=min,error=mse(min);
   for(let j=1;j<=256;j++){
     const d=min+j*step,e=mse(d);
     if(e<error){best=d;error=e}
   }
   let a=Math.max(min,best-step),b=Math.min(max,best+step);
   // Solve half the MSE derivative for zero. Subtracting nearly identical
   // losses at the optimum loses precision and can change across JS engines.
   const slope=d=>obs.reduce((s,[x,t,p])=>{
     const y=exact(x,t,d);return s+scale*t*y*(p-y);
   },0);
   let D=best;
   if(slope(a)<=0&&slope(b)>=0){
     for(let j=0;j<52;j++){
       const m=(a+b)/2;
       if(slope(m)<0)a=m;else b=m;
     }
     if(mse((a+b)/2)<=error)D=(a+b)/2;
   }
   return {D,trainRMSE:P*Math.sqrt(mse(D)),interval:[lower,upper],
     consistent:lower-tol<=estimated&&estimated<=upper+tol};
 }
 function run(id,v){
   if(id!=="physics"||!v||Object.keys(v).length!==fields.physics.length)throw Error("PINN · input");
   for(const [k,,lo,hi] of fields.physics)
     if(!Number.isFinite(v[k])||v[k]<lo||v[k]>hi||(["seed","sensors","epochs"].includes(k)&&!Number.isInteger(v[k])))throw Error(k);
   const obs=measurements(v);
   const main=train(obs,v,j=>globalThis.reportProgress?.(j,2*v.epochs));
   const control=train(obs,{...v,weight:0},j=>globalThis.reportProgress?.(v.epochs+j,2*v.epochs));
   const analytical=referenceFit(obs,v.noise,main.D);
   const frames=[],rows=[],x_m=ids(41).map(j=>j*L/40);
   let ae=0,be=0,ce=0,testN=0,outside=0;
   for(let i=0;i<=40;i++){
     const t=i/40;
     let a=0,b=0,residual=0;
     const profile=x_m.map((x,j)=>{
       const xi=x/L,p=main.net.forward(xi,t),base=control.net.forward(xi,t);
       const truth=exact(xi,t,v.truth),e=p[3]-scale*main.D*p[2]/pi2;
       if(j&&j<40){
         a+=(P*(p[0]-truth))**2;b+=(P*(base[0]-truth))**2;residual+=e*e;
         if(i>=24)ce+=(P*(exact(xi,t,analytical.D)-truth))**2;
         if(p[0]<-1e-9||p[0]>1+1e-9)outside++;
       }
       return [P*truth,P*p[0],P*base[0],e];
     });
     if(i>=24){ae+=a;be+=b;testN+=39}
     frames.push(profile);
     rows.push([2*t,...profile[20].slice(0,3),Math.sqrt(a/39),Math.sqrt(b/39),Math.sqrt(residual/39)]);
   }
   analytical.testRMSE=Math.sqrt(ce/testN);
   const metrics=[main.D,100*Math.abs(main.D/v.truth-1),Math.sqrt(ae/testN),Math.sqrt(be/testN)];
   if(!metrics.every(Number.isFinite)||!frames.every(f=>f.every(r=>r.every(Number.isFinite))))throw Error("PINN · nonfinite predictions");
   return {rows,metrics,analytical,frames,x_m,constants,atBound:main.atBound,outside,testN,
     columns:["day","exact_mid_kPa","PINN_mid_kPa","control_mid_kPa","PINN_RMSE_kPa","control_RMSE_kPa","PDE_rms"],
     frameColumns:["exact_kPa","PINN_kPa","control_kPa","PINN_residual"],
     observations:obs.map(([x,t,p])=>[L*x,2*t,P*p]),observationColumns:["m","day","kPa"],
     curve:main.curve.map((a,j)=>[...a,control.curve[j][2]]),
     curveColumns:["epoch","loss","train_kPa","PDE_rms","D_m2_s","control_train_kPa"],
     model:{activation:"x/sqrt(1+x²)",layout:"layer,out,in+bias",main:[...main.net.weights],control:[...control.net.weights]}};
 }
 globalThis.PhysicsLab={fields,run,network,objective,measurements,train,initial,exact,referenceFit,constants};
})();

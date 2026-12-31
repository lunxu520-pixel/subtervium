"use strict";
(()=>{
 const fields={planar:[
   ["truth",.004,.001,.009,.0005,"m²/s"],["sensors",3,2,5,1,"–"],["noise",6,0,60,1,"kPa"],
   ["weight",.1,.005,1,.005,"–"],["epochs",700,50,1500,50,"–"],["seed",51,1,99999,1,"–"]
 ]};
 const constants={length_m:120,width_m:80,duration_s:172800,scale_kPa:1000,testStart_d:1.2,
   nx:25,ny:17,mode21:.12,mode12:.075,inputBound_D:[.0005,.02],sizes:[3,6,6,1],collocation:[5,5,6],initLambda:1};
 const {length_m:L,width_m:W,duration_s:T,scale_kPa:P,sizes,nx,ny,mode21:A,mode12:B}=constants;
 const pi=Math.PI,pi2=pi**2,ax=T/(L*L),ay=T/(W*W);
 const scale=pi2*(ax+ay),rateX=pi2*(4*ax+ay),rateY=pi2*(ax+4*ay);
 const ids=n=>Array.from({length:n},(_,j)=>j);
 function rng(seed){
   let s=seed>>>0;
   return ()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296};
 }
 const sin=x=>x===0||x===1?0:Math.sin(pi*x);
 const exact=(x,y,t,D)=>sin(x)*sin(y)*(Math.exp(-scale*D*t)+
   2*A*Math.cos(pi*x)*Math.exp(-rateX*D*t)+2*B*Math.cos(pi*y)*Math.exp(-rateY*D*t));
 function measurements(v){
   const rand=rng(v.seed^0x530e2777),observations=[];
   for(let j=1;j<=v.sensors;j++)for(let k=1;k<=v.sensors;k++)for(let i=1;i<=6;i++){
     const x=j/(v.sensors+1),y=k/(v.sensors+1),t=i*.09;
     observations.push([x,y,t,exact(x,y,t,v.truth)+v.noise*(2*rand()-1)/P]);
   }
   return observations;
 }
 // Each layer propagates jets (value, x, xx, y, yy, t) in normalized coordinates.
 // Differentiate these jets in reverse so the loss includes the two curvatures.
 function network(seed){
   const rand=rng(seed),zeros=n=>new Float64Array(n);
   const y=sizes.map(n=>zeros(6*n)),adj=sizes.map(n=>zeros(6*n)),pre=sizes.map(n=>zeros(6*n));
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
   const result=zeros(6),last=sizes.length-1;
   y[0][1]=2;y[0][9]=2;y[0][17]=2;
   function forward(x,h,t){
     y[0][0]=2*x-1;y[0][6]=2*h-1;y[0][12]=2*t-1;
     for(let l=1;l<=last;l++){
       const a=y[l-1],b=y[l],z=pre[l],n=sizes[l-1];
       for(let j=0;j<sizes[l];j++){
         const base=offset[l]+j*(n+1),k=j*6;
         let v=weights[base+n],dx=0,dxx=0,dy=0,dyy=0,dt=0;
         for(let i=0;i<n;i++){
           const w=weights[base+i],p=6*i;
           v+=w*a[p];dx+=w*a[p+1];dxx+=w*a[p+2];dy+=w*a[p+3];dyy+=w*a[p+4];dt+=w*a[p+5];
         }
         z[k]=v;z[k+1]=dx;z[k+2]=dxx;z[k+3]=dy;z[k+4]=dyy;z[k+5]=dt;
         if(l===last){b.set(z);continue}
         const s=1/Math.sqrt(1+v*v),d=s*s*s,dd=-3*v*d*s*s;
         b[k]=v*s;b[k+1]=d*dx;b[k+2]=dd*dx*dx+d*dxx;
         b[k+3]=d*dy;b[k+4]=dd*dy*dy+d*dyy;b[k+5]=d*dt;
       }
     }
     // Both networks enforce all four boundaries and the initial field exactly.
     const net=y[last],sx=sin(x),sy=sin(h),cx=Math.cos(pi*x),cy=Math.cos(pi*h);
     const f=sx*sy,fx=pi*cx*sy,fy=pi*sx*cy;
     const a=1+2*A*cx+2*B*cy+t*net[0],bx=-2*A*pi*sx+t*net[1],by=-2*B*pi*sy+t*net[3];
     result[0]=f*a;
     result[1]=fx*a+f*bx;
     result[2]=-pi2*f*a+2*fx*bx+f*(-2*A*pi2*cx+t*net[2]);
     result[3]=fy*a+f*by;
     result[4]=-pi2*f*a+2*fy*by+f*(-2*B*pi2*cy+t*net[4]);
     result[5]=f*(net[0]+t*net[5]);
     return result;
   }
   function backward(x,h,t,value,xx,yy,time){
     const sx=sin(x),sy=sin(h),f=sx*sy,b=adj[last];
     b[0]=f*(t*(value-pi2*(xx+yy))+time);
     b[1]=2*t*pi*Math.cos(pi*x)*sy*xx;b[2]=t*f*xx;
     b[3]=2*t*pi*sx*Math.cos(pi*h)*yy;b[4]=t*f*yy;b[5]=t*f*time;
     for(let l=last;l>0;l--){
       const a=y[l-1],dz=adj[l],da=adj[l-1],z=pre[l],n=sizes[l-1];
       da.fill(0);
       for(let j=0;j<sizes[l];j++){
         const base=offset[l]+j*(n+1),k=6*j;
         let v=dz[k],dx=dz[k+1],dxx=dz[k+2],dy=dz[k+3],dyy=dz[k+4],dt=dz[k+5];
         if(l!==last){
           const r=z[k],s=1/Math.sqrt(1+r*r),d=s*s*s,dd=-3*r*d*s*s,ddd=3*(4*r*r-1)*d*s*s*s*s;
           const u=z[k+1],w=z[k+3];
           v=v*d+dd*(dx*u+dxx*z[k+2]+dy*w+dyy*z[k+4]+dt*z[k+5])+ddd*(dxx*u*u+dyy*w*w);
           dx=dx*d+dxx*2*dd*u;dxx*=d;dy=dy*d+dyy*2*dd*w;dyy*=d;dt*=d;
         }
         gradient[base+n]+=v;
         for(let i=0;i<n;i++){
           const p=6*i,w=weights[base+i];
           gradient[base+i]+=v*a[p]+dx*a[p+1]+dxx*a[p+2]+dy*a[p+3]+dyy*a[p+4]+dt*a[p+5];
           if(l>1){
             da[p]+=w*v;da[p+1]+=w*dx;da[p+2]+=w*dxx;
             da[p+3]+=w*dy;da[p+4]+=w*dyy;da[p+5]+=w*dt;
           }
         }
       }
     }
   }
   return {weights,gradient,forward,backward};
 }
 const [cx,cy,ct]=constants.collocation;
 const collocation=ids(cx).flatMap(i=>ids(cy).flatMap(j=>ids(ct).map(k=>[(i+.5)/cx,(j+.5)/cy,(k+.5)/ct])));
 function objective(net,obs,lambda,weight){
   let data=0,pde=0,grad=0;
   net.gradient.fill(0);
   for(const [x,y,t,measured] of obs){
     const e=net.forward(x,y,t)[0]-measured;
     net.backward(x,y,t,2*e/obs.length,0,0,0);
     data+=e*e;
   }
   if(weight)for(const [x,y,t] of collocation){
     const f=net.forward(x,y,t),lap=(ax*f[2]+ay*f[4])/scale;
     const e=f[5]-lambda*lap,c=2*e*weight/collocation.length;
     pde+=e*e;grad-=c*lap;
     net.backward(x,y,t,0,-ax*lambda*c/scale,-ay*lambda*c/scale,c);
   }
   data/=obs.length;pde/=collocation.length;
   return {data,pde,loss:data+weight*pde,grad};
 }
 // Train on early labels only. Full-domain collocation imposes evolution beyond the labels.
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
 // q(D) is strictly decreasing at every interior sensor for these three modes:
 // (2 A rateX + 2 B rateY) < scale, and both higher modes decay faster.
 function referenceFit(obs,noise,estimated){
   const [min,max]=constants.inputBound_D;
   let lower=min,upper=max;
   for(const [x,y,t,p] of obs){
     const q=d=>exact(x,y,t,d),hi=p+noise/P,lo=p-noise/P;
     if(!(t>0&&x>0&&x<1&&y>0&&y<1&&hi>=q(max)&&lo<=q(min)))throw Error("Incompatible pressure data");
     const root=target=>{
       let a=min,b=max;
       for(let i=0;i<52;i++){const m=(a+b)/2;if(q(m)>target)a=m;else b=m}
       return (a+b)/2;
     };
     lower=Math.max(lower,root(hi));upper=Math.min(upper,root(lo));
   }
   const tol=1e-12;
   if(lower-upper>tol)throw Error("Inconsistent measurement bounds");
   if(lower>upper)lower=upper=(lower+upper)/2;
   const mse=d=>obs.reduce((s,[x,y,t,p])=>s+(exact(x,y,t,d)-p)**2,0)/obs.length;
   const step=(max-min)/256;
   let best=min,error=mse(min);
   for(let j=1;j<=256;j++){
     const d=min+j*step,e=mse(d);
     if(e<error){best=d;error=e}
   }
   let a=Math.max(min,best-step),b=Math.min(max,best+step);
   const slope=d=>obs.reduce((s,[x,y,t,p])=>{
     const grad=-t*sin(x)*sin(y)*(scale*Math.exp(-scale*d*t)+
       2*A*Math.cos(pi*x)*rateX*Math.exp(-rateX*d*t)+2*B*Math.cos(pi*y)*rateY*Math.exp(-rateY*d*t));
     return s+grad*(exact(x,y,t,d)-p);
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
   if(id!=="planar"||!v||Object.keys(v).length!==fields.planar.length)throw Error("PINN · input");
   for(const [k,,lo,hi] of fields.planar)
     if(!Number.isFinite(v[k])||v[k]<lo||v[k]>hi||(["seed","sensors","epochs"].includes(k)&&!Number.isInteger(v[k])))throw Error(k);
   const obs=measurements(v);
   const main=train(obs,v,j=>globalThis.reportProgress?.(j,2*v.epochs));
   const control=train(obs,{...v,weight:0},j=>globalThis.reportProgress?.(v.epochs+j,2*v.epochs));
   const analytical=referenceFit(obs,v.noise,main.D);
   const frames=[],rows=[],x_m=ids(nx).map(j=>j*L/(nx-1)),y_m=ids(ny).map(j=>j*W/(ny-1)),inner=(nx-2)*(ny-2);
   let ae=0,be=0,ce=0,testN=0,outside=0;
   for(let i=0;i<=20;i++){
     const t=i/20,test=i/10>=constants.testStart_d;
     let a=0,b=0,residual=0;
     const frame=y_m.flatMap((h,k)=>x_m.map((x,j)=>{
       const xi=x/L,eta=h/W,p=main.net.forward(xi,eta,t),base=control.net.forward(xi,eta,t);
       const truth=exact(xi,eta,t,v.truth),e=p[5]-main.D*(ax*p[2]+ay*p[4]);
       if(j&&j<nx-1&&k&&k<ny-1){
         a+=(P*(p[0]-truth))**2;b+=(P*(base[0]-truth))**2;residual+=e*e;
         if(test)ce+=(P*(exact(xi,eta,t,analytical.D)-truth))**2;
         if(p[0]<-1e-9||p[0]>1+2*(A+B)+1e-9)outside++;
       }
       return [P*truth,P*p[0],P*base[0],e===0?0:e];
     }));
     if(test){ae+=a;be+=b;testN+=inner}
     frames.push(frame);
     rows.push([i/10,...frame[(nx*ny-1)/2].slice(0,3),Math.sqrt(a/inner),Math.sqrt(b/inner),Math.sqrt(residual/inner)]);
   }
   analytical.testRMSE=Math.sqrt(ce/testN);
   const metrics=[main.D,100*Math.abs(main.D/v.truth-1),Math.sqrt(ae/testN),Math.sqrt(be/testN)];
   if(!metrics.every(Number.isFinite)||!frames.every(f=>f.every(r=>r.every(Number.isFinite))))throw Error("PINN · nonfinite predictions");
   return {rows,metrics,analytical,frames,x_m,y_m,constants,atBound:main.atBound,outside,testN,
     columns:["day","exact_mid_kPa","PINN_mid_kPa","control_mid_kPa","PINN_RMSE_kPa","control_RMSE_kPa","PDE_rms"],
     frameColumns:["exact_kPa","PINN_kPa","control_kPa","PINN_residual"],
     observations:obs.map(([x,y,t,p])=>[L*x,W*y,2*t,P*p]),observationColumns:["x_m","y_m","day","kPa"],
     curve:main.curve.map((a,j)=>[...a,control.curve[j][2]]),
     curveColumns:["epoch","loss","train_kPa","PDE_rms","D_m2_s","control_train_kPa"],
     model:{activation:"x/sqrt(1+x²)",layout:"layer,out,in+bias",main:[...main.net.weights],control:[...control.net.weights]}};
 }
 globalThis.PlanarLab={fields,run,network,objective,measurements,train,exact,referenceFit,constants};
})();

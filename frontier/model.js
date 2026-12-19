"use strict";
(()=>{
const seq=(n,fn)=>Array.from({length:n},(_,i)=>fn(i));
const sum=a=>a.reduce((s,x)=>s+x,0),mean=a=>sum(a)/a.length,rms=a=>Math.sqrt(mean(a.map(x=>x*x)));
function check(ok,m){if(!ok)throw Error(m)}
// Dimensionless 1D waterflood, initial and injected effective saturation 0 and 1.
// Cell coordinates are integer multiples of the finest dyadic interval.
function amr({mob,threshold},tick){
 const fine=256,cycles=20,dt=.02/64;
 const frac=s=>mob*s*s/(mob*s*s+(1-s)**2);
 const derivative=s=>2*mob*s*(1-s)/(mob*s*s+(1-s)**2)**2;
 const shock=1/Math.sqrt(mob+1),speed=frac(shock)/shock;
 const exact=(x,t)=>{
   if(t===0||x>speed*t)return 0;
   let a=shock,b=1;
   for(let i=0;i<45;i++){const m=(a+b)/2;if(derivative(m)>x/t)a=m;else b=m}
   return (a+b)/2;
 };
 function solve(n,adapt){
   let cells=seq(n,i=>[fine*i/n,fine/n,0]),work=0,exit=0,closure=0,splits=0,merges=0;
   const frames=[];
   function regrid(){
     const next=[];
     for(let i=0;i<cells.length;i++){
       const [x,w,s]=cells[i],prev=i?cells[i-1][2]:1,b=cells[i+1],right=b?b[2]:s;
       if(w>1&&Math.max(Math.abs(s-prev),Math.abs(s-right))>threshold){
         next.push([x,w/2,s],[x+w/2,w/2,s]);splits++;
       }else if(b&&w===b[1]&&w<16&&x%(2*w)===0&&
         Math.max(Math.abs(s-right),Math.abs(s-prev),Math.abs(right-(cells[i+2]?.[2]??right)))<threshold/5){
         next.push([x,2*w,(s+right)/2]);merges++;i++;
       }else next.push(cells[i]);
     }
     cells=next;
   }
   for(let step=0;step<=cycles*64;step++){
     if(adapt&&step%4===0&&step<cycles*64)regrid();
     if(step%64===0){
       const values=cells.flatMap(([,w,s])=>Array(w).fill(s));
       check(values.length===fine&&values.every(s=>s>=0&&s<=1),"AMR · bounds");
       closure=Math.max(closure,Math.abs(step*dt-exit-mean(values)));
       frames.push({values,edges:cells.map(c=>c[0]),work,closure,exit});
     }
     if(step===cycles*64)break;
     let left=1;
     for(const c of cells){
       const right=frac(c[2]);c[2]+=dt*fine/c[1]*(left-right);left=right;
     }
     exit+=dt*left;work+=cells.length;
   }
   check(closure<1e-9,"AMR · balance");
   return {frames,splits,merges,work,closure};
 }
 const base=solve(16,false);tick(1,3);
 const dynamic=solve(16,true);tick(2,3);
 const full=solve(fine,false);tick(3,3);
 const rows=[],frames=dynamic.frames.map((a,i)=>{
   const time=.02*i,target=seq(fine,j=>exact((j+.5)/fine,time)),b=base.frames[i],c=full.frames[i];
   const loss=u=>mean(u.values.map((s,j)=>Math.abs(s-target[j])));
   rows.push([time,a.edges.length,loss(b),loss(a),loss(c),a.closure,a.work,c.work]);
   return {target,base:b.values,amr:a.values,full:c.values,edges:a.edges};
 });
 return {columns:["tau","leaves","L1_16","L1_AMR","L1_256","max_balance","updates_AMR","updates_256"],rows,frames,
   splits:dynamic.splits,merges:dynamic.merges,speed,shock,dt,saved:1-dynamic.work/full.work};
}
// 3+1D hard-constrained saturation PINN. Darcy velocity is prescribed from
// p=1-x and k(y,z). Equal viscosities, linear relative permeability.
function pinn({epochs,seed},tick){
 const h=18,size=6*h,w=new Float64Array(size),m=new Float64Array(size),s=new Float64Array(size);
 let state=seed;
 function random(){state=(Math.imul(1664525,state)+1013904223)>>>0;return state/4294967296}
 for(let j=0;j<size;j++)w[j]=(random()-.5)*(j%6===5?.12:2);
 const velocity=(y,z)=>.17+.16*y+.13*z+.07*y*z;
 const amplitude=(y,z)=>.42+.11*y+.09*z;
 const initial=(x,y,z)=>.16+amplitude(y,z)*x*x;
 // Sw = S0 + t x N, N = sum a tanh(b + wx x + wy y + wz z + wt t).
 // D = d/dt + v d/dx. Differentiate D(Sw) analytically w.r.t. all weights.
 function evaluate(x,y,z,t,grad){
   const v=velocity(y,z),B=x+t*v,C=x*t;
   let dn=0,net=0;
   for(let i=0;i<size;i+=6){
     const T=Math.tanh(w[i]+w[i+1]*x+w[i+2]*y+w[i+3]*z+w[i+4]*t);
     const dir=w[i+4]+v*w[i+1],d=1-T*T,a=w[i+5],term=B*T+C*d*dir;
     dn+=a*term;net+=a*T;
     if(grad){
       const b=a*d*(B-2*C*T*dir);
       grad[i]=b;grad[i+1]=b*x+a*C*d*v;grad[i+2]=b*y;
       grad[i+3]=b*z;grad[i+4]=b*t+a*C*d;grad[i+5]=term;
     }
   }
   return [initial(x,y,z)+C*net,2*v*amplitude(y,z)*x+dn];
 }
 const loss=[],g=new Float64Array(size),d=new Float64Array(size),batch=96;
 for(let it=1;it<=epochs;it++){
   g.fill(0);let err=0;
   for(let b=0;b<batch;b++){
     const e=evaluate(random(),random(),random(),random(),d)[1];
     err+=e*e;
     for(let j=0;j<size;j++)g[j]+=2*e*d[j]/batch;
   }
   const rate=.009/(1-.9**it)*Math.sqrt(1-.999**it);
   for(let j=0;j<size;j++){
     m[j]=.9*m[j]+.1*g[j];s[j]=.999*s[j]+.001*g[j]*g[j];
     w[j]-=rate*m[j]/(Math.sqrt(s[j])+1e-8);
   }
   if(it%50===0||it===1){loss.push([it,Math.sqrt(err/batch)]);tick(it,epochs)}
 }
 const nx=20,ny=12,nz=6,rows=[],frames=[];
 for(let k=0;k<=10;k++){
   const t=k/10,sw=[],truth=[],res=[],e=[],base=[];
   for(let iz=0;iz<nz;iz++)for(let iy=0;iy<ny;iy++)for(let ix=0;ix<nx;ix++){
     const x=(ix+.5)/nx,y=(iy+.5)/ny,z=(iz+.5)/nz;
     const [q,r]=evaluate(x,y,z,t),a=initial(Math.max(0,x-velocity(y,z)*t),y,z);
     sw.push(q);truth.push(a);res.push(r);e.push(q-a);base.push(initial(x,y,z)-a);
   }
   rows.push([t,rms(e),rms(base),rms(res),Math.min(...sw),Math.max(...sw),sw.filter(x=>x<0||x>1).length]);
   frames.push({sw,truth});
 }
 check(w.every(Number.isFinite),"PINN · nonfinite");
 return {columns:["t","RMSE_Sw","RMSE_frozen","RMS_PDE","min_Sw","max_Sw","out_of_bounds"],rows,frames,nx,ny,nz,weights:[...w],loss};
}
// 2D x-depth section. p denotes excess over brine hydrostatics.
// For each phase select the upstream cell by its own potential difference.
function storage({rate,perm},gravity,cap,tick){
 const nx=12,nz=6,n=nx*nz,dx=25,dz=5,width=25,pv=.22*dx*dz*width;
 const gasDensity=680,day=180,inj=4*nx+1,prod=nx-1;
 const edges=[];
 for(let i=0;i<n;i++){
   if(i%nx<nx-1)edges.push([i,i+1,.08527017312*perm*dz*width/dx,0]);
   if(i<n-nx)edges.push([i,i+nx,.08527017312*perm*.1*dx*width/dz,gravity*(1030-gasDensity)*dz/1e6]);
 }
 let p=new Float64Array(n),t=0,removed=0,steps=0,worst=0,balance=0,iterations=0;
 const gas=new Float64Array(n),frames=[],rows=[];
 function solve(Q){
   const g=gas.map(s=>(s/.8)**2/.06),w=gas.map(s=>(1-s/.8)**2/.55);
   const rhs=new Float64Array(n);
   rhs[inj]=Q;rhs[prod]=-Q;
   const produced=Q*g[prod]/(g[prod]+w[prod]);
   for(let k=0;k<40;k++){
     iterations++;
     const A=new Float64Array(n*n),b=rhs.slice();
     for(const [i,j,T,H] of edges){
       const dp=p[i]-p[j],tg=T*g[dp>=H?i:j],tw=T*w[dp>=0?i:j],v=tg+tw;
       A[n*i+i]+=v;A[n*j+j]+=v;A[n*i+j]-=v;A[n*j+i]-=v;
       b[i]+=H*tg;b[j]-=H*tg;
     }
     A[prod*n+prod]+=100;
     p=JointStudy.factor(A,n)(b);
     const src=new Float64Array(n),res=rhs.slice();
     src[inj]=Q;src[prod]=-produced;
     for(const [i,j,T,H] of edges){
       const dp=p[i]-p[j],qg=T*g[dp>=H?i:j]*(dp-H),qw=T*w[dp>=0?i:j]*dp;
       res[i]-=qg+qw;res[j]+=qg+qw;src[i]-=qg;src[j]+=qg;
     }
     const err=Math.max(...res.map(Math.abs));
     if(err<1e-7){worst=Math.max(worst,err);return {src,produced}}
   }
   throw Error("CO2 · phase potential iteration > 40");
 }
 for(let frame=0;frame<=20;){
   const Q=t<day?rate:0,{src,produced}=solve(Q);
   if(t===frame*30){
     const mass=sum(gas)*pv*gasDensity/1000,input=rate*Math.min(t,day)*gasDensity/1000;
     balance=Math.max(balance,Math.abs(input-removed-mass));
     const depth=mass?sum(gas.map((s,i)=>s*(Math.floor(i/nx)+.5)*dz))/sum(gas):null;
     rows.push([t,input,removed,mass,depth,sum(gas.slice(0,nx))*pv*gasDensity/1000,p[inj]-p[prod],balance]);
     frames.push({sg:[...gas],p:[...p]});tick(++frame,21);
     continue;
   }
   let dt=Math.min(cap,frame*30-t);
   for(let i=0;i<n;i++){
     if(Math.abs(src[i])<1e-10)continue;
     dt=Math.min(dt,.02*pv/Math.abs(src[i]));
     const remaining=src[i]>0?.8-gas[i]:gas[i];
     dt=Math.min(dt,.8*remaining*pv/Math.abs(src[i]));
   }
   check(dt>1e-9&&++steps<10000,"CO2 · transport stability");
   for(let i=0;i<n;i++)gas[i]+=dt*src[i]/pv;
   check(gas.every(x=>x>=-1e-9&&x<=.8+1e-9),"CO2 · phase bounds");
   t+=dt;removed+=produced*dt*gasDensity/1000;
 }
 check(balance<1e-5,"CO2 · mass balance");
 return {rows,frames,steps,iterations,balance,worst,nx,nz};
}
function co2(v,tick){
 const study=(g,dt,k)=>storage(v,g,dt,i=>tick(k*21+i,63));
 const control=study(0,2,0),coarse=study(9.80665,2,1),fine=study(9.80665,1,2);
 return {...fine,control,coarse,columns:["d","in_t","out_t","inventory_t","depth_m","top_t","dP_excess_MPa","max_balance_t","depth_no_g_m","depth_coarse_m"],
 rows:fine.rows.map((a,i)=>[...a,control.rows[i][4],coarse.rows[i][4]])};
}
// Prequential test. Tune EWMA on the preceding two years within a state or a field.
// Pair models within each calendar year before resampling, keeping all series together.
function field({start,stop,dataset=0},tick,fields=dataset===0?InlandOil:GeoLab.production){
 const inland=dataset===0;
 const unit=inland?"bbl/d":"Sm³/d",suffix=inland?"bbl_d":"Sm3_d";
 const sources=inland?["nd","co","wy"].map(k=>"https://www.eia.gov/dnav/pet/hist/LeafHandler.ashx?f=m&n=pet&s=mcrfp"+k+"1")
   :["https://factpages.sodir.no/en/field/tableview/production/saleable/monthly"];
 const names=Object.keys(fields),scores=[],rows=[],candidates=[.05,.1,.2,.35,.5,.7,.9];
 const rate=(q,j)=>q/new Date(Date.UTC(2015,1+j,0)).getUTCDate();
 const smooth=(a,alpha)=>a.reduce((p,x)=>p+alpha*(x-p));
 const mae=(a,b)=>mean(a.map((x,j)=>Math.abs(x-b[j])));
 const years=seq(stop-start+1,i=>start+i);
 for(const year of years)for(const name of names){
   // The two data sets use different source units and aggregation levels.
   const vol=inland?fields[name].map(q=>q*1000):fields[name],n=(year-2015)*12;
   check(vol.length===120&&vol.every(Number.isFinite),"Field · monthly series");
   const history=vol.slice(0,n).map(rate);
   const loss=candidates.map(alpha=>mean([n-24,n-12].map(i=>{
     const q=smooth(history.slice(0,i),alpha);
     return mae(history.slice(i,i+12),Array(12).fill(q));
   })));
   const alpha=candidates[loss.indexOf(Math.min(...loss))];
   const {preds,actual}=GeoLab.rollYear(vol,year,{alpha,maxD:.8});
   const models=[preds[3],preds[1],preds[2],preds[4]];
   const errors=models.map(x=>mae(actual,x));
   check(preds[1][0]>0,"Field · normalization");
   const delta=(errors[0]-errors[1])/preds[1][0]*100;
   scores.push({year,name,alpha,loss,errors,delta});
   actual.forEach((q,j)=>rows.push([name,year*100+j+1,q,...models.map(a=>a[j]),alpha]));
   tick(scores.length,names.length*years.length);
 }
 const diffs=years.map(y=>mean(scores.filter(r=>r.year===y).map(r=>r.delta)));
 const draws=seq(years.length**years.length,i=>mean(years.map((_,j)=>diffs[Math.floor(i/years.length**j)%years.length]))).sort((a,b)=>a-b);
 const quant=p=>draws[Math.ceil(p*draws.length)-1];
 const matrix=names.map(name=>[name,...seq(4,i=>mean(scores.filter(r=>r.name===name).map(r=>r.errors[i])))]);
 return {dataset,unit,sources,rawUnit:inland?"1000 bbl":"Sm³",rawStart:201501,rawMonthly:fields,
   columns:[inland?"state":"field","YYYYMM",...["observed","EWMA","12M","seasonal","Arps"].map(s=>s+"_"+suffix),"alpha"],rows,scores,candidates,matrix,years,diffs,
   effect:mean(diffs),lo:quant(.025),hi:quant(.975),draws:draws.length,wins:scores.filter(x=>x.delta<0).length};
}
const specs={amr:[amr,{mob:[1,6],threshold:[.005,.15]}],pinn:[pinn,{epochs:[100,2000],seed:[1,99999]}],
 co2:[co2,{rate:[5,55],perm:[30,200]}],field:[field,{dataset:[0,1],start:[2020,2022],stop:[2023,2024]}]};
function run(id,v,tick=()=>{}){
 check(Object.hasOwn(specs,id),"Study");
 const [fn,ranges]=specs[id];
 if(id==="field"&&v.dataset===undefined)v={...v,dataset:0};
 for(const [k,[a,b]] of Object.entries(ranges))check(Number.isFinite(v[k])&&v[k]>=a&&v[k]<=b&&(k==="threshold"||Number.isInteger(v[k])),k+" ∈ ["+a+", "+b+"]");
 const r=fn(v,tick);
 check(r.rows.every(a=>a.every(x=>x===null||typeof x==="string"||Number.isFinite(x))),"Nonfinite");
 return r;
}
globalThis.Frontier={run,field};
onmessage=({data:{id,v}})=>{
 try{postMessage({result:run(id,v,(step,total)=>postMessage({step,total}))})}
 catch(e){postMessage({error:e.message})}
};
})();

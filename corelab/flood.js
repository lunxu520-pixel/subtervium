"use strict";
(()=>{
 const fields={flood:[
   ["count",24,0,40,1,"–"],["seed",51,1,99999,1,"–"],["gap",.25,.05,.35,.01,"mm"],
   ["km",24,2,80,1,"mD"],["phi",.12,.06,.3,.01,"–"],["exchange",1,.05,1,.05,"–"],
   ["muo",3,1,12,.5,"cP"],["dp",.18,.01,.2,.01,"MPa"],["days",3200,30,6000,10,"d"],["nz",3,2,4,1,"–"],["refine",0,0,3,1,"–"]
 ]};
 const integers=["count","seed","nz","refine"];
 const constants={Swc:.2,Sor:.2,muw_cP:1,length_m:42,angle_deg:38};
 const {Swc,Sor}=constants,span=1-Swc-Sor,samples=48;
 // Normalize saturation only for relperm. Linear fracture endpoints and
 // quadratic matrix curves. Convert from m³/(Pa s) to m³/(MPa d) below.
 function mobility(s,frac,muo){
   const u=(s-Swc)/span;
   const w=frac?u:u*u,o=(frac?1-u:(1-u)**2)/muo;
   return [w+o,w/(w+o)];
 }
 // Conservative sequential pressure/transport splitting. The total pressure
 // potential strictly decreases along positive fluxes (no gravity or Pc).
 // At each vertex only a scalar monotone implicit upwind equation remains.
 function advance(s,rhs,out,frac,muo){
   let lo=Swc,hi=1-Sor;
   const target=s+rhs;
   if(target<lo-1e-10||target>hi+out+1e-9*Math.max(1,out))throw Error("Flood · saturation bracket");
   for(let k=0;k<48;k++){
     const mid=(lo+hi)/2;
     if(mid+out*mobility(mid,frac,muo)[1]>target)hi=mid;else lo=mid;
   }
   return (lo+hi)/2;
 }
 // Skyline Cholesky for the symmetric grounded Laplacian. Matrix grid
 // vertices first, fracture graph last. Re-use the profile and buffers.
 function pressure(A,first,p){
   for(let i=0;i<p.length;i++){
     const ai=A[i];
     for(let j=first[i];j<=i;j++){
       const aj=A[j];
       let s=ai[j];
       for(let k=Math.max(first[i],first[j]);k<j;k++)s-=ai[k]*aj[k];
       if(i===j&&!(s>0))throw Error("Flood · pressure pivot "+i);
       ai[j]=i===j?Math.sqrt(s):s/aj[j];
     }
     for(let j=first[i];j<i;j++)p[i]-=ai[j]*p[j];
     p[i]/=ai[i];
   }
   for(let i=p.length-1;i>=0;i--){
     p[i]/=A[i][i];
     for(let j=first[i];j<i;j++)p[j]-=A[i][j]*p[i];
   }
 }
 function run(id,v){
   if(id!=="flood"||!v||typeof v!=="object"||Array.isArray(v)||Object.keys(v).length!==fields.flood.length)throw Error("Flood · input");
   for(const [k,,lo,hi] of fields.flood)if(!Number.isFinite(v[k])||v[k]<lo||v[k]>hi||
       (integers.includes(k)&&!Number.isInteger(v[k])))throw RangeError(k+" ∈ ["+lo+", "+hi+"]");
   const sub=3*2**v.refine;
   const {count,seed,gap,km,phi,exchange,muo,dp,days,nz}=v;
   const net=DfnLab.run("dfn",{count:Math.max(3,count),seed,gap,dp,mu:1,length:constants.length_m,angle:constants.angle_deg});
   const planes=net.planes.slice(0,count),edges=net.edges.filter(a=>a.i<count),box=net.box;
   const dims=[2*nz,Math.round(1.5*nz),nz],h=box.map((b,j)=>b/dims[j]),[nx,ny]=dims;
   const volume=h[0]*h[1]*h[2],N=nx*ny*nz,n=N+count;
   const {list:links,areaError}=CoupledLab.patches(planes,box,dims);
   const b=gap*.001,scale=86400*1e6/.001,kmSI=km*9.869233e-16;
   const zeros=()=>new Float64Array(n);
   const pore=zeros().map((_,i)=>i<N?volume*phi:planes[i-N].area*b);
   const pv=pore.reduce((s,x)=>s+x),oil0=(1-Swc)*pv;
   const A=Array.from({length:n},(_,i)=>new Float64Array(i+1));
   const first=Int32Array.from({length:n},(_,i)=>i),pipes=[];
   function join(i,j,value){
     if(j>i)[i,j]=[j,i];
     if(j>=0)first[i]=Math.min(first[i],j);
     pipes.push({i,j,g:scale*value,T:0});
   }
   const g=h.map(d=>kmSI*volume/d**2);
   for(let i=0;i<N;i++){
     const x=i%nx;
     if(x===0)join(i,-1,2*g[0]);else join(i,i-1,g[0]);
     if(x===nx-1)join(i,-2,2*g[0]);
     if(Math.floor(i/nx)%ny)join(i,i-nx,g[1]);
     if(i>=nx*ny)join(i,i-nx*ny,g[2]);
   }
   for(const {i,j,weight} of edges)join(N+i,j<0?j:N+j,b**3*weight/12);
   for(const {cell,f,area,dist} of links)join(N+f,cell,exchange*kmSI*2*area/dist);
   const s=zeros().fill(Swc),p=zeros(),lambda=zeros(),fw=zeros(),out=zeros(),qin=zeros(),water=zeros();
   const arcs=Array.from({length:n},()=>[]),order=Array.from(first,(_,i)=>i);
   const steps=samples*sub,dt=days/steps,rows=[],frames=[];
   let injected=0,oil=0,producedW=0,waterError=0,oilError=0,pressureError=0,breakthrough=null;
   for(let it=0;it<=steps;it++){
     // Recompute p and rates at the saved Sw. Integrated production below
     // uses end-step fw and the pressure flux held over each split interval.
     for(let i=0;i<n;i++){
       A[i].fill(0,first[i]);arcs[i].length=0;
       [lambda[i],fw[i]]=mobility(s[i],i>=N,muo);
       p[i]=out[i]=qin[i]=water[i]=0;
     }
     for(const a of pipes){
       const {i,j}=a;
       const T=a.T=a.g*(j<0?lambda[i]:2/(1/lambda[i]+1/lambda[j]));
       A[i][i]+=T;
       if(j>=0){A[j][j]+=T;A[i][j]-=T}
       else if(j===-1)p[i]+=T*dp;
     }
     pressure(A,first,p);
     let rate=0,qo=0,qw=0;
     for(const {i,j,T} of pipes){
       if(j===-1){
         const q=T*(dp-p[i]);water[i]+=q;qin[i]+=q;rate+=q;
       }else if(j===-2){
         const q=T*p[i];out[i]+=q;qw+=q*fw[i];qo+=q*(1-fw[i]);
       }else{
         const delta=p[i]-p[j],q=Math.abs(T*delta);
         if(!q)continue;
         const u=delta>0?i:j,d=delta>0?j:i;
         arcs[u].push(d,q);out[u]+=q;qin[d]+=q;
       }
     }
     for(let i=0;i<n;i++){
       if(!Number.isFinite(p[i])||p[i]<-1e-10||p[i]>dp+1e-10)throw Error("Flood · p["+i+"]");
       pressureError=Math.max(pressureError,Math.abs(qin[i]-out[i])/rate);
     }
     if(!(rate>0&&pressureError<1e-8))throw Error("Flood · pressure balance "+pressureError);
     const cut=qw/(qw+qo);
     if(breakthrough===null&&cut>=.01)breakthrough=it*dt;
     if(it%sub===0){
       let m=0,f=0;
       for(let i=0;i<n;i++)if(i<N)m+=s[i];else f+=s[i]*pore[i];
       rows.push([it*dt,100*cut,100*oil/oil0,qo,qw,rate,oil,producedW,injected,100*m/N,100*(m*phi*volume+f)/pv]);
       const split=x=>({matrix:Array.from(x.subarray(0,N)),fractures:Array.from(x.subarray(N))});
       frames.push({sw:split(s),p:split(p)});
       globalThis.reportProgress?.(it/sub+1,samples+1);
     }
     if(it===steps)break;
     order.sort((a,b)=>p[b]-p[a]);
     let storedW=0,storedO=0;
     for(const i of order){
       const c=dt/pore[i];
       s[i]=advance(s[i],c*water[i],c*out[i],i>=N,muo);
       fw[i]=mobility(s[i],i>=N,muo)[1];
       storedW+=pore[i]*s[i];storedO+=pore[i]*(1-s[i]);
       const path=arcs[i];
       for(let j=0;j<path.length;j+=2)water[path[j]]+=path[j+1]*fw[i];
     }
     injected+=dt*rate;
     for(const {i,j,T} of pipes)if(j===-2){
       const q=dt*T*p[i];oil+=q*(1-fw[i]);producedW+=q*fw[i];
     }
     waterError=Math.max(waterError,Math.abs(injected-producedW+Swc*pv-storedW));
     oilError=Math.max(oilError,Math.abs(oil0-oil-storedO));
   }
   const imbalance=Math.max(waterError,oilError)/pv;
   if(!(imbalance<1e-8))throw Error("Flood · phase balance "+imbalance);
   return {columns:["day","water_cut_pct","oil_recovery_pct","oil_m3_d","water_m3_d","inlet_m3_d","oil_m3","water_m3","injected_m3","matrix_Sw_pct","bulk_Sw_pct"],
     rows,metrics:[oil,100*oil/oil0,rows.at(-1)[1],injected/pv],
     constants,box,planes,edges,links,grid:{dims,h,N},frames,steps,pv,oil0,breakthrough,
     audit:{waterError,oilError,imbalance,pressureError,areaError}};
 }
 globalThis.FloodLab={fields,run,mobility,advance};
})();

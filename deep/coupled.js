"use strict";
(()=>{
 // A transient embedded-fracture approximation. One pressure per plane,
 // one per matrix cell. T in m³/(MPa d), C in m³/MPa, p in MPa above outlet.
 const fields={coupled:[
   ["count",36,3,48,1,"–"],["seed",51,1,99999,1,"–"],
   ["gap",.14,.04,.3,.01,"mm"],["km",.05,.002,1,.001,"mD"],
   ["phi",.12,.04,.26,.01,"–"],["exchange",1,0,1,.05,"–"],
   ["dp",.05,.005,.2,.005,"MPa"],["days",60,5,240,1,"d"],
   ["nz",4,2,6,1,"–"]
 ]};
 const constants={mu_Pa_s:.001,ct_m_invMPa:.001,ct_f_invMPa:.00045,length:42,angle:38};
 const samples=60;
 const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
 const minus=(a,b)=>a.map((x,i)=>x-b[i]);
 function clip(points,k,edge,sign){
   const next=[];
   for(let i=0;i<points.length;i++){
     const a=points[i],b=points[(i+1)%points.length];
     const da=sign*(a[k]-edge),db=sign*(b[k]-edge);
     if(da>=0)next.push(a);
     if((da>0&&db<0)||(da<0&&db>0)){
       const s=da/(da-db);next.push(a.map((x,j)=>x+s*(b[j]-x)));
     }
   }
   return next;
 }
 function area(points){
   let v=0;
   for(let j=2;j<points.length;j++){
     const [x,y,z]=minus(points[j-1],points[0]),[u,w,t]=minus(points[j],points[0]);
     v+=.5*Math.hypot(y*t-z*w,z*u-x*t,x*w-y*u);
   }
   return v;
 }
 // Each clipped patch contributes an independent two-sided connection.
 // Estimate the mean distance from all points in a cell to the infinite
 // supporting plane via tensor-product Gauss integration (2×2×2).
 function patches(planes,box,dims){
   const h=box.map((x,k)=>x/dims[k]),out=[];
   const offsets=Array.from({length:8},(_,i)=>h.map((u,j)=>u*((i>>j)&1?1:-1)/Math.sqrt(12)));
   let areaError=0;
   planes.forEach(({vertices,origin,normal,area:A},f)=>{
     const range=h.map((u,k)=>{
       const coords=vertices.map(p=>p[k]/u);
       return [Math.max(0,Math.ceil(Math.min(...coords))-1),Math.min(dims[k]-1,Math.floor(Math.max(...coords)))];
     });
     let sum=0;
     for(let k=range[2][0];k<=range[2][1];k++)
       for(let j=range[1][0];j<=range[1][1];j++)
         for(let i=range[0][0];i<=range[0][1];i++){
           const index=[i,j,k];
           let poly=vertices;
           for(let a=0;a<3&&poly.length>2;a++){
             poly=clip(poly,a,h[a]*index[a],1);
             poly=clip(poly,a,h[a]*(index[a]+1),-1);
           }
           let ar=area(poly);
           if(ar<1e-12)continue;
           // A plane exactly on a shared cell face has one side per neighbour.
           for(let a=0;a<3;a++)if(range[a][0]!==range[a][1]&&
             vertices.every(p=>p[a]===h[a]*range[a][1]))ar*=.5;
           const center=index.map((n,j)=>(n+.5)*h[j]);
           const d=dot(normal,minus(center,origin));
           const dist=offsets.reduce((a,r)=>a+Math.abs(d+dot(normal,r)),0)/8;
           if(!(dist>0))throw Error("DFN · distance");
           sum+=ar;
           out.push({cell:i+dims[0]*(j+dims[1]*k),f,area:ar,dist});
         }
     areaError=Math.max(areaError,Math.abs(sum/A-1));
   });
   if(areaError>1e-8)throw Error("DFN · patch area "+areaError);
   return {list:out,areaError};
 }
 // Cholesky elimination in cell-first order. Reuse each sparse column
 // and the same iteration matrix at every backward Euler step.
 function factor(A){
   const n=A.length,cols=[];
   for(let k=0;k<n;k++){
     const diag=Math.sqrt(A[k][k]);
     if(!(diag>0))throw Error("DFN · Cholesky "+k);
     A[k][k]=diag;
     const col=[];
     for(let i=k+1;i<n;i++)if(A[i][k]!==0){
       const x=A[i][k]/=diag;
       col.push(i);const row=A[i];
       for(const j of col)row[j]-=x*A[j][k];
     }
     cols.push(col);
   }
   return rhs=>{
     for(let k=0;k<n;k++){
       const x=rhs[k]/=A[k][k];
       for(const i of cols[k])rhs[i]-=x*A[i][k];
     }
     for(let k=n-1;k>=0;k--){
       let x=rhs[k];for(const i of cols[k])x-=rhs[i]*A[i][k];
       rhs[k]=x/A[k][k];
     }
   };
 }
 function integrate(v,network,grid,links,exchange,sub,save){
   const {planes,edges}=network,{dims,h,N}=grid,[nx,ny,nz]=dims;
   const volume=h[0]*h[1]*h[2],dt=v.days/(samples*sub);
   const scale=86400*1e6/constants.mu_Pa_s;
   const matrix=scale*v.km*9.869233e-16,fracture=scale*(v.gap*.001)**3/12;
   const n=N+planes.length;
   const C=Float64Array.from({length:n},(_,i)=>i<N?
     volume*v.phi*constants.ct_m_invMPa:planes[i-N].area*v.gap*.001*constants.ct_f_invMPa);
   const A=Array.from({length:n},(_,k)=>new Float64Array(k+1));
   const rhs=new Float64Array(n),p=new Float64Array(n),bounds=[],couplings=[];
   function link(i,j,T){
     A[i][i]+=T;
     if(j>=0){A[j][j]+=T;A[Math.max(i,j)][Math.min(i,j)]-=T}
     else{if(j===-1)rhs[i]+=v.dp*T;bounds.push({i,j,T})}
   }
   const g=h.map(width=>matrix*volume/width**2);
   for(let i=0;i<N;i++){
     const x=i%nx,y=Math.floor(i/nx)%ny,z=Math.floor(i/(nx*ny));
     if(x===0)link(i,-1,2*g[0]);
     else link(i,i-1,g[0]);
     if(x===nx-1)link(i,-2,2*g[0]);
     if(y)link(i,i-nx,g[1]);
     if(z)link(i,i-nx*ny,g[2]);
   }
   for(const {i,j,weight} of edges)link(N+i,j<0?j:N+j,fracture*weight);
   if(exchange>0)for(const {cell,f,area,dist} of links){
     const T=exchange*matrix*2*area/dist;
     link(cell,N+f,T);couplings.push({cell,f,T});
   }
   for(let i=0;i<n;i++)A[i][i]+=C[i]/dt;
   const solve=factor(A),frames=[],rows=[];
   let injected=0,out=0,residual=0,matrixResidual=0,intoMatrix=0;
   for(let it=0;it<=samples*sub;it++){
     if(it){
       for(let i=0;i<n;i++)p[i]=rhs[i]+p[i]*C[i]/dt;
       solve(p);
     }
     let qin=0,qm=0,qf=0,mi=0,mstore=0,fstore=0;
     for(const {i,j,T} of bounds)if(j===-1){
       const rate=T*(v.dp-p[i]);qin+=rate;if(i<N)mi+=rate;
     }else if(i<N)qm+=T*p[i];else qf+=T*p[i];
     if(it){
       injected+=qin*dt;out+=(qm+qf)*dt;
       let net=0;
       for(const {cell,f,T} of couplings)net+=T*(p[N+f]-p[cell]);
       intoMatrix+=(mi-qm+net)*dt;
     }
     for(let i=0;i<n;i++){
       if(!Number.isFinite(p[i])||p[i]<-1e-10||p[i]>v.dp+1e-10)throw Error("DFN · p "+i);
       if(i<N)mstore+=p[i]*C[i];else fstore+=p[i]*C[i];
     }
     matrixResidual=Math.max(matrixResidual,Math.abs(intoMatrix-mstore));
     residual=Math.max(residual,Math.abs(injected-out-mstore-fstore));
     if(it%sub===0){
       rows.push([it*dt,qm+qf,qm,qf,injected,out,mstore+fstore,qin]);
       if(save)frames.push({matrix:Array.from(p.subarray(0,N)),fractures:Array.from(p.subarray(N))});
     }
   }
   const imbalance=Math.max(matrixResidual,residual)/Math.max(injected,1e-12);
   if(!(imbalance<1e-7))throw Error("DFN · balance "+imbalance);
   return {rows,frames,audit:{residual,matrixResidual,imbalance}};
 }
 function run(id,v,sub=2){
   if(id!=="coupled"||!v||Object.keys(v).length!==fields.coupled.length)throw Error("DFN · inputs");
   for(const [k,,lo,hi] of fields.coupled)if(!Number.isFinite(v[k])||v[k]<lo||v[k]>hi||
     (["count","seed","nz"].includes(k)&&!Number.isInteger(v[k])))throw Error(k);
   if(!Number.isInteger(sub)||sub<1||sub>12)throw Error("sub");
   const network=DfnLab.run("dfn",{count:v.count,length:constants.length,angle:constants.angle,
     gap:v.gap,dp:v.dp,mu:constants.mu_Pa_s*1000,seed:v.seed});
   const {box,planes,edges}=network;
   const dims=[2*v.nz,Math.round(1.5*v.nz),v.nz],h=box.map((w,k)=>w/dims[k]);
   const grid={dims,h,N:dims[0]*dims[1]*dims[2]},patch=patches(planes,box,dims);
   const main=integrate(v,network,grid,patch.list,v.exchange,sub,true);
   const off=v.exchange===0?main:integrate(v,network,grid,patch.list,0,sub,false);
   const rows=main.rows.map((r,j)=>r.concat(off.rows[j][1]));
   const end=rows.at(-1);
   return {columns:["day","total_m3_d","matrix_m3_d","fracture_m3_d","injected_m3","discharged_m3",
     "storage_m3","inlet_m3_d","off_m3_d"],rows,metrics:[end[1],end[1]-end[8],end[5],end[6]],
     frames:main.frames,box,planes,edges,grid,links:patch.list,steps:samples*sub,constants,
     audit:{...main.audit,areaError:patch.areaError},controlAudit:off.audit};
 }
 globalThis.CoupledLab={fields,run,patches};
})();
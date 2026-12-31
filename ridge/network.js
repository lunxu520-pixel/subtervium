"use strict";
(()=>{
 const fields={network:[
   ["km",.3,.05,5,.05,"mD"],["gap",.22,.05,.4,.01,"mm"],["bridge",.16,.05,.4,.01,"mm"],
   ["contact",1,0,1,.05,"–"],["phi",.15,.08,.3,.01,"–"],["dp",.15,.01,.4,.01,"MPa"],
   ["days",10,.2,60,.2,"d"],["grid",0,0,1,1,"–"],["refine",0,0,2,1,"–"]
 ]};
 const constants={box:[120,80,40],mu:.001,cm:.001,cf:.00045,md:9.869233e-16};
 // Matrix and planar control volumes share faces. Pressure in MPa, time in
 // days, transmissibility in m³/(MPa d), compressible storage in m³/MPa.
 function geometry(v,rockOnly=false){
   const h=10/(1+v.grid),[nx,ny,nz]=constants.box.map(l=>l/h);
   const index=(i,j,k)=>(i*ny+j)*nz+k,N=nx*ny*nz;
   const map=new Map(),patches=[],edges=new Map();
   function plane(name,yPlane,start,end,coord,low,high){
     for(let i=start/h;i<end/h;i++)for(let j=low/h;j<high/h;j++){
       const y=yPlane?coord/h:j,z=yPlane?j:coord/h;
       const id=N+patches.length;
       patches.push({name,center:[(i+.5)*h,(y+(yPlane?0:.5))*h,(z+(yPlane?.5:0))*h]});
       // The patch replaces the corresponding through-matrix face.
       map.set(3*index(i,y,z)+(yPlane?1:2),id);
       for(const side of [0,1]){
         for(const key of [ [yPlane?2:1,i+side,y,z],[0,i,y+(yPlane?0:side),z+(yPlane?side:0)] ]){
           const tag=key.join("/");
           if(!edges.has(tag))edges.set(tag,{key,ids:[]});
           edges.get(tag).ids.push(id);
         }
       }
     }
   }
   if(!rockOnly){
     plane("A",true,0,80,20,0,30);
     plane("B",true,40,120,60,10,40);
     plane("C",false,40,80,20,10,70);
   }
   const F=patches.length,grid={N,F,h,nx,ny,nz,patches};
   const factor=86400*1e6/constants.mu,Tm=v.km*constants.md*h*factor;
   const b=patches.map(p=>(p.name==="C"?v.bridge:v.gap)*.001);
   const half=i=>2*factor*b[i-N]**3/12;
   const capacity=Array.from({length:N+F},(_,i)=>i<N?v.phi*h**3*constants.cm:b[i-N]*h*h*constants.cf);
   const connections=[],boundary=[],crossings=[],exchange=[];
   for(let i=0;i<nx;i++)for(let j=0;j<ny;j++)for(let k=0;k<nz;k++){
     const a=index(i,j,k);
     if(!i||i===nx-1)boundary.push([a,!i,2*Tm]);
     if(i)connections.push([a,index(i-1,j,k),Tm]);
     for(const axis of [1,2]){
       if(!(axis===1?j:k))continue;
       const f=map.get(3*a+axis),d=a-(axis===1?nz:1);
       if(f===undefined)connections.push([a,d,Tm]);
       else for(const m of [a,d]){
         connections.push([m,f,2*Tm]);
         exchange.push([m,f,2*Tm]);
       }
     }
   }
   for(const {key:[axis,x],ids} of edges.values()){
     if(ids.length===1){
       if(axis&&(!x||x===nx))boundary.push([ids[0],!x,half(ids[0])]);
     }else if(ids.length===2)connections.push([ids[0],ids[1],half(ids[0])/2]);
     else if(ids.length===4)crossings.push(ids);
     else throw Error("Network · invalid edge");
   }
   const n=N+F;
   const slab=i=>i<N?Math.floor(i/(ny*nz)):Math.floor(patches[i-N].center[0]/h);
   const order=Array.from({length:n},(_,i)=>i).sort((a,b)=>slab(a)-slab(b));
   const rank=[];order.forEach((k,i)=>rank[k]=i);
   return {grid,capacity,connections,boundary,crossings,exchange,half,order,rank};
 }
 // On the open fraction of the intersection, eliminate the massless junction
 // by a star-delta transform. On the rest, preserve both in-plane links.
 function junction(ids,half,f){
   const result=[],sum=ids.reduce((s,i)=>s+half(i),0);
   for(let i=0;i<4;i++)for(let j=i+1;j<4;j++){
     const a=ids[i],b=ids[j],same=i<2===j<2;
     const T=half(a)*half(b)*(f/sum+(same?(1-f)/(half(a)+half(b)):0));
     result.push([a,b,T]);
   }
   return result;
 }
 // Symmetric banded Cholesky, stored by lower column. Reuse the
 // factor for all backward Euler steps with the same time increment.
 function factor(A){
   for(let j=0;j<A.length;j++){
     const col=A[j],d=col[0]=Math.sqrt(col[0]);
     if(!(d>0))throw Error("Network · singular matrix");
     for(let k=1;k<col.length;k++)col[k]/=d;
     for(let k=1;k<col.length;k++){
       const c=col[k];if(!c)continue;
       const update=A[j+k];
       for(let i=k;i<col.length;i++)update[i-k]-=c*col[i];
     }
   }
   return p=>{
     for(let j=0;j<A.length;j++){
       const a=A[j],x=p[j]/=a[0];
       for(let k=1;k<a.length;k++)p[j+k]-=x*a[k];
     }
     for(let j=A.length-1;j>=0;j--){
       const a=A[j];let x=p[j];
       for(let k=1;k<a.length;k++)x-=p[j+k]*a[k];
       p[j]=x/a[0];
     }
   };
 }
 function integrate(g,v,f,save=true){
   const {grid:{N,patches},capacity,connections,boundary,crossings,exchange,half,order,rank}=g;
   const n=rank.length,steps=80*2**v.refine,dt=v.days/steps;
   const links=connections.slice(),flow=[];
   for(const ids of crossings){
     for(const [i,j,T] of junction(ids,half,f)){
       links.push([i,j,T]);
       if(patches[j-N].name==="C"&&patches[i-N].name!=="C"){
         const a=patches[i-N].name==="A";
         flow.push([i,j,T,a]);
       }
     }
   }
   const bandwidth=links.reduce((m,[i,j])=>Math.max(m,Math.abs(rank[i]-rank[j])),0);
   const A=Array.from({length:n},(_,i)=>new Float64Array(Math.min(n-i,bandwidth+1)));
   const inlet=new Float64Array(n);
   for(const [i,j,T] of links){
     const a=rank[i],b=rank[j];
     A[a][0]+=T;A[b][0]+=T;A[Math.min(a,b)][Math.abs(a-b)]-=T;
   }
   for(const [i,inflow,T] of boundary){
     A[rank[i]][0]+=T;if(inflow)inlet[rank[i]]+=T*v.dp;
   }
   const steady=inlet.slice();factor(A.map(a=>a.slice()))(steady);
   let qs=0,up=0;
   for(const [i,inflow,T] of boundary){
     if(inflow)up+=T*(v.dp-steady[rank[i]]);
     else qs+=T*steady[rank[i]];
   }
   const c=order.map(i=>capacity[i]);
   for(let i=0;i<n;i++)A[i][0]+=c[i]/dt;
   const solve=factor(A),p=new Float64Array(n),rows=[],frames=[];
   let Vin=0,Vout=0,residual=0;
   for(let step=0;step<=steps;step++){
     if(step){
       for(let i=0;i<n;i++)p[i]=inlet[i]+c[i]*p[i]/dt;
       solve(p);
     }
     let Qin=0,Qout=0,storage=0;
     for(const [i,inflow,T] of boundary){
       if(inflow)Qin+=T*(v.dp-p[rank[i]]);
       else Qout+=T*p[rank[i]];
     }
     if(step){Vin+=Qin*dt;Vout+=Qout*dt}
     for(let i=0;i<n;i++){
       if(!(p[i]>=-1e-10&&p[i]<=v.dp+1e-10))throw Error("Network · pressure "+order[i]);
       storage+=p[i]*c[i];
     }
     residual=Math.max(residual,Math.abs(Vin-Vout-storage));
     if(step%(steps/40)===0){
       let qAC=0,qCB=0,qFM=0;
       for(const [i,j,T,a] of flow){
         const q=T*(p[rank[i]]-p[rank[j]]);
         if(a)qAC+=q;else qCB-=q;
       }
       for(const [i,j,T] of exchange)qFM+=T*(p[rank[j]]-p[rank[i]]);
       rows.push([step*dt,Qout,Qin,qAC,qCB,qFM,Vin,Vout,storage,qs]);
       if(save)frames.push(rank.map(j=>p[j]));
     }
   }
   const imbalance=residual/Vin,steadyMismatch=Math.abs(qs-up)/up;
   if(!(imbalance<1e-7&&steadyMismatch<1e-7))throw Error("Network · balance");
   return {frames,rows,steps,audit:{imbalance,residual,steadyMismatch}};
 }
 function run(id,v){
   if(id!=="network"||!v||Object.keys(v).length!==fields.network.length)throw Error("Network · inputs");
   for(const [k,,lo,hi] of fields.network)
     if(!Number.isFinite(v[k])||v[k]<lo||v[k]>hi||(["grid","refine"].includes(k)&&!Number.isInteger(v[k])))throw Error(k);
   const g=geometry(v);
   globalThis.reportProgress?.(1,3);
   const main=integrate(g,v,v.contact);
   globalThis.reportProgress?.(2,3);
   const control=v.contact?integrate(g,v,0,false):main;
   globalThis.reportProgress?.(3,3);
   const rows=main.rows.map((a,i)=>a.concat(control.rows[i][1])),end=rows.at(-1);
   return {grid:g.grid,constants,rows,frames:main.frames,steps:main.steps,audit:main.audit,controlAudit:control.audit,
     columns:["day","out_m3_d","in_m3_d","A_to_C_m3_d","C_to_B_m3_d","F_to_M_m3_d","in_m3","out_m3","stored_m3","steady_m3_d","isolated_m3_d"],
     metrics:[end[1],end[10],end[7],end[9]]};
 }
 globalThis.NetworkLab={fields,run,geometry,integrate,junction};
})();

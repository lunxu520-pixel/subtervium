"use strict";
(()=>{
 const fields={mesh:[
   ["size",4,3,5,1,"–"],["seed",51,1,99999,1,"–"],["jitter",23,0,28,1,"%"],
   ["gap",.15,0,.4,.01,"mm"],["km",1.2,.1,12,.1,"mD"],["phi",.15,.08,.3,.01,"–"],
   ["dp",.1,.01,.4,.01,"MPa"],["days",4,.2,30,.1,"d"],["refine",0,0,3,1,"–"]
 ]};
 const constants={box:[100,80,40],mu:.001,cm:.001,cf:.00045},[L,W,H]=constants.box;
 const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],sub=(a,b)=>a.map((x,j)=>x-b[j]);
 const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a],norm=a=>Math.sqrt(dot(a,a));
 const dist=(p,q)=>norm(sub(p,q)),unit=p=>{const m=norm(p);return p.map(x=>x/m)};
 function area(p){
   let s=0;
   for(let j=2;j<p.length;j++)s+=norm(cross(sub(p[j-1],p[0]),sub(p[j],p[0])))/2;
   return s;
 }
 // Clip an entire convex polyhedron to the generator side of a bisector.
 // The new face is sorted in a local orthonormal frame; normals are unsigned.
 function clip(faces,x,y,id){
   const d=sub(y,x),rhs=dot(d,d)/2,cut=[],next=[];
   for(const face of faces){
     const p=face.p,poly=[];
     for(let j=0;j<p.length;j++){
       const a=p[j],b=p[(j+1)%p.length],A=dot(d,sub(a,x))-rhs,B=dot(d,sub(b,x))-rhs;
       if(A<=0)poly.push(a);
       if((A>0)!==(B>0)){
         const point=a.map((u,k)=>u+A/(A-B)*(b[k]-u));
         if(!cut.some(z=>dist(z,point)<1e-9))cut.push(point);
         if(A*B<0)poly.push(point);
       }
     }
     if(area(poly)>1e-11)next.push({id:face.id,p:poly});
   }
   if(cut.length>=3){
     const c=x.map((_,k)=>cut.reduce((s,a)=>s+a[k],0)/cut.length);
     const e=unit(cross(d,Math.abs(d[2])<.8*norm(d)?[0,0,1]:[1,0,0])),f=unit(cross(d,e));
     function angle(a){const u=sub(a,c);return Math.atan2(dot(u,f),dot(u,e))}
     cut.sort((a,b)=>angle(a)-angle(b));
     if(area(cut)>1e-11)next.push({id,p:cut});
   }
   return next;
 }
 function makeMesh(v){
   const n=v.size,nx=2*n,ny=2*Math.ceil(n/2),nz=n,dx=L/nx,dy=W/ny,dz=H/nz,F=nx*nz,N=F*ny;
   let state=v.seed;
   const offset=()=>v.jitter/100*((state=(Math.imul(state,1664525)+1013904223)>>>0)/2147483648-1);
   // Both rows closest to y=W/2 share x,z. Each projected seed is a fracture
   // unknown. All other generators are farther from this plane than its cover radius.
   const sites=[],matrix=[],fractures=[],patches=[],shell=[],cells=[];
   for(let row=0;row<ny;row++)for(let i=0;i<F;i++){
     const y=W/2+(row%2?1:-1)*dy*(Math.floor(row/2)+.5+(row<2?0:offset()));
     sites.push(row===1?[sites[i][0],y,sites[i][2]]:
       [dx*(i%nx+.5+offset()),y,dz*(Math.floor(i/nx)+.5+offset())]);
   }
   for(let i=0;i<N;i++){
     const x=sites[i],side=x[1]<W/2?0:W;
     const corners=Array.from({length:8},(_,j)=>[j&1?L:0,j&2?side:W/2,j&4?H:0]);
     let faces=[[0,2,6,4],[1,3,7,5],[0,1,5,4],[2,3,7,6],[0,1,3,2],[4,5,7,6]]
       .map((a,j)=>({id:-1-j,p:a.map(k=>corners[k])}));
     const near=[];
     for(let j=0;j<N;j++)if(i!==j&&(sites[j][1]<W/2)===(side===0))near.push([j,dist(x,sites[j])]);
     near.sort((a,b)=>a[1]-b[1]);
     for(const [j,s] of near){
       // No further bisector can cut the current polyhedron beyond twice its radius.
       if(!faces.some(f=>f.p.some(p=>dist(p,x)*2>s+1e-10)))break;
       faces=clip(faces,x,sites[j],j);
     }
     let volume=0,interfaceArea=0;
     for(const {id:j,p} of faces){
       const A=area(p);
       const D=j>=0?dist(x,sites[j]):Math.abs(x[Math.floor((-1-j)/2)]-p[0][Math.floor((-1-j)/2)]);
       volume+=A*(j>=0?D/2:D)/3;
       if(j<0)shell.push({cell:i,side:j,p});
       if(j===-3){
         interfaceArea=A;
         if(i<F)patches.push({center:[x[0],W/2,x[2]],area:A,p});
       }
       if(j===-1||j===-2||j>i)matrix.push([i,j,A/D]);
       if(i<F&&(j===-1||j===-2||j>i&&j<F)){
         // The intersection of this face with the midplane is an edge of
         // the matching 2D Voronoi grid. Interior and boundary distances are
         // already tangential to that plane.
         const edge=p.filter(z=>Math.abs(z[1]-W/2)<1e-8);
         let width=0;
         for(const a of edge)for(const b of edge)width=Math.max(width,dist(a,b));
         if(width>1e-9)fractures.push([i,j,width/D]);
       }
     }
     if(!(volume>0)||((i<2*F)!==(interfaceArea>0)))throw Error("Voronoi · cell "+i);
     cells.push({center:x,volume,faces:faces.length,interfaceArea});
   }
   const volumeError=Math.abs(cells.reduce((s,c)=>s+c.volume,0)/(L*W*H)-1);
   const areaError=Math.abs(patches.reduce((s,c)=>s+c.area,0)/(L*H)-1);
   const matchError=Math.max(...patches.map((z,i)=>Math.abs(z.area-cells[F+i].interfaceArea)/(dx*dz)));
   if(!(Math.max(volumeError,areaError,matchError)<1e-8))throw Error("Voronoi · partition");
   return {N,F,cells,shell,patches,matrix,fractures,dy,volumeError,areaError,matchError};
 }
 // Cholesky with sparse column updates. Fixed geometry and fixed Δt allow
 // the same factorization to be used at every transient step.
 function factor(A){
   const columns=A.map(()=>[]);
   for(let i=0;i<A.length;i++){
     if(!(A[i][i]>0))throw Error("Voronoi · singular");
     A[i][i]=Math.sqrt(A[i][i]);
     const col=columns[i];
     for(let k=i+1;k<A.length;k++)if(A[k][i]){
       const a=A[k][i]/=A[i][i];col.push(k);
       for(const j of col)A[k][j]-=a*A[j][i];
     }
   }
   return p=>{
     for(let i=0;i<A.length;i++){
       p[i]/=A[i][i];for(const j of columns[i])p[j]-=p[i]*A[j][i];
     }
     for(let i=A.length-1;i>=0;i--){
       for(const j of columns[i])p[i]-=p[j]*A[j][i];p[i]/=A[i][i];
     }
   };
 }
 const framesCount=40;
 function integrate(mesh,v,aperture,save){
   const {N,F,cells,patches,dy,matrix,fractures}=mesh;
   const n=N+(aperture?F:0),dt=v.days/(framesCount*2**(v.refine+1));
   const steps=framesCount*2**(v.refine+1),a=86400*1e6/constants.mu;
   const km=a*v.km*9.869233e-16,kf=a*aperture**3/12;
   const A=Array.from({length:n},(_,i)=>new Float64Array(i+1)),bc=[],inlet=new Float64Array(n);
   function link(i,j,T){
     A[i][i]+=T;
     if(j>=0){A[j][j]+=T;A[Math.max(i,j)][Math.min(i,j)]-=T}
     else{bc.push([i,j,T]);if(j===-1)inlet[i]+=T*v.dp}
   }
   for(const [i,j,g] of matrix)link(i,j,km*g);
   for(let i=0;i<F;i++){
     const T=km*patches[i].area/dy;
     if(aperture){link(i,N+i,2*T);link(i+F,N+i,2*T)}
     else link(i,i+F,T);
   }
   if(aperture)for(const [i,j,g] of fractures)link(i+N,j<0?j:j+N,kf*g);
   const steady=inlet.slice();
   factor(A.map(row=>row.slice()))(steady);
   const linear=H*(W*km+kf)*v.dp/L;
   const exactError=Math.max(...Array.from(steady,(p,i)=>Math.abs(p/v.dp+(i<N?cells[i]:patches[i-N]).center[0]/L-1)));
   const capacity=Float64Array.from({length:n},(_,i)=>i<N?
     v.phi*constants.cm*cells[i].volume:constants.cf*aperture*patches[i-N].area);
   for(let i=0;i<n;i++)A[i][i]+=capacity[i]/dt;
   const solve=factor(A),p=new Float64Array(n),rows=[],frames=[];
   let injected=0,discharged=0,residual=0;
   for(let step=0;step<=steps;step++){
     if(step){
       for(let i=0;i<n;i++)p[i]=inlet[i]+p[i]*capacity[i]/dt;
       solve(p);
     }
     let Qin=0,Qout=0,Qf=0,storage=0;
     for(const [i,j,T] of bc){
       if(j===-1)Qin+=T*(v.dp-p[i]);
       else{Qout+=T*p[i];if(i>=N)Qf+=T*p[i]}
     }
     if(step){injected+=Qin*dt;discharged+=Qout*dt}
     for(let i=0;i<n;i++){
       if(!(p[i]>=-1e-10&&p[i]<=v.dp+1e-10))throw Error("Voronoi · pressure "+i);
       storage+=capacity[i]*p[i];
     }
     residual=Math.max(residual,Math.abs(injected-discharged-storage));
     if(step%(steps/framesCount)===0){
       rows.push([step*dt,Qout,Qin,Qf,injected,discharged,storage,linear]);
       if(save)frames.push(Array.from(p));
     }
   }
   const imbalance=residual/injected;
   if(!(imbalance<1e-7&&exactError<1e-7))throw Error("Voronoi · flow audit");
   return {rows,frames,steps,audit:{imbalance,exactError,residual}};
 }
 function run(id,v){
   if(id!=="mesh"||!v||Object.keys(v).length!==fields.mesh.length)throw Error("Voronoi · inputs");
   for(const [k,,lo,hi] of fields.mesh)if(!Number.isFinite(v[k])||v[k]<lo||v[k]>hi||
     (["size","seed","refine"].includes(k)&&!Number.isInteger(v[k])))throw Error(k);
   const grid=makeMesh(v);
   globalThis.reportProgress?.(1,3);
   const main=integrate(grid,v,v.gap*.001,true);
   globalThis.reportProgress?.(2,3);
   const control=v.gap?integrate(grid,v,0,false):main;
   const rows=main.rows.map((row,i)=>row.concat(control.rows[i][1])),end=rows.at(-1);
   globalThis.reportProgress?.(3,3);
   return {columns:["day","out_m3_d","in_m3_d","fracture_m3_d","in_m3","out_m3","storage_m3","steady_m3_d","intact_m3_d"],
     metrics:[end[1],end[8],end[5],end[7]],rows,frames:main.frames,steps:main.steps,grid,constants,
     audit:main.audit,controlAudit:control.audit};
 }
 globalThis.MeshLab={fields,run};
})();

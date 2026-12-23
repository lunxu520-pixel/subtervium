"use strict";
(()=>{
 // All lengths in m. Synthetic finite planes clipped to a rectangular rock volume.
 const box=[100,76,48],eps=1e-8;
 const fields={dfn:[
   ["count",36,3,72,1,"–"],["length",42,10,75,1,"m"],["angle",38,0,90,1,"°"],
   ["gap",.14,.03,.35,.01,"mm"],["dp",.05,.005,.2,.005,"MPa"],
   ["mu",1,.5,5,.1,"cP"],["seed",51,1,99999,1,"–"]
 ]};
 const plus=(x,y,k=1)=>x.map((a,i)=>a+k*y[i]);
 const diff=(x,y)=>plus(x,y,-1);
 const dot=(x,y)=>x[0]*y[0]+x[1]*y[1]+x[2]*y[2];
 const cross=(x,y)=>[x[1]*y[2]-y[1]*x[2],x[2]*y[0]-y[2]*x[0],x[0]*y[1]-y[0]*x[1]];
 const norm=x=>Math.hypot(...x);
 const mid=(x,y)=>plus(x,diff(y,x),.5);
 const scale=(x,k)=>x.map(a=>a*k);
 // Clip the polygon for both the centroid and the display. Keep the uncut
 // rectangle's coordinate frame to bound every plane/plane intersection.
 function rectangle(origin,u,v,l,h){
   const normal=cross(u,v);
   let vertices=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>plus(plus(origin,u,i*l/2),v,j*h/2));
   for(let axis=0;axis<3;axis++)for(const limit of [0,box[axis]]){
     const out=[];
     for(let i=0;i<vertices.length;i++){
       const a=vertices[i],b=vertices[(i+1)%vertices.length];
       const keep=x=>limit?x[axis]<=limit:x[axis]>=limit;
       if(keep(a))out.push(a);
       if(keep(a)!==keep(b))out.push(plus(a,diff(b,a),(limit-a[axis])/(b[axis]-a[axis])));
     }
     vertices=out;
   }
   let area=0,center=[0,0,0];
   for(let j=2;j<vertices.length;j++){
     const a=vertices[0],b=vertices[j-1],c=vertices[j];
     const piece=norm(cross(diff(b,a),diff(c,a)))/2;
     area+=piece;
     center=plus(center,plus(plus(a,b),c),piece/3);
   }
   if(!(area>eps))throw Error("DFN · empty polygon");
   return {origin,u,v,l,h,normal,vertices,area,center:scale(center,1/area)};
 }
 function generate({count,length,angle,seed}){
   let state=seed;
   function random(){
     state=(Math.imul(state,1664525)+1013904223)>>>0;
     return (state+.5)/4294967296;
   }
   const rad=Math.PI/180;
   return Array.from({length:count},()=>{
     const origin=box.map(d=>d*random());
     const strike=((random()<.5?-1:1)*angle+20*random()-10)*rad;
     const dip=(60+30*random())*rad,l=length*(.7+.6*random());
     const u=[Math.cos(strike),Math.sin(strike),0];
     const v=[-u[1]*Math.cos(dip),u[0]*Math.cos(dip),Math.sin(dip)];
     return rectangle(origin,u,v,l,.52*l);
   });
 }
 function segment(a,b){
   // Plane equations n·x=d. Bound x=p+t*d by the 3 box slabs and
   // both in-plane coordinates of each rectangle. A point contact has zero flow.
   const m=a.normal,n=b.normal,d=cross(m,n),d2=dot(d,d);
   if(d2<1e-20)return null;
   const p=scale(plus(scale(cross(n,d),dot(m,a.origin)),cross(d,m),dot(n,b.origin)),1/d2);
   let lo=-Infinity,hi=Infinity;
   function restrict(x,y,min,max){
     if(Math.abs(y)<1e-14)return x>=min-eps&&x<=max+eps;
     const t=(min-x)/y,s=(max-x)/y;
     lo=Math.max(lo,Math.min(s,t));hi=Math.min(hi,Math.max(s,t));
     return hi>lo;
   }
   for(let k=0;k<3;k++)if(!restrict(p[k],d[k],0,box[k]))return null;
   for(const f of [a,b])if(f.u){
     const r=diff(p,f.origin);
     if(!restrict(dot(r,f.u),dot(d,f.u),-f.l/2,f.l/2)||
        !restrict(dot(r,f.v),dot(d,f.v),-f.h/2,f.h/2))return null;
   }
   if((hi-lo)*Math.sqrt(d2)<=eps)return null;
   return [plus(p,d,lo),plus(p,d,hi)];
 }
 // -1 denotes x=0 (inlet), -2 denotes x=Lx (outlet).
 function contacts(planes){
   const edges=[];
   planes.forEach((a,i)=>{
     for(let j=-2;j<i;j++){
       const b=j<0?{normal:[1,0,0],origin:[j===-1?0:box[0],0,0]}:planes[j];
       const ends=segment(a,b);
       if(!ends)continue;
       const point=mid(...ends),width=norm(diff(...ends));
       const distance=norm(diff(point,a.center))+(j<0?0:norm(diff(point,b.center)));
       if(!(distance>eps))throw Error("DFN · degenerate centroid contact");
       edges.push({i,j,ends,point,width,distance,weight:width/distance});
     }
   });
   return edges;
 }
 function cholesky(A,rhs){
   // A is the grounded graph Laplacian. Cholesky factors overwrite its lower part.
   const n=rhs.length;
   for(let i=0;i<n;i++){
     for(let j=0;j<=i;j++){
       let s=A[i][j];
       for(let k=0;k<j;k++)s-=A[i][k]*A[j][k];
       if(i===j&&!(s>0))throw Error("DFN · singular hydraulic system");
       A[i][j]=i===j?Math.sqrt(s):s/A[j][j];
     }
     for(let j=0;j<i;j++)rhs[i]-=A[i][j]*rhs[j];
     rhs[i]/=A[i][i];
   }
   for(let i=n-1;i>=0;i--){
     for(let k=i+1;k<n;k++)rhs[i]-=A[k][i]*rhs[k];
     rhs[i]/=A[i][i];
   }
   return rhs;
 }
 function solve(count,edges,{gap,dp,mu}){
   const graph=Array.from({length:count},()=>[]);
   const flags=new Uint8Array(count),idx=new Int32Array(count).fill(-1);
   let pairs=0;
   for(const {i,j} of edges){
     if(i>=count)continue;
     if(j<0)flags[i]|=-j;
     else{graph[i].push(j);graph[j].push(i);pairs++}
   }
   // Only components touching both boundaries need solving. Floating
   // components have unknown pressure, not zero gauge pressure.
   const visited=new Set(),states=Array(count);
   let spanning=0;
   for(let i=0;i<count;i++)if(!visited.has(i)){
     const group=[i];visited.add(i);
     let mask=0;
     for(const node of group){
       mask|=flags[node];
       for(const j of graph[node])if(!visited.has(j)){visited.add(j);group.push(j)}
     }
     for(const k of group){
       states[k]=mask;
       if(mask===3)idx[k]=spanning++;
     }
   }
   const A=Array.from({length:spanning},()=>new Float64Array(spanning));
   const rhs=new Float64Array(spanning);
   for(const {i,j,weight:w} of edges)if(i<count&&idx[i]>=0){
     const a=idx[i],b=idx[j];
     A[a][a]+=w;
     if(j===-1)rhs[a]+=w;
     if(j>=0){A[b][b]+=w;A[a][b]-=w;A[b][a]-=w}
   }
   const x=cholesky(A,rhs);
   const pressureRatio=states.map((s,i)=>s===0?null:s===3?x[idx[i]]:s===1?1:0);
   if(x.some(p=>!Number.isFinite(p)||p < -1e-8||p>1+1e-8))throw Error("DFN · invalid pressure");
   const factor=86400*(gap*1e-3)**3*dp*1e6/(12*mu*.001);
   const imbalance=new Float64Array(count);
   let inlet=0,outlet=0;
   const flux=[];
   for(const {i,j,weight} of edges)if(i<count){
     const pj=j===-1?1:j===-2?0:pressureRatio[j];
     const flow=states[i]===3?factor*weight*(pressureRatio[i]-pj):0;
     flux.push(flow);imbalance[i]+=flow;
     if(j>=0)imbalance[j]-=flow;
     else if(j===-1)inlet-=flow;
     else outlet+=flow;
   }
   const residual=Math.max(Math.abs(inlet-outlet),...Array.from(imbalance,Math.abs));
   if(residual>1e-8*Math.max(1e-5,Math.abs(inlet)))throw Error("DFN · balance residual "+residual);
   const kMD=outlet/86400*(mu*.001)*box[0]/(box[1]*box[2]*dp*1e6*9.869233e-16);
   return {pressureMPa:pressureRatio.map(q=>q===null?null:q*dp),states,flux,pairs,spanning,inlet,outlet,kMD,residual};
 }
 function run(id,v){
   if(id!=="dfn"||!v)throw Error("DFN");
   for(const [k,,lo,hi] of fields.dfn){
     if(!Number.isFinite(v[k])||v[k]<lo||v[k]>hi||
       (["count","seed"].includes(k)&&!Number.isInteger(v[k])))throw RangeError(k+" ∈ ["+lo+", "+hi+"]");
   }
   const planes=generate(v),edges=contacts(planes),rows=[];
   let solution;
   for(let n=1;n<=v.count;n++){
     solution=solve(n,edges,v);
     const {outlet,spanning,pairs,kMD}=solution;
     rows.push([n,outlet,spanning,pairs,kMD]);
   }
   const {outlet,spanning,pairs,kMD}=solution;
   return {columns:["N","Qout_m3_d","N_spanning","N_pairs","Kx_mD"],rows,metrics:[outlet,kMD,spanning,pairs],box,planes,edges,solution};
 }
 globalThis.DfnLab={fields,run,rectangle,segment,contacts,solve};
})();

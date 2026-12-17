"use strict";
(function(){
 const assert=(ok,s)=>{if(!ok)throw RangeError(s)};
 const seq=(n,f)=>Array.from({length:n},(_,i)=>f(i)),sum=a=>a.reduce((s,x)=>s+x,0);
 const finite=a=>a.every(Number.isFinite);
 function tri(a,b,c,y){
  const d=b.slice(),x=y.slice(),n=b.length;
  assert(n&&[a,c,y].every(v=>v.length===n),"Dimensions");
  for(let i=0;i<n;i++){
   if(i){const m=a[i]/d[i-1];d[i]-=m*c[i-1];x[i]-=m*x[i-1]}
   assert(Number.isFinite(d[i])&&Math.abs(d[i])>1e-25,"Zero pivot");
  }
  for(let i=n-1;i>=0;i--)x[i]=(x[i]-(i<n-1?c[i]*x[i+1]:0))/d[i];
  assert(finite(x),"Nonfinite solution");return x
 }
 // Partial pivoting, for small reduced finite element systems only.
 function solve(A,b){
  const n=b.length;assert(n&&A.length===n&&A.every(r=>r.length===n),"Dimensions");
  const m=A.map((r,i)=>[...r,b[i]]);
  for(let i=0;i<n;i++){
   let k=i;for(let j=i+1;j<n;j++)if(Math.abs(m[j][i])>Math.abs(m[k][i]))k=j;
   [m[k],m[i]]=[m[i],m[k]];
   assert(Math.abs(m[i][i])>1e-20,"Singular stiffness / 刚度矩阵奇异");
   for(let j=i+1;j<n;j++){const v=m[j][i]/m[i][i];for(let l=i;l<=n;l++)m[j][l]-=v*m[i][l]}
  }
  const x=Array(n).fill(0);
  for(let i=n-1;i>=0;i--){let v=m[i][n];for(let j=i+1;j<n;j++)v-=m[i][j]*x[j];x[i]=v/m[i][i]}
  assert(finite(x),"Nonfinite solution");return x
 }
 function csr(n,entries){
  const rows=seq(n,()=>new Map());
  for(const [i,j,v] of entries){assert(Number.isInteger(i)&&Number.isInteger(j)&&i>=0&&j>=0&&i<n&&j<n&&Number.isFinite(v),"CSR index");rows[i].set(j,(rows[i].get(j)||0)+v)}
  const ptr=[0],col=[],data=[];for(const row of rows){for(const [j,v] of row){col.push(j);data.push(v)}ptr.push(col.length)}
  const mul=x=>Float64Array.from(rows,(_,i)=>{let r=0;for(let k=ptr[i];k<ptr[i+1];k++)r+=data[k]*x[col[k]];return r});
  return {ptr,col,data,mul,spd:b=>Phase3Math.cg(mul,b,1e-11,4*n+10)};
 }
 function lhs(n,d,seed){
  const rng=Phase3Math.rng(seed),rows=seq(n,()=>[]);
  for(let i=0;i<d;i++){const a=seq(n,j=>(j+rng())/n);for(let j=n-1;j>0;j--){const k=Math.floor(rng()*(j+1));[a[k],a[j]]=[a[j],a[k]]}rows.forEach((r,j)=>r.push(a[j]))}return rows
 }
 // Manufactured solution on unit interval, zero end values, nonzero source.
 function mms(n,steps){
  const h=1/n,dt=1/steps,pi=Math.PI,v=seq(n-1,i=>Math.sin(pi*(i+1)*h)),r=dt/h**2;
  let u=v.slice();
  for(let k=1;k<=steps;k++){
   const rhs=u.map((x,i)=>x+dt*(pi*pi-1)*Math.exp(-k*dt)*v[i]);
   u=tri(v.map(()=>-r),v.map(()=>1+2*r),v.map(()=>-r),rhs);
  }
  const error=Math.sqrt(h*sum(u.map((x,i)=>(x-v[i]/Math.E)**2)));
  return {u,error}
 }
 function newmark({m,k,c,force,dt,n,u=0,v=0}){
  assert(m>0&&k>0&&c>=0&&dt>0,"Invalid oscillator");
  let a=(force(0)-k*u-c*v)/m;
  const rows=[[0,u,v,a]];
  for(let i=1;i<=n;i++){
   const p=u+dt*v+dt*dt*a/4,q=v+dt*a/2;
   a=(force(i*dt)-c*q-k*p)/(m+c*dt/2+k*dt*dt/4);
   u=p+dt*dt*a/4;v=q+dt*a/2;rows.push([i*dt,u,v,a])
  }
  return rows
 }
 function newton(f,df,x,tol=1e-10,max=40){
  for(let i=0;i<=max;i++){
   const r=f(x);if(Math.abs(r)<=tol)return {x,residual:Math.abs(r),iterations:i};
   const d=df(x);assert(Number.isFinite(d)&&Math.abs(d)>1e-18,"Newton: invalid derivative");
   let step=r/d;for(let j=0;j<14&&Math.abs(f(x-step))>=Math.abs(r);j++)step/=2;x-=step
  }
  throw Error("Newton did not converge / 牛顿迭代未收敛")
 }
 globalThis.PetroScience={tri,solve,csr,lhs,mms,newmark,newton,seq,sum,assert,finite,version:"3.1.0"};
})();


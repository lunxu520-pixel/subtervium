"use strict";
(function(){
 const {seq,sum,assert,csr,newton}=PetroScience,{def,res,md}=PetroRD;
 def("nano","页岩气解吸与非达西流|Shale gas transport",[["p","初始压力|Initial pressure","MPa",30,5,60],["end","末期压力|End pressure","MPa",3,.5,30],["k","渗透率|Intrinsic k","µD",15,.01,500],["b","滑脱因子|Slip factor","MPa",2,0,12],["sens","压敏系数|Stress coefficient","MPa⁻¹",.03,0,.12],["VL","Langmuir 容量|Langmuir volume","Sm³/t",3.2,.1,20],["PL","半饱和压力|Half pressure","MPa",5,.5,15],["grad","局部压力梯度|Local gradient","MPa/m",.2,.001,2],["B","惯性系数|Inertia coefficient","m⁻¹",1e11,0,1e14],["radius","孔半径|Pore radius","nm",12,1,100]],
 "V=VL p/(PL+p) · kₐ=k₀ exp[−c(p₀−p)](1+b/p) · G=μv/kₐ+βρv² · DK=(2r/3)√(8RT/πM)",
 "等温甲烷 333 K、固定 Z=0.9，μ=0.015 mPa·s。逐压力点 Newton 求局部速度。Knudsen 扩散系数单列，未叠加到滑脱通量，解吸为平衡上限。|Methane at 333 K, Z=0.9 and μ=0.015 mPa·s. Local velocity by Newton iteration. Knudsen diffusivity reported separately to avoid double counting. Desorption is an equilibrium limit.",
 ["langmuir","gasflow"],c=>{
  assert(c.p>c.end,"p₀ > pend");
  const V=p=>c.VL*p/(p+c.PL),R=8.314462618,M=.016043,T=333,G=c.grad*1e6;
  const rows=seq(61,i=>{
   const p=c.end+(c.p-c.end)*i/60,k=c.k*Math.exp(-c.sens*(c.p-p))*(1+c.b/p),rho=p*1e6*M/(.9*R*T);
   const a=.000015/(k*md*.001),b=c.B*rho;
   const sol=newton(u=>(a*u+b*u*u)/G-1,u=>(a+2*b*u)/G,G/a);
   return [p,V(p),V(c.p)-V(p),k,sol.x,sol.residual]
  });
  return res([["可解吸量|Desorbed",rows[0][2],"Sm³/t"],["DK",2*c.radius*1e-9/3*Math.sqrt(8*R*T/Math.PI/M),"m²/s"],["峰值残差|Peak residual",Math.max(...rows.map(r=>r[5]))]],["P (MPa)","V (Sm³/t)","ΔV (Sm³/t)","ka (µD)","v (m/s)","Residual"],rows,[[0,1,2],[0,3],[0,4]])
 });
 def("riser","立管杆系与轴向模态|Riser axial modes",[["L","长度|Length","m",1000,10,3000],["area","截面积|Section","m²",.03,.005,.4],["E","模量|Modulus","GPa",210,30,230],["rho","等效体密度|Effective density","kg/m³",7850,2000,16000],["F","端部轴力|Tip force","kN",500,5,5000],["n","杆单元|Elements","–",32,5,100,1]],
 "Ke=(EA/ℓ)[1,−1;−1,1] · Ku=f · Kϕ=ω²Mϕ · f₁=√(E/ρ)/(4L)",
 "均匀杆，上端固支、下端集中拉力。压缩稀疏行矩阵、共轭梯度、集中质量逆迭代。仅轴向小振幅，振型按最大值归一，无自重和横向水动力。|Uniform fixed-free rod with tensile tip load. CSR assembly, conjugate gradient and lumped-mass inverse iteration. Axial modes normalized by peak amplitude. No gravity or transverse hydrodynamics.",
 ["beam","mms"],c=>{
  const n=c.n,h=c.L/n,K=c.area*c.E*1e9/h,m=c.area*c.rho*h,entries=[];
  for(let i=0;i<n;i++){entries.push([i,i,1]);if(i)entries.push([i-1,i-1,1],[i,i-1,-1],[i-1,i,-1])}
  const A=csr(n,entries),u=A.spd(seq(n,i=>i===n-1?c.F*1000/K:0)),mass=seq(n,i=>m*(i===n-1?.5:1));
  let v=Array(n).fill(1),err=1;
  for(let j=0;j<60&&err>1e-10;j++){
   const z=A.spd(v.map((a,i)=>a*mass[i]/m)).x,max=Math.max(...z),w=Array.from(z,a=>a/max);
   err=Math.max(...w.map((a,i)=>Math.abs(a-v[i])));v=w;
  }
  assert(err<=1e-10,"Mode iteration failed");
  const Kv=A.mul(v),omega=Math.sqrt(K*sum(v.map((x,i)=>x*Kv[i]))/sum(v.map((x,i)=>x*x*mass[i])));
  const f=omega/(2*Math.PI),exact=Math.sqrt(c.E*1e9/c.rho)/(4*c.L);
  return res([["端部位移|Tip displacement",u.x[n-1]*1e3,"mm"],["FEM f₁",f,"Hz"],["解析 f₁|Exact f₁",exact,"Hz"],["频率相对误差|Frequency error",Math.abs(f/exact-1)],["CG residual",u.residual]],["x (m)","u (mm)","ϕ₁","Exact ϕ₁"],[[0,0,0,0],...v.map((a,i)=>[(i+1)*h,u.x[i]*1e3,a,Math.sin(Math.PI*(i+1)/2/n)])],[[0,1],[0,2,3]])
 });
 function vtk(r,frame){
  const check=(v,msg)=>{if(!v)throw RangeError(msg)};
  check(r.id==="reservoir"&&r.field[frame],"Invalid frame");
  const [nx,ny,nz,dx,dy,dz]=r.grid,rows=r.field[frame].values;
  check(rows.length===nx*ny*nz,"VTK count");
  return ["# vtk DataFile Version 3.0","Subtervium synthetic t="+r.field[frame].t+" days; depth positive down","ASCII","DATASET STRUCTURED_POINTS",`DIMENSIONS ${nx+1} ${ny+1} ${nz+1}`,"ORIGIN 0 0 0",`SPACING ${dx} ${dy} ${dz}`,`CELL_DATA ${rows.length}`,...r.fieldCols.flatMap((name,j)=>[`SCALARS ${name} double 1`,"LOOKUP_TABLE default",...rows.map(v=>String(v[j]))]),""].join("\n")
 }
 function batch(id,c,key,spread,progress=()=>{},obs){
  const spec=PetroRD.models[id].fields.find(x=>x[0]===key);assert(spec&&Number.isFinite(spread)&&spread>0&&spread<=.8,"Sweep settings");
  const [,,,d,l,h,int]=spec,b=c[key],delta=Math.max(int?2:0,(Math.abs(b)||.1*(h-l))*spread);
  const points=[...new Set(seq(7,i=>{const x=Math.min(h,Math.max(l,b+(i-3)*delta/3));return int?Math.round(x):x}))];
  const rows=[],failures=[];let cols;
  for(const x of points){
   try{const r=PetroRD.run(id,{...c,[key]:x},()=>{},obs);cols=[key,...r.metrics.map(a=>a[0]+" ("+(a[2]||"–")+")")];rows.push([x,...r.metrics.map(a=>a[1])])}
   catch(e){failures.push([x,e.message])}
   progress((rows.length+failures.length)/points.length);
  }
  assert(rows.length>0,"No valid sweep points");
  return {cols,rows,failures};
 }
 Object.assign(PetroRD,{vtk,batch});
})();


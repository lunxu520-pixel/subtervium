"use strict";
(function(){
 const {assert,seq,sum,finite,tri,csr,mms,lhs,newmark,solve,newton,version}=PetroScience;
 const models={},pi=Math.PI,md=9.869233e-16,day=86400;
 const def=(id,title,fields,eq,scope,refs,calculate)=>{models[id]={id,title,fields,eq,scope,refs,calculate}};
 const res=(metrics,cols,rows,plots,more={})=>({metrics,cols,rows,plots,...more});
 const nfield=["n","网格数|Grid cells","–",32,8,96,1],seed=["seed","抽样种子|Seed","–",42,1,1000000,1];
 function defaults(id){return Object.fromEntries(models[id].fields.map(([k,,,v])=>[k,v]))}
 function run(id,params={},progress=()=>{},obs){
  assert(Object.hasOwn(models,id),"Unknown model");const m=models[id],c=defaults(id);
  for(const [k,v] of Object.entries(params)){assert(Object.hasOwn(c,k),k);c[k]=v}
  for(const [k,name,,d,lo,hi,int] of m.fields){
   const v=c[k];assert(Number.isFinite(v)&&v>=lo&&v<=hi&&(!int||Number.isInteger(v)),name+" ∈ ["+lo+", "+hi+"]"+(int?" ℤ":""))
  }
  const r=m.calculate(c,progress,obs);
  assert(r.rows.length&&r.rows.every(a=>a.length===r.cols.length&&finite(a))&&finite(r.metrics.map(m=>m[1])),"Non-finite result / 计算无效");
  return {...r,id,version,inputs:c};
 }
 def("verify","数值验证与网格收敛|Verification & convergence",[["n","起始分段数|Initial intervals","–",8,4,20,1],["steps","起始步数|Initial steps","–",16,4,48,1]],
 "uₜ = uₓₓ + (π²−1)e⁻ᵗ sin(πx) · u(0,t)=u(1,t)=0 · u(x,0)=sin(πx)",
 "解析解 e⁻ᵗ sin(πx)，t=1。空间试验将时间步加倍外推消去一阶项，时间试验与半离散系统的解析解比较。|Exact solution e⁻ᵗ sin(πx) at t=1. Richardson extrapolation suppresses first-order time error for the grid test. Time errors use the semidiscrete exact solution.",
 ["mms"],c=>{
  const rows=seq(4,i=>{
   const n=c.n*2**i,s=c.steps*2**i,l=4*n*n*Math.sin(pi/(2*n))**2;
   const coarse=mms(n,320),fine=mms(n,640),time=mms(n,s);
   const exact=Math.exp(-l)+(pi*pi-1)*(Math.exp(-1)-Math.exp(-l))/(l-1);
   const err=(v,A)=>Math.sqrt(sum(v.map((x,j)=>(x-A*Math.sin((j+1)*pi/n))**2))/n);
   return [n,s,err(fine.u.map((v,j)=>2*v-coarse.u[j]),1/Math.E),err(time.u,exact)]
  });
  const order=j=>Math.log2(rows[2][j]/rows[3][j]);
  return res([["空间阶|Space order",order(2)],["时间阶|Time order",order(3)],["末级误差|Final L₂",rows.at(-1)[2]]],["N","Nt","L₂(x)","L₂(t)"],rows,[[0,2],[1,3]])
 });
 def("thm","热流固迭代岩心|Iterative THM core",[nfield,["k","参考渗透率|Reference k","mD",90,5,400],["pin","入口压力|Inlet P","MPa",24,15,35],["pout","出口压力|Outlet P","MPa",18,8,28],["tin","注入温度|Inlet T","°C",35,10,100],["rock","原始地温|Initial T","°C",70,20,110],["alpha","Biot 系数|Biot coefficient","–",.8,0,1],["beta","应力敏感系数|Stress sensitivity","MPa⁻¹",.055,0,.12],["days","注入时间|Duration","d",120,5,500],["steps","时间步数|Time steps","–",50,5,200,1]],
 "q=Δp/Σ(μᵢΔx/kᵢ) · Δσ′=−α(p−20)+0.12(T−T₀) · k=k₀ exp(−βΔσ′) · C Tₜ+ρc q Tₓ=λ Tₓₓ",
 "100 m 水平单相柱，定压、定入温、出端零导热通量。μ=0.6 exp[−0.018(T−T₀)] mPa·s，C=2.6 MJ/m³K，ρc=4.2 MJ/m³K，λ=2.4 W/mK。后向欧拉、迎风通量和 Picard 反馈，忽略变形储集与侧向应力平衡。|100 m horizontal single-phase column. Fixed pressures and inlet T, zero outlet conductive flux. μ=0.6 exp[−0.018(T−T₀)] mPa·s, C=2.6 and ρc=4.2 MJ/m³K, λ=2.4 W/mK. Backward Euler, upwind flux, Picard feedback. No strain storage or lateral equilibrium.",
 ["geos","darcy"],(c,progress)=>{
  assert(c.pin>c.pout,"Pᵢₙ > Pₒᵤₜ");
  const {n}=c,h=100/n,dt=c.days*day/c.steps,D=2.4/h,M=2.6e6*h/dt;
  let T=Array(n).fill(c.rock),p=T.map((_,i)=>c.pin-(i+.5)*(c.pin-c.pout)/n),q,k,st,maxIt=0,balance=0,residual=0;
  const history=[];
  for(let s=1;s<=c.steps;s++){
   const old=T.slice();
   for(let it=1;;it++){
    assert(it<=90,"THM Picard failed / 迭代未收敛");
    st=T.map((v,i)=>-c.alpha*(p[i]-20)+.12*(v-c.rock));
    k=st.map(v=>c.k*Math.exp(-c.beta*v));
    const R=k.map((v,i)=>.0006*Math.exp(-.018*(T[i]-c.rock))*h/(v*md));
    q=(c.pin-c.pout)*1e6/sum(R);let left=c.pin;
    const pn=R.map(r=>{const dp=q*r/1e6;left-=dp;return left+dp/2});
    const A=q*4.2e6;
    const tn=tri(T.map(()=>-D-A),T.map((_,i)=>M+A+D*(i===0?3:i===n-1?1:2)),T.map(()=>-D),old.map((v,i)=>M*v+(i?0:(A+2*D)*c.tin)));
    residual=Math.max(...T.map((v,i)=>Math.max(Math.abs(tn[i]-v)/100,Math.abs(pn[i]-p[i])/20)));
    if(residual<1e-9){
     T=tn;p=pn;maxIt=Math.max(maxIt,it);
     const flux=A*(c.tin-T.at(-1))+2*D*(c.tin-T[0]);
     balance=Math.max(balance,Math.abs(M*(sum(T)-sum(old))-flux)/Math.max(1,Math.abs(flux)));break
    }
    T=T.map((v,i)=>.5*(v+tn[i]));p=p.map((v,i)=>.5*(v+pn[i]));
   }
   history.push([c.days*s/c.steps,T.at(-1),q*day]);progress(s/c.steps)
  }
  return res([["达西速度|Darcy flux",q*day,"m/d"],["能量残差|Energy residual",balance],["最多迭代|Peak iterations",maxIt],["末步残差|Final residual",residual]],["x (m)","P (MPa)","T (°C)","Δσ′ (MPa)","k (mD)"],T.map((v,i)=>[(i+.5)*h,p[i],v,st[i],k[i]]),[[0,1],[0,2],[0,3],[0,4]],{history,historyCols:["d","T out °C","q m/d"]})
 });
 def("reservoir","水驱实现集与剩余油|Waterflood ensemble",[["k","渗透率中值|Midpoint k","mD",120,30,300],["phi","孔隙度中值|Midpoint φ","–",.22,.13,.32],["spread","均匀相对半宽|Uniform half-range","%",25,0,50],["draws","实现数|Realizations","–",8,2,36,1],["days","预测期|Horizon","d",300,30,1000],["rate","注水量|Injection","m³/d",75,15,130],["bhp","井底流压|BHP","MPa",20,16,21],seed],
 "∂(φSα)/∂t + ∇·uα=qα · uα=−K krα ∇pα/μα · Vₒ,cell=φ[1+ct(p−p₀)](1−Sw)ΔV",
 "复用 8×6×2 封闭边界 IMPES，320×240×12 m，初压 22 MPa，对角井，初始 Sw=0.2。两维分层抽样，每次另用固定种子生成非均质场。VTK 和空间图为第一个实现；水相占比 ≥1% 记为见水。0.2 和 0.8 是相渗端点，可压缩孔容下实际饱和度可越过端点，图中不裁剪。|Existing IMPES on a closed 8×6×2 grid, 320×240×12 m, initial 22 MPa, opposite corner wells and Sw=0.2. LHS inputs plus seeded heterogeneity. VTK and maps use realization 1. Breakthrough means water cut ≥1%. Compressible storage can move Sw beyond mobility endpoints 0.2 and 0.8. Maps show untrimmed values.",
 ["mrst","opm","lhs"],(c,progress)=>{
  let field,history,grid,first;
  const rows=lhs(c.draws,2,c.seed).map(([a,b],i)=>{
   const vary=x=>1+(2*x-1)*c.spread/100,k=c.k*vary(a),phi=c.phi*vary(b);
   const cfg={...Phase3Reservoir.defaults,nx:8,ny:6,nz:2,length:320,width:240,thickness:12,k,phi,days:c.days,injectRate:c.rate,producerBhp:c.bhp,seed:c.seed+i,frames:20};
   const r=Phase3Reservoir.run(cfg);
   if(!i){
    first=cfg;grid=[8,6,2,40,40,6];history=r.frames.map(f=>[f.t,f.oilRate,f.waterRate,f.cumOil]);
    field=r.frames.map(f=>({t:f.t,values:Array.from(f.sw,(sw,j)=>[f.pressure[j],sw,f.vx[j],f.vy[j],f.vz[j],9600*r.phi[j]*(1+(cfg.rockC+cfg.fluidC)*(f.pressure[j]-cfg.initialPressure))*(1-sw),r.k[j],r.phi[j]])}));
   }
   progress((i+1)/c.draws);
   return [i+1,k,phi,r.cumOil,r.recovery*100,r.breakthrough??-1,r.materialError,r.pressureResidual]
  });
  const values=rows.map(a=>a[3]).sort((a,b)=>a-b),quant=q=>Phase3Math.quantile(values,q);
  return res([[ "累计油 Q10|Oil Q10",quant(.1),"m³"],["Q50",quant(.5),"m³"],["Q90",quant(.9),"m³"],["最大物质残差|Max balance error",Math.max(...rows.map(a=>a[6]))]],["ID","k (mD)","φ","Np (m³)","RF (%)","BT (d, −1 = > horizon)","MB","Pressure residual"],rows,[[0,3],[0,4]],{field,grid,fieldCols:["P_MPa","Sw","vx_m_d","vy_m_d","vz_m_d","oil_pore_m3","k_mD","phi"],first,history,historyCols:["d","Oil m³/d","Water m³/d","Np m³"]})
 });
 globalThis.PetroRD={models,run,defaults,def,res,seed,version,md,day};
})();


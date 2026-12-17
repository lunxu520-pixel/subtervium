"use strict";
(function(){
 const {seq,sum,assert,tri}=PetroScience,{def,res,day,md,models,defaults}=PetroRD;
 def("dual","裂缝–基质双孔隙|Fracture–matrix dual porosity",[["kf","裂缝连续体渗透率|Fracture continuum k","mD",75,1,500],["km","基质渗透率|Matrix k","µD",12,.01,1000],["block","基质块尺度|Block size","m",10,1,50],["mu","流体黏度|Viscosity","mPa·s",1,.2,5],["pm","初始压力|Initial pressure","MPa",28,10,50],["pw","生产边界|Producer pressure","MPa",20,3,40],["days","时长|Duration","d",150,5,1000],["n","空间单元|Cells","–",40,8,120,1],["steps","时间步|Time steps","–",120,20,500,1]],
 "Cf pf,t = Tf pf,xx + λ(pm−pf) · Cm pm,t = −λ(pm−pf) · λ=12km/(μb²)",
 "300 m 单位截面，裂缝左端定压、右端封闭。基质不与相邻基质流动，只通过拟稳态交换项供液。Ct=0.002 MPa⁻¹，φf=0.01、φm=0.18。后向欧拉，消元后解三对角系统。|300 m, unit area, fixed producer pressure at left and sealed right. No interblock matrix flow. Pseudo-steady exchange only. Ct=0.002 MPa⁻¹, φf=0.01, φm=0.18. Backward Euler with local elimination.",
 ["dual","darcy"],c=>{
  assert(c.pm>c.pw,"p₀ > pw");
  const dx=300/c.n,dt=c.days/c.steps,scale=md*day*1e9/c.mu,G=c.kf*scale/dx,lam=12*.001*c.km*scale*dx/c.block**2;
  const Mf=.01*.002*dx/dt,Mm=.18*.002*dx/dt,exchange=lam*Mm/(lam+Mm);
  let f=Array(c.n).fill(c.pm),m=f.slice(),cum=0,maxErr=0;
  const history=[],rows=[];
  for(let i=1;i<=c.steps;i++){
   f=tri(f.map(()=>-G),f.map((_,j)=>Mf+exchange+G*(j===0?3:j===c.n-1?1:2)),f.map(()=>-G),f.map((v,j)=>Mf*v+exchange*m[j]+(j?0:2*G*c.pw)));
   m=m.map((v,j)=>(Mm*v+lam*f[j])/(Mm+lam));
   const q=2*G*(f[0]-c.pw);cum+=q*dt;
   const released=dt*(Mf*sum(f.map(v=>c.pm-v))+Mm*sum(m.map(v=>c.pm-v)));
   maxErr=Math.max(maxErr,Math.abs(released-cum));
   rows.push([i*dt,q,cum,sum(f)/c.n,sum(m)/c.n,lam*sum(f.map((v,j)=>m[j]-v))])
  }
  f.forEach((v,j)=>history.push([(j+.5)*dx,v,m[j],m[j]-v]));
  return res([["交换时标|Transfer time",Mm*dt/lam,"d"],["累计产出|Withdrawal",cum,"m³"],["最大守恒差|Max balance error",maxErr,"m³"]],["d","q (m³/d)","Np (m³)","Pf (MPa)","Pm (MPa)","Transfer (m³/d)"],rows,[[0,3,4],[0,1,5],[0,2]],{history,historyCols:["x (m)","Pf (MPa)","Pm (MPa)","ΔP (MPa)"]})
 });
 const model=models.shale;
 def("inverse","基质渗透率反演|Matrix permeability inversion",[["truth","合成数据真值|Synthetic truth","µD",6,.2,60],["lower","搜索下界|Lower bound","µD",.1,.01,50],["upper","搜索上界|Upper bound","µD",60,1,100],["end","观测终点|Observation horizon","d",360,60,1800],["noise","确定性相对扰动|Deterministic perturbation","%",1,0,10],["stages","裂缝数|Fracture count","–",20,2,80,1],["bhp","裂缝压力|Fracture pressure","MPa",18,5,30]],
 "min Σ[ln(qcalc(tᵢ;k)/qobs(tᵢ))]² · k ∈ [kmin,kmax]",
 "复用场景 C。前 12 个观测标定、末 4 个留出。内置样本每 6 步采样，按 sin(1.7i) 加确定性扰动。可用 16 行 CSV 替换，t 必须是时长/120 的正整数倍。对数域 25 点粗搜后邻域黄金分割 32 次。其他储层参数固定；不保证唯一。|Scenario C forward model. Fit 12 points, hold out four. Synthetic samples every sixth step with sin(1.7i) perturbations. Optional 16-row CSV, times on the horizon/120 grid. Search 25 log points then 32 golden refinements locally. Other properties fixed. No uniqueness guarantee.",
 ["darcy","fit"],(c,progress,obs)=>{
  assert(c.lower<c.upper,"kmin < kmax");
  const config={...defaults("shale"),days:c.end,stages:c.stages,bhp:c.bhp};
  const forward=k=>model.calculate({...config,k}).rows;
  const clean=forward(c.truth);
  const data=obs??seq(16,i=>{const a=clean[(i+1)*6-1];return [a[0],a[1]*(1+c.noise/100*Math.sin(1.7*(i+1)))]});
  assert(Array.isArray(data)&&data.length===16&&data.every((a,i)=>Array.isArray(a)&&a.length===2&&a.every(Number.isFinite)&&a[0]>0&&a[0]<=c.end&&a[1]>0&&(!i||a[0]>data[i-1][0])&&Math.abs(a[0]*120/c.end-Math.round(a[0]*120/c.end))<1e-7&&Math.round(a[0]*120/c.end)>=1),"16 ordered t,q > 0 · t = j × horizon / 120");
  const at=data.map(r=>Math.round(r[0]*120/c.end)-1);
  const history=[];
  function evaluate(x){
   const k=Math.exp(x),out=forward(k),rates=at.map(i=>out[i][1]);
   const err=rates.map((v,i)=>Math.log(Math.max(v,1e-15)/data[i][1])**2),score=Math.sqrt(sum(err.slice(0,12))/12);
   history.push([k,score]);return {k,score,rates,test:Math.sqrt(sum(err.slice(12))/4)}
  }
  const lo=Math.log(c.lower),step=Math.log(c.upper/c.lower)/24;
  const grid=seq(25,i=>evaluate(lo+i*step));
  let best=grid.reduce((a,b)=>a.score<b.score?a:b),pos=grid.indexOf(best),l=lo+Math.max(0,pos-1)*step,h=lo+Math.min(24,pos+1)*step;
  for(let i=0;i<32;i++){
   const a=l+.38196601125*(h-l),b=h-.38196601125*(h-l),A=evaluate(a),B=evaluate(b);
   if(A.score<B.score)h=b;else l=a;
   best=[A,B,best].reduce((x,y)=>x.score<y.score?x:y);progress((i+1)/32)
  }
  history.sort((a,b)=>a[0]-b[0]);
  const rows=data.map(([t,q],i)=>[t,q,best.rates[i],best.rates[i]-q,i<12?1:0]);
  return res([["反演 k|Inferred k",best.k,"µD"],["标定 log RMSE|Fit log RMSE",best.score],["留出 log RMSE|Holdout log RMSE",best.test],["正演次数|Forward evaluations",history.length]],["d","Obs (m³/d)","Model (m³/d)","Δq (m³/d)","Train 1/0"],rows,[[0,1,2],[0,3]],{history,historyCols:["k (µD)","Log RMSE"],observations:data,source:obs?"imported":"synthetic",config})
 });
})();


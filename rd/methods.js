"use strict";
(function(){
 const {seq,sum,assert}=PetroScience,{def,res,seed,models,defaults}=PetroRD;
 def("wave","管线压力波与守恒|Pipeline pressure waves",[["length","管长|Length","m",2500,200,20000],["p","基准压力|Reference P","MPa",8,3,25],["amp","初始压力振幅|Initial amplitude","MPa",.5,.01,1.5],["a","有效波速|Wave speed","m/s",960,300,1500],["rho","液体密度|Liquid density","kg/m³",900,650,1200],["n","控制体数|Cells","–",80,20,200,1],["cfl","Courant 数|Courant number","–",.8,.25,1],["periods","周期数|Periods","–",2,1,5,1]],
 "p′ₜ+ρa²uₓ=0 · ρuₜ+p′ₓ=0 · w±=u±p′/(ρa) · Δt ≤ Δx/a",
 "水平单相小扰动，初值 p′=A cos(πx/L)、u=0，两端封闭反射。特征变量一阶迎风。解析解按单元平均比较，动量平衡计入壁面压力冲量。无相变、摩擦、阀控或真实段塞。|Horizontal single-liquid linear acoustics. Initial p′=A cos(πx/L), u=0, rigid reflecting ends. First-order characteristic upwinding. Exact cell averages and wall impulses used in balance checks. No phase change, friction, valve control or slug dynamics.",
 ["wave","mms"],(c,progress)=>{
  const {n,a,rho}=c,L=c.length,dx=L/n,Z=rho*a,duration=2*L/a*c.periods,steps=Math.ceil(2*n*c.periods/c.cfl),dt=duration/steps,C=a*dt/dx;
  const sinc=Math.sin(Math.PI/(2*n))/(Math.PI/(2*n)),initial=seq(n,i=>c.amp*1e6*Math.cos(Math.PI*(i+.5)/n)*sinc);
  let w=initial.map(v=>v/Z),b=w.map(x=>-x),impulse=0,mass=0,momentum=0;
  const field=[],rows=[],energy0=sum(initial.map(v=>v*v/(2*rho*a*a)))*dx;
  for(let j=0;j<=steps;j++){
   const u=w.map((x,i)=>(x+b[i])/2),p=w.map((x,i)=>Z*(x-b[i])/2);
   mass=Math.max(mass,Math.abs(sum(p)*dx/a**2));momentum=Math.max(momentum,Math.abs(sum(u)*dx*rho-impulse));
   if(j===0||j===steps||Math.floor(80*j/steps)>Math.floor(80*(j-1)/steps)){
    const t=j*dt,e=sum(p.map((v,i)=>v*v/(2*rho*a*a)+rho*u[i]**2/2))*dx;
    const exact=initial.map(v=>v*Math.cos(Math.PI*a*t/L)),err=Math.sqrt(sum(p.map((v,i)=>(v-exact[i])**2))/n)/1e6;
    rows.push([t,c.p+p[0]/1e6,c.p+exact[0]/1e6,u[Math.floor(n/2)],err,e/energy0]);
    field.push({t,values:p.map((v,i)=>[c.p+v/1e6,u[i],(v-exact[i])/1e6])});progress(j/steps)
   }
   if(j===steps)break;
   impulse+=dt*(-Z*b[0]-Z*w[n-1]);
   const right=w.map((v,i)=>v-C*(v-(i?w[i-1]:-b[0])));
   b=b.map((v,i)=>v-C*(v-(i<n-1?b[i+1]:-w[n-1])));w=right
  }
  return res([["时间步|Δt",dt,"s"],["Courant",C],["质量残差|Mass residual",mass,"kg/m²"],["动量残差|Momentum residual",momentum,"Pa·s"],["末步 RMS|Final RMS",rows.at(-1)[4],"MPa"],["能量保留|Energy ratio",rows.at(-1)[5]]],["s","P₁ (MPa)","Exact (MPa)","u (m/s)","RMS (MPa)","E/E₀"],rows,[[0,1,2],[0,3],[0,4],[0,5]],{grid:[n,1,1,dx,1,1],field,fieldCols:["P_MPa","u_m_s","error_MPa"],steps})
 });
 def("sobol","全局敏感性与不确定性|Global sensitivity & uncertainty",[["n","基础样本数|Base sample size","–",96,32,512,1],["days","累计产量时刻|Forecast time","d",180,30,720],["width","均匀相对半宽|Uniform half-width","%",35,5,60],seed],
 "Sᵢ=1−E[(YB−YABᵢ)²]/(2V) · STᵢ=E[(YA−YABᵢ)²]/(2V)",
 "场景 C 累计油，k、φ、μ 按默认值独立均匀扰动。两组可重放伪随机矩阵和 Jansen 估计量，共 5N 次正演。有限样本估计不裁剪至 [0,1]，Q10–Q90 不是参数置信区间。|Scenario C cumulative oil with independent uniform perturbations of k, φ and μ. Two seeded pseudorandom matrices and Jansen estimators, 5N solves. Finite-sample indices are not clipped. Q10–Q90 is not a parameter confidence interval.",
 ["sobol","darcy"],(c,progress)=>{
  const cfg={...defaults("shale"),days:c.days},keys=["k","phi","mu"],rng=Phase3Math.rng(c.seed);
  const sample=()=>keys.map(k=>cfg[k]*(1+c.width/100*(2*rng()-1)));
  const f=([k,phi,mu])=>models.shale.calculate({...cfg,k,phi,mu}).rows.at(-1)[2];
  const history=seq(c.n,i=>{
   const a=sample(),b=sample(),ya=f(a),yb=f(b),hybrid=keys.map((_,j)=>f(a.map((v,k)=>k===j?b[k]:v)));
   if(i%8===0||i===c.n-1)progress((i+1)/c.n);
   return [i+1,ya,yb,...hybrid,...a,...b]
  });
  const pool=history.flatMap(r=>r.slice(1,3)).sort((a,b)=>a-b),mean=sum(pool)/pool.length,V=sum(pool.map(y=>(y-mean)**2))/(pool.length-1);
  assert(V>0,"Zero variance");
  const rows=keys.map((k,i)=>[i+1,1-sum(history.map(r=>(r[2]-r[3+i])**2))/(2*V*c.n),sum(history.map(r=>(r[1]-r[3+i])**2))/(2*V*c.n)]);
  return res([["正演次数|Forward runs",5*c.n],["均值|Mean",mean,"m³"],["Q10",Phase3Math.quantile(pool,.1),"m³"],["Q90",Phase3Math.quantile(pool,.9),"m³"]],["1 k · 2 φ · 3 μ","Sᵢ","STᵢ"],rows,[],{history,historyCols:["ID","Np A (m³)","Np B (m³)","AB k","AB φ","AB μ","A k","A φ","A μ","B k","B φ","B μ"],config:cfg})
 });
})();


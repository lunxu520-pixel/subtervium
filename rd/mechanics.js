"use strict";
(function(){
 const {seq,sum,assert,csr,solve,newmark,newton}=PetroScience,{def,res}=PetroRD,pi=Math.PI;
 const span=["L","长度|Length","m",24,2,80],diam=["D","外径|Outer diameter","m",.5,.15,1.2],wall=["t","壁厚|Wall","mm",18,5,55];
 function tube(c){
  const d=c.D-2*c.t/1000;assert(d>0,"D > 2t");
  return {A:pi*(c.D**2-d**2)/4,I:pi*(c.D**4-d**4)/64}
 }
 def("beam","管跨有限元与动力响应|Free-span FEM & dynamics",[span,diam,wall,["w","均布横载|Distributed load","kN/m",2,0,15],["n","梁单元|Beam elements","–",12,2,40,1],["rho","总线质量|Total line mass","kg/m",420,20,5000],["z","阻尼比|Damping ratio","–",.03,0,.4],["freq","激励频率比|Forcing ratio","–",.85,.1,2],["scale","变形放大|Display scale","×",50,1,500]],
 "EI w⁽⁴⁾=q · Kd=f · M₁ ü + 2ζω₁ M₁ u̇ + M₁ω₁² u = 2qL sin(ωt)/π · β=¼, γ=½",
 "简支等截面钢管，E=210 GPa。静力用两节点 Euler–Bernoulli 梁与一致荷载；动力用第一正弦振型投影，M₁=ρL/2，静止起振 15 周期。线质量须含流体及附加质量，忽略轴力、土体和大变形。|Uniform simply supported steel pipe, E=210 GPa. Two-node Euler–Bernoulli statics with consistent loads. First sine mode dynamics, M₁=ρL/2, initially at rest, 15 natural periods. Include contents and added mass in line mass. No tension, soil or large deflection.",
 ["beam","newmark"],c=>{
  const {L,n,rho}=c,{I}=tube(c),w=c.w*1000,EI=210e9*I,h=L/n,N=2*n+2;
  const K=seq(N,()=>Array(N).fill(0)),F=Array(N).fill(0);
  const ke=[[12,6*h,-12,6*h],[6*h,4*h*h,-6*h,2*h*h],[-12,-6*h,12,-6*h],[6*h,2*h*h,-6*h,4*h*h]],fe=[w*h/2,w*h*h/12,w*h/2,-w*h*h/12];
  for(let e=0;e<n;e++)for(let a=0;a<4;a++){
   F[2*e+a]+=fe[a];for(let b=0;b<4;b++)K[2*e+a][2*e+b]+=EI*ke[a][b]/h**3
  }
  const free=seq(N,i=>i).filter(i=>i!==0&&i!==2*n),v=solve(free.map(i=>free.map(j=>K[i][j])),free.map(i=>F[i]));
  const d=Array(N).fill(0);free.forEach((i,j)=>d[i]=v[j]);
  const reactions=[0,2*n].map(i=>F[i]-sum(K[i].map((a,j)=>a*d[j])));
  const rows=seq(n+1,i=>{
   const x=i*h,e=Math.min(i,n-1),j=i===n?3:1;
   const moment=(sum(ke[j].map((a,b)=>a*d[2*e+b]))*EI/h**3-fe[j])*(i===n?-1:1);
   return [x,d[2*i]*1e3,w*x*(L**3-2*L*x*x+x**3)/(24*EI)*1e3,Math.abs(moment)*c.D/(2*I)*1e-6,Math.sin(pi*x/L)]
  });
  const omega=(pi/L)**2*Math.sqrt(EI/rho),m=rho*L/2,step=2*pi/omega/100;
  const history=newmark({m,k:m*omega**2,c:2*m*c.z*omega,force:t=>2*w*L/pi*Math.sin(c.freq*omega*t),dt:step,n:1500});
  return res([["一阶频率|First mode",omega/(2*pi),"Hz"],["左反力|Left reaction",reactions[0]/1e3,"kN"],["右反力|Right reaction",reactions[1]/1e3,"kN"],["最大节点误差|Max nodal error",Math.max(...rows.map(a=>Math.abs(a[1]-a[2]))),"mm"],["动态峰值|Dynamic peak",Math.max(...history.map(r=>Math.abs(r[1])))*1000,"mm"]],["x (m)","FEM (mm)","Exact (mm)","σ abs (MPa)","Mode 1"],rows,[[0,1,2],[0,3],[0,4]],{history,historyCols:["s","u (m)","v (m/s)","a (m/s²)"],reactions})
 });
 def("install","海底施工与基础|Subsea construction",[["depth","水深|Depth","m",450,10,2000],["H","水平张力|Horizontal tension","kN",1300,100,20000],["W","淹没线重|Submerged weight","kN/m",1.2,.1,6],diam,wall,["mass","设备质量|Payload mass","t",80,2,600],["volume","排水体积|Displacement","m³",25,1,300],["legs","吊索数|Sling legs","–",4,2,8,1],["angle","与竖直夹角|From vertical","°",30,0,70],["area","条基面积|Strip base area","m²",20,1,500],["su","不排水强度|Undrained strength","kPa",22,1,150]],
 "a=H/w · z=a[cosh(x/a)−1] · κ=sech²(x/a)/a · T=H cosh(x/a) · qᵤ=(π+2)sᵤ",
 "水平触地点、静水柔索几何，管弯曲应力由曲率后处理。独立吊装工况用 1025 kg/m³ 海水、等载吊索、地表条基净承载力。未计波浪、土弹簧、动载或安全系数，不能校核铺管施工。|Horizontal touchdown, static flexible line, bending stress postprocessed from curvature. Independent lift case with 1025 kg/m³ seawater, equal slings and net strip capacity. No waves, soil springs, dynamics or safety factors. Not a lay design.",
 ["statics","soil"],c=>{
  const {A}=tube(c),a=c.H/c.W,X=a*Math.acosh(1+c.depth/a),load=9.80665*(c.mass-1.025*c.volume);assert(load>0,"非正淹没重量 / Non-positive wet weight");
  const rows=seq(81,i=>{const x=X*i/80,r=Math.cosh(x/a);return [x,a*(r-1),c.H*r,c.H*r/(A*1000),210000*c.D/(2*a*r*r)]});
  return res([["触地点水平距|Touchdown offset",X,"m"],["单索静力|Static sling load",load/c.legs/Math.cos(c.angle*pi/180),"kN"],["基底净压|Net bearing",load/c.area,"kPa"],["净极限承载|Net ultimate",(pi+2)*c.su,"kPa"]],["x (m)","z (m)","T (kN)","σ axial (MPa)","σ bend (MPa)"],rows,[[0,1],[0,2],[0,3,4]])
 });
 def("well","深水环空与固井流变|Deepwater annular rheology",[["Do","环空外径|Outer bore","mm",250,100,500],["Di","内管外径|Inner pipe","mm",210,50,480],["q","排量|Flow rate","L/s",8,.1,50],["L","垂直长度|Vertical length","m",1800,50,5000],["y","屈服应力|Yield stress","Pa",6,0,60],["K","稠度系数|Consistency","Pa·sⁿ",.55,.01,4],["n","流性指数|Flow index","–",.7,.35,1.4],["rho","流体密度|Fluid density","kg/m³",1290,900,2300],["minutes","泵送时间|Pumping time","min",35,1,500]],
 "τ=τy+Kγ̇ⁿ · v̄=∫₀ᵇ y[(Gy−τy)₊/K]¹ᐟⁿdy/b · Δp=GL · ECD=ρ+G/g",
 "同心窄隙近似，半隙 b=(Do−Di)/4。稳态层流、等温、无滑移，用积分闭式与二分求压梯度；n=1 为宾汉。理想活塞体积比忽略偏心、混浆与滤失，非真实顶替效率。|Concentric slot, half-gap b=(Do−Di)/4. Isothermal laminar no-slip flow. Integrated profile with bisection, n=1 is Bingham. Piston fill excludes eccentricity, mixing and leakoff. Not actual displacement efficiency.",
 ["slot"],c=>{
  const b=(c.Do-c.Di)/4000,A=pi*(c.Do**2-c.Di**2)/4e6,Q=c.q/1000;
  assert(b>0&&c.Di/c.Do>=.75,"0.75 ≤ Di/Do < 1");
  const mean=G=>{if(G*b<=c.y)return 0;const z=G*b-c.y,r=1/c.n;return (z/c.K)**r*z*(z/(r+2)+c.y/(r+1))/(G*G*b)};
  let hi=1;while(mean(hi)<Q/A&&hi<1e12)hi*=2;
  const G=Phase3Math.bisect(x=>mean(x)-Q/A,0,hi,1e-12);
  const rows=seq(41,i=>[c.L*i/40,G*c.L*i/40e6,(G+c.rho*9.80665)*c.L*i/40e6]);
  return res([["压力梯度|Friction gradient",G,"Pa/m"],["ECD",c.rho+G/9.80665,"kg/m³"],["水力功率|Hydraulic power",G*c.L*Q/1000,"kW"],["理想填充|Ideal fill",100*Math.min(1,Q*c.minutes*60/(A*c.L)),"%"],["流量残差|Flow error",Math.abs(A*mean(G)-Q),"m³/s"]],["TVD (m)","ΔP (MPa)","P gauge (MPa)"],rows,[[0,1,2]])
 });
 def("integrity","屏障网络与疲劳|Barriers & fatigue",[["freq","始发事件频率|Initiating frequency","yr⁻¹",.02,0,10],["p1","监测失效概率|Detection PFD","–",.1,0,1],["p2","隔离失效概率|Isolation PFD","–",.05,0,1],["common","共因失效概率|Common failure probability","–",.01,0,1],["wall","壁厚|Wall","mm",20,5,80],["loss","均匀腐蚀|Uniform loss","mm/yr",.2,0,2],["range","初始应力范围|Stress range","MPa",55,1,200],["cycles","年循环数|Cycles per year","yr⁻¹",100000,1,1e7],["life","评估期|Horizon","yr",20,1,50,1],["N","参考寿命 @ 100 MPa|Reference life at 100 MPa","cycles",2e6,1000,1e9]],
 "Pboth=pCC+(1−pCC)p₁p₂ · F=F₀Pboth · Δσ(t)=Δσ₀h₀/h(t) · D=Σnᵢ/Nᵢ",
 "假设两层各自可阻止后果，共因以外独立。年度中点应力，示例 S–N 斜率 3，恒膜力和均匀减薄。屏障频率与疲劳损伤分列，不转换为实际事故概率。|Each barrier can avert the outcome independently outside the common event. Midyear stress, synthetic S–N slope 3, constant membrane load. Barrier frequency and Miner damage are separate, not measured incident probabilities.",
 ["safety","miner"],c=>{
  assert(c.wall>c.loss*c.life,"壁厚耗尽 / Wall depleted");let D=0;
  const rows=seq(c.life,i=>{const h=c.wall-c.loss*(i+.5),s=c.range*c.wall/h;D+=c.cycles/c.N*(s/100)**3;return [i+1,c.wall-c.loss*(i+1),s,D]});
  const p=c.common+(1-c.common)*c.p1*c.p2;
  return res([["联合失效|Joint PFD",p],["后果频率|Outcome frequency",c.freq*p,"yr⁻¹"],["Miner D",D],["剩余壁厚|Remaining wall",rows.at(-1)[1],"mm"]],["yr","h (mm)","Δσ (MPa)","D"],rows,[[0,1],[0,2],[0,3]],{branches:[c.freq*(1-c.common)*(1-c.p1),c.freq*(1-c.common)*c.p1*(1-c.p2),c.freq*p]})
 });
})();


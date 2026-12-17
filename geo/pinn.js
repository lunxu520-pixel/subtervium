"use strict";
(()=>{
 const {constants:C,add,map,table,solve}=GeoLab,{check,arr,sum}=Eng;
 const {sin,PI,exp,tanh}=Math;
 // Trial function satisfies both Dirichlet boundaries and initial data exactly.
 // Parameters are [output bias, amplitude, x weight, time weight, hidden bias, ...].
 function trial(w,x,t){
   let v=w[0];
   for(let i=1;i<w.length;i+=4)v+=w[i]*tanh(w[i+1]*(x-.5)+w[i+2]*(t-.5)+w[i+3]);
   return sin(PI*x)+t*x*(1-x)*v;
 }
 // Physics residual: (A + C₁ ∂t + D ∂x + F ∂xx)N + Fo π² sin(πx).
 // Differentiate explicitly including all mixed input/weight derivatives.
 function residual(w,x,t,fo,grad){
   const B=x*(1-x),A=B+2*fo*t,C1=B*t,D=-2*fo*t*(1-2*x),F=-fo*t*B;
   let r=fo*PI*PI*sin(PI*x)+A*w[0];
   if(grad)grad[0]=A;
   for(let i=1;i<w.length;i+=4){
     const a=w[i],b=w[i+1],c=w[i+2],f=tanh(b*(x-.5)+c*(t-.5)+w[i+3]);
     const f1=1-f*f,f2=-2*f*f1,f3=-2*(f1*f1+f*f2);
     const P=C1*c+D*b,Q=F*b*b,z=A*f+P*f1+Q*f2;
     r+=a*z;
     if(grad){
       const g=A*f1+P*f2+Q*f3;
       grad[i]=z;
       grad[i+1]=a*(g*(x-.5)+D*f1+2*F*b*f2);
       grad[i+2]=a*(g*(t-.5)+C1*f1);
       grad[i+3]=a*g;
     }
   }
   return r;
 }
 function train(v,fo,stage=3,physics=residual){
   const rand=Phase3Math.rng(v.seed),n=v.width*4+1;
   const w=Float64Array.from({length:n},(_,j)=>j?(rand()-.5)*(j%4===1?1:3):0);
   const d=new Float64Array(n),g=d.slice(),mean=d.slice(),sq=d.slice();
   const size=v.points,count=size*size,history=[];
   let best,loss=Infinity,epoch=0;
   for(let k=0;k<=v.epochs;k++){
     let total=0;g.fill(0);
     for(let j=0;j<count;j++){
       const x=(j%size+.5)/size,t=(Math.floor(j/size)+.5)/size;
       const r=physics(w,x,t,fo,d);total+=r*r;
       for(let l=0;l<n;l++)g[l]+=2*r*d[l]/count;
     }
     total/=count;check(Number.isFinite(total),"Adam · non-finite loss");
     if(total<loss){loss=total;epoch=k;best=w.slice()}
     if(k%10===0||k===v.epochs){
       history.push([k,total,loss]);GeoLab.progress?.(stage,k,v.epochs);
     }
     if(k===v.epochs)break;
     const m=1-.9**(k+1),s=1-.999**(k+1);
     for(let l=0;l<n;l++){
       mean[l]=.9*mean[l]+.1*g[l];sq[l]=.999*sq[l]+.001*g[l]**2;
       w[l]-=v.lr*(mean[l]/m)/(Math.sqrt(sq[l]/s)+1e-8);
     }
   }
   return {w:best,history,epoch,loss};
 }
 function implicit(n,m,fo){
   const h=fo*n*n/m,diag=arr(n-1,()=>1+2*h),side=diag.map(()=>-h);
   let y=arr(n-1,i=>sin(PI*(i+1)/n));
   const values=[[0,...y,0]];
   for(let j=0;j<m;j++){y=solve.tri(side,diag,side,y);values.push([0,...y,0])}
   return values;
 }
 Object.assign(GeoLab,{trial,residual,train,implicit});
 add("pinn","物理约束神经网络|Physics-informed neural network|物理情報ニューラルネットワーク|Réseau informé par la physique",[
   ["L",5,.5,30,"m","岩板长度|Slab length|岩板長|Longueur"],
   ["days",28,1,500,"d","扩散时间|Duration|拡散時間|Durée"],
   ["lambda",2.5,.3,8,"W/(m·K)","导热率|Conductivity|熱伝導率|Conductivité"],
   ["cap",2.5,.5,5,"MJ/(m³·K)","体积热容|Heat capacity|体積熱容量|Capacité volumique"],
   ["amplitude",50,1,200,"Δ°C","初始峰值温差|Initial peak|初期温度差|Écart initial"],
   ["width",12,3,32,"int","隐层神经元|Hidden units|隠れユニット|Neurones cachés"],
   ["points",10,4,18,"int","每轴训练点|Points per axis|各軸の学習点|Points par axe"],
   ["epochs",1000,10,3000,"int","训练轮数|Epochs|学習回数|Itérations"],
   ["lr",.018,.0001,.06,"–","学习率|Learning rate|学習率|Taux d’apprentissage"],
   ["seed",37,0,99999,"seed","初始化种子|Initialization seed|初期シード|Graine"],
   ["n",24,8,48,"int","半网格数|Half grid count|半格子数|Demi-maillage"],
   ["m",60,12,160,"int","差分时间步|FD steps|差分時間ステップ|Pas temporels"]
 ],"ξ = x/L, τ = t/tₘ, Fo = λtₘ/(CL²), uτ = Fo uξξ\nu = sin(πξ) + τξ(1−ξ) Nθ(ξ,τ), loss = mean[(uτ − Fo uξξ)²]\nu* = exp(−π²Fo τ) sin(πξ), ΔT = A u",
 "一维均质岩板，初始正弦温差，两端零温差，无对流。Fo 限 0.001–0.5。单隐层 tanh，初边值硬约束，解析求导，全批 Adam，仅用方程残差选取权重。解析解只用于评估。后向欧拉与中心差分取 2n 格、m 步。相同的单元中心及时刻对照，未参与训练的偏移点另查残差。另两种子仅复验，不替换主模型。该网络不预测二维场。|Homogeneous 1D slab, initial sine perturbation, zero end values, no advection. Fo 0.001–0.5. Single tanh layer with hard constraints, explicit derivatives, full-batch Adam. Weights selected by PDE loss only. Exact solution for evaluation. Backward Euler and central differences use 2n intervals and m steps. Compare at common centres and times, check residual off-grid. Two extra seeds for diagnostics only. No 2D prediction.|一次元均質平板、初期正弦波、両端ゼロ、移流なし。Fo 0.001–0.5。tanh 1層、解析微分、Adam。残差のみで学習し解析解で評価。後退オイラー中心差分は 2n 格子、m ステップ。二次元予測なし。|Plaque 1D homogène, sinus initial, extrémités nulles, sans convection. Fo 0.001–0.5. Une couche tanh, dérivées explicites, Adam sur le résidu seul. Solution exacte pour évaluation. Différences centrées et Euler implicite, 2n intervalles, m pas. Pas de prédiction 2D.",
 ["DeepXDE · Heat equation benchmark","https://deepxde.readthedocs.io/en/stable/demos/pinn_forward/heat.html"],v=>{
   const {n,m,amplitude:A}=v,fo=v.lambda*v.days*C.day/(v.cap*1e6*v.L*v.L);
   check(fo>=.001&&fo<=.5,"Fo = "+fo.toPrecision(4)+" ∉ [0.001, 0.5] · L, t, λ, C");
   const {w,history,loss,epoch}=train(v,fo);
   const fd=implicit(2*n,m,fo),space=implicit(4*n,m,fo),time=implicit(2*n,2*m,fo);
   const fields=arr(5,()=>[]),last=[],evolution=[];
   const exact=(x,t)=>sin(PI*x)*exp(-PI*PI*fo*t);
   let ep=0,ef=0,es=0,et=0,peak=0;
   for(let j=0;j<=m;j++){
     const t=j/m;let p2=0,f2=0;
     for(let i=0;i<n;i++){
       const k=2*i+1,x=k/(2*n),z=A*exact(x,t),p=A*trial(w,x,t),f=A*fd[j][k];
       const row=[p,z,f,p-z,f-z];row.forEach((q,l)=>fields[l].push(q));
       if(j===m)last.push([x*v.L,...row]);
       p2+=(p-z)**2;f2+=(f-z)**2;peak=Math.max(peak,Math.abs(p-z));
       es+=(A*space[j][2*k]-z)**2;et+=(A*time[2*j][k]-z)**2;
     }
     ep+=p2;ef+=f2;
     evolution.push([t*v.days,Math.sqrt(p2/n),Math.sqrt(f2/n)]);
   }
   const rms=x=>Math.sqrt(x/(n*m));
   const off=sum(arr(23*23,i=>residual(w,(i%23+.31)/23,(Math.floor(i/23)+.67)/23,fo)**2));
   const labels=["PINN","解析解|Exact|解析解|Solution exacte","FD","PINN − Exact","FD − Exact"];
   const extra=implicit(6*n,8*m,fo);
   const score=fn=>{
     let total=0;
     for(let j=1;j<=m;j++)for(let i=0;i<n;i++){
       const x=(i+.5)/n,t=j/m;
       total+=(A*(fn(x,t,i,j)-exact(x,t)))**2;
     }
     return rms(total);
   };
   const fine=score((x,t,i,j)=>extra[8*j][3*(2*i+1)]);
   const repeats=[[v.seed,epoch,loss,rms(ep)]];
   // Replicates quantify initialization sensitivity. They never replace the requested seed.
   for(let i=1;i<=2;i++){
     const seed=(v.seed+i)%100000,a=train({...v,seed},fo,3+i);
     repeats.push([seed,a.epoch,a.loss,score((x,t)=>trial(a.w,x,t))]);
   }
   const span=Math.max(A,peak,...fields[0].map(Math.abs));
   return {source:"浏览器本地训练 · 一维基准|Local training · 1D benchmark|ローカル学習 · 一次元|Entraînement local · 1D",
     metrics:[["PINN RMSE",rms(ep),"Δ°C"],["FD RMSE",rms(ef),"Δ°C"],["PINN max abs(Δ)",peak,"Δ°C"],["Fo",fo],["PDE loss",loss],["最优轮次|Best epoch|最良エポック|Meilleure itération",epoch]],
     checks:[["PDE RMS · 23 × 23",Math.sqrt(off/529)],["FD RMSE · 4n",rms(es),"Δ°C"],["FD RMSE · 2m",rms(et),"Δ°C"],["FD RMSE · 6n × 8m",fine,"Δ°C"],["u(0,1), u(1,1) · max",Math.max(Math.abs(trial(w,0,1)),Math.abs(trial(w,1,1)))]],
     maps:fields.map((f,j)=>map(labels[j],"Δ°C",n,m+1,f,[v.L,v.days,"m","d"],{time:true,symmetric:j>2,range:j<3?[Math.min(0,...fields[0]),span]:null})),
     tables:[table("逐时误差|Error history|時間別誤差|Erreur temporelle",["t@d","PINN RMSE@Δ°C","FD RMSE@Δ°C"],evolution,[[0,1,2]]),
       table("末期温差|Final profile|最終温度差|Profil final",["x@m",...labels.map(a=>a+"@Δ°C")],last,[[0,1,2,3],[0,4,5]]),
       table("训练损失|Training loss|学習損失|Perte",["Adam","PDE MSE","Best"],history,[[0,1,2]]),
       table("种子复验|Seed replicates|初期値比較|Répétitions",["seed","Best epoch","PDE MSE","RMSE@Δ°C"],repeats),
       table("差分加密|FD refinement|差分細分化|Raffinement DF",["N","M","RMSE@Δ°C"],[[2*n,m,rms(ef)],[4*n,m,rms(es)],[2*n,2*m,rms(et)],[6*n,8*m,fine]]),
       table("网络权重|Weights|重み|Poids",["i","θ"],Array.from(w,(x,i)=>[i,x]))]};
 },["rd-verify","rd-thm"]);
})();

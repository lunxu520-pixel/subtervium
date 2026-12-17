"use strict";
(()=>{
 const G=GeoLab,{arr,check,sum}=Eng,{PI,sin,sinh,tanh}=Math;
 // u = 1-x + a y sin(πx) + F N. Laplacian and exact parameter gradient.
 function laplace(w,x,y,a,d,beta=0){
   const X=x*(1-x),Y=y*(1-y),F=X*Y,A=-2*(X+Y)+beta*X*(1-2*y),B=2*(1-2*x)*Y,D=2*(1-2*y)*X+beta*F;
   // Preserve the original multiplication order for archived homogeneous cases.
   let r=beta===0?A*w[0]-a*PI*PI*y*sin(PI*x):A*w[0]+a*(beta-PI*PI*y)*sin(PI*x);
   if(d)d[0]=A;
   for(let i=1;i<w.length;i+=4){
     const h=w[i],b=w[i+1],c=w[i+2],f=tanh(b*(x-.5)+c*(y-.5)+w[i+3]);
     const g=1-f*f,l=-2*f*g,m=-2*(g*g+f*l),P=B*b+D*c,Q=F*(b*b+c*c);
     const z=A*f+P*g+Q*l;
     r+=h*z;
     if(d){
       const t=A*g+P*l+Q*m;
       d[i]=z;d[i+1]=h*(t*(x-.5)+B*g+2*F*b*l);
       d[i+2]=h*(t*(y-.5)+D*g+2*F*c*l);d[i+3]=h*t;
     }
   }
   return r;
 }
 function pressure(w,x,y,a){
   let N=w[0],dx=0,dy=0;
   for(let i=1;i<w.length;i+=4){
     const f=tanh(w[i+1]*(x-.5)+w[i+2]*(y-.5)+w[i+3]);
     N+=w[i]*f;dx+=w[i]*(1-f*f)*w[i+1];dy+=w[i]*(1-f*f)*w[i+2];
   }
   const X=x*(1-x),Y=y*(1-y),s=sin(PI*x);
   return [1-x+a*y*s+X*Y*N,-1+a*y*PI*Math.cos(PI*x)+(1-2*x)*Y*N+X*Y*dx,a*s+X*(1-2*y)*N+X*Y*dy];
 }
 Object.assign(G,{laplace,pressure});
 G.add("darcy2d","二维储层 PINN|2D reservoir PINN|二次元貯留層 PINN|PINN de réservoir 2D",[
   ["L",500,1,5000,"m","正方形边长|Square side|一辺|Côté"],
   ["pe",18,1,80,"MPa","东侧压力|East pressure|東側圧力|Pression est"],
   ["dp",5,.1,25,"MPa","西东压差|Pressure drop|東西圧力差|Chute de pression"],
   ["a",.35,0,.8,"–","北界扰动|North perturbation|北境界の摂動|Perturbation nord"],
   ...G.models.thm.fields.filter(f=>["k","mu"].includes(f[0])),
   ["n",41,16,90,"int","验证网格|Evaluation grid|検証格子|Grille de contrôle"],
   ...G.models.pinn.fields.filter(f=>["width","points","epochs","seed","lr"].includes(f[0]))
 ],"x=X/L, y=Y/L, p=Pe+Δp·u, ∇²u=0, v=−k∇p/μ\nuθ=1−x+a y sin(πx)+x(1−x)y(1−y)Nθ, J=mean[(∇²uθ)²]\nu*=1−x+a sin(πx) sinh(πy)/sinh(π)\nFD: π → M acosh(2−cos(π/M)), M=2n",
 "稳态均质单相、无井。四边定压，网络项在边界严格为零。仅用方程残差训练单隐层 tanh，Adam 保留最低损失。独立用解析解及五点差分离散解核验，箭头为达西速度。低训练损失不保证收敛。|Steady homogeneous single phase, no wells. Hard Dirichlet boundaries. Single tanh layer trained on PDE residual alone, best Adam iterate. Analytic and five-point discrete references. Arrows show Darcy flux. Loss alone cannot establish convergence.|均質・単相・定常、坑井なし。全境界定圧。tanh 一層を残差のみで学習。解析解と五点差分で検証。矢印はダルシー流束。収束保証なし。|Monophasique homogène stationnaire sans puits. Pressions imposées. Une couche tanh, meilleur résidu Adam. Contrôle analytique et schéma à cinq points. Flèches de Darcy. Convergence non garantie.",
 ["Raissi, Perdikaris & Karniadakis (2019) · PINNs","https://doi.org/10.1016/j.jcp.2018.10.045"],runCase,["rd-verify","rd-thm"]);
 function runCase(v){
   const beta=Math.log(v.contrast??1),omega=Math.hypot(PI,beta/2);
   const physics=(w,x,y,a,d)=>laplace(w,x,y,a,d,beta);
   const {a,n,L,dp,pe}=v,{w,loss,epoch,history}=G.train(v,a,9,physics);

   const U=-v.k*G.constants.mD*dp*1e6*G.constants.day/(v.mu*.001*L);
   const fields=arr(6,()=>[]),vectors=[],line=[];
   const theta=M=>M*Math.acosh(Math.cosh(beta/(2*M))+1-Math.cos(PI/M));
   const points=G.grid(n,n,1,1).cells;
   for(const [x,y] of points){
     const [u,dx,dy]=pressure(w,x,y,a),p=pe+dp*u;
     const speed=U*Math.exp(beta*y);
     const ref=t=>pe+dp*(1-x+a*sin(PI*x)*Math.exp(beta*(1-y)/2)*sinh(t*y)/sinh(t));
     const exact=ref(omega),fd=ref(theta(2*n));
     [p,exact,fd,p-exact,physics(w,x,y,a),-speed*Math.hypot(dx,dy)].forEach((z,i)=>fields[i].push(z));
     vectors.push([speed*dx,speed*dy]);
     if(Math.floor(y*n)===Math.floor(n/2))line.push([x*L,p,exact,fd,p-exact,y*L]);
   }
   const rms=r=>Math.sqrt(sum(r.map(z=>z*z))/r.length);
   const err=M=>rms(points.map(([x,y],i)=>pe+dp*(1-x+a*sin(PI*x)*Math.exp(beta*(1-y)/2)*sinh(theta(M)*y)/sinh(theta(M)))-fields[1][i]));
   const all=fields.slice(0,3).flat(),range=[Math.min(...all),Math.max(...all)];
   const result={notice:"稳态均质储层 · 四边给定压力。箭头为达西流速方向。解析解和差分解仅用于验证。|Steady homogeneous reservoir, fixed boundary pressures. Darcy directions shown. Analytic and FD solutions for evaluation only.|定常・均質、境界圧指定。矢印は流束方向。解析解と差分解は検証専用。|Régime permanent homogène à pressions imposées. Directions de Darcy. Solutions de contrôle uniquement.",metrics:[["PINN RMSE",rms(fields[3]),"MPa"],["max abs Δp",Math.max(...fields[3].map(Math.abs)),"MPa"],["FD RMSE",err(2*n),"MPa"],["max ‖v‖",Math.max(...fields[5]),"m/d"]],
     checks:[["J₀",history[0][1]],["min J",loss],["Adam",epoch],["RMS ∇²u",rms(fields[4])],["FD RMSE · 4n",err(4*n),"MPa"]],
     maps:["PINN","解析解|Analytic|解析解|Analytique","FD","PINN − exact","∇²u","‖v‖"].map((s,i)=>G.map(s,i===5?"m/d":i===4?"–":"MPa",n,n,fields[i],[L,L,"m","m"],i<3?{range,vectors:i===0?vectors:null}:{symmetric:i<5})),
     tables:[G.table("中心附近横剖面|Near-centre profile|中央付近断面|Profil central",["X@m","PINN@MPa","Exact@MPa","FD@MPa","Δp@MPa","Y@m"],line,[[0,1,2,3],[0,4]]),
       G.table("训练损失|Training loss|学習損失|Perte",["Adam","J","min J"],history,[[0,1,2]]),
       G.table("权重|Weights|重み|Poids",["i","θ"],Array.from(w,(x,i)=>[i,x]))]};
   if(v.contrast!==undefined){
     result.notice="合成基准 · 切换 k 图层查看渗透率。R=1 退化为均质解。|Synthetic benchmark. Inspect the k layer. R=1 recovers the homogeneous case.|合成検証。k 層を表示。R=1 は均質。|Cas synthétique. Voir la carte k. R=1 donne le cas homogène.";
     result.maps[4].name="∇²u + βuᵧ";result.checks[3][0]="RMS (∇²u + βuᵧ)";
     result.maps.push(G.map("k","mD",n,n,points.map(([,y])=>v.k*Math.exp(beta*y)),[L,L,"m","m"]));
     result.tables.push(G.table("渗透率剖面|Permeability|浸透率|Perméabilité",["Y@m","k@mD"],arr(n+1,i=>[L*i/n,v.k*Math.exp(beta*i/n)]),[[0,1]]));
   }
   return result;
 }
})();

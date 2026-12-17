"use strict";
(()=>{
 const G=GeoLab;
 const base=G.models.darcy2d;
 G.add("layers","非均质储层 PINN|Heterogeneous PINN|不均質層 PINN|PINN hétérogène",[
   ["contrast",8,.05,20,"–","北南渗透率比 R|North/south k ratio|南北浸透率比 北/南|Rapport k nord/sud"],
   ...base.fields.map(f=>f[0]==="k"?["k",100,5,600,"mD","南界渗透率|South permeability|南端浸透率|Perméabilité sud"]:f)
 ],"β=ln R, k=k₀ exp(βy), ∇·(k∇u)=0 ⇒ ∇²u+βuᵧ=0\nu*=1−x+a sin(πx) exp[β(1−y)/2] sinh(ωy)/sinh(ω), ω²=π²+β²/4\nFD: ω → M acosh(cosh(β/2M)+1−cos(π/M)), M=2n\n"+base.formula.split("\n")[1].replace("∇²uθ","∇²uθ+β∂yuθ")+"\nx=X/L, y=Y/L, p=Pe+Δp·u, v=−k∇p/μ",
 "稳态单相无井，南北方向渗透率连续指数变化，四边由解析解定压。硬边界、单层 tanh、Adam 只训练除以 k 的方程残差。差分在面心取 k。解析解仅验证。未处理断层或不连续界面。|Steady single phase without wells. Smooth exponential k from south to north, analytic Dirichlet data. Hard boundaries, one tanh layer, Adam on the PDE divided by k. Face-centred FD. No faults or jumps.|定常単相、坑井なし。南北に指数変化する浸透率と固定境界圧。tanh 一層、k で割った残差を Adam で学習。面中心差分。不連続面なし。|Monophasique permanent sans puits. Perméabilité exponentielle continue du sud au nord. Pressions imposées, une couche tanh et Adam sur le résidu divisé par k. Différences aux faces. Sans faille ni saut.",
 base.ref,base.compute,base.links);
})();

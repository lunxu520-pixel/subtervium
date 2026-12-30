"use strict";
(()=>{
 const unit="m²/s",ref="解析解|Analytical|解析解|Analytique",ctrl="无 PDE|No PDE|PDE なし|Sans EDP";
 const hold="留出期|Holdout|評価期間|Test";
 const guide=globalThis.PhysicsGuide={
  label:"压力扩散反演|Pressure diffusion PINN|圧力拡散逆解析|Diffusion de pression",
  params:["合成真值 D|Synthetic D|合成真値 D|D synthétique","压力测点数|Pressure sensors|圧力計数|Capteurs","均匀噪声 ±|Uniform noise ±|一様雑音 ±|Bruit uniforme ±","方程权重 β|PDE weight β|方程式の重み β|Poids EDP β","训练步数|Training steps|学習ステップ数|Pas d’entraînement","随机种子|Seed|乱数シード|Graine"],
  integers:["sensors","epochs","seed"],
  metrics:[["反演 D|Inferred D|推定 D|D estimé",unit],["D 相对误差|D relative error|D 相対誤差|Erreur relative D","%"],["PINN 留出 RMSE|PINN test RMSE|PINN 評価 RMSE|RMSE test PINN","kPa"],["对照留出 RMSE|Control test RMSE|対照評価 RMSE|RMSE test témoin","kPa"]],
  x:["时间|Time|時間|Temps","d"],
  cols:[ref,"PINN",ctrl,"PINN RMSE","对照 RMSE|Control RMSE|対照 RMSE|RMSE témoin","PDE RMS"],
  views:[["中点超压|Midpoint overpressure|中央の過剰圧|Surpression au centre","kPa",1,2,3],["剖面误差|Profile RMSE|断面誤差|Erreur du profil","kPa",4,5],["方程残差|PDE residual|方程式残差|Résidu EDP","–",6]],
  eq:"ξ = x/L, τ = t/T, u = Δp/(10³ kPa), L = 100 m, T = 172800 s\nR = ∂τu − (DT/L²)∂ξξu = 0, u(0, τ) = u(1, τ) = 0\nu₀ = sin(πξ), λ = π²DT/L², u* = u₀ exp(−λτ)\nuθ = u₀ + 4τξ(1−ξ) Nθ(2(2ξ−1)²−1, 2τ−1)\nJ = MSE(uθ − uobs) + β mean(R²), D ∈ [0.0005, 0.03] m²/s",
  note:"合成一维均质压力扩散，初始超压峰值 1 MPa，两端定压。两组网络同初值、对称性及初边值，传感器等距采样 7 次，叠加均匀噪声。PINN 在全域 8×8 中点自动微分求残差并联合反演常数 D。对照仅拟合压力。单一正弦模态不能区分渗透率与储容，固定步数不保证收敛。|Synthetic homogeneous 1D diffusion, initial peak 1 MPa and fixed ends. Both networks share initialization, symmetry, initial and boundary conditions. Seven samples per evenly spaced sensor with uniform noise. The PINN differentiates at 8×8 full-domain midpoints and learns constant D. Control fits pressures alone. One sine mode cannot separate permeability and storage. Fixed steps do not ensure convergence.|合成一次元均質拡散。初期最大過剰圧 1 MPa、両端定圧。両モデルで初期値、境界値、対称性と初期重みを共有。等間隔の各点で一様雑音を含む 7 回の観測。PINN は全域 8×8 中点で自動微分し一定 D を同時推定。対照は圧力のみ。単一モードでは浸透率と貯留性を分離できず、収束保証なし。|Diffusion synthétique 1D homogène, pic initial de 1 MPa, bords fixes. Mêmes poids initiaux, symétrie et conditions imposées. Sept mesures par capteur équidistant avec bruit uniforme. Le PINN estime D constant par différentiation automatique sur 8×8 milieux du domaine. Le témoin ajuste la pression seule. Un mode ne sépare pas perméabilité et stockage. Convergence non garantie.",
  refs:[["Raissi, Perdikaris & Karniadakis (2019) · PINNs","https://doi.org/10.1016/j.jcp.2018.10.045"],["Heat equation · sine modes","https://math.libretexts.org/Courses/Mount_Royal_University/Mathematical_Methods/8%3A_Partial_Differential_Equations/8.2%3A_The_heat__equation"]]
 };
 const colors=["ink","link","good"];
 function plot(lines,low,high,xMax,unit,xUnit){
   const Y=y=>14+132*(high-y)/(high-low);
   const grid=[high,(high+low)/2,low].map(y=>`<path d="M50 ${Y(y)}h274" stroke="var(--line)"/><text x="45" y="${Y(y)+4}" text-anchor="end">${+y.toFixed(2)}</text>`).join("");
   return grid+`<text x="50" y="165">0</text><text x="187" y="165" text-anchor="middle">${xUnit}</text><text x="324" y="165" text-anchor="end">${xMax}</text>`+
    lines.map(([k,points])=>`<polyline points="${points.map(([x,y])=>[(50+274*x/xMax).toFixed(2),Y(y).toFixed(2)].join(",")).join(" ")}" stroke="var(--${colors[k]})" stroke-width="${k===0?3:2}" stroke-dasharray="${k===0?'3 4':k===2?'7 4':'none'}" fill="none"><title>${unit}</title></polyline>`).join("");
 }
 globalThis.drawPhysics=({q,r,t,n,tab,v})=>{
   const profile=t("超压剖面|Overpressure|過剰圧分布|Surpression"),loss=t("反演轨迹|Inversion path|推定履歴|Évolution de D");
   const names=[t(ref),"PINN",t(ctrl)],limit=Math.max(1,Math.ceil(Math.max(...r.curve.map(a=>a[4]),v.truth)*1000));
   const legend=names.map((a,j)=>`<span style="color:var(--${colors[j]})">${["···","━━","╌╌"][j]} ${a}</span>`).join("　");
   const values=r.frames.flatMap(f=>f.flatMap(a=>a.slice(0,3)));
   const lo=100*Math.floor(Math.min(...values)/100),hi=100*Math.ceil(Math.max(...values)/100);
   q("#rs-spatial").innerHTML=`<div class="dp-panel">
    <div class="rs-row"><strong>${t("合成验证|Synthetic benchmark|合成検証|Test synthétique")} · 2 → 6 → 6 → 1</strong><small id="pn-read"></small></div>
    <div class="dp-pair">
      <div><strong>${profile} / kPa</strong><svg id="pn-profile" viewBox="0 0 336 174" role="img" aria-label="${profile} / kPa"></svg></div>
      <div><strong>${loss} · D / 10⁻³ m²/s</strong><svg id="pn-loss" viewBox="0 0 336 174" role="img" aria-label="${loss}">${plot([[0,[[0,v.truth*1000],[v.epochs,v.truth*1000]]],[1,r.curve.map(a=>[a[0],a[4]*1000])]],0,limit,v.epochs,"D",t(guide.params[4]))}</svg></div>
    </div><div>${legend}</div>
    <p>${t("训练观测|Training observations|学習観測|Mesures d’entraînement")} · 0.16–1.12 d × ${r.observations.length}　${t(hold)} · 1.2–2 d × ${r.testN}</p>
    <small>${t("留出期只使用方程约束，无压力标签。误差按 39 个内点 × 17 个时刻对解析解计算。|Holdout uses the PDE without pressure labels. Errors against the exact solution cover 39 interior points × 17 times.|評価期間は圧力ラベルなしで方程式のみを使用。内点 39 × 時刻 17 で解析解と比較。|Test sans étiquettes de pression, avec EDP. Erreurs par rapport à la solution exacte sur 39 points intérieurs × 17 instants.")}</small>
    ${r.atBound?`<p role="alert">${t("D 已触及搜索边界|D reached its bound|D が探索限界に到達|D a atteint sa borne")}</p>`:""}
    ${r.outside?`<p role="alert">${t("PINN 超出物理范围的点数|PINN samples outside physical bounds|物理範囲外の PINN 点数|Points PINN hors limites physiques")} [0, 1000] kPa · ${r.outside}</p>`:""}
    </div>`;
   const a=r.analytical,fit=t("解析解最小二乘|Analytical least squares|解析解の最小二乗|Moindres carrés analytiques");
   const train=t("训练|Train|学習|Calage"),last=r.curve.at(-1);
   q("#rs-diagnostic").innerHTML=`<details id="pn-analytic" open><summary>${fit} · D = ${n(a.D,7)} m²/s</summary>
    <div class="rs-scroll">${tab(["RMSE / kPa",train,t(hold)],[[fit,a.trainRMSE,a.testRMSE],["PINN",last[2],r.metrics[2]],[t(ctrl),last[5],r.metrics[3]]])}</div>
    <p>${t("与所有观测相容的 D|D consistent with all measurements|全観測と整合する D|D compatible avec toutes les mesures")} · [${a.interval.map(d=>d.toFixed(8)).join(", ")}] m²/s</p>
    <strong>${a.consistent?t("PINN 估计在范围内|PINN estimate inside interval|PINN の推定値は範囲内|Estimation PINN dans cet intervalle"):t("PINN 估计在范围外|PINN estimate outside interval|PINN の推定値は範囲外|Estimation PINN hors intervalle")}</strong>
    <p>${t("解析基准直接拟合同一组压力，先扫描 257 个 D 再局部细化。区间由已知正弦解与每次测量的噪声上限求交，不能解释为统计置信区间。|Fit the known sine mode to the same measurements using 257 trial D values and local refinement. Intersecting the bounds from each measurement gives a feasibility interval, without a confidence level.|同じ観測に対し既知の正弦解を D の 257 点で走査後に局所探索。各観測の雑音限界から得た共通範囲であり、統計的信頼区間ではない。|Ajustement du mode sinusoïdal aux mêmes mesures sur 257 valeurs de D, puis raffinement local. Le recoupement des bornes du bruit donne un intervalle de faisabilité sans niveau de confiance.")}</p></details>
    <details id="pn-sensors"><summary>${t("合成压力观测|Synthetic pressure measurements|合成圧力観測|Pressions synthétiques")} · ${r.observations.length}</summary>
    <div class="rs-scroll">${tab(["x / m","t / d","Δp / kPa"],r.observations)}</div></details>
    <details><summary>Adam · ${t("训练记录|Training log|学習記録|Historique")} · D = ${n(r.metrics[0],6)} m²/s</summary>
    <div class="rs-scroll">${tab([t(guide.params[4]),"J","PINN / kPa","PDE RMS","D / m² s⁻¹",t(ctrl)+" / kPa"],r.curve)}</div></details>`;
   return {show(i){
     q("#pn-profile").innerHTML=plot([0,1,2].map(j=>[j,r.frames[i].map((a,k)=>[r.x_m[k],a[j]])]),lo,hi,100,"kPa","x / m");
     q("#pn-read").textContent=`${n(r.rows[i][0],2)} d · PINN RMSE ${n(r.rows[i][4],2)} kPa${i>=24?" · "+t(hold):""}`;
   },stop(){}};
 };
})();

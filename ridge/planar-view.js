"use strict";
(()=>{
 const unit="m²/s",ref="解析解|Analytical|解析解|Analytique",ctrl="无 PDE|No PDE|PDE なし|Sans EDP";
 const hold="留出期|Holdout|評価期間|Test";
 const guide=globalThis.PlanarGuide={
  label:"二维压力 PINN|2D pressure PINN|2D 圧力 PINN|PINN de pression 2D",
  params:["合成真值 D|Synthetic D|合成真値 D|D synthétique","每轴测点数|Sensors per axis|各軸の測点数|Capteurs par axe","均匀噪声 ±|Uniform noise ±|一様雑音 ±|Bruit uniforme ±","方程权重 β|PDE weight β|方程式の重み β|Poids EDP β","训练步数|Training steps|学習ステップ数|Pas d’entraînement","随机种子|Seed|乱数シード|Graine"],
  integers:["sensors","epochs","seed"],
  metrics:[["反演 D|Inferred D|推定 D|D estimé",unit],["D 相对误差|D relative error|D 相対誤差|Erreur relative D","%"],["PINN 留出 RMSE|PINN test RMSE|PINN 評価 RMSE|RMSE test PINN","kPa"],["对照留出 RMSE|Control test RMSE|対照評価 RMSE|RMSE test témoin","kPa"]],
  x:["时间|Time|時間|Temps","d"],
  cols:[ref,"PINN",ctrl,"PINN RMSE","对照 RMSE|Control RMSE|対照 RMSE|RMSE témoin","PDE RMS"],
  views:[["中点超压|Midpoint overpressure|中央の過剰圧|Surpression au centre","kPa",1,2,3],["内点误差|Interior RMSE|内点誤差|RMSE intérieure","kPa",4,5],["方程残差|PDE residual|方程式残差|Résidu EDP","–",6]],
  eq:"ξ = x/L, η = y/W, τ = t/T, u = Δp/(10³ kPa), L = 120 m, W = 80 m, T = 172800 s\nR = ∂τu − DT (∂ξξu/L² + ∂ηηu/W²) = 0 · u(∂Ω, τ) = 0\nu* = Σ aₘₙ sin(mπξ) sin(nπη) exp[−π²DTτ(m²/L² + n²/W²)]\na₁₁ = 1, a₂₁ = 0.12, a₁₂ = 0.075\nuθ = u*(ξ, η, 0) + τ sin(πξ) sin(πη) Nθ(2ξ−1, 2η−1, 2τ−1)\nJ = MSE(uθ − uobs) + β mean(R²), D ∈ [0.0005, 0.02] m²/s",
  note:"二维均质、各向同性合成介质，无源，四边定压。两网络共享初始权重，严格满足三模态初值及零超压边界。各测点等时采样六次，叠加有界均匀噪声。PINN 在整个时空域 5×5×6 个中点自动微分计算残差，联合估计常数 D。对照仅拟合压力。固定步数不保证收敛。无法分别确定渗透率与储容。|Synthetic homogeneous isotropic 2D medium without sources. Both networks share initialization and enforce the same three-mode initial state and zero overpressure along all edges. Each sensor has six equally spaced measurements with bounded uniform noise. The PINN uses automatic differentiation at 5×5×6 space-time midpoints to jointly estimate constant D. The control fits pressure only. A fixed step count does not guarantee convergence. Permeability and storage cannot be identified separately.|合成の均質等方二次元媒質、源なし。両ネットは同じ初期重みを用い、三つの初期モードと全辺の過剰圧ゼロを厳密に満たす。各測点で等間隔に6回観測し、有界一様雑音を付加。PINN は全時空間 5×5×6 中点で自動微分し、一定の D を同時推定。対照は圧力のみ。収束保証なし。浸透率と貯留性は分離できない。|Milieu 2D synthétique homogène et isotrope sans source. Les deux réseaux partagent les poids initiaux et imposent trois modes à l’origine et une surpression nulle sur les bords. Six mesures régulières par capteur avec bruit uniforme borné. Le PINN estime D constant par différentiation automatique sur 5×5×6 milieux spatio-temporels. Le témoin ajuste les pressions seules. Convergence non garantie. Perméabilité et stockage ne sont pas séparables.",
  refs:[["Raissi, Perdikaris & Karniadakis (2019) · PINNs","https://doi.org/10.1016/j.jcp.2018.10.045"],["2D diffusion · Dirichlet modes","https://terpconnect.umd.edu/~petersd/464/heat2d1.pdf"]]
 };
 const colors=["ink","link","good"];
 function plot(lines,low,high,xMax,unit,xUnit){
   const Y=y=>14+132*(high-y)/(high-low);
   const grid=[high,(high+low)/2,low].map(y=>`<path d="M50 ${Y(y)}h274" stroke="var(--line)"/><text x="45" y="${Y(y)+4}" text-anchor="end">${+y.toFixed(2)}</text>`).join("");
   return grid+`<text x="50" y="165">0</text><text x="187" y="165" text-anchor="middle">${xUnit}</text><text x="324" y="165" text-anchor="end">${xMax}</text>`+
    lines.map(([k,points])=>`<polyline points="${points.map(([x,y])=>[(50+274*x/xMax).toFixed(2),Y(y).toFixed(2)].join(",")).join(" ")}" stroke="var(--${colors[k]})" stroke-width="${k===0?3:2}" stroke-dasharray="${k===0?'3 4':k===2?'7 4':'none'}" fill="none"><title>${unit}</title></polyline>`).join("");
 }
 globalThis.drawPlanar=({q,r,t,n,tab,v})=>{
   const profile=t("超压场|Overpressure|過剰圧分布|Surpression"),loss=t("反演轨迹|Inversion path|推定履歴|Évolution de D");
   const limit=Math.max(1,Math.ceil(Math.max(...r.curve.map(a=>a[4]),v.truth)*1000));
   const values=r.frames.flat(),pressure=values.flatMap(a=>a.slice(0,3));
   const lo=Math.min(...pressure),hi=Math.max(...pressure);
   const fields={pinn:["PINN · "+profile,1],exact:[t(ref),0],control:[t(ctrl),2],
     error:["PINN − "+t(ref),-1],residual:[t(guide.views[2][0]),3]};
   const {nx,ny,length_m:L,width_m:W}=r.constants;
   const sense=t("传感器|Sensors|センサー|Capteurs"),probe=t("网格节点|Grid node|格子点|Nœud");
   let idx=(nx*ny-1)/2,frame=0;
   const X=x=>36+300*x/L,Y=y=>216-200*y/W;
   const markers=r.observations.filter((_,i)=>i%6===0).map(([x,y])=>`<circle cx="${X(x)}" cy="${Y(y)}" r="3.3" stroke="#18273b" fill="white"/>`).join("");
   const axes=[0,.25,.5,.75,1].map(z=>`<text x="${X(z*L)}" y="232" text-anchor="middle">${L*z}</text><text x="29" y="${Y(z*W)+4}" text-anchor="end">${W*z}</text>`).join("");
   q("#rs-spatial").innerHTML=`<div class="dp-panel">
    <div class="rs-row"><select id="pl-field" aria-label="${profile}">${Object.entries(fields).map(([k,[s]])=>`<option value="${k}">${s}</option>`).join("")}</select>
      <strong id="pl-read"></strong></div>
    <div class="dp-pair">
      <div><svg id="pl-map" viewBox="0 0 358 302" role="img" aria-label="${profile}"></svg>
      <label>${probe} <input type="range" id="pl-node" min="0" max="${nx*ny-1}" value="${idx}" style="width:60%;vertical-align:middle"></label>
      <div id="pl-probe" style="font-family:var(--mono)" aria-live="polite"></div></div>
      <div><strong>${loss} · D / 10⁻³ m²/s</strong><svg id="pl-loss" viewBox="0 0 336 174" role="img" aria-label="${loss}">${plot([[0,[[0,v.truth*1000],[v.epochs,v.truth*1000]]],[1,r.curve.map(a=>[a[0],a[4]*1000])]],0,limit,v.epochs,"D",t(guide.params[4]))}</svg>
      <div>··· ${t(guide.params[0])}　<span style="color:var(--link)">━━ PINN</span></div>
      <p>○ ${sense} · ${v.sensors}×${v.sensors} · 0.18–1.08 d × 6<br>${t(hold)} · 1.2–2 d × ${r.testN}</p>
      <small>${t("留出期只用方程约束，不提供压力标签。误差对照解析解，统计 23×15 个内点和 9 个时刻。|No pressure labels during holdout. The PDE still applies. Errors use the exact solution at 23×15 interior nodes and nine times.|評価期間は方程式のみで圧力ラベルなし。内点 23×15、9 時刻で解析解と比較。|Test sans mesures de pression, avec EDP. Comparaison à la solution exacte en 23×15 points intérieurs à neuf instants.")}</small>
      </div>
    </div>
    ${r.atBound?`<p role="alert">${t("D 已触及搜索边界|D reached its bound|D が探索限界に到達|D a atteint sa borne")}</p>`:""}
    ${r.outside?`<p role="alert">${t("PINN 超出物理范围的点数|PINN samples outside physical bounds|物理範囲外の PINN 点数|Points PINN hors limites physiques")} [0, 1390] kPa · ${r.outside}</p>`:""}
    </div>`;
   const a=r.analytical,fit=t("解析解最小二乘|Analytical least squares|解析解の最小二乗|Moindres carrés analytiques");
   const train=t("训练|Train|学習|Calage"),last=r.curve.at(-1);
   q("#rs-diagnostic").innerHTML=`<details id="pl-analytic" open><summary>${fit} · D = ${n(a.D,7)} m²/s</summary>
    <div class="rs-scroll">${tab(["RMSE / kPa",train,t(hold)],[[fit,a.trainRMSE,a.testRMSE],["PINN",last[2],r.metrics[2]],[t(ctrl),last[5],r.metrics[3]]])}</div>
    <p>${t("与所有观测相容的 D|D consistent with all measurements|全観測と整合する D|D compatible avec toutes les mesures")} · [${a.interval.map(d=>d.toFixed(8)).join(", ")}] m²/s</p>
    <strong>${a.consistent?t("PINN 估计在范围内|PINN estimate inside interval|PINN の推定値は範囲内|Estimation PINN dans cet intervalle"):t("PINN 估计在范围外|PINN estimate outside interval|PINN の推定値は範囲外|Estimation PINN hors intervalle")}</strong>
    <p>${t("解析基准直接拟合同一组压力，先扫描 257 个 D 再局部细化。区间由已知三模态解与每次测量的噪声上限求交，不能解释为统计置信区间。|Fit the known three-mode solution to the same measurements using 257 trial D values and local refinement. Intersecting the bounds from each measurement gives a feasibility interval, without a confidence level.|同じ観測に対し既知の三モード解を D の 257 点で走査後に局所探索。各観測の雑音限界から得た共通範囲であり、統計的信頼区間ではない。|Ajustement des trois modes aux mêmes mesures sur 257 valeurs de D, puis raffinement local. Le recoupement des bornes du bruit donne un intervalle de faisabilité sans niveau de confiance.")}</p></details>
    <details id="pl-sensors"><summary>${t("合成压力观测|Synthetic pressure measurements|合成圧力観測|Pressions synthétiques")} · ${r.observations.length}</summary>
    <div class="rs-scroll">${tab(["x / m","y / m","t / d","Δp / kPa"],r.observations)}</div></details>
    <details><summary>Adam · ${t("训练记录|Training log|学習記録|Historique")} · D = ${n(r.metrics[0],6)} m²/s</summary>
    <div class="rs-scroll">${tab([t(guide.params[4]),"J","PINN / kPa","PDE RMS","D / m² s⁻¹",t(ctrl)+" / kPa"],r.curve)}</div></details>`;
   const field=q("#pl-field"),map=q("#pl-map"),slider=q("#pl-node");
   const at=(k,d)=>k===-1?d[1]-d[0]:d[k];
   const spans={};
   for(const k of [-1,3])spans[k]=Math.max(1e-10,...values.map(d=>Math.abs(at(k,d))));
   function highlight(){
     const k=fields[field.value][1],x=r.x_m[idx%nx],y=r.y_m[Math.floor(idx/nx)];
     q("#pl-mark").setAttribute("transform",`translate(${X(x)} ${Y(y)})`);
     q("#pl-probe").textContent=`(${x}, ${y}) m · ${n(at(k,r.frames[frame][idx]),6)} ${k===3?"":"kPa"}`;
     slider.value=idx;
   }
   function show(i){
     frame=i;
     const [name,k]=fields[field.value],unit=k===3?"":"kPa";
     const max=spans[k]||hi,min=spans[k]?-max:lo;
     function color(x){
       if(spans[k])return `hsl(${x<0?215:24} 75% ${96-57*Math.abs(x)/max}%)`;
       const z=(x-min)/(max-min);
       return `hsl(${221-56*z} 77% ${21+45*z}%)`;
     }
     const cells=r.frames[i].map((d,j)=>{
       const x=r.x_m[j%nx],y=r.y_m[Math.floor(j/nx)],v=at(k,d);
       const left=Math.max(36,X(x)-6.25),top=Math.max(16,Y(y)-6.25);
       return `<rect data-cell="${j}" x="${left}" y="${top}" width="${Math.min(336,X(x)+6.25)-left}" height="${Math.min(216,Y(y)+6.25)-top}" fill="${color(v)}"><title>${x}, ${y} m · ${n(v,6)} ${unit}</title></rect>`;
     }).join("");
     const key=Array.from({length:100},(_,j)=>`<rect x="${36+3*j}" y="259" width="3" height="9" fill="${color(min+(max-min)*j/99)}"/>`).join("");
     map.setAttribute("aria-label",name+" "+unit);
     map.innerHTML=`<g shape-rendering="crispEdges" style="cursor:crosshair">${cells}</g>${axes}
       <g pointer-events="none">${markers}<g id="pl-mark"><circle r="7" stroke="white" stroke-width="4" fill="none"/><circle r="7" stroke="#101b31" stroke-width="1.5" fill="none"/></g></g>
       <text x="36" y="11">y / m</text><text x="186" y="249" text-anchor="middle">x / m</text>${key}
       <text x="36" y="286">${n(min,4)}</text><text x="186" y="286" text-anchor="middle">${k===3?"R":unit}</text><text x="336" y="286" text-anchor="end">${n(max,4)}</text>`;
     q("#pl-read").textContent=`${r.rows[i][0]} d · RMSE ${n(r.rows[i][4],4)} kPa${r.rows[i][0]>=r.constants.testStart_d?" · "+t(hold):""}`;
     highlight();
   }
   field.onchange=()=>show(frame);
   slider.oninput=()=>{idx=+slider.value;highlight()};
   map.onclick=e=>{const a=e.target.closest("[data-cell]");if(a){idx=+a.dataset.cell;highlight()}};
   return {show,stop(){map.onclick=field.onchange=slider.oninput=null}};
 };
})();

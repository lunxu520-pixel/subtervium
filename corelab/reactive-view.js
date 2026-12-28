"use strict";
(()=>{
 const units="mol/m³",H="H₂",C="CH₄";
 const recovery="氢回收率|H₂ recovery|水素回収率|Récupération H₂",pass="无反应对照|Passive control|無反応対照|Témoin sans réaction";
 const loss="反应消耗|Reacted|反応消費|Consommé",stock="氢库存|H₂ in place|水素残量|Stock H₂";
 const inj="注入|Injected|圧入|Injecté",out="回收|Recovered|回収|Récupéré",cap="固定 CO₂ 容量|Fixed CO₂ capacity|固定 CO₂ 容量|Capacité fixe CO₂";
 const phases=[inj,"静置|Hold|静置|Repos",out];
 globalThis.ReactiveGuide={
   label:"储氢反应输运|Reactive H₂|水素反応輸送|Transport réactif",
   params:["孔隙流速|Pore velocity|間隙流速|Vitesse interstitielle","弥散系数 D|Dispersion D|分散係数 D|Dispersion D","注入水中 H₂|Inlet H₂|圧入水中 H₂|H₂ entrant",cap,
    "表观反应常数 k|Apparent rate k|見かけ速度 k|Constante apparente k","静置|Hold time|静置期間|Repos","循环次数|Cycles|サイクル数|Cycles","网格数|Cells|セル数|Mailles"],
   integers:["turns","cells"],
   x:["时间|Time|時間|Temps","d"],
   metrics:[[recovery,"%"],[pass,"%"],[loss,"%"],["累计生成 CH₄|CH₄ formed|累計 CH₄ 生成量|CH₄ formé","mol"]],
   cols:[inj,out,pass,loss,stock,"远端流出|Far end loss|遠端流出|Sortie distale","CH₄ ↗","CH₄",cap,H,C,pass],
   views:[["氢回收量|H₂ recovered|水素回収量|H₂ récupéré","mol",2,3],["氢收支|H₂ balance|水素収支|Bilan H₂","mol",1,2,4,5,6],["碳收支|Carbon balance|炭素収支|Bilan carbone","mol",7,8,9],["近端溶解浓度|Near-end solutes|入口側溶存濃度|Concentration en tête",units,10,11,12]],
   eq:"4 H₂ + CO₂ → CH₄ + 2 H₂O · R = k H/4 (B > 0)\n∂ₜH + ∂ₓ(uH − D ∂ₓH) = −4R · ∂ₜB = −R\n∂ₜM + ∂ₓ(uM − D ∂ₓM) = R · (H, B, M)₀ = (0, B₀, 0)\nL = 100 m · A = 1 m² · φ = 0.18 · Δt (|u|/Δx + 2D/Δx²) ≤ 0.8",
   note:"合成含水层，H 和 M 为溶解氢与甲烷，B 为按孔隙水体积计的固定碳容量。60 天含氢水正注、封闭静置、60 天无氢水反驱。入口给定总通量，出口零弥散通量。单元迎风、中心弥散、反应半步指数积分并受 B 限制。对照示踪剂不反应。回收率只计反驱近端采出。粗网格有数值弥散。表观 k 为情景假设，未模拟气相、微生物生长、相平衡或压力反馈，无法外推气库总损耗。|Synthetic aqueous slice. Dissolved H₂ and CH₄ with immobile carbon capacity B per pore volume. Inject for 60 d, seal, then flush in reverse with clean water for 60 d. Prescribed inlet flux and zero dispersive outlet flux. Upwind advection, centered dispersion and exponential reaction half-steps capped by B. Passive tracer control. Only reverse near-end output counts as recovery. Coarse grids smear fronts. Assumed k, no free gas, microbial growth, phase equilibrium or pressure coupling. Cannot infer site losses.|合成帯水層。溶存水素とメタン、固定炭素容量 B。60 日圧入、閉鎖静置、60 日清水逆送。入口は流束指定、出口は分散流束ゼロ。風上移流、中心分散、容量制限付き指数反応半ステップ。逆送回収を無反応条件と比較。数値分散あり。k は仮定。気相、微生物増殖、相平衡、圧力を無視。実貯蔵損失には適用不可。|Coupe aqueuse simulée avec H₂ et CH₄ dissous et capacité fixe B par volume de pores. Injection 60 j, fermeture puis chasse inverse à l’eau claire 60 j. Flux imposé en entrée, sortie sans flux dispersif. Advection amont, dispersion centrée et demi-pas exponentiels limités par B. Seul le retour en tête compte. Témoin passif. Dispersion numérique et k supposé. Sans gaz libre, croissance microbienne, équilibre de phase ni pression. Aucune prévision de pertes du site.",
   refs:[["Underground methanation · 2024","https://doi.org/10.1007/s11242-024-02129-1"],["Finite volume methods","https://www.clawpack.org/fvmhp_materials/"]]
 };
 globalThis.drawReactive=({q,r,v,t,n,step,read,tab})=>{
   const title=t("孔隙水浓度剖面|Pore-water profile|間隙水プロファイル|Profil de concentration");
   q("#rs-spatial").innerHTML=`<div class="dp-panel"><div class="rs-row"><b>${title}</b>
   <select id="rx-field" aria-label="${title}"><option value="h">H₂</option><option value="c">${t(cap)}</option><option value="m">CH₄</option></select></div>
   <svg id="rx-profile" viewBox="0 0 520 156" role="img" aria-label="${title}"></svg>
   <div id="rx-read"></div><div class="dp-cycles">${phases.map((p,j)=>`<button type="button" data-phase="${j}">${t(p)} · ${j===1?v.pause:60} d</button>`).join("")}</div></div>`;
   q("#rs-diagnostic").innerHTML=`<details open><summary>${t("逐轮氢收支|H₂ per cycle|サイクル別水素収支|Bilan par cycle")} · mol</summary><div class="rs-scroll">${tab(["#",t(inj),t(out),t(loss),t(stock)],r.history)}</div>
   <small>max |ε| · H₂ ${n(r.audit.maxH)} mol · C ${n(r.audit.maxC)} mol · Δx ${n(r.dx)} m · ${r.steps} ${t("步|steps|ステップ|pas")}</small></details>`;
   const field=q("#rx-field");
   const show=i=>{
     const frame=r.frames[i],key=field.value,a=frame[key];
     const max=key==="h"?v.inlet:key==="c"?v.capacity||1:v.inlet*.25;
     const path=(arr,color,dashed=false)=>`<polyline points="${arr.map((y,j)=>[42+460*(j+.5)/a.length,115-95*y/max].join(",")).join(" ")}" stroke="var(--${color})" fill="none" stroke-width="2" ${dashed?'stroke-dasharray="4 3"':""}/>`;
     q("#rx-profile").innerHTML=`<path d="M42 18V115H502" stroke="var(--line)" fill="none"/><text x="4" y="11">mol/m³</text>
     <text x="37" y="25" text-anchor="end">${n(max,3)}</text><text x="34" y="118" text-anchor="end">0</text>
     <text x="42" y="146">0 m</text><text x="502" y="146" text-anchor="end">100 m</text>
     ${a.map((y,j)=>`<rect x="${42+460*j/a.length}" y="119" height="10" width="${460/a.length+.1}" fill="var(--link)" opacity="${.06+.94*y/max}"><title>${n((j+.5)*r.dx)} m · ${n(y)} mol/m³</title></rect>`).join("")}
     ${path(a,"link")}${key==="h"?path(frame.z,"good",true):""}`;
     q("#rx-read").textContent=frame.cycle+" / "+v.turns+" · "+t(phases[frame.stage])+" · "+n(r.rows[i][0])+" d · max "+n(Math.max(...a))+" mol/m³"+(key==="h"?"　┄ "+t(pass):"");
     for(const b of q(".dp-cycles").children)b.setAttribute("aria-pressed",String(+b.dataset.phase===frame.stage));
   };
   field.onchange=()=>show(+step.value);
   q(".dp-cycles").onclick=e=>{const j=e.target.dataset.phase;if(j!=null){step.value=(r.frames[+step.value].cycle-1)*60+(+j+1)*20;read()}};
   return {show,stop(){}};
 };
})();

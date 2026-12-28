"use strict";
(()=>{
 const mixed="混合出口温度|Mixed outlet|混合出口温度|Température mélangée";
 const drop="压降|Pressure drop|圧力損失|Perte de charge";
 const fraction="A 流量占比|Flow share A|A の流量比|Part du débit A";
 const heat="累计取热|Heat extracted|累積採熱量|Chaleur extraite";
 const power="取热功率|Thermal power|採熱出力|Puissance thermique";
 const time="时间|Time|時間|Temps";
 const ctrl="无热开度反馈|No thermal opening|熱開口なし|Sans ouverture thermique";
 const guide=globalThis.ThermalGuide={
   label:"双裂缝地热|Geothermal THM|二亀裂地熱|Géothermie THM",
   params:[
     "总注入流量 Q|Total injection Q|総圧入量 Q|Débit injecté Q",
     "裂缝长度 L|Fracture length L|亀裂長 L|Longueur L",
     "初始开度偏差 ±δ|Aperture offset ±δ|初期開口差 ±δ|Écart initial ±δ",
     "法向刚度 Kₙ|Normal stiffness Kₙ|垂直剛性 Kₙ|Raideur normale Kₙ",
     "热约束率 η|Thermal restraint η|熱拘束率 η|Contrainte thermique η",
     "注入温度 Tᵢ|Inlet Tᵢ|圧入温度 Tᵢ|Température injectée Tᵢ",
     "运行时长|Duration|運転期間|Durée",
     "每条裂缝网格数|Cells per path|亀裂別格子数|Mailles par fracture"
   ],
   integers:["cells"],metrics:[[mixed,"°C"],[drop,"MPa"],[fraction,"%"],[heat,"GWh"]],
   x:[time,"yr"],cols:[mixed,drop,fraction,power,heat,
     "A 出口|Outlet A|A 出口|Sortie A","B 出口|Outlet B|B 出口|Sortie B","A 流量|Flow A|A 流量|Débit A","B 流量|Flow B|B 流量|Débit B",ctrl,ctrl,ctrl,ctrl,ctrl],
   views:[[mixed,"°C",1,10],[drop,"MPa",2,11],[fraction,"%",3,12],[power,"MW",4,13],[heat,"GWh",5,14],
     ["分支出口温度|Branch outlets|分岐出口温度|Températures de sortie","°C",6,7],
     ["分支流量|Flow split|分岐流量|Débits des branches","L/s",8,9]],
   eq:"Q = Qₐ + Qᵦ · Δpₐ = Δpᵦ · p(L) = 15 MPa · b₀ = 280(1 ± δ) µm\n"+
     "∂ₓp = −12 μ Qⱼ/(W b³) · b = b₀ + (p − p(L) + S)/Kₙ\n"+
     "S = η E α (180 °C − ⟨Tᵣ⟩₀₋₅ₘ)/(1 − ν) · η, δ ∈ [0, 0.30]\n"+
     "Cᵣ ∂ₜTᵣ = k ∂²Tᵣ/∂z² · Tᵣ(0) = T𝒻 · (∂Tᵣ/∂z)₆₀ₘ = 0\n"+
     "ρ cₚ [b₀ ∂ₜT𝒻 + (Qⱼ/W) ∂ₓT𝒻] = 2 k (∂Tᵣ/∂z)₀\n"+
     "P = ρ cₚ Σ Qⱼ (Tⱼ(L) − Tᵢ) · W = 120 m · μ = 0.4 mPa·s\n"+
     "ρ = 980 kg/m³ · cₚ = 4180 J/(kg·K) · Cᵣ = 2.4 MJ/(m³·K) · k = 2.8 W/(m·K)\n"+
     "E = 30 GPa · α = 9 × 10⁻⁶ K⁻¹ · ν = 0.25 · Δtₙ = tₘₐₓ (2n−1)/240²",
   note:[
     "两条平行裂缝共用注采端。初温 180 °C，入口定温，岩壁沿法向 z 导热，外边界绝热。近壁 5 m 冷却引起法向应力释放 S。局部线性弹簧给出水力开度 b，开度影响压降和分流。对照只关闭热开度反馈，保留水压开度变化。每步隐式迎风有限体积、每侧 24 层渐密网格，按单元积分立方律，割线与二分求等压降。流体储热按初始开度，忽略渗漏、重力、裂缝间热干扰和机械功。光滑板层流假设。合成降阶模型，无三维弹性或破裂求解。仅供教学，禁用于工程安全决策。",
     "Two parallel fractures share both endpoints. Initial temperature 180 °C, fixed inlet temperature. Heat diffuses normal to both walls (z), insulated outside. Cooling over 5 m gives normal stress relief S. A local spring changes hydraulic aperture b and redistributes flow. The control retains pressure opening with η = 0. Implicit upwind volumes, 24 graded wall cells per side, integrated cubic law and secant with bisection for equal pressure losses. Smooth laminar slots, fluid heat storage at initial aperture. No leakoff, gravity, thermal interference, mechanical work, 3D elasticity or rupture. Synthetic teaching model. No safety decisions.",
     "両端を共有する平行な二亀裂。初温 180 °C、入口温度一定。岩壁は法線 z 方向に熱伝導し外端断熱。壁面から 5 m の平均冷却で垂直応力が S だけ緩和し、局所ばねによる水理開口幅 b が分流を変える。対照は η = 0 で水圧効果を維持。陰的風上有限体積、片側 24 層の不等間隔格子、三乗則の積分と割線・二分法で圧損を一致させる。平滑層流、流体蓄熱は初期幅。漏れ、重力、亀裂間の熱干渉、力学的仕事、三次元弾性と破壊は未考慮。合成教材。安全判断には使用不可。",
     "Deux fractures parallèles à extrémités communes. Température initiale de 180 °C, entrée isotherme. Conduction normale z dans les deux parois, isolées au fond. Le refroidissement moyen sur 5 m relâche la contrainte normale de S. Un ressort local relie ouverture hydraulique b et répartition du débit. Le témoin η = 0 conserve l’effet de pression. Volumes finis amont implicites, 24 couches graduées par paroi, loi cubique intégrée et méthode de la sécante avec dichotomie pour égaliser les pertes. Écoulement laminaire lisse, stockage fluide à ouverture initiale. Sans fuite, gravité, interaction thermique, travail mécanique, élasticité 3D ni rupture. Exercice synthétique. Usage de sécurité exclu."
   ].join("|"),
   standard:[
     "对称算例 δ = 0、运行 1 年、其余默认。两缝各占 50%，半无限岩壁解析出口温度约 176.53 °C。网格与时间步会影响误差。",
     "Check with δ = 0, one year, other defaults. Each path takes 50%. A semi-infinite wall gives 176.53 °C at the outlet. Grid and time resolution affect error.",
     "δ = 0、1 年、他は既定値の検証例。流量は各 50%。半無限壁の解析解で出口約 176.53 °C。格子と時間刻みで誤差が変わる。",
     "Cas symétrique à un an, δ = 0, autres réglages par défaut. Partage 50/50. Solution analytique à paroi semi-infinie de 176,53 °C en sortie. L’erreur dépend des pas de temps et d’espace."
   ].join("|"),
   refs:[["Cubic law · 1980","https://doi.org/10.1029/WR016i006p01016"],
     ["Single fracture · heat transport","https://doi.org/10.1186/s40517-020-00172-x"],
     ["Heat extraction & aperture","https://www.sciencedirect.com/science/article/pii/S0375650508000370"],
     ["Thermal destressing","https://www.sciencedirect.com/science/article/pii/S0960148122017426"]]
 };
 globalThis.drawThermal=({q,r,v,n,t,tab})=>{
   const title=t("裂缝沿程分布|Along each fracture|亀裂内の分布|Profils par fracture");
   const position=t("距入口|From inlet|入口から|Depuis l’entrée");
   const fields={
     T:["流体温度|Fluid temperature|流体温度|Température","°C"],
     p:["绝对压力|Absolute pressure|絶対圧|Pression absolue","MPa"],
     b:["水力开度|Hydraulic aperture|水理開口幅|Ouverture hydraulique","µm"],
     stress:["热应力释放量|Thermal stress relief|熱応力緩和|Relaxation thermique","MPa"]
   };
   const limits={};
   for(const key of Object.keys(fields)){
     let min=Infinity,max=-Infinity;
     for(const frame of r.frames)for(const path of frame)for(const value of path[key]){
       min=Math.min(min,value);max=Math.max(max,value);
     }
     limits[key]=key==="T"?[v.inlet,r.constants.initial_C]:[min,max];
   }
   const cell=(x,i)=>`<span>${x} · ${n(r.x_m[i],5)} m</span>`;
   q("#rs-spatial").innerHTML=`<div class="dp-panel">
     <div class="rs-row"><strong>${title}</strong><b id="tm-now"></b>
      <select id="tm-field" aria-label="${title}" style="width:auto;max-width:100%">${Object.entries(fields).map(([key,[label,u]])=>`<option value="${key}">${t(label)} / ${u}</option>`).join("")}</select></div>
     <svg id="tm-profiles" viewBox="0 0 436 117" role="img" aria-label="${title}" style="cursor:crosshair;max-width:720px;margin:auto"></svg>
     <input type="range" min="0" max="${v.cells-1}" value="${Math.floor(v.cells/2)}" id="tm-cell" aria-label="${position}" style="width:100%">
     <div id="tm-read" class="rs-row"></div>
    </div>`;
   const audit=t("求解与能量校验|Solver & energy check|求解と熱収支|Solveur et bilan");
   const loss=t("储热减少|Heat loss|蓄熱減少|Chaleur perdue");
   q("#rs-diagnostic").innerHTML=`<details id="tm-audit"><summary>${audit} · ${r.steps} × ${v.cells} × ${r.nz}</summary>
     <p>max |Δpₐ − Δpᵦ| = ${n(r.audit.maxMismatch_MPa)} MPa · max Re = ${n(r.audit.maxRe)} · Re = 2ρQⱼ/(Wμ)</p>
     <div class="rs-scroll">${tab(["",loss+" / GWh",t(heat)+" / GWh","|ΔE|/E"],
      [r.audit,r.controlAudit].flatMap((a,j)=>a.energy.map(({loss_GWh,extracted_GWh,relative},i)=>[(j?"η = 0 · ":"")+"AB"[i],loss_GWh,extracted_GWh,relative])))}</div></details>`;
   const svg=q("#tm-profiles"),field=q("#tm-field"),slider=q("#tm-cell");
   let frame=0;
   const color=f=>`hsl(${219-50*f} 66% ${24+45*f}%)`;
   function display(){
     const key=field.value,[lo,hi]=limits[key],unit=fields[key][1];
     const data=r.frames[frame],j=Number(slider.value),dx=380/v.cells;
     const read=data.map((path,i)=>`<b>${"AB"[i]} · ${n(path[key][j],6)} ${unit}</b>`).join("");
     q("#tm-read").innerHTML=cell(position,j)+read;
     q("#tm-now").textContent=n(r.rows[frame][0],4)+" yr";
     const bands=data.map((path,i)=>`<text x="6" y="${i*29+24}">${"AB"[i]}</text>`+
       path[key].map((value,k)=>`<rect x="${27+dx*k}" y="${i*29+8}" width="${dx+.15}" height="24" fill="${color(hi===lo?.5:(value-lo)/(hi-lo))}"/>`).join("")).join("");
     const x=27+(j+.5)*dx;
     svg.innerHTML=`${bands}<path d="M${x} 7V62" stroke="#fff" stroke-width="2"/>
       <text x="27" y="78">0 m</text><text x="407" y="78" text-anchor="end">${v.length} m</text>
       <text x="217" y="78" text-anchor="middle">x →</text>
       ${Array.from({length:100},(_,i)=>`<rect x="${147+1.4*i}" y="96" width="1.6" height="8" fill="${color(hi===lo?.5:i/99)}"/>`).join("")}
       <text x="138" y="104" text-anchor="end">${n(lo,5)} ${unit}</text>
       <text x="296" y="104">${n(hi,5)} ${unit}</text>`;
   }
   field.onchange=slider.oninput=display;
   svg.onpointermove=svg.onpointerdown=e=>{
     const bounds=svg.getBoundingClientRect();
     const j=Math.floor(((e.clientX-bounds.left)*436/bounds.width-27)*v.cells/380);
     if(j<0||j>=v.cells||j===Number(slider.value))return;
     slider.value=j;display();
   };
   return {show(i){frame=i;display()},stop(){}};
 };
})();

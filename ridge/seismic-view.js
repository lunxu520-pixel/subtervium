"use strict";
(()=>{
 const split="分段注入|Split|分割圧入|Fractionné",single="连续注入|Continuous|連続圧入|Continu",bg="背景|Background|背景|Fond";
 const rate="相对地震活动率|Relative seismicity rate|相対地震活動率|Taux sismique relatif",pressure="孔压增量|Excess pressure|間隙圧増分|Surpression";
 globalThis.SeismicGuide={
  label:"地热诱发地震|Induced seismicity|誘発地震|Sismicité induite",
  params:["注入流量|Injection rate|圧入流量|Débit","累计注入天数|Total days injecting|正味圧入日数|Jours d’injection","中途停注|Interruption|中断期間|Interruption","渗透率 k|Permeability k|浸透率 k|Perméabilité k","观测半径|Receiver radius|観測半径|Rayon","摩擦系数 μ′|Friction μ′|摩擦係数 μ′|Frottement μ′","应力尺度 B|Stress scale B|応力尺度 B|Échelle de contrainte B","松弛时间 tₐ|Relaxation tₐ|緩和時間 tₐ|Relaxation tₐ","积分步长|Integration step|積分刻み|Pas de temps"],
  integers:["days","rest","refine"],choices:{refine:["6 h","3 h","1.5 h"]},
  metrics:[["分段峰值 R/R₀|Split peak R/R₀|分割ピーク R/R₀|Pic fractionné R/R₀","–"],["连续峰值 R/R₀|Continuous peak R/R₀|連続ピーク R/R₀|Pic continu R/R₀","–"],["分段峰值 Δp|Split peak Δp|分割ピーク Δp|Pic fractionné Δp","MPa"],["超额等效天数|Excess days|超過換算日数|Jours équivalents en excès","d"]],
  x:["时间|Time|時間|Temps","d"],cols:[split,single,bg,split,single,split,single,split,single,bg,split,single],
  views:[[rate,"R/R₀",1,2,3],[pressure,"MPa",4,5],["库仑应力变化|Coulomb stress change|クーロン応力変化|Variation de contrainte de Coulomb","MPa",6,7],["累计等效天数|Equivalent days|換算日数|Jours équivalents","d",8,9,10],["超额等效天数|Excess days|超過換算日数|Jours en excès","d",11,12]],
  eq:"D = k/(φ μ cₜ), Δp = Σ ΔQⱼ μ E₁[r²/(4D(t−tⱼ))]/(4πkh), t > tⱼ\nφ = 0.08, μ = 0.5 mPa·s, cₜ = 10⁻⁹ Pa⁻¹, h = 100 m\nΔC = μ′ Δp, B = Aσ′, x(0) = 1, R/R₀ = 1/x\ndx/dt = (1−x)/tₐ − x (dΔC/dt)/B, ΔT = ∫(1/x − 1)dt",
  note:"合成无限均质含水层，初始超压与无穷远超压为零。线源叠加，压强计算用秒。均分两段注入和连续注入体积相同，比较至分段结束后 90 天。固定应力尺度下将孔压等效为剪应力扰动，每步线性插值并解析积分。曲线逐日采样，峰值按内部步长搜索。ΔT 为相对于恒定背景率的超额等效天数。未计热弹性、孔弹性应力传递、断层几何及震间触发。未经地震目录校准，不能预测震级、事件数或现场安全。|Synthetic infinite homogeneous aquifer. Zero initial and far-field excess pressure. Line sources superposed in seconds. Equal volume in two equal pulses or one continuous pulse, evaluated through 90 days after the split schedule. Pressure enters as equivalent shear stress at constant B. Exact step integration for linear stress ramps. Daily curves and internal-step peaks. Excess days integrate the departure from unit background. Omits thermal and poroelastic stress transfer, fault geometry and secondary triggering. No catalog calibration, magnitude, event count or safety forecast.|無限均質帯水層、初期・遠方の過剰圧ゼロ。秒単位の線源重合で同体積の二分割と連続圧入を比較し、分割終了後90日まで評価。B 一定、圧力を等価せん断応力に換算、区分線形で解析積分。日別表示、内部刻みのピーク。背景超過を日数換算。熱・間隙弾性応力伝達、断層形状、二次誘発を無視。未較正で規模、件数、安全の予測不可。|Aquifère homogène infini, surpression initiale et lointaine nulle. Superposition en secondes. Deux impulsions égales ou une seule de même volume, suivies jusqu’à 90 jours après la fin du fractionnement. Pression convertie en cisaillement à B fixe. Intégration exacte par rampe, courbes journalières et pics au pas interne. Excès intégré en jours de fond. Sans transfert thermoélastique ou poroélastique, géométrie de faille ni déclenchements secondaires. Sans calage, aucune prévision de magnitude, de nombre ou de sécurité.",
  refs:[["Theis (1935)","https://doi.org/10.1029/TR016i002p00519"],["Dieterich (1994)","https://doi.org/10.1029/93JB02581"],["Segall & Lu (2015)","https://doi.org/10.1002/2015JB012060"]]
 };
 globalThis.drawSeismic=({r,t,n,q,v,step,read})=>{
   const index=t(rate),labels=[t(pressure)+" / MPa",index+" R/R₀"],X=i=>49+464*i/(r.rows.length-1);
   const center=v.radius;
   q("#rs-spatial").innerHTML=`<section class="dp-panel">
   <div class="rs-row"><b>${t(split)} · ${n(r.volume)} m³</b><select id="eq-field" aria-label="${index}"><option value="1">${labels[1]}</option><option value="0">${labels[0]}</option></select></div>
   <div class="dp-scroll"><svg id="eq-map" viewBox="0 0 540 218" role="img" aria-label="${t("距离与时间|Radius and time|距離と時間|Distance et temps")}" style="min-width:420px;cursor:crosshair"></svg></div>
   <small>${t("蓝条表示注入时段，虚线标出观测半径，活动率色标刻线为背景值 1。|Blue bars mark injection periods. Dashes locate the receiver. The rate scale marks background at 1.|青は圧入期間、破線は観測半径。率の目盛線は背景値 1。|Barres bleues pour les injections, pointillés pour le rayon observé. Le repère du taux indique le fond à 1.")}</small><div id="eq-read"></div><small>${t("峰值时刻|Peak time|ピーク時刻|Instant du pic")} · ${n(r.peakDay)} d　D = ${n(r.D)} m²/s　Δt = ${r.dt*24} h</small>
   <p class="dp-alert">${t("合成相对活动率，不能用于预测地震或指导现场操作。|Synthetic rate ratios. Unsuitable for earthquake forecasts or field decisions.|合成相対率。地震予知・現場判断には使用不可。|Taux relatifs synthétiques. Aucune prévision de séisme ni décision sur site.")}</p></section>`;
   const field=q("#eq-field"),svg=q("#eq-map");
   function show(i){
     q("#eq-cursor").setAttribute("x",X(i)-1);
     q("#eq-read").textContent=`${i} d · ${center} m · Δp ${n(r.rows[i][4])} MPa · R/R₀ ${n(r.rows[i][1])}`;
   }
   function map(){
     const k=+field.value,y=j=>164-4*j;
     const values=r.frames.flatMap(a=>a.map(b=>b[k]));
     const min=Math.min(...values),max=Math.max(...values),width=464/(r.rows.length-1);
     const shade=z=>`hsl(${219-49*z} 66% ${29+42*z}%)`;
     const pixels=r.frames.map((frame,i)=>frame.map((a,j)=>`<rect x="${X(i)-width/2}" y="${y(j)-2}" width="${width+.2}" height="4.1" fill="${shade((a[k]-min)/(max-min||1))}"><title>${i} d · ${r.radii[j]} m · ${n(a[k])}</title></rect>`).join("")).join("");
     svg.innerHTML=`<defs><linearGradient id="eq-scale"><stop stop-color="${shade(0)}"/><stop offset="100%" stop-color="${shade(1)}"/></linearGradient></defs>
     ${pixels}${[0,16,36].map(j=>`<text x="42" y="${y(j)+4}" text-anchor="end">${r.radii[j]}</text>`).join("")}
     <text x="9" y="12">m</text><path stroke="var(--link)" stroke-width="6" d="M49 10H${X(v.days/2)}M${X(v.days/2+v.rest)} 10H${X(v.days+v.rest)}"/>
     <path d="M48 ${y((center-200)/50)}H514" stroke="white" stroke-dasharray="3 4"/><rect id="eq-cursor" y="18" height="148" width="2" fill="white"/>
     <text x="48" y="183">0 d</text><text x="513" y="183" text-anchor="end">${r.rows.length-1} d</text>
     <text x="158" y="207" text-anchor="end">${n(min,4)}</text><rect x="168" y="196" width="198" height="10" fill="url(#eq-scale)"/>${k&&max>min?`<path stroke="var(--ink)" stroke-width="2" d="M${168+198*(1-min)/(max-min)} 191v19"/>`:""}<text x="375" y="207">${n(max,4)} ${k?"R/R₀":"MPa"}</text>`;
     show(+step.value);
   }
   svg.onclick=e=>{const x=(e.clientX-svg.getBoundingClientRect().left)*540/svg.getBoundingClientRect().width;step.value=Math.round((x-49)/464*(r.rows.length-1));read()};
   field.onchange=map;map();
   return {show,stop(){}};
 };
})();

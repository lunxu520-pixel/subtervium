"use strict";
(()=>{
  const recovery="氢回收率|H₂ recovery|水素回収率|Récupération H₂";
  const passive="无反应对照|Passive control|無反応対照|Témoin sans réaction";
  const reacted="氢反应消耗|H₂ consumed|水素消費|H₂ consommé";
  const injected="注入|Injected|圧入|Injecté",out="回收|Recovered|回収|Récupéré";
  const end="远端流出|Far outlet|遠端流出|Sortie distale";
  const gas="气相|Gas|気相|Gaz",water="水相|Water|水相|Eau";
  const cap="水中固定 CO₂ 容量|Fixed CO₂ per m³ of water|水中固定 CO₂ 容量|CO₂ fixe par m³ d’eau";
  const phases=[injected,"封闭静置|Shut-in|閉鎖|Fermeture",out];
  const time="时间|Time|時間|Temps";
  globalThis.PartitionGuide={
    label:"储氢气水分配|H₂ gas–water partition|水素の気液分配|Partage gaz–eau de H₂",
    params:["网格数|Cells|セル数|Mailles","气相饱和度 Sg|Gas saturation Sg|ガス飽和率 Sg|Saturation en gaz Sg",
      "气相孔隙流速|Gas pore speed|気相間隙流速|Vitesse interstitielle du gaz",
      "气水传质 α|Gas–water transfer α|気液移動係数 α|Transfert gaz–eau α",
      "水相反应 k|Aqueous reaction k|水相反応 k|Réaction aqueuse k",cap,
      "静置时长|Shut-in duration|閉鎖期間|Durée de fermeture",
      "入口氢摩尔分数|H₂ inlet mole fraction|入口水素モル分率|Fraction molaire H₂ à l’entrée"],
    integers:["cells"],x:[time,"d"],
    metrics:[[recovery,"%"],[passive,"%"],[reacted,"%"],["累计生成 CH₄|CH₄ formed|累計 CH₄ 生成量|CH₄ formé","mol"]],
    cols:[injected,out,passive,reacted,"H₂ (g)","H₂ (aq)",end,"CH₄ (g)","CH₄ (aq)",
      "甲烷总流出|CH₄ exported|メタン総流出|CH₄ exporté","剩余 CO₂|CO₂ remaining|残存 CO₂|CO₂ restant",
      "对照库存|Passive stock|対照残量|Stock témoin","对照远端流出|Passive far outlet|対照遠端流出|Sortie distale témoin"],
    views:[["氢回收量|H₂ recovered|水素回収量|H₂ récupéré","mol",2,3],
      ["氢收支|H₂ balance|水素収支|Bilan H₂","mol",1,2,4,5,6,7],
      ["甲烷分配|CH₄ partition|メタン分配|Partage CH₄","mol",8,9,10],
      ["碳收支|Carbon balance|炭素収支|Bilan carbone","mol",8,9,10,11]],
    eq:"i ∈ {H₂, CH₄} · Sw = 1 − Sg · Jᵢ = α Sw (Kᵢ Cgᵢ − Cwᵢ)\nSg [∂ₜCgᵢ + ∂ₓ(u Cgᵢ − D ∂ₓCgᵢ)] = −Jᵢ\nSw ∂ₜCwᵢ = Jᵢ + Sw νᵢ r · ν = (−4, +1)\n4 H₂ + CO₂ → CH₄ + 2 H₂O · −∂ₜB = r = k Cw,H₂ / 4 (B > 0)\nKᵢ = RT Hcpᵢ · Hcp = (7.8, 14) × 10⁻⁶ mol/(m³ Pa)\nT = 298.15 K · P = 5 bar · Cg,in = y P/(RT)\nL = 100 m · A = 1 m² · φ = 0.18 · D = 0.35 m²/d\nΔt (|u|/Δx + 2D/Δx²) ≤ 0.8",
    note:"合成一维剖面，初始氢、甲烷均为零。稀氢随惰性气体正注 60 天，封闭静置后用无氢载气反驱 60 天。入口总通量给定，出口零弥散通量。只计近端反驱回收，对照仅关闭反应。浓度按各自相体积计。迎风有限体积、中心弥散、解析传质及受可用碳 B 限制的指数反应分步求解。存在数值弥散与分步误差。固定饱和度、静止淡水、理想气体。α 与 k 为假设值，忽略压力反馈、盐度和微生物生长，不适用于现场损耗预测。|Synthetic 1D column, initially no H₂ or CH₄. Inject dilute H₂ in inert gas for 60 d, seal, then reverse with clean gas for 60 d. Prescribed inlet flux, zero dispersive outlet flux. Only near-end reverse output counts. The control disables reaction alone. Concentrations per phase volume. Upwind finite volumes, centered dispersion, exact exchange and exponential reaction capped by carbon B. Numerical diffusion and splitting error persist. Fixed saturations, stagnant freshwater and ideal gas. Assumed α and k, no pressure feedback, salinity or microbial growth. No site loss prediction.|合成一次元モデル。初期の水素とメタンはゼロ。希薄水素を不活性ガスで60日圧入し、閉鎖後に清浄ガスで60日逆送。入口流束指定、出口分散流束ゼロ。逆送時の入口側回収のみを計上。対照は反応のみ無効。濃度は各相体積基準。風上有限体積、中心分散、解析的相間移動と炭素 B で制限した指数反応。数値分散と分割誤差あり。飽和率一定、静止淡水、理想気体。α と k は仮定。圧力変化、塩分、微生物増殖を無視。現場損失の予測不可。|Colonne synthétique 1D sans H₂ ni CH₄ au départ. Injection de H₂ dilué dans un gaz inerte pendant 60 j, fermeture et chasse inverse au gaz propre pendant 60 j. Flux imposé à l’entrée, flux dispersif nul en sortie. Seul le retour en tête compte. Témoin sans réaction. Concentrations par volume de phase. Volumes finis amont, dispersion centrée, échange exact et réaction exponentielle limitée par le carbone B. Diffusion numérique et erreur de séparation. Saturations fixes, eau douce immobile et gaz parfait. α et k supposés, sans rétroaction de pression, salinité ni croissance microbienne. Aucune prévision de pertes sur site.",
    refs:[["Sander (2023) · Henry’s law constants v5","https://doi.org/10.5194/acp-23-10901-2023"],
      ["H₂ · Hcp","https://henrys-law.org/henry/casrn/1333-74-0"],["CH₄ · Hcp","https://henrys-law.org/henry/casrn/74-82-8"],
      ["Underground methanation · 2024","https://doi.org/10.1007/s11242-024-02129-1"],
      ["Finite volume methods","https://www.clawpack.org/fvmhp_materials/"]]
  };
  globalThis.drawPartition=({q,r,v,t,n,tab,step,read})=>{
    const title=t("气水传质剖面|Gas–water transfer|気液移動分布|Transfert gaz–eau");
    const labels=t("实线为气相，虚线为折算水相。实线较高时趋于溶解。|Solid gas, dashed water equivalent. Gas above dashed favors dissolution.|実線は気相、破線は水相換算値。実線が上なら溶解方向。|Gaz en trait plein, eau ramenée au gaz en pointillés. Dissolution favorisée si le gaz est au-dessus.");
    q("#rs-spatial").innerHTML=`<div class="dp-panel"><div class="rs-row"><b>${title}</b>
      <select id="pt-field" aria-label="${title}"><option value="h">H₂</option><option value="m">CH₄</option></select></div>
      <svg id="pt-profile" viewBox="0 0 520 166" role="img" aria-label="${title}"></svg>
      <small>${labels}</small><div id="pt-read"></div>
      <div class="dp-cycles" id="pt-stages">${phases.map((p,j)=>`<button type="button" data-pt-phase="${j}">${t(p)} · ${j===1?v.hold:60} d</button>`).join("")}</div></div>`;
    q("#rs-diagnostic").innerHTML=`<details open><summary>${t("阶段末氢收支|H₂ at stage end|各段階の水素収支|Bilan H₂ par étape")} · mol</summary>
      <div class="rs-scroll">${tab(["d",t(injected),t(out),t(end),t(gas),t(water),t(reacted)],r.history)}</div>
      <small>max |ε| · H₂ ${n(r.audit.maxH)} mol · C ${n(r.audit.maxC)} mol · Δx ${n(r.dx)} m · CFL ${n(r.audit.maxCourant)} · ${r.steps} ${t("步|steps|ステップ|pas")}</small></details>`;
    const field=q("#pt-field"),stages=q("#pt-stages");
    const peaks={};
    for(const key of ["h","m"]){
      const K=r.constants["K"+key];
      peaks[key]=Math.max(...r.frames.map(f=>Math.max(...f[key+"g"],Math.max(...f[key+"w"])/K)));
    }
    const show=i=>{
      const f=r.frames[i],key=field.value,K=r.constants["K"+key];
      const a=f[key+"g"],b=f[key+"w"],max=peaks[key]||1;
      const line=(arr,den,color,dash)=>`<polyline points="${arr.map((x,j)=>[62+440*(j+.5)/a.length,126-91*x/(den*max)].join(",")).join(" ")}" stroke="var(--${color})" stroke-width="2" fill="none" stroke-dasharray="${dash}"/>`;
      q("#pt-profile").innerHTML=`<path d="M62 34V126H502" stroke="var(--line)" fill="none"/>
        <text x="8" y="16">mol/m³</text><path d="M226 12h26" stroke="var(--link)" stroke-width="2"/><text x="257" y="16">Cg</text>
        <path d="M326 12h26" stroke="var(--good)" stroke-dasharray="5 3" stroke-width="2"/><text x="358" y="16">Cw / K</text>
        <text x="56" y="39" text-anchor="end">${n(max,3)}</text><text x="56" y="129" text-anchor="end">0</text>
        <text x="62" y="148">0 m</text><text x="282" y="148" text-anchor="middle">50 m</text><text x="502" y="148" text-anchor="end">100 m</text>
        ${line(a,1,"link","none")}${line(b,K,"good","5 3")}
        ${a.map((y,j)=>`<rect x="${62+440*j/a.length}" y="27" height="100" width="${440/a.length}" fill="transparent"><title>${n((j+.5)*r.dx)} m · Cg ${n(y)} · Cw ${n(b[j])} mol/m³</title></rect>`).join("")}`;
      q("#pt-read").textContent=`${t(phases[f.stage])} · ${n(r.rows[i][0])} d · K ${n(K,4)} · max Cg ${n(Math.max(...a))} · max Cw ${n(Math.max(...b))} mol/m³`;
      for(const button of stages.children)button.setAttribute("aria-pressed",String(+button.dataset.ptPhase===f.stage));
    };
    field.onchange=()=>show(+step.value);
    stages.onclick=e=>{const j=e.target.dataset.ptPhase;if(j!=null){step.value=(+j+1)*20;read()}};
    return {show,stop(){}};
  };
})();

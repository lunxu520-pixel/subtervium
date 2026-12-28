"use strict";
(()=>{
 const cut="出口含水率|Water cut|含水率|Fraction d’eau";
 const oil="累计产油|Oil produced|累積産油量|Pétrole produit";
 const rec="采收率|Oil recovery|油回収率|Récupération";
 const sat="含水饱和度|Water saturation|水飽和率|Saturation en eau";
 const base=CoupledGuide.params;
 globalThis.FloodGuide={
   label:"裂缝两相流|Fracture waterflood|亀裂水攻法|Injection d’eau",
   integers:["count","seed","nz","refine"],
   params:[...base.slice(0,6),"油黏度|Oil viscosity|油粘度|Viscosité de l’huile",
     "两端压差|Pressure drop|差圧|Chute de pression",...base.slice(7),
     "时间步数|Time steps|時間ステップ数|Pas de temps"],
   choices:{refine:["144","288","576","1152"]},
   metrics:[[oil,"m³"],[rec,"%"],[cut,"%"],["累计注入孔隙体积倍数|Injected pore volumes|累積圧入孔隙体積比|Volumes poreux injectés","PV"]],
   x:CoupledGuide.x,
   cols:[cut,rec,"产油速率|Oil rate|油流量|Débit d’huile","产水速率|Water rate|水流量|Débit d’eau",
     "注水速率|Injection rate|圧入流量|Débit injecté",oil,"累计产水|Water produced|累積産水量|Eau produite",
     "累计注水|Injected water|累積圧入量|Eau injectée","基质平均|Matrix mean|母岩平均|Moyenne matrice",
     "全域孔隙加权|Total PV weighted|全域孔隙加重|Pondérée par volume poreux"],
   views:[["产出动态|Production|生産推移|Production","%",1,2],
     ["边界流量|Boundary rates|境界流量|Débits aux limites","m³/d",3,4,5],
     ["体积收支|Volume balance|体積収支|Bilan volumique","m³",6,7,8],[sat,"%",9,10]],
   eq:"u = (Sw − 0.2) / 0.6 · krw = uⁿ · kro = (1 − u)ⁿ · nₘ = 2 · n𝒻 = 1\n"+
     "μw = 1 cP · λ = krw/μw + kro/μo · fw = krw/(μw λ)\n"+
     "Gₘₘ = k A / ℓ · Gₘ𝒻 = 2χ k Aₘ𝒻 / d̄ · G𝒻𝒻 = b³ w / (12 ℓ)\n"+
     "qᵢⱼ = Gᵢⱼ [2/(1/λᵢ + 1/λⱼ)] (pᵢ − pⱼ) · Σⱼ qᵢⱼ = 0\n"+
     "PVᵢ ΔSwᵢ/Δt + Σⱼ qᵢⱼ fw(Swᵤₚⁿ⁺¹) = 0 · PVₘ = φ V · PV𝒻 = b A𝒻\n"+
     "Sw(0) = 0.2 · p(0,t) = Δp · p(100 m,t) = 0 · RF = Np / (0.8 PV)",
   note:[
     "合成三维油水驱替。入口注纯水，出口自由流出，其余面封闭。忽略压缩、重力和毛管力。有限体积基质与裂缝图按单元内裁切面积、平均法向距离交换。每片缝仅一个压力和饱和度，裂缝体积另加。按当前饱和度解压力，边界用内侧流度，随后按压力降序做隐式上游输运。瞬时流量按显示时刻重算，累计量按分步通量积分。粗网格、时间步及假设的相渗曲线影响见水时间。可设裂缝数为 0 做对照。仅供教学。",
     "Synthetic 3D oil–water displacement. Pure water enters at x = 0, free outflow at x = 100 m, other faces sealed. Incompressible, no gravity or capillarity. A finite-volume matrix exchanges with a fracture graph through clipped areas and mean normal distances. One pressure and saturation per plane, extra fracture pore volume. Pressure at current saturation uses interior mobility at boundaries. Implicit upwind transport follows descending pressure. Rates are recomputed at snapshots, volumes integrated from split fluxes. Grid, time steps and assumed relative permeabilities affect breakthrough. Set fractures to 0 for a control. Educational use.",
     "合成三次元水攻法。入口は純水、出口は自由流出、他は閉鎖。非圧縮で重力と毛管圧を無視。母岩の有限体積格子と亀裂グラフは切断面積と平均法線距離で交換。亀裂一枚に圧力と飽和率を一つずつ与え、亀裂容積を加算。現時点の飽和率と境界内側の易動度で圧力を解き、圧力降順で陰的上流輸送。瞬時流量は表示時に再計算し、累積量には分割流束を使用。格子、時間刻み、仮定した相対浸透率が水到達に影響。亀裂数 0 で対照実験。教材用。",
     "Déplacement 3D synthétique. Entrée d’eau pure, sortie libre, autres faces fermées. Fluides incompressibles sans gravité ni capillarité. Échange entre volumes finis et graphe par aire découpée et distance normale moyenne. Une pression et une saturation par fracture, volume de fracture ajouté. Pression à saturation courante avec mobilité intérieure aux limites puis transport amont implicite par pression décroissante. Débits recalculés aux instants affichés, cumuls intégrés sur les flux fractionnés. Maillage, pas et perméabilités relatives supposées influencent la percée. Essai témoin avec zéro fracture. Usage pédagogique."
   ].join("|"),
   refs:[["Finite volume · TPFA","https://www.sintef.no/projectweb/mrst/modules/incomp/"],
     ["Upwind ordering","https://www.sintef.no/globalassets/project/geoscale/papers/ecmorxi-ro.pdf"],
     ["Fracture graph","https://doi.org/10.1103/PhysRevE.97.033304"]]
 };
 globalThis.drawFlood=({q,r,v,t,n,step,read})=>{
   const host=q("#rs-spatial"),title=t(sat);
   const play=t("播放|Play|再生|Lire"),pause=t("暂停|Pause|一時停止|Pause");
   host.innerHTML=`<div class="rs-row" style="margin-top:12px">
     <select id="fl-map" style="width:auto;max-width:100%" aria-label="${t("属性|Property|物性|Propriété")}">
       <option value="sw">${title} · Sw</option>
       <option value="p">${t("相对压力|Gauge pressure|相対圧力|Pression relative")} · p</option></select>
     <button type="button" id="fl-play">${play}</button>
     <b id="fl-read"></b></div><div id="fl-volume"></div>`;
   const sw={key:"sw",name:"Sw",low:r.constants.Swc,high:1-r.constants.Sor,scale:100,unit:"%",ramp:[[209,141,80],[79,193,190],[59,131,246]]};
   const volume=drawCoupled(q("#fl-volume"),r,v,t,sw);
   const map=q("#fl-map"),button=q("#fl-play");
   map.onchange=()=>volume.setAttribute(map.value==="sw"?sw:{key:"p"});
   const {waterError,oilError,pressureError}=r.audit;
   const arrival=r.breakthrough==null?"> "+v.days:n(r.breakthrough);
   q("#rs-diagnostic").innerHTML=`<p>${t("首次达到 1% 含水率|First 1% water cut|含水率 1% 到達|Première fraction d’eau de 1 %")} · ${arrival} d　Δt = ${n(v.days/r.steps)} d</p>
     <p>PV = ${n(r.pv,7)} m³ · ${t("初始油量|Initial oil|初期油量|Huile initiale")} = ${n(r.oil0,7)} m³</p>
     <p>${t("最大平衡误差|Peak imbalance|最大収支誤差|Écart maximal")} · H₂O ${n(waterError)} m³ · ${t("油|Oil|油|Huile")} ${n(oilError)} m³ · max |Σq| / Q = ${n(pressureError)}</p>`;
   let timer=null;
   const stop=()=>{clearInterval(timer);timer=null;button.textContent=play};
   button.onclick=()=>{
     if(timer!==null){stop();return}
     if(+step.value===r.rows.length-1){step.value=0;read()}
     button.textContent=pause;
     timer=setInterval(()=>{
       step.value=+step.value+1;read();
       if(+step.value>=r.rows.length-1)stop();
     },160);
   };
   return {show(i){
     volume.show(i);q("#fl-read").textContent=t(cut)+" · "+n(r.rows[i][1],4)+"%";
   },stop(){stop();volume.stop()}};
 };
})();

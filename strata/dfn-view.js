"use strict";
(()=>{
 const qout="出口流量|Outflow|流出量|Débit sortant",perm="等效渗透率 kₓ|Effective kₓ|等価浸透率 kₓ|Perméabilité kₓ";
 const linked="贯通簇内缝数|In spanning clusters|貫通群の亀裂数|Fractures en amas traversants";
 const pairs="相交对数|Intersecting pairs|交差ペア数|Paires sécantes";
 globalThis.DfnGuide={
   integers:["count","seed"],
   label:"三维裂缝网络|3D fractures|三次元亀裂網|Fractures 3D",
   params:["裂缝总数|Fractures|亀裂総数|Nombre de fractures","平均长度 L|Mean length L|平均長 L|Longueur moyenne L","走向 ±θ|Strike ±θ|走向 ±θ|Direction ±θ","均一开度 b|Aperture b|開口幅 b|Ouverture b","压差 Δp|Pressure drop Δp|圧力差 Δp|Écart de pression Δp","黏度 μ|Viscosity μ|粘度 μ|Viscosité μ","种子|Seed|シード|Graine"],
   metrics:[[qout,"m³/d"],[perm,"mD"],[linked,"–"],[pairs,"–"]],
   x:["依次加入的裂缝数|Fractures added|追加した亀裂数|Fractures ajoutées","–"],
   cols:[qout,linked,pairs,perm],
   views:[[qout,"m³/d",1],["网络连通性|Connectivity|連結性|Connectivité","–",2,3],[perm,"mD",4]],
   eq:"p(x=0) = Δp · p(x=100 m) = 0\nGᵢⱼ = b³ wᵢⱼ / (12 μ ℓᵢⱼ) · Qᵢⱼ = Gᵢⱼ (pᵢ−pⱼ) · Σⱼ Qᵢⱼ = 0\nkₓ = μ Qout Lₓ / (Lᵧ L𝓏 Δp)   [SI]",
   note:"合成双组矩形裂缝，中心均匀分布，走向相对 x 轴为 ±θ 加 ±10° 扰动，倾角 60–90°，长度 0.7–1.3 L，高为长度的 52%。每加入一条缝，用 Cholesky 分解求解贯通簇的稳态流动。两端定压，基质及其余四面不透水。图模型用交线长度 w 作流道宽度，以两形心经交线中点的折线长 ℓ 估计流动距离。平行板层流，忽略粗糙度、惯性及重力。仅用于比较，未求解缝面内压力场。单个种子的首次贯通不代表普适阈值。|Two synthetic sets of rectangles with uniform centres. Strike from x is ±θ with ±10° jitter, dip 60–90°, length 0.7–1.3 L, height 52% of length. Each addition gives a new steady Cholesky solve on spanning clusters. Fixed pressures at the ends, impermeable matrix and four sealed sides. The graph uses intersection length w as channel width and the path ℓ through its midpoint between centroids. Laminar parallel plates, no roughness, inertia or gravity. Comparative only. Pressure within a plane is unresolved. First connection is specific to the sampled network.|一様分布の中心をもつ合成矩形亀裂。x 軸からの走向 ±θ に ±10° の揺らぎ、傾斜 60–90°、長さ 0.7–1.3 L、高さは長さの 52%。一枚加えるたびにコレスキー分解で貫通群の定常流を計算。両端は定圧、母岩と他の四面は不透水。交線長 w を流路幅、交線中点を通る重心間距離を ℓ とするグラフ近似。平行平板の層流で粗さ、慣性、重力を無視。面内圧力分布は未解像。初めて貫通する枚数はこの標本に限る。|Deux familles de rectangles synthétiques à centres uniformes. Direction ±θ par rapport à x avec dispersion ±10°, pendage 60–90°, longueur 0,7–1,3 L, hauteur 52 % de la longueur. Résolution stationnaire par Cholesky sur les amas traversants à chaque ajout. Pressions imposées aux extrémités, matrice et quatre faces étanches. Graphe avec largeur w égale à la longueur d’intersection et distance ℓ entre centres via son milieu. Écoulement laminaire entre plaques sans rugosité, inertie ni gravité. La pression interne aux plans reste non résolue. Le premier passage dépend de la réalisation.",
   refs:[["Witherspoon et al. · 1980","https://doi.org/10.1029/WR016i006p01016"],["Karra et al. · 2018","https://doi.org/10.1103/PhysRevE.97.033304"],["Doolaeghe et al. · 2020","https://doi.org/10.1103/PhysRevE.102.053312"]]
 };

 // Orthographic display of the exact clipped 3D geometry returned by the worker.
 globalThis.drawDfn=(container,result,v,t)=>{
   const {planes,edges,box,solution:s,rows}=result;
   const first=rows.find(r=>r[2]>0),num=q=>Number(q.toPrecision(4));
   const find=id=>container.querySelector("#dfn-"+id);
   const button=(key,label)=>`<button id="dfn-${key}" type="button">${t(label)}</button>`;
   const layers=[
     ["faces","缝面|Planes|亀裂面|Plans",true],
     ["paths","流路|Flow|流路|Débit",true],
     ["segments","交线|Intersections|交線|Intersections",false]
   ];
   const inspect=t("点击缝面查看属性，拖动或用方向键旋转|Select a plane, drag or use arrows to rotate|面を選択、ドラッグまたは矢印キーで回転|Sélectionner un plan, glisser ou utiliser les flèches pour tourner");
   const isolated=t("无定压边界|Unanchored|定圧境界なし|Sans pression imposée");
   const title=t("末态网络|Final network|最終ネットワーク|Réseau final");
   container.innerHTML=`<div style="padding:12px 0 4px;display:grid;gap:8px">
     <div style="display:flex;align-items:center;flex-wrap:wrap;gap:6px">
       <strong style="margin-right:auto">${title} · ${box.join(" × ")} m</strong>
       ${button("reset","轴测|3D|立体|3D")}${button("top","俯视|Top|上面|Dessus")}${button("side","侧视|Side|側面|Profil")}
     </div>
     <div style="background:#0b1e34;border-radius:6px;color:#dbeaff;overflow:hidden">
       <svg id="dfn-viewport" tabindex="0" role="group" aria-label="${title} · ${inspect}" viewBox="0 0 520 306" style="width:100%;height:auto;max-height:370px;display:block;touch-action:none;cursor:grab;user-select:none;background:transparent"></svg>
       <div style="display:flex;align-items:center;flex-wrap:wrap;gap:6px 10px;padding:4px 12px 10px;font:12px var(--mono)">
         <span>p · 0</span><span style="height:7px;width:25%;background:linear-gradient(90deg,#8b93ff,#32c7f9,#5ae5bd)"></span>
         <span>${num(v.dp*1000)} kPa</span><span style="margin-left:auto;color:#a7b9d0">▰ ${isolated}</span>
       </div>
     </div>
     <div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px">
       <select style="max-width:100%;width:auto" id="dfn-pick" aria-label="${title}">
         <option value="-1">${t("全部裂缝|All fractures|全亀裂|Toutes les fractures")}</option>
         ${planes.map((_,i)=>`<option value="${i}">F${i+1}</option>`).join("")}
       </select>
       ${layers.map(([key,text,on])=>`<label style="display:flex;align-items:center;gap:4px"><input id="dfn-${key}" type="checkbox" ${on?"checked":""} style="width:15px;height:15px;min-height:15px;accent-color:var(--link)">${t(text)}</label>`).join("")}
     </div>
     <div id="dfn-info" aria-live="polite" style="background:var(--bg);padding:8px 10px;color:var(--ink);border-radius:4px;font-variant-numeric:tabular-nums;font-size:13px"></div>
     <small>${first?t("此网络首次贯通|First connection|初回貫通|Premier passage")+" · N = "+first[0]:t("无贯通路径，出口流量为零|No through path, zero outflow|貫通なし、流出ゼロ|Aucun passage, débit nul")} · ${t("最大流量残差|Max imbalance|最大収支残差|Écart maximal")} ${s.residual===0?"0":s.residual.toExponential(2)} m³/d</small>
   </div>`;
   const svg=find("viewport"),pick=find("pick"),info=find("info");
   const colors=[[139,147,255],[50,199,249],[90,229,189]];
   function color(p){
     if(p===null)return "#98a8be";
     const z=Math.min(2,Math.max(0,2*p/v.dp)),i=z>1?1:0;
     return "rgb("+colors[i].map((c,k)=>Math.round(c+(colors[i+1][k]-c)*(z-i))).join(",")+")";
   }
   let azimuth=32,tilt=24;
   const corners=Array.from({length:8},(_,i)=>box.map((w,k)=>i&(1<<k)?w:0));
   const largest=Math.max(...s.flux.map(Math.abs),0);
   function render(){
     const rad=Math.PI/180,c=Math.cos(azimuth*rad),a=Math.sin(azimuth*rad);
     const d=Math.cos(tilt*rad),h=Math.sin(tilt*rad),sel=+pick.value;
     const xyz=([x,y,z])=>{
       x-=box[0]/2;y-=box[1]/2;z-=box[2]/2;
       const b=c*y-a*x;
       return [c*x+a*y,-b*h-z*d,-b*d+z*h];
     };
     const limits=corners.map(xyz);
     const zoom=Math.min(219/Math.max(...limits.map(p=>Math.abs(p[0]))),129/Math.max(...limits.map(p=>Math.abs(p[1]))));
     const xy=p=>{const [x,y]=xyz(p);return [(260+zoom*x).toFixed(2),(153+zoom*y).toFixed(2)]};
     const points=ps=>ps.map(xy).join(" ");
     const line=(ps,stroke,w,opacity)=>`<polyline points="${points(ps)}" fill="none" stroke="${stroke}" stroke-width="${w}" opacity="${opacity}" stroke-linejoin="round" stroke-linecap="round" pointer-events="none"/>`;
     let scene="";
     for(let n=1;n<10;n++)scene+=line([[n*10,0,0],[n*10,box[1],0]],"#345574",.8,.65);
     for(let n=1;n<8;n++)scene+=line([[0,n*box[1]/8,0],[box[0],n*box[1]/8,0]],"#345574",.8,.65);
     for(let i=0;i<8;i++)for(const bit of [1,2,4])if(!(i&bit)){
       scene+=line([corners[i],corners[i+bit]],bit===1?"#8eabc6":color((i&1)?0:v.dp),bit===1?1:1.3,.67);
     }
     if(find("faces").checked){
       const order=planes.map((p,i)=>[i,i===sel?Infinity:xyz(p.center)[2]]).sort((a,b)=>a[1]-b[1]);
       for(const [i] of order){
         const picked=sel===i,emphasis=sel<0||picked,fill=color(s.pressureMPa[i]);
         const alpha=picked ? .68 : emphasis ? (s.states[i]===3 ? .34 : .16) : .08;
         scene+=`<polygon data-plane="${i}" style="cursor:pointer" points="${points(planes[i].vertices)}" stroke="${picked?"#fff":fill}" stroke-width="${picked?2.5:1.05}" stroke-opacity="${emphasis ? .86 : .38}" fill="${fill}" fill-opacity="${alpha}"><title>F${i+1} · ${s.states[i]?num(1000*s.pressureMPa[i])+" kPa":isolated}</title></polygon>`;
       }
     }
     let selectedFlow=0;
     const neighbours=[];
     const segments=find("segments").checked,paths=find("paths").checked;
     for(let k=0;k<edges.length;k++){
       const {i,j,point,ends}=edges[k],flow=s.flux[k];
       const hit=sel>=0&&(i===sel||j===sel);
       if(hit){
         const m=i===sel?j:i;
         neighbours.push(m<0?m===-1?"x=0":"x=100":"F"+(m+1));
         selectedFlow+=Math.abs(flow)/2;
       }
       if(segments||hit)scene+=line(ends,hit?"#fff":"#bfdbfe",hit?2.3:1,hit ? .95 : .58);
       if(paths&&Math.abs(flow)>1e-10*largest){
         const branch=[planes[i].center,point];
         if(j>=0)branch.push(planes[j].center);
         const thickness=.7+2.6*Math.sqrt(Math.abs(flow)/largest);
         const alpha=(sel<0||hit) ? .94 : .24;
         scene+=line(branch,"#0b1e34",thickness+1.7,alpha*.62)+line(branch,"#dcfcf4",thickness,alpha);
       }
     }
     for(const [i,p] of planes.entries()){
       if(!paths&&sel!==i)continue;
       const [x,y]=xy(p.center);
       scene+=`<circle data-plane="${i}" cx="${x}" cy="${y}" r="${sel===i?5:3.1}" fill="${color(s.pressureMPa[i])}" stroke="${sel===i?"#fff":"#0b1e34"}" stroke-width="1.3" style="cursor:pointer"><title>F${i+1}</title></circle>`;
     }
     const base=xyz([0,0,0]);
     for(let i=0;i<3;i++){
       const axis=xyz([0,1,2].map(j=>+(i===j))),dx=axis[0]-base[0],dy=axis[1]-base[1];
       if(Math.hypot(dx,dy)<.3)continue;
       scene+=`<path d="M43 44l${dx*22} ${dy*22}" stroke="#9fc3df" stroke-width="1.6"/><text x="${43+dx*34}" y="${49+dy*34}" text-anchor="middle" fill="#dfedff" font-size="15">${"xyz"[i]}</text>`;
     }
     svg.innerHTML=scene;
     const fmt=sel<0?"":`<b>F${sel+1}</b> · ${num(planes[sel].area)} m² · ${s.states[sel]?"p = "+num(1000*s.pressureMPa[sel])+" kPa":isolated} · Q ≈ ${num(selectedFlow)} m³/d<br>(x, y, z) = (${planes[sel].center.map(num).join(", ")}) m · ${t("相交对象|Contacts|交差|Contacts")} ${neighbours.join(", ")||"—"}`;
     info.innerHTML=fmt||inspect+" · "+t("白线宽度随流量绝对值增大|White line width increases with flow magnitude|流量が多いほど白線が太い|Traits blancs plus épais pour un débit plus élevé");
   }
   function rotate(a,b){
     azimuth=a%360;tilt=Math.max(-90,Math.min(90,b));render();
   }
   pick.onchange=render;
   for(const [key] of layers)find(key).onchange=render;
   find("reset").onclick=()=>rotate(32,24);
   find("top").onclick=()=>rotate(0,90);
   find("side").onclick=()=>rotate(0,0);
   let start=null;
   svg.onpointerdown=e=>{
     if(!e.isPrimary||e.button!==0)return;
     start={x:e.clientX,y:e.clientY,a:azimuth,b:tilt,id:e.pointerId,plane:e.target.dataset.plane};
     svg.setPointerCapture(e.pointerId);
   };
   svg.onpointermove=e=>{
     if(start?.id!==e.pointerId)return;
     const dx=e.clientX-start.x,dy=e.clientY-start.y;
     if(dx*dx+dy*dy>16)start.moved=true;
     if(start.moved)rotate(start.a-.45*dx,start.b+.45*dy);
   };
   svg.onpointerup=e=>{
     if(start?.id!==e.pointerId)return;
     if(!start.moved){pick.value=start.plane??"-1";render()}
     start=null;
   };
   svg.onlostpointercapture=svg.onpointercancel=()=>{start=null};
   svg.onkeydown=e=>{
     const delta={ArrowLeft:[-10,0],ArrowRight:[10,0],ArrowUp:[0,10],ArrowDown:[0,-10]}[e.key];
     if(delta){e.preventDefault();rotate(azimuth+delta[0],tilt+delta[1])}
   };
   render();
 };
})();

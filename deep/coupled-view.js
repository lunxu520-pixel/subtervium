"use strict";
(()=>{
 const total="总流出|Total outlet|総流出|Sortie totale",off="无交换|No exchange|交換なし|Sans échange";
 const stored="储集增量|Added storage|貯留増分|Stock ajouté",out="累计流出|Discharged|累積流出|Volume sorti";
 globalThis.CoupledGuide={
   label:"裂缝与储层|Fracture coupling|亀裂と貯留層|Couplage fractures",
   integers:["count","seed","nz"],
   params:["裂缝数|Fractures|亀裂数|Fractures","种子|Seed|シード|Graine","开度 b|Aperture b|開口幅 b|Ouverture b",
     "基质渗透率|Matrix permeability|母岩浸透率|Perméabilité de matrice","基质孔隙度|Matrix porosity|母岩孔隙率|Porosité de matrice",
     "交换系数 χ|Exchange factor χ|交換係数 χ|Facteur d’échange χ","阶跃压差|Pressure step|圧力ステップ|Saut de pression",
     "历时|Duration|期間|Durée","竖向层数|Vertical layers|鉛直層数|Couches verticales"],
   metrics:[[total,"m³/d"],["相对 χ = 0 增量|Gain vs χ = 0|χ = 0 比の増分|Écart à χ = 0","m³/d"],[out,"m³"],[stored,"m³"]],
   x:["时间|Time|時間|Temps","d"],
   cols:[total,"基质出口|Matrix|母岩|Matrice","裂缝出口|Fractures|亀裂|Fractures",
     "累计流入|Injected|累積流入|Volume entré",out,stored,"入口流量|Inflow|流入|Entrée",off],
   views:[["出流对照|Outlet comparison|流出比較|Débits comparés","m³/d",1,8],
     ["出口分流|Outlet split|流出内訳|Répartition en sortie","m³/d",2,3],
     ["体积平衡|Volume balance|体積収支|Bilan volumique","m³",4,5,6],
     ["边界流量|Boundary rates|境界流量|Débits aux limites","m³/d",7,1]],
   eq:"Cᵢ (pᵢⁿ⁺¹−pᵢⁿ)/Δt + Σⱼ Tᵢⱼ (pᵢⁿ⁺¹−pⱼⁿ⁺¹) = 0\n"+
      "Cₘ = φ cₘ V · C𝒻 = c𝒻 b A𝒻 · Tₘₘ = kₘ S/(μ ℓ)\n"+
      "Tₘ𝒻 = 2χ kₘ Aₘ𝒻/(μ d̄) · T𝒻𝒻 = b³ w/(12 μ ℓ)\n"+
      "p₀ = 0 · p(0,t) = Δp · p(100 m,t) = 0 · μ = 1 cP\n"+
      "cₘ = 10⁻³ MPa⁻¹ · c𝒻 = 4.5 × 10⁻⁴ MPa⁻¹ · Δt = tₘₐₓ/120",
   note:[
    "合成双组裂缝，平均长 42 m，走向 ±38° 加 ±10° 扰动。单相微可压缩流，两端定压，其余面封闭。基质三维有限体积与裂缝图同步后向欧拉求解。每片缝共用一个压力，交线长 w 与形心经交线的距离 ℓ 决定缝间流阻。按单元裁切面积 Aₘ𝒻 和 8 点高斯平均法向距离 d̄ 计算双面交换。χ = 0 时两介质仍并联导流。初始入口流量为阶跃后离散瞬时值，累计量按每个时间步末值积分。忽略重力和缝内压差分布，储集体积为线性近似。适合高导流裂缝对比，不适合封堵断层。结果随网格及交换假设变化。",
    "Two synthetic sets, mean length 42 m, strike ±38° with ±10° jitter. Slightly compressible single phase. Fixed end pressures, sealed sides. Joint backward Euler solve on a 3D finite-volume matrix and fracture graph. One pressure per plane. Intersection width w and path ℓ via its midpoint determine fracture resistance. Two-sided exchange uses clipped area and eight-point Gauss mean normal distance to the plane. Both media still conduct at χ = 0. Inlet starts at the discrete post-step rate. Volumes integrate step-end rates. Linear storage, no gravity or pressure resolution within a plane. For conductive fractures only. Grid and exchange assumptions affect results.",
    "合成二組の亀裂。平均長 42 m、走向 ±38° に ±10° の揺らぎ。弱圧縮性単相、両端定圧、他面は閉鎖。三次元有限体積と亀裂グラフを後退オイラーで同時に解く。亀裂一枚に圧力一つ。交線長 w と交線中点経由の重心距離 ℓ から抵抗を計算。格子内面積とガウス8点による平均法線距離を用いた両面交換。χ = 0 でも並列流動。初期流入は圧力変更直後の離散値、積算には各ステップ末の値を使う。線形貯留で重力と亀裂内分布を無視。高透水亀裂の比較専用で格子と交換の仮定に依存。",
    "Deux familles synthétiques, longueur moyenne 42 m, direction ±38° avec dispersion ±10°. Fluide unique peu compressible, pressions aux extrémités, côtés étanches. Volumes finis 3D et graphe résolus ensemble par Euler implicite. Une pression par plan. Résistance liée à la longueur d’intersection w et au trajet ℓ par son milieu. Échange bilatéral via l’aire découpée et la distance normale moyenne par huit points de Gauss. À χ = 0, les milieux conduisent en parallèle. Débit initial discret après le saut, cumul en fin de pas. Stockage linéaire. Sans gravité ni pression locale dans un plan. Fractures conductrices uniquement. Sensible au maillage et à la loi d’échange."
   ].join("|"),
   refs:[["EDFM · 3D","https://doi.org/10.3390/su16229803"],["Fracture graph","https://doi.org/10.1103/PhysRevE.97.033304"],["Cubic law","https://doi.org/10.1029/WR016i006p01016"]]
 };
 globalThis.drawCoupled=(container,r,v,t,attribute=null)=>{
   const {grid,planes,frames,box,links}=r,[nx,ny,nz]=grid.dims,[dx,dy,dz]=grid.h;
   const find=k=>container.querySelector("#cf-"+k),fmt=x=>String(+x.toPrecision(5));
   const layer=t("基质切片|Matrix slice|母岩断面|Coupe de matrice"),fract=t("裂缝|Fractures|亀裂|Fractures");
   const inspect=t("点选缝面或网格，拖动或用方向键旋转|Pick a plane or cell. Drag or use arrow keys to rotate.|面や格子を選択、ドラッグか矢印で回転|Choisir un plan ou une maille. Glisser ou utiliser les flèches pour tourner.");
   const btn=(key,label)=>`<button type="button" id="cf-${key}">${t(label)}</button>`;
   container.innerHTML=`<div style="display:grid;gap:8px;margin-top:14px">
     <div class="rs-row"><b>${grid.dims.join(" × ")} · ${planes.length} ${fract}</b>
      <div>${btn("iso","轴测|3D|立体|3D")} ${btn("top","俯视|Top|上面|Dessus")} ${btn("side","侧视|Side|側面|Côté")}</div></div>
     <div style="background:#0b1e34;border-radius:6px;color:#dbeaff;overflow:hidden">
       <svg tabindex="0" id="cf-volume" role="group" aria-label="${inspect}" viewBox="0 0 540 314" style="display:block;cursor:grab;touch-action:none;background:transparent;width:100%;height:auto;max-height:380px"></svg>
       <div style="display:flex;align-items:center;gap:8px;padding:6px 14px 12px;font:12px var(--mono)">
        <span id="cf-min"></span><span id="cf-ramp" style="height:7px;width:30%"></span><span id="cf-max"></span><span style="margin-left:auto" id="cf-now"></span></div>
     </div>
     <div class="rs-row"><label style="display:flex;align-items:center;gap:6px">${layer}
       <select id="cf-layer" style="width:auto">${Array.from({length:nz},(_,j)=>`<option value="${j}" ${j===Math.floor(nz/2)?"selected":""}>z = ${fmt((j+.5)*dz)} m</option>`).join("")}</select></label>
       <label style="display:flex;align-items:center;gap:6px"><input id="cf-planes" type="checkbox" checked style="min-height:0;width:16px;height:16px">${fract}</label>
     </div>
     <div id="cf-picked" style="padding:8px;background:var(--bg);border-radius:5px;font-variant-numeric:tabular-nums;font-size:13px"></div>
     <small>${box.join(" × ")} m · ${t("交换连接|Exchange links|交換接続|Connexions")} ${links.length} · ${t("相对平衡误差|Relative imbalance|相対収支誤差|Écart relatif")} ${r.audit.imbalance.toExponential(2)}</small>
   </div>`;
   const svg=find("volume"),showPlanes=find("planes"),sel=find("layer"),picked=find("picked");
   const corners=Array.from({length:8},(_,i)=>box.map((w,j)=>i&(1<<j)?w:0));
   const pressure={name:"p",low:0,high:v.dp,scale:1000,unit:"kPa",ramp:[[116,106,222],[47,169,237],[87,239,191]]};
   let display;
   const value=x=>fmt(x*display.scale)+" "+display.unit;
   function setAttribute(a){
     display={...pressure,...a};
     find("min").textContent=display.name+" · "+fmt(display.low*display.scale);
     find("max").textContent=value(display.high);
     find("ramp").style.background="linear-gradient(90deg,"+display.ramp.map(rgb=>"rgb("+rgb.join(",")+")").join(",")+")";
     svg.setAttribute("data-field",display.key||"p");
     render();
   }
   function color(p){
     const {low,high,ramp}=display,u=Math.min(2,Math.max(0,2*(p-low)/(high-low))),i=Math.min(1,Math.floor(u));
     return "rgb("+ramp[i].map((a,j)=>Math.round(a+(ramp[i+1][j]-a)*(u-i))).join(",")+")";
   }
   let az=-24,elev=35,at=frames.length-1,choice=null;
   function render(){
     const f=display.key?frames[at][display.key]:frames[at],k=+sel.value,z=(k+.5)*dz;
     const a=az*Math.PI/180,b=elev*Math.PI/180,c=Math.cos(a),s=Math.sin(a),d=Math.cos(b),h=Math.sin(b);
     const rotate=([x,y,z])=>{
       x-=box[0]/2;y-=box[1]/2;z-=box[2]/2;
       const t=c*y-s*x;
       return [c*x+s*y,-t*h-z*d,-t*d+z*h];
     };
     const projected=corners.map(rotate);
     const zoom=Math.min(228/Math.max(...projected.map(p=>Math.abs(p[0]))),134/Math.max(...projected.map(p=>Math.abs(p[1]))));
     const xy=p=>{const [x,y]=rotate(p);return [270+x*zoom,157+y*zoom].map(t=>+t.toFixed(2))};
     const points=ps=>ps.map(xy).join(" ");
     let scene="",shapes=[],info=inspect;
     function polygon(key,ps,center,p,opacity,description){
       const hit=key===choice;
       if(hit)info=description;
       const fill=color(p),plane=key[0]==="F";
       shapes.push([hit?Infinity:rotate(center)[2],`<polygon data-part="${key}" points="${points(ps)}" fill="${fill}" fill-opacity="${hit?.94:opacity}" stroke="${hit?"white":plane?fill:"#0e2846"}" stroke-width="${hit?2:plane?1.1:.7}" style="cursor:pointer"><title>${description}</title></polygon>`]);
     }
     for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
       const idx=i+nx*(j+ny*k),ps=[[i,j],[i+1,j],[i+1,j+1],[i,j+1]].map(([x,y])=>[x*dx,y*dy,z]);
       const p=f.matrix[idx],center=[(i+.5)*dx,(j+.5)*dy,z];
       polygon("M"+idx,ps,center,p,.86,`M${idx+1} · (${center.map(fmt).join(", ")}) m · ${value(p)} · ${fract} ${links.filter(a=>a.cell===idx).length}`);
     }
     if(showPlanes.checked)planes.forEach((plane,i)=>{
       const p=f.fractures[i];
       polygon("F"+i,plane.vertices,plane.center,p,.36,`F${i+1} · ${fmt(plane.area)} m² · ${value(p)} · ${t("交换连接|Exchange links|交換接続|Connexions")} ${links.filter(a=>a.f===i).length}`);
     });
     for(let i=0;i<8;i++)for(const bit of [1,2,4])if(!(i&bit)){
       scene+=`<polyline points="${points([corners[i],corners[i+bit]])}" stroke="${bit===1||display.key==="sw"?"#83a9c7":color(i&1?0:v.dp)}" opacity=".75"/>`;
     }
     scene+=shapes.sort((a,b)=>a[0]-b[0]).map(s=>s[1]).join("");
     // Draw selected plane/cell connections to the visible slice only.
     if(choice&&showPlanes.checked)for(const link of links){
       const cell=link.cell;
       if(Math.floor(cell/(nx*ny))!==k||!(choice==="M"+cell||choice==="F"+link.f))continue;
       const center=[(cell%nx+.5)*dx,(Math.floor(cell/nx)%ny+.5)*dy,z];
       scene+=`<polyline points="${points([center,planes[link.f].center])}" stroke="#fff" stroke-dasharray="3 3" stroke-width="1.6" pointer-events="none"/>`;
     }
     const base=rotate([0,0,0]);
     for(let i=0;i<3;i++){
       const axis=rotate([0,1,2].map(j=>+(j===i))),u=axis[0]-base[0],w=axis[1]-base[1];
       if(Math.hypot(u,w)<.25)continue;
       scene+=`<path d="M42 44l${20*u} ${20*w}" stroke="#9dbcd9"/><text x="${42+33*u}" y="${49+33*w}" fill="#eaf5ff" font-size="15" text-anchor="middle">${"xyz"[i]}</text>`;
     }
     svg.innerHTML=scene;picked.textContent=info;find("now").textContent=fmt(r.rows[at][0])+" d";
   }
   function pose(x,y){az=x%360;elev=Math.max(-90,Math.min(90,y));render()}
   find("top").onclick=()=>pose(0,90);find("side").onclick=()=>pose(0,0);find("iso").onclick=()=>pose(-24,35);
   sel.onchange=showPlanes.onchange=()=>{choice=null;render()};
   let drag;
   svg.onpointerdown=e=>{
     if(!e.isPrimary||e.button!==0)return;
     drag={x:e.clientX,y:e.clientY,az,elev,p:e.pointerId,key:e.target.dataset.part};svg.setPointerCapture(e.pointerId);
   };
   svg.onpointermove=e=>{
     if(drag?.p!==e.pointerId)return;
     const x=e.clientX-drag.x,y=e.clientY-drag.y;
     if(Math.hypot(x,y)>4)drag.moved=true;
     if(drag.moved)pose(drag.az-.45*x,drag.elev+.45*y);
   };
   svg.onpointerup=e=>{
     if(drag?.p!==e.pointerId)return;
     if(!drag.moved){choice=drag.key===choice?null:drag.key;render()}drag=null;
   };
   svg.onpointercancel=svg.onlostpointercapture=()=>{drag=null};
   svg.onkeydown=e=>{
     const m={ArrowLeft:[-10,0],ArrowRight:[10,0],ArrowUp:[0,10],ArrowDown:[0,-10]}[e.key];
     if(m){e.preventDefault();pose(az+m[0],elev+m[1])}
   };
   setAttribute(attribute);
   return {setAttribute,show(i){if(at!==i){at=i;render()}},stop(){drag=null}};
 };
})();
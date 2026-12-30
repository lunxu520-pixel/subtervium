"use strict";
(()=>{
 const rate="m³/d",out="出口|Outlet|出口|Sortie",input="入口|Inlet|入口|Entrée",
   frac="裂缝|Fracture|き裂|Fracture",matrix="基质|Matrix|母岩|Matrice",
   ref="无裂缝出口|Intact outlet|き裂なしの出口|Sortie sans fracture",limit="稳态解析解|Steady exact|定常解析解|Solution stationnaire",
   storage="储集增量|Stored|貯留増分|Stockage",time="时间|Time|時間|Temps";
 globalThis.MeshGuide={
   label:"三维非结构化网格裂缝渗流|Fracture flow on a 3D Voronoi mesh|3D ボロノイ格子のき裂流|Écoulement fracturé sur maillage de Voronoï 3D",
   params:["纵向分层数 n|Vertical count n|鉛直分割数 n|Couches verticales n","网格种子|Grid seed|格子シード|Graine du maillage","种子点最大偏移|Max site jitter|点の最大変位|Déplacement maximal","裂缝开度 b|Aperture b|開口幅 b|Ouverture b","基质渗透率 k|Matrix permeability k|母岩浸透率 k|Perméabilité k","基质孔隙度 φ|Matrix porosity φ|母岩孔隙率 φ|Porosité φ","入口压差 Δp|Inlet step Δp|入口差圧 Δp|Échelon Δp","模拟时长|Duration|期間|Durée","时间步数|Time steps|時間ステップ数|Pas de temps"],
   choices:{refine:["80","160","320","640"]},integers:["size","seed","refine"],
   metrics:[["末时出口流量|Final discharge|最終流出量|Débit final",rate],[ref,rate],["累计流出|Produced|累積流出|Volume produit","m³"],[limit,rate]],
   x:[time,"d"],cols:[out,input,"裂缝出口|Fracture outlet|き裂出口|Sortie fracture",input,out,storage,limit,ref],
   views:[["出口流量|Discharge|流出量|Débit sortant",rate,1,8,7],["边界流量|Boundary flux|境界流量|Débits aux limites",rate,2,1,3],["体积平衡|Volume budget|体積収支|Bilan volumique","m³",4,5,6]],
   eq:"Cᵢ(pᵢⁿ⁺¹ − pᵢⁿ)/Δt = Σⱼ Tᵢⱼ(pⱼⁿ⁺¹ − pᵢⁿ⁺¹)\nCₘ = φ V cₘ · C𝒻 = b A c𝒻 · Tₘ = k A/(μ d) · T𝒻 = b³ ℓ/(12 μ d)\nQ∞ = (k W + b³/12) H Δp/(μ L) · p∞ = Δp(1 − x/L)\nμ = 1 mPa·s · cₘ = 10⁻³ MPa⁻¹ · c𝒻 = 4.5 × 10⁻⁴ MPa⁻¹",
   note:"合成单相微可压缩流。100 × 80 × 40 m 均质体，初始表压为零，x 两端固定 Δp、0，其余封闭。y = 40 m 为光滑平行板裂缝，面内按立方律传导，法向只计基质半格阻力，开度为零时直接连接基质。三维 Voronoi 与二维裂缝共形，双点通量、后向欧拉、Cholesky 直接解。随机性仅影响网格。忽略重力、多相与粗糙度。首时刻流量为网格估值，早期响应需加密核验。|Synthetic slightly compressible single phase. Uniform 100 × 80 × 40 m block, zero initial gauge pressure. Fixed Δp and 0 at x ends, otherwise sealed. Smooth slit at y = 40 m with tangential cubic law and matrix half-cell resistance only for normal exchange. Zero aperture joins matrix cells. Matching 3D/2D Voronoi, two-point flux, backward Euler and Cholesky. Only mesh sites vary randomly. No gravity, roughness or multiphase effects. Initial flux is discrete. Refine to check early times.|合成の弱圧縮性単相流。均質 100 × 80 × 40 m、初期ゲージ圧ゼロ、x 両端 Δp と 0、他面閉鎖。y = 40 m に平滑な平行平板き裂。面内は三乗則、法線方向は母岩半セル抵抗のみ。幅ゼロは母岩を直結。整合 3D/2D ボロノイ、二点流束、後退オイラーとコレスキー法。乱数は格子のみ。重力・粗さ・多相効果なし。初期流量は離散近似で細分化を要す。|Monophasique synthétique peu compressible. Bloc uniforme de 100 × 80 × 40 m, pression relative initiale nulle. Δp et 0 imposés aux extrémités x, autres faces étanches. Fente lisse à y = 40 m, loi cubique tangentielle et résistance normale de la demi-maille de matrice seule. À ouverture nulle, matrice continue. Voronoï 3D/2D conforme, flux à deux points, Euler implicite, Cholesky. Seul le maillage varie aléatoirement. Sans gravité, rugosité ni effets multiphasiques. Flux initial discret, vérifier par raffinement.",
   refs:[["TPFA","https://dumux.org/docs/doxygen/master/group___c_c_tpfa_discretization.html"],["Berre et al. · 3D","https://www.research-collection.ethz.ch/entities/publication/592cfe49-7357-4d10-8e54-222662ab29d7"],["Cubic law","https://doi.org/10.1029/WR016i006p01016"]]
 };
 globalThis.drawMesh=({q,r,v,t,n,step,read})=>{
   const {N,F,cells,patches,shell,volumeError,areaError}=r.grid,has=v.gap>0;
   const items=has?cells.concat(patches):cells;
   const label=i=>(i<N?"M":"F")+(i<N?i+1:i-N+1);
   const title=t("表压|Gauge pressure|ゲージ圧|Pression relative");
   const play=t("播放|Play|再生|Lire"),pause=t("暂停|Pause|一時停止|Pause");
   const color=p=>{const u=p/v.dp;return `hsl(${222-u*53} 74% ${33+u*29}%)`};
   q("#rs-spatial").innerHTML=`<div class="dp-panel">
     <div class="rs-row"><strong>Voronoi · ${t(matrix)} × ${N} · ${t(frac)} × ${has?F:0}</strong><small id="vm-now"></small></div>
     <div class="rs-row">
       <select id="vm-mode" aria-label="3D"><option value="cut">${t("剖切|Cutaway|断面|Coupe")} · y ≥ 40 m</option><option value="full">${t("整体|Block|全体|Bloc")}</option>${has?`<option value="frac">${t(frac)} · y = 40 m</option>`:""}</select>
       <button type="button" id="vm-top">${t("俯视|Top|上面|Dessus")}</button>
       <button type="button" id="vm-reset">${t("复位|Reset view|視点を戻す|Vue initiale")}</button>
       <button type="button" id="vm-play">${play}</button>
     </div>
     <div class="rs-row"><small>${t(input)} · x = 0 m · ${v.dp} MPa</small><small>${t(out)} · x = 100 m · 0 MPa</small></div>
     <svg id="vm-scene" style="touch-action:none;cursor:grab;display:block;width:100%" viewBox="0 0 600 318" aria-label="${title}"></svg>
     <div class="rs-row"><small>${title} · 0</small><span style="flex:1;min-width:50px;height:9px;background:linear-gradient(to right,${color(0)},${color(v.dp/2)},${color(v.dp)})"></span><small>${v.dp} MPa</small></div>
     <div class="rs-row"><label>${t("单元|Cell|セル|Maille")} <select id="vm-cell">${items.map((_,i)=>`<option value="${i}">${label(i)}</option>`).join("")}</select></label>
     <small>${t("拖动旋转 · 点选面读取单元|Drag to rotate · Pick a face|ドラッグで回転・面を選択|Glisser pour pivoter · Sélectionner une face")}</small></div>
     <div id="vm-info"></div>
   </div>`;
   q("#rs-diagnostic").innerHTML=`<details open><summary>${t("数值核验|Numerical checks|数値検証|Contrôles numériques")} · Δt = ${n(v.days/r.steps,5)} d</summary>
   <p>${t("体积与截面相对误差|Relative volume and section errors|体積と断面の相対誤差|Erreurs relatives de volume et de section")} · ${volumeError.toExponential(2)} / ${areaError.toExponential(2)}</p>
   <p>max |p − p∞| / Δp (${t(limit)}) · ${r.audit.exactError.toExponential(2)}</p>
   <p>max |Vᵢₙ − Vₒᵤₜ − ΔV| / Vᵢₙ(tₘₐₓ) · ${r.audit.imbalance.toExponential(2)}</p></details>`;
   const scene=q("#vm-scene"),select=q("#vm-cell"),mode=q("#vm-mode"),button=q("#vm-play");
   let yaw=.52,tilt=.5,current=r.frames.length-1,timer=null,drag=null;
   select.value=has?N:F;
   function paint(){
     const k=+select.value,c=items[k],p=r.frames[current],a=r.rows[current];
     q("#vm-now").textContent=`${n(a[0])} d · Q = ${n(a[1])} m³/d`;
     q("#vm-info").textContent=`${t(k<N?matrix:frac)} · (x,y,z) = (${c.center.map(x=>n(x,2)).join(", ")}) m · ${k<N?"V = "+n(c.volume)+" m³":"A = "+n(c.area)+" m²"} · p = ${n(p[k],6)} MPa`;
     for(const el of scene.querySelectorAll("polygon")){
       const i=+el.dataset.i;
       el.setAttribute("fill",color(p[i]));
       el.setAttribute("stroke",i===k?"white":"#0c274b");
       el.setAttribute("stroke-width",i===k?3:.8);
       el.firstChild.textContent=label(i)+" · "+n(p[i],6)+" MPa";
     }
   }
   function redraw(){
     const faces=[],slice=mode.value==="frac",cut=mode.value==="cut";
     const u=Math.cos(yaw),s=Math.sin(yaw),w=Math.cos(tilt),h=Math.sin(tilt);
     function project([x,y,z]){return slice?[x,-z]:[u*x+s*y,h*(s*x-u*y)-w*z]}
     for(const {cell:i,side:j,p} of shell){
       const upper=cells[i].center[1]>40;
       if(slice){if(j!==-3||!upper)continue}
       else{
         if(cut&&!upper||!cut&&j===-3)continue;
         if([0,-s*w,s*w,u*w,(upper?-1:1)*u*w,-h,h][-j]<=1e-9)continue;
       }
       faces.push([j===-3&&has?N+i-F:i,p.map(project)]);
     }
     const xy=faces.flatMap(f=>f[1]),xs=xy.map(p=>p[0]),ys=xy.map(p=>p[1]);
     const x=Math.min(...xs),y=Math.min(...ys),dx=Math.max(...xs)-x,dy=Math.max(...ys)-y;
     const scale=Math.min(494/dx,288/dy);
     const axes=[[1,0,0],[0,1,0],[0,0,1]].map((axis,i)=>{
       const [a,b]=project(axis);
       if((slice&&i===1)||Math.hypot(a,b)<.15)return "";
       return `<path d="M43 266 l${27*a} ${27*b}" stroke="var(--ink)" stroke-width="1.5"/><text x="${43+38*a}" y="${270+38*b}" text-anchor="middle">${"XYZ"[i]}</text>`;
     }).join("");
     scene.innerHTML=faces.map(([i,pts])=>`<polygon data-i="${i}" points="${pts.map(([a,b])=>
       [335+scale*(a-x-dx/2),159+scale*(b-y-dy/2)].join(",")).join(" ")}"><title></title></polygon>`).join("")+axes;
     paint();
   }
   mode.onchange=redraw;select.onchange=paint;
   q("#vm-top").onclick=()=>{if(mode.value==="frac")mode.value="cut";yaw=0;tilt=Math.PI/2;redraw()};
   q("#vm-reset").onclick=()=>{yaw=.52;tilt=.5;mode.value="cut";redraw()};
   scene.onpointerdown=e=>{
     const i=e.target.dataset.i;
     drag={x:e.clientX,y:e.clientY,yaw,tilt,i};scene.setPointerCapture(e.pointerId);
   };
   scene.onpointermove=e=>{
     if(!drag||mode.value==="frac")return;
     yaw=drag.yaw+(e.clientX-drag.x)*.013;
     tilt=Math.max(-Math.PI/2,Math.min(Math.PI/2,drag.tilt+(e.clientY-drag.y)*.013));
     redraw();
   };
   scene.onpointercancel=()=>{drag=null};
   scene.onpointerup=e=>{
     if(drag&&drag.i!==undefined&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<5){select.value=drag.i;paint()}
     drag=null;
   };
   function stop(){clearInterval(timer);timer=null;button.textContent=play}
   button.onclick=()=>{
     if(timer!==null)return stop();
     button.textContent=pause;
     timer=setInterval(()=>{
       if(!scene.isConnected)return stop();
       step.value=(current+1)%r.rows.length;read();
       if(current===r.rows.length-1)stop();
     },160);
   };
   redraw();
   return {show(i){current=i;paint()},stop};
 };
})();

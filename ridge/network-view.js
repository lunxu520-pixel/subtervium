"use strict";
(()=>{
 const rate="m³/d",out="出口|Outlet|出口|Sortie",input="入口|Inlet|入口|Entrée";
 const net="裂缝网络|Fracture network|亀裂網|Réseau de fractures",matrix="基质|Matrix|母岩|Matrice";
 const ref="无交线交换|No crossflow|交線交換なし|Sans échange aux intersections",steady="稳态流量|Steady discharge|定常流量|Débit permanent";
 globalThis.NetworkGuide={
   label:"三维多裂缝网络|3D fracture network|3次元亀裂網|Réseau de fractures 3D",
   params:["基质渗透率 k|Matrix permeability k|母岩浸透率 k|Perméabilité k","直立裂缝开度 A、B|Vertical aperture A, B|鉛直亀裂の開口幅 A・B|Ouverture verticale A, B","水平裂缝开度 C|Bridge aperture C|水平亀裂の開口幅 C|Ouverture du pont C","交线连通比例 f|Connected fraction f|交線の連結率 f|Fraction connectée f","基质孔隙度 φ|Matrix porosity φ|母岩孔隙率 φ|Porosité de la matrice φ","入口压差 Δp|Inlet step Δp|入口差圧 Δp|Échelon de pression Δp","模拟时长|Duration|期間|Durée","网格边长|Grid spacing|格子間隔|Pas spatial","时间步数|Time steps|時間ステップ数|Pas de temps"],
   choices:{grid:["10 m","5 m"],refine:["80","160","320"]},integers:["grid","refine"],
   metrics:[["末时出口流量|Final discharge|最終流出量|Débit final",rate],[ref,rate],["累计流出|Produced|累積流出|Volume produit","m³"],[steady,rate]],
   x:["时间|Time|時間|Temps","d"],
   cols:[out,input,"A → C","C → B","裂缝 → 基质|Fractures → matrix|亀裂 → 母岩|Fractures → matrice",input,out,"储集增量|Storage change|貯留増分|Stockage",steady,ref],
   views:[["出口流量|Discharge|流出量|Débit sortant",rate,1,10,9],["净交换量|Net transfer|正味交換量|Échange net",rate,3,4,5],["边界流量|Boundary flows|境界流量|Flux aux limites",rate,2,1],["体积平衡|Volume balance|体積収支|Bilan volumique","m³",6,7,8]],
   eq:"Cᵢ(pᵢⁿ⁺¹ − pᵢⁿ)/Δt = Σⱼ Tᵢⱼ(pⱼⁿ⁺¹ − pᵢⁿ⁺¹)\nCₘ = φ V cₘ · C𝒻 = b A c𝒻 · Tₘ = k A/(μ d) · tᵢ = bᵢ³ ℓ/(12 μ dᵢ)\nTᵢⱼ = f tᵢ tⱼ / Σₖ tₖ + (1−f) δᵢⱼ tᵢ tⱼ / (tᵢ + tⱼ)\nμ = 1 mPa·s · cₘ = 10⁻³ MPa⁻¹ · c𝒻 = 4.5 × 10⁻⁴ MPa⁻¹",
   note:"合成单相微可压缩流。均质岩块 120 × 80 × 40 m，初始表压为零。x 两端固定 Δp 和 0，其余封闭。A、B 直立，C 水平。共形网格，法向交换只计基质半格阻力。面内按立方律，tᵢ 为半格传导率。无储集交线采用星三角消元，f 为假设的连通比例。δ 仅在同一裂缝内取 1，对照 f = 0 仍保留面内流动和基质交换。双点通量、后向欧拉、带状 Cholesky。忽略重力、粗糙度和多相效应。需分别加密空间与时间核验误差。|Synthetic slightly compressible single-phase flow. A uniform 120 × 80 × 40 m block starts at zero gauge pressure. Fixed Δp and 0 at x ends, otherwise sealed. Vertical A and B intersect horizontal C. Conforming cells use matrix half-cell resistance for normal exchange and cubic-law half-link conductance tᵢ in each plane. Star–delta elimination at massless junctions with an assumed connected fraction f. δ is 1 within the same plane and 0 otherwise. The f = 0 control preserves in-plane flow and matrix exchange. Two-point flux, backward Euler and banded Cholesky. Gravity, roughness and multiphase effects are excluded. Check spatial and temporal refinement separately.|弱圧縮性単相の合成例。均質岩体 120 × 80 × 40 m、初期ゲージ圧はゼロ。x 両端を Δp と 0 に固定し他面を閉鎖。鉛直 A、B と水平 C が交差。整合格子で法線抵抗は母岩半セルのみ。面内は三乗則による半セル伝導率 tᵢ。蓄積のない交線を星形三角形変換し、連結率 f を仮定。δ は同一面のみ 1。f = 0 でも面内流れと母岩交換を保持。二点流束、後退オイラー、帯行列コレスキー法。重力、粗さ、多相効果は無視。空間と時間の細分化を別々に確認。|Exemple synthétique monophasique peu compressible. Bloc uniforme de 120 × 80 × 40 m, pression relative initiale nulle. Δp et 0 aux extrémités x, autres faces fermées. A et B verticales croisent C horizontale. Maillage conforme, résistance normale limitée à la demi-maille de matrice. Conductance tᵢ par loi cubique sur chaque demi-lien. Élimination étoile–triangle des intersections sans stockage avec fraction connectée f supposée. δ vaut 1 dans un même plan et 0 sinon. Le témoin f = 0 conserve les flux dans chaque plan et les échanges avec la matrice. Flux à deux points, Euler implicite et Cholesky par bandes. Gravité, rugosité et écoulements multiphasiques exclus. Vérifier séparément les pas de temps et d’espace.",
   refs:[["Karimi-Fard et al. (2004) · Star–delta","https://doi.org/10.2118/88812-PA"],["Witherspoon et al. (1980) · Cubic law","https://doi.org/10.1029/WR016i006p01016"],["TPFA","https://dumux.org/docs/doxygen/master/group___c_c_tpfa_discretization.html"]]
 };
 globalThis.drawNetwork=({q,r,v,t,n,step,read})=>{
   const {N,F,h,patches,ny,nz}=r.grid;
   const title=t("表压|Gauge pressure|ゲージ圧|Pression relative");
   const play=t("播放|Play|再生|Lire"),pause=t("暂停|Pause|一時停止|Pause");
   const color=p=>{const z=p/v.dp;return `hsl(${223-z*56} 74% ${33+z*30}%)`};
   const tag=i=>i<N?"M"+(i+1):patches[i-N].name+((i-N)%(F/3)+1);
   const center=i=>i<N?[Math.floor(i/(ny*nz)),Math.floor(i/nz)%ny,i%nz].map(x=>h*(x+.5)):patches[i-N].center;
   q("#rs-spatial").innerHTML=`<div class="dp-panel">
    <div class="rs-row"><strong>${t(matrix)} × ${N} · A + B + C = ${F}</strong><span id="nf-now"></span></div>
    <div class="rs-row">
      <select id="nf-mode" aria-label="3D">
       <option value="net">${t(net)}</option><option value="full">${t(matrix)} · 3D</option>
       <option value="a">A · y = 20 m</option><option value="b">B · y = 60 m</option><option value="c">C · z = 20 m</option>
      </select>
      <button type="button" id="nf-top">${t("俯视|Top|上面|Dessus")}</button>
      <button type="button" id="nf-reset">${t("复位|Reset view|視点を戻す|Vue initiale")}</button>
      <button type="button" id="nf-play">${play}</button>
    </div>
    <div class="rs-row"><small>${t(input)} · x = 0 m · ${v.dp} MPa</small><small>${t(out)} · x = 120 m · 0 MPa</small></div>
    <svg id="nf-scene" style="touch-action:none;cursor:grab;display:block;width:100%;max-height:440px" viewBox="0 0 620 316" aria-label="${title}"></svg>
    <div class="rs-row"><small>${title} · 0</small><span style="flex:1;min-width:42px;height:9px;background:linear-gradient(to right,${color(0)},${color(v.dp/2)},${color(v.dp)})"></span><small>${v.dp} MPa</small></div>
    <div class="rs-row"><label>${t("单元|Cell|セル|Maille")} <select id="nf-cell">${Array.from({length:N+F},(_,i)=>`<option value="${i}">${tag(i)}</option>`).join("")}</select></label>
    <small>${t("拖动旋转 · 点选单元|Drag to rotate · Pick a cell|ドラッグで回転・セルを選択|Glisser pour pivoter · Choisir une maille")}</small></div>
    <div id="nf-info"></div>
    <div id="nf-flow" class="rs-row"></div>
   </div>`;
   q("#rs-diagnostic").innerHTML=`<details open><summary>${t("数值核验|Numerical checks|数値検証|Vérifications numériques")} · Δt = ${n(v.days/r.steps,5)} d</summary>
    <p>max |Vᵢₙ − Vₒᵤₜ − ΔV| / Vᵢₙ(tₘₐₓ) · ${r.audit.imbalance.toExponential(2)} · f = 0 → ${r.controlAudit.imbalance.toExponential(2)}</p>
    <p>${t(steady)} · |Qᵢₙ − Qₒᵤₜ| / Qᵢₙ = ${r.audit.steadyMismatch.toExponential(2)}</p></details>`;
   const scene=q("#nf-scene"),select=q("#nf-cell"),mode=q("#nf-mode"),button=q("#nf-play");
   const box=r.constants.box;
   let yaw=.54,tilt=.48,current=r.frames.length-1,timer=null,drag=null;
   select.value=N;
   function paint(){
     const k=+select.value,p=r.frames[current],a=r.rows[current];
     q("#nf-now").textContent=`${n(a[0])} d · Q = ${n(a[1])} m³/d`;
     q("#nf-info").textContent=`${tag(k)} · (x,y,z) = (${center(k).join(", ")}) m · ${k<N?"V = "+h**3+" m³":"A = "+h*h+" m²"} · p = ${n(p[k],6)} MPa`;
     q("#nf-flow").innerHTML=`<span>A → C　${n(a[3])} m³/d</span><span>C → B　${n(a[4])} m³/d</span>`;
     for(const el of scene.querySelectorAll("polygon")){
       const i=+el.dataset.i;
       el.setAttribute("fill",color(p[i]));
       el.setAttribute("stroke",i===k?"#fff":"#102d53");
       el.setAttribute("stroke-width",i===k?3:.8);
       el.firstChild.textContent=tag(i)+" · "+n(p[i],6)+" MPa";
     }
   }
   function redraw(){
     const full=mode.value==="full",all=mode.value==="net",plane=mode.value.toUpperCase();
     const u=Math.cos(yaw),s=Math.sin(yaw),w=Math.cos(tilt),b=Math.sin(tilt);
     const camera=[s*w,-u*w,b];
     const project=([x,y,z])=>[u*x+s*y,b*(s*x-u*y)-w*z];
     const faces=[];
     function face(i,c,j){
       const pts=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>{
         const p=c.slice();p[(j+1)%3]+=a*h/2;p[(j+2)%3]+=b*h/2;return project(p);
       });
       faces.push({i,pts,z:c.reduce((d,x,j)=>d+x*camera[j],0)});
     }
     if(full){
       for(let i=0;i<N;i++){
         const c=center(i);
         camera.forEach((x,j)=>{
           if(Math.abs(x)<1e-9)return;
           const edge=x>0?box[j]:0;
           if(Math.abs(c[j]-edge)===h/2){
             const p=c.slice();p[j]=edge;face(i,p,j);
           }
         });
       }
     }else{
       patches.forEach(({name,center:c},j)=>{if(all||name===plane)face(N+j,c,name==="C"?2:1)});
     }
     faces.sort((a,b)=>a.z-b.z);
     const cube=Array.from({length:8},(_,i)=>box.map((l,j)=>(i>>j&1)*l));
     const xy=all?cube.map(project):faces.flatMap(f=>f.pts);
     const xs=xy.map(p=>p[0]),ys=xy.map(p=>p[1]),x=Math.min(...xs),y=Math.min(...ys),dx=Math.max(...xs)-x,dy=Math.max(...ys)-y;
     const scale=Math.min(502/dx,272/dy);
     const screen=([a,b])=>[332+scale*(a-x-dx/2),158+scale*(b-y-dy/2)];
     const point=p=>screen(project(p)).map(x=>x.toFixed(2)).join(",");
     const axes=[[1,0,0],[0,1,0],[0,0,1]].map((axis,i)=>{
       const [a,b]=project(axis);
       if(Math.hypot(a,b)<.15)return "";
       return `<path d="M43 264 l${27*a} ${27*b}" stroke="var(--ink)" stroke-width="1.5"/><text x="${43+38*a}" y="${268+38*b}" text-anchor="middle">${"XYZ"[i]}</text>`;
     }).join("");
     const frame=all?cube.map((p,i)=>box.map((_,j)=>i>>j&1?"":`<path d="M${point(p)} L${point(cube[i|1<<j])}" stroke="var(--muted)" stroke-dasharray="4 4" opacity=".52"/>`).join("")).join(""):"";
     const labels=all?[[0,20,30],[120,60,40],[40,70,20]].map((p,i)=>{
       const [a,b]=screen(project(p)),tx=a+(i===1?14:-14),ty=b+(b<158?-10:10);
       return `<g pointer-events="none"><circle cx="${tx}" cy="${ty}" r="11" fill="var(--card)" stroke="var(--muted)"/><text x="${tx}" y="${ty+4}" text-anchor="middle">${"ABC"[i]}</text></g>`;
     }).join(""):"";
     const traces=all&&Math.abs(camera[1])<1e-7?[[0,20,80],[40,60,120]].map(([a,b,c])=>`<path pointer-events="none" d="M${point([a,b,20])}L${point([c,b,20])}" stroke="var(--ink)" stroke-width="2"/>`).join(""):"";
     scene.innerHTML=frame+faces.map(({i,pts})=>`<polygon data-i="${i}" points="${pts.map(p=>screen(p).map(x=>x.toFixed(2)).join(",")).join(" ")}"><title></title></polygon>`).join("")+traces+axes+labels;
     paint();
   }
   const single=()=>mode.value.length===1;
   mode.onchange=()=>{
     if(single()){
       yaw=0;tilt=mode.value==="c"?Math.PI/2:0;
       select.value=N+patches.findIndex(p=>p.name===mode.value.toUpperCase());
     }else{
       yaw=.54;tilt=.48;select.value=mode.value==="net"?N:0;
     }
     redraw();
   };
   select.onchange=()=>{
     const i=+select.value;
     if((i<N)!==(mode.value==="full")||single()&&patches[i-N]?.name!==mode.value.toUpperCase()){
       mode.value=i<N?"full":"net";yaw=.54;tilt=.48;redraw();
     }else paint();
   };
   q("#nf-top").onclick=()=>{if(single())mode.value="net";yaw=0;tilt=Math.PI/2;redraw()};
   q("#nf-reset").onclick=()=>{mode.value="net";mode.onchange()};
   scene.onpointerdown=e=>{
     drag={x:e.clientX,y:e.clientY,yaw,tilt,i:e.target.dataset.i};scene.setPointerCapture(e.pointerId);
   };
   scene.onpointermove=e=>{
     if(!drag||single())return;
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
(function(){
"use strict";
const root=document.querySelector("#lab"),model=globalThis.Phase3Reservoir;
if(!root||!model)return;
const en=!document.documentElement.lang.startsWith("zh"),t=(zh,eng)=>en?eng:zh;
const $=id=>root.querySelector("#rv-"+id),html=(tag,attrs="",body="")=>`<${tag} ${attrs}>${body}</${tag}>`;
const opt=(id,label)=>html("option",`value="${id}"`,label),label=(s,c)=>html("label","",s+c);
const svg=(tag,attr,txt)=>{const node=document.createElementNS("http://www.w3.org/2000/svg",tag);for(const [k,v] of Object.entries(attr))node.setAttribute(k,v);if(txt!==undefined)node.textContent=txt;return node;};
const num=v=>Number.isFinite(v)?Number(v.toPrecision(5)).toLocaleString(en?"en":"zh"):"—";
let field=false,last=null,reference=null,index=0,layer=0,worker=null,timer=null,deadline=null,dirty=true;
let cells={},faces={},wells=null,selected=0,lastConfig=null;
const groups=[
 [t("网格与地质","Grid and geology"),[["nx","Nx"],["ny","Ny"],["nz",t("分层数","Layers")],["length",t("东西长度","East–west length"),"m"],["width",t("南北宽度","North–south width"),"m"],["thickness",t("总厚度","Thickness"),"m"],["phi",t("基准孔隙度","Reference porosity")],["k",t("基准水平渗透率","Reference horizontal permeability"),"mD"],["kyRatio","Ky/Kx"],["kzRatio","Kz/Kx"],["heterogeneity",t("对数渗透率起伏","Log-permeability amplitude")],["seed",t("随机种子","Random seed")]]],
 [t("流体、井与时间","Fluid, wells and time"),[["initialPressure",t("初始绝压","Initial pressure"),"MPa"],["injectRate",t("每口注井注入量","Injection per well"),"m³/d"],["producerBhp",t("采井最低井底压力","Producer minimum BHP"),"MPa"],["rateLimit",t("全场产液上限","Field liquid capacity"),"m³/d"],["muOil",t("油黏度","Oil viscosity"),"cP"],["muWater",t("水黏度","Water viscosity"),"cP"],["rockC",t("岩石压缩系数","Rock compressibility"),"1/MPa"],["fluidC",t("流体压缩系数","Fluid compressibility"),"1/MPa"],["capillary",t("毛管压力幅值","Capillary pressure scale"),"MPa"],["initialSw",t("初始含水饱和度","Initial water saturation")],["days",t("模拟时长","Duration"),"d"],["maxDt",t("最大步长","Maximum step"),"d"]]]
];
const conversions={"m":[1/.3048,"ft"],"MPa":[145.03773773020923,"psi"],"m³/d":[6.28981077,"bbl/d"],"1/MPa":[1/145.03773773020923,"1/psi"],"m³":[6.28981077,"bbl"]};
const unit=u=>field&&conversions[u]?conversions[u][1]:u,scale=u=>field&&conversions[u]?conversions[u][0]:1;
const display=(v,u)=>num(v*scale(u))+" "+unit(u);
const area=t("网格、层与流向","Grid, layer and flow");
root.innerHTML=`<style>
#lab .rv-form{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,145px),1fr));gap:.65rem}
#lab .rv-grid{display:grid;grid-template-columns:minmax(0,1.55fr) minmax(0,.85fr);gap:1rem;align-items:start}
#lab .rv-panel{padding:1rem;border:1px solid #abc3bb;border-radius:.65rem;background:#fff;color:#173d35;margin:.7rem 0}
#lab .rv-panel label{display:block;text-align:left;font-size:.9rem;font-weight:550}
#lab .rv-panel input:not([type=range]),#lab .rv-panel select{display:block;max-width:100%;width:100%;min-width:0;padding:.4rem;margin:3px 0;border:1px solid #96aaa5;border-radius:4px;background:white;color:#123831}
#lab .rv-actions{display:flex;align-items:center;gap:.5rem;flex-wrap:wrap;margin:.6rem 0}
#lab .rv-actions button{width:auto;padding:.45rem .7rem}#lab .rv-viewport{min-width:0}
#lab .rv-viewport svg{width:100%;height:auto;display:block;border:1px solid #acc2ba;background:#f3f7f5}
#lab output,#lab .rv-results{font-variant-numeric:tabular-nums}#lab .rv-results{display:grid;grid-template-columns:repeat(auto-fit,minmax(134px,1fr));gap:.5rem}
#lab .rv-results div{background:#eef5f1;border-left:3px solid #488a76;padding:.5rem}
#lab .rv-results strong{display:block}#lab #rv-range{width:100%}#lab .rv-warn{color:#843d19}#lab .rv-panel details{padding:.6rem;border:0}#lab progress{max-width:100%}
@media(max-width:760px){#lab .rv-grid{grid-template-columns:minmax(0,1fr)}}
</style>
<section class="rv-panel"><div class="rv-actions"><button type="button" id="rv-run">${t("运行模拟","Run simulation")}</button><button type="button" id="rv-cancel" disabled>${t("取消计算","Cancel")}</button><label>${t("单位","Units")} <select id="rv-units"><option value="si">SI</option><option value="field">${t("油田单位","Oilfield")}</option></select></label><progress id="rv-progress" max="1" value="0"></progress></div><output id="rv-status" aria-live="polite"></output>
<div id="rv-options"></div><details><summary>${t("边界与驱动方式","Boundaries and drive")}</summary><div class="rv-form">${label(t("流动模型","Flow model"),'<select id="rv-phase">'+opt("two",t("油水两相","Oil–water"))+opt("single",t("单相油","Single-phase oil"))+'</select>')}${label(t("外边界","Outer boundary"),'<select id="rv-bc">'+[["closed",t("全封闭","Closed")],["edge",t("西侧定压水体","West edge aquifer")],["bottom",t("底面定压水体","Bottom aquifer")],["rate",t("西侧定流量入水","West edge water influx")]].map(x=>opt(...x)).join("")+'</select>')}<label id="rv-bval-label"><span></span><input id="rv-bval" type="number" step="any"></label></div></details></section>
<div class="rv-grid"><section class="rv-panel rv-viewport"><h2>${area}</h2><div class="rv-form">${label(t("显示变量","Map variable"),'<select id="rv-variable">'+[["sw",t("含水饱和度","Water saturation")],["so",t("含油饱和度","Oil saturation")],["pressure",t("压力","Pressure")],["k",t("渗透率","Permeability")],["phi",t("孔隙度","Porosity")]].map(x=>opt(...x)).join("")+'</select>')}${label(t("层号（从顶向底）","Layer (top to bottom)"),'<select id="rv-layer"></select>')}</div><svg id="rv-map" viewBox="0 0 600 360" role="img"></svg><small id="rv-legend"></small><p><output id="rv-cell"></output></p>
<div class="rv-form">${label(t("选格操作","Cell action"),'<select id="rv-brush">'+[["probe",t("读取单元","Inspect")],["k",t("设置渗透率","Set permeability")],["phi",t("设置孔隙度","Set porosity")],["fault",t("东面传导倍率（断层）","East-face multiplier (fault)")],["fracture",t("高渗裂缝条带（整行）","High-k fracture stripe (row)")],["inject",t("放置注入井","Place injector")],["produce",t("放置生产井","Place producer")],["remove",t("移除该格的井","Remove completion")]].map(x=>opt(...x)).join("")+'</select>')}${label(t("编辑值","Edit value"),'<input id="rv-paint" type="number" step="any" value="120">')}${label(t("格号（从 1 起）","Cell number (from 1)"),'<input id="rv-pick" type="number" min="1" step="1" value="1">')}</div><div class="rv-actions"><button id="rv-apply">${t("应用到所选格","Apply to selected cell")}</button></div><small>${t("可直接点图选格。井是单层完井；改变网格尺寸会清除手绘设置。","Click the map to select a cell. Wells complete one cell in one layer. Resizing the grid clears local edits.")}</small></section>
<section class="rv-panel rv-viewport"><h2>${t("生产响应","Production response")}</h2><div class="rv-results" id="rv-stats"></div><div class="rv-form">${label(t("曲线","Curve"),'<select id="rv-curve">'+opt("oilRate",t("日产油","Oil rate"))+opt("waterRate",t("日产水","Water rate"))+opt("recovery",t("采出比例","Recovery fraction"))+'</select>')}${label(t("井","Well"),'<select id="rv-well"></select>')}</div><svg id="rv-chart" viewBox="0 0 430 185" role="img"></svg><small id="rv-chart-note"></small><input id="rv-range" type="range" value="0" max="0" aria-label="${t("模拟时间轴","Simulation timeline")}"><div class="rv-actions"><button id="rv-play">${t("播放","Play")}</button><button id="rv-pin">${t("固定对照方案","Pin as comparison")}</button><button id="rv-export">${t("导出场与井 CSV","Export field and wells CSV")}</button></div><output id="rv-compare"></output></section></div>
<section class="rv-panel"><details><summary>${t("模型依据、验证算例和边界","Model, benchmarks and limitations")}</summary><p>${t("有限体积单元面以谐和渗透率构建传导率。压力使用隐式储集项和预条件共轭梯度迭代，水相在单元面采用上游分流量显式推进。三维网格含层间通量，地图为分层水平切片。","Cartesian finite volumes use harmonic face permeability. Pressure uses implicit storage and preconditioned conjugate gradients. Explicit water transport uses upstream fractional flow. The layered grid exchanges flux vertically; maps show horizontal slices.")}</p><p><code>V(p)=PV₀[1+(cr+cf)(p−p₀)]; qt=T λt Δp; qw=fw,up qt+T(λwλo/λt)face Δpc</code></p><p>${t("简化总压分裂，岩石和流体压缩性仅作用于总储集。统一地层体积基准，忽略重力、密度差和相别 PVT，底水由定压边界模拟。毛管压力对归一化水饱和度线性下降，Corey 指数为 2，束缚水与残余油各 0.2。裂缝以连续介质高渗条带近似。","A simplified total-pressure split applies rock and fluid compressibility to total storage. All volumes are reservoir-condition equivalents. Gravity, density contrast and phase-specific PVT are omitted. Bottom influx uses a pressure boundary. Capillary pressure decreases linearly with normalized water saturation. Both Corey exponents are two, with connate water and residual oil set to 0.2. High-permeability continuum stripes represent fractures.")}</p><p>${t("Peaceman 单格井按网格各向异性等效半径和 0.1 m 井径半径计算。生产井在最低井底压力和均分的全场产液上限之间切换。总流与相体积逐步平衡；显示所有时步最大相体积误差除以初始孔隙体积。突破以全场产出含水首次达 1% 的步末时间计。","Each Peaceman completion uses the anisotropic cell equivalent radius and a 0.1 m wellbore radius. Producers switch between minimum BHP and equal shares of the field rate limit. The balance indicator is the largest absolute phase inventory residual across steps divided by initial pore volume. Breakthrough is the first step end at which field water cut reaches 1%.")}</p><p>${t("稳定性控制按单元外流孔隙体积比 0.35、单步饱和度变化 0.1 与物理范围回退并重算。单相稳态验证为均匀直线两端定压，格心压力与解析线性剖面对比。二维两相与分层三维采用守恒、时间步与网格细化试验，结果依赖网格尺寸。","Rejected steps are halved and recomputed for a 0.35 cell outflow pore-volume threshold, a 0.1 saturation increment limit, and physical bounds. Single-phase verification compares constant-property cell-centre pressures against a linear fixed-pressure strip. Multiphase and layered runs use conservation, step refinement and spatial refinement tests. Front position is grid dependent.")}</p><p>3.0.0 · ${t("教学有限体积模型，输入上限为 1,600 格、20,000 步。","Educational finite-volume model with limits of 1,600 cells and 20,000 steps.")} <a href="https://www.sintef.no/projectweb/mrst/modules/incomp/">MRST</a> · <a href="https://www.sintef.no/projectweb/mrst/documentation/tutorials/flow-solver-with-capillary-pressure/">Capillary pressure</a> · <a href="https://doi.org/10.2118/10528-PA">Peaceman (1983)</a></p></details></section>`;
const options=$("options");
const transfer=document.createElement("button");
transfer.id="rv-transfer";transfer.textContent=t("传入生命周期项目","Send to lifecycle");
$("pin").after(transfer);transfer.onclick=()=>{
 if(!lastConfig||dirty)return;
 try{localStorage.setItem("pst3:transfer:reservoir",JSON.stringify(lastConfig));status(t("已保存油藏工况，可在生命周期项目中导入。","Reservoir case saved for import in the lifecycle project."));}
 catch{status(t("本地存储不可用。","Local storage is unavailable."),true);}
};
for(const [title,fields] of groups){
 const details=document.createElement("details"),summary=document.createElement("summary"),grid=document.createElement("div");
 summary.textContent=title;grid.className="rv-form";details.append(summary,grid);options.append(details);
 for(const [key,name,u=""] of fields){
  const l=document.createElement("label"),s=document.createElement("span"),input=document.createElement("input");s.id="rv-label-"+key;input.id="rv-"+key;input.type="number";input.step=["nx","ny","nz","seed"].includes(key)?"1":"any";input.value=model.defaults[key];l.append(s,input);grid.append(l);
 }
}
function read(){
 const c={};for(const [,fields] of groups)for(const [key,,u=""] of fields){const val=$(key).value;c[key]=val===""?NaN:Number(val)/scale(u);}
 c.cells=cells;c.faces=faces;c.single=$("phase").value==="single";
 if(wells)c.wells=wells.map(w=>({...w,value:w.type==="inject"?c.injectRate:c.producerBhp}));
 const mode=$("bc").value,bv=$("bval").valueAsNumber/scale(mode==="rate"?"m³/d":"MPa");
 c.boundaries=mode==="closed"?{}:{[mode==="bottom"?"bottom":"west"]:{type:mode==="rate"?"rate":"pressure",value:bv,water:1}};
 return c;
}
function labels(){
 for(const [,fields] of groups)for(const [key,name,u=""] of fields){$("label-"+key).textContent=name+(u?" ("+unit(u)+")":"");const [lo,hi]=model.bounds[key];$(key).min=lo*scale(u);$(key).max=hi*scale(u);}
 const b=$("bc").value;$("bval-label").hidden=b==="closed";$("bval-label").firstElementChild.textContent=b==="rate"?t("边界总入流","Total influx")+" ("+unit("m³/d")+")":t("水体绝压","Aquifer pressure")+" ("+unit("MPa")+")";
}
function status(s,warning=false){$("status").textContent=s;$("status").className=warning?"rv-warn":"";}
function stop(){clearInterval(timer);timer=null;$("play").textContent=t("播放","Play");}
function terminate(){if(worker)worker.terminate();worker=null;clearTimeout(deadline);$("cancel").disabled=true;$("run").disabled=false;}
function invalidate(){
 terminate();stop();dirty=true;$("progress").value=0;status(t("工况已更改，请运行模拟。","Case changed. Run the simulation."));visual();
}
function layerOptions(nz){if($("layer").options.length!==nz)$("layer").innerHTML=Array.from({length:nz},(_,i)=>opt(i,i+1)).join("");layer=Math.max(0,Math.min(layer,nz-1));$("layer").value=layer;}
const color=(v,lo,hi)=>{const a=Math.min(1,Math.max(0,(v-lo)/(hi-lo||1)));return `rgb(${Math.round(229-205*a)},${Math.round(240-128*a)},${Math.round(218-113*a)})`;};
function visual(){
 let g,c;
 try{c=read();g=model.configure(c);}catch(e){status(e.message,true);return;}
 layerOptions(c.nz);
 const r=dirty?null:last,fr=r?.frames[index],v=$("variable").value,A=v==="k"?g.k:v==="phi"?g.phi:v==="pressure"?(fr?.pressure||g.p):(fr?.sw||g.sw);
 const val=i=>v==="so"?1-A[i]:A[i],units=v==="k"?"mD":v==="pressure"?"MPa":"";
 let lo=v==="sw"||v==="so"?0:Infinity,hi=v==="sw"||v==="so"?1:-Infinity;
 for(let i=0;i<g.n;i++){lo=Math.min(lo,val(i));hi=Math.max(hi,val(i));}
 const map=$("map");map.replaceChildren();map.setAttribute("aria-label",area);
 const dx=600/c.nx,dy=360/c.ny,offset=layer*c.nx*c.ny,wellIDs=new Map(g.wells.map(w=>[w.cell,w.id]));
 for(let y=0;y<c.ny;y++)for(let x=0;x<c.nx;x++){
  const i=offset+y*c.nx+x,X=x*dx,Y=(c.ny-y-1)*dy;
  map.append(svg("rect",{x:X,y:Y,width:dx,height:dy,fill:color(val(i),lo,hi),stroke:i===selected?"#c96c28":"#a9bfb4","stroke-width":i===selected?3:.5}));
  if(faces[i+":0"]&&faces[i+":0"]<1)map.append(svg("line",{x1:X+dx-1,x2:X+dx-1,y1:Y,y2:Y+dy,stroke:"#703947","stroke-width":3}));
  if(wellIDs.has(i))map.append(svg("text",{x:X+dx/2,y:Y+dy*.64,"font-size":Math.min(16,dx*.38,dy*.56),"text-anchor":"middle",fill:"#13262c",stroke:"white","stroke-width":2.8,"paint-order":"stroke"},wellIDs.get(i)));
 }
 if(fr){
  // Draw bidirectional, normalized streamline segments of the instantaneous in-plane velocity.
  for(let ay=.5;ay<c.ny;ay+=Math.max(2,c.ny/5))for(let ax=.5;ax<c.nx;ax+=Math.max(2,c.nx/6)){
   let x=ax,y=ay,path="";for(let j=0;j<24;j++){
    if(x<0||y<0||x>=c.nx||y>=c.ny)break;const i=offset+Math.floor(y)*c.nx+Math.floor(x),u=fr.vx[i]/g.dx,w=fr.vy[i]/g.dy,m=Math.hypot(u,w);if(m<1e-10)break;
    path+=(j?" L ":"M ")+(x*dx).toFixed(2)+" "+((c.ny-y)*dy).toFixed(2);
    if(j===5){const a=Math.atan2(-w*dy,u*dx),X=x*dx,Y=(c.ny-y)*dy;map.append(svg("path",{d:`M ${X-5*Math.cos(a-.6)} ${Y-5*Math.sin(a-.6)} L ${X} ${Y} L ${X-5*Math.cos(a+.6)} ${Y-5*Math.sin(a+.6)}`,fill:"none",stroke:"#38474b","stroke-width":1.6}));}
    x+=u/m*.13;y+=w/m*.13;
   }
   if(path)map.append(svg("path",{d:path,fill:"none",stroke:"#38474b","stroke-width":.9,opacity:.8}));
  }
 }
 selected=Math.min(g.n-1,Math.max(0,selected));$("pick").value=selected+1;
 $("legend").textContent=t("浅色 → 深色","Light → dark")+" · "+display(lo,units)+" – "+display(hi,units)+" · "+t("箭头为层内瞬时流向。","Arrows show in-plane instantaneous flow.");
 $("cell").textContent=`#${selected+1} · k ${num(g.k[selected])} mD · φ ${num(g.phi[selected])} · ${$("variable").selectedOptions[0].text} ${display(val(selected),units)}`;
 renderChart(r);$("play").disabled=$("range").disabled=$("pin").disabled=$("export").disabled=transfer.disabled=!r;
}
function renderChart(r){
 const chart=$("chart");chart.replaceChildren();if(!r){$("stats").replaceChildren();$("chart-note").textContent="";$("compare").textContent="";return;}
 const f=r.frames[index],key=$("curve").value,well=$("well").value,stat=(l,s)=>html("div","",html("small","",l)+html("strong","",s));
 $("stats").innerHTML=stat(t("模拟日","Elapsed days"),num(f.t))+stat(t("累计产油","Cumulative oil"),display(f.cumOil,"m³"))+stat(t("采出比例","Recovery fraction"),num(f.recovery*100)+"%")+stat(t("突破日（1% 含水）","Breakthrough day (1% cut)"),r.breakthrough===null?t("时域内未达到","Not reached"):num(r.breakthrough))+stat(t("最大守恒误差 / PV","Max balance residual / PV"),r.materialError.toExponential(2));
 const value=f=>key==="recovery"?f.recovery*100:well==="field"?f[key]:f.wells.find(w=>w.id===well)?.[key==="oilRate"?"oil":"water"]||0;
 const all=reference?[r,reference]:[r],maxT=Math.max(...all.map(s=>s.frames.at(-1).t)),maxY=Math.max(.001,...all.flatMap(s=>s.frames.map(value)));
 const X=x=>45+x/maxT*375,Y=y=>150-y/maxY*120,chartUnit=key==="recovery"?"%":unit("m³/d");
 chart.append(svg("path",{d:"M45 15V150H420",fill:"none",stroke:"#517069"}));
 for(const [x,y,s] of [[45,16,chartUnit],[48,169,"0"],[345,169,num(maxT)+" d"],[48,34,num(maxY*(key==="recovery"?1:scale("m³/d")))]] )chart.append(svg("text",{x,y,fill:"#284039","font-size":12},s));
 for(const [idx,s] of all.entries()){const points=s.frames.map(f=>X(f.t)+","+Y(value(f))).join(" ");chart.append(svg("polyline",{points,fill:"none",stroke:idx?"#b16a35":"#13564e","stroke-width":2.3,"stroke-dasharray":idx?"4 3":"none"}));}
 chart.append(svg("circle",{cx:X(f.t),cy:Y(value(f)),r:4,fill:"#a44828"}));chart.setAttribute("aria-label",$("curve").selectedOptions[0].text);
 $("chart-note").textContent=t("当前帧","Current frame")+" · "+num(f.t)+" d · "+num(value(f)*(key==="recovery"?1:scale("m³/d")))+" "+chartUnit;
 $("compare").textContent=reference?t("实线为当前方案，虚线为固定对照。期末产油差 ","Solid = current, dashed = reference. Terminal oil difference ")+display(r.cumOil-reference.cumOil,"m³"):"";
}
function run(){
 terminate();stop();let c;try{c=read();model.configure(c);}catch(e){status(e.message,true);return;}
 dirty=true;visual();$("run").disabled=true;$("cancel").disabled=false;status(t("正在求解压力与饱和度…","Solving pressure and saturation…"));
 const url=URL.createObjectURL(new Blob([model.workerSource()],{type:"text/javascript"}));
 try{worker=new Worker(url);}catch(e){terminate();status(t("浏览器无法启动后台计算。","Browser could not start the worker. ")+e.message,true);return;}finally{URL.revokeObjectURL(url);}
 worker.onerror=e=>{terminate();status(e.message,true);};
 worker.onmessage=({data})=>{
  if(data.progress!==undefined){$("progress").value=data.progress;return;}
  terminate();if(data.error){status(data.error,true);return;}
  last=data.result;lastConfig=JSON.parse(JSON.stringify(c));dirty=false;index=last.frames.length-1;$("range").max=index;$("range").value=index;
  $("well").innerHTML=opt("field",t("全场","Whole field"))+last.wells.filter(w=>w.type==="produce").map(w=>opt(w.id,w.id)).join("");
  status(t("完成","Completed")+" · "+last.steps+t(" 个接受步，"," accepted steps, ")+last.rejected+t(" 次步长回退。"," rejected steps."));visual();
 };
 deadline=setTimeout(()=>{terminate();status(t("计算超时，请缩小网格或缩短时间。","Run timed out. Reduce the grid or duration."),true);},30000);
 worker.postMessage(c);
}
function apply(){
 let c,g;try{c=read();g=model.configure(c);}catch(e){status(e.message,true);return;}
 const pos=Number($("pick").value)-1;if(!Number.isInteger(pos)||pos<0||pos>=g.n){status(t("格号无效。","Invalid cell number."),true);return;}
 selected=pos;layer=Math.floor(selected/(c.nx*c.ny));const action=$("brush").value,x=$("paint").valueAsNumber;
 if(action==="probe"){visual();return;}
 if(["k","phi","fault","fracture"].includes(action)&&(!Number.isFinite(x)||x<=0||action==="phi"&&(x<.01||x>.65)||action==="fault"&&(x<.001||x>1000)||["k","fracture"].includes(action)&&x>1e6)){status(t("编辑值超出物性范围。","Edit value exceeds the property range."),true);return;}
 if(action==="fault"&&selected%c.nx===c.nx-1){status(t("最后一列没有内部东面。","The last column has no interior east face."),true);return;}
 if(action==="k"||action==="phi")cells[selected]={...cells[selected],[action]:x};
 else if(action==="fracture"){const first=selected-selected%c.nx;for(let j=0;j<c.nx;j++)cells[first+j]={...cells[first+j],k:x};}
 else if(action==="fault")faces[selected+":0"]=x;
 else {wells=g.wells.filter(w=>w.cell!==selected).map(({cell,type})=>({cell,type}));if(action!=="remove")wells.push({cell:selected,type:action});}
 invalidate();
}
$("map").onclick=e=>{const bounds=$("map").getBoundingClientRect(),c=read();const x=Math.floor((e.clientX-bounds.left)/bounds.width*c.nx),y=c.ny-1-Math.floor((e.clientY-bounds.top)/bounds.height*c.ny);if(x<0||x>=c.nx||y<0||y>=c.ny)return;$("pick").value=1+x+c.nx*(y+layer*c.ny);apply();};
$("brush").onchange=()=>{$("paint").value=({k:120,phi:.25,fracture:800,fault:.02})[$("brush").value]??1;};
$("apply").onclick=apply;$("run").onclick=run;$("cancel").onclick=()=>{terminate();status(t("计算已取消。","Run cancelled."));};
$("range").oninput=()=>{index=+$("range").value;visual();};
$("play").onclick=()=>{if(timer){stop();return;}if(index===last.frames.length-1)index=0;timer=setInterval(()=>{index=Math.min(index+1,last.frames.length-1);$("range").value=index;visual();if(index===last.frames.length-1)stop();},180);$("play").textContent=t("暂停","Pause");};
$("pin").onclick=()=>{reference=last;visual();};$("variable").onchange=visual;$("layer").onchange=()=>{layer=+$("layer").value;visual();};
$("well").onchange=$("curve").onchange=()=>renderChart(dirty?null:last);
$("export").onclick=()=>{if(!last||dirty)return;const rows=["engine,3.0.0","units,MPa and reservoir m3 per day","day,cell,pressure_MPa,Sw,So,k_mD,phi"];for(const f of last.frames)for(let i=0;i<f.sw.length;i++)rows.push([f.t,i+1,f.pressure[i],f.sw[i],1-f.sw[i],last.k[i],last.phi[i]].join(","));rows.push("","day,well,cell,oil_m3d,water_m3d,injected_m3d,BHP_MPa");for(const f of last.frames)for(const w of f.wells)rows.push([f.t,w.id,w.cell+1,w.oil,w.water,w.inj,w.bhp].join(","));const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([rows.join("\r\n")],{type:"text/csv"}));a.download="reservoir-fields-and-wells.csv";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);};
$("units").onchange=()=>{const c=read(),bc=$("bc").value,bv=$("bval").valueAsNumber/scale(bc==="rate"?"m³/d":"MPa");field=$("units").value==="field";for(const [,fields] of groups)for(const [key,,u=""] of fields)$(key).value=Number((c[key]*scale(u)).toPrecision(14));$("bval").value=Number((bv*scale(bc==="rate"?"m³/d":"MPa")).toPrecision(14));labels();visual();};
$("bc").onchange=()=>{$("bval").value=($("bc").value==="rate"?30:22)*scale($("bc").value==="rate"?"m³/d":"MPa");labels();invalidate();};
$("bval").oninput=$("phase").onchange=invalidate;
for(const [,fields] of groups)for(const [key] of fields)$(key).oninput=()=>{if(["nx","ny","nz"].includes(key)){cells={};faces={};wells=null;selected=0;}invalidate();};
$("bval").value=22;labels();visual();run();window.addEventListener("pagehide",()=>{terminate();stop();});
})();

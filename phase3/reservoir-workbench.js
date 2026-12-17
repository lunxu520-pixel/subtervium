"use strict";
(function(){
 const {t,number,val,by,fmt,select,download,csv}=Phase3Learn, S=ReservoirStudies, A=ReservoirAtlas;
 const host=by("re-lab");
 const unitMap={p:["MPa","psi",145.03773773],v:["m³","bbl",6.28981077],q:["m³/d","bbl/d",6.28981077],a:["m²","acre",1/4046.8564224],h:["m","ft",1/.3048]};
 let oilfield=false;
 const conv=(u)=>u&&oilfield?unitMap[u][2]:1,unit=u=>unitMap[u][oilfield?1:0];
 const spec=new Map();
 function num(id,z,e,value,min,max,step="any",u){
   const s={z,e,value,min,max,step,u};spec.set(id,s);
   return number(id,t(z,e)+(u?" · "+unit(u):""),value*conv(u),min*conv(u),max*conv(u),step);
 }
 const value=id=>val(id)/conv(spec.get(id)?.u);
 function switchUnits(){
   const next=by("re-units").value==="field";
   for(const [id,s] of spec){
     const input=by(id);if(!s.u||!input)continue;
     const raw=input.value,si=Number(raw)/conv(s.u),factor=next?unitMap[s.u][2]:1;
     input.parentNode.firstChild.textContent=t(s.z,s.e)+" · "+unitMap[s.u][next?1:0]+" ";
     input.min=s.min*factor;input.max=s.max*factor;input.value=raw===""?"":Number((si*factor).toPrecision(14));
   }
   oilfield=next;draw();host.dispatchEvent(new Event("re-units"));
 }
 const modes=[["layers",["三维非均质层系","3D heterogeneous layers"]],["plane",["二维井网","2D well pattern"]],["flood1d",["一维数值水驱与解析前缘","1D numerical flood and analytical front"]],["strip",["一维达西解析对照","1D Darcy benchmark"]]];
 const props=[["pressure",["地层压力","Reservoir pressure"]],["sw",["含水饱和度","Water saturation"]],["so",["含油饱和度","Oil saturation"]],["phi",["孔隙度","Porosity"]],["k",["渗透率 kx","Permeability kx"]]];
 host.innerHTML=`<div class="re-toolbar">${select("re-units",["单位制","Units"],[["si",["工程公制","Engineering metric"]],["field",["油田单位","Field units"]]])}<a href="#re-analysis">${t("解析实验 ↓","Analytical studies ↓")}</a><a href="#theory">${t("模型说明 ↓","Model notes ↓")}</a></div>
 <section class="sheet"><h2>${t("网格与井网","Grid and wells")}</h2><div class="re-fields">${select("re-mode",["实验工况","Experiment"],modes)}</div><div id="re-config"></div><div class="re-toolbar"><button id="re-run" class="re-primary">${t("运行渗流模拟","Run flow simulation")}</button><button id="re-cancel" hidden>${t("取消","Cancel")}</button><span id="re-status" role="status"></span></div></section>
 <section id="re-results" class="sheet" hidden><h2>${t("油藏场剖析","Reservoir field explorer")}</h2><div class="re-fields">${select("re-property",["显示属性","Field"],props)}<label>${t("切片层（自顶向下）","Slice layer (from top)")}<input id="re-layer" type="range" min="1" value="1"></label><label>${t("三维方位角","3D azimuth")}<input id="re-angle" type="range" min="-180" max="180" value="38"></label></div>
 <div class="re-views"><figure><figcaption>${t("分层三维网格 · 垂向放大","Exploded grid · vertical exaggeration")}</figcaption><canvas id="re-volume" aria-label="${t("可拖动旋转的三维网格","Drag to rotate the 3D grid")}"></canvas></figure><figure><figcaption>${t("平面切片 · ■ 注水井　● 生产井","Layer map · ■ Injector　● Producer")}</figcaption><canvas id="re-map" aria-label="${t("点击读取网格属性","Select a cell to inspect its properties")}"></canvas></figure></div>
 <div class="re-scale"><span id="re-low"></span><i></i><span id="re-high"></span></div><p id="re-cell"></p><div class="re-toolbar"><button id="re-play">${t("播放","Play")}</button><label>${t("模拟时间","Simulation time")} <input type="range" id="re-time" min="0" value="0"></label><output id="re-day"></output></div><p id="re-stats"></p><div id="re-profile"></div><div class="re-toolbar"><button id="re-export">${t("导出当前场 CSV","Export current field CSV")}</button><button id="re-case">${t("导出求解输入 JSON","Export solver inputs JSON")}</button></div></section>
 <section class="sheet" id="re-analysis"><h2>${t("解析模型与不确定性","Analytical models and uncertainty")}</h2><div id="re-analytical"></div></section>`;
 by("re-units").onchange=switchUnits;
 let result=null, config=null, worker=null, url=null, timer=null, cell=0, scales={};
 function configForm(){
   clear();const mode=by("re-mode").value,p=S.presets[mode],strip=mode==="strip",flood=mode==="flood1d";
   const n=(id,...args)=>num(id,...args);
   const fields=[n("nx","X 格数","X cells",p.nx,2,48,1)];
   if(!strip&&!flood)fields.push(n("ny","Y 格数","Y cells",p.ny,3,48,1));
   if(mode==="layers")fields.push(n("nz","层数","Layers",p.nz,2,6,1));
   fields.push(n("k","参考渗透率 kx (mD)","Reference kx (mD)",120,.01,1e5),
    n("phi","参考孔隙度 φ","Reference porosity φ",.23,.01,.65),
    n("initialPressure",strip?"西端压力":"中面初始压力",strip?"West pressure":"Mid-depth initial pressure",22,.1,150,"any","p"),
    n("producerBhp",strip?"东端压力":"生产井底压力",strip?"East pressure":"Producer BHP",20,.1,150,"any","p"));
   if(flood)fields.push(n("injectRate","西端注水量","West water influx",1060,1,1e5,"any","q"),n("days","模拟时长 (d)","Duration (d)",100,.01,3650));
   if(!strip&&!flood)fields.push(select("pattern",["井网","Pattern"],[["five",["中心注水、四角采油","Central injection, four corner producers"]],["pair",["一注一采","Injector–producer pair"]]]),
    n("injectX","注井相对 X","Injector relative X",.5,0,1),n("injectY","注井相对 Y","Injector relative Y",.5,0,1),
    n("injectRate","总注水量","Total injection",75,0,1e5,"any","q"),
    n("heterogeneity","非均质系数 H","Heterogeneity H",p.heterogeneity,0,2),
    n("seed","地质种子","Geology seed",42,0,2147483647,1),n("initialSw","中面初始 Sw","Mid-depth initial Sw",p.initialSw,.2,.8),
    n("days","模拟时长 (d)","Duration (d)",p.days,.01,3650));
   if(mode==="layers")fields.push(n("gradient","底面减顶面初压","Base minus top pressure",p.gradient,-20,20,"any","p"),n("swGradient","底面减顶面初始 Sw","Base minus top initial Sw",p.swGradient,-.6,.6));
   by("re-config").innerHTML=`<div class="re-fields">${fields.join("")}</div><p>${t("尺寸 480 × 320 × 12 m。","Dimensions 480 × 320 × 12 m. ")} ${flood?t("西端定流量注纯水，末格定压生产，其余面封闭。油水黏度各 1 cP，忽略毛管压与压缩性。","Pure water enters at constant rate on the west. The last cell produces at fixed BHP. Other faces are sealed. Both viscosities are 1 cP, with zero capillarity and compressibility."):strip?t("油黏度 3 cP，单相不可压；无井、无流侧边界。","Oil viscosity 3 cP. Single-phase incompressible flow, no wells, sealed lateral faces."):t("油 / 水黏度 3 / 0.7 cP。封闭外边界，逐层完井。总压缩系数 0.0013 MPa⁻¹。","Oil / water viscosity 3 / 0.7 cP. Sealed exterior, one completion per layer. Total compressibility 0.0013 MPa⁻¹.")}</p>`;
   if(!strip&&!flood)by("re-config").insertAdjacentHTML("beforeend",`<details class="re-note"><summary>${t("编辑局部网格属性","Edit local grid properties")}</summary><label>${t("每行一个单元，按 x,y,z,φ,k (mD),So,p (MPa) 输入。坐标从 1 起，列单位固定。","One cell per line: x,y,z,φ,k (mD),So,p (MPa). Indices start at 1; column units are fixed.")}<textarea id="re-overrides" rows="2" placeholder="1,1,1,0.22,150,0.72,22"></textarea></label></details>`);
   by("re-status").textContent=t("参数就绪。","Inputs ready.");
 }
 function stopPlay(){clearInterval(timer);timer=null;by("re-play").textContent=t("播放","Play");}
 function endWork(){if(worker)worker.terminate();if(url)URL.revokeObjectURL(url);worker=null;url=null;by("re-cancel").hidden=true;}
 function clear(){endWork();stopPlay();result=null;by("re-results").hidden=true;}
 function run(){
   clear();
   try{
     const opts={};for(const el of by("re-config").querySelectorAll("input,select")) opts[el.id]=el.tagName==="SELECT"?el.value:value(el.id);
     config=S.field(by("re-mode").value,opts);
     if(by("re-overrides"))S.editCells(config,by("re-overrides").value);
     url=URL.createObjectURL(new Blob([Phase3Reservoir.workerSource()],{type:"application/javascript"}));worker=new Worker(url);
     by("re-cancel").hidden=false;by("re-status").textContent=t("正在求解…","Solving…");
     worker.onerror=e=>{clear();by("re-status").textContent=e.message;};
     worker.onmessage=({data})=>{
       if(data.error){clear();by("re-status").textContent=data.error;return;}
       if(!data.result){by("re-status").textContent=t("正在求解 ","Solving ")+Math.round(data.progress*100)+"%";return;}
       endWork();result=data.result;cell=Math.floor(result.nx/2)+result.nx*Math.floor(result.ny/2);scales={};
       by("re-layer").max=result.nz;by("re-layer").value=1;
       by("re-time").max=result.frames.length-1;by("re-time").value=result.frames.length-1;
       by("re-results").hidden=false;by("re-status").textContent=t("求解完成","Solve complete")+` · ${result.steps} `+t("时间步","time steps");draw();
     };worker.postMessage(config);
   }catch(e){clear();by("re-status").textContent=e.message;}
 }
 function draw(){
   if(!result)return;
   const r=result,f=r.frames[+by("re-time").value],z=+by("re-layer").value-1,key=by("re-property").value,arr=A.series(r,key,f);
   const range=scales[key]??(scales[key]=A.extent(r,key)),factor=key==="pressure"?conv("p"):1,suffix=key==="pressure"?unit("p"):key==="k"?"mD":"";
   A.drawMap(by("re-map"),r,arr,range,z,cell);A.drawVolume(by("re-volume"),r,arr,range,+by("re-angle").value,z);
   by("re-low").textContent=fmt(range[0]*factor)+" "+suffix;by("re-high").textContent=fmt(range[1]*factor)+" "+suffix;
   const i=cell+z*r.nx*r.ny;
   by("re-cell").textContent=`(${cell%r.nx+1}, ${Math.floor(cell/r.nx)+1}, ${z+1})　φ ${fmt(r.phi[i])}　kx ${fmt(r.k[i])} mD　So ${fmt(1-f.sw[i])}　p ${fmt(f.pressure[i]*conv("p"))} ${unit("p")}`;
   by("re-day").textContent=fmt(f.t)+" d";
   const profile=by("re-profile");profile.replaceChildren();
   if(by("re-mode").value==="flood1d"){
     const analytical=S.flood({muOil:1,muWater:1,krOil:1,krWater:1,pvi:config.injectRate*f.t/r.poreVolume});
     const numerical=Array.from(f.sw,(s,i)=>[(i+.5)/r.nx,s]);
     const positions=Array.from({length:151},(_,i)=>i/150);
     if(analytical.front>0&&analytical.front<1)positions.push(analytical.front,Math.min(1,analytical.front+1e-9));
     Phase3Learn.plot(profile,[{name:t("有限体积","Finite volume"),p:numerical},{name:"Buckley–Leverett",p:positions.sort((a,b)=>a-b).map(x=>[x,analytical.saturation(x)])}],"x/L","Sw");
   }
   by("re-stats").textContent=t("累计产油（地层体积） ","Cumulative oil (reservoir volume) ")+fmt(f.cumOil*conv("v"))+" "+unit("v")+"　·　"+t("采收率 ","Recovery ")+fmt(f.recovery*100)+"%　·　"+t("最大相体积误差 / 初始孔隙体积 ","Max phase imbalance / initial PV ")+f.materialError.toExponential(2);
 }
 by("re-mode").onchange=()=>{configForm();run();};
 by("re-config").oninput=()=>{clear();by("re-status").textContent=t("参数已修改，请重新运行。","Inputs changed. Run to update.");};
 by("re-run").onclick=run;by("re-cancel").onclick=()=>{clear();by("re-status").textContent=t("已取消","Cancelled");};
 for(const id of ["re-property","re-layer","re-angle","re-time"])by(id).oninput=draw;
 by("re-map").onclick=e=>{if(!result)return;const box=e.target.getBoundingClientRect(),x=Math.min(result.nx-1,Math.floor((e.clientX-box.left)/box.width*result.nx)),y=Math.max(0,result.ny-1-Math.floor((e.clientY-box.top)/box.height*result.ny));cell=x+result.nx*y;draw();};
 const vol=by("re-volume");let start=null;
 vol.onpointerdown=e=>{start=[e.clientX,+by("re-angle").value];vol.setPointerCapture(e.pointerId);};
 vol.onpointermove=e=>{if(!start)return;by("re-angle").value=((start[1]+e.clientX-start[0]+540)%360)-180;draw();};
 vol.onpointerup=vol.onpointercancel=()=>{start=null;};
 by("re-play").onclick=()=>{if(timer){stopPlay();return;}const slider=by("re-time");if(+slider.value===+slider.max)slider.value=0;draw();
   by("re-play").textContent=t("暂停","Pause");timer=setInterval(()=>{if(+slider.value>=+slider.max){stopPlay();return;}slider.value=+slider.value+1;draw();},160);};
 by("re-export").onclick=()=>{if(!result)return;const r=result,f=r.frames[+by("re-time").value],rows=[["x_cell","y_cell","layer","time_d","phi","kx_mD","So","Sw","p_MPa"]];
   r.k.forEach((k,i)=>rows.push([i%r.nx+1,Math.floor(i/r.nx)%r.ny+1,Math.floor(i/(r.nx*r.ny))+1,f.t,r.phi[i],k,1-f.sw[i],f.sw[i],f.pressure[i]]));
   download("reservoir-field.csv",csv(rows),"text/csv;charset=utf-8");};
 by("re-case").onclick=()=>download("reservoir-solver-inputs.json",JSON.stringify({...Phase3Reservoir.defaults,...config},null,2),"application/json");
 window.addEventListener("resize",draw);configForm();run();
 globalThis.ReservoirControls={num,value,conv,unit};
})();

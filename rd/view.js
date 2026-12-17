"use strict";
(function(){
 globalThis.rdView=(r,root,{t,fmt,btn,table,$,csv,play,clear})=>{
  const c=r.inputs,el=document.createElement("section");el.className="sheet";
  const line=pts=>pts.map(p=>p.join(",")).join(" ");
  if(r.id==="sobol"){
   el.innerHTML=table(["Parameter","Sᵢ","STᵢ"],r.rows.map(([i,a,b])=>[["k","φ","μ"][i-1],a,b]));root.append(el);return
  }
  if(r.field){
   const [nx,ny,nz]=r.grid,wave=r.id==="wave",flow=wave||r.id==="cold",n=r.field.length;
   el.innerHTML=`<div class="rd-bar"><select aria-label="Property" id="rd-property">${r.fieldCols.map((f,i)=>`<option value="${i}">${f}</option>`).join("")}</select>${nz>1?'<select aria-label="Layer" id="rd-z"><option value="0">K 1</option><option value="1">K 2</option></select>':""}${btn("play",t("播放","Play"))}${btn("framecsv","CSV ↓")}${flow?"":btn("vtk","VTK ↓")}</div><label><output id="rd-time"></output><input id="rd-step" type="range" min="0" max="${n-1}" value="${n-1}"></label><div id="rd-map"></div><p id="rd-probe"></p><small>${wave?t("一维压力波 · 封闭反射边界","Acoustic wave · closed reflecting ends"):flow?t("海底管线 · 色带从上游至下游，停输时持液率为流动参考值","Line from inlet to outlet. Liquid fraction at shutdown is a flowing reference."):t("第 1 个实现 · 色标固定为全部时间步和层的范围","Realization 1 · Scale spans all times and layers")}</small>`;
   root.append(el);
   let playing=false;const ranges=r.fieldCols.map((_,j)=>{const a=r.field.flatMap(f=>f.values.map(v=>v[j]));return [Math.min(...a),Math.max(...a)]});
   function draw(){
    const k=+($("z")?.value||0),s=+$("step").value,f=r.field[s],p=+$("property").value,[lo,hi]=ranges[p],H=flow?90:300;
    $("time").textContent=`${fmt(f.t)} ${wave?"s":flow?"h":"d"}　${s+1}/${n}`;
    $("map").innerHTML=`<svg role="img" aria-label="${r.fieldCols[p]}" viewBox="0 0 640 ${H}">${f.values.slice(k*nx*ny,(k+1)*nx*ny).map((a,i)=>{
     const z=hi===lo?.5:(a[p]-lo)/(hi-lo);
     return `<rect data-i="${i}" x="${i%nx*640/nx}" y="${Math.floor(i/nx)*H/ny}" width="${640/nx}" height="${H/ny}" fill="hsl(${220-52*z} 72% ${27+41*z}%)" stroke="#9cbed8" stroke-width=".6"><title>${fmt(a[p])}</title></rect>`
    }).join("")}</svg><div class="rd-scale">${fmt(lo)}　<span></span>　${fmt(hi)}　${r.fieldCols[p]}</div>`;
    const probe=i=>{$("probe").textContent=(flow?`${fmt((i+(wave?.5:1))*r.grid[3]/1000)} km`:`I ${i%nx+1} · J ${1+Math.floor(i/nx)} · K ${k+1}`)+"　"+r.fieldCols[p]+" = "+fmt(f.values[k*nx*ny+i][p])};
    probe(0);$("map").onpointermove=$("map").onclick=e=>{if(e.target.dataset.i!=null)probe(+e.target.dataset.i)}
   }
   for(const key of ["step","property","z"])if($(key))$(key).oninput=draw;
   $("play").onclick=()=>{playing=!playing;$("play").textContent=playing?t("暂停","Pause"):t("播放","Play");if(playing)play(()=>{$("step").value=(+$("step").value+1)%n;draw()});else clear()};
   $("framecsv").onclick=()=>{const f=r.field[+$("step").value];csv("frame.csv",[wave?"seconds":flow?"hours":"days",flow?"km":"cell0",...r.fieldCols],f.values.map((a,i)=>[f.t,flow?(i+(wave?.5:1))*r.grid[3]/1000:i,...a]))};
   if(!flow)$("vtk").onclick=()=>{const a=document.createElement("a");a.download="realization-1.vtk";a.href=URL.createObjectURL(new Blob([rdVTK(r,+$("step").value)],{type:"text/plain"}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)};
   draw();return
  }
  if(r.id==="shale"){
   el.innerHTML=`<small>${t("等距裂缝与井筒 · 三维几何示意，非压裂扩展模拟","Idealized fracture geometry · not a propagation simulation")}</small><div id="rd-net"></div><label>${t("方位角","Azimuth")}<input type="range" id="rd-yaw" min="0" max="360" value="24"></label>`;
   root.append(el);
   $("yaw").oninput=()=>{
    const a=+$("yaw").value*Math.PI/180,s=Math.sin(a),co=Math.cos(a),k=565/Math.hypot(c.len,2*c.half,c.h);
    const proj=(x,y,z)=>[320+k*(x*co-y*s),155+k*(.42*(x*s+y*co)-.9*z)];
    const stations=Array.from({length:c.stages},(_,i)=>c.len*((i+.5)/c.stages-.5)).sort((a,b)=>(a-b)*s);
    $("net").innerHTML=`<svg viewBox="0 0 640 310"><rect width="640" height="310" fill="#0b192c"/>${stations.map(x=>`<polygon points="${line([[-1,-1],[1,-1],[1,1],[-1,1]].map(([y,z])=>proj(x,y*c.half,z*c.h/2)))}" fill="#16cab368" stroke="#71f5d9"/>`).join("")}<polyline fill="none" stroke="#c2dcff" stroke-width="4" points="${line([proj(-c.len/2,0,0),proj(c.len/2,0,0)])}"/></svg>`;
   };$("yaw").oninput();return
  }
  if(r.id==="beam"||r.id==="riser"){
   const beam=r.id==="beam",n=beam?r.history.length:101;
   el.innerHTML=`<small>${beam?t("一阶动力挠度","First-mode motion")+" × "+c.scale:t("归一化轴向模态 · 示意振幅 10% 杆长","Normalized axial mode · illustrative amplitude 10% of length")}</small><div id="rd-modeplot"></div><output id="rd-sample"></output><input id="rd-motion" type="range" min="0" max="${n-1}" value="${beam?25:10}">${btn("play",t("播放","Play"))}`;
   root.append(el);let playing=false;
   const stretch=beam?Math.max(90,Math.max(...r.history.map(a=>Math.abs(a[1])))*c.scale*520/c.L+18):80;
   $("motion").oninput=()=>{
    const j=+$("motion").value,val=beam?r.history[j][1]:Math.sin(2*Math.PI*j/100);
    const pts=r.rows.map(a=>[50+520*a[0]/c.L+(beam?0:52*a[2]*val),stretch+(beam?520*val*c.scale*a[4]/c.L:0)]);
    $("modeplot").innerHTML=`<svg viewBox="0 0 640 ${stretch*2}"><path d="M50 ${stretch}h520" stroke="#94a3b8" stroke-dasharray="5 4"/><polyline points="${line(pts)}" stroke="#12b8a6" stroke-width="3" fill="none"/>${pts.map(([x,y],i)=>`<circle cx="${x}" cy="${y}" r="3.5" fill="#3689ef"><title>${fmt(r.rows[i][0])} m</title></circle>`).join("")}</svg>`;
    $("sample").textContent=beam?fmt(r.history[j][0])+" s · "+fmt(val*1000)+" mm":fmt(j/100)+" T"
   };
   $("play").onclick=()=>{playing=!playing;$("play").textContent=playing?t("暂停","Pause"):t("播放","Play");if(playing)play(()=>{$("motion").value=(+$("motion").value+(beam?5:2))%n;$("motion").oninput()});else clear()};
   $("motion").oninput();return
  }
  if(r.id==="gas"||r.id==="integrity"||r.id==="field"){
   const nodes=r.id==="gas"?[[t("入口","Feed"),c.feed],[t("气相","PR gas"),r.rows.at(-1)[4]],[t("压缩","Compression"),r.metrics[3][1]],["LNG",r.metrics[0][1]],["BOG",r.metrics[2][1]]]:r.id==="integrity"?[[t("始发频率","Initiator"),c.freq],[t("共因","Common cause"),c.common],[t("监测失效","Detection PFD"),c.p1],[t("隔离失效","Isolation PFD"),c.p2],[t("后果频率","Outcome"),r.metrics[1][1]]]:[[t("注水","Injection"),r.best[0]],[t("地层","Reservoir"),r.best[1]],[t("井筒","Well"),r.best[2]],[t("管线","Line"),r.best[4]],[t("接收油率","Oil"),r.best[6]]];
   const units=r.id==="gas"?["kg/s","kg/s","kW","kg/s","kg/s"]:r.id==="field"?["m³/d","MPa","m³/d","MPa","m³/d"]:["/yr","–","–","–","/yr"];
   el.innerHTML=`<div class="rd-chain">${nodes.map(([name,x],i)=>`<span>${name}<br><b>${fmt(x)} ${units[i]}</b></span>`).join("")}</div>`;
   const topology={
    gas:t("海底来流 → 管线冷却 → PR 分离 → 气体压缩 → 液化 → LNG 与 BOG。凝液在分离器出口单独计量。","Tieback → cooling → PR separation → compression → liquefaction → LNG and BOG. Condensate leaves the separator separately."),
    field:t("注水 → 油藏 → 井筒 → 海底管线 → FPSO · 入选工况","Injection → reservoir → well → flowline → FPSO · selected case"),
    integrity:t("教学节点：管线减薄 → 失去包容。监测与隔离为两道假设屏障。若发生共因失效，两者同时不可用。","Illustrative node: wall thinning → loss of containment. Detection and isolation are hypothetical barriers. A common failure disables both.")
   };
   el.insertAdjacentHTML("afterbegin","<p>"+topology[r.id]+"</p>");
   if(r.pareto)el.innerHTML+=`<details><summary>Pareto · Qinj / Qoil</summary>${table(["Qinj","Qoil"],r.pareto.map(a=>[a[0],a[6]]))}</details>`;
   if(r.branches)el.innerHTML+=table([t("终态","Endpoint"),"yr⁻¹"],t(["监测层阻止","隔离层阻止","后果发生"],["Detection succeeded","Isolation succeeded","Consequence"]).map((n,i)=>[n,r.branches[i]]));
   root.append(el)
  }
 };
})();


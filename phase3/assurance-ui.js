"use strict";
(function(){
 const {t,by,esc,select,number,fmt:f,table,plot,csv,download,val}=Phase3Learn,D=Phase3Display,A=Assurance;
 const $=k=>by("sa-"+k),labels={},units={},groups=[
 ["工况与管线","Operating conditions",[
 ["lengthKm","管长","Length","km"],["liquidM3d","入口液量","Inlet liquid","m³/d"],["gasKgS","气体质量流量","Gas rate","kg/s"],["waterCut","含水率","Water cut","%"],["inletMPa","入口绝压","Inlet absolute P","MPa"],["inletC","入口温度","Inlet T","°C"],["seaC","海温","Sea T","°C"],["diameter","内径","Bore","m"],["insulationMm","保温厚度","Insulation","mm"],["insulationK","保温导热率","Conductivity","W/(m·K)"],["shutHours","停输时长","Shut-in","h"],["restartHours","重启时长","Restart","h"]]],
 ["物性、几何与边界","Properties, geometry and boundaries",[
 ["oilDensity","油密度","Oil density","kg/m³"],["oilVisc","入口油黏度","Oil μ at inlet","mPa·s"],["oilCold","海温油黏度","Oil μ at sea T","mPa·s"],["gasZ","给定 Z","Specified Z","–"],["gasMW","给定气体分子量","Specified gas MW","kg/kmol"],["gasCp","气体比热","Gas cp","J/(kg·K)"],["jt","气体焦汤系数","Gas JT","K/MPa"],["roughMm","粗糙度","Roughness","mm"],["wallMm","当前钢壁厚","Current wall","mm"],["jacketMm","护套厚度","Jacket","mm"],["elevationM","出口抬升","Outlet rise","m"],["sagM","中段下垂","Midline sag","m"],["shutMPa","停输绝压","Shut-in P","MPa"],["cells","网格数","Cells","–"]]],
 ["样品、测厚与段塞参数","Sample, thickness and slug inputs",[
 ["hydrateLowP","水合物 P₁","Hydrate P₁","MPa"],["hydrateLowC","平衡 T₁","Equilibrium T₁","°C"],["hydrateHighP","水合物 P₂","Hydrate P₂","MPa"],["hydrateHighC","平衡 T₂","Equilibrium T₂","°C"],["waxC","析蜡温度 WAT","Wax appearance","°C"],["asphLowP","沥青质下界","Lower onset","MPa"],["asphHighP","沥青质上界","Upper onset","MPa"],["asphTestC","沥青质试验温度","Onset test T","°C"],["asphBandC","温度容差 ±","Tolerance ±","Δ°C"],["previousMm","前次钢壁厚","Previous wall","mm"],["years","测厚间隔","Interval","yr"],["inspectionPct","测点位置","Inspection at","%"],["corrosionLimit","减薄速率阈值","Loss threshold","mm/yr"],["periodM","演示波长","Demo wavelength","m"]]]];
 const patterns={liquid:t("单液相","Liquid"),stopped:t("停输","Shut-in"),segregated:t("分离流","Segregated"),transition:t("过渡流","Transition"),intermittent:t("间歇流","Intermittent"),distributed:t("分散流","Distributed")};
 const risks={hydrate:t("水合物","Hydrate"),wax:t("析蜡","Wax"),waxTransport:t("蜡传质条件","Wax transport"),asphaltene:t("沥青质","Asphaltene"),intermittent:t("间歇流","Intermittent"),corrosion:t("测厚超限","Wall loss")};
 const stages={steady:t("稳态","Steady"),shutdown:t("停输","Shut-in"),restart:t("重启","Restart")};
 const grid=html=>`<div class="sa-grid">${html}</div>`,stats=a=>grid(a.map(([k,v])=>`<div class="sa-card">${k}<strong>${v}</strong></div>`).join(""));
 let field=false,result,timer,delay,slugTimer;
 const materials=[["low",.155,t("复合发泡聚丙烯","Syntactic PP")],["mid",.17,t("泡沫聚丙烯","PP foam")],["high",.215,t("实心聚丙烯","Solid PP")]];
 const unit=u=>D.label(u,field),fmt=(x,u)=>x==null?"—":f(D.value(x,u,field)),show=(x,u)=>x==null?"—":fmt(x,u)+" "+unit(u);
 const btn=(id,text)=>`<button type="button" id="sa-${id}">${text}</button>`;
 const defs=groups.map(([zh,en,list],i)=>`<details ${i?"":"open"}><summary>${t(zh,en)}</summary>${grid(list.map(([k,z,e,u])=>{
   labels[k]=t(z,e);units[k]=u;return number("sa-"+k,labels[k],A.defaults[k],...A.ranges[k],k==="cells"?1:"any").replace(" <input",` <small id="sa-u-${k}"></small> <input`);
 }).join(""))}</details>`).join("");
 $("app").innerHTML=`<section class="sheet"><div class="sa-row">${btn("mix",t("湿气混输","Wet multiphase"))}${btn("oil",t("单相原油","Single-phase oil"))}${btn("water",t("清水基准","Water benchmark"))}<a href="#sa-method">${t("教学数据与假设","Teaching assumptions")}</a></div>
 <div id="sa-input">${grid(select("sa-unit",t("显示单位","Units"),[["si","SI"],["field",t("油田制","Field")]])+select("sa-gasModel",t("气相物性","Gas properties"),[["PR",t("甲烷 · PR","Methane · PR")],["SRK",t("甲烷 · SRK","Methane · SRK")],["fixed",t("给定 Z 和分子量","Fixed Z and MW")]]))}
 ${defs}</div><p role="status" id="sa-status"></p></section>
 <div id="sa-results"><section class="sheet">
 <div class="sa-row"><h2>${t("管线时空剖面","Flowline profile")}</h2>${btn("play",t("播放","Play"))}${btn("csv",t("导出全部帧 CSV","Export all frames CSV"))}</div>
 <div class="sa-row">${Object.keys(stages).map(k=>btn(k,stages[k])).join("")}</div>
 <label><strong id="sa-clock"></strong><input id="sa-frame" type="range" min="0" value="0"></label>
 <div id="sa-head"></div><div id="sa-strip"></div>
 <p class="sa-key"><b>■</b> ${t("触发","Flagged")}　<span>■</span> ${t("未触发","Clear screen")}　■ ${t("样品范围外或无测点","Outside sample / no reading")}</p>
 <label><strong id="sa-loc"></strong><input type="range" id="sa-station" min="0" value="0"></label>
 <div id="sa-read"></div><p id="sa-alert"></p>
 <p>${t("沿程 Q 为当地温压下的总体积流量。点选剖面定位，或用滑块逐站检查。水合物温差取流体温度减平衡温度，析蜡温差取壁温减 WAT。","Q is the local total volumetric rate. Select the profile or scrub the station slider. Hydrate margin is bulk T minus equilibrium T. Wax margin is wall T minus WAT.")}</p>
 </section><section class="sheet"><h2>${t("间歇流单元","Intermittent flow cell")}</h2>
 <div id="sa-slug"></div>${btn("animate",t("播放段塞","Animate plugs"))}<label id="sa-cycle">${t("平移一个波长","Translate one wavelength")}<input type="range" id="sa-motion" min="0" max="100" value="0"></label>
 <p>${t("气体掠过液膜 → 界面波长大 → 液桥形成 → 液塞前移。拖动滑块查看液塞与气囊交替。填充高度表示持液率，动画每 5 秒循环一次，物理周期另行计算。","Gas over film → wave growth → liquid bridging → plug transport. Fill height shows holdup. Playback loops every 5 seconds. The physical period is calculated separately.")}</p></section>
 <section class="sheet"><h2>${t("材料与厚度对比","Insulation study")}</h2>
 <p>${t("选择示例导热率或在上方输入实测值。对比固定厚度下的热阻与停输末温度。仅改变导热率，保温层体积热容保持相同。","Choose illustrative conductivity or enter measured data above. Compare thermal resistance and final shut-in temperature at each thickness. Volumetric heat capacity is held constant.")}</p>
 <div class="sa-row">${materials.map(([id,k,name])=>btn(id,name+" · "+k)).join("")} W/(m·K)</div>
 <p><a href="https://www.socotherm.com/pdf/wetisokote.pdf">Wetisokote · ASTM C518</a> · ${t("选取材料资料区间中值。图中 * 表示当前厚度。未考虑高压吸水、老化和压缩。","Midpoints of published conductivity ranges. * marks the current thickness. Water absorption, aging and compression are omitted.")}</p><div id="sa-materials"></div>
 <div id="sa-compare"></div><div id="sa-table"></div></section></div>`;
 const keys=Object.keys(labels);
 function apply(data){
   field=$("unit").value==="field";
   for(const k of keys){
     const el=$(k),u=units[k],[a,b]=A.ranges[k];
     $("u-"+k).textContent=unit(u);
     el.min=D.value(a,u,field)-(k==="cells"?0:1e-10);el.max=D.value(b,u,field)+(k==="cells"?0:1e-10);
     el.value=data[k]==null?"":+D.value(data[k],u,field).toPrecision(13);
   }
   $("gasModel").value=data.gasModel;
 }
 function read(checked=true){
   const c={gasModel:$("gasModel").value};
   for(const k of keys){
     const e=$(k),[a,b]=A.ranges[k];
     if(e.disabled&&checked)continue;
     const x=checked?val(e.id):e.value===""?null:+e.value;
     const v=x===null?null:D.raw(x,units[k],field);
     c[k]=checked?Math.max(a,Math.min(b,v)):v;
   }
   return c;
 }
 const frame=()=>result.frames[+$("frame").value],sample=()=>frame().profile[+$("station").value];
 function stop(){clearInterval(timer);timer=null;$("play").textContent=t("播放","Play");}
 function strip(){
   const {profile:a}=frame(),index=+$("station").value,n=a.length-1;
   const x=i=>100*i/n;
   const lines=[["t","T","°C","#b65426"],["p","P","MPa","#12645e"],["q","Q","m³/d","#3864a0"]];
   let html="";
   for(const [key,label,u,color] of lines){
     const values=a.map(s=>s[key]),max=Math.max(...values),min=Math.min(...values);
     const y=v=>max-min<1e-9?24:43-38*(v-min)/(max-min);
     html+=`<div class="sa-track"><span>${label} · ${unit(u)}<br><small>${fmt(min,u)} – ${fmt(max,u)}</small></span><svg viewBox="0 0 100 48" preserveAspectRatio="none"><path d="M0 24h100" stroke="#d6e3df" vector-effect="non-scaling-stroke"/><polyline points="${values.map((v,i)=>x(i)+","+y(v)).join(" ")}" stroke="${color}" fill="none" stroke-width="2.5" vector-effect="non-scaling-stroke"/></svg></div>`;
   }
   for(const [k,label] of Object.entries(risks)){
     const blocks=a.map((s,i)=>`<rect x="${Math.max(0,x(i-.5))}" y="0" width="${(i===0||i===n?50:100)/n+.01}" height="10" fill="${s.risk[k]===null?"#c3ced0":s.risk[k]?"#be5028":"#459787"}"/>`).join("");
     html+=`<div class="sa-track sa-risk"><span>${label}</span><svg viewBox="0 0 100 10" preserveAspectRatio="none">${blocks}</svg></div>`;
   }
   $("strip").style.setProperty("--pos-number",index/n);
   $("strip").innerHTML=html+`<div class="sa-track"><span>${unit("km")}</span><div class="sa-axis">${[0,.25,.5,.75,1].map(v=>`<span>${fmt(v*result.c.lengthKm,"km")}</span>`).join("")}</div></div>`;
 }
 function pauseSlug(){
   clearInterval(slugTimer);slugTimer=null;$("animate").textContent=t("播放段塞","Animate plugs");
 }
 $("animate").onclick=()=>{
   if(slugTimer)return pauseSlug();
   $("animate").textContent=t("暂停段塞","Pause plugs");
   slugTimer=setInterval(()=>{$("motion").value=(+$("motion").value+1)%100;slug();},50);
 };
 function slug(){
   const r=sample(),length=result.c.periodM,model=A.slug(r,length,0);
   $("cycle").hidden=$("animate").hidden=!model;
   if(!model){pauseSlug();$("slug").textContent=t("当前位置未判为间歇流。选择湿气混输稳态算例查看动画。","No intermittent regime here. Choose steady wet multiphase flow to explore.");return;}
   const time=+$("motion").value*model.period/100,{film,plug,fraction,offset}=A.slug(r,length,time);
   const rect=(x,w,h)=>`<rect x="${x}" width="${w}" y="${70*(1-h)}" height="${70*h}" fill="#126d68"/>`;
   $("slug").innerHTML=`<svg viewBox="0 0 600 70" role="img" aria-label="λ = ${f(r.liquidFrac)}"><rect width="600" height="70" fill="#cde8ed"/>${rect(0,600,film)}${[-1,0,1,2].map(i=>rect(300*(i+offset),300*fraction,plug)).join("")}</svg>
   <p>λ = ${f(r.liquidFrac)} · ${t("演示波长","Demo wavelength")} ${show(length,"m")} · ${t("演示周期","Demo period")} ${f(model.period)} s · t = ${f(time)} s</p>`;
 }
 function locate(){
   const r=sample(),c=result.c,site=Math.round(c.cells*c.inspectionPct/100);
   $("strip").style.setProperty("--pos-number",(+$("station").value)/c.cells);
   $("loc").textContent=`${t("里程","Station")} ${show(r.km,"km")} · ${patterns[r.pattern]}`;
   $("read").innerHTML=stats([[t("流体温度","Bulk T"),show(r.t,"°C")],[t("内壁温度","Inner wall"),show(r.wall,"°C")],[t("绝压","Absolute P"),show(r.p,"MPa")],["Q",show(r.q,"m³/d")],[t("混合流速","Speed"),show(r.speed,"m/s")],["Z",f(r.z)],["Re / Fr",r.speed?f(r.re)+" / "+f(r.fr):"—"],["λ",r.speed?f(r.liquidFrac):"—"],[t("水合物温差","Hydrate ΔT"),show(r.hydMargin,"Δ°C")],[t("析蜡温差","Wax ΔT"),show(r.waxMargin,"Δ°C")]]);
   const hits=Object.keys(risks).filter(k=>r.risk[k]).map(k=>risks[k]);
   $("alert").textContent=t("本站触发","Station flags")+" · "+(hits.join(" / ")||"—")+"　|　"+t("测厚位置","Inspection")+" "+show(frame().profile[site].km,"km")+" · "+show(c.thicknessLoss,"mm/yr")+" "+(c.thicknessLoss>=c.corrosionLimit?t("达到阈值","At or above threshold"):t("低于阈值","Below threshold"));
   slug();
 }
 function draw(){
   const s=frame(),end=s.profile.at(-1);
   $("clock").textContent=`${stages[s.stage]} · ${f(s.hours)} h`;
   $("head").innerHTML=stats([[t("出口温度","Outlet T"),show(end.t,"°C")],[t("净压降","Net ΔP"),show(s.profile[0].p-end.p,"MPa")],[t("摩阻压降","Friction"),show(s.friction,"MPa")],[t("高程压降","Elevation"),show(s.gravity,"MPa")]]);
   strip();locate();
 }
 function compare(){
   const rows=A.compare(result.c),c=result.c;
   const sweep=materials.map(([,k,name])=>{
     const r=A.compare({...c,insulationK:k}).find(r=>r.mm===c.insulationMm);
     return [name,k,fmt(r.t,"°C"),fmt(r.cold,"°C")];
   });
   $("materials").innerHTML=table([t("当前厚度","At current thickness")+" · "+show(c.insulationMm,"mm"),"k",t("稳态","Steady")+" / "+unit("°C"),t("停输末","Shut-in end")+" / "+unit("°C")],sweep);
   const curve=(k,name)=>({name,dots:true,p:rows.filter(r=>!r.error).map(a=>[D.value(a.mm,"mm",field),D.value(a[k],"°C",field)])});
   plot($("compare"),[curve("t",t("稳态出口","Steady outlet")),curve("cold",t("停输后出口","Shut-in outlet")+" · "+c.shutHours+" h")],unit("mm"),unit("°C"));
   $("table").innerHTML=table([t("厚度","Thickness")+" / "+unit("mm"),"R′ / K·m W⁻¹",t("稳态","Steady")+" / "+unit("°C"),t("停输末","Shut-in end")+" / "+unit("°C")],rows.map(a=>[fmt(a.mm,"mm")+(a.mm===c.insulationMm?" *":""),a.error||f(a.R),fmt(a.t,"°C"),fmt(a.cold,"°C")]));
 }
 function solve(reset=false){
   stop();pauseSlug();clearTimeout(delay);
   try{
     $("gasZ").disabled=$("gasMW").disabled=$("gasModel").value!=="fixed";
     result=A.run(read());
     $("frame").max=result.frames.length-1;$("station").max=result.c.cells;
     if(reset){$("frame").value=0;$("station").value=Math.round(result.c.cells*.75);$("motion").value=0;}
     for(const k of Object.keys(stages))$(k).disabled=!result.frames.some(s=>s.stage===k);
     $("status").textContent=t("教学模拟 · 仅用于筛查，压力均为绝压。","Teaching simulation · Screening only. Absolute pressures.")+" "+result.frames.length+t(" 帧"," frames")+" · "+result.c.cells+t(" 个管段"," cells");
     $("results").hidden=false;$("csv").disabled=false;compare();draw();
   }catch(e){result=null;$("results").hidden=true;$("csv").disabled=true;$("status").textContent=e.message;}
 }
 function preset(extra){apply({...A.defaults,...extra});solve(true);}
 $("mix").onclick=()=>preset({});
 $("oil").onclick=()=>preset({gasKgS:0,waterCut:0});
 $("water").onclick=()=>preset({gasKgS:0,waterCut:100,sagM:0,elevationM:0,liquidM3d:2000});
 $("input").oninput=e=>{
   stop();clearTimeout(delay);
   if(e.target===$("unit"))apply(read(false));
   $("csv").disabled=true;$("status").textContent=t("计算中…","Computing…");
   delay=setTimeout(()=>solve(),110);
 };
 for(const [id,k] of materials)$(id).onclick=()=>{$("insulationK").value=k;solve();};
 $("motion").oninput=()=>{pauseSlug();slug();};
 $("frame").oninput=()=>{stop();draw();};$("station").oninput=locate;
 $("strip").onclick=e=>{
   const svg=e.target.closest("svg");if(!svg)return;
   const r=svg.getBoundingClientRect();$("station").value=Math.round((e.clientX-r.left)/r.width*result.c.cells);locate();
 };
 for(const k of Object.keys(stages))$(k).onclick=()=>{stop();$("frame").value=result.frames.findLastIndex(s=>s.stage===k);draw();};
 $("play").onclick=()=>{
   if(timer)return stop();
   if(+$("frame").value===result.frames.length-1)$("frame").value=0;
   $("play").textContent=t("暂停","Pause");draw();
   timer=setInterval(()=>{if(+$("frame").value>=result.frames.length-1)return stop();$("frame").value=+$("frame").value+1;draw();},300);
 };
 $("csv").onclick=()=>{
   if(!result)return;
   const rows=[["stage","hours","km","fluid_C","wall_C","absolute_MPa","actual_m3_d","speed_m_s","Z","pattern","Re","Fr","lambda","hydrate_margin_K","wax_margin_K","loss_mm_y",...Object.keys(risks)]];
   for(const a of result.frames)for(const r of a.profile)rows.push([a.stage,a.hours,r.km,r.t,r.wall,r.p,r.q,r.speed,r.z,r.pattern,r.speed?r.re:null,r.speed?r.fr:null,r.speed?r.liquidFrac:null,r.hydMargin,r.waxMargin,r.risk.corrosion===null?null:result.c.thicknessLoss,...Object.keys(risks).map(k=>r.risk[k]===null?"NA":+r.risk[k])]);
   download("Subsea-flow-assurance-SI.csv",csv(rows),"text/csv;charset=utf-8");
 };
 preset({});
})();

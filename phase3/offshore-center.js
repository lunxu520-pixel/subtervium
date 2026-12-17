"use strict";
(function(){
 const {t,en,by,number,select,fmt,esc,csv,download,table}=Phase3Learn,C=OffshoreCatalog,M=OffshoreModel,l=s=>s.split("|")[en?1:0];
 const scene=OffshoreScene(by("oc-canvas"),pick);
 const stream={production:t("生产物流","Production"),returns:t("钻井返流","Drilling returns"),control:t("控制服务","Control services")};
 function pick(id){
   by("oc-device").value=id;scene.select(id);
   const [name,...notes]=C.equipment[id],detail=by("oc-detail");
   const connections=(direction)=>C.links.filter(e=>e[direction]===id).map(e=>{const k=e[1-direction];return `<button type="button" data-peer="${k}">${l(C.equipment[k][0])} · ${stream[e[2]]}</button>`;}).join("");
   const before=connections(1),after=connections(0);
   detail.innerHTML=`<h3>${l(name)}</h3><dl>${[t("结构","Structure"),t("工作原理","Operating principle"),t("关键规格与单位","Specification parameters"),t("常见故障与约束","Failure modes and constraints")].map((k,i)=>`<dt>${k}</dt><dd>${l(notes[i])}</dd>`).join("")}</dl><p><strong>${t("图中设备的教学假设","Illustrative equipment parameters")}</strong><br>${l(C.examples[id])}</p><div class="oc-peers">${before?`<strong>${t("上游接口","Incoming interfaces")}</strong>${before}`:""}${after?`<strong>${t("下游接口","Outgoing interfaces")}</strong>${after}`:""}</div>`;
   for(const b of detail.querySelectorAll("[data-peer]"))b.onclick=()=>pick(b.dataset.peer);
 }
 by("oc-left").onclick=()=>scene.rotate(-20);by("oc-right").onclick=()=>scene.rotate(20);by("oc-reset").onclick=()=>scene.reset();
 by("oc-device").onchange=e=>pick(e.target.value);pick("tree");
 const fields={},units={depth:["m","ft",1/.3048],oil:["10⁶ Sm³","MMstb",6.28981077],shore:["km","mi",1/1.609344],route:["km","mi",1/1.609344],rate:["Sm³/d","stb/d",6.28981077],hs:["m","ft",1/.3048],current:["m/s","ft/s",1/.3048],speed:["m/s","ft/s",1/.3048]};
 let field=false;
 function input(key,z,e,def,lo,hi,u,step="any"){
   fields[key]={key,z,e,lo,hi,u};
   return number("oc-"+key,t(z,e)+(u?" ("+units[u][0]+")":""),def,lo,hi,step);
 }
 function get(key){
   const spec=fields[key],el=by("oc-"+key);
   if(!el.value.trim()||!Number.isFinite(el.valueAsNumber))throw RangeError(t("请检查 ","Check ")+t(spec.z,spec.e));
   const val=el.valueAsNumber/(spec.u&&field?units[spec.u][2]:1),tol=1e-12*Math.max(1,Math.abs(val));
   if(val<spec.lo-tol||val>spec.hi+tol||(el.step==="1"&&!Number.isInteger(val)))throw RangeError(t(spec.z,spec.e)+" ∉ ["+fmt(+el.min)+", "+fmt(+el.max)+"]");
   return Math.min(spec.hi,Math.max(spec.lo,val));
 }
 function quantity(v,u){return fmt(v*(field?units[u][2]:1))+" "+units[u][field?1:0];}
 const d=M.defaults;
 const host=by("oc-screen");
 const opts=(id,z,e,options)=>select("oc-"+id,[z,e],options);
 const choices=[["yes",["有","Yes"]],["no",["无","No"]]];
 host.innerHTML=`<div class="oc-bar">${opts("units","全页显示单位","Page display units",[["si",["工程公制","Metric"]],["field",["油田单位","Field units"]]])}${opts("case","教学工况","Teaching case",[["deep",["深水卫星田","Deepwater satellite"]],["shelf",["浅水大陆架","Shallow shelf"]],["remote",["远海独立开发","Remote standalone field"]],["custom",["自定义工况","Custom case"]]])}</div><div class="oc-fields">${[
 input("depth","水深","Water depth",d.depth,5,4500,"depth"),input("oil","可采油量","Recoverable oil",d.oil,.001,2000,"oil"),input("years","折算生产年限 (yr)","Equivalent producing years (yr)",d.years,1,50),
 input("wellRate","单井等效产油量","Equivalent oil per well",d.wellRate,1,100000,"rate"),input("shore","距岸距离","Distance offshore",d.shore,0,2000,"shore"),input("route","到既有设施的回接长度","Tieback route to host",d.route,0,500,"route"),
 input("hs","有效波高 Hs","Significant wave height Hs",d.hs,0,25,"hs"),input("current","海流速度","Current speed",d.current,0,5,"current"),opts("soil","海床条件","Seabed conditions",[["surveyed",["已勘察、相对平缓","Surveyed, relatively level"]],["unknown",["资料不足 / 土层不均","Uncertain or variable soil"]],["slope",["陡坡 / 稳定性存疑","Slope or instability"]]]),
 opts("host","可用接收设施","Available host",choices),input("spare","接收设施剩余油处理能力","Spare host oil capacity",d.spare,0,1e6,"rate"),opts("exportLine","已有输油干线","Available oil export line",choices)].join("")}</div><div id="oc-screen-output" aria-live="polite"></div><button id="oc-save">${t("导出工况与筛选依据 CSV","Export inputs and screening basis CSV")}</button>`;
 by("oc-exportLine").value=d.exportLine;
 const names=Object.fromEntries(C.platforms.map(([id,n])=>[id,l(n)]));names.tie=t("水下回接至既有设施","Subsea tieback to existing host");
 const rule=k=>l(M.rules[k]);let screenRows=[];
 function screen(){
   const out=by("oc-screen-output");screenRows=[];by("oc-save").disabled=true;
   try{
     const x={};for(const key of Object.keys(d))x[key]=fields[key]?get(key):by("oc-"+key).value;
     const r=M.screen(x),ok=r.choices.filter(c=>!c.blocks.length),excluded=r.choices.filter(c=>c.blocks.length);
     const resultCard=c=>`<article><h4>${names[c.id]}</h4><ul>${[...c.blocks,...c.basis,...c.review].map(k=>`<li>${rule(k)}</li>`).join("")}</ul></article>`;
     out.innerHTML=`<div class="oc-metrics">${metric(t("等效日产油","Equivalent oil rate"),quantity(r.rate,"rate"))}${metric(t("生产井概算","Indicative producers"),r.wells)}${metric(t("海底静水表压","Seabed gauge pressure"),fmt(field?r.head*145.03773773:r.head)+(field?" psi":" MPa"))}</div><h3>${t("进入概念比较","Concepts to carry forward")} (${ok.length})</h3><div class="oc-cards" id="oc-candidates">${ok.map(resultCard).join("")||t("本组输入超出全部教学方案的适用条件。","No concept meets this set of teaching assumptions.")}</div>${excluded.length?`<details class="oc-stage"><summary>${t("暂未进入的方案及原因","Screened-out concepts and reasons")} (${excluded.length})</summary><div class="oc-cards">${excluded.map(resultCard).join("")}</div></details>`:""}<p><strong>${t("钻井阶段","Drilling phase")}</strong> · ${rule(r.rig)} ${x.soil!=="surveyed"?rule(x.soil==="slope"?"slope":"seabed"):""}</p>`;
     const exportUnits={depth:"m",oil:"million_Sm3",years:"yr",wellRate:"Sm3/d",shore:"km",route:"km",hs:"m",current:"m/s",spare:"Sm3/d"};
     screenRows=[["input","value","unit"],...Object.entries(x).map(([k,v])=>[k,v,exportUnits[k]||""]),["equivalent_oil",r.rate,"Sm3/d"],["producers",r.wells,"count"],["seabed_gauge_pressure",r.head,"MPa"],["drilling",rule(r.rig)],[],["concept","carried_forward","exclusion","basis","review"],...r.choices.map(c=>[names[c.id],!c.blocks.length,...[c.blocks,c.basis,c.review].map(a=>a.map(rule).join(" | "))])];
     by("oc-save").disabled=false;
   }catch(e){out.textContent=e.message;}
 }
 function metric(k,v){return `<div><small>${esc(k)}</small><strong>${esc(v)}</strong></div>`;}
 host.querySelector(".oc-fields").oninput=()=>{by("oc-case").value="custom";screen();};
 by("oc-case").onchange=e=>{
   if(e.target.value==="custom")return;
   const x={...d,...({shelf:{depth:75,oil:38,shore:42,route:18,hs:3,current:.4,host:"no",exportLine:"yes"},remote:{depth:2200,oil:75,shore:320,route:110,current:1.3,soil:"unknown",hs:8,host:"no"}}[e.target.value]||{})};
   for(const [k,v] of Object.entries(x)){const u=fields[k]?.u;by("oc-"+k).value=u&&field?v*units[u][2]:v;}screen();
 };
 by("oc-save").onclick=()=>download("offshore-concepts.csv",csv(screenRows),"text/csv;charset=utf-8");
 // Depth increases down the display, matching a geological section.
 function section(rows){
   const W=700,H=224,L=73,R=18,T=26,B=36,extent=rows.at(-1).x-rows[0].x,max=Math.max(...rows.map(p=>p.bottom)),sx=x=>L+(x-rows[0].x)/extent*(W-L-R),sy=z=>T+z/max*(H-B-T);
   const keys=["floor","roof","bottom"],colors=["#4a8c97","#b26729","#863d3c"],labels=[t("海床","Seabed"),t("储层顶","Reservoir top"),t("储层底","Reservoir base")];
   const points=key=>rows.map(p=>[sx(p.x),sy(p[key])].join(",")).join(" ");
   const reservoir=points("roof")+" "+rows.slice().reverse().map(p=>[sx(p.x),sy(p.bottom)].join(",")).join(" ");
   const display=z=>fmt(field?z/.3048:z),unit=field?"ft":"m";
   return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${t("解释层位深度剖面","Interpreted depth section")}"><rect width="700" height="224" fill="#f1f6f3"/><polygon points="${L},${T} ${W-R},${T} ${rows.slice().reverse().map(p=>[sx(p.x),sy(p.floor)].join(",")).join(" ")}" fill="#c1e1e2"/><polygon points="${reservoir}" fill="#edd1ad"/>${[0,.5,1].map(v=>`<path d="M${L} ${sy(v*max)}h${W-L-R}" stroke="#bdcec7" stroke-dasharray="3 4"/><text x="${L-5}" y="${sy(v*max)+4}" text-anchor="end">${display(v*max)}</text>`).join("")}${keys.map((k,i)=>`<polyline fill="none" stroke="${colors[i]}" stroke-width="2.5" points="${points(k)}"/>`).join("")}<text x="8" y="15">z (${unit}) ↓</text><text x="${L}" y="${H-9}">${quantity(rows[0].x,"route")}</text><text x="${W-R}" y="${H-9}" text-anchor="end">${quantity(rows.at(-1).x,"route")}</text></svg><p>${labels.map((n,i)=>`<span style="color:${colors[i]}">● ${n}</span>`).join("　")}</p>`;
 }
 const seismicHost=by("oc-seismic");
 seismicHost.innerHTML=`<div class="oc-fields">${[input("vw","海水声速","Water velocity",1500,1300,1700,"speed"),input("vo","上覆层速度","Overburden velocity",2400,1000,6500,"speed"),input("vr","储层速度","Reservoir velocity",3000,1000,6500,"speed"),input("hz","主频 (Hz)","Dominant frequency (Hz)",30,5,180)].join("")}</div><label>${t("每行依次为测线位置 km、海床 / 储层顶 / 底双程走时 ms；列单位固定。","Each row contains distance in km and seabed / top / base TWT in ms; these column units are fixed.")}<textarea id="oc-picks" rows="5" spellcheck="false"></textarea></label><div class="oc-bar"><button id="oc-example">${t("载入教学拾取","Load example picks")}</button><button id="oc-depth-csv">${t("导出层位 CSV","Export horizon CSV")}</button></div><div id="oc-section"></div>`;
 by("oc-picks").value=M.defaultPicks;let picks=[];
 function seismic(){
   const out=by("oc-section");picks=[];by("oc-depth-csv").disabled=true;
   try{picks=M.horizons(by("oc-picks").value,get("vw"),get("vo"),get("vr"),get("hz"));
     const crest=picks.reduce((a,b)=>a.roof<b.roof?a:b),thin=picks.filter(p=>p.thin).length;
     out.innerHTML=section(picks)+`<div class="oc-metrics">${metric(t("最浅拾取顶深","Shallowest picked top"),quantity(crest.roof,"depth"))}${metric(t("四分之一波长","Quarter wavelength"),quantity(crest.resolution,"depth"))}${metric(t("低于分辨尺度的点","Picks below tuning scale"),thin+" / "+picks.length)}</div>`;
     by("oc-depth-csv").disabled=false;
   }catch(e){out.textContent=e.message;}
 }
 seismicHost.oninput=seismic;by("oc-example").onclick=()=>{by("oc-picks").value=M.defaultPicks;seismic();};
 by("oc-depth-csv").onclick=()=>download("offshore-horizons.csv",csv([["x_km","seabed_TWT_ms","top_TWT_ms","base_TWT_ms","seabed_m","top_m","base_m","thickness_m","resolution_m","below_resolution"],...picks.map(p=>[p.x,p.bed,p.top,p.base,p.floor,p.roof,p.bottom,p.thickness,p.resolution,p.thin])]),"text/csv;charset=utf-8");
 const ch=by("oc-closure");
 ch.innerHTML=`<div class="oc-fields">${[input("common","井封堵与共同拆除费 (M USD)","Well P&A and common removal (M USD)",35,0,10000),input("dayrate","作业船费 (M USD/d)","Vessel cost (M USD/d)",.15,0,10),input("lift","全线回收船天 (d)","Recovery vessel days (d)",80,0,3000),input("leave","留置清洗与处置船天 (d)","In-situ cleaning/disposition days (d)",25,0,3000),input("monitor","留置年监测费 (M USD/yr)","In-situ monitoring (M USD/yr)",.25,0,100),input("term","留置监测年限 (yr)","In-situ monitoring years (yr)",15,0,100,undefined,1),input("disc","实际折现率 (%)","Real discount rate (%)",4,0,30)].join("")}</div><div id="oc-closure-output" aria-live="polite"></div><p>${t("以同一基准年美元计。共同成本包含两案相同的调查与清场费用；差异项仅含船天与留置后的年末监测。未纳入残值、税费或事故成本。","Constant base-year USD. Common costs include surveys and clearance shared by both alternatives. Differential costs cover vessel days and end-of-year in-situ monitoring. Salvage, taxes and incident costs are excluded.")}</p>`;
 function closure(){const out=by("oc-closure-output");try{const x=Object.fromEntries(["common","dayrate","lift","leave","monitor","term","disc"].map(k=>[k,get(k)])),r=M.closure(x);
 out.innerHTML=`<div class="oc-metrics">${metric(t("回收方案现值","Recovery scope PV"),fmt(r.recover)+" M USD")}${metric(t("留置方案现值","In-situ scope PV"),fmt(r.retain)+" M USD")}${metric(t("其中监测现值","Monitoring PV"),fmt(r.monitorPV)+" M USD")}</div>`;}catch(e){out.textContent=e.message;}}
 ch.oninput=closure;
 by("oc-units").onchange=()=>{
   const next=by("oc-units").value==="field";
   for(const [key,s] of Object.entries(fields)){if(!s.u)continue;const el=by("oc-"+key),pair=units[s.u],mult=next?pair[2]:1,raw=el.value,canonical=+raw/(field?pair[2]:1);
     el.parentElement.firstChild.textContent=t(s.z,s.e)+" ("+pair[next?1:0]+") ";el.min=s.lo*mult;el.max=s.hi*mult;el.value=raw===""?"":Number((canonical*mult).toPrecision(15));}
   field=next;screen();seismic();
 };screen();seismic();closure();
})();

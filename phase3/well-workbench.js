"use strict";
(function(){
 const {t,by,fmt,esc,number,select,table,plot,csv,download}=Phase3Learn,M=WellEngineering,U=studyUnits;
 const ids=["md","water","mud","q","pipe","id","hole"];
 let field=false,r=null,selected=1,rotation=25,tilt=24,drag=null,timer;
 const convert=(value,key)=>U.display(value,key,field),unit=key=>U.label(key,field);
 const show=(x,k)=>x===null?"—":fmt(convert(x,k))+" "+unit(k);
 const inputs=keys=>`<div class="dw-fields">${keys.map(k=>{const [v,a,b,u,z,e]=M.fields[k];return number("dw-"+k,t(z,e)+" ("+unit(u)+")",v,a,b);}).join("")}</div>`;
 const group=(z,e,keys)=>`<details><summary>${t(z,e)}</summary>${inputs(keys)}</details>`;
 const mode=select("dw-mode",["轨迹设计","Trajectory"],[["horizontal",["水平井","Horizontal"]],["vertical",["直井","Vertical"]],["directional",["定向井","Directional"]],["erd",["大位移井","Extended reach"]],["custom",["自定义测站","Custom survey"]]]);
 const abnormal=select("dw-event",["井底情景","Bit scenario"],[["base",["原始地层","Base formation"]],["kick",["局部高孔压 · 井涌","High pore pressure · influx"]],["loss",["局部低承压 · 井漏","Weak zone · losses"]]]);
 by("dw-app").innerHTML=`<section class="sheet"><div class="dw-bar">${mode}${select("dw-units",["单位制","Units"],[["si",["公制","Metric"]],["field",["油田单位","Field"]]])}<button id="dw-reset">${t("恢复算例","Reset case")}</button><a href="#dw-method">${t("模型说明","Methods")}</a></div>
 <div id="dw-core">${inputs(ids)}<div id="dw-plan">${inputs(["kop","build","inc","az","turn"])}</div>
 <label id="dw-custom" hidden>${t("每行 MD (m), 井斜 (°), 方位 (°)。末行决定终深，列单位固定。","One row per MD (m), inclination (°), azimuth (°). The last row sets TD. Column units are fixed.")}<textarea id="dw-survey" rows="6"></textarea></label>
 ${group("水力、地层与隔水管","Hydraulics, formation and riser",["viscosity","nozzles","pore","frac","margin","riser","cold","beta"])}
 ${group("钻柱及钻头参数","Drillstring and bit",["mu","wob","rpm","bitTorque","mse"])}
 ${group("套管尺寸、额定值与载荷","Casing dimensions, rating and loads",["shoe","casing","wall","yieldStress","collapse","internal","external","extra"])}
 </div><p id="dw-error" role="alert"></p></section>
 <div id="dw-output"><section class="sheet"><div id="dw-stats" class="dw-metrics"></div><div class="dw-pair">
 <div><h2>${t("三维井眼轨迹","3D well path")}</h2><div id="dw-path"></div><div class="dw-bar"><button id="dw-left" aria-label="${t("左转","Rotate left")}">↶ 20°</button><button id="dw-right" aria-label="${t("右转","Rotate right")}">↷ 20°</button><button id="dw-home">${t("复位视角","Reset view")}</button></div><small>${t("拖动旋转 · 蓝色为隔水管，灰色为套管，绿色为裸眼。","Drag to rotate · Blue riser, slate casing, green open hole.")}</small></div>
 <div><h2>${t("沿井压力与窗口","Pressure and operating window")}</h2><div id="dw-plot"></div><div class="dw-bar">${select("dw-plot-type",["剖面","Profile"],[["pressure",["压力曲线","Pressure curves"]],["density",["密度窗口与 ECD","Density window and ECD"]]])}</div></div></div>
 <div class="dw-depth"><button id="dw-play">${t("沿井回放","Trace well")}</button><label>${t("选取测点","Inspect station")}<input id="dw-cursor" type="range" min="0" value="0"></label><output id="dw-at"></output></div><p id="dw-read"></p><p id="dw-window"></p><div class="dw-bar"><button id="dw-csv">${t("导出全井剖面 CSV","Export full profile CSV")}</button><button id="dw-json">${t("导出工况 JSON","Export case JSON")}</button></div></section>
 <section class="sheet"><h2>${t("循环压耗与深水环境","Circulation and deepwater conditions")}</h2><div class="dw-metrics" id="dw-loss"></div><p id="dw-deep"></p></section>
 <section class="sheet"><h2>${t("钻柱载荷与钻速敏感性","String loads and penetration sensitivity")}</h2><div class="dw-metrics" id="dw-load"></div><div id="dw-rop"></div><p>${t("相对当前值分别改变转速、钻压、钻头扭矩或比能。定比能下转速与扭矩两条归一化响应重合。仅计纯旋转或纯滑动极限。","Vary speed, WOB, bit torque or specific energy one at a time. Speed and torque responses coincide under fixed specific energy. Drag and torque represent separate sliding and rotating limits.")}</p></section>
 <section class="sheet"><h2>${t("套管载荷与承载能力","Casing loads and capacities")}</h2><div id="dw-checks"></div><p>${t("抗挤额定值是独立输入，变更管径、壁厚或钢级后须核对匹配性。单轴比值不含设计系数、接头或三轴效应。","Collapse rating is a separate input. Check it against OD, wall and grade changes. Uniaxial ratios omit design factors, connections and triaxial effects.")}</p></section></div>
 <section class="sheet"><h2>${t("井涌与井漏教学实验","Influx and loss experiment")}</h2><div id="dw-conditions">${abnormal}${inputs(["offset","minutes"])}</div><div id="dw-history"><p id="dw-incident"></p><div id="dw-history-plot"></div><button id="dw-event-csv">${t("导出情景序列 CSV","Export scenario CSV")}</button></div><small>${t("局部扰动仅用于此井底示例，主图保留原始地层剖面。该曲线不能用于现场井控。","The local disturbance affects only this bit scenario. The main chart retains the base formation. This curve cannot guide field well control.")}</small></section>`;
 const put=(k,x)=>{const el=by("dw-"+k),u=M.fields[k][3];el.value=Number(convert(x,u).toPrecision(14));};
 function numberValue(k){
   const el=by("dw-"+k),[def,lo,hi,u,z,e]=M.fields[k];
   if(el.closest("[hidden]")||el.disabled)return def;
   const x=U.canonical(el.valueAsNumber,u,field);
   if(!Number.isFinite(x)||x<lo-1e-8||x>hi+1e-8)throw Error(t(z,e)+" ∉ ["+fmt(convert(lo,u))+", "+fmt(convert(hi,u))+"] "+unit(u));
   return Math.max(lo,Math.min(hi,x));
 }
 function layout(){
   const mode=by("dw-mode").value,manual=mode==="custom";
   by("dw-plan").hidden=manual||mode==="vertical";by("dw-custom").hidden=!manual;
   by("dw-inc").parentElement.hidden=mode==="horizontal";by("dw-md").disabled=manual;
   by("dw-offset").parentElement.hidden=by("dw-event").value==="base";
 }
 const metrics=(id,items)=>{by(id).innerHTML=items.map(([name,text])=>`<div><small>${esc(name)}</small><strong>${esc(text)}</strong></div>`).join("");};
 function renderPath(){
   if(!r)return;
   by("dw-path").innerHTML=WellView.well(r,Math.round(selected*(r.rows.length-1)),rotation,tilt,x=>show(x,"m"));
 }
 function inspect(){
   if(!r)return;
   const i=Math.round(selected*(r.rows.length-1)),p=r.rows[i];
   by("dw-cursor").value=i;by("dw-at").textContent="MD "+show(p.md,"m");
   by("dw-read").textContent=`E ${show(p.east,"m")} · N ${show(p.north,"m")} · TVD ${show(p.tvd,"m")} · DLS ${fmt(p.dls)} °/30 m · ${t("静压","Static")} ${show(p.hydro,"MPa")} · ${t("循环压力","Circulating")} ${show(p.pressure,"MPa")} · ECD ${show(p.ecd,"kgm3")} · ${t("孔压","Pore")} ${show(p.pore,"MPa")} · ${t("破裂压力","Fracture")} ${show(p.frac,"MPa")}`;
   renderPath();by("dw-plot").innerHTML=WellView.profile(r,i,by("dw-plot-type").value==="density",convert,unit);
 }
 const stop=()=>{clearInterval(timer);timer=null;by("dw-play").textContent=t("沿井回放","Trace well");};
 function update(){
   stop();r=null;
   by("dw-output").hidden=by("dw-history").hidden=true;by("dw-error").textContent="";
   try{
     const params=Object.fromEntries(Object.keys(M.fields).map(k=>[k,numberValue(k)]));
     r=M.solve({...params,mode:by("dw-mode").value,scenario:by("dw-event").value,text:by("dw-survey").value});
     const {bit:b,v}=r;if(v.mode==="custom")put("md",v.md);
     by("dw-cursor").max=r.rows.length-1;
     metrics("dw-stats",[[t("井底垂深","Bottom TVD"),show(b.tvd,"m")],[t("水平位移","Departure"),show(Math.hypot(b.east,b.north),"m")],[t("井底静压","Static BHP"),show(b.hydro,"MPa")],[t("循环井底压力","Circulating BHP"),show(b.pressure,"MPa")],["ECD",show(b.ecd,"kgm3")]]);
     const messages={inside:t("在所设裕量内","Within the assumed margins"),closed:t("全裸眼段无共同窗口","No common open-hole interval"),low:t("低于静压下界","Below static lower bound"),high:t("超过循环上界","Above circulating upper bound")};
     by("dw-window").dataset.state=r.status;
     by("dw-window").textContent=t("全裸眼段密度窗口","Common open-hole mud interval")+" · "+show(r.low,"kgm3")+" – "+show(r.high,"kgm3")+" · "+messages[r.status]+t("。按当前摩阻冻结估算，浅绿带表示各测点地层约束。"," · Uses current friction. Shading marks local formation constraints.");
     metrics("dw-loss",[[t("管内压降","Inside pipe"),show(b.pipe,"MPa")],[t("喷嘴压降","Nozzles"),show(r.jet,"MPa")],[t("环空压降","Annulus"),show(b.ann,"MPa")],[t("循环总压耗","Total circulation"),show(r.standpipe,"MPa")]]);
     by("dw-deep").textContent=v.water?`${t("海底海水表压","Seabed gauge pressure")} ${show(r.sea,"MPa")} · ${t("隔水管环空压降","Riser annular loss")} ${show(r.riserLoss,"MPa")} · ${t("恒温 20 °C 对照","Isothermal 20 °C reference")} ${show(r.warmLoss,"MPa")} · ${t("海底温度对应黏度","Viscosity at seabed temperature")} ${show(v.viscosity*Math.exp(v.beta*(20-v.cold)),"mPaS")}`:t("当前为陆上模型。设定非零水深即可加入海水压力与隔水管冷却。","Onshore case. Set nonzero water depth to include external head and riser cooling.");
     metrics("dw-load",[[t("滑动摩阻","Sliding drag"),show(r.drag,"kN")],[t("旋转地面扭矩","Surface torque"),show(r.torque,"kNm")],[t("无摩阻轴力","Frictionless axial force"),show(r.axial,"kN")],[t("定比能钻速","Constant-MSE ROP"),show(r.rop,M.rateUnit)]]);
     const curves=[["rpm","rpm"],["wob","WOB"],["bitTorque",t("钻头扭矩","Bit torque")],["mse","MSE"]].map(([k,name])=>{const p=[];
       for(let n=-20;n<=20;n+=2){const changed={...v,[k]:v[k]*(1+n/100)};if(changed.mse*1e6*Math.PI*(v.hole/1000)**2/4>changed.wob*1000)p.push([n,convert(M.rop(changed),M.rateUnit)]);}
       return {name,p};});
     plot(by("dw-rop"),curves,t("参数相对变化 (%)","Input change (%)"),"ROP ("+unit(M.rateUnit)+")");
     const labels={tension:t("抗拉","Tension"),burst:t("抗内压","Burst"),collapse:t("抗挤","Collapse")};
     by("dw-checks").innerHTML=table([t("工况","Case"),t("载荷","Load"),t("承载值","Capacity"),t("利用率","Utilization")],r.casing.map(c=>{const k=c.name==="tension"?"kN":"MPa";return [labels[c.name],show(c.load,k),show(c.capacity,k),fmt(c.util*100)+"%"+(c.util>=1?t(" · 达到或超过承载值"," · At or above capacity"):"")];}));
     by("dw-event-csv").disabled=r.gap===null;
     if(r.gap===null){
       by("dw-incident").textContent=t("情景扰动使孔压达到或超过破裂压力，单边界模型超出适用范围。","The perturbed pore pressure reaches or exceeds fracture pressure. The single-boundary model is outside its domain.");
       by("dw-history-plot").replaceChildren();
     }else{
     const eventLabel=r.gap>0?t("流入井筒","Influx"):r.gap<0?t("流失至地层","Loss to formation"):t("未触发交换","No exchange triggered");
     by("dw-incident").textContent=`${eventLabel} · ΔP ${show(r.gap,"MPa")} · ΔV ${show(r.history.at(-1).volume,"m3")}`;
     plot(by("dw-history-plot"),[{name:t("累计交换量","Cumulative exchange"),p:r.history.map(p=>[p.t,convert(p.volume,"m3")])}],"min","ΔV ("+unit("m3")+")");
     }
     by("dw-output").hidden=by("dw-history").hidden=false;inspect();
   }catch(e){r=null;by("dw-error").textContent=e.message;}
 }
 function preset(){
   const mode=by("dw-mode").value;
   if(mode==="custom"){
     if(r)by("dw-survey").value=r.st.map(s=>[s.md,s.inc,s.az].join(",")).join("\n");
     else if(!by("dw-survey").value)by("dw-survey").value="0,0,0\n800,0,0\n2000,45,65\n4800,90,90";
   }else for(const [key,value] of Object.entries(M.presets[mode]))put(key,value);
   layout();selected=1;update();
 }
 by("dw-mode").onchange=preset;
 by("dw-units").onchange=e=>{
   const old=field;field=e.target.value==="field";
   for(const [k,[,a,b,u,z,en]] of Object.entries(M.fields)){
     const el=by("dw-"+k),x=U.canonical(el.valueAsNumber,u,old);
     el.parentElement.firstChild.textContent=t(z,en)+" ("+unit(u)+") ";el.min=convert(a,u);el.max=convert(b,u);if(Number.isFinite(x))put(k,x);
   }update();
 };
 by("dw-reset").onclick=()=>{for(const [k,v] of Object.entries(M.defaults))put(k,v);by("dw-mode").value="horizontal";by("dw-event").value="base";by("dw-survey").value="";preset();};
 by("dw-core").oninput=update;by("dw-conditions").oninput=()=>{layout();update();};
 by("dw-plot-type").onchange=inspect;
 by("dw-cursor").oninput=e=>{stop();selected=+e.target.value/(r.rows.length-1);inspect();};
 by("dw-play").onclick=()=>{if(timer){stop();return;}if(selected>=1)selected=0;inspect();
   by("dw-play").textContent=t("暂停","Pause");timer=setInterval(()=>{selected=Math.min(1,selected+.0125);inspect();if(selected===1)stop();},85);};
 by("dw-left").onclick=()=>{rotation-=20;renderPath();};by("dw-right").onclick=()=>{rotation+=20;renderPath();};by("dw-home").onclick=()=>{rotation=25;tilt=24;renderPath();};
 const path=by("dw-path");path.onpointerdown=e=>{drag=[e.clientX,e.clientY,rotation,tilt];path.setPointerCapture(e.pointerId);};
 path.onpointermove=e=>{if(drag){rotation=drag[2]+(e.clientX-drag[0])*.6;tilt=Math.min(80,Math.max(5,drag[3]+(e.clientY-drag[1])*.4));renderPath();}};
 path.onpointerup=path.onpointercancel=()=>{drag=null;};
 by("dw-csv").onclick=()=>download("well-profile.csv",csv([["MD_m","inc_deg","az_deg","east_m","north_m","TVD_m","DLS_deg_30m","static_MPa","pipe_loss_MPa","annular_loss_MPa","circulating_MPa","ECD_kg_m3","pore_MPa","fracture_MPa","lower_kg_m3","upper_kg_m3","open_hole"],...r.rows.map(p=>[p.md,p.inc,p.az,p.east,p.north,p.tvd,p.dls,p.hydro,p.pipe,p.ann,p.pressure,p.ecd,p.pore,p.frac,p.lower,p.upper,p.open])]),"text/csv;charset=utf-8");
 by("dw-json").onclick=()=>download("well-case.json",JSON.stringify(r.v,null,2),"application/json");
 by("dw-event-csv").onclick=()=>download("well-incident.csv",csv([["scenario","initial_delta_MPa","time_min","exchange_m3_min","cumulative_m3"],...r.history.map(p=>[r.v.scenario,r.gap,p.t,p.rate,p.volume])]),"text/csv;charset=utf-8");
 preset();
})();

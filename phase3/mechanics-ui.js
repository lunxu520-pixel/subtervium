"use strict";
(function(){
 const {t,fmt:f,esc,by,number,select,val,table,plot,csv,download}=Phase3Learn,A=OffshoreMechanics,D=Phase3Display;
 const $=k=>by("om-"+k),btn=(k,name)=>`<button type="button" id="om-${k}">${name}</button>`;
 const sets=[
 ["海况与风流","Sea state and wind",[
 ["H","波高 H","Height H","m"],["T","周期 T","Period T","s"],["h","水深 h","Depth h","m"],["U","海流 U","Current U","m/s"],["wind","风速 V","Wind V","m/s"],["area","迎风面积","Wind area","m²"],["cw","风阻系数","Wind Cd","–"],["cd","水阻系数","Water Cd","–"],["cm","惯性系数","Inertia Cm","–"]]],
 ["立管与导管架","Riser and jacket",[
 ["D","立管外径","Riser OD","m"],["wall","立管壁厚","Riser wall","mm"],["bottom","底部张力","Bottom tension","kN"],["inside","内液密度","Contents","kg/m³"],["leg","杆件外径","Member OD","m"],["jwall","杆件壁厚","Member wall","mm"],["width","导管架宽","Jacket width","m"],["deck","甲板重力","Deck weight","kN"]]],
 ["浮台与系泊","Floater and mooring",[
 ["length","船长","Hull length","m"],["beam","型宽","Beam","m"],["height","型深","Hull depth","m"],["mass","排水质量","Displacement","t"],["kg","重心高度 KG","KG","m"],["added","升沉附加质量比","Heave added mass ratio","–"],["damping","升沉阻尼比","Heave damping ratio","–"],["horizontal","系泊水平力","Horizontal tension","kN"],["wet","缆湿重","Wet line weight","kN/m"]]],
 ["疲劳与涡振","Fatigue and VIV",[
 ["sn","参考应力范围","Reference range","MPa"],["cycles","参考寿命","Reference cycles","cycles"],["m","S–N 斜率","S–N slope","–"],["hours","年暴露时间","Annual exposure","h"],["st","斯特劳哈尔数","Strouhal St","–"],["ca","立管附加质量系数","Riser added mass Ca","–"]]]];
 const units={},grid=s=>`<div class="om-grid">${s}</div>`,cards=p=>grid(p.map(([name,v])=>`<div class="om-stat">${name}<strong>${v}</strong></div>`).join(""));
 const fields=sets.map(([z,e,rows],i)=>`<details ${i?"":"open"}><summary>${t(z,e)}</summary>${grid(rows.map(([k,zh,en,u])=>{
   units[k]=u;return number("om-"+k,t(zh,en),A.defaults[k],...A.ranges[k]).replace(" <input",` <small id="om-u-${k}"></small> <input`);
 }).join(""))}</details>`).join("");
 $("app").innerHTML=`<section class="sheet"><div class="om-row">${btn("base",t("综合海况","Combined sea"))}${btn("wave",t("波长基准","Wave benchmark"))}${btn("current",t("纯海流","Current only"))}${btn("box",t("静浮箱","Static box"))}${select("om-units",t("单位","Units"),[["si","SI"],["field",t("油田制","Field")]])}</div>
 <div id="om-input">${fields}</div><p role="status" id="om-status"></p></section>
 <div id="om-results"><section class="sheet"><div class="om-row"><h2>${t("一个波周期","One wave cycle")}</h2>${select("om-view",t("观察对象","View"),[["riser",t("立管与荷载","Riser loads")],["jacket",t("导管架杆力","Jacket forces")],["float",t("浮台与系泊","Heave & mooring")]])}${btn("play",t("播放","Play"))}${btn("export",t("导出周期 CSV","Export cycle CSV"))}</div>
 <div id="om-scene"></div><div id="om-legend"></div>
 <label><span id="om-time"></span><input id="om-step" type="range" min="0" max="96" value="0"></label>
 <label><span id="om-depth"></span><input id="om-index" type="range" min="0" max="80" value="20"></label>
 <div id="om-instant"></div><p id="om-state"></p><div id="om-trace"></div>
 </section>
 <section class="sheet"><h2>${t("01　色散与水动力","01　Dispersion and hydrodynamics")}</h2><div id="om-waveout"></div><div id="om-local"></div><p id="om-equation" class="om-eq"></p></section>
 <section class="sheet"><h2>${t("02　导管架杆件与支承","02　Jacket members and supports")}</h2><div id="om-truss"></div></section>
 <section class="sheet"><h2>${t("03　立管截面与响应","03　Riser section and response")}</h2><div id="om-riser"></div><div id="om-bend"></div><div id="om-bplot"></div></section>
 <section class="sheet"><h2>${t("04　浮台静力与系泊","04　Hydrostatics and mooring")}</h2><div id="om-hydro"></div><div id="om-line"></div></section>
 <section class="sheet"><h2>${t("05　疲劳与 VIV","05　Fatigue and VIV")}</h2><div id="om-fatigue"></div><div id="om-snplot"></div><p id="om-fatnote"></p></section></div>`;
 let field=false,result,timer,delay;
 const unit=u=>D.label(u,field),v=(x,u)=>D.value(x,u,field),show=(x,u)=>f(v(x,u))+" "+unit(u);
 function populate(data){
   field=$("units").value==="field";
   for(const [k,u] of Object.entries(units)){
     const el=$(k),[lo,hi]=A.ranges[k];
     el.min=v(lo,u)-1e-10;el.max=v(hi,u)+1e-10;
     el.value=data[k]==null?"":+v(data[k],u).toPrecision(13);
     $("u-"+k).textContent=unit(u);
   }
 }
 function read(check=true){
   const c={};
   for(const [k,u] of Object.entries(units)){
     const [a,b]=A.ranges[k],el=$(k);
     const x=check?val(el.id):el.value===""?null:+el.value;
     c[k]=x==null?null:D.raw(x,u,field);
     if(check)c[k]=Math.max(a,Math.min(b,c[k]));
   }
   return c;
 }
 const current=()=>result.frames[+$("step").value],point=()=>current().profile[+$("index").value];
 const stroke=(x,y,X,Y,color,width=2,attr="")=>`<line x1="${x}" y1="${y}" x2="${X}" y2="${Y}" stroke="${color}" stroke-width="${width}" ${attr}/>`;
 const dot=(x,y,r,color)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/>`;
 const text=(x,y,s,color="#f1ffff",anchor="start")=>`<text x="${x}" y="${y}" fill="${color}" text-anchor="${anchor}">${esc(s)}</text>`;
 const path=(pts,color,width=3)=>`<polyline points="${pts.map(p=>p.join(",")).join(" ")}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linejoin="round"/>`;
 const view=()=>$("view").value;
 function scene(){
   const {c,w,b,nodes,maxY,maxQ}=result,s=current(),mode=view(),p=point();
   const X=400,sea=101,bed=361,sy=(bed-sea)/c.h,Y=d=>sea+d*sy;
   const wavelength=mode==="float"?Math.min(520,260*w.L/c.length):mode==="jacket"?Math.min(540,310*w.L/c.width):455;
   const amp=c.H/2*sy;
   const water=Array.from({length:441},(_,i)=>[2*i,sea-amp*Math.cos(2*Math.PI*(2*i-X)/wavelength-s.phase)]);
   let svg=`<svg viewBox="0 0 880 410" role="img" aria-label="${esc(t("动态波浪与结构响应","Waves and structural response"))}"><defs><linearGradient id="om-water" x2="0" y2="1"><stop stop-color="#11707a"/><stop offset="1" stop-color="#092b43"/></linearGradient><marker id="om-arrow" markerWidth="5" markerHeight="5" refX="4" refY="2.5" orient="auto"><path d="M0 0L5 2.5L0 5Z" fill="#ffd178"/></marker></defs>
   <rect width="880" height="410" rx="12" fill="#122f42"/><polygon points="0,361 ${water.map(q=>q.join(",")).join(" ")} 880,361" fill="url(#om-water)"/>${path(water,"#80f3da",3)}`;
   for(let i=0;i<5;i++){
     const y=Y(i*c.h/4);svg+=stroke(0,y,880,y,"#acd8e0",1,'opacity=".28" stroke-dasharray="4 7"')+text(14,y+18,show(i*c.h/4,"m"),"#c5e1e7");
   }
   svg+=stroke(0,bed,880,bed,"#d4bb8f",4)+text(18,32,`T ${f(c.T)} s   ·   L ${show(w.L,"m")}`)+text(858,32,`t ${s.time.toFixed(2)} s`,"#a5f3dc","end");
   let legend="";
   if(mode==="riser"){
     const scale=maxY>1e-8?Math.min(1500,119000/(maxY*sy)):1;
     const x=r=>X+r.y/1000*scale*sy;
     svg+=stroke(X,sea,X,bed,"#d2e6ea",1.5,'stroke-dasharray="5 4"');
     s.profile.forEach((r,i)=>{
       if(i%5===0&&Math.abs(r.q)>1e-7)svg+=stroke(x(r),Y(r.d),x(r)+152*r.q/maxQ,Y(r.d),"#ffd178",2.5,'marker-end="url(#om-arrow)"');
     });
     svg+=path(s.profile.map(r=>[x(r),Y(r.d)]),"#f2ffff",5)+dot(X,sea,6,"#ffcb79")+dot(X,bed,6,"#ffcb79");
     svg+=stroke(100,Y(p.d),830,Y(p.d),"#acfff4",1,'stroke-dasharray="3 3"')+dot(x(p),Y(p.d),7,"#ff9e59")+text(855,175,"q "+show(p.q,"N/m"),"#ffd178","end")+text(855,200,"y "+show(p.y,"mm"),"#e3ffff","end");
     legend=t("黄色箭头为有符号线载荷，白线为立管，橙点为测站。横向挠度放大","Gold arrows show signed line load. White riser, orange probe. Lateral deflection scale")+" ×"+f(scale);
   }else if(mode==="jacket"){
     const mag=Math.min(500,30/Math.max(1e-12,...s.truss.u.map(z=>Math.abs(z)*sy)));
     const half=Math.max(68,Math.min(155,c.width/w.L*wavelength/2));
     const xy=nodes.map(([x,z],i)=>[X+Math.sign(x)*half+(i<2?0:s.truss.u[2*i-4]*sy*mag),Y(c.h-z)-(i<2?0:s.truss.u[2*i-3]*sy*mag)]);
     for(const [k,a] of s.truss.bars.entries()){
       const [x,y]=xy[a.i],[xx,yy]=xy[a.j],color=a.N>=0?"#76edd6":"#ffac78";
       svg+=stroke(x,y,xx,yy,color,6)+text(x+.35*(xx-x)+(k===0?-30:8),y+.35*(yy-y)-6,`${a.i+1}–${a.j+1}`);
     }
     xy.forEach(([x,y],i)=>svg+=dot(x,y,7,"#f4fcff")+text(x,y+(i<2?28:-14),String(i+1),"#fff","middle"));
     if(result.wind)svg+=stroke(X-80*Math.sign(result.wind),52,X+80*Math.sign(result.wind),52,"#ffd178",3,'marker-end="url(#om-arrow)"');
     svg+=text(856,181,t("风力","Wind")+" "+show(result.wind,"kN"),"#ffd178","end");
     legend=t("青色受拉，橙色受压。交叉处不设节点。节点位移示意放大","Teal tension, orange compression. Braces cross without a joint. Displacement scale")+" ×"+f(mag);
   }else{
     const half=Math.max(69,c.length/w.L*wavelength/2),keel=Y(b.draft-s.heave),top=keel-c.height*sy;
     const start=X+half,reach=810-start;
     svg+=`<path d="M${X-half} ${top}h${2*half}V${keel}H${X-half}Z" fill="#e4edf1" stroke="#f1bd6a" stroke-width="3"/>`;
     for(const [key,h,col,offset] of [["G",c.kg,"#bd542a",-30],["B",b.KB,"#0a6774",0],["M",b.KB+b.BM,"#8852a8",30]]){
       const y=keel-h*sy; if(y>10&&y<bed)svg+=dot(X+offset,y,6,col)+text(X+offset,y-9,key,"#102333","middle");
     }
     svg+=path(s.mooring.points.map(a=>[810-reach*a.x/s.mooring.reach,bed-a.z*sy]),"#ffd178",4)+dot(start,keel,6,"#ffb74b")+dot(810,bed,6,"#ffd178")+text(855,200,t("缆顶","Top")+" "+show(s.mooring.top,"kN"),"#ffd178","end");
     legend=t("G 重心、B 静浮心、M 初稳心，横向错开标记。黄色为恒水平力收放缆。","G center of gravity, B static buoyancy center, M metacenter. Markers offset for clarity. Gold line uses controlled payout.");
   }
   $("scene").innerHTML=svg+"</svg>";
   $("legend").textContent=legend+" · "+t("示意图各轴比例独立，读数以数值为准。","Schematic axes use separate scales. Use numeric readings.");
 }
 function draw(){
   const {c,frames,b,w,wind}=result,s=current(),p=point(),a=s.mooring;
   scene();
   $("time").textContent=`${t("时间","Time")} ${f(s.time)} s · ${f(360*s.time/c.T)}° / 360°`;
   $("depth").textContent=t("立管测点深度","Riser probe depth")+" · "+show(p.d,"m");
   const loads=[[t("水平合力","Riser force"),show(s.force,"kN")],[t("对海床力矩","Bed moment"),show(s.moment,"kN·m")]];
   $("instant").innerHTML=cards([["η",show(s.eta,"m")],...(view()==="float"?[[t("升沉","Heave"),show(s.heave,"m")],[t("悬挂长度","Suspended length"),show(a.length,"m")],[t("导缆孔张力","Fairlead tension"),show(a.top,"kN")]]:view()==="jacket"?[[t("风力","Wind"),show(wind,"kN")],...s.legs.map((l,i)=>[t("腿柱水动力","Leg force")+" "+(i+1),show(l.total/1000,"kN")])]:[...loads,[t("测点挠度","Probe deflection"),show(p.y,"mm")]])]);
   const memberPeak=Math.max(...s.truss.bars.map(v=>Math.abs(v.stress)));
   $("state").textContent=t("三种结构共用海况，独立求解。","Three independent structures share one sea state.")+" "+" · "+t("当前最大杆件应力绝对值","Current peak absolute member stress")+" "+show(memberPeak,"MPa");
   const key=view()==="float"?"heave":view()==="jacket"?"legs":"force",u=key==="heave"?"m":"kN";
   const value=a=>v(key==="legs"?(a.legs[0].total+a.legs[1].total)/1000:a[key],u);
   plot($("trace"),[{name:key==="legs"?t("两腿总水动力","Both legs"):key==="heave"?t("升沉","Heave"):t("立管水平力","Riser force"),p:frames.map(a=>[a.time,value(a)])},{name:t("当前","Now"),dots:true,p:[[s.time,value(s)]]}],"t / s",unit(u));
   $("local").innerHTML=cards([[t("波致速度","Wave velocity"),show(p.u,"m/s")],[t("加速度","Acceleration"),f(p.a)+" m/s²"],[t("阻力","Drag"),show(p.drag,"N/m")],[t("惯性","Inertia"),show(p.inertia,"N/m")],...loads]);
   $("equation").textContent=`SI · q = ${f(p.drag)} + (${f(p.inertia)}) = ${f(p.q)} N/m · F = ${f(s.drag)} + (${f(s.inertia)}) = ${f(s.force)} kN · Δd = ${f(c.h/80)} m`;
   const rows=s.truss.bars.map(m=>[`${m.i+1}–${m.j+1}`,show(m.L,"m"),show(m.N,"kN"),show(m.stress,"MPa"),Math.abs(m.N)<1e-8?"—":m.N>0?t("拉","Tension"):t("压","Compression")]);
   $("truss").innerHTML=table([t("杆件","Bar"),"ℓ","N","σ",t("状态","Sense")],rows)+`<p>${t("顶节点水平荷载","Top horizontal loads")} ${s.legs.map(l=>show(l.top/1000+wind/2,"kN")).join(" / ")} · max |Ku − F| = ${s.truss.residual.toExponential(2)} N</p>`;
   $("bend").innerHTML=cards([[t("轴力","Tension"),show(p.tension,"kN")],[t("轴向应力","Axial stress"),show(p.axial,"MPa")],[t("弯曲应力","Bending stress"),show(p.stress,"MPa")],[t("轴向伸长","Extension"),show(p.extension,"mm")],[t("横向挠度","Deflection"),show(p.y,"mm")]]);
   plot($("bplot"),[{name:t("外纤维弯曲应力","Outer-fiber bending stress"),p:s.profile.map(a=>[v(a.d,"m"),v(a.stress,"MPa")])},{name:t("测点","Probe"),dots:true,p:[[v(p.d,"m"),v(p.stress,"MPa")]]}],"d / "+unit("m"),"σ / "+unit("MPa"));
   $("line").innerHTML=cards([[t("升沉","Heave"),show(s.heave,"m")],["a",show(a.a,"m")],["X",show(a.reach,"m")],["S",show(a.length,"m")],[t("竖向分力","Vertical force"),show(a.vertical,"kN")],[t("导缆孔张力","Fairlead tension"),show(a.top,"kN")]])+`<p class="om-eq">SI · Ttop = ${f(c.horizontal)} + ${f(c.wet)} × ${f(c.h-b.draft+s.heave)} = ${f(a.top)} kN</p>`;
 }
 function fixed(){
   const {c,w,b,steel,weight,fn,fs,vr,mu,hot,damage,maxY,maxStress,currentOnly}=result;
   const warnings=[];
   if(b.GM<=0)warnings.push(t("GM ≤ 0，静浮箱没有正的小角度复原刚度。升沉曲线仅表示独立竖向响应。","GM ≤ 0. No positive initial righting stiffness. Heave is an isolated vertical response."));
   if(Math.abs(b.amplitude)+c.H/2>=Math.min(b.draft,c.height-b.draft))warnings.push(t("相对波面可能越过甲板或龙骨，线性升沉假设可能失效。","Relative waves may reach deck or keel. Linear heave can fail."));
   if(maxY/1000>.05*c.h)warnings.push(t("挠度超过跨度的 5%，请复核小变形假设。","Deflection exceeds 5% of span. Check small-deflection assumptions."));
   if(w.k*c.h/80>.25)warnings.push(t("近表面速度变化快，深度积分可能欠分辨。","Depth grid may underresolve surface velocities."));
   $("status").textContent=t("教学模拟 · 不用于结构设计、验收或安全决策。","Teaching model · Excludes design, certification and safety decisions.")+" "+warnings.join(" ");
   $("status").classList.toggle("om-alert",warnings.length>0);
   $("waveout").innerHTML=cards([["ω",f(w.w)+" rad/s"],["k",f(w.k)+" m⁻¹"],["L",show(w.L,"m")],["c",show(w.c,"m/s")],["ka",f(w.ka)],[t("纯海流力","Current only"),show(currentOnly,"kN")],[t("风力","Wind"),show(result.wind,"kN")]])+`<p class="om-eq">SI · ω = 2π / ${f(c.T)} = ${f(w.w)} rad/s · L = 2π / ${f(w.k)} = ${f(w.L)} m · ω² = ${f(w.w**2)} s⁻² · gk tanh(kh) = ${f(9.80665*w.k*Math.tanh(w.k*c.h))} s⁻² · |R| = ${w.residual.toExponential(2)} s⁻²</p>`;
   $("riser").innerHTML=`<p class="om-eq">SI · N(0) = ${f(c.bottom)} + ${f(weight/1000)} × ${f(c.h)} = ${f(result.frames[0].profile[0].tension)} kN · A = ${f(steel.A)} m² · I = ${f(steel.I)} m⁴ · w′ = ${f(weight)} N/m · max |y| = ${show(maxY,"mm")} · max |σb| = ${show(maxStress,"MPa")}</p>`;
   $("hydro").innerHTML=cards([[t("排水体积","Displaced volume"),f(b.volume)+" m³"],[t("浮力","Buoyancy"),show(b.buoyancy,"kN")],[t("吃水","Draft"),show(b.draft,"m")],["KG",show(c.kg,"m")],["KB",show(b.KB,"m")],["BM",show(b.BM,"m")],["GM",show(b.GM,"m")],[t("升沉固有周期","Heave period"),f(2*Math.PI/b.wn)+" s"]])+`<p class="om-eq">SI · ∇ = ${f(c.mass*1000)} / 1025 = ${f(b.volume)} m³ · BM = ${f(c.beam)}² / (12 × ${f(b.draft)}) = ${f(b.BM)} m · GM = ${f(b.KB)} + ${f(b.BM)} − ${f(c.kg)} = ${f(b.GM)} m · ${b.GM>1e-10?t("正初稳性","Positive initial stability"):b.GM< -1e-10?t("负初稳性","Negative initial stability"):t("中性","Neutral")}</p>`;
   $("fatigue").innerHTML=cards([[t("控制截面深度","Critical depth"),show(hot.d,"m")],["Δσ",show(hot.range,"MPa")],["N",Number.isFinite(damage.N)?f(damage.N):"—"],[t("年损伤","Annual damage"),f(damage.annual)],[t("等幅寿命","Constant-amplitude life"),damage.annual?f(damage.years)+" yr":"—"],["f₁",f(fn)+" Hz"],["fs",f(fs)+" Hz"],["fs / f₁",f(fs/fn)],["Vr",f(vr)]]);
   const xs=Array.from({length:61},(_,i)=>c.sn*10**(i/30-1));
   const sn=x=>[Math.log10(A.fatigue(x,c).N),Math.log10(v(x,"MPa"))];
   plot($("snplot"),[{name:"S–N",p:xs.map(sn)},{name:t("控制截面","Critical section"),dots:true,p:hot.range?[sn(hot.range)]:[]}],"log₁₀ N","log₁₀ (Δσ / "+unit("MPa")+")");
   $("fatnote").textContent=`μ = ${f(mu)} kg/m · f₁ = √[K₁₁/(μh/2)]/(2π) · fs = ${c.st} × ${f(Math.abs(c.U))} / ${f(c.D)} Hz. `+(hot.range?`N = ${c.cycles} × (${c.sn}/${f(hot.range)})^${c.m}. `:t("没有交变应力。","No alternating stress. "))+t("仅按这一种波况累积，零年损伤时不报告有限寿命。频率接近不等于锁定。","One sea state only. Zero annual damage gives no finite life estimate. Frequency proximity alone cannot establish lock-in.");
 }
 function stop(){clearInterval(timer);timer=null;$("play").textContent=t("播放","Play");}
 function solve(){
   clearTimeout(delay);stop();
   try{result=A.run(read());fixed();$("results").hidden=false;$("export").disabled=false;draw();}
   catch(e){result=null;$("status").classList.add("om-alert");$("status").textContent=e.message;$("results").hidden=true;$("export").disabled=true;}
 }
 function preset(data,mode="riser"){populate({...A.defaults,...data});$("view").value=mode;$("step").value=0;$("index").value=20;solve();}
 $("base").onclick=()=>preset({});
 $("wave").onclick=()=>preset({T:10,h:50});
 $("current").onclick=()=>preset({H:0,U:1,D:.5,h:40,wind:0});
 $("box").onclick=()=>preset({H:0,U:0,wind:0,length:30,beam:12,mass:1476,kg:4},"float");
 $("units").oninput=()=>{populate(read(false));solve();};
 $("input").oninput=()=>{stop();clearTimeout(delay);$("export").disabled=true;$("status").textContent=t("计算中…","Calculating…");delay=setTimeout(solve,140);};
 $("view").oninput=draw;
 for(const k of ["step","index"])$(k).oninput=()=>{stop();draw();};
 $("scene").onclick=e=>{
   const rect=$("scene").querySelector("svg").getBoundingClientRect();
   $("index").value=Math.round(80*((e.clientY-rect.top)/rect.height*410-101)/260);draw();
 };
 $("play").onclick=()=>{
   if(timer)return stop();
   $("play").textContent=t("暂停","Pause");
   const begin=performance.now(),start=+$("step").value;
   timer=setInterval(()=>{$("step").value=(start+Math.floor((performance.now()-begin)*96/(result.c.T*1000)))%96;draw();},60);
 };
 $("export").onclick=()=>{
   if(!result)return;
   const rows=[["s","depth_m","eta_m","u_wave_m_s","accel_m_s2","drag_N_m","inertia_N_m","q_N_m","riser_F_kN","bed_M_kNm","tension_kN","axial_MPa","bend_MPa","extension_mm","deflection_mm","heave_m","reach_m","suspended_m","fairlead_kN","N13_kN","N24_kN","N34_kN","N14_kN","N23_kN"]];
   for(const s of result.frames)for(const p of s.profile)rows.push([s.time,p.d,s.eta,p.u,p.a,p.drag,p.inertia,p.q,s.force,s.moment,p.tension,p.axial,p.stress,p.extension,p.y,s.heave,s.mooring.reach,s.mooring.length,s.mooring.top,...s.truss.bars.map(a=>a.N)]);
   download("offshore-mechanics-SI.csv",csv(rows),"text/csv;charset=utf-8");
 };
 preset({});
})();

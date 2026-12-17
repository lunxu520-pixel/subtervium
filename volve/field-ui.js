"use strict";
globalThis.VolveFieldUI=({l,id,f,button,select,table,cards,csv,file,source,begin,cancel,dispatch,status,fail,grid,getGrid})=>{
 const M=VolveWells,D=VolveRecords,L=VolveLoop;
 const origin="https://github.com/Sky370/DrillDash/blob/98628ceaf84bfba22f93093161731e8011569249/demo/";
 const survey="井轨迹|Trajectory|坑跡|Trajectoire",completion="完井|Completions|仕上げ|Complétions";
 const params={fault:"断层倍率|Fault factor|断層倍率|Facteur faille",noise:"σp · MPa",n:"成员|Members|メンバー|Membres",seed:"种子|Seed|シード|Graine",water:"水惩罚 γ|Water γ|水ペナルティ γ|Eau γ",risk:"风险 λ|Risk λ|リスク λ|Risque λ"};
 function form(mode){
   if(mode==="loop")return `<h3>F_S_NW · ES-MDA</h3>
    <p>58 / 50 / 41　·　5 × 5 × 3</p>
    <div class="vf-inputs">${Object.entries(params).map(([k,label])=>{
      const [min,max]=L.bounds[k];return `<label>${l(label)}<input required name="${k}" id="vf-l-${k}" type="number" min="${min}" max="${max}" step="${["seed","n"].includes(k)?1:"any"}" value="${L.defaults[k]}"><small>${min} – ${max}</small></label>`
    }).join("")}</div>
    <p class="ss-warn">${l("真实角点与断层位置。倍率、井位、渗透率扰动和观测为合成实验设置。|Real corner grid and fault location. Synthetic multiplier, wells, permeability perturbations and observations.|実格子と断層位置。倍率・坑井・浸透率変動・観測は合成。|Grille et faille réelles. Multiplicateur, puits, perturbations et observations synthétiques.")}</p>`;
   return `${select("sample","数据源|Data source|データ|Source",[["v","Volve · WITSML"],["f","Utah FORGE · 16A"]])}
    <div id="vf-vinfo"><p>${D.name}</p>
    <p class="svr-note">${l("文件夹标为 F-1 C，测斜记录标为 F-1 A。保留原标识，不与模型完井拼接。|Folder F-1 C, survey F-1 A. Original label retained. No join with model completions.|フォルダ F-1 C、測定 F-1 A。元の識別子を保持し仕上げとは未結合。|Dossier F-1 C, mesure F-1 A. Identifiant conservé, sans liaison aux complétions du modèle.")}</p>
    <a href="${origin}store/Norway-Statoil-NO-15-9-F-1-C/3/trajectory.json">DrillDash · WITSML ↗</a>
    <a href="${origin}DATA-LICENSE.txt">CC BY-NC-SA 4.0 ↗</a></div>
    <div id="vf-finfo" hidden>
    <p>16A(78)-32 · ${l("地热井 · 2022 年两段射孔。PERF 表示施工记录，不代表当前开井状态。|Geothermal well · two 2022 perforations. PERF records work, not current flow status.|地熱井・2022年の穿孔2区間。PERF は施工記録で現況は不明。|Puits géothermique, deux intervalles perforés en 2022. PERF indique une intervention, sans état actuel.")}</p>
    <a href="https://doi.org/10.15121/1776602">McLennan et al. · CC BY 4.0 ↗</a>
    <a href="https://pangea.stanford.edu/ERE/db/GeoConf/papers/SGW/2023/Jones.pdf#page=2">Jones et al. · Table 1 ↗</a></div>
    <h3>${l("本地实井接入|Local well import|ローカル読込|Import local")}</h3>
    <label>${l(survey)} CSV<input type="file" id="vf-track" accept=".csv"></label><code>${M.survey}</code>
    <label>${l(completion)} CSV · OPEN / SHUT / PERF<input type="file" id="vf-perf" accept=".csv"></label><code>${M.perf}</code>
    <p>${l("单井，米制，MD 递增。可选同井完井段 OPEN / SHUT。文件留在浏览器。|Single well, metres, rising MD. Optional matching OPEN / SHUT intervals. Local files only.|単坑井、m、MD 昇順。同じ坑井の区間 OPEN / SHUT は任意。端末内で処理。|Un puits, mètres, MD croissante. Intervalles OPEN / SHUT du même puits facultatifs. Fichiers locaux.")}</p>`;
 }
 function runLoop(){
   if(!id("form").reportValidity())return;
   if(!getGrid())return grid(null);
   const j=begin();
   try{
     const p=Object.fromEntries(Array.from(new FormData(id("form")),([k,v])=>[k,+v]));
     const mesh=L.prepare(VolveSector.mesh(getGrid(),L.config),D.faults);
     dispatch({kind:"loop",mesh,p},j);
   }catch(e){fail(e.message)}
 }
 function bind(mode){
   const form=id("form");
   let token=0;
   function stale(){token++;cancel();id("out").replaceChildren();status(l("请重新运行|Run again|再実行|Relancez"))}
   async function run(){
     if(mode==="loop")return runLoop();
     const forge=id("sample").value==="f";
     id("vinfo").hidden=forge;id("finfo").hidden=!forge;
     const a=id("track").files[0],b=id("perf").files[0],t=++token;
     id("out").replaceChildren();
     try{
       if(b&&!a)throw Error(M.survey);
       if((a?.size||0)+(b?.size||0)>2**21)throw Error("2 MiB");
       const data=a?M.parse(await a.text(),b?await b.text():null):forge?ForgeSurvey:{...D,intervals:[]};
       if(form!==id("form")||t!==token)return;
       showWell(data,!!a);status(l("完成|Complete|完了|Terminé"));
     }catch(e){if(form===id("form")&&t===token)fail(e.message)}
   }
   if(mode==="wells")id("sample").onchange=()=>{id("track").value=id("perf").value="";run()};
   form.oninput=stale;form.onsubmit=e=>{e.preventDefault();run()};
   id("run").onclick=run;id("reset").onclick=()=>{form.reset();run()};run();
 }
 function showWell({name,stations,intervals},local){
   const forge=!local&&intervals.length>0;
   const end=stations.at(-1),names=[...new Set(D.events.map(x=>x[1]))].sort();
   id("out").innerHTML=`<div class="vl-main">
    <h3 id="vf-wname"></h3>
    ${cards([[survey,stations.length,"MD / TVD"],["MD",end[0],"m"],["TVD",end[1],"m"]])}
    <div class="svr-row"><label>↻ °<input id="vf-yaw" type="range" min="-180" max="180" value="-35"></label>
    <label>MD · m<input id="vf-md" type="range" min="0" max="${stations.length-1}" value="${stations.length-1}"></label></div>
    <div id="vf-survey"></div><div id="vf-pick"></div>
    <div class="svr-row">${button("trackcsv","MD · CSV")}${intervals.length?button("mdcsv","MD₁ / MD₂ · CSV"):""}</div>
    <p>${l("斜投影，按实测站连线。E、N 为输入平面坐标，深度向下。|Oblique projection through stations. Input E/N, depth down.|観測点の斜投影。入力 E/N、深度は下向き。|Projection oblique des stations. E/N fournis, profondeur descendante.")}</p></div>
    <div id="vf-wide"></div>`;
   id("wname").textContent=(local?l("本地 · 未核验|Local · unverified|ローカル・未検証|Local · non vérifié")+"　":"")+name;
   function draw(){
     const angle=id("yaw").value*Math.PI/180,idx=+id("md").value;
     const project=([md,t,e,n])=>[e*Math.cos(angle)-n*Math.sin(angle),t+.28*(e*Math.sin(angle)+n*Math.cos(angle))];
     const points=stations.map(project),x=points.map(p=>p[0]),y=points.map(p=>p[1]),x0=Math.min(...x),y0=Math.min(...y);
     const scale=Math.min(510/Math.max(.01,Math.max(...x)-x0),320/Math.max(.01,Math.max(...y)-y0));
     const coord=([a,b])=>[320+(a-(x0+Math.max(...x))/2)*scale,36+(b-y0)*scale];
     const path=points.map(coord),pos=path[idx],station=stations[idx];
     let cursor=0;const line=intervals.map(({top,base,status})=>{
       const endpoints=[M.point(stations,top),M.point(stations,base)];
       while(cursor<stations.length&&stations[cursor][0]<=top)cursor++;const first=cursor;
       const track=[endpoints[0]];
       for(let i=first;i<stations.length&&stations[i][0]<base;i++)track.push(stations[i]);
       track.push(endpoints[1]);
       return `<polyline fill="none" stroke="${status!=="SHUT"?"#58dec1":"#f3ac52"}" stroke-width="7" points="${track.map(p=>coord(project(p))).join(" ")}"/>`;
     });
     id("survey").innerHTML=`<svg viewBox="0 0 640 392" role="img" aria-label="MD TVD"><g fill="#aac3dc" font-size="15">
       ${[0,1,2,3,4].map(j=>`<path d="M24 ${36+80*j} H616" stroke="#2c4764"/>`).join("")}
       <text x="16" y="22">TVD ↓　·　E / N ↻</text>
       <text x="612" y="380" text-anchor="end">MD ${f(station[0])} m</text></g>
       <polyline fill="none" stroke="#4eb4ff" stroke-width="3" points="${path.join(" ")}"/>
       ${line.join("")}${path.filter((_,i)=>i%Math.ceil(path.length/300)===0).map(([a,b])=>`<circle cx="${a}" cy="${b}" r="1.6" fill="#bfe3ff"/>`).join("")}
       <circle cx="${pos[0]}" cy="${pos[1]}" r="6" stroke="#fff" stroke-width="2" fill="#158479"/></svg>`;
     id("pick").textContent=["MD","TVD","E","N"].map((s,j)=>s+" "+f(station[j])+" m").join("  ·  ")+(local||forge?"":"  ·  Inc "+f(station[4]*180/Math.PI)+"°  ·  Az "+f(station[5]*180/Math.PI)+"°");
   }
   id("md").oninput=id("yaw").oninput=draw;draw();
   id("trackcsv").onclick=()=>csv("trajectory",stations.map(([md_m,tvd_m,e_m,n_m])=>({well:name,md_m,tvd_m,e_m,n_m})));
   if(forge){
     id("wide").innerHTML=`<h3>PERF · 2022 · MD / TVD (m)</h3>
       ${table(["Stage","MD","TVD · XYZ","TVD · Table 1","ΔTVD"],intervals.flatMap(v=>[v.top,v.base].map((md,j)=>{
         const z=M.point(stations,md)[1];return [v.stage,md,z,v.reported[j],z-v.reported[j]];
       })))}
       <p>${l("MD 按原测斜表的美制测量英尺换算。XYZ 列用相邻测斜站线性插值。表 1 为论文所列垂深，差异原因未核实。裸眼段终点超出末测点，不外推。|Depths mapped using the survey’s US survey foot. XYZ uses linear MD interpolation. Differences from Table 1 TVD are unresolved. Open hole extends beyond last station and is omitted.|米国測量フィート換算。XYZ は MD 線形補間。論文表1との垂直深度差の原因は未確認。最終点以深の裸坑区間は除外。|Pied d’arpentage américain. XYZ par interpolation linéaire en MD. Écarts de profondeur avec le tableau 1 inexpliqués. Trou ouvert au-delà du relevé exclu.")}</p>`;
   }
   if(local||forge){
     if(local)id("wide").innerHTML=intervals.length?`<h3>${l(completion)} · <span style="color:#168477">OPEN / PERF</span> / SHUT</h3>
       <p>${l("区间端点按测深线性插值|Endpoints interpolated linearly in MD|MD 線形補間|Interpolation linéaire en MD")}</p>
       ${table(["MD₁","MD₂","TVD₁","TVD₂","Status"],intervals.slice(0,200).map(v=>[v.top,v.base,M.point(stations,v.top)[1],M.point(stations,v.base)[1],v.status]))}${Math.min(200,intervals.length)} / ${intervals.length}`:M.perf;
     if(intervals.length)id("mdcsv").onclick=()=>csv("intervals",intervals.map(v=>({well:name,top_md_m:v.top,base_md_m:v.base,status:v.status})));
     return;
   }
   id("wide").innerHTML=`<h3>${l("模型完井记录|Model completions|モデル仕上げ記録|Complétions du modèle")} · COMPDAT</h3>
    <p class="ss-warn">${l("按日期显示各 IJK 最新 COMPDAT 声明。未执行其他井控指令。不能推断现场射孔深度、实际流量或当时开井状态。|Latest COMPDAT entry per IJK by date. Other controls omitted. No inference of field perforation MD, rates or actual well status.|各 IJK の最新 COMPDAT。ほかの坑井制御を除外。実穿孔深度、流量、稼働状態は推定不可。|Dernière entrée COMPDAT par IJK à la date choisie. Autres commandes exclues. Ni profondeur réelle de perforation, ni débit ou état réel déduits.")}</p>
    <div class="svr-row">${select("bore","15/9",names.map(n=>[n,n]))}${select("asof","COMPDAT",[...new Set(D.events.map(x=>x[0]))].map(d=>[d,d]))}
    ${button("events","COMPDAT · CSV")}${button("faults","FAULTS · CSV")}</div>
    <div id="vf-conn"></div><a href="${source}">Volve2OPM · SCH / FAULTS ↗</a>`;
   id("bore").value="P-F-12";id("asof").value="2014-11-28";
   function connections(){
     const v=M.last(D.events,id("bore").value,id("asof").value),n=v.filter(x=>x.status==="OPEN").length;
     id("conn").innerHTML=`<p>OPEN　${n}　　 SHUT　${v.length-n}　 ·　${v.length} IJK</p><div class="vl-dots">${v.map(x=>`<i class="vl-${x.status}" title="${[x.i,x.j,x.k]} · ${x.status}"></i>`).join("")}</div>
     ${v.length?table(["I","J","K","COMPDAT","Date"],v.map(x=>[x.i,x.j,x.k,x.status,x.day])):l("无声明|No entries|記録なし|Aucune entrée")}`;
   }
   id("bore").onchange=id("asof").onchange=connections;connections();
   id("events").onclick=()=>csv("COMPDAT",D.events.map(([date,well,i,j,k,open])=>({date,well,i,j,k,status:open?"OPEN":"SHUT"})));
   id("faults").onclick=()=>csv("FAULTS",D.faults.map(([name,i1,i2,j1,j2,k1,k2,axis,mult])=>({name,i1,i2,j1,j2,k1,k2,axis,explicit_MULTFLT:mult})));
 }
 function showLoop(r){
   const {records,cells:testCells,test,p}=r,last=records.at(-1);
   id("out").innerHTML=`<div class="vl-main">
    <h3>${l("三维渗透率反演|3D permeability inversion|三次元浸透率逆解析|Inversion 3D de perméabilité")}</h3>
    ${cards([["RMSE · ln k",last.logError,"← "+f(r.initialError)],["p · RMSE",test.post.pressure*1000,"kPa ← "+f(test.prior.pressure*1000)],["ΔU",r.delta,"90 d · m³ eq."]])}
    <div class="svr-row">${select("cycle","周期|Cycle|周期|Cycle",records.map((v,j)=>[j,"0"+(j+1)+"　·　"+(30*j)+" d"]))}
    ${select("surface","属性|Property|物性|Propriété",[["post","反演 k|Inverted k|推定 k|k inversé"],["prior","先验 k|Prior k|事前 k|k initial"],["true","合成真值 k|Synthetic k|合成真値 k|k synthétique"],["sd","σ ln k"],["sw","Sw · +30 d"]])}</div>
    <div id="vf-plates"></div><div class="vf-scale"></div><div id="vf-unit"></div>
    <div id="vf-pick" aria-live="polite"></div>
    <p>${l("按 I/J 索引分层。白线为断层面，I+ 与 P− 为情景井。点击格点查看。|I/J layers. White edges mark faults. I+ and P− are scenario wells. Select a cell.|I/J 層。白線は断層面。I+ と P− は仮想坑井。セルを選択。|Couches I/J. Failles en blanc. Puits hypothétiques I+ et P−. Sélectionner une maille.")}</p>
    <div class="svr-row">${button("params","k · CSV",true)}${button("actions","90 d · CSV")}${button("bundle","JSON")}</div>
   </div>
   <div id="vf-wide">
    <h3>${l("断层传导对照|Fault transmissibility|断層透過性|Transmissibilité de faille")} · F_S_NW</h3>
    ${cards([["T′ = M × T",p.fault,r.faultEdges.length+" / 170"],["M = 1",r.noFault,"m³/d"],["M = "+p.fault,r.withFault,"m³/d"]])}
    <p>${l("初始 Sw = 0.2，压差 1 MPa。以公开网格原始 k 对比无阻隔与所选倍率。仅处理相邻匹配面，不含断距重叠与非邻接连接。|Initial Sw = 0.2 and Δp = 1 MPa. Compare base permeability at full and selected transmission. Matching neighbors only, without throw overlap or non-neighbor connections.|初期 Sw=0.2、差圧1 MPa。原浸透率で倍率を比較。一致隣接面のみ、落差重複・非隣接接続なし。|Sw initial = 0,2 et Δp = 1 MPa. Comparaison sur k de base. Faces conformes uniquement, sans recouvrement ni connexion non voisine.")}</p>
    <h3>${l("同化与独立测试|Assimilation & blind test|同化と独立検証|Assimilation et test indépendant")}</h3>
    ${table(["d","χ RMS 0","α 1","α 2","RMSE · ln k","max ε/PV"],records.map((v,j)=>[j*30,...v.trace.map(t=>t.misfit),v.logError,v.actual.error]))}
    ${table(["90 d","RMSE p · kPa","Δq abs · m³/d"],[["先验|Prior|事前|A priori",test.prior],["后验|Posterior|事後|A posteriori",test.post]].map(([k,v])=>[l(k),v.pressure*1000,v.rate]))}
    <h3>${l("滚动注采决策|Closed-loop decisions|閉ループ制御|Décisions en boucle fermée")}</h3>
    ${table(["d","Δp · MPa","Np · m³","Wp · m³","U","U · 2 MPa","ΔU"],records.map((v,j)=>[30*(j+1),v.dp,v.actual.oil,v.actual.water,v.actual.u,v.baseline.u,v.actual.u-v.baseline.u]))}
    <div id="vf-choice"></div>
    <p>U = Np − γ Wp − 0.045 Δp Wi　·　Score = E[U] − λ SD(U)</p>
    <p class="ss-warn">${l("每 30 天选择一次压差，注水上限 80 m³/d。与固定 2 MPa 对照，各自延续饱和度。效用含假设泵耗惩罚，单位为等效体积，不是实际增产或收益。|Choose drawdown every 30 days with an 80 m³/d limit. Compare independent saturation histories against fixed 2 MPa. Utility in equivalent volume includes an assumed pumping penalty, not field gains or profit.|30日ごとに差圧を選択、上限80 m³/d。固定2 MPaと独立に飽和度を継続。等価体積は仮定の動力控除込み。実増産・収益ではない。|Choix tous les 30 jours, limite de 80 m³/j. Trajectoires de saturation distinctes face à 2 MPa fixe. Volume équivalent avec pénalité de pompage hypothétique, sans gain réel garanti.")}</p>
    <details><summary>${l("观测、假设与限制|Observations & limits|観測・制約|Observations et limites")}</summary>
    <p>${l("分区 k = 基础 k × exp(x)。每层 2×2 分区，共 12 个参数，x 截至 ±1.5。每轮 12 个压力点与一个流量，合成瞬时试井压差 1 MPa，无饱和度推进。独立正态误差，流量标准差 0.6 m³/d。两轮 ES-MDA，各 α=2，按已执行的井控从初态重算。第四对试井未同化，比较无噪声参考值。|k = base k × exp(x), 2×2 zones per layer, 12 parameters clipped to ±1.5. Each 1 MPa synthetic snapshot uses 12 pressures and a rate with independent normal errors, σq = 0.6 m³/d, no transport. Two ES-MDA passes with α=2 each. Replay applied controls from initial state. Fourth pair held out with noiseless reference.|k = 基準 k × exp(x)、各層2×2、計12変数を±1.5に制限。1 MPaの瞬時合成試験、圧力12点と流量、独立正規誤差 σq=0.6 m³/d。各α=2の2回同化、初期から再計算。第四組は未同化・無雑音。|k = k initial × exp(x), 2×2 zones par couche, 12 variables bornées à ±1,5. Essai instantané de 1 MPa, 12 pressions et un débit, erreurs normales indépendantes, σq = 0,6 m³/j. Deux passes α=2, rejeu depuis l’état initial. Quatrième paire réservée sans bruit.")}</p>
    <p>${l("同一离散模型生成并反演观测，可能高估可辨识性。单次种子不能证明普适性。|Shared forward and inverse discretization may overstate identifiability. One seed cannot establish generality.|同じ離散化で識別性を過大評価し得る。単一シードの結果。|Même discrétisation directe et inverse, identifiabilité potentiellement surestimée. Une graine ne suffit pas.")}</p>
    <a href="#sector">TPFA · Sw ↗</a>　<a href="${source}/FAULT_NW_NEG.GRDECL">FAULTS ↗</a>　<a href="https://www.sciencedirect.com/science/article/pii/S0098300412000994">ES-MDA ↗</a></details>
   </div>`;
   const fault=new Set(r.faultEdges.map(e=>e.i+e.axis));
   const colors=["#26467d","#215b9c","#1d77ac","#1698af","#2eb4a5","#7dc79f","#c4d784","#f3ce6a","#ef9b4c","#ce5838"];
   let picked=37;
   const cells=v=>testCells.map(({i,j,k,kx,region:z},n)=>({cycle:v.t+1,i,j,k,zone:z+1,base:kx,prior:kx*Math.exp(r.before[z].mean),post:kx*Math.exp(v.parameters[z].mean),true:kx*Math.exp(r.hidden[z]),sd:v.parameters[z].sd,sw:v.actual.sw[n]}));
   function draw(){
     const v=records[+id("cycle").value],key=id("surface").value,values=cells(v);
     const [low,high,unit]=key==="sw"?[.2,.8,"Sw"]:key==="sd"?[0,1.6,"σ ln k"]:[Math.min(...testCells.map(c=>c.kx))*Math.exp(-1.5),Math.max(...testCells.map(c=>c.kx))*Math.exp(1.5),"mD"];
     id("plates").innerHTML=[0,1,2].map(z=>`<div><b>K = ${41+z}</b><div class="vl-sheet">${values.slice(25*z,25*z+25).map((c,j)=>{
       const n=j+25*z,value=c[key];
       const t=unit==="mD"?Math.log(value/low)/Math.log(high/low):(value-low)/(high-low);
       return `<button type="button" data-vcell="${n}" aria-label="${[c.i,c.j,c.k]} · ${f(value)}" title="${f(value)}" style="background:${colors[Math.max(0,Math.min(9,Math.floor(t*10)))]};border-right-width:${fault.has(n+"X")?4:0}px;border-bottom-width:${fault.has(n+"Y")?4:0}px">${n===25?"I+":n===49?"P−":""}</button>`
     }).join("")}</div></div>`).join("");
     id("unit").textContent=f(low)+" – "+f(high)+" "+unit+(unit==="mD"?" · log":"");
     id("choice").innerHTML=`<h3>${30*v.t}–${30*(v.t+1)} d · Δp → ${v.dp} MPa</h3>${table(["MPa","E[Np]","E[Wp]","P10 U","P90 U","SD U","Score"],v.options.map(o=>[o.dp,o.oil,o.water,o.p10,o.p90,o.sd,o.score]))}`;
     function inspect(n){
       picked=n;const c=values[n];
       id("plates").querySelector("[aria-pressed=true]")?.removeAttribute("aria-pressed");
       id("plates").querySelector('[data-vcell="'+n+'"]').setAttribute("aria-pressed","true");
       id("pick").textContent=`IJK ${[c.i,c.j,c.k].join("/")}  ·  k₀ ${f(c.base)}  ·  k̂ ${f(c.post)}  ·  k* ${f(c.true)} mD  ·  σ ln k ${f(c.sd)}  ·  Sw ${f(c.sw)}`;
     }
     id("plates").onclick=e=>{if(e.target.hasAttribute("data-vcell"))inspect(+e.target.dataset.vcell)};
     inspect(picked);
   }
   id("cycle").value=2;id("cycle").onchange=id("surface").onchange=draw;draw();
   id("params").onclick=()=>csv("synthetic-k",records.flatMap(cells));
   id("actions").onclick=()=>csv("synthetic-controls",records.flatMap(v=>v.options.map(o=>({start_d:30*v.t,...o,selected:o.dp===v.dp}))));
   id("bundle").onclick=()=>file("closed-loop.json",JSON.stringify({type:"synthetic",revision:VolveBuild.volveHash,...r},(_,v)=>ArrayBuffer.isView(v)?Array.from(v):v),"application/json");
 }
 return {form,bind,runLoop,showLoop};
};
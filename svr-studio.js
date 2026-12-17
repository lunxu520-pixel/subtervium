"use strict";
(()=>{
 const host=document.getElementById("svr-studio");
 if(!host)return;
 const M=studioPhysics(discoveryEngine,discoveryVolume);
 const lang=["zh","en","ja","fr"].indexOf(document.documentElement.lang.slice(0,2));
 const L=s=>s.split("|")[lang]||s.split("|")[1]||s;
 const id=s=>document.getElementById("v3-"+s);
 const f=n=>n==null?"—":(n&&Math.abs(n)<.001?n.toExponential(2):String(+n.toPrecision(5)));
 const btn=(s,text,main=false)=>`<button type="button" id="v3-${s}" class="${main?"svr-primary":""}">${L(text)}</button>`;
 const opts=items=>items.map(([k,v])=>`<option value="${k}">${L(v)}</option>`).join("");
 const select=(s,title,items)=>`<label>${L(title)}<select id="v3-${s}">${opts(items)}</select></label>`;
 const num=(s,title,min,max,step=1)=>`<label title="${min} – ${max}">${L(title)}<input id="v3-${s}" required type="number" min="${min}" max="${max}" step="${step}"></label>`;
 const axes=["X","Y","Z"];
 const triple=(key,text)=>`<div class="v3-coord"><span>${L(text)}</span>${axes.map((a,i)=>num(key+i,a,1,M.dimensions[i])).join("")}</div>`;
 const table=(heads,rows)=>`<div class="svr-scroll"><table><thead><tr>${heads.map(s=>`<th>${s}</th>`).join("")}</tr></thead><tbody>${rows.map(r=>`<tr>${r.map(v=>`<td>${v}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
 const stats=items=>`<div class="v3-stats">${items.map(([title,value])=>`<div>${L(title)}<b>${value}</b></div>`).join("")}</div>`;
 const drawdown="压降|Drawdown|圧力降下|Rabattement",target="目标区|Target|対象|Cible",reset="恢复示例|Reset example|初期例|Réinitialiser";
 const modes=[["late","36 h 测压|36 h only|36 h のみ|36 h seul"],["pressure","四次测压|Four pressures|圧力4点|Quatre pressions"],["joint","测压 + 孔隙度|Pressure + porosity|圧力と孔隙率|Pression + porosité"]];
 const caption=L("合成模型 · 单相瞬态|Synthetic · single-phase transient|合成モデル · 単相非定常|Synthèse · transitoire monophasique");
 host.innerHTML=`<div class="v3-top"><div><b>Subtervium Studio</b>　<span>${caption}</span></div><div>
 <a href="engineering.html?svLab=1">Studio 2D</a><a href="#joint">${L("联合反演|Joint inversion|同時逆解析|Inversion")}</a><a href="research-workspace.html">Discovery ↗</a></div></div>
 <div class="v3-layout">
 <div class="v3-left">
 <div class="v3-heading"><h3>01　${L("地质建模|Geological model|地質モデル|Modèle géologique")}</h3>${btn("undo","撤销|Undo|元に戻す|Annuler")}</div>
 <form id="v3-form">
 <div class="v3-pair">${select("base","背景|Background|背景|Fond",[["seeded","地层|Strata|地層|Strates"],["uniform","均质|Uniform|均質|Uniforme"]])}
 ${num("seed","种子|Seed|シード|Graine",1,99999999)}</div>
 <div class="v3-pair">${select("box","岩性区|Zone|領域|Zone",[])}<div class="svr-row">${btn("add","＋") }${btn("remove","−")}</div></div>
 ${triple("lo","起点|From|開始|Début")}${triple("hi","终点|To|終了|Fin")}
 <div class="v3-pair">${num("k","k · mD",1,1000,"any")}${num("phi","φ · 0.02 – 0.4",.02,.4,"any")}</div>
 <p class="svr-note">${L("后加区域覆盖先前区域。最后一区为反演目标。网格编号从 1 开始。|Later zones overwrite earlier ones. Invert the last zone. Cell numbers start at 1.|後の領域で上書きし、最後を逆解析。番号は1から。|La dernière zone prime et sert de cible. Indices à partir de 1.")}</p>
 <details id="v3-wells"><summary>${L("井位与求解设置|Wells and solver|坑井と計算設定|Puits et calcul")}</summary>
 ${triple("well","抽采 W|Pump W|揚水 W|Puits W")}${triple("gauge","测压 A|Fit A|観測 A|Calage A")}${triple("check","留出 B|Test B|検証 B|Test B")}
 <div class="v3-pair">${num("rate","Q · m³/d",0,150,"any")}${select("step","Δt · h",[[1,"1"],[.5,"0.5"]])}</div>
 </details></form>
 <div class="svr-row">${btn("solve","求解压力|Solve pressure|圧力計算|Calculer",true)}${btn("reset",reset)}</div>
 </div>
 <div class="v3-main">
 <div class="v3-heading"><h3>02　${L("三维属性场|3D property volume|3D物性分布|Volume 3D")}</h3><div class="svr-row">
 ${select("field","",[["k","渗透率|Permeability|浸透率|Perméabilité"],["phi","孔隙度|Porosity|孔隙率|Porosité"],["p",drawdown]])}
 ${btn("view","复位视角|Reset view|視点リセット|Recentrer")}${btn("png","PNG ↓")}</div></div>
 <div class="v3-scene"><canvas id="v3-canvas" width="1800" height="966" tabindex="0" aria-label="${L("拖动旋转，点击查询|Drag to orbit, click to inspect|ドラッグで回転、クリックで照会|Glisser pour tourner, cliquer pour lire")}"></canvas>
 <div id="v3-scale"></div></div>
 <div class="v3-cuts">${axes.map((a,i)=>`<label>${a} <output id="v3-n${i}"></output><input type="range" id="v3-cut${i}" min="1" max="${M.dimensions[i]}" value="${i===1?5:1}"></label>`).join("")}</div>
 <div class="svr-row" id="v3-timebar" hidden>${btn("play","播放|Play|再生|Lecture")}<input aria-label="t / h" type="range" min="0" max="3" value="3" id="v3-time"><output id="v3-timeval"></output></div>
 <div class="v3-pick"><span id="v3-cell"></span>
 ${select("action","", [["inspect","点击读数|Inspect cell|セル照会|Lire"],["lo","设为起点|Set start|始点に設定|Début"],["hi","设为终点|Set end|終点に設定|Fin"],["well","W"],["gauge","A"],["check","B"]])}</div>
 <p class="svr-note">${L("拖动旋转，滑块切去低编号网格。点击单元可查询或设置坐标。井位为投影符号，垂向放大 2 倍。|Drag to orbit. Sliders clip low indices. Click a cell to inspect or place a corner or well. Well symbols projected, vertical scale ×2.|ドラッグで回転。小さい番号側を切断。セルを選び照会・配置。坑井記号は投影、鉛直2倍。|Glissez pour pivoter. Coupez les indices bas et cliquez pour lire ou placer un puits. Puits projetés, verticale ×2.")}</p>
 </div></div>
 <div class="v3-bar"><span id="v3-status" role="status"></span><progress hidden id="v3-progress"></progress>${btn("cancel","取消|Cancel|中止|Annuler")}
 <div class="svr-row">${btn("save","保存|Save|保存|Enregistrer")}${btn("load","读取|Load|読込|Charger")}${btn("import","导入|Import|読込 JSON|Importer")}<input type="file" id="v3-file" accept=".json" hidden>${btn("json","JSON ↓")}${btn("csv","CSV ↓")}</div></div>
 <div id="v3-audit" role="status" hidden></div>
 <div id="v3-solution"></div>
 <section id="joint">
 <h2>03　${L("渗透率与孔隙度联合反演|Joint permeability and porosity inversion|浸透率・孔隙率の同時逆解析|Inversion de perméabilité et de porosité")}</h2>
 <p>${L("锁定背景和区域边界，对目标区逐一求解 49 组 k、φ。用 A 点合成压降与目标区孔隙度测井约束模型，B 点仅用于验证。|Hold geometry and background fixed. Solve 49 k–φ pairs for the target. Use synthetic drawdown at A and a target porosity log. Reserve B for testing.|背景と領域を固定し、49組の k と φ を計算。Aの合成圧力降下と対象領域の孔隙率を利用し、Bで検証。|Géométrie et fond fixés, testez 49 couples k–φ avec le rabattement synthétique en A et une mesure de porosité de la cible. B est réservé au test.")}</p>
 <div class="svr-row">${num("noise","σp · kPa",.001,500,"any")}${num("logNoise","σφ · 0.001 – 0.2",.001,.2,"any")}${select("mode","观测组合|Observations|観測|Observations",modes)}
 ${btn("run","运行联合反演|Run inversion|逆解析開始|Inverser",true)}${btn("pairs","49 × CSV ↓")}</div>
 <div id="v3-jstatus" role="status"></div>
 <div id="v3-post"></div>
 </section>
 <details class="v3-method"><summary>${L("方法、边界与局限|Methods, boundaries and limitations|手法・境界条件と限界|Méthode, frontières et limites")}</summary>
 <p>φᵢ cₜ V (sᵢⁿ⁺¹ − sᵢⁿ) / Δt + Σⱼ Tᵢⱼ(sᵢⁿ⁺¹ − sⱼⁿ⁺¹) = Qᵢ　·　Tᵢⱼ = 2 V / [μ dᵢⱼ² (1/kᵢ + 1/kⱼ)]</p>
 <p>40 × 40 × 10 m · μ = 1 mPa·s · cₜ = 1.4 × 10⁻⁹ Pa⁻¹ · s(0) = 0 · IC(0)-PCG ≤ 10⁻⁹</p>
 <p>${L("封闭外边界，单相微可压缩，恒定抽采，忽略重力、井储及表皮效应。后向欧拉有限体积，井格平均压降不等于井底压力。均质背景为 100 mD、φ = 0.2。守恒残差不能代替网格收敛性。|Sealed boundaries, slightly compressible single phase, constant withdrawal. No gravity, well storage or skin. Backward Euler finite volumes. Cell averages, not bottomhole pressures. Uniform background: 100 mD, φ = 0.2. Closure does not establish mesh convergence.|外部流束ゼロ、単相微圧縮、定量揚水。重力、坑井貯留とスキンは無視。後退オイラー有限体積法。均質背景100 mD、φ = 0.2。セル平均。保存残差は格子誤差を含まない。|Bords fermés, fluide peu compressible, débit constant. Sans gravité, stockage du puits ni skin. Volumes finis implicites, pressions moyennes de cellule. Fond uniforme 100 mD, φ = 0,2. Le bilan ne mesure pas la convergence de grille.")}</p>
 <p>p(k, φ | d) ∝ exp(−χ²/2) · χ² = Σ[(sᴬ−dᴬ)/σp]² + [(φ−φₗₒg)/σφ]²</p>
 <p>${L("无附加噪声，σ 为独立高斯观测误差假设。只对所选观测累加。49 点先验等权，区间为边际等尾 95% 离散分位数。候选之外的真值、固定几何及相同的正反演网格会使区间偏窄。|No noise added. Independent Gaussian errors assumed for selected observations only. Equal mass per candidate. Intervals use equal-tail 95% marginal quantiles. Off-grid truth, fixed geometry and identical forward and inverse grids can give overconfidence.|無雑音。選択観測に独立正規誤差を仮定。候補等重み、周辺等裾95%区間。候補外の真値や固定形状、同一格子により過信に注意。|Sans bruit ajouté. Erreurs gaussiennes indépendantes pour les observations retenues. Candidats équiprobables, intervalles marginaux centraux à 95 %. Géométrie fixée et grille identique peuvent sous-estimer les incertitudes.")}</p>
 <a href="https://www.sintef.no/contentassets/16105b214a6b4d58b442f06370c6fc42/mrst-book-2016.pdf#page=141">Finite volumes ↗</a> · <a href="https://www.damtp.cam.ac.uk/research/cia/files/teaching/Inverse_Problems_2019/LectureNotes2019.pdf#page=72">Bayesian inverse problems ↗</a> · <a href="discovery-3d.html">World 3D</a></details>`;

 let m=M.defaults(),rock,zone=0,selected=m.gauge,sol=null,samples=null,job=null,animation=null,valid=true;
 let imported=null;
 const undo=[],storage="subtervium.studio.volume.v1",mode=()=>id("mode").value;
 id("mode").value="joint";
 const on=(key,cb,type="click")=>id(key).addEventListener(type,cb);
 const val=k=>Number(id(k).value);
 const point=k=>axes.map((_,i)=>val(k+i)-1);
 const writePoint=(key,xyz)=>xyz.forEach((n,i)=>id(key+i).value=n+1);
 const targetBox=()=>m.boxes.at(-1);
 const time=()=>val("time");
 const view=studioView(id("canvas"),M,xyz=>{
   selected=xyz;
   const key=id("action").value;
   if(key==="inspect"||job){draw();return}
   if(["lo","hi"].includes(key)){
     const b=m.boxes[zone],other=key==="lo"?"hi":"lo";
     writePoint(other,b[other].map((v,i)=>key==="lo"?Math.max(xyz[i],v):Math.min(xyz[i],v)));
   }
   writePoint(key,xyz);edit();id("action").value="inspect";
 });
 function draw(){
   const field=id("field").value,isP=field==="p"&&!!sol;
   const v=isP?sol.snapshots[time()]:field==="phi"?rock.phi:rock.k;
   const unit=isP?"Δp [kPa]":field==="phi"?"φ":"log₁₀(k / mD)";
   const cut=axes.map((_,i)=>val("cut"+i)-1);
   const lo=isP?0:Math.min(...v),hi=isP?sol.maxDrop:Math.max(...v);
   const marks={W:m.well,A:m.gauge,B:m.check};
   view.render({values:v,lo,hi,unit,cut,marks});
   id("scale").innerHTML=`<span>${f(lo)}</span><i style="background:${hi===lo?view.ramp[0]:"linear-gradient(90deg,"+view.ramp.join(",")+")"}"></i><span>${f(hi)}</span>`;
   const i=M.index(selected);
   id("cell").textContent="["+selected.map(n=>n+1).join(", ")+"] · ("+M.metres(selected).join(", ")+") m · "+f(10**rock.k[i])+" mD · φ "+f(rock.phi[i])+(sol?" · "+f(sol.snapshots[time()][i])+" kPa":"");
   cut.forEach((v,i)=>id("n"+i).textContent="≥ "+(v+1));
   id("timebar").hidden=!isP;id("timeval").textContent=M.times[time()]+" h";
 }
 function status(s,bad=false){
   id("status").textContent=L(s);id("status").classList.toggle("v3-alert",bad);
   id("jstatus").textContent=(job||bad)?L(s):"";
 }
 function controls(){
   for(const key of ["save","json","solve","run","csv","pairs"])id(key).disabled=!valid||!!job;
   id("csv").disabled||=!sol;id("pairs").disabled||=!samples;
   id("cancel").hidden=!job;id("progress").hidden=!job;
   id("field").querySelector('[value="p"]').disabled=!sol;
   id("undo").disabled=!undo.length;id("remove").disabled=m.boxes.length===1;
   id("add").disabled=m.boxes.length>=12;
   id("seed").disabled=m.background==="uniform";
   id("form").querySelectorAll("input,select").forEach(el=>{if(el.id!=="v3-seed")el.disabled=!!job});
   for(const k of ["box","add","remove","import","load","reset","undo"])if(job)id(k).disabled=true;
   for(const k of ["box","import","load","reset","noise","logNoise","mode","action"])id(k).disabled=!!job;
   id("seed").disabled=!!job||m.background==="uniform";
 }
 function stop(){clearInterval(animation);animation=null;id("play").textContent=L("播放|Play|再生|Lecture")}
 function clear(){
   imported=sol=samples=null;stop();id("audit").hidden=true;
   if(id("field").value==="p")id("field").value="k";
   id("post").replaceChildren();id("solution").replaceChildren();
   status("待求解|Ready to solve|計算待ち|Prêt");
 }
 function fields(){
   const b=m.boxes[zone];
   id("base").value=m.background;
   for(const k of ["step","seed","rate","noise","logNoise"])id(k).value=m[k];
   id("box").innerHTML=opts(m.boxes.map((_,i)=>[i,"Z"+(i+1)+(i===m.boxes.length-1?" · "+L(target):"")]));
   id("box").value=zone;
   for(const k of ["k","phi"])id(k).value=b[k];
   for(const k of ["lo","hi"])writePoint(k,b[k]);
   for(const k of ["well","gauge","check"])writePoint(k,m[k]);
   valid=true;controls();
 }
 function commit(next,z=zone,keep=true){
   next=M.validate(next);
   if(keep){undo.push({m,zone});if(undo.length>32)undo.shift()}
   m=next;zone=z;rock=M.prepare(m);clear();fields();draw();
 }
 function edit(){
   if(job)return;
   const next=structuredClone(m);
   try{
     next.background=id("base").value;
     for(const k of ["step","seed","rate"])next[k]=id(k).value===""?NaN:val(k);
     for(const k of ["well","gauge","check"])next[k]=point(k);
     next.boxes[zone]={lo:point("lo"),hi:point("hi"),k:val("k"),phi:val("phi")};
     commit(next);
   }catch(e){
     valid=false;clear();draw();controls();status(e.message+" · "+L("显示上一次有效网格|Last valid mesh shown|前回の有効格子を表示|Dernier maillage valide affiché"),true);
   }
 }
 function plot(){
   const obs=sol.A,check=sol.B;
   const max=Math.max(...obs,...check,1e-12);
   const path=(a,color)=>`<polyline fill="none" stroke="${color}" stroke-width="2.5" points="${a.map((v,i)=>[52+M.times[i]*12,134-110*v/max].join(",")).join(" ")}"/>${a.map((v,i)=>`<circle cx="${52+M.times[i]*12}" cy="${134-110*v/max}" r="4" fill="${color}"><title>${M.times[i]} h · ${f(v)} kPa</title></circle>`).join("")}`;
   return `<svg viewBox="0 0 520 165" role="img" aria-label="A, B · Δp (kPa)"><path stroke="var(--muted)" fill="none" d="M52 16V134H500"/><g fill="var(--ink)" font-size="13"><text x="8" y="14">kPa</text><text x="1" y="32">${f(max)}</text><text x="36" y="137">0</text>${M.times.map(h=>`<text x="${52+12*h}" y="154" text-anchor="middle">${h} h</text>`).join("")}</g>${path(obs,"var(--link)")}${path(check,"var(--good)")}</svg>`;
 }
 function solution(){
   id("solution").innerHTML=stats([["W · 36 h · kPa",f(sol.W.at(-1))],["A · 36 h · kPa",f(sol.A.at(-1))],["B · 36 h · kPa",f(sol.B.at(-1))],["max ‖r‖ / ‖b‖",sol.residual.toExponential(2)],["max |ΔV| · m³",sol.volumeError.toExponential(2)]])+
   `<div class="v3-results"><div><b style="color:var(--link)">● A</b>　<b style="color:var(--good)">● B</b>　${L(drawdown)} · kPa${plot()}</div>
   ${table(["t · h","W · kPa","A · kPa","B · kPa"],M.times.map((t,i)=>[t,f(sol.W[i]),f(sol.A[i]),f(sol.B[i])]))}</div>`;
 }
 function post(){
   if(!samples)return;
   const truth=targetBox();
   const scores=modes.map(([key])=>M.posterior(samples,{A:sol.A,B:sol.B,phi:truth.phi},m.noise,m.logNoise,key));
   const r=scores.find(x=>x.mode===mode());
   const max=Math.max(...r.weights);
   const off=!M.K.includes(truth.k)||!M.Phi.includes(truth.phi);

   id("post").innerHTML=stats([["E[k] · mD",f(r.k.mean)],["E[φ]",f(r.phi.mean)],["ρ(k, φ)",f(r.rho)],["B · RMSE · kPa",f(r.rmse)],["min χ²",f(r.chi2)]])+
    (r.flat?`<p class="v3-alert">${L("观测无法区分候选组合。|Observations cannot distinguish candidates.|候補を識別できません。|Candidats indiscernables.")}</p>`:"")+
    (!r.flat&&r.ties>1?`<p class="v3-alert">${L("存在并列最优组合，无法唯一确定的参数以横线标记。|Tied optima. Dashes mark ambiguous parameters.|最適解は複数。識別不能の値は横線で表示。|Plusieurs optima. Les paramètres ambigus sont indiqués par un tiret.")} (${r.ties})</p>`:"")+
    (off?`<p class="v3-alert">${L("真值不在候选网格上。|Truth is outside the candidate set.|真値は候補外です。|Vérité hors grille.")}</p>`:"")+
    `<div class="v3-results"><div><h3>p(k, φ | d) · %</h3>
    <div class="svr-scroll"><div id="v3-heat"><span>φ＼k</span>${M.K.map(k=>`<span>${k}</span>`).join("")}
    ${M.Phi.map((phi,i)=>`<span>${phi}</span>`+M.K.map((k,j)=>{
      const h=i*M.K.length+j,w=r.weights[h],v=w/max;
      return `<button data-pair="${h}" aria-label="k ${k} φ ${phi} ${f(w*100)}%" title="${f(w*100)}%" style="background:hsl(${195+25*v} 69% ${96-65*v}%);color:${v>.55?"white":"#09284b"}">${w===0?"0":w<.0005?"‹.05":(w*100).toFixed(1)}</button>`;
    }).join("")).join("")}</div></div><div id="v3-info"></div></div>
    <div><h3>${L("边际区间与合成真值|Marginals & synthetic truth|周辺区間と合成真値|Marginales et vérité synthétique")}</h3>
    ${table(["","95%","MAP",L("真值|Truth|真値|Vérité")],[["k · mD",r.k.low+" – "+r.k.high,r.mapK??"—",truth.k],["φ",r.phi.low+" – "+r.phi.high,r.mapPhi??"—",truth.phi]])}
    ${table(["t · h","E[B] · kPa","B · kPa","Δ · kPa"],M.times.map((t,i)=>[t,f(r.B[i]),f(sol.B[i]),f(r.B[i]-sol.B[i])]))}</div></div>
    <h3>${L("同一候选集上的观测对照|Compare evidence on the same grid|同じ候補上の比較|Comparaison à grille fixe")}</h3>
    ${table([L("观测|Observation|観測|Mesures"),"σk · mD","σφ","Dₖₗ · bit","B · RMSE · kPa"],scores.map((s,i)=>[L(modes[i][1]),f(s.k.sd),f(s.phi.sd),f(s.information),f(s.rmse)]))}`;
   function show(h){
     const v=samples[h];
     id("info").textContent="k "+v.k+" mD · φ "+v.phi+" · "+f(r.weights[h]*100)+"% · B (36 h) "+f(v.B.at(-1))+" kPa";
   }
   if(r.map!=null)show(r.map);
   id("heat").onclick=e=>{if(e.target.dataset.pair!=null)show(+e.target.dataset.pair)};
 }
 function end(){job?.terminate();job=null;controls()}
 function failure(err){imported=null;end();status(err,true)}
 function run(cmd){
   if(job||!valid)return;
   if(cmd==="inverse"&&!sol){run("chain");return}
   const compute=cmd==="inverse"?"inverse":"solve";
   const source=discoveryEngine.toString()+"\n"+discoveryVolume.toString()+"\n"+studioPhysics.toString()+"\nonmessage=studioPhysics(discoveryEngine,discoveryVolume).worker;";
   const url=URL.createObjectURL(new Blob([source],{type:"text/javascript"}));
   try{
     job=new Worker(url);
     controls();stop();id("progress").value=0;
     const label=L(compute==="inverse"?"联合反演|Inverting|逆解析|Inversion":"压力求解|Solving|計算中|Calcul");
     status(label);
     job.onerror=e=>failure(e.message||"Worker error");
     job.onmessage=({data})=>{
       if(data.error){failure(data.error);return}
       if(data.total){id("progress").max=data.total;id("progress").value=data.done;status(label+" · "+data.done+" / "+data.total);return}
       end();
       if(data.cmd==="solve"){
         sol=data.data;id("field").value="p";solution();draw();controls();
         if(cmd==="chain"){run("inverse");return}
       }else{samples=data.data;post();controls()}
       if(imported){
         const diff=M.differences(M.record(m,sol,samples,mode()),imported);
         const audit=id("audit");audit.hidden=false;audit.classList.toggle("v3-alert",!!diff.length);
         audit.textContent=diff.length?L("复算不一致，显示重新计算的值|Replay mismatch. Fresh values shown|再計算不一致。新しい値を表示|Écart de calcul. Résultats recalculés affichés")+" · "+diff.join(", "):L("已从参数独立复算，记录一致|Independent replay matched|再計算で一致|Résultats reproduits");
         imported=null;
       }
       status("计算完成|Completed|計算完了|Calcul terminé");
     };
     job.postMessage({cmd:compute,model:m});
   }catch(e){failure(e.message)}finally{URL.revokeObjectURL(url)}
 }

 function exportFile(content,ext){
   const a=document.createElement("a"),blob=content instanceof Blob?content:new Blob([content],{type:ext==="json"?"application/json":"text/csv"});
   a.href=URL.createObjectURL(blob);a.download="Subtervium-"+m.seed+"-"+ext.replace("csv","grid")+"."+ext;
   if(ext==="csv"&&content.startsWith("k_mD"))a.download="Subtervium-posterior-"+m.seed+".csv";
   a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
 }
 function load(raw){
   try{const parsed=JSON.parse(raw);
     if(parsed.model&&(parsed.synthetic!==true||!modes.some(([k])=>k===parsed.mode)))throw Error("SV3 · invalid model record");
     commit(parsed.model??parsed,(parsed.model??parsed).boxes.length-1);
     selected=m.gauge;draw();
     if(parsed.model)id("mode").value=parsed.mode;
     if(parsed.model&&parsed.diagnostics?.log){
       imported=parsed;
       run(parsed.samples?"inverse":"solve");return;
     }
     status("已读入参数，请重新求解|Parameters loaded. Solve again.|再計算してください|Paramètres chargés, recalculez.")}
   catch(e){status(e.message,true)}
 }
 on("file",async()=>{
   const file=id("file").files[0];if(!file||job)return;
   try{if(file.size>2e6)throw Error("JSON > 2 MB");const raw=await file.text();if(!job)load(raw)}
   catch(e){status(e.message,true)}
 },"change");
 on("save",()=>{try{localStorage.setItem(storage,JSON.stringify(m));status("已保存参数|Parameters saved|設定保存済み|Paramètres enregistrés")}catch(e){status(e.message,true)}});
 on("load",()=>{try{const v=localStorage.getItem(storage);if(!v)throw Error(L("无存档|No saved parameters|保存なし|Aucune sauvegarde"));load(v)}catch(e){status(e.message,true)}});
 on("import",()=>{id("file").value="";id("file").click()});
 on("json",()=>{
   const report=M.record(m,sol,samples,mode());
   exportFile(JSON.stringify(report,null,2),"json");
 });
 on("csv",()=>exportFile(["x_m,y_m,depth_m,k_mD,phi,"+M.times.map(t=>"drawdown_"+t+"h_kPa").join(","),
   ...Array.from(rock.k,(k,i)=>[...M.metres(M.coords(i)),10**k,rock.phi[i],...sol.snapshots.map(a=>a[i])].join(","))].join("\r\n"),"csv"));
 on("pairs",()=>{
   const r=M.posterior(samples,{A:sol.A,B:sol.B,phi:targetBox().phi},m.noise,m.logNoise,mode());
   exportFile(["k_mD,phi,mode,posterior,A1_kPa,A4_kPa,A12_kPa,A36_kPa,B1_kPa,B4_kPa,B12_kPa,B36_kPa,closure_m3,residual",
     ...samples.map((s,i)=>[s.k,s.phi,r.mode,r.weights[i],...s.A,...s.B,s.volumeError,s.residual].join(","))].join("\r\n"),"csv");
 });
 on("png",()=>id("canvas").toBlob(blob=>exportFile(blob,"png")));
 on("solve",()=>run("solve"));on("run",()=>samples?post():run("inverse"));
 on("cancel",()=>{imported=null;end();status("已取消|Canceled|中断|Annulé")});
 on("reset",()=>{selected=M.defaults().gauge;commit(M.defaults(),0)});
 on("form",e=>e.preventDefault(),"submit");
 on("form",e=>{
   if(e.target===id("box")){
     zone=val("box");fields();draw();return;
   }
   edit();
 },"change");
 on("add",()=>{const next=structuredClone(m);next.boxes.push({lo:[13,1,4],hi:[18,6,7],k:160,phi:.22});commit(next,next.boxes.length-1)});
 on("remove",()=>{const next=structuredClone(m);next.boxes.splice(zone,1);commit(next,Math.min(zone,next.boxes.length-1))});
 on("undo",()=>{const prev=undo.pop();if(prev)commit(prev.m,prev.zone,false)});
 on("mode",()=>{id("audit").hidden=true;post()},"change");
 for(const k of ["noise","logNoise"])on(k,()=>{
   try{
     const next=M.validate({...m,[k]:val(k)});m=next;id("audit").hidden=true;post();
   }catch(e){id(k).value=m[k];status(e.message,true)}
 },"change");
 on("field",()=>{stop();draw()},"change");
 for(let i=0;i<3;i++)on("cut"+i,draw,"input");
 on("view",()=>{view.rotate(.54,.43);for(let i=0;i<3;i++)id("cut"+i).value=1;draw()});
 on("time",draw,"input");
 on("play",()=>{
   if(animation){stop();return}
   id("play").textContent="Ⅱ";
   animation=setInterval(()=>{id("time").value=(time()+1)%4;draw()},850);
 });
 window.addEventListener("pagehide",()=>{stop();if(job){imported=null;end()}});
 commit(m,0,false);
 if(location.hash==="#joint")requestAnimationFrame(()=>document.getElementById("joint").scrollIntoView());
})();

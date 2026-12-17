"use strict";
(()=>{
 const {esc,fmt,table,plot,csv,download}=Phase3Learn,G=GeoLab,E=Eng;
 const locale=document.documentElement.lang.slice(0,2),lang=["zh","en","ja","fr"].indexOf(locale);
 const l=x=>{const a=String(x).split("|");return a[lang]||globalThis.petroTranslate?.(a[1]||a[0])||a[1]||a[0]};
 const $=k=>document.getElementById("gs-"+k),root=document.getElementById("gs");
 const option=(v,n)=>`<option value="${esc(v)}">${esc(l(n))}</option>`;
 const states={},ids=Object.keys(G.models),key="geo:v1";
 let id,m,r,field=false,worker,timeout,version=0,exportMap;
 const unit=u=>E.unit(u||"",field);
 const show=(x,u)=>typeof x==="number"?fmt(E.convert(x,u,field)):x==null?"—":l(x);
 const metrics=rows=>rows.map(([n,x,u])=>`<div>${esc(l(n))}<strong>${esc(show(x,u))} <small>${typeof x==="number"?esc(unit(u)):""}</small></strong></div>`).join("");
 const btn=(id,text)=>`<button type="button" id="gs-${id}">${l(text)}</button>`;
 const title="地下资源与能源工程|Subsurface Resources and Energy Engineering|地下資源・エネルギー工学|Ressources souterraines et ingénierie énergétique";
 const dataLabel=()=>r?.source?l(r.source):r?.v.data?.trim()?l("用户观测，未经核验|User observations, unverified|未検証の観測値|Mesures non vérifiées"):l("教学合成算例|Synthetic case|合成例|Cas synthétique");
 const safety=l("教学研究，禁止用于现场安全决策|Teaching only. No field decisions|教育専用、現場判断不可|Étude uniquement, sans usage opérationnel");
 root.innerHTML=`<select id="gs-quick" aria-label="Lab">${ids.map((k,i)=>option(k,String(i+1).padStart(2,"0")+" · "+l(G.models[k].name))).join("")}</select><nav class="gs-nav">${ids.map((k,i)=>`<a href="#${k}"><small>${String(i+1).padStart(2,"0")}</small> ${l(G.models[k].name)}</a>`).join("")}</nav>
 <div class="gs-tools"><h2 id="gs-title"></h2><a href="research-showcase.html">${l("科研作品集|Portfolio|研究成果|Portfolio")} ↗</a><select id="gs-unit" aria-label="Units">${option(0,"SI")}${option(1,"油田单位|Field units|油田単位|Unités pétrolières")}</select>
 ${btn("reset","恢复示例|Reset|リセット|Réinitialiser")}${btn("load","导入 JSON|Import JSON|JSON 読込|Importer JSON")}<input type="file" hidden id="gs-file" accept=".json">${btn("save","保存 JSON|Save JSON|JSON 保存|Exporter JSON")}${btn("report","工程报告|Report|レポート|Rapport")}</div>
 <div class="gs-tools"><p class="gs-status" role="status" id="gs-status"></p><button id="gs-stop" hidden>${l("取消计算|Cancel|中止|Annuler")}</button></div>
 <div class="gs-layout">
 <aside class="gs-box"><h3>${l("实验参数|Parameters|実験条件|Paramètres")}</h3><div id="gs-fields"></div>${btn("run","重新求解|Solve|再計算|Calculer")}</aside>
 <div id="gs-output">
 <section class="gs-box"><div class="gs-metrics" id="gs-metrics"></div>
 <p id="gs-scope" hidden></p><div id="gs-fit" hidden></div><div id="gs-map"><div class="gs-tools"><select id="gs-layer" aria-label="Field"></select>
 <label><input type="checkbox" id="gs-iso"> ${l("等值线|Contours|等値線|Isolignes")}</label>
 <label><input type="checkbox" id="gs-vector" checked> ${l("流线与方向|Streamlines|流線|Lignes de courant")}</label>${btn("raw","场数据 CSV · SI|Field CSV · SI|分布 CSV · SI|Champ CSV · SI")}</div>
 <div class="gs-tools" id="gs-volume" hidden>
 <label>${l("旋转|Rotate|回転|Rotation")} <input id="gs-yaw" type="range" min="-180" max="180" step="1" value="32"></label>
 <select id="gs-bed" aria-label="Layer"><option value="0">${l("三层展开|Exploded view|展開表示|Vue éclatée")}</option><option value="1">L1</option><option value="2">L2</option><option value="3">L3</option></select>${btn("png","网格 PNG|Grid PNG|格子 PNG|Grille PNG")}</div>
 <canvas tabindex="0" id="gs-canvas"></canvas><output id="gs-point"></output><p id="gs-tracehint" hidden>${l("单击剖面选择地震道，或输入 x/L。|Click the section or enter x/L to select a trace.|断面をクリック、または x/L を入力。|Cliquer sur la coupe ou saisir x/L pour choisir la trace.")}</p><p id="gs-rim" hidden>${l("红色井壁弧段表示 F < 0。井壁每 1° 单独采样，背景为网格中心值。|Red wall arcs mark F < 0. Wall sampled at 1° independently of the cell grid.|赤い坑壁弧は F < 0。セルとは別に 1° 刻みで評価。|Arcs rouges pour F < 0. Paroi échantillonnée à 1° indépendamment des mailles.")}</p>
   <div id="gs-time" hidden><div class="gs-tools">${btn("play","播放|Play|再生|Lecture")}<input type="range" id="gs-step" aria-label="t" min="0" step="1"><output id="gs-date"></output></div><div id="gs-profile"></div></div></div>
 <div class="gs-tools"><select id="gs-series" aria-label="Dataset"></select>${btn("csv","数据 CSV|Dataset CSV|データ CSV|Données CSV")}</div>
 <div id="gs-chart"></div><details><summary>${l("数值表|Table|数値表|Tableau")}</summary><div id="gs-values"></div></details></section>
 <section class="gs-box"><h3>${l("数值验证与离散误差|Verification and discretization|数値検証と離散化|Vérification et discrétisation")}</h3>
 <div id="gs-checks"></div><p>${l("加密差值不等于真实误差，解析模型无时间步。|Refinement differences are not true errors. Static solutions have no time steps.|細分化の差は真の誤差ではありません。静的解に時間刻みはありません。|Les écarts de raffinement ne sont pas les erreurs exactes. Pas de pas de temps en statique.")}</p>
 <h3>${l("单参数敏感性|Sensitivity|感度解析|Sensibilité")}</h3>
 <div class="gs-tools"><select aria-label="Input" id="gs-x"></select>→<select aria-label="Metric" id="gs-y"></select>${btn("sweep","扫描 ±10%|Sweep ±10%|走査 ±10%|Balayer ±10%")}</div><p>${l("按原始单位扰动，零值取范围的 1%，超界截断。|Native units. At zero use 1% of the range. Clipped at bounds.|元の単位。ゼロは範囲の1%、上下限で打切り。|Unités d’origine. À zéro, 1 % de la plage. Limité aux bornes.")}</p><div id="gs-sensitivity"></div></section>
 </div></div>
 <section class="gs-box method"><h3>${l("控制方程与边界|Equations and limits|支配方程式と境界|Équations et limites")}</h3><div id="gs-theory"></div>
 <details><summary>中文 / English / 日本語</summary><div id="gs-terms"></div></details>
 <h3>${l("关联研究|Related studies|関連研究|Études associées")}</h3><nav class="gs-nav" id="gs-links"></nav></section>`;
 const status=(s,error=false)=>{$("status").textContent=s;$("status").classList.toggle("gs-error",error)};
 let playTimer;
 function pause(){clearInterval(playTimer);playTimer=null;$("play").textContent=l("播放|Play|再生|Lecture")}
 function profile(){
   const a=r.maps[+$("layer").value],j=+$("step").value;
   $("date").textContent=fmt(r.tables[0].rows[j][0])+" "+r.tables[0].cols[0][1];
   if(a.stack){exportMap=G.volume($("canvas"),{...a,data:a.frames[j]},$("point"),field,+$("yaw").value,+$("bed").value);return}
   if(a.frames){
     exportMap=G.paint($("canvas"),{...a,data:a.frames[j],vectors:a.vectorFrames?.[j]},$("point"),field,$("iso").checked,$("vector").checked);
     return;
   }
   const data=id==="channels"?r.maps:id==="pinn"?r.maps.slice(0,3):id==="plume"&&+$("layer").value<2?r.maps.slice(0,2):[a];
   const lines=data.map(z=>({name:l(z.name),p:z.data.slice(j*z.nx,(j+1)*z.nx).map((x,i)=>[E.convert((i+.5)*r.v.L/z.nx,"m",field),E.convert(x,z.unit,field)])}));
   plot($("profile"),lines,"x · "+unit("m"),unit(a.unit));
 }
 $("play").onclick=()=>{
   if(playTimer){pause();return}
   $("play").textContent=l("暂停|Pause|一時停止|Pause");
   const step=$("step");if(+step.value===+step.max)step.value=0;
   playTimer=setInterval(()=>{step.value=Math.min(+step.max,+step.value+Math.ceil(+step.max/120));profile();if(+step.value===+step.max)pause()},120);
 };
 $("step").oninput=()=>{pause();profile()};
 function invalidate(){
   pause();$("stop").hidden=true;
   version++;clearTimeout(timeout);worker?.terminate();worker=null;r=null;
   $("save").disabled=$("report").disabled=$("output").hidden=true;
   $("sensitivity").replaceChildren();$("sweep").disabled=false;
 }
 $("stop").onclick=()=>{invalidate();status(l("已取消，可重新求解|Cancelled. Solve to retry.|中止しました|Calcul annulé"))};
 function form(){
   const v=states[id];
   $("fields").innerHTML=m.fields.map(([k,d,lo,hi,u,n,opts])=>{
     const conv=x=>Number(E.convert(x,u,field).toPrecision(13));
     const a=opts?`<select id="gs-i-${k}">${opts.map(([i,name])=>`<option value="${i}" ${v[k]===i?"selected":""}>${esc(name)}</option>`).join("")}</select>`:typeof d==="string"?`<textarea rows="5" id="gs-i-${k}">${esc(v[k])}</textarea>`:
       `<input type="number" required step="${u==="int"?"1":"any"}" id="gs-i-${k}" value="${conv(v[k])}" min="${conv(lo)}" max="${conv(hi)}"><small>${k} ∈ [${conv(lo)}, ${conv(hi)}]</small>`;
     return `<label title="${esc(n.split("|").slice(0,3).join(" / "))}">${esc(l(n))} <b>${esc(unit(u))}</b>${a}</label>`
   }).join("");
   if(["theis","bayes","invert"].includes(id))for(const k of id==="invert"?["data"]:["data","testData"]){
     const el=$("i-"+k),file=document.createElement("input");
     file.type="file";file.accept=".csv,.txt";file.setAttribute("aria-label","CSV · "+k);
     el.parentElement.after(file);
     file.onchange=async()=>{
       try{
         const f=file.files[0];if(!f)return;
         E.check(f.size<=64000,"CSV ≤ 64 kB");
         const text=await f.text();if(!el.isConnected)return;
         el.value=text.trim();run();
       }catch(e){status(e.message,true)}
       finally{file.value=""}
     };
   }
 }
 function read(){
   const next={};
   for(const [k,d,lo,hi,u,n,opts] of m.fields){
     const el=$("i-"+k);
     if(opts){next[k]=Number(el.value);continue}
     if(typeof d==="string"){next[k]=el.value;continue}
     if(!el.checkValidity()){el.setAttribute("aria-invalid","true");throw Error(l(n)+" · ["+el.min+", "+el.max+"] "+unit(u))}
     el.removeAttribute("aria-invalid");
     const x=E.convert(el.valueAsNumber,u,field,true);
     next[k]=Math.abs(x-states[id][k])<1e-11*Math.max(1,Math.abs(x))?states[id][k]:E.bound(x,lo,hi);
   }
   return E.validate(id,next);
 }
 const src=URL.createObjectURL(new Blob([globalThis.geoWorker],{type:"text/javascript"}));
 function solve(v){
   if(!worker)worker=new Worker(src);
   return new Promise((ok,fail)=>{
     worker.onmessage=e=>{
       if(e.data.progress){
         const [stage,step,total]=e.data.progress;
         const label=[l("基准网格|Base grid|基準格子|Maillage de base"),"2N","2M","PINN · Adam 1/3","PINN · Adam 2/3","PINN · Adam 3/3","γ = 0","γ = 0 · 2N","γ = 0 · 2M","PINN 2D · Adam","CV · 7","Sw · N","Sw · 2N","Sw · CFL/2","Sw · k₀","CV · 7×6 + 7","12M","3D · IMPES","3D · k₂=k₁","3D · Δt/2","J · k, φ","3D · N+1"][stage];
         const msg=label+" · "+step+" / "+total;
         if(r)$("sensitivity").textContent=msg;else status(msg);
         return;
       }
       e.data.error?fail(Error(e.data.error)):ok(e.data.result);
     };
     worker.onerror=e=>{worker.terminate();worker=null;fail(Error(e.message||"Worker"))};
     worker.postMessage({id,v});
   });
 }
 function draw(){
   if(!r?.maps?.length)return;
   const a=r.maps[+$("layer").value];
   $("vector").parentElement.hidden=!a.vectors&&!a.vectorFrames;
   $("iso").parentElement.hidden=!!(a.classes||a.ticks||a.stack);
   $("volume").hidden=!a.stack;
   $("rim").hidden=!a.rim;
   $("time").hidden=!a.time&&!a.frames;
   if(a.frames)$("canvas").before($("time"));
   else $("rim").after($("time"));
   $("profile").hidden=!!a.frames;
   if(a.frames){$("canvas").onclick=null;$("tracehint").hidden=true;$("canvas").setAttribute("aria-label",l(a.name));profile();return}
   if(a.time){
     let min=Infinity,max=-Infinity;
     for(const x of a.data){min=Math.min(x,min);max=Math.max(x,max)}
     $("profile").yExtent=(["pinn","channels"].includes(id)?r.maps[0].range:[min,max]).map(x=>E.convert(x,a.unit,field));
     profile();
   }
   $("canvas").onclick=a.sample===undefined?null:e=>{
     const bounds=e.currentTarget.getBoundingClientRect();
     const x=((e.clientX-bounds.left)*e.currentTarget.width/bounds.width-88)/860;
     if(x<0||x>1)return;
     $("i-sample").value=(Math.min(a.nx-1,Math.floor(x*a.nx))+.5)/a.nx;
     run();
   };
   $("tracehint").hidden=a.sample===undefined;
   $("canvas").setAttribute("aria-label",l(a.name));
   exportMap=G.paint($("canvas"),a,$("point"),field,$("iso").checked,$("vector").checked);
 }
 const col=([s,u])=>l(s)+(unit(u)?" · "+unit(u):"");
 function plotGroups(a,host,mohr=false){
   const cols=a.cols.map(col);
   for(const group of mohr?[a.plots]:a.plots.map(p=>[p])){
     const div=document.createElement("div");
     if(mohr)div.dataset.equalAxes="true";
     if(id==="theis"||(id==="bayes"&&a.cols[0][0]==="t"))div.dataset.logTime="true";
     host.append(div);
     const lines=group.flatMap(([x,...ys])=>ys.map(j=>({name:cols[j],dots:a.dots?.includes(j),p:a.rows.map(row=>[x,j].map(k=>E.convert(row[k],a.cols[k][1],field)))})));
     const [x,y]=group[0];plot(div,lines,mohr?"σ′ · "+unit("MPa"):cols[x],mohr?"τ · "+unit("MPa"):unit(a.cols[y][1])||cols[y]);
   }
 }
 // Generate report charts from validated numeric rows in a detached container.
 function printPlot(a){
   if(!a.dots&&!(["thm","pinn","carbon","darcy2d","bayes","layers","plume","displace","rolling","strata","invert","channels"].includes(id)&&a.plots.length))return "";
   const host=document.createElement("div");
   plotGroups(a,host);
   return [...host.children].map(div=>{
     const legend=[...div.querySelectorAll(".ds-key button")].map(b=>`<span style="border-left:4px solid ${esc(b.style.borderLeftColor)};padding:0 8px">${esc(b.textContent)}</span>`).join("");
     return `<figure style="margin:12px 0;break-inside:avoid">${div.querySelector("svg").outerHTML}${legend}</figure>`;
   }).join("");
 }
 function chart(){
   const a=r.tables[+$("series").value],cols=a.cols.map(col);
   $("chart").replaceChildren();
   const mohr=id==="rock"&&+$("series").value===1;
   plotGroups(a,$("chart"),mohr);
   $("values").parentElement.open=!a.plots.length;
   $("values").innerHTML=table(cols,a.rows.slice(0,100).map(row=>row.map((x,i)=>show(x,a.cols[i][1]))))+(a.rows.length>100?"1–100 / "+a.rows.length:"");
 }
 function fitSummary(){
   const [n,h,j]=r.counts,a=r.tables[0],last=a.rows.at(-1);
   const split=fmt(a.rows[n-1][0])+" min";
   const md=l("拟合截止|Fit through|同定終了|Fin du calage");
   const labels=l("训练 / 后期 / 第二井|Train / late / second well|同定 / 後期 / 第2井|Calage / fin / second puits");
   const note=l("残差为计算减观测。星号为训练最优点，横纵轴是相对最优参数的常用对数。|Residual = model − observed. The star marks the training optimum. Axes show log₁₀ ratios to fitted values.|残差は計算値−観測値。星は最適解、軸は最適値との比の常用対数。|Résidu = calcul − mesure. L’étoile indique l’optimum. Axes en log₁₀ du rapport à la valeur ajustée.");
   return `<p><b>${md} · ${split}</b>　${labels} · ${n} / ${h} / ${j}</p>
   <p>${l("末次预测偏差|Final prediction error|最終予測誤差|Erreur finale")} · ${fmt(last[0])} min · ${show(last[4],"m")} ${unit("m")}　${note}</p>`;
 }
 function render(){
   $("save").disabled=$("report").disabled=$("output").hidden=false;
   $("metrics").innerHTML=metrics(r.metrics);
   $("scope").hidden=!["thm","pinn"].includes(id);
   $("scope").textContent=id==="thm"?l("顺序弱耦合 · 反馈滞后一步。云图为当前时刻，顶部指标为全程或末期。|Sequential split with lagged feedback. Maps follow time, metrics summarize the run.|逐次弱連成。分布は選択時刻、指標は全期間または最終時。|Couplage séquentiel retardé. Carte instantanée, indicateurs globaux."):l("一维基准 · 图层可看误差，剖面对照三种解。训练仅用方程残差，预测精度取决于网络和网格设置。|1D benchmark. Error layers and three profile solutions. Training uses only PDE residuals. Accuracy depends on network and grid.|一次元検証。方程式残差のみで学習し、三つの解を比較。|Test 1D. Trois profils comparés. Entraînement sur le résidu seul.");
   $("checks").innerHTML=table(["Δ / ε",l("数值|Value|値|Valeur")],r.checks.map(([n,x,u])=>[l(n),show(x,u)+" "+unit(u)]));
   if(id==="pinn"){
     const runs=r.tables.at(-3).rows.map(row=>row[3]);
     $("scope").textContent+=" "+l("三种子 RMSE 范围|RMSE across three seeds|3 初期値の RMSE|RMSE des trois graines")+" "+show(Math.min(...runs),"Δ°C")+" – "+show(Math.max(...runs),"Δ°C")+" "+unit("Δ°C")+" · FD 6n × 8m = "+show(r.checks[3][1],"Δ°C")+" "+unit("Δ°C");
   }
   if(r.notice){$("scope").hidden=false;$("scope").textContent=l(r.notice)}
   if(r.counts||id==="fieldfit"||["compare","nested","rolling","invert"].includes(id))$("values").parentElement.after($("map"));
   else $("fit").after($("map"));
   $("fit").hidden=!r.counts;
   $("fit").innerHTML=r.counts?fitSummary():"";
   $("map").hidden=!r.maps?.length;
   $("layer").innerHTML=(r.maps||[]).map((a,i)=>option(i,a.name)).join("");
   $("series").innerHTML=r.tables.map((a,i)=>option(i,a.title)).join("");
   $("x").innerHTML=m.fields.filter(([,d,,,u])=>typeof d==="number"&&u!=="int").map(([k,,,,,n])=>option(k,n)).join("");
   $("x").value=({darcy:"k",rock:"pw",heat:"q",ves:"r1",seismic:"v2",anomaly:"z",theis:"Q",thm:"k",pinn:"lambda",carbon:"cin",darcy2d:"a",bayes:"sigma",facies:"pe",layers:"contrast",fieldfit:"maxD",compare:"ridge",plume:"q",displace:"muOil",nested:"ridge",rolling:"alpha",strata:"kv",invert:"sigmaP",channels:"ratio"})[id];
   $("y").innerHTML=r.metrics.map(([n,x],i)=>typeof x==="number"?option(i,n):"").join("");
   if(["heat","thm","pinn","carbon","plume","displace","strata","channels"].includes(id)){
     $("step").max=r.v.m;$("step").value=Math.floor(r.v.m/2);
   }
   draw();chart();
 }
 async function run(){
   invalidate();const token=version;
   try{
     const v=read();$("stop").hidden=false;status(l("求解中…|Solving…|計算中…|Calcul…"));
     const t=performance.now(),result=await solve(v);if(token!==version)return;
     states[id]=v;r=result;$("stop").hidden=true;render();
     status(dataLabel()+" · "+Math.round(performance.now()-t)+" ms · "+safety);
   }catch(e){if(token===version){invalidate();status(e.message,true)}}
 }
 function open(){
   id=ids.includes(location.hash.slice(1))?location.hash.slice(1):"darcy";m=G.models[id];states[id]??=E.defaults(id);
   root.querySelectorAll("nav a[href^='#']").forEach(a=>a.setAttribute("aria-current",a.hash==="#"+id?"page":"false"));
   $("title").textContent=l(m.name);$("quick").value=id;
   $("terms").innerHTML=table(["中文","English","日本語"],[m.name,...m.fields.map(f=>f[5])].map(s=>s.split("|")).filter(a=>a.length>=3).map(a=>a.slice(0,3)));
   $("theory").innerHTML=`<pre>${esc(m.formula)}</pre><p>${esc(l(m.scope))}</p><a href="${esc(m.ref[1])}">${esc(m.ref[0])} ↗</a>`;
   $("links").innerHTML=m.links.map(p=>`<a href="${p}.html">${esc(globalThis.PetroDesk?.entries[p+".html"]||p)} ↗</a>`).join("");
   if(["fieldfit","rolling","nested","compare","facies"].includes(id))$("theory").insertAdjacentHTML("beforeend",`<p><a href="${locale!=="zh"?"../":""}data-credits.txt" download>${l("数据署名与许可|Data credits and licences|データ出典と利用条件|Crédits et licences des données")}</a></p>`);
   if(id==="nested")$("theory").insertAdjacentHTML("beforeend",`<p><a href="https://github.com/seg/tutorials-2016/tree/master/1610_Facies_classification">B. Hall · Kansas well logs (2016)</a></p>`);
   if(id==="rolling")$("theory").insertAdjacentHTML("beforeend",`<p><a href="https://otexts.com/fpp3/tscv.html">Hyndman & Athanasopoulos · Time series cross-validation</a></p>`);
   if(id==="fieldfit")$("theory").insertAdjacentHTML("beforeend",`<p><a href="https://doi.org/10.2118/945228-G">Arps (1945)</a> · <a href="https://www.sodir.no/en/facts/data-and-analyses/open-data/">NLOD</a></p>`);
   if(["theis","bayes"].includes(id)){
     $("theory").insertAdjacentHTML("beforeend",`<p>${l("默认样本选自表 3.1，两井数据均为抽水后时间（分钟）与降深（米），不含表头。H30 另核对|Default subsets from Table 3.1. Both series use minutes since pumping and drawdown in metres without headers. H30 cross-check|初期値は表 3.1 の抜粋。両井とも経過分と水位低下 m、ヘッダーなし。H30 照合|Extraits du tableau 3.1. Temps en minutes et rabattement en mètres sans en-tête. Contrôle H30")} · <a href="https://doi.org/10.3390/w17091271">Water 17, 1271 · Table 1</a></p>`);
   }
   form();run();
 }
 async function sweep(){
   const token=version,k=$("x").value,j=+$("y").value,[,,lo,hi,u,n]=m.fields.find(a=>a[0]===k),[name,,yUnit]=r.metrics[j];
   const base=r.v[k],span=.1*Math.abs(base)||.01*(hi-lo),out=$("sensitivity"),points=[];
   $("sweep").disabled=true;$("stop").hidden=false;
   try{
     for(const x of [...new Set([-1,-.5,0,.5,1].map(d=>E.bound(base+d*span,lo,hi)))]){
       const result=x===base?r:await solve({...r.v,[k]:x});if(token!==version)return;
       const y=result.metrics[j][1];E.check(Number.isFinite(y),l(name)+" · "+x);
       points.push([E.convert(x,u,field),E.convert(y,yUnit,field)]);
       out.textContent=String(points.length);
     }
     if($("x").value===k&&+$("y").value===j)plot(out,[{name:l(name),p:points}],col([n,u]),col([name,yUnit]));
     else out.replaceChildren();
   }catch(e){if(token===version)out.textContent=e.message}
   finally{if(token===version){$("sweep").disabled=false;$("stop").hidden=true}}
 }
 $("png").onclick=()=>{
   if(!r||id!=="strata")return;
   const label=`strata-${$("layer").value}-L${$("bed").value}-step-${$("step").value}.png`;
   const el=document.createElement("a");el.href=$("canvas").toDataURL();el.download=label;el.click();
 };
 $("yaw").oninput=$("bed").onchange=()=>{if(r?.maps?.[+$("layer").value]?.stack)profile()};
 $("fields").oninput=e=>{if(e.target.type==="file")return;invalidate();status("…");timeout=setTimeout(run,240)};
 $("unit").onchange=()=>{try{states[id]=read();field=!!+$("unit").value;form();run()}catch(e){$("unit").value=+field;status(e.message,true)}};
 $("run").onclick=run;$("reset").onclick=()=>{states[id]=E.defaults(id);open()};
 $("series").onchange=chart;$("layer").onchange=$("iso").onchange=$("vector").onchange=draw;
 $("x").onchange=$("y").onchange=()=>$("sensitivity").replaceChildren();
 $("sweep").onclick=sweep;
 $("raw").onclick=()=>download(id+"-field"+(["thm","carbon","displace","strata"].includes(id)?"-"+$("layer").value+"-step-"+$("step").value:"")+".csv",csv(exportMap()),"text/csv;charset=utf-8");
 $("csv").onclick=()=>{
   const a=r.tables[+$("series").value];
   download(id+".csv",csv([a.cols.map(col),...a.rows.map(row=>row.map((x,i)=>typeof x==="string"?l(x):E.convert(x,a.cols[i][1],field)))]),"text/csv;charset=utf-8");
 };
 $("save").onclick=()=>download(id+".json",JSON.stringify({schema:key,id,inputs:r.v},null,2),"application/json");
 $("load").onclick=()=>$("file").click();
 $("file").onchange=async e=>{
   const f=e.target.files[0];if(!f)return;
   try{
     E.check(f.size<1500000,"1.5 MB");const a=JSON.parse(await f.text());
     E.check(a.schema===key&&ids.includes(a.id)&&G.models[a.id].fields.every(([k])=>Object.hasOwn(a.inputs,k)),"JSON · "+key);
     const v=E.validate(a.id,a.inputs);
     states[a.id]=v;if(a.id!==id)location.hash=a.id;else open();
   }catch(err){status(err.message,true)}finally{e.target.value=""}
 };
 $("report").onclick=()=>{
   const rows=a=>table([l("指标|Metric|指標|Indicateur"),l("结果|Result|結果|Résultat")],a.map(([n,x,u])=>[l(n),show(x,u)+" "+(typeof x==="number"?unit(u):"")]));
   pause();
   const image=r.maps?.length?`<h2>${esc(l(r.maps[+$("layer").value].name))} ${["thm","carbon","displace","strata"].includes(id)?esc($("date").textContent):""}</h2><img alt="field" src="${$("canvas").toDataURL()}">`:"";
   const inputs=table(["ID",l("输入|Input|入力|Entrée"),l("原始单位|Native units|元の単位|Unités d’origine")],m.fields.map(([k,,,,u,n])=>[k,l(n),String(r.v[k])+" "+E.unit(u,false)]));
   const html=`<!doctype html><html lang="${locale}"><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(l(m.name))}</title>
    <style>:root{--line:#d3e0ed;--ink:#14263b;--muted:#476079}svg{width:100%;display:block}body{margin:24px auto;padding:12px;max-width:840px;color:#17314b;font:15px/1.6 system-ui}img{width:100%}table{border-collapse:collapse;width:100%}td,th{text-align:left;padding:6px;border-bottom:1px solid #ccd7e5;overflow-wrap:anywhere;white-space:pre-wrap}pre{white-space:pre-wrap}tr,img{break-inside:avoid}</style>
    <b>SUBTERVIUM / ${l(title)}</b><h1>${esc(l(m.name))}</h1>${dataLabel()} · ${safety} · ${new Date().toISOString()}
    ${rows(r.metrics)}${r.counts?fitSummary():""}${$("scope").hidden?"":"<p>"+esc($("scope").textContent)+"</p>"}${image}<h2>Δ / ε</h2>${rows(r.checks)}
    <pre>${esc(m.formula)}</pre><p>${esc(l(m.scope))}</p><a href="${esc(m.ref[1])}">${esc(m.ref[0])}</a>${r.counts?` · <a href="https://doi.org/10.3390/w17091271">Water 17, 1271 · Table 1</a>`:""}${id==="fieldfit"?` · <a href="https://doi.org/10.2118/945228-G">Arps (1945)</a>`:""}${inputs}
    ${r.tables.map(a=>"<h2>"+esc(l(a.title))+"</h2>"+printPlot(a)+table(a.cols.map(col),a.rows.map(row=>row.map((x,i)=>show(x,a.cols[i][1]))))).join("")}</html>`;
   download("geo-"+id+".html",html,"text/html;charset=utf-8");
 };
 $("quick").onchange=()=>{location.hash=$("quick").value};
 window.addEventListener("hashchange",open);
 window.addEventListener("DOMContentLoaded",open,{once:true});
})();

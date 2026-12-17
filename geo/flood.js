"use strict";
(()=>{
 const E=discoveryEngine(),D=discoveryVolume(E),F=floodModel(E,D);
 const root=document.getElementById("discovery"),$=id=>document.getElementById("wf-"+id);
 const locale=["zh","en","ja","fr"].indexOf(document.documentElement.lang.slice(0,2));
 const L=s=>s.split("|")[locale]||s.split("|")[0],fmt=(x,d=1)=>x==null?"—":Number(x).toFixed(d);
 const int=x=>Math.round(x).toLocaleString("en"),seq=(n,f)=>Array.from({length:n},(_,i)=>f(i));
 const demo={meta:"SYNTHETIC · 3D-FV-1",seed:81017,actions:[100,101,277],target:2487};
 const ids=["A","B","P","J"],cols={A:"#2386fa",B:"#0bad9e",P:"#b08cde",J:"#db8b35"};
 const names={A:L("A · 真值|A · Truth|A · 真値|A · Vérité"),B:L("B · 真值|B · Truth|B · 真値|B · Vérité"),
   P:L("A · 仅压力|A · Pressure only|A · 圧力のみ|A · Pression"),J:L("A · 联合反演|A · Joint|A · 複合|A · Inversion conjointe")};
 const measures={oil:[L("累计产油|Oil produced|累積油量|Pétrole cumulé"),"m³"],cut:[L("含水率|Water cut|含水率|Part d’eau"),"%"],
   qo:[L("产油速度|Oil rate|産油量|Débit de pétrole"),"m³/d"],water:[L("累计产水|Water produced|累積水量|Eau cumulée"),"m³"],
   iw:[L("注井底压|Injector BHP|圧入坑底圧|Pression au fond"),"MPa"],rf:[L("采收率|Recovery|回収率|Récupération"),"%"]};
 const fields={sw:["Sw",.2,.8],p:["p / MPa",0,0],k:["log₁₀ k [mD]",-1,3.3]};
 const titles={a:L("注井 A|Injector A|圧入 A|Injection A"),b:L("注井 B|Injector B|圧入 B|Injection B"),p:L("生产井|Producer|生産井|Production")};
 const text={layer:L("层位|Layer|深度|Couche"),run:L("运行对比|Run comparison|比較を実行|Simuler"),reset:L("默认方案|Defaults|既定値|Par défaut"),
   cancel:L("停止|Stop|停止|Arrêter"),load:L("导入复算|Replay file|再計算|Rejouer"),demo:L("标准算例|Example|計算例|Exemple"),
   pending:L("方案已更改，运行后查看新结果。|Design changed. Run to recalculate.|変更後に再計算してください。|Paramètres modifiés. Relancez le calcul."),
   overlap:L("三个井位须选择不同单元。|Choose three distinct cells.|異なる3セルを選択。|Choisissez trois cellules distinctes."),
   invalid:L("请检查输入范围、已揭晓的三维实验文件或复盘版本。|Check ranges or use a revealed 3D survey or replay file.|入力範囲と結果公開済みの3Dファイルを確認してください。|Vérifiez les limites ou le fichier 3D révélé."),
   notReached:L("期内未达|Not reached|未到達|Non atteint"),bt:L("见水 ≥1%|Breakthrough ≥1%|水到達 ≥1%|Percée ≥1%"),
   seed:L("合成种子|Synthetic seed|合成シード|Graine synthétique"),focus:L("靶点|Target|目標|Cible"),
   play:L("播放|Play|再生|Lire"),pause:L("暂停|Pause|一時停止|Pause")};
 const btn=(k,t,cl="",attr="")=>`<button type="button" class="${cl}" data-act="${k}" ${attr}>${t}</button>`;
 const opt=(v,name,s)=>`<option value="${v}" ${v===s?"selected":""}>${name}</option>`;
 const select=(id,m,s)=>`<select id="wf-${id}" aria-label="${id}">${Object.entries(m).map(([k,v])=>opt(k,v,s)).join("")}</select>`;
 const head=(a,b="")=>`<div class="dd-head"><b>${a}</b>${b}</div>`;
 const tag=k=>`<i class="wf-dot" style="--dot:${cols[k]}"></i>${names[k]}`;
 const stat=(a,v,unit)=>`<div><small>${a}</small><strong>${v}</strong><small>${unit}</small></div>`;
 const version="Synthetic WF-1";
 let g,v,worker,data=null,timer,runId=0,active="a",layer=2,frame=24,metric="oil",field="sw",pair="AB",dirty=true;
 const disabled=new Set(),pos=j=>F.position(g.ids[j]),xyz=j=>pos(j).join(" / ")+" m";
 root.innerHTML=`<div class="dd-strip"><div><a href="discovery-3d.html">← ${L("三维联合盲勘|3D joint exploration|3D 複合探査|Exploration 3D conjointe")}</a><strong id="wf-seed"></strong></div>
 <div>${btn("demo",text.demo)}${btn("load",text.load)}<input hidden id="wf-file" type="file" accept=".json"></div></div>
 <div id="wf-alert" role="alert"></div>
 <div id="wf-job"><span id="wf-message" role="status"></span><progress id="wf-progress" max="1" value="0"></progress>${btn("stop",text.cancel)}</div>
 <div id="wf-body"></div>`;
 const message=(s,p)=>{$("job").hidden=false;$("message").textContent=s;$("progress").value=p};
 function stop(){
   if(timer)clearInterval(timer);timer=null;
   if($("play"))$("play").textContent=text.play;
 }
 function terminate(){
   stop();runId++;worker?.terminate();worker=null;$("job").hidden=true;$("body").inert=false;
 }
 function fail(error){
   terminate();
   const msg=error.message||String(error);
   $("alert").textContent=msg==="overlap"?text.overlap:text.invalid+" · "+msg.slice(0,260);
 }
 function thread(src){
   const url=URL.createObjectURL(new Blob([src],{type:"text/javascript"}));
   const w=new Worker(url);URL.revokeObjectURL(url);
   w.onerror=e=>{if(w===worker)fail(e)};return w;
 }
 function start(source,settings){
   terminate();const current=runId;
   $("alert").textContent="";$("body").inert=true;
   message(L("复算盲勘与联合反演|Replaying survey & joint inversion|探査再計算・複合逆解析|Recalcul et inversion conjointe"),0);
   worker=thread([discoveryEngine,discoveryVolume,floodModel].map(fn=>fn.toString()).join("\n")+"\n("+floodPrepWorker.toString()+")()");
   worker.onmessage=({data:d})=>{
     if(runId!==current)return;
     if(d.error)return fail(Error(d.error));
     if(!d.model){$("progress").value=d.i/d.total;return}
     let next={...d.model.defaults};
     if(settings){
       for(const key of Object.keys(next))next[key]=settings[key];
       try{F.config(d.model,next,"A")}catch(err){return fail(err)}
     }
     terminate();g=d.model;v=next;data=null;dirty=true;
     active="a";layer=F.local(g.focus)[2];frame=24;pair="AB";field="sw";disabled.clear();
     $("seed").textContent=text.seed+" #"+g.source.seed+" · "+text.focus+" "+xyz(g.focus);
     layout();run();
   };
   worker.postMessage({source,cache:globalThis.discoveryPrior});
 }
 function run(){
   if(!g)return;
   terminate();screening=null;
   try{ids.forEach(k=>F.config(g,v,k))}catch(err){return fail(err)}
   const current=runId,temp={};let j=0;
   $("body").inert=true;$("alert").textContent="";
   worker=thread(Phase3Reservoir.workerSource());
   function step(){
     message(names[ids[j]]+" · "+(j+1)+" / 4",j/4);
     worker.postMessage(F.config(g,v,ids[j]));
   }
   worker.onmessage=({data:d})=>{
     if(runId!==current)return;
     if(d.error)return fail(Error(names[ids[j]]+" · "+d.error));
     if(d.progress!=null){$("progress").value=(j+d.progress)/4;return}
     temp[ids[j]]=F.digest(d.result);
     if(++j<4)return step();
     terminate();data=temp;dirty=false;frame=24;
     layout();
   };
   step();
 }
 function editor(){
   const inputs=[
    ["rate",L("注水量|Injection|圧入量|Injection"),10,160,"m³/d"],
    ["bhp",L("生产井底压|Producer BHP|生産坑底圧|Pression de fond"),10,12.9,"MPa"],
    ["days",L("模拟期|Duration|日数|Durée"),60,1800,"d"],
    ["maxDt","Δt max",1,12,"d"]];
   return `<section class="dd-card wf-plan">${head(L("布井方案|Well design|坑井配置|Implantation"),btn("reset",text.reset))}
   <p>${L("选择井名，再点下方网格布井。A、B 只改变注井位置，共用一口生产井。|Choose a well, then a map cell. A and B share the producer and differ only in injector location.|坑井を選びマップで配置。生産井共通、圧入位置のみ変更。|Choisissez un puits puis une cellule. Seul le point d’injection change.")}</p>
   <div id="wf-wells"></div>
   <div class="wf-inputs">${inputs.map(([k,name,lo,hi,u])=>`<label>${name} · ${u}<input type="number" required min="${lo}" max="${hi}" step="any" id="wf-${k}" data-par="${k}" value="${Number.isFinite(v[k])?v[k]:""}"><small>${lo} – ${hi} ${u}</small></label>`).join("")}</div>
   ${btn("run",text.run,"dd-primary","id=wf-run")}</section>`;
 }
 function wells(){
   $("wells").innerHTML=Object.keys(titles).map(k=>btn("well",`<b>${k==="p"?"O":k.toUpperCase()} · ${titles[k]}</b><span>${xyz(v[k])}</span>`,k===active?"dd-current":"",`data-k="${k}" aria-pressed="${k===active}"`)).join("");
 }
 function layout(){
   $("body").innerHTML=`<div id="wf-summary"></div>
   <div class="wf-work"><div class="dd-card">${head(L("水平切片|Plan view|水平断面|Plan"),`<div class="dd-tabs">${select("pair",{AB:"A / B",AP:"A / P",AJ:"A / J",PJ:"P / J"},pair)}${select("field",Object.fromEntries(Object.entries(fields).map(([a,b])=>[a,b[0]])),field)}</div>`)}
   <div class="wf-caption" id="wf-caption"></div><div id="wf-maps"></div><div id="wf-legend"></div>
   <div class="wf-axes"><label>${text.layer} <select id="wf-layer">${seq(5,i=>opt(i,pos(i*63)[2]+" m",layer)).join("")}</select></label>
   ${btn("play",text.play,"","id=wf-play")}<label class="wf-time"><span id="wf-day"></span><input id="wf-frame" type="range" min="0" max="24" value="${frame}"></label></div>
   <div id="wf-hint"></div></div>${editor()}</div>
   <div id="wf-curves"></div><div id="wf-check"></div>`;
   wells();results();maps();diagnostics();
 }
 const palette=["#13294b","#1f5488","#157aa4","#0e9b9d","#66ccb1","#cce5a2","#f5cc71","#ed8647"];
 function shade(a){
   const q=Math.max(0,Math.min(1,a))*7,i=Math.min(6,Math.floor(q));
   const at=(u,j)=>parseInt(palette[u].slice(j,j+2),16);
   return "rgb("+[1,3,5].map(j=>Math.round(at(i,j)*(1-q+i)+at(i+1,j)*(q-i))).join(",")+")";
 }
 const rock=k=>k==="P"?g.pressure:k==="J"?g.joint:g.truth;
 function maps(){
   const key=dirty?"k":field,which=dirty?"AB":pair,range=fields[key].slice(1);
   if(key==="p"){
     range[0]=Infinity;range[1]=-Infinity;
     for(const id of ids)for(const f of data[id].frames){
       range[0]=Math.min(range[0],...f.p);range[1]=Math.max(range[1],...f.p);
     }
   }
   const [lo,hi]=range;
   $("pair").disabled=$("field").disabled=$("play").disabled=$("frame").disabled=dirty;
   $("day").textContent=dirty?"—":fmt(data.A.frames[frame].day,1)+" d";
   $("frame").value=frame;$("layer").value=layer;
   $("caption").textContent="9 × 7 × 5 · 40 × 40 × 10 m · z = "+pos(layer*63)[2]+" m";
   $("maps").innerHTML=Array.from(which,k=>{
     const a=key==="k"?rock(k).k:data[k].frames[frame][key];
     let svg="";
     for(let row=0;row<7;row++)for(let i=0;i<9;i++){
       const y=6-row,j=i+9*y+63*layer,X=i*36,Y=row*32;
       const candidate=k==="B"?"b":"a",role=v.p===j?"p":v[candidate]===j?candidate:null;
       const label=role?(role==="p"?"O":role.toUpperCase()):j===g.focus?"◎":"";
       svg+=`<g data-j="${j}"><title>${xyz(j)} · ${key==="k"?fmt(10**a[j],2)+" mD":fmt(a[j],4)+" "+fields[key][0]}</title>
       <rect x="${X}" y="${Y}" width="36" height="32" fill="${shade((a[j]-lo)/(hi-lo||1))}" stroke="#0b192c30"/>
       ${label?`<circle cx="${X+18}" cy="${Y+16}" r="12" fill="#0b192c" stroke="white"/><text x="${X+18}" y="${Y+21}" fill="white" font-weight="700">${label}</text>`:""}</g>`;
       if(i===0&&row%2===0)svg+=`<text x="-7" y="${Y+20}" text-anchor="end">${pos(j)[1]}</text>`;
       if(row===6&&i%2===0)svg+=`<text x="${X+18}" y="241">${pos(j)[0]}</text>`;
     }
     return `<div><b>${tag(k)}</b><svg viewBox="0 0 392 274" role="img" aria-label="${names[k]}"><g transform="translate(50,15)" fill="#d0e3fb" font-size="13" text-anchor="middle">${svg}<text x="-22" y="246">y/m</text><text x="162" y="255">x / m</text></g></svg></div>`;
   }).join("");
   $("legend").innerHTML=`<div class="dd-key"><b>${fields[key][0]}</b> ≤ ${fmt(lo,2)}<i style="background:linear-gradient(90deg,${palette.join(",")})"></i>≥ ${fmt(hi,2)}</div>`;
   $("hint").textContent=dirty?text.pending:L("A/B 为两套注井，O 为生产井，◎ 为靶点。仅显示当前层的井。|A/B inject, O produces, ◎ target. Only wells on this layer are shown.|A/B は圧入、O は生産、◎ は目標。現在層のみ表示。|A/B injectent, O produit, ◎ cible. Seuls les puits de la couche sont visibles.");
   if(!dirty&&$("plot"))plot();
 }
 const last=id=>data[id].frames.at(-1);
 const signed=n=>(n>=0?"+":"")+fmt(n,1);
 function results(){
   if(dirty){$("summary").innerHTML=$("curves").innerHTML="";return}
   $("summary").innerHTML=`<div class="dd-strip"><a id="wf-decision" href="discovery-decision.html#${encodeURIComponent(JSON.stringify({version,source:g.source,settings:v}))}">${L("用当前井位开展历史拟合与经济对比|History match & value these locations|この配置で履歴照合と経済評価|Calage et économie de ces puits")} →</a></div><div class="dd-stats">${stat("A · "+measures.oil[0],int(last("A").oil)+" m³",text.bt+" · "+bt("A"))}
   ${stat("B · "+measures.oil[0],int(last("B").oil)+" m³",text.bt+" · "+bt("B"))}
   ${stat("B − A · ΔNp",signed(last("B").oil-last("A").oil)+" m³",L("相同注水量|Equal injection|同一圧入量|Injection identique"))}
   ${stat("∫ Qᵢ dt",int(data.A.injected)+" m³",fmt(100*data.A.injected/data.A.pv,2)+"% PV")}</div>`;
   $("curves").innerHTML=`<div class="dd-card">
   ${head(L("候选注井筛选|Injector screening|圧入井候補|Sélection des injecteurs"),btn("scan",L("比较井位|Compare sites|候補比較|Comparer")))}
   <p>${L("对比 A、B 及生产井同层沿 ±x、±y 相距 120 m 的区内井位。✓ 表示在这些真值模拟中，其他井位无法同时做到累计产油更多或相等、峰值注入压力更低或相等且至少一项更好。仅限所列候选。|A, B and available offsets of 120 m along ±x or ±y from the producer in its layer. ✓ marks nondominated candidates for higher oil and lower sampled peak pressure on the synthetic truth. Finite set only.|A、B と生産井と同じ層の ±x、±y 方向120 mの候補。✓ は累積油量最大・最大圧力最小の非支配解。候補内のみ。|A, B et positions disponibles à 120 m selon ±x ou ±y sur la couche du producteur. ✓ indique les choix non dominés pour plus de pétrole et une pression maximale moindre. Ensemble fini.")}</p><div id="wf-sites"></div></div>
   <div class="dd-card">${head(L("动态曲线|Time series|時系列|Évolution"),select("metric",Object.fromEntries(Object.entries(measures).map(([k,v])=>[k,v[0]+" · "+v[1]])),metric))}
   <div class="dd-tabs">${ids.map(k=>btn("line",tag(k),"",`data-k="${k}" aria-pressed="${!disabled.has(k)}"`)).join("")}</div>
   <div class="wf-charts"><div id="wf-plot"></div><div id="wf-reading"></div></div>
   <div class="dd-scroll"><table><thead><tr><th>${L("期末|End|最終|Fin")}</th><th>Np / m³</th><th>Wp / m³</th><th>fw / %</th><th>RF / %</th><th>${text.bt}</th><th>max pᵢ / MPa*</th><th>max |ΔV|/PV</th></tr></thead><tbody>
   ${ids.map(k=>`<tr><td>${tag(k)}</td><td>${int(last(k).oil)}</td><td>${int(last(k).water)}</td><td>${fmt(last(k).cut,2)}</td><td>${fmt(last(k).rf,2)}</td><td>${bt(k)}</td><td>${fmt(data[k].maxBhp,2)}</td><td>${data[k].balance.toExponential(2)}</td></tr>`).join("")}</tbody></table></div>
   <p>* ${L("输出时刻的最大注井底压。定流量可能产生不现实的高压，未校核破裂压力。|Peak injector BHP at saved times. A fixed rate can yield unrealistic pressure. No fracture constraint.|保存時刻の最大圧入坑底圧。一定流量で過大圧力の可能性。破壊圧未考慮。|Maximum de pression d’injection aux instants enregistrés. Pressions parfois irréalistes à débit fixé, sans contrainte de fracturation.")}</p>
   <div class="dd-tabs">${btn("series","CSV · t ↓")}${btn("grid","CSV · 3D ↓")}${btn("json","JSON ↓")}</div></div>`;
 }
 const bt=k=>data[k].bt==null?text.notReached:fmt(data[k].bt,1)+" d";
 function plot(){
   const keys=ids.filter(k=>!disabled.has(k)),all=keys.flatMap(k=>data[k].frames.map(f=>f[metric])).filter(Number.isFinite);
   const lo=metric==="iw"?Math.floor(Math.min(...all)*10)/10:0;
   const hi=metric==="cut"?100:Math.max(lo+.1,...all)*1.01;
   const X=i=>86+575*i/24,Y=value=>228-194*(value-lo)/(hi-lo);
   const points=k=>data[k].frames.flatMap((f,i)=>f[metric]===null?[]:[X(i)+","+Y(f[metric])]);
   $("plot").innerHTML=`<svg viewBox="0 0 698 274" role="img" aria-label="${measures[metric][0]}">
   <g font-size="14" fill="currentColor" text-anchor="end">${seq(5,i=>`<path d="M86 ${34+i*48.5}h575" opacity=".16" stroke="currentColor"/><text x="78" y="${39+i*48.5}">${fmt(hi-i*(hi-lo)/4,hi>1000?0:2)}</text><text x="${X(i*6)}" y="249" text-anchor="middle">${fmt(i*v.days/4,1)}</text>`).join("")}
   <text x="81" y="17">${measures[metric][1]}</text><text x="390" y="270">t / d</text></g>
   ${keys.map(k=>`<polyline points="${points(k).join(" ")}" fill="none" stroke="${cols[k]}" stroke-width="2.8" stroke-dasharray="${k==="P"?"8 5":k==="J"?"3 4":"0"}"/>`).join("")}
   <path d="M${X(frame)} 23V228" stroke="currentColor" stroke-dasharray="3 3"/>
   ${keys.map(k=>{const q=data[k].frames[frame][metric];return q==null?"":`<circle cx="${X(frame)}" cy="${Y(q)}" r="5" fill="${cols[k]}"/>`}).join("")}</svg>`;
   $("reading").innerHTML=`<b>t = ${fmt(data.A.frames[frame].day)} d · ${measures[metric][1]}</b>${keys.map(k=>`<div class="dd-head"><span>${tag(k)}</span><strong>${fmt(data[k].frames[frame][metric],3)}</strong></div>`).join("")}<p>${L("点击曲线区同步切片|Click chart to sync slices|曲線をクリックして断面を同期|Cliquer pour synchroniser les coupes")}</p>`;
 }
 let screening=null;
 function screenSites(){
   if(dirty||worker)return;
   terminate();
   const current=runId,all=F.candidates(v);
   const rows=[];
   const add=(cell,r)=>rows.push({cell,oil:r.frames.at(-1).oil,maxBhp:r.maxBhp,bt:r.bt});
   add(v.a,data.A);add(v.b,data.B);
   const work=all.slice(2);
   function next(){
     if(!work.length){
       terminate();screening=F.frontier(rows);showSites();return;
     }
     const cell=work.shift();
     const config=F.config(g,{...v,a:cell},"A");
     message(xyz(cell)+" · "+(rows.length+1)+" / "+all.length,rows.length/all.length);
     worker.onmessage=({data:d})=>{
       if(current!==runId)return;
       if(d.progress!=null){$("progress").value=(rows.length+d.progress)/all.length;return}
       if(d.error)rows.push({cell,error:d.error});
       else add(cell,F.digest(d.result));
       next();
     };
     worker.postMessage(config);
   }
   $("body").inert=true;
   worker=thread(Phase3Reservoir.workerSource());next();
 }
 function showSites(){
   if(!screening)return;
   $("sites").innerHTML=`<div class="dd-scroll"><table><thead><tr><th>x / y / z</th><th>Np · m³</th><th>max pᵢ · MPa*</th><th>${text.bt}</th><th>Pareto</th><th></th></tr></thead><tbody>
   ${screening.map(a=>`<tr><td>${xyz(a.cell)}</td>${a.error?`<td colspan="5">${a.error.replaceAll("&","&amp;").replaceAll("<","&lt;")}</td>`:`<td>${fmt(a.oil)}</td><td>${fmt(a.maxBhp,3)}</td><td>${a.bt==null?text.notReached:fmt(a.bt)+" d"}</td><td>${a.efficient?"✓":"—"}</td><td>${a.cell===v.a?"A":a.cell===v.b?"B":btn("apply","→ B","",`data-i="${a.cell}"`)}</td>`}</tr>`).join("")}</tbody></table></div>${btn("design","CSV ↓")}`;
 }
 function diagnostics(){
   const l=g.evidence;
   $("check").innerHTML=`<section class="dd-card">${head(L("靶点联合反演|Joint inversion at target|目標点の複合逆解析|Inversion conjointe sur cible"),btn("logs","CSV · φ / R ↓"))}
   <p>${L("方案 A 比较仅用测压与使用全部盲勘数据并追加靶点孔隙度、法向反射系数独立复测的结果。两组预测均固定已知孔隙度，仅替换渗透率。|Plan A compares pressure alone with all survey data plus independent target porosity and normal reflectivity logs. Both forecasts hold porosity fixed and vary permeability.|A では圧力のみと、全観測に目標の孔隙率・垂直反射係数の独立測定を追加した結果を比較。孔隙率は固定し浸透率のみ変更。|Le plan A compare la pression seule à toutes les mesures complétées par de nouvelles mesures indépendantes de porosité et de réflectivité normale sur cible. Porosité fixée, seule la perméabilité change.")}</p>
   <div class="dd-scroll"><table><tr><th>k</th><th>RMSE log₁₀ k</th><th>±1.96 σ</th><th>ΔNp vs A / m³</th><th>Δfw / pp</th></tr>
   ${["P","J"].map(k=>`<tr><td>${tag(k)}</td><td>${fmt(rock(k).rmse,4)}</td><td>${fmt(100*rock(k).coverage,1)}%</td><td>${dirty?"—":signed(last(k).oil-last("A").oil)}</td><td>${dirty||last(k).cut==null||last("A").cut==null?"—":signed(last(k).cut-last("A").cut)}</td></tr>`).join("")}</table></div>
   <p>φ · E = ${fmt(l.phi.bits,2)} bit　 R · E = ${fmt(l.reflection.bits,2)} bit</p>
   <details><summary>${L("合成测井与界面反射|Synthetic logs and reflection|合成検層と反射|Diagraphies et réflexions synthétiques")}</summary>
   <div class="dd-scroll"><table><tr><th>z / m</th><th>φ</th><th>z / m</th><th>R</th></tr>${l.phi.data.map((v,i)=>`<tr><td>${1205+10*i}</td><td>${fmt(v,4)}</td><td>${i<17?1210+10*i:"—"}</td><td>${fmt(l.reflection.data[i],4)}</td></tr>`).join("")}</table></div></details></section>`;
 }
 function download(key){
   const settings={...v},source=g.source;
   let body;
   if(key==="json")body=JSON.stringify({version,settings,source});
   else{
     const rows=[];
     if(key==="design"){
       rows.push(["synthetic_seed","x_m","y_m","z_m","Np_m3","peak_sampled_BHP_MPa","breakthrough_days","pareto","failed"]);
       for(const a of screening)rows.push([g.source.seed,...pos(a.cell),a.oil,a.maxBhp,a.bt,a.efficient,!!a.error]);
     }else if(key==="series"){
       rows.push(["synthetic_seed","case","days","oil_m3","water_m3","qo_m3_d","qw_m3_d","water_cut_percent","RF_percent","inj_bhp_MPa","max_balance_PV"]);
       for(const k of ids)for(const f of data[k].frames)rows.push([source.seed,k,f.day,f.oil,f.water,f.qo,f.qw,f.cut,f.rf,f.iw,f.error]);
     }else if(key==="grid"){
       rows.push(["synthetic_seed","case","day","x_m","y_m","z_m","k_mD","phi","Sw","p_MPa","role"]);
       for(const k of ids){
         const f=data[k].frames[frame];
         for(let i=0;i<F.M;i++)rows.push([source.seed,k,f.day,...pos(i),10**rock(k).k[i],g.phi[i],f.sw[i],f.p[i],i===v.p?"producer":i===v[k==="B"?"b":"a"]?"injector":""]);
       }
     }else{
       rows.push(["synthetic_seed","x_m","y_m","z_m","channel","before","observed","sigma"]);
       for(const [k,a] of Object.entries(g.evidence))a.data.forEach((q,i)=>rows.push([source.seed,...pos(g.focus).slice(0,2),(k==="phi"?1205:1210)+10*i,k,a.before[i],q,a.sigma]));
     }
     body=rows.map(row=>row.join(",")).join("\r\n");
   }
   const link=document.createElement("a");
   link.href=URL.createObjectURL(new Blob([body],{type:key==="json"?"application/json":"text/csv"}));
   link.download="synthetic-flood-"+source.seed+"-"+key+(key==="json"?".json":".csv");
   link.click();setTimeout(()=>URL.revokeObjectURL(link.href),3000);
 }
 function invalidate(){
   stop();dirty=true;data=null;field="k";$("alert").textContent="";
   $("summary").innerHTML="";$("curves").innerHTML="";$("check").innerHTML="";
   $("hint").textContent=text.pending;maps();
 }
 root.addEventListener("input",e=>{
   if(!g)return;
   if(e.target.dataset.par){
     const key=e.target.dataset.par;
     v[key]=e.target.valueAsNumber;
     if(!dirty)invalidate();
   }
   if(e.target===$("frame")){stop();frame=+e.target.value;maps()}
 });
 root.addEventListener("change",async e=>{
   const el=e.target;
   if(el===$("file")){
     const file=el.files[0];el.value="";if(!file)return;
     try{
       if(file.size>4000000)throw Error("4 MB");
       const a=JSON.parse(await file.text());
       if(a.version===version&&a.settings)start(a.source,a.settings);
       else if(a.meta===demo.meta&&Number.isInteger(a.target))start(a);
       else throw Error("JSON");
     }catch(err){fail(err)}
     return;
   }
   if(!g)return;
   if(el===$("layer"))layer=+el.value;
   else if(el===$("pair"))pair=el.value;
   else if(el===$("field"))field=el.value;
   else if(el===$("metric"))metric=el.value;
   else return;
   maps();
 });
 root.addEventListener("click",e=>{
   const node=e.target.closest("[data-act]"),cell=e.target.closest("[data-j]");
   if(cell){
     const i=+cell.dataset.j;
     if(v[active]===i)return;
     v[active]=i;wells();invalidate();return;
   }
   const svg=e.target.closest("#wf-plot svg");
   if(svg){
     stop();const pt=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());
     frame=Math.min(24,Math.max(0,Math.round((pt.x-86)*24/575)));maps();return;
   }
   if(!node)return;
   const {act,k}=node.dataset;
   if(act==="scan")return screenSites();
   if(act==="design")return download("design");
   if(act==="apply"){v.b=+node.dataset.i;active="b";layer=F.local(v.b)[2];invalidate();wells();return run()}
   if(act==="load")return $("file").click();
   if(act==="demo")return start(demo);
   if(act==="stop"){terminate();$("alert").textContent=L("已停止|Stopped|停止|Arrêté");return}
   if(act==="run"){
     for(const a of root.querySelectorAll("[data-par]"))if(!a.reportValidity())return;
     run();return;
   }
   if(act==="reset"){stop();v={...g.defaults};dirty=true;data=null;layer=F.local(g.focus)[2];field="k";layout();run();return}
   if(act==="well"){active=k;layer=F.local(v[k])[2];wells();maps();return}
   if(act==="line"){
     if(disabled.has(k))disabled.delete(k);else if(disabled.size<3)disabled.add(k);
     node.setAttribute("aria-pressed",String(!disabled.has(k)));plot();return;
   }
   if(act==="play"){
     if(timer){stop();return}
     if(frame===24)frame=0;
     $("play").textContent=text.pause;maps();
     timer=setInterval(()=>{frame++;maps();if(frame>=24)stop()},380);return;
   }
   if(["logs","grid","series","json"].includes(act))download(act);
 });
 const notes=[
 ["范围|Scope|対象|Domaine","9 × 7 × 5 个单元来自揭晓后的三维世界，保留原孔隙度和渗透率。靠近外边界时向内平移窗口。六面封闭。独立水驱实验从均匀初压和含水饱和度开始，不延续盲勘压力史和示意饱和度。|9 × 7 × 5 original cells, shifting inward at edges. Closed sector. Initial pressure and saturation reset uniformly; survey history and illustrative fluid zoning are not transferred.|元の9×7×5セルを切り出し、端では内側に移動。閉境界。圧力と飽和率は一様に再初期化。|9 × 7 × 5 cellules originales, fenêtre décalée aux bords. Secteur fermé. Pression et saturation réinitialisées uniformément."],
 ["两相模型|Two-phase flow|二相流|Écoulement diphasique","单元中心有限体积，隐式压力、显式迎风输运，自适应减步。纯水定流量注入，生产井定井底压。忽略毛管、重力和相变。均为地层体积。见水时间取含水率首次达到 1% 的接受步末；初始帧无井流量。|Cell-centred FV, implicit pressure, explicit upwind transport, adaptive steps. Fixed water rate and producer BHP. No capillarity, gravity or phase change. Reservoir volumes. First accepted step ending at ≥1% water cut; initial rates undefined.|有限体積・圧力陰解法・風上陽解法・可変刻み。定量圧入と定坑底圧。毛管力・重力・相変化なし。地層体積。含水率1%以上の初回ステップを採用。|Volumes finis, pression implicite, transport amont explicite et pas adaptatif. Débit injecté et pression de production imposés. Sans capillarité, gravité ni changement de phase. Volumes réservoir. Percée au premier pas accepté à 1 %."],
 ["联合反演|Joint inversion|複合逆解析|Inversion conjointe","重放原盲勘，追加靶点整井 18 个孔隙度样点与 17 个法向界面反射系数。观测独立高斯噪声 σ=0.014。低秩高斯序贯更新，不保证误差下降。两种反演均使用揭晓后的孔隙度驱动水驱，仅考察渗透率误差。|Replay the survey, then condition on 18 porosity samples and 17 normal-incidence reflection coefficients at the target. Independent Gaussian noise, σ=0.014. Low-rank conditioning can increase error. Both forecasts share revealed porosity to isolate k errors.|目標井で孔隙率18点と垂直反射係数17点を追加。独立ガウス雑音 σ=0.014。低ランク逐次更新で誤差が増える場合もあります。孔隙率は真値を共有。|Ajout de 18 porosités et 17 coefficients de réflexion à incidence normale sur cible. Bruit gaussien indépendant σ=0,014. L’erreur peut augmenter. Porosité révélée commune pour isoler les erreurs de perméabilité."]
 ];
 root.insertAdjacentHTML("beforeend",`<details class="dd-card dd-notes"><summary>${L("方程、假设与复算|Equations & assumptions|式と仮定|Équations et hypothèses")}</summary>
 ${notes.map(([h,p],i)=>`<h3>${L(h)}</h3><p>${L(p)}</p><code>${["p₀ = 13 MPa · Sw₀ = Swc = Sor = 0.20 · μo/w = 3/0.7 mPa·s · cₜ = 0.0013 MPa⁻¹","PV(p) = φV [1 + cₜ (p − p₀)] · s = (Sw − 0.2)/0.6 · fw = (s²/μw) / (s²/μw + (1−s)²/μo) · Δ(PV Sw) = Δt (qw − Σ F fw,up)","Z = ρVp · R = (Z₂ − Z₁)/(Z₂ + Z₁) · N = 96"][i]}</code>`).join("")}
 <p>${L("相对渗透率在端点以外取端点值。孔隙体积随压力变化，因此局部 Sw 可略低于 0.2，导出保留原值。标准算例 A 的最大步长从 8 d 减至 1 d，见水由 205 d 变为 196 d。|Mobility is evaluated at bounded endpoints. Variable pore volume permits Sw slightly below 0.2. Exports retain raw values. Example A breakthrough changes from 205 to 196 d as the step cap drops from 8 to 1 d.|相対浸透率は端点固定。孔隙体積の変化で Sw は0.2未満にもなる。出力は原値。例 A で上限8→1日、水到達205→196日。|Mobilité bornée aux extrémités. Le volume poreux variable permet Sw inférieur à 0,2. Valeurs brutes exportées. Exemple A, pas maximal de 8 à 1 j, percée de 205 à 196 j.")}</p>
 <a download href="${locale===0?"":"../"}geo/flood-validation.csv">${L("6 组算例|6 benchmarks|6 検証例|6 essais")} · CSV ↓</a> · <a href="https://www.sintef.no/contentassets/8af8db2e42614f7fb94fb0c68f5bc256/mrst-book-2016.pdf#page=260">Sequential solution procedures</a> · <a href="https://www.ahay.org/RSF/book/tccs/aii/paper_html/node2.html">Acoustic impedance</a></details>`);
 function route(){
   try{
     const record=location.hash?JSON.parse(decodeURIComponent(location.hash.slice(1))):demo;
     if(record?.version===version)start(record.source,record.settings);
     else start(record);
   }catch(err){fail(err)}
 }
 window.addEventListener("hashchange",route);route();
})();

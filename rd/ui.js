"use strict";
(function(){
 const en=!document.documentElement.lang.startsWith("zh"),t=(a,b)=>en?b:a,bi=v=>String(v).split("|")[+en]??String(v).split("|")[0];
 const $=i=>document.getElementById("rd-"+i),root=document.getElementById("rd"),id=root.dataset.id,m=rdModels[id];
 const fmt=v=>Number.isFinite(v)?String(+v.toPrecision(7)):"—",esc=v=>String(v).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll('"',"&quot;");
 const btn=(key,name)=>`<button id="rd-${key}" type="button">${name}</button>`;
 const options=(a)=>a.map(([v,n])=>`<option value="${v}">${esc(bi(n))}</option>`).join("");
 const explain={
 wave:"先将 Courant 数设为 1，再降到 0.5，检查能量保留率与数值耗散。|Compare Courant 1 and 0.5 to isolate artificial diffusion.",sobol:"对照一阶和总效应指数，用不同种子与样本量复算，检查排序稳定性。|Compare first and total effects across sample sizes and seeds to check rank stability.",dual:"将基质渗透率降低两个数量级，比较基质和裂缝压力滞后。|Reduce matrix permeability by two orders of magnitude and compare pressure lag.",inverse:"先将扰动归零反演已知真值，再载入观测。最后四点不参与拟合。|Set perturbation to zero for a recovery check. Then import observations. The last four are held out.",verify:"先把网格分段数翻倍，再观察误差缩小的倍数。二阶空间差分应接近四倍，一阶后向欧拉应接近两倍。|Double the intervals. Expect a fourfold reduction for second-order spatial differences and a twofold drop for backward Euler.",
 thm:"将注入温度设为地温，压敏系数设为零，复算恒黏度 Darcy 流量。再降低注温，逐步打开应力反馈。|Set inlet and formation temperature equal and sensitivity to zero. Recover Darcy flow before cooling the inlet and adding stress feedback.",
 reservoir:"先设相对半宽为零，观察不同非均质场的影响，再加入物性范围。Q10 和 Q90 为升序分位，非储量超越概率。|First remove parameter spread to isolate spatial variability. Q10 and Q90 are ascending quantiles, not exceedance probabilities.",
 gas:"进料先按闪蒸摩尔份额和分子量折算质量。比较压缩级数时，保持出口绝压不变。|Convert flash mole splits to mass using molecular weights. Keep final pressure fixed when varying stages.",
 field:"先检查末压约束，再比较入选方案和原方案。提高注水量不一定提高平台接收量。|Check pressure feasibility before comparing baseline and selected rates. Host capacity can curtail extra production.",
 shale:"从半间距无流边界到定压裂缝逐格守恒。增加裂缝数会同时缩短扩散距离和增加接触面积。|Each slab conserves volume between a no-flow midplane and a fracture. More fractures reduce drainage distance and increase contact area.",
 storage:"监测井压力由扩散求得，体积前缘只用累计体积估算。停注后两者不必同步变化。|Observation pressure follows diffusion. Plume radius uses cumulative volume only. They can evolve differently after shut-in.",
 cold:"对比管壁温度与析蜡温度，再分别改变保温厚度和轴向约束。温差越界不等同于已发生沉积。|Compare wall temperature with WAT. Vary insulation and restraint separately. A margin crossing does not establish deposition.",
 beam:"用均布载荷乘以跨长核对两端反力和，再将频率比调到 1，观察阻尼影响。|Check summed reactions against load times span. Set frequency ratio to one and vary damping.",
 riser:"用 FL/EA 检查端部伸长，增加单元数检查一阶频率误差。|Check tip extension against FL/EA and refine the mesh to test the first frequency.",
 install:"水深确定上端高差，水下线重与水平张力确定悬链线尺度。吊装工况单独计算浮力。|Depth fixes elevation. Wet weight and tension determine catenary scale. The lift load separately accounts for buoyancy.",
 integrity:"先关闭共因失效，复算两层独立乘积，再加入共因。损伤累计值不能作为概率。|Remove common failure and check the independent product. Cumulative damage is not a probability.",
 nano:"在半饱和压力下，吸附量为容量的一半。关闭压敏与滑脱后再比较惯性压降。|At half pressure adsorption reaches half capacity. Remove stress and slip effects to isolate inertial loss.",
 well:"将流性指数设为 1、屈服应力设为零，回到牛顿狭缝流；再独立增加屈服应力。|Set n to one and yield stress to zero to recover Newtonian slot flow. Then raise yield stress alone."
 };
 root.innerHTML=`<div class="rd-bar"><div id="rd-tabs">${["学习|Learn","工程计算|Engineering","研究|Research"].map((n,i)=>btn("mode"+i,bi(n))).join("")}</div><select id="rd-model" aria-label="Model">${options(Object.values(rdModels).map(s=>[s.id,s.title]))}</select></div>
 <p class="rd-notice">${t("合成教学算例 · 非现场数据或安全设计依据","Synthetic teaching case · Not field data or design approval")}　 v3.1.0</p>
 <section id="rd-learn" class="sheet"><b>${t("验证思路","Try this")}</b><p>${bi(explain[id])}</p><code>${esc(m.eq)}</code><p>${esc(bi(m.scope))}</p></section>
 <div class="rd-layout"><div class="sheet"><h2>${t("实验条件","Configuration")}</h2><form id="rd-form">${m.fields.map(([k,name,u,v,a,b,int])=>`<label>${esc(bi(name))} <small>${esc(u)}</small><input type="number" id="rd-i-${k}" step="${int?1:"any"}" required value="${v}" min="${a}" max="${b}"><small>${esc(k)} ∈ [${a}, ${b}]</small></label>`).join("")}</form>
 <div class="rd-bar">${btn("run",t("运行计算","Run"))}${btn("reset",t("恢复算例","Reset"))}${btn("cancel",t("取消","Cancel"))}</div>
 <div id="rd-research"><h3>${t("单参数扫描","Parameter sweep")}</h3><select id="rd-key" aria-label="Parameter">${options(m.fields)}</select><label>${t("相对半宽 %","Half-range %")}<input type="number" id="rd-span" min="1" max="80" value="20"></label><p>${t("线性取 7 点，截到允许范围，整数取整后去重。","Seven linear points, clipped to bounds, rounded for integer inputs and deduplicated.")}</p>${btn("batch",t("批量计算","Run sweep"))}</div>
 </div><div><div id="rd-status" role="status"></div><progress hidden id="rd-progress" max="1"></progress><div id="rd-actions" class="rd-bar">${btn("pin",t("固定对照","Pin baseline"))}${btn("json","JSON ↓")}${btn("csv","CSV ↓")}${btn("report",t("报告","Report"))}<label class="rd-file">${t("载入 JSON","Load JSON")} <input type="file" id="rd-import" accept=".json"></label></div><div id="rd-result" hidden><div id="rd-metrics"></div><div id="rd-diff"></div><div id="rd-visual"></div><div id="rd-graphs"></div><div id="rd-sweep"></div><details class="sheet"><summary>${t("原始数据","Raw data")}</summary><div id="rd-rows"></div></details></div></div></div>`;
 $("model").value=id;$("model").onchange=()=>location.href="rd-"+$("model").value+".html";
 let observations=null;
 if(id==="inverse"){
   $("form").insertAdjacentHTML("afterend",`<p><a download href="${en?"../":""}rd/observations.csv">${t("下载合成观测模板","Synthetic CSV example")}</a></p><label>${t("导入观测 · d, m³/d","Import observations · d, m³/d")}<input id="rd-obs" type="file" accept=".csv"></label><small id="rd-source"></small>`);
   $("obs").onchange=async e=>{
     const f=e.target.files[0];if(!f)return;invalidate();setObservations(null);
     try{
       if(f.size>30000)throw Error("Max 30 kB");
       const lines=(await f.text()).trim().split(/\r?\n/);
       if(lines.shift().trim()!=="days,rate_m3d"||lines.length!==16)throw Error("days,rate_m3d · 16 rows");
       const data=lines.map(s=>s.split(",").map(Number));
       if(data.some(r=>r.length!==2||!r.every(x=>Number.isFinite(x)&&x>0)))throw Error("days,rate_m3d > 0");
       setObservations(data);base=null;run()
     }catch(err){message(err.message,true)}finally{e.target.value=""}
   };
 }
 function setObservations(data){
   observations=data;
   if(id!=="inverse")return;
   for(const k of ["truth","noise"])$("i-"+k).disabled=!!data;
   $("source").textContent=data?t("用户导入数据，来源未核验","User data, source unverified"):t("内置合成数据","Synthetic series");
   document.querySelector(".rd-notice").textContent=(data?t("用户导入观测 · 来源未核验","Imported observations · Unverified"):t("合成教学算例","Synthetic teaching case"))+" · v3.1.0";
 }
 setObservations(null);
 let mode=0,current=null,worker=null,base=null,batch=null,timer=null,delay;
 const file=(name,text,type)=>{const a=document.createElement("a");a.download=id+"-"+name;a.href=URL.createObjectURL(new Blob([text],{type}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1200)};
 const save=(name,obj)=>file(name,JSON.stringify(obj,null,2),"application/json");
 const csv=(name,cols,rows)=>file(name,"\ufeff"+[cols,...rows].map(r=>r.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(",")).join("\r\n"),"text/csv");
 const table=(cols,rows)=>`<div class="rd-scroll"><table><thead><tr>${cols.map(v=>`<th>${esc(v)}</th>`).join("")}</tr></thead><tbody>${rows.map(r=>`<tr>${r.map(v=>`<td>${typeof v==="number"?fmt(v):esc(v)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
 function graph(parent,cols,rows,[x,...ys]){
  const panel=document.createElement("section");panel.className="sheet";const el=document.createElement("div");panel.append(el);parent.append(panel);
  ScientificChart(el,ys.map(j=>({name:bi(cols[j]),p:rows.map(r=>[r[x],r[j]]),dots:cols[0]==="ID"})),bi(cols[x]),ys.length===1?bi(cols[ys[0]]):bi(cols[ys[0]]).match(/\([^)]*\)/)?.[0]||bi(cols[ys[0]]))
 }
 function controls(i){
  mode=i;for(let j=0;j<3;j++)$("mode"+j).setAttribute("aria-pressed",i===j);
  $("learn").hidden=i!==0;$("research").hidden=i!==2;$("sweep").hidden=i!==2;$("pin").hidden=i===0;$("report").hidden=i===0;
  try{localStorage.setItem("rd:mode",String(i))}catch{}
 }
 for(let i=0;i<3;i++)$("mode"+i).onclick=()=>controls(i);
 let prior=0;try{prior=Number(localStorage.getItem("rd:mode"))}catch{}controls([0,1,2].includes(prior)?prior:0);
 function inputs(){return Object.fromEntries(m.fields.map(([k])=>[k,$("i-"+k).valueAsNumber]))}
 let channel=null,active=false,progress=null;
 try{if(location.protocol!=="file:"&&typeof BroadcastChannel==="function")channel=new BroadcastChannel("petrostudy:jobs")}catch{}
 const tabId=Date.now().toString(36)+Math.random().toString(36).slice(2);
 function reportJob(){channel?.postMessage({type:"state",id:tabId,page:document.body.dataset.desk,active,progress})}
 if(channel){
   channel.onmessage=e=>{if(e.data?.type==="query"&&active)reportJob()};
   addEventListener("pagehide",()=>{active=false;reportJob()});
 }
 function record(ok){try{localStorage.setItem("ds:last-run",JSON.stringify({page:document.body.dataset.desk,at:new Date().toISOString(),ok}));}catch{}}
 function message(s,bad=false){if(bad)record(false);$("status").textContent=s;$("status").classList.toggle("rd-bad",bad)}
 function busy(v){if(active!==v){active=v;progress=null;reportJob()}$("cancel").disabled=!v;for(const key of ["json","csv","pin","report"])$(key).disabled=v||!current;$("progress").hidden=true}
 function stop(){worker?.terminate();worker=null;clearTimeout(delay);busy(false)}
 function invalidate(){stop();clearInterval(timer);current=batch=null;$("result").hidden=true;busy(false)}
 function compare(){
  $("diff").innerHTML=base?`<details open class="sheet"><summary>${t("方案对照","Scenario comparison")}</summary>${table([t("指标","Metric"),"A","B","Δ B−A"],current.metrics.map(([n,v,u],i)=>[bi(n)+" "+(u||""),base.metrics[i][1],v,v-base.metrics[i][1]]))}${table([t("参数","Parameter"),"A","B"],m.fields.filter(([k])=>base.inputs[k]!==current.inputs[k]).map(([k,n,u])=>[bi(n)+" "+u,base.inputs[k],current.inputs[k]]))}</details>`:""
 }
 function render(r){
  $("result").hidden=false;
  $("metrics").innerHTML=r.metrics.map(([name,x,u])=>`<div><small>${esc(bi(name))}</small><strong>${fmt(x)} ${esc(u||"")}</strong></div>`).join("");
  compare();$("graphs").replaceChildren();$("sweep").replaceChildren();
  $("rows").innerHTML=table(r.cols,r.rows)+(r.history?table(r.historyCols,r.history):"");
  $("visual").replaceChildren();
  if(r.project){
    const b=document.createElement("button");b.textContent=t("导出入选方案至工程工作台","Export selected project for Workspace");
    b.onclick=()=>save("workspace.json",{schema:"PetroStudy.Engineering/1",name:"A · "+r.best[0]+" m³/d",linked:true,inputs:r.project});
    $("visual").append(b);
  }
  globalThis.rdView(r,$("visual"),{t,fmt,btn,table,$,csv,clear:()=>clearInterval(timer),play:fn=>{clearInterval(timer);timer=setInterval(fn,160)}});
  for(const p of r.plots)graph($("graphs"),r.cols,r.rows,p);
  if(r.history){
   graph($("graphs"),r.historyCols,r.history,["reservoir","dual"].includes(id)?[0,1,2]:[0,1]);
   const download=document.createElement("button");download.textContent=t("辅助数据 CSV","Secondary data CSV");
   download.onclick=()=>csv("history.csv",r.historyCols,r.history);$("rows").prepend(download)
  }
  if(r.failures?.length)$("visual").insertAdjacentHTML("beforeend",table(["Q","Error"],r.failures));
 }
 function run(multiple=false){
  if(!multiple)invalidate();else{stop();batch=null;$("sweep").replaceChildren()}
  if(!$("form").reportValidity()){message(t("请修正输入范围","Check input ranges"),true);return}
  if(multiple&&(!current||!$("span").reportValidity()||!Number.isFinite($("span").valueAsNumber))){message(t("请先运行有效的基准工况","Run a valid base case first"),true);return}
  if(multiple&&observations&&["noise","truth","end"].includes($("key").value)){message(t("外部观测已固定时间轴和观测值，请选择搜索界限、井压或裂缝数。","Imported observations fix the time grid and data. Sweep bounds, pressure or stage count."),true);return}
  const config={id,obs:observations,inputs:inputs(),batch:multiple,key:$("key").value,spread:$("span").valueAsNumber/100};
  message(t("正在计算…","Solving…"));busy(true);
  const url=URL.createObjectURL(new Blob([rdSource],{type:"text/javascript"}));
  try{
   const w=worker=new Worker(url);
   w.onerror=e=>{if(worker===w){stop();message(e.message||t("计算线程启动失败","Worker failed"),true)}};
   w.onmessage=({data:d})=>{
    if(worker!==w)return;
    if("progress" in d){progress=d.progress;reportJob();$("progress").hidden=false;$("progress").value=d.progress;return}
    stop();if(d.error){message(d.error,true);return}
    if(multiple){
     batch={...d.r,key:config.key,spread:config.spread};const el=$("sweep");el.innerHTML=`<h3>${t("扫描结果","Sweep results")}</h3>`+table(batch.cols.map(bi),batch.rows)+table(["x","Error"],batch.failures)+btn("scanout","CSV ↓");
     $("scanout").onclick=()=>csv("sweep.csv",batch.cols.map(bi),batch.rows);graph(el,batch.cols,batch.rows,[0,1]);el.scrollIntoView({block:"nearest"});
    }else{current=d.r;render(current)}
    busy(false);record(true);message(t("计算完成","Computed")+" · "+d.ms.toFixed(2)+" ms · "+(multiple?d.r.rows.length+" / "+(d.r.rows.length+d.r.failures.length):id))
   }
   w.postMessage(config)
  }catch(e){stop();message(e.message,true)}finally{URL.revokeObjectURL(url)}
 }
 $("form").oninput=()=>{invalidate();message(t("参数已更改，请重新运行","Inputs changed. Run again."));if(mode===0)delay=setTimeout(()=>run(),450)};
 $("form").onsubmit=e=>{e.preventDefault();run()};
 $("run").onclick=()=>run();$("batch").onclick=()=>run(true);$("cancel").onclick=()=>{stop();message(t("已取消","Cancelled"))};
 $("reset").onclick=()=>{$("form").reset();setObservations(null);run()};
 $("pin").onclick=()=>{base={inputs:current.inputs,metrics:current.metrics};compare()};
 $("json").onclick=()=>save("experiment.json",{schema:"PetroStudy.Research/1",synthetic:current.source!=="imported",equation:m.eq,scope:m.scope,recorded:new Date().toISOString(),...current,base,batch});
 $("csv").onclick=()=>csv("results.csv",current.cols,current.rows);
 $("report").onclick=()=>file("report.html",`<!doctype html><meta charset="utf-8"><title>${esc(bi(m.title))}</title><style>body{font:15px/1.6 system-ui;max-width:1040px;margin:auto}td,th{padding:6px;border-bottom:1px solid #ccc;text-align:right}.rd-scroll{overflow:auto}</style><h1>${esc(bi(m.title))}</h1><p>${esc(document.querySelector(".rd-notice").textContent)}</p>${$("card").innerHTML}${table(["ID",t("输入","Value"),"Unit"],m.fields.map(([k,,u])=>[k,current.inputs[k],u]))}${table(["Metric","Value","Unit"],current.metrics.map(([n,v,u])=>[bi(n),v,u||""]))}${$("diff").innerHTML}${table(current.cols,current.rows)}${batch?table(batch.cols.map(bi),batch.rows):""}`,"text/html;charset=utf-8");
 $("import").onchange=async e=>{
  const f=e.target.files[0];if(!f)return;invalidate();
  try{
   if(f.size>1e7)throw Error("Max 10 MB");
   const a=JSON.parse(await f.text());
   if(a.id!==id||a.schema!=="PetroStudy.Research/1"||a.version!=="3.1.0"||!m.fields.every(([k,,,v,l,h,int])=>Number.isFinite(a.inputs?.[k])&&a.inputs[k]>=l&&a.inputs[k]<=h&&(!int||Number.isInteger(a.inputs[k]))))throw Error(t("文件、模型版本或输入不匹配","Invalid file, version or inputs"));
   if(id==="inverse"&&a.source==="imported"&&(!Array.isArray(a.observations)||a.observations.length!==16))throw Error(t("观测缺失","Missing observations"));
   for(const [k] of m.fields)$("i-"+k).value=a.inputs[k];setObservations(id==="inverse"&&a.source==="imported"?a.observations:null);base=null;run()
  }catch(err){message(err.message,true)}finally{e.target.value=""}
 };
 run();
})();


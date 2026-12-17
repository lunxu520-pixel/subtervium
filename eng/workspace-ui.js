"use strict";
(function(){
 const {t,by,esc,fmt:f,table,plot,csv,download}=Phase3Learn,{bi}=EngViews,E=Eng,W=E.workspace,ids=W.ids;
 const root=by("ew"),$=k=>by("ew-"+k),title=id=>(id==="process"?t("","FPSO · "):"")+bi(E.modules[id].name);
 const btn=(id,n)=>`<button type="button" id="ew-${id}">${n}</button>`;
 const opt=(v,n)=>`<option value="${esc(v)}">${esc(n)}</option>`,safe=x=>esc(bi(x)),key="petrostudy.engineering.v1";
 const initial=root.dataset.start,choose=()=>ids.includes(location.hash.slice(1))?location.hash.slice(1):initial;
 let id=choose(),p=W.make(),field=false,versions=[],timer,invalid=false,review=null,updateTrace;
 const checks={
 geology:"常数场、条件井点及种子复现|Constant field, hard conditioning and seed repeatability",
 reservoir:"物料平衡与压力残差|Material balance and pressure residual",
 completion:"直井解析解及定向井回归|Vertical solution and directional regression",
 production:"Vogel 端点、交点残差、抽样复现|Vogel endpoints, root residual and repeated draws",
 pipeline:"原管流解析解与交接流量|Analytic flow checks and rate handoff",
 process:"水相极限、质量与能量守恒|Water limit, mass and energy closure",
 logs:"LAS 空值、英尺换算、Archie 手算|LAS nulls, feet conversion and Archie example",
 geomechanics:"完整岩石极限和零衰竭|Intact rock limit and zero depletion",
 recovery:"流度比和插值范围|Mobility and interpolation range",
 testing:"E₁ 数值和解析数据反演|E₁ values and analytical inverse test",
 equipment:"指数极限与故障传播|Exponential limit and fault propagation",
 materials:"阳极容量和壁厚算术|Anode sizing and thickness arithmetic",
 robotics:"推力不足和偏航漏检|Thrust limit and off-track coverage",
 environment:"谱能量、PM 极限和单位 RAO|Spectrum normalization, PM limit and unit RAO",
 atlas:"九条档案、来源字段及筛选|Nine records, source fields and filters"};
 const ability=k=>({atlas:t("公开资料索引","Public records"),geology:t("实验性研究模型","Research prototype"),environment:t("实验性研究模型","Research prototype"),robotics:t("教学演示","Teaching model"),recovery:t("教学筛查","Teaching screen"),equipment:t("教学演示","Teaching model"),materials:t("教学筛查","Teaching screen"),reservoir:t("数值模型 · 解析解回归","Numerical · analytic checks")})[k]||t("简化工程模型","Simplified model");
 const show=(x,u="")=>x==null?"—":typeof x==="string"?bi(x):f(E.convert(x,u,field));
 const ul=u=>u?E.unit(u,field):"";
 const status=s=>$("msg").textContent=s;
 function provenance(k){
   const a=p.inputs[k],d=E.defaults(k),key=["data","rao","survey","pvt"].find(x=>Object.hasOwn(a,x));
   if(k==="atlas")return t("公开资料 · 代表海域","Public records · approximate region");
   if(key&&a[key].trim()!==""&&a[key]!==d[key])return t("用户输入数据 · 未独立核验","User-supplied data · unverified");
   return t("教学算例或自定义情景 · 非现场监测","Example or custom scenario · no field telemetry");
 }
 const refs=keys=>keys.map(k=>E.sources[k]).filter(Boolean).map(([a,y,n,url])=>`<li><a href="${esc(url)}">${esc(n)}</a> · ${esc(a)} · ${esc(y)}</li>`).join("");
 const tex={geology:String.raw`\gamma(h)=\frac{\sum(\phi_i-\phi_j)^2}{2N}`,reservoir:String.raw`J=\frac{q}{p_r-p_w}`,production:String.raw`q_{max}=\frac{Jp_r}{1.8}`,pipeline:String.raw`\Delta p_f=\frac{fL\rho u^2}{2D}`,process:String.raw`\tau=\frac{V}{Q}`,logs:String.raw`S_w=(\frac{aR_w}{R_t\phi^m})^{1/n}`,geomechanics:String.raw`K=\frac{E}{3(1-2\nu)}`,recovery:String.raw`N_c=\frac{\mu u}{\sigma}`,testing:String.raw`A=\frac{qB\mu}{4\pi kh}`,equipment:String.raw`A=\frac{MTBF}{MTBF+MTTR}`,materials:String.raw`m=\frac{It}{Cu}`,robotics:String.raw`F=\frac{\rho C_d A v^2}{2}`,environment:String.raw`m_0=\frac{H_s^2}{16}`,completion:String.raw`RF=\frac{2\tan(\beta/2)}{\beta}`};
 // Small, offline TeX subset for the curated equations. No HTML from user input.
 function math(source){
   const tokens=source.match(/\\[a-zA-Z]+|[0-9.]+|[^\s]/g),dict={gamma:"γ",sum:"∑",phi:"φ",Delta:"Δ",rho:"ρ",tau:"τ",nu:"ν",sigma:"σ",mu:"μ",pi:"π",beta:"β"};
   let i=0;
   function atom(){const a=tokens[i++];if(a==="{")return group();if(a==="\\frac")return `<mfrac>${atom()}${atom()}</mfrac>`;
     const k=a.replace("\\",""),tag=/^[0-9.]/.test(k)?"mn":/^[a-zA-Z]/.test(k)?"mi":"mo";return `<${tag}>${esc(dict[k]||k)}</${tag}>`;}
   function group(){let s="";while(i<tokens.length&&tokens[i]!=="}"){let x=atom();while(["_","^"].includes(tokens[i])){const tag=tokens[i++]==="_"?"msub":"msup";x=`<${tag}>${x}${atom()}</${tag}>`;}s+=x;}i++;return `<mrow>${s}</mrow>`;}
   return `<math display="block" aria-label="${esc(source)}"><semantics>${group()}<annotation encoding="application/x-tex">${esc(source)}</annotation></semantics></math>`;
 }
 root.innerHTML=`<section class="ew-bar"><div class="ew-actions"><label>${t("项目名称","Project")}<input id="ew-name" maxlength="80" value="Field 01"></label>
 <label>${t("显示单位","Units")}<select id="ew-units">${opt("si","SI")}${opt("field",t("油田制","Field"))}</select></label>
 <label>${t("参数来源","Input source")}<select id="ew-linked">${opt("yes",t("项目联算","Connected"))}${opt("no",t("单独实验","Standalone"))}</select></label>
 ${btn("recalc",t("联算全部","Recalculate all"))}${btn("save",t("保存版本","Save revision"))}</div>
 <details><summary>${t("项目、版本与报告","Projects, revisions and reports")}</summary><div class="ew-actions">${btn("new",t("新建项目","New project"))}${btn("copy",t("复制方案","Duplicate"))}<select id="ew-version" aria-label="Version"></select>${btn("restore",t("载入版本","Restore"))}${btn("compare",t("比较本模块","Compare module"))}${btn("compare-all",t("比较全项目","Compare project"))}<button id="ew-clear-compare" hidden>${t("退出对比","End comparison")}</button>${btn("json",t("导出 JSON","Export JSON"))}<label>${t("读取项目 JSON","Import project JSON")}<input id="ew-import" type="file" accept=".json"></label>${btn("report",t("下载工程报告","Download report"))}</div><div id="ew-diff"></div>
 <p>${t("项目保存在本机当前站点。离线文件的跨页存储取决于浏览器，请用 JSON 迁移。版本保存输入、指标和传递值，载入时重算曲线与网格。","Revisions are local to this site. File-origin storage varies by browser. Use JSON between pages. Inputs, metrics and transfers are saved. Curves and grids are regenerated.")}</p></details>
 <div id="ew-review-state" role="status" hidden></div><p role="status" id="ew-msg"></p></section>
 <div class="ew-layout"><aside><nav id="ew-nav"></nav><label class="ew-mobile">${t("专业模块","Module")}<select id="ew-switch">${ids.map(k=>opt(k,title(k))).join("")}</select></label></aside>
 <div class="ew-main"><section class="sheet"><div class="ew-actions"><h2 id="ew-title"></h2><span class="ew-badge" id="ew-level"></span></div>
 <div id="ew-chain"></div><p id="ew-origin"></p><details id="ew-fields" open><summary>${t("计算条件与数据","Inputs and data")}</summary><div id="ew-form" class="ew-fields"></div><div class="ew-actions">${btn("run",t("运行本模块","Run module"))}${btn("reset",t("加载教学算例","Load example"))}</div></details>
 <p id="ew-error" role="alert"></p><div id="ew-metrics"></div><p id="ew-note"></p></section>
 <div id="ew-output"><section class="sheet" id="ew-visual"></section><section class="sheet"><div class="ew-actions"><select aria-label="Dataset" id="ew-data"></select>${btn("csv",t("导出数据 CSV","Export dataset CSV"))}<span id="ew-extra"></span></div><div id="ew-plots"></div><details><summary>${t("数值记录 · 排序与筛选","Records · sort and filter")}</summary><div id="ew-rows"></div></details></section></div>
 <section class="sheet"><h2>${t("方法、示例与边界","Method, example and limits")}</h2><div id="ew-method"></div><ul id="ew-refs"></ul></section></div></div>
 <section class="sheet"><h2>${t("工程知识与标准索引","Methods and standards index")}</h2><p>${t("资料核对日期 2026-12-07。年份未核实用 —。标准页面只作检索入口，不代表取得全文或认证。","Reviewed 2026-12-07. An em dash marks an unverified year. Standards are discovery links, without claims of full-text access or certification.")}</p><input id="ew-search" placeholder="SPE / API / DNV / ISO / NORSOK / Archie" aria-label="References"><ul id="ew-index"></ul></section>`;
 function index(){
   const a=$("search").value.trim().toLowerCase();
   $("index").innerHTML=refs(Object.keys(E.sources).filter(k=>E.sources[k].join(" ").toLowerCase().includes(a)));
 }
 $("search").oninput=index;index();
 function nav(){
   $("nav").innerHTML=ids.map((k,i)=>`<a href="#${k}" ${id===k?'aria-current="page"':""}><span>${String(i+1).padStart(2,"0")}</span>${esc(title(k))}<b title="${p.results[k]?"OK":"Pending"}">${p.results[k]?"✓":"○"}</b></a>`).join("");
   $("switch").value=id;
   $("chain").innerHTML=["geology","reservoir","completion","production","pipeline","process"].map(k=>`<a href="#${k}" class="${p.results[k]?"ready":""}">${p.results[k]?"✓":"○"} ${esc(title(k).split(" Lab")[0])}</a>`).join(" ");
 }
 function inherited(){
   if(!p.linked)return {};
   if(id==="production")return {...p.results.reservoir?.out,...p.results.completion?.out};
   if(id==="pipeline")return {...p.results.production?.out,vis:p.results.reservoir?.effective.mu};
   if(id==="process")return {...p.results.pipeline?.out};
   return {};
 }
 function form(){
   const m=E.modules[id],v=p.inputs[id],up=inherited();
   $("name").value=p.name;$("linked").value=p.linked?"yes":"no";
   $("title").textContent=title(id);$("level").textContent=ability(id);
   $("origin").textContent=(p.linked&&m.deps?t("继承自 ","Inherited from ")+m.deps.map(title).join(" + ")+t("。锁定值由上游提供。"," · Locked fields come from upstream."):t("可编辑教学输入","Editable example inputs"))+" · "+t("○ 未计算或已失效","○ Pending or stale");
   $("form").innerHTML=m.fields.map(([k,d,lo,hi,u,n,opts])=>{
     const lock=Object.hasOwn(up,k)&&up[k]!=null,a=lock?up[k]:v[k],attr=`id="ew-i-${k}" data-key="${k}"`,input=opts?`<select ${attr}>${opts.map(([x,name])=>`<option value="${esc(x)}" ${x===a?"selected":""}>${safe(name)}</option>`).join("")}</select>`:typeof d==="string"?k==="query"?`<input ${attr} value="${esc(a)}">`:`<textarea ${attr} rows="5" spellcheck="false">${esc(a)}</textarea><input type="file" data-file="${k}" accept=".csv,.las,.txt">`:`<input ${attr} type="number" step="any" ${lock?"disabled":""} min="${E.convert(lo,u,field)-1e-9}" max="${E.convert(hi,u,field)+1e-9}" value="${+E.convert(a,u,field).toPrecision(13)}">`;
     return `<label class="${typeof d==="string"&&!opts?"wide":""}">${safe(n)} <small>${esc(ul(u))}${lock?" ↳":""}</small>${input}<small class="ds-hint">${esc(k)}${typeof d==="number"&&!opts?" · ["+show(lo,u)+", "+show(hi,u)+"]":""}</small></label>`;
   }).join("");
   $("method").innerHTML=`<p>${t("自动检查","Automated checks")} · ${safe(checks[id])}</p>`+(tex[id]?math(tex[id]):"")+`<p class="ew-equation">${esc(m.formula)}</p><p>${safe(m.scope)}</p><details><summary>${t("教学算例 · 原始单位","Reference input · native units")}</summary>`+table([t("变量","Variable"),t("参数","Parameter"),t("输入","Value")],m.fields.map(([k,d,,,u,n,opts])=>[k,bi(n),opts?bi(opts[0][1]):typeof d==="string"?t("见数据框","See data field"):d+" "+ulNative(u)]))+"</details>";
   const example={testing:["drawdown.csv","切换降落试井后导入|Select drawdown before import"],environment:["heave-unity.csv","单位升沉响应|Unity heave"],reservoir:["fluid.csv","等温物性表|Isothermal table"],logs:["logs.las","非折行 LAS|Unwrapped LAS"]}[id];
   if(example){
     const dir=document.querySelector?.('script[src$="eng/workspace-ui.js"]')?.getAttribute("src")?.replace("workspace-ui.js","samples/");
     if(dir)$("origin").innerHTML+=" · <a download href='"+dir+example[0]+"'>"+t("教学文件","Example")+" · "+safe(example[1])+"</a>";
   }
   $("refs").innerHTML=refs(m.refs);
 }
 function ulNative(u){return u?E.unit(u,false):"";}
 function read(){
   const patch={};
   for(const [k,d,lo,hi,u,n,opts] of E.modules[id].fields){
     const el=$("i-"+k);if(el.disabled)continue;
     if(opts||typeof d==="string")patch[k]=el.value;
     else{
       E.check(el.value.trim()!==""&&el.checkValidity(),bi(n)+" ∈ ["+show(lo,u)+", "+show(hi,u)+"] "+ul(u));
       const x=E.convert(+el.value,u,field,true);
       patch[k]=Math.abs(x-p.inputs[id][k])<1e-11*Math.max(1,Math.abs(x))?p.inputs[id][k]:E.bound(x,lo,hi);
     }
   }
   W.change(p,id,patch);invalid=false;
 }
 function hide(message){
   EngViews.clear();$("metrics").replaceChildren();$("output").hidden=true;$("note").textContent="";$("error").textContent=message;$("csv").disabled=true;clearReview(false);nav();
 }
function resultTable(a,cols){
 const area=$("rows"),format=row=>row.map((x,i)=>show(x,a.cols[i][1]));
 if(!area.querySelector||!area.insertAdjacentHTML){area.innerHTML=table(cols,a.rows.slice(0,100).map(format));return}
 area.innerHTML=`<div class="ew-actions"><input type="search" id="ew-filter" aria-label="${t("筛选结果","Filter records")}" placeholder="${t("筛选全部记录","Filter all records")}">${btn("prev","←")}<output id="ew-page"></output>${btn("next","→")}</div><div id="ew-window"></div>`;
 let start=0,index=-1,sort=1,rows=a.rows,timeout;
 function paint(){
  const end=Math.min(start+100,rows.length);
  $("window").innerHTML=table(cols,rows.slice(start,end).map(format));
  $("page").textContent=(rows.length?start+1:0)+"–"+end+" / "+rows.length;
  $("prev").disabled=!start;$("next").disabled=end>=rows.length;
  $("window").querySelectorAll("th").forEach((h,i)=>{
    const b=document.createElement("button");b.type="button";b.textContent=cols[i]+(index===i?sort>0?" ↑":" ↓":" ↕");
    h.setAttribute("aria-sort",index===i?sort>0?"ascending":"descending":"none");h.replaceChildren(b);
    b.onclick=()=>{sort=index===i?-sort:1;index=i;apply();$("window").querySelectorAll("th button")[i].focus({preventScroll:true})}
  });
 }
 function apply(){
  const needle=$("filter").value.trim().toLowerCase();
  rows=needle?a.rows.filter(row=>format(row).join(" ").toLowerCase().includes(needle)):a.rows;
  if(index>=0)rows=[...rows].sort((a,b)=>{
    const x=a[index],y=b[index];if(x==null||y==null)return Number(x==null)-Number(y==null);
    return sort*(typeof x==="number"&&typeof y==="number"?x-y:String(bi(x)).localeCompare(String(bi(y)),undefined,{numeric:true}))
  });
  start=0;paint();
 }
 const filter=$("filter");
 filter.oninput=()=>{clearTimeout(timeout);timeout=setTimeout(()=>{if(filter.isConnected)apply()},180)};
 $("prev").onclick=()=>{start=Math.max(0,start-100);paint()};$("next").onclick=()=>{start+=100;paint()};paint();
}
 function baseline(){
   return review?.keys.includes(id)?review.prior.results[id]:null;
 }
 function context(errors={}){
   return {p,id,errors,review,field,title,show,ul,ulNative,ability,provenance,checks,refs};
 }
 function displayReview(){
   $("clear-compare").hidden=$("review-state").hidden=!review;
   $("review-state").textContent=review?t("报告含对比","Comparison in report")+" · "+review.prior.name+" · "+review.saved:"";
   $("diff").innerHTML=EngReport.comparison(context());
   updateTrace?.(baseline());
 }
 function clearReview(redraw=true){
   review=null;displayReview();
   if(redraw&&p.results[id])tab();
 }
 function tab(){
   const r=p.results[id];if(!r)return;
   const a=r.tables[+$("data").value],cols=a.cols.map(([n,u])=>bi(n)+(u?" · "+ul(u):""));
   const other=baseline()?.tables.find(b=>b.title===a.title&&JSON.stringify(b.cols)===JSON.stringify(a.cols));
   $("plots").replaceChildren();
   for(const [x,...ys] of a.plots){
     const div=document.createElement("div");$("plots").append(div);
     const curves=(data,prefix)=>ys.map(j=>({name:prefix+cols[j],dots:a.title.includes("Monte Carlo"),p:data.rows.map(v=>[E.convert(v[x],a.cols[x][1],field),E.convert(v[j],a.cols[j][1],field)])}));
     const series=other?[...curves(a,t("当前","Current")+" · "),...curves(other,t("基准","Baseline")+" · ")]:curves(a,"");
     plot(div,series,cols[x],ul(a.cols[ys[0]][1])||cols[ys[0]]);
   }
   resultTable(a,cols);
   $("rows").parentElement.open=!a.plots.length&&!["atlas","logs","equipment","process"].includes(id);
 }
 function render(){
   nav();const r=p.results[id];
   if(!r){hide(t("上游变化，需重新计算。","Recalculation required."));return;}
   $("error").textContent="";$("output").hidden=false;$("csv").disabled=false;
   $("note").textContent=provenance(id)+(r.note?" · "+bi(r.note):"");$("metrics").innerHTML=r.metrics.map(([n,x,u])=>`<div>${safe(n)}<strong>${esc(show(x,u))} <small>${esc(ul(u))}</small></strong></div>`).join("");
   $("data").innerHTML=r.tables.map((a,i)=>opt(i,bi(a.title))).join("");
   $("extra").innerHTML=id==="geology"||id==="reservoir"?btn("grid",t("网格 JSON","Grid JSON")):"";
   if($("grid"))$("grid").onclick=()=>download("reservoir-grid.json",JSON.stringify(r.grid||{nx:8,ny:6,nz:3,length:320,width:240,thickness:18,cells:r.cells}),"application/json");
   updateTrace=EngViews.mount($("visual"),id,r,field);displayReview();$("visual").hidden=!$("visual").childElementCount;tab();
 }
 const log=typeof document.createElement==="function" && root.insertAdjacentHTML?document.createElement("div"):null;
 const draftKey="ds:project-draft";
 let previous,latest;
 if(log){
   log.id="ds-log";log.setAttribute("role","log");root.append(log);
   const toolbar=$("recalc").parentElement;
   toolbar.insertAdjacentHTML("beforeend",btn("undo",t("撤销编辑","Undo edit"))+btn("draft",t("恢复草稿","Restore draft")));
   $("undo").onclick=()=>act(()=>{if(!previous)throw Error(t("没有先前的编辑","No prior edit"));const a=previous;previous=latest;open(W.importProject(a));localStorage.setItem(draftKey,JSON.stringify(a))});
   $("draft").onclick=()=>act(()=>{const a=localStorage.getItem(draftKey);if(!a)throw Error(t("暂无草稿","No draft"));previous=latest;open(W.importProject(JSON.parse(a)))});
   globalThis.deskRestore=a=>act(()=>open(W.importProject(a)));
 }
 function compute(edit=false,all=false){
   const start=log?performance.now():0;
   let issue="";
   clearTimeout(timer);
   try{
     if(edit)read();
     if(all){
       const errors=W.recalc(p);
       if(Object.keys(errors).length)issue=Object.values(errors).join(" / ");
       status(Object.keys(errors).length?Object.entries(errors).map(([k,msg])=>title(k)+" · "+msg).join(" / "):t("所有模块已更新。","All modules recalculated."));
     }
     if(!p.results[id])W.calculate(p,id);
     if(!edit||all)form();render();
     if(log){const badge=document.querySelector("#ds-project span");if(badge)badge.textContent=p.name;}
   }catch(e){issue=e.message;if(!edit)form();hide(e.message);}
   if(log){
     const row=document.createElement("div");
     row.textContent=new Date().toLocaleTimeString()+" · "+(all?t("项目联算","Project run"):title(id))+" · "+(performance.now()-start).toFixed(1)+" ms · "+(issue||t("计算与绘图完成","Calculated and drawn"));
     log.prepend(row);if(log.childElementCount>40)log.lastChild.remove();
     if(!issue){
       if(edit)previous=latest;
       latest=W.pack(p);
       if(edit)try{localStorage.setItem(draftKey,JSON.stringify(latest))}catch{status(t("草稿保存失败，请导出 JSON","Draft storage failed. Export JSON."))}
     }
   }
 }
 function act(fn){try{fn();}catch(e){status(e.message);}}
 function flush(){clearTimeout(timer);read();p.name=$("name").value.trim().slice(0,80)||"Field 01";}
 $("form").oninput=e=>{
   if(!e.target.dataset.key)return;invalid=true;W.invalidate(p,id);
   hide(t("重新计算中…","Updating…"));clearTimeout(timer);timer=setTimeout(()=>compute(true),230);
 };
 $("form").onchange=async e=>{
   const k=e.target.dataset.file,a=e.target.files?.[0];if(!k||!a)return;
   const el=$("i-"+k);
   if(a.size>1500000){status("Max. 1.5 MB");return;}
   try{const value=await a.text();if(el.isConnected){el.value=value;el.dispatchEvent(new Event("input",{bubbles:true}));}}catch(err){status(err.message);}
 };
 $("name").oninput=()=>{p.name=$("name").value.trim()||"Field 01";};
 $("run").onclick=()=>compute(true);$("recalc").onclick=()=>compute(true,true);
 $("reset").onclick=()=>{clearReview(false);p.inputs[id]=E.defaults(id);W.invalidate(p,id);invalid=false;compute();};
 $("data").onchange=tab;
 $("units").onchange=()=>{try{flush();field=$("units").value==="field";compute();}catch(e){$("units").value=field?"field":"si";status(e.message);}};
 $("linked").onchange=()=>{try{flush();clearReview(false);p.linked=$("linked").value==="yes";for(const k of ids)if(E.modules[k].deps)W.invalidate(p,k);compute();}catch(e){$("linked").value=p.linked?"yes":"no";status(e.message);}};
 $("switch").onchange=()=>location.hash=$("switch").value;
 window.addEventListener("hashchange",()=>{
   if(invalid){try{flush();}catch(e){history.replaceState(null,"","#"+id);status(e.message);$("switch").value=id;return;}}
   id=choose();if(review?.keys.length===1)clearReview(false);compute();$("title").scrollIntoView({block:"nearest"});
 });
 $("csv").onclick=()=>{
   const a=p.results[id]?.tables[+$("data").value];if(!a)return;
   download(id+"-"+$("data").value+".csv",csv([a.cols.map(([n,u])=>bi(n)+(u?" ["+ul(u)+"]":"")),...a.rows.map(row=>row.map((x,i)=>typeof x==="string"?bi(x):E.convert(x,a.cols[i][1],field)))]),"text/csv;charset=utf-8");
 };
 function options(){ $("version").innerHTML=versions.map((a,i)=>opt(i,a.name+" · "+a.saved)).join(""); }
 try{const x=JSON.parse(localStorage.getItem(key)||"[]");if(Array.isArray(x))versions=x.filter(a=>a?.schema===W.make().schema);}catch{status(t("存储不可用，请导出 JSON。","Local storage unavailable. Export JSON."));}
 options();
 function save(){
   flush();if(!p.results[id])W.calculate(p,id);
   const updated=[W.pack(p),...versions];localStorage.setItem(key,JSON.stringify(updated));versions=updated;clearReview(false);options();status(t("已保存本地版本。","Local revision saved."));if($("output").hidden)render();else tab();
 }
 $("save").onclick=()=>act(save);
 function open(q){clearTimeout(timer);invalid=false;p=q;clearReview(false);compute(false,true);}
 $("new").onclick=()=>act(()=>{save();open(W.make("Field "+(versions.length+1)));});
 $("copy").onclick=()=>act(()=>{save();const q=W.importProject(W.pack(p));q.name=p.name.slice(0,68)+" · Copy";open(q);});
 $("restore").onclick=()=>act(()=>{const a=versions[+$("version").value];E.check(a,t("请先保存版本","Save a revision first"));save();open(W.importProject(a));});
 function compare(all){
   flush();
   const saved=versions[+$("version").value];
   E.check(saved,t("请先保存版本","Save a revision first"));
   const prior=W.importProject(saved),before=p.results[id];
   const errors=all?W.recalc(prior):{};
   if(!all)W.calculate(prior,id);
   const currentErrors=all?W.recalc(p):{};
   if(!p.results[id])W.calculate(p,id);
   review={prior,errors,keys:all?ids:[id],saved:saved.saved};
   if(before!==p.results[id]||$("output").hidden)render();
   else{nav();displayReview();tab()}
   status(Object.entries(currentErrors).map(([k,msg])=>title(k)+" · "+msg).join(" / "));
 }
 $("compare").onclick=()=>act(()=>compare(false));
 $("compare-all").onclick=()=>act(()=>compare(true));
 $("version").onchange=$("clear-compare").onclick=()=>clearReview();
 $("json").onclick=()=>act(()=>{flush();W.recalc(p);render();download("field-project.json",JSON.stringify(W.pack(p),null,2),"application/json");});
 $("import").onchange=async e=>{
   const a=e.target.files?.[0];if(!a)return;
   try{E.check(a.size<1e7,"Max. 10 MB");const q=W.importProject(JSON.parse(await a.text()));if(p.results[id])save();open(q);}catch(err){status(err.message);}finally{e.target.value="";}
 };
 $("report").onclick=()=>act(()=>{
   flush();
   const before=p.results[id],errors=W.recalc(p);
   if(before!==p.results[id]||$("output").hidden)render();else nav();
   download("engineering-report.html",EngReport.generate(context(errors)),"text/html;charset=utf-8");
 });
 compute(false,true);
})();

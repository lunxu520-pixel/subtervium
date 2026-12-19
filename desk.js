"use strict";(function(){
 if(!document.querySelector||!document.body)return;
 const {page,up}=document.currentScript.dataset,{entries,sections,paths}=PetroDesk,en=!document.documentElement.lang.startsWith("zh"),t=(a,b)=>en?b:a;
 const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)],esc=s=>String(s).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll('"',"&quot;"),body=document.body,html=document.documentElement;
 const get=(k,d=[])=>{try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}},put=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true}catch{return false}};
 const icon=i=>`<svg class="ds-icon" aria-hidden="true" viewBox="0 0 24 24"><path d="${typeof i==="number"?paths[i]:i}"/></svg>`;
 const title=p=>p==="onshore.html"?({zh:"低渗油藏井距",en:"Well spacing",ja:"坑井間隔",fr:"Espacement des puits"})[document.documentElement.lang.slice(0,2)]:sections.find(s=>s[2]===p)?.[+en]||(p.startsWith("engineering.html#")&&entries["labs/engineering-"+p.split("#")[1]+".html"])||entries[p]||entries[p.split("#")[0]]||p;
 const ew=$("#ew-name"),home=$("#ds-home"),tool=body.dataset.tool,here=page+location.hash;
 const link=(p,n=title(p),i)=>`<a href="${up+esc(p)}" ${page+location.hash===p?'aria-current="page"':""}>${i==null?"":icon(i)}<span>${esc(n)}</span></a>`;
 const valid=p=>typeof p==="string"&&Object.hasOwn(entries,p.split(/[?#]/)[0]);
 const recent=get("ds:recent").filter(valid).filter(p=>p!==here).slice(0,12);
 if(!home)put("ds:recent",[here,...recent]);
 const favs=()=>[...new Set([...get("ds:stars"),...get("pst:favs").map(id=>"tools/"+id+".html")])].filter(valid);
 const list=arr=>arr.length?arr.map(a=>link(a)).join(""):`<p>${t("暂无记录","No entries yet")}</p>`;
 const button=(id,label,path)=>`<button type="button" id="ds-${id}" title="${label}" aria-label="${label}">${icon(path)}</button>`;
 const navigation=PetroDesk.tasks;
 function activeRoute(){
   for(const candidate of [page+location.hash,page]){
     for(let i=0;i<navigation.length;i++){
       const task=navigation[i].find(row=>row[2].includes(candidate));
       if(task)return {section:sections[i],task};
     }
   }
 }
 function renderMenu(){
   const where=activeRoute();
   const branch=i=>{const s=sections[i];return `<details ${where?.section===s?"open":""}><summary>${icon(i)}<span>${esc(s[+en])}</span></summary>${navigation[i].map((row,j)=>`<details class="ds-task" data-branch="${i}/${j}" ${where?.task===row?"open":""}><summary>${esc(row[+en])}</summary>${where?.task===row?row[2].map(p=>link(p,title(p))).join(""):""}</details>`).join("")}</details>`};
   if(!PetroDesk.main)return sections.map((_,i)=>branch(i)).join("");
   const secondary=PetroDesk.marine;
   return PetroDesk.main.map(branch).join("")+`<details class="sv-sea" ${secondary.some(i=>sections[i]===where?.section)?"open":""}><summary>${icon(6)}<span>${t("海上油气专题","Offshore collection")}</span></summary>${secondary.map(branch).join("")}</details>`;
 }
 function breadcrumb(){
   const where=activeRoute();
   return [where?.section[+en],where?.task[+en],title(page+location.hash)].filter(Boolean).map(esc).join(" / ");
 }
 const projectKey="petrostudy.engineering.v1",versions=get(projectKey);
 const draftProject=get("ds:project-draft",null);
 const primary=ew?.value||draftProject?.name||versions[0]?.name||(globalThis.petroTranslate||String)(t("工程项目","Workspace"));
 const locale=document.documentElement.lang,languageNames={"zh-CN":"中文",ja:"日本語",en:"English",fr:"Français"};
 body.insertAdjacentHTML("beforeend",`<div id="ds-top">${button("menu",t("切换导航","Navigation"),"M3 6h18M3 12h18M3 18h18")}<a class="ds-brand" href="${up}index.html"><img src="${new URL("subtervium.svg",document.currentScript.src).href}" width="26" height="26" alt="">Subtervium</a><span class="ds-crumb">${breadcrumb()}</span>
 <button id="ds-find">${icon("M18 10a8 8 0 11-16 0 8 8 0 1116 0M16 16l6 6")}<span>${t("搜索工具与模块","Search modules")}　<kbd>Ctrl K</kbd></span></button><a id="ds-project" href="${up}engineering.html${!ew&&draftProject?.name?"?draft=1":!ew&&versions[0]?"?revision="+encodeURIComponent(versions[0].saved):""}">${icon(15)}<span>${esc(primary)}</span></a>
 <span class="ds-local">● ${t("本地计算","Local")}</span><select id="ds-lang" data-no-i18n aria-label="${languageNames[locale]} · Language">${Object.entries(languageNames).map(([code,name])=>`<option value="${code}" lang="${code}" ${code===locale?"selected":""}>${name}</option>`).join("")}</select>
 ${button("theme",t("切换主题","Theme"),"M21 14A9 9 0 1110 3a8 8 0 0011 11Z")}${button("star",t("收藏本页","Bookmark"),"M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z")}${button("toggle",t("属性与理论","Inspector"),"M2 4h20v16H2zM14 4v16")}</div>
 <div id="ds-side"><div>${link("index.html",t("总览","Dashboard"),14)}${entries["onshore.html"]?link("onshore.html",title("onshore.html"),2):""}${link("engineering.html",t("工程项目","Workspace"),15)}${link("research-workspace.html","Subtervium Discovery",1)}${link("advanced.html",t("高级研究中心","Research lab"),1)}</div><div id="ds-tree"></div>
 <details ${ew?"":"open"}><summary>${t("专业模块","DISCIPLINES")}</summary><div id="ds-modnav">${renderMenu()}</div></details>
 <details><summary>☆　${t("我的收藏","Bookmarks")}</summary><div id="ds-stars"></div></details><details><summary>↺　${t("最近访问","Recent")}</summary>${list(recent)}</details>
 <details><summary>⚙　${t("系统设置","Settings")}</summary><button id="ds-night">${t("明暗主题切换","Toggle theme")}</button><p>Ctrl K · ${t("全局搜索","Search")}<br>Esc · ${t("关闭面板","Dismiss")}</p><details class="ds-quant"><summary>QuantPilot</summary><p>${t("独立量化研究应用。进入源码包的 QuantPilot 目录，运行","Independent research app. In the QuantPilot source directory run")}</p><code>python -m streamlit run app.py</code><a href="http://localhost:8501/" target="_blank" rel="noopener">${t("打开本机回测台","Open local backtester")} ↗</a></details></details><details><summary>${t("原页面导航","Page links")}</summary><div id="ds-old"></div></details></div>
 <div id="ds-panel"><div id="ds-grip" role="separator" tabindex="0" aria-label="${t("面板宽度","Panel width")}" aria-orientation="vertical"></div><div id="ds-tabs"></div><div id="ds-content"></div></div>
 <dialog id="ds-dialog"><input type="search" autocomplete="off" aria-label="${t("搜索","Search")}" placeholder="${t("搜索中英文模块、工具或页面…","Search tools and labs…")}"><button aria-label="Close">×</button><div></div></dialog>`);
 $("#ds-modnav").addEventListener("toggle",e=>{
   const branch=e.target;
   if(!branch.open||!branch.dataset.branch||branch.querySelector("a"))return;
   const [i,j]=branch.dataset.branch.split("/").map(Number);
   branch.insertAdjacentHTML("beforeend",navigation[i][j][2].map(p=>link(p,title(p))).join(""));
 },true);
 $("#ds-lang").onchange=e=>{
   const next=e.target.value;
   if(Object.hasOwn(languageNames,next)) location.assign(up+(locale==="zh-CN"?"":"../")+(next==="zh-CN"?"":next+"/")+page+location.search+location.hash);
 };
 for(const a of all("body>header a:not([hreflang])"))$("#ds-old").append(a.cloneNode(true));
 if(ew){
   $("#ds-tree").innerHTML=`<details open><summary>${t("项目树","PROJECT TREE")}</summary></details>`;
   $("#ds-tree details").append($("#ew-nav"));
   const tree=$("#ew-nav");
   const departments={geology:t("地质与油藏","Geology & reservoir"),completion:t("井筒与生产","Wells & production"),pipeline:t("管线与设施","Pipelines & facilities"),logs:t("地层评价与开发","Formation & recovery"),equipment:t("海底系统与环境","Subsea & environment")};
   function groupTree(){
     for(const a of tree.querySelectorAll("a")){
       const n=departments[a.hash.slice(1)];if(!n)continue;
       const h=document.createElement("div");h.className="ds-branch";h.textContent=n;a.before(h);
     }
   }
   groupTree();
   new MutationObserver(records=>{if(records.some(r=>[...r.addedNodes].some(n=>n.tagName==="A")))groupTree()}).observe(tree,{childList:true});
   $("#ds-tree details").insertAdjacentHTML("beforeend",`<a href="#ew-output" onclick="event.preventDefault();document.getElementById('ew-output').scrollIntoView()">${t("模拟结果","Results")}</a><button id="ds-report">${t("导出报告","Export report")}</button>`);
   $("#ds-report").onclick=()=>$("#ew-report").click();
   ew.addEventListener("input",()=>$("#ds-project span").textContent=ew.value);
   const v=new URLSearchParams(location.search).get("revision");
   if(v){
    const revision=versions.find(a=>a.saved===v);
    if(revision)globalThis.deskRestore?.(revision);
    else $("#ew-msg").textContent=t("当前浏览器未找到所选版本。","Revision unavailable in this browser.");
   }
   if(new URLSearchParams(location.search).get("draft")==="1")$("#ew-draft")?.click();
   $("#ds-project span").textContent=ew.value;
   if(location.search.includes("new=1")){
     ew.value="Field "+String(versions.length+1).padStart(2,"0");ew.dispatchEvent(new Event("input"));ew.focus();ew.select();
     $("#ew-msg").textContent=t("新项目已初始化。输入名称后保存版本。","New project initialized. Name it and save a revision.");
   }
 }
 function showProduct(){
   const routes=PetroDesk.products||[];
   const product=routes.find(([route])=>route===page+location.hash)||routes.find(([route])=>route.split("?")[0]===page);
   const heading=document.querySelector(".studyHero h1");
   document.querySelector(".sv-path")?.remove();
   if(!product||!heading||page==="index.html")return;
   const line=document.createElement("a");
   line.href=up+"index.html#sv-products";line.className="sv-path";line.dataset.noI18n="";
   line.textContent=product[1].split(" · ")[0]+"  /";
   heading.before(line);
 }
 showProduct();
 window.addEventListener("hashchange",showProduct);
 const mobile=()=>innerWidth<1050;
 if(!mobile()&&get("ds:fold",false))body.classList.add("ds-fold");
 $("#ds-menu").onclick=()=>{if(mobile()){body.classList.toggle("ds-show");body.classList.remove("ds-inspect")}else put("ds:fold",body.classList.toggle("ds-fold"))};
 $("#ds-side").addEventListener("click",e=>{if(e.target.closest("a"))body.classList.remove("ds-show")});
 $("#ds-theme").onclick=$("#ds-night").onclick=()=>{html.dataset.theme=html.dataset.theme==="dark"?"light":"dark";try{localStorage.setItem("ds:theme",html.dataset.theme)}catch{}};
 function stars(){
  $("#ds-stars").innerHTML=list(favs());$("#ds-star").setAttribute("aria-pressed",String(favs().includes(page)));
 }
 stars();
 $("#ds-star").onclick=()=>{if(tool&&$("#fav"))$("#fav").click();else{const a=get("ds:stars");put("ds:stars",a.includes(page)?a.filter(p=>p!==page):[page,...a])}stars();personal()};
 $("#fav")?.addEventListener("click",stars);
 const dialog=$("#ds-dialog"),query=$("#ds-dialog input"),results=$("#ds-dialog div");
 const taskRoutes=navigation.flatMap((rows,i)=>rows.flatMap(r=>r[2].map(p=>[p,title(p),[sections[i][+en],r[+en],p].join(" ")])));
 const data=[...(PetroDesk.products||[]),...sections.map(s=>[s[2],s[+en],s.slice(0,2).join(" ")]),...taskRoutes,...Object.entries(entries).map(([p,n])=>[p,n,p])];
 function search(){const val=query.value.trim().toLowerCase();const seen=new Set();results.innerHTML=data.filter(a=>a.join(" ").toLowerCase().includes(val)&&!seen.has(a[0])&&seen.add(a[0])).slice(0,45).map(([p,n])=>link(p,n)).join("")||t("未找到匹配页面","No matches")}
 $("#ds-find").onclick=()=>{query.value="";search();dialog.showModal();query.focus()};
 query.oninput=search;$("#ds-dialog button").onclick=()=>dialog.close();results.onclick=()=>dialog.close();
 document.addEventListener("keydown",e=>{
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="k"){e.preventDefault();$("#ds-find").click()}
 if(e.key==="Escape"&&!dialog.open)body.classList.remove("ds-show","ds-inspect");
 if(dialog.open&&e.target===query&&e.key==="Enter")results.querySelector("a")?.click();
 });
 function personal(){
 if(!home)return;
 const versions=get(projectKey);
 const recent=get("ds:recent").filter(valid).slice(0,5);
 const history=Object.keys(entries).filter(p=>p.startsWith("tools/")).flatMap(p=>get("pst:history:"+p.slice(6,-5)).map(h=>[p,h])).sort((a,b)=>b[1].at.localeCompare(a[1].at));
 const groups=[[t("项目与方案","Revisions"),versions.slice(0,5).map((v,i)=>link("engineering.html?revision="+encodeURIComponent(v.saved),v.name+" · "+v.saved)).join("")],[t("计算记录","Saved runs"),history.slice(0,5).map(([p,h])=>link(p+"?run="+encodeURIComponent(h.at),title(p)+" · "+h.summary)).join("")],[t("收藏工具","Bookmarks"),list(favs().slice(0,6))],[t("最近访问","Recently viewed"),list(recent.slice(0,5))]];
 const draft=get("ds:project-draft",null);
 if(draft?.name)groups[0][1]=link("engineering.html?draft=1",draft.name+" · "+t("草稿","Draft"))+groups[0][1];
 const last=get("ds:last-run",null);
 const latestRoute=last?.page+(last?.inputs&&last.ok?"?latest=1":"");
 const lastRun=last&&valid(last.page)?link(latestRoute,title(last.page)+" · "+(last.ok?t("计算完成","Computed"):t("输入需修正","Check inputs"))+" · "+new Date(last.at).toLocaleString(locale)):"";
 if(!groups[0][1])groups[0][1]=link("engineering.html?new=1",t("创建工程项目","Create project"));
 if(!groups[1][1])groups[1][1]=t("在计算器中保存工况后可从这里恢复。","Save a case in a calculator to reopen it here.");
 if(!favs().length)groups[2][1]=t("点击工具页顶部的星标即可收藏。","Select the star on a tool page to bookmark it.");
 if(!recent.length)groups[3][1]=link("tools.html",t("浏览计算工具","Browse calculators"));
 groups.splice(1,0,[t("最近一次计算","Latest calculation"),lastRun||t("尚无运行记录","No runs recorded")]);
 $("#ds-personal").innerHTML=groups.map(([n,s])=>`<div><b>${n}</b>${s.includes("<")?s:`<p>${esc(s)}</p>`}</div>`).join("")+`<div><b>${t("待办任务","Open tasks")}</b><form><input maxlength="90" required aria-label="${t("待办任务","Open tasks")}" placeholder="${t("添加研究任务","Add a research task")}"><button aria-label="${t("添加任务","Add task")}">＋</button></form><div></div></div>`;
 if(location.protocol!=="file:" && globalThis.BroadcastChannel){
   const jobs=$("#ds-jobs");jobs.hidden=false;
   if(!home.jobs){
     try{
       const ch=new BroadcastChannel("petrostudy:jobs"),seen=new Map();
       const draw=()=>{const target=$("#ds-jobs");if(!target)return;
         target.innerHTML="<b>"+t("运行中的研究任务","Active research jobs")+"</b>"+([...seen.values()].map(j=>link(j.page,title(j.page)+(Number.isFinite(j.progress)?" · "+Math.round(100*j.progress)+"%":""))).join("")||"<p>"+t("暂无运行任务","No active jobs")+"</p>");
       };
       ch.onmessage=({data:j})=>{if(j?.type!=="state"||!valid(j.page))return;
         if(j.active)seen.set(j.id,{...j,at:Date.now()});else seen.delete(j.id);draw();
       };
       const queryJobs=()=>{if(document.hidden)return;for(const [id,j] of seen)if(Date.now()-j.at>18000)seen.delete(id);draw();ch.postMessage({type:"query"})};
       setInterval(queryJobs,8000);document.addEventListener("visibilitychange",queryJobs);home.jobs=queryJobs;
     }catch{jobs.hidden=true}
   }
   home.jobs?.();
 }
 const form=$("#ds-personal form"),tasks=get("ds:tasks");
 const render=()=>{form.nextElementSibling.innerHTML=tasks.map((s,i)=>`<label><input type="checkbox" value="${i}"> ${esc(s)}</label>`).join("")};
 const commit=()=>{put("ds:tasks",tasks);render()};
 form.onsubmit=e=>{e.preventDefault();if(form[0].value.trim())tasks.push(form[0].value.trim());form.reset();commit()};
 form.nextElementSibling.onchange=e=>{tasks.splice(+e.target.value,1);commit()};render();
 }
 personal();
 if(home){
   let pending;
   window.addEventListener("storage",e=>{
     if(!e.key||!e.key.match(/^(ds:|pst:|petrostudy\.engineering)/))return;
     clearTimeout(pending);
     pending=setTimeout(()=>{
       const input=$("#ds-personal form input");
       const value=input.value,focused=document.activeElement===input;
       personal();stars();
       const updated=$("#ds-personal form input");updated.value=value;
       if(focused)updated.focus({preventScroll:true});
     },150);
   });
 }
 window.addEventListener("hashchange",()=>{

  $(".ds-crumb").innerHTML=breadcrumb();$("#ds-modnav").innerHTML=renderMenu();
 });
 const fields=$("#ew-fields"),content=$("#ds-content");
 let current=0;
 const panes=t(["参数","理论","结果","资料"],["Inputs","Theory","Results","Sources"]);
 function refresh(){
 if(!body.classList.contains("ds-inspect"))return;
 if(fields && content.contains(fields)){fields.hidden=true;body.append(fields)}
 content.replaceChildren();
 if(current===0&&fields){fields.hidden=false;content.append(fields);return}
 const selectors=["#fields label,main label",".method>p,#ew-method,main .formula,main math,main .equation","#ew-metrics,#ew-note,#ew-error,#stats,#fault,main .metrics,main .alert","#ew-refs,.method .ref,main .refs,main a[href^='http']"];
 const nodes=all(selectors[current]).filter(n=>!n.closest("#ds-panel")&&(!n.hidden||n.closest(".method"))&&n.textContent.trim());
 for(const n of nodes.slice(0,45)){
 if(n.closest("#ew-method")&&n.id!=="ew-method"||n.closest(".ref")&&n.tagName==="A")continue;
 const clone=n.cloneNode(true);clone.removeAttribute("id");clone.hidden=false;clone.querySelectorAll("[id]").forEach(a=>a.removeAttribute("id"));
 clone.querySelectorAll("input,select,textarea,button").forEach(a=>a.remove());content.append(clone);
 }
 if(!content.textContent.trim())content.innerHTML=`<b>${esc(title(page))}</b><p>${esc($('meta[name="description"]')?.content||"")}</p>`+link("library.html",t("工程知识库","Knowledge library"))+link("laboratory.html",t("虚拟实验室","Laboratories"));
 }
 panes.forEach((n,i)=>{const b=document.createElement("button");b.textContent=n;b.onclick=()=>{current=i;all("#ds-tabs button").forEach((el,j)=>el.setAttribute("aria-pressed",String(i===j)));refresh()};$("#ds-tabs").append(b)});
 $("#ds-toggle").onclick=()=>{body.classList.remove("ds-show");body.classList.toggle("ds-inspect");refresh()};
 if(ew){if(innerWidth>=1250)body.classList.add("ds-inspect");else if(fields)content.append(fields)}
 $("#ds-tabs button").click();
 if(fields){
 if(!content.contains(fields))content.append(fields);
 $("#ew-origin").insertAdjacentHTML("afterend",`<button id="ds-edit">${t("编辑参数","Edit inputs")}</button>`);
 $("#ds-edit").onclick=()=>{body.classList.add("ds-inspect");$("#ds-tabs button").click()};
 }
 const grip=$("#ds-grip"),size=w=>{w=Math.max(284,Math.min(530,innerWidth*.45,w));body.style.setProperty("--ds-width",w+"px");put("ds:width",w)};
 size(get("ds:width",330));grip.onpointerdown=e=>grip.setPointerCapture(e.pointerId);grip.onpointermove=e=>{if(grip.hasPointerCapture(e.pointerId))size(innerWidth-e.clientX)};grip.onkeydown=e=>{if(e.key.startsWith("Arrow"))size($("#ds-panel").offsetWidth+(e.key==="ArrowLeft"?16:-16))};
 for(const id of ["#stats","#ew-metrics","#ew-method","#fault"]){const node=$(id);if(node)new MutationObserver(()=>{if(current!==0||!fields)refresh()}).observe(node,{childList:true})}
 for(const box of all(".ds-layers input"))box.onchange=()=>all(`[data-sea="${box.value}"]`).forEach(a=>a.style.display=box.checked?"":"none");
 for(const a of all("[data-sea]"))for(const ev of ["mouseenter","mouseleave","focus","blur"])a.addEventListener(ev,()=>all(`[data-sea="${a.dataset.sea}"]`).forEach(n=>n.classList.toggle("ds-highlight",["mouseenter","focus"].includes(ev))));
 if(tool&&$("#fields")){
  const when=new URLSearchParams(location.search).get("run");
  if(when){
   const index=get("pst:history:"+tool).findIndex(r=>r.at===when);
   const b=all("#saved .historyItem")[index];
   if(b)b.click();else $("#status").textContent=t("当前浏览器未找到所选工况。","Saved run unavailable in this browser.");
  }
  const method=$(".method");
  if(method){
   const tabs=document.createElement("div");tabs.className="ds-method";method.prepend(tabs);
   const nodes=[...method.children].slice(2);
   const groups=["theory","variables","example","references"].map(key=>nodes.filter(n=>n.dataset.pane===key));
   t(["理论与边界","变量","验证算例","参考资料"],["Theory & limits","Variables","Example","References"]).forEach((name,i)=>{const b=document.createElement("button");b.textContent=name;b.onclick=()=>{for(const n of nodes){n.hidden=!groups[i].includes(n);if(n.dataset.pane==="variables")n.open=true}for(const a of tabs.children)a.setAttribute("aria-pressed",String(a===b))};tabs.append(b)});tabs.firstChild.click()
  }
 }
})();

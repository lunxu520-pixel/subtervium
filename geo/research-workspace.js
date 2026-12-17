"use strict";
(()=>{
 const Suite=ResearchSuite,K=ResearchKernel,N=ResearchNotes,{fmt:F}=N,root=document.getElementById("asw"),$=id=>document.getElementById("ar-"+id);
 const esc=s=>String(s).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
 const opt=(x,v,k)=>`<option value="${esc(x)}" ${k===x?"selected":""}>${esc(v)}</option>`;
 const button=(op,txt,cl="")=>`<button type="button" data-ar="${op}" class="${cl}">${esc(txt)}</button>`;
 const pill=(text,cl="")=>`<span class="ar-pill ${cl}">${esc(text)}</span>`;
 const table=(head,rows)=>`<div class="ar-scroll"><table><thead><tr>${head.map(h=>`<th>${esc(h)}</th>`).join("")}</tr></thead><tbody>${rows.map(a=>`<tr>${a.map(x=>`<td>${esc(x)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
 const version=ResearchBuild.revision,units=p=>p.domain==="heat"?["W/(m·K)","J/(m³·K)","K"]:["s","s²/m²","Pa"];
 let en=!document.documentElement.lang.startsWith("zh"),t=(a,b)=>en?b:a;
 const diffusionExample=d=>d==="flow"?t("提高储层流度会加快压力衰减吗？","Does higher reservoir mobility accelerate pressure decay?"):t("提高体积热容会减慢地层温度衰减吗？","Does greater volumetric heat capacity slow thermal decay?");
 const diffusionTitle=d=>d==="heat"?t("一维热传导","Heat conduction"):t("储层压力扩散","Pressure diffusion");

 const l=s=>Suite.local(s,en);
 const spec=r=>r.spec||Suite.models[r.p.domain];
 const shortNames={flow:"压扩散|Pressure",heat:"热传导|Heat",discovery:"三维盲勘|Discovery",bayes:"贝叶斯|Bayes",pinn:"二维 PINN|2D PINN",geothermal:"地热 THM|Geothermal",ccus:"溶解 CO₂|Dissolved CO₂"};
 const domainList=Object.keys(shortNames);
 const example=d=>Suite.examples[d]?l(Suite.examples[d]):diffusionExample(d);
 const title=d=>Suite.models[d]?l(Suite.models[d].name):diffusionTitle(d);
 const blank=(d,q)=>({p:Suite.models[d]?Suite.defaults(d):K.initial(d),question:q||example(d),revision:version});
 const protocol=r=>r.protocol?.[en?"en":"zh"]||Suite.protocol(r,en);
 const colName=([,label,u])=>l(label)+(u&&u!=="–"?" · "+u:"");
 const badge=(pass,text)=>pill(text,pass===false?"ar-bad":pass==null?"ar-unknown":"");
 const refs=r=>spec(r)?.refs||N.refs;
 let chartKey="",baseline="";
 function prepareFields(p){
   const d=Suite.models[p.domain];
   if(!d)return fields(p);
   return d.fields.map(([k,n,u,,lo,hi,int])=>`<label>${esc(l(n))} ${u&&u!=="–"?"· "+esc(u):""}
    <input id="ar-${k}" type="number" min="${lo}" max="${hi}" step="${int?1:"any"}" required value="${esc(p[k]??"")}"><small>${lo} … ${hi}</small></label>`).join("");
 }
 function intro(r){
   const d=spec(r),a=Suite.classify(r.question),u=protocol(r);
   const match=a.domain===r.p.domain;
   return `<section><div class="ar-head"><h2>${esc(l(d.name))}</h2><a href="${d.link}">${t("原实验","Source lab")} ↗</a></div>
   <p>${esc(r.question)}</p><p class="ar-note">${match?t("当前问题已匹配此实验。","This question matches the experiment."):t("当前问题与所选模型未完全匹配，请核对适用条件。","Check the model scope against this question.")}
    ${t("离线分类与关键词选择验证模板。结论来自预先定义的检验。","Offline topic and keyword routing select templates. Conclusions use predefined tests.")}</p>
    <code>${esc(l(d.law))}</code><p>${esc(l(d.scope))}</p></section>
    <section><h2>${t("可证伪假设","Falsifiable hypotheses")}</h2>
    ${u.hypotheses.map((h,i)=>`<details class="ar-hyp" ${i===0||r.rows?"open":""}><summary><b>${h.id}</b> ${esc(h.claim)} ${h.verdict?badge(r.verdicts[i],h.verdict):""}</summary>
     <code>${esc(h.basis)}</code><p>${esc(h.x)} → ${esc(h.y)}</p><p>${esc(h.condition)}</p>
     <p><b>${t("验证","Test")}</b>　${esc(h.design)}</p><p><b>${t("反例线索","Challenge")}</b>　${esc(h.counter)}</p></details>`).join("")}</section>`;
 }
 const colors=["#3880e6","#0b998a","#a779d4"];
 function suiteResults(r,print=false){
   if(!r.rows)return empty();
   const cols=r.columns,byKey=k=>cols.find(a=>a[0]===k);
   const plots=r.p.domain==="discovery"?[["kP","kJ"],["pP","pJ"],["tP","tJ"],["swP","swJ"],["uP","uJ"]]:[r.plot.ys];
   const ys=plots.find(a=>a[0]===chartKey)||plots[0],x=r.plot.x;
   const series=ys.map(k=>[l(byKey(k)[1]),r.rows.filter(v=>!v.error&&Number.isFinite(v.values[x])&&Number.isFinite(v.values[k])).map(v=>[v.values[x],v.values[k]])]);
   const headers=cols.map(colName);
   const labels=protocol(r).hypotheses;
   const summary=labels.map((h,j)=>`<p class="ar-verdict">${badge(r.verdicts[j],h.verdict)} <b>${h.id}</b> ${esc(h.claim)}</p>`).join("");
   const matrix=keys=>table(["ID",...keys.map(k=>headers[cols.indexOf(byKey(k))])],r.rows.map(v=>[v.id,...keys.map(k=>v.error?"—":F(v.values[k]))]));
   const chart=series.some(([,a])=>a.length)?plot(series,colName(byKey(x)),byKey(ys[0])[2],x==="seed"||r.stats.failed>0):"—";
   return `<section><div class="ar-head"><h2>${esc(title(r.p.domain))}</h2>${pill(r.rows.length+" "+t("项","trials"))}</div>
    ${summary}<p>${t("合成实验 · 仅比较下述实验条件","Synthetic benchmark · conditional comparisons only")}</p>
    ${plots.length>1&&!print?`<select aria-label="Metric" id="ar-trace">${plots.map(a=>opt(a[0],colName(byKey(a[0])),ys[0])).join("")}</select>`:""}
    <div class="ar-legend">${series.map(([name],j)=>`<span><b style="color:${colors[j]}">${["●","◆","▲"][j]}</b> ${esc(name)}</span>`).join("")}</div>
    ${chart}${r.p.domain==="discovery"&&r.stats.failed===0?`<p class="ar-note">${t("平均配对差 J − P","Mean paired change J − P")} = ${F(r.rows.reduce((a,b)=>a+b.values[ys[1]]-b.values[ys[0]],0)/r.rows.length)} ${esc(byKey(ys[0])[2])}</p>`:""}${matrix([x,...ys])}
    </section>
    <section><h2>${t("实验明细","Trial details")}</h2>
    ${print?Array.from({length:Math.ceil(r.rows.length/5)},(_,i)=>{
      const batch=r.rows.slice(i*5,i*5+5);
      return table([t("指标","Metric"),...batch.map(v=>v.id)],cols.map(([k],j)=>[headers[j],...batch.map(v=>v.error?"—":F(v.values[k]))]));
    }).join(""):matrix(cols.map(c=>c[0]))}
    ${r.rows.filter(v=>v.error).map(v=>`<p class="ar-bad">${esc(v.id)} · ${esc(v.error)}</p>`).join("")}</section>
    ${print?"":compare(r,ys,x)}`;
 }
 function compare(r,ys,x){
   const options=history.filter(h=>h.id!==r.id&&h.rows&&h.p.domain===r.p.domain&&h.revision===r.revision&&h.columns);
   if(!options.length)return "";
   const other=options.find(o=>o.id===baseline)||options[0];
   const changed=Object.keys(r.p).filter(k=>r.p[k]!==other.p[k]);
   const rows=[];
   for(const row of r.rows){
     const ref=other.rows.find(v=>v.id===row.id&&v.values?.[x]===row.values?.[x]);
     if(!ref||row.error||ref.error)continue;
     for(const key of ys){
       const a=ref.values[key],b=row.values[key];
       if(Number.isFinite(a)&&Number.isFinite(b))rows.push([row.id,colName(r.columns.find(c=>c[0]===key)),F(a),F(b),F(b-a)]);
     }
   }
   return `<section><div class="ar-head"><h2>${t("与历史批次比较","Compare previous run")}</h2>
    <select id="ar-baseline" aria-label="Baseline">${options.map(o=>opt(o.id,o.date,other.id)).join("")}</select></div>
    <p>${t("同版本、同试验编号与横坐标。变化参数","Matching version, trial ID and x. Changed inputs")} · ${esc(changed.map(k=>k+" "+other.p[k]+" → "+r.p[k]).join(", ")||"—")}</p>
    ${rows.length?table(["ID",t("指标","Metric"),t("基准","Previous"),t("本次","Current"),"Δ"],rows):t("无匹配项","No matching trials")}</section>`;
 }
 function suiteReview(r){
   if(!r.rows)return empty();
   const a=protocol(r);
   return `<section><h2>${t("证伪检查","Checks")}</h2>
    ${r.checks.map(c=>`<article>${badge(c.pass,c.pass===true?t("通过","Pass"):c.pass===false?t("未通过","Fail"):t("未判定","Unknown"))} <b>${esc(l(c.label))}</b><p>${esc(l(c.detail))}</p></article>`).join("")}
    ${r.rows.filter(v=>v.error).map(v=>`<p class="ar-bad">${esc(v.id)} · ${esc(v.error)}</p>`).join("")}</section>
    <section><h2>${t("五视角规则审查","Five review rules")}</h2>${a.reviews.map((v,i)=>`<article><h3>${l(Suite.roleNames[i])}</h3><p>${esc(v)}</p></article>`).join("")}</section>`;
 }
 function suitePaper(r){
   const d=r.spec,a=protocol(r);
   return `<h1>Subtervium · ${esc(title(r.p.domain))}</h1><p>${esc(r.question)}</p><p>${r.date} · SHA-256 ${r.revision}</p>
   <p>${esc(d.fields.map(([k,n,u])=>l(n)+" = "+r.p[k]+" "+u).join(" · "))}</p>
   ${a.methods.map(m=>`<p>${esc(m)}</p>`).join("")}
   ${a.hypotheses.map(h=>`<article><h3>${h.id} · ${esc(h.claim)}</h3><p>${esc(h.basis)} · ${esc(h.x)} → ${esc(h.y)}</p><p>${esc(h.condition)} ${esc(h.design)} ${esc(h.counter)}</p></article>`).join("")}
   ${r.error?esc(r.error):suiteResults(r,true)+suiteReview(r)}
   <h2>${t("文献","References")}</h2>${d.refs.map(([n,url])=>`<p>${esc(l(n))}<br>${esc(url)}</p>`).join("")}`;
 }
 let active=blank(domainList.includes(location.hash.slice(1))?location.hash.slice(1):"flow"),tab="plan",busy=false,link=0,history=[],db,storageMessage="",worker,group="base";
 const tabs=()=>({plan:t("假设与设计","Design"),results:t("实验结果","Results"),review:t("证伪与审查","Audit"),network:t("知识关联","Connections"),archive:t("记录与导出","Records")});
 const groupNames=()=>({base:t("基准","Baseline"),scan:t("参数扫描","Sweep"),local:t("局部敏感性","Local"),grid:t("网格","Grid"),time:t("时间步","Time"),method:t("格式对照","Schemes"),boundary:t("极端边界","Boundaries"),scale:t("等比缩放","Scaling"),mc:"Monte Carlo",hybrid:t("全局敏感性","Global"),challenge:t("预设反例","Guards"),errors:t("全部错误","All errors")});
 // Run records are immutable snapshots. Loading a run never changes its stored inputs.
 function transaction(mode,action){
   return new Promise((resolve,reject)=>{
     const tx=db.transaction("runs",mode),req=action(tx.objectStore("runs"));
     tx.oncomplete=()=>resolve(req.result);tx.onabort=()=>reject(tx.error);tx.onerror=()=>reject(tx.error);
   });
 }
 async function init(){
   try{
     db=await new Promise((resolve,reject)=>{
       const req=indexedDB.open("petro-science-v1",1);
       req.onupgradeneeded=()=>req.result.createObjectStore("runs",{keyPath:"id"});
       req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
     });
     history=await transaction("readonly",s=>s.getAll());
     history.sort((a,b)=>b.date.localeCompare(a.date));
   }catch(e){storageMessage=String(e)}
   render();
 }
 const keys=["B","S","L","t","A","left","right","n","m","seed","samples","spread"];
 function fields(p){
   const [b,s,u]=units(p);
   const names=[t("传输系数","Transport")+" B · "+b,t("储存系数","Storage")+" S · "+s,"L · m","t · s","A · "+u,t("左端","Left")+" · "+u,t("右端","Right")+" · "+u,t("网格数 n","Cells n"),t("时间步数 m","Steps m"),t("随机种子","Seed"),t("每组样本 N","Rows N"),t("扰动比例 ±","Spread ±")];
   return keys.map((k,i)=>`<label>${names[i]}<input id="ar-${k}" type="number" step="any" required value="${esc(p[k]??"")}"></label>`).join("");
 }
 function read(){
   const p={domain:$("domain").value},d=Suite.models[p.domain];
   if(!d)p.method=$("method").value;
   for(const k of d?d.fields.map(a=>a[0]):keys)p[k]=$(k).value===""?null:+$(k).value;
   return {question:$("question").value.trim(),p,revision:version};
 }
 function plan(){
   if(spec(active))return intro(active);
   const {hypotheses,methods}=structuredClone(active.protocol?.[en?"en":"zh"]||N.content(active,en)),advice=Suite.classify(active.question);
   const match=advice.domain===active.p.domain;
   return `<section><div class="ar-head"><h2>${t("候选假设","Candidate hypotheses")}</h2>${pill(t("离线辅助 · 朴素贝叶斯","Local assistant · Naive Bayes"))}</div>
    <p>${esc(active.question)}</p>
    <p class="ar-note">${!advice.domain?t("无法判定问题领域。仅列出所选方程的通用假设。","Topic uncertain. Showing generic hypotheses for the selected equation."):match?t("已匹配","Matched")+" · "+title(advice.domain):t("问题可能更适合","Consider")+" · "+title(advice.domain)}
    ${t("文本分类只选择领域和优先检验项。假设来自固定物理模板，其他问题需人工改写。","Topic classification and priority rules select fixed physics templates. Reframe questions beyond these models.")}</p>
    ${hypotheses.sort((a,b)=>Number(b.id==="H"+(advice.focus+1))-Number(a.id==="H"+(advice.focus+1))).map((h,i)=>`<details class="ar-hyp" ${i===0?"open":""}><summary><b>${h.id}</b> ${h.claim} ${h.verdict?pill(h.verdict):""}</summary>
     <code>${h.law}<br>${h.basis}</code><p>${h.x} → ${h.y} · ${h.condition}</p><p>${h.design}</p><p><b>${t("反例线索","Challenge")}</b>　${h.counter}</p></details>`).join("")}</section>
     <section><h2>${t("实验协议","Protocol")}</h2>${methods.map(s=>`<p>${s}</p>`).join("")}
     <p>n ∈ [4,128] ${t("偶数","even")} · m ∈ [1,2048] · N ∈ [8,256] · 0 &lt; ± ≤ 0.8</p></section>`;
 }
 function plot(series,xLabel,yLabel,pointsOnly=false){
   const pairs=series.flatMap(s=>s[1]);if(!pairs.length)return "—";
   const xs=pairs.map(p=>p[0]),ys=pairs.map(p=>p[1]);
   const x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);
   const dx=x1===x0 ? .5:0,dy=(y1-y0)*.05||Math.abs(y0)*.05||.5;
   const lo=x0-dx,hi=x1+dx,min=y0>=0?Math.max(0,y0-dy):y0-dy,max=y1+dy;
   const ticks=pointsOnly?[...new Set(xs)].sort((a,b)=>a-b):[0,.25,.5,.75,1].map(f=>lo+(hi-lo)*f);
   const X=v=>103+505*(v-lo)/(hi-lo||1),Y=v=>204-170*(v-min)/(max-min||1);
   return `<svg class="ar-plot" role="img" aria-label="${esc(yLabel)}" viewBox="0 0 650 264">
     <text x="15" y="17">${esc(yLabel)}</text>
     ${[0,.25,.5,.75,1].map(r=>`<path d="M103 ${204-170*r}H608" stroke="currentColor" opacity=".17"/><text x="95" y="${209-170*r}" text-anchor="end">${F(min+(max-min)*r)}</text>`).join("")}
     ${ticks.map((v,i)=>`<text x="${X(v)}" y="226" text-anchor="middle">${pointsOnly?v:F(v)}</text>`).join("")}
     <text x="350" y="253" text-anchor="middle">${esc(xLabel)}</text>
     ${series.map(([name,data],j)=>`<g stroke="${colors[j]}" fill="none"><polyline opacity="${pointsOnly?0:1}" points="${data.map(([x,y])=>X(x)+","+Y(y)).join(" ")}" stroke-dasharray="${["0","6 4","2 4"][j]}" stroke-width="2.7"/>
     ${data.map(([x,y])=>`<path transform="translate(${X(x)} ${Y(y)})" d="${["M-4,0a4,4 0 1,0 8,0a4,4 0 1,0 -8,0","M0 -5L5 0 0 5 -5 0Z","M0 -5L5 4H-5Z"][j]}" fill="${colors[j]}"><title>${esc(name)} · ${x} / ${F(y)}</title></path>`).join("")}</g>`).join("")}</svg>`;
 }
 const metric=(k,v)=>`<div><small>${k}</small><strong>${v}</strong></div>`;
 const empty=()=>`<section><h2>${t("尚无计算结果","No results yet")}</h2><p>${esc(active.error||t("选择模型，确认假设后运行实验。","Choose a model, review hypotheses and run the batch."))}</p></section>`;
 const notation=()=>t("全部为合成数值实验。误差与解析基准比较，不代表现场预测精度。","Synthetic experiments. Errors refer to the analytic benchmark, not field accuracy.");
 function results(){
   if(spec(active))return suiteResults(active);
   if(!active.rows)return empty();
   const {rows,stats:s,p}=active,b=rows[0].result,u=units(p)[2],d=s.distribution;
   const scan=rows.filter(r=>r.group==="scan"&&r.id.startsWith("B"));
   const compare=(g,k)=>table([g,"Y · "+u,"|Δ|",t("阶数","Order")],rows.filter(r=>r.group===g).map((r,j)=>[r.id,F(r.result?.y),F(r.result?.[k]),F(s[g][j])]));
   return `<section><div class="ar-head"><h2>${title(p.domain)}</h2>${pill(p.method+" · "+rows.length+" "+t("项","trials"))}</div>
    <div class="ar-metrics">${metric("Y · "+u,F(b?.y))}${metric(t("解析值","Analytic"),F(b?.exact))}${metric(t("绝对误差","Absolute error"),F(b?.error))}${metric("ε max",F(s.peak))}</div>
    ${b?`<h3>${t("终态剖面","Final profile")} · <span class="ar-blue">━ ${p.method}</span>　<span class="ar-teal">┄ ${t("解析","Exact")}</span></h3>${plot([["Numeric",b.profile.map(a=>a.slice(0,2))],["Exact",b.profile.map(a=>[a[0],a[2]])]],"x / m","u / "+u)}`:`<p class="ar-bad">${esc(rows[0].error)}</p>`}
    <p>${notation()}</p></section>
    <section><h2>${t("参数响应与不确定性","Response and uncertainty")}</h2>
    ${scan.every(r=>r.result)?plot([["B",scan.map(r=>[r.p.B,r.result.y])]],"B / "+units(p)[0],"Y / "+u):"—"}
    <p>Monte Carlo · 2 × ${p.samples} · P05 / P95 = ${F(d?.p05)} / ${F(d?.p95)} ${u}</p>
    ${table([t("参数","Input"),t("局部弹性","Elasticity"),t("总效应 ST","Total effect ST")],K.variables.map((k,i)=>[k,F(s.sensitivity[i]),F(s.global?.[i])]))}</section>
    <section><h2>${t("收敛性","Refinement")}</h2><p>CN · ${t("连续解","Continuum")}</p>${compare("grid","error")}<p>BE · ${t("半离散解","Semi-discrete")}</p>${compare("time","timeError")}</section>
    <section class="ar-detail"><div class="ar-head"><h2>${t("实验明细","Trials")}</h2><select id="ar-group">${Object.entries(groupNames()).map(([v,n])=>opt(v,n,group)).join("")}</select></div>
    ${table(["ID","B","S","L","r","Y / "+u,"|Δ|","ε","Log"],rows.filter(r=>group==="errors"?r.error:r.group===group).map(r=>[r.id,...[r.p.B,r.p.S,r.p.L,r.result?.r,r.result?.y,r.result?.error,r.result?.peak].map(F),r.error||"✓"]))}</section>`;
 }
 function review(){
   if(spec(active))return suiteReview(active);
   if(!active.rows)return empty();
   const {stats:s,rows}=active,b=rows[0].result,{reviews}=(active.protocol?.[en?'en':'zh']||N.content(active,en)),heat=active.p.domain==="heat";
   return `<section><h2>${t("证伪记录","Falsification log")}</h2>
    <div class="ar-metrics">${metric(t("常规失败","Failed"),s.failed)}${metric(t("拦截反例","Rejected"),s.rejected+" / 3")}${metric(t("外推提示","Range flags"),s.extra)}</div>
    <p>${heat?t("能量收支 · 质量方程未求解","Energy budget · mass not modeled"):t("质量收支 · 能量方程未求解","Mass budget · energy not modeled")} (${heat?"J/m²":"kg/m²"})</p>
    <p>ΔM = ${F(b?.stored)}　∫ Jout dt = ${F(b?.out)}　εmax = ${F(b?.peak)}</p>
    ${table(["ID",t("类别","Type"),t("错误信息","Error")],rows.filter(r=>r.error||r.challenge).map(r=>[r.id,r.challenge?t("预设反例","Guard"):r.group,r.error||t("未拦截","Not rejected")]))}</section>
    <section><h2>${t("五视角独立规则审查","Five independent review rules")}</h2>
    ${reviews.map(([name,metric,note])=>`<article><h3>${name}</h3><code>${metric}</code><p>${note}</p></article>`).join("")}</section>`;
 }
 function network(){
   const node=N.network[link];
   return `<section><h2>${t("跨学科数学结构","Shared mathematical structures")}</h2><div class="ar-net">${N.network.map((a,i)=>button("node"+i,a[+en],link===i?"chosen":"")).join("")}</div>
    <article><h3>${node[+en]}</h3><code>${node[2]}</code><p>${node[3+ +en]}</p><a href="${node[5]}">${t("关联实验","Related lab")} ↗</a></article></section>`;
 }

 const ids=["group","id","challenge",...keys,"method","D","Fo","r","y","exact","error_abs","timeError","peak","stored","out","extrapolation","failure"];
 function csv(r){
   const quote=x=>'"'+String(x??"").replaceAll('"','""')+'"';
   const header=["revision","run_id","domain","unit",...ids];
   const a=(r.rows||[{group:"batch",p:r.p,error:r.error}]).map(v=>{
     const row={...v.p,...v.result,group:v.group,id:v.id,challenge:v.challenge,error_abs:v.result?.error,failure:v.error};
     return [r.revision,r.id,r.p.domain,units(r.p)[2],...ids.map(k=>row[k])];
   });
   return [header,...a].map(row=>row.map(quote).join(",")).join("\r\n");
 }
 function markdown(r){
   const {hypotheses,methods,reviews,unit}=r.protocol?.[en?"en":"zh"]||N.content(r,en);
   const u=units(r.p);
   const txt=["# Subtervium · "+t("科研记录","Research record")+" · "+title(r.p.domain),notation(),"B ["+u[0]+"] · S ["+u[1]+"] · L [m] · t [s] · A, left, right ["+u[2]+"]",r.date+" · "+r.id,"SHA-256 "+r.revision,
     "> "+r.question.replace(/[<>[\]!*`_\\]/g,c=>"\\"+c).replace(/\n/g,"\n> "),
     "~~~json\n"+JSON.stringify(r.p,null,2)+"\n~~~",...methods,
     ...hypotheses.flatMap(h=>["## "+h.id+" "+h.claim,"**"+h.verdict+"** "+h.basis+" · "+h.x+" → "+h.y,h.condition,h.design,t("反例","Challenge")+" · "+h.counter])];
   if(r.error)txt.push("## ERROR",r.error);
   if(r.rows){
     const s=r.stats;
     txt.push("## "+tabs().results,"Y / "+unit+" · "+t("误差均为绝对误差","Errors are absolute"),"~~~json\n"+JSON.stringify(s,null,2)+"\n~~~");
     const scan=r.rows.filter(x=>x.group==="scan"&&x.id.startsWith("B"));
     if(scan.every(x=>x.result)){
       const max=Math.max(...scan.map(x=>x.result.y))||1;
       txt.push("~~~text\nB                 Y / "+unit+"\n"+scan.map(x=>F(x.p.B).padEnd(16)+" "+F(x.result.y).padEnd(12)+" "+"█".repeat(Math.round(32*x.result.y/max))).join("\n")+"\n~~~");
     }
     txt.push(["|trial|Y|error|closure|log|","|---|---:|---:|---:|---|",...r.rows.filter(v=>v.error||!["mc","hybrid"].includes(v.group)).map(v=>"|"+[v.group+"/"+v.id,F(v.result?.y),F(v.result?.error),F(v.result?.peak),v.error||""].join("|")+"|")].join("\n"));
     txt.push(...reviews.flatMap(([name,m,n])=>["### "+name,m,n]));
   }
   txt.push("## "+t("参考资料","References"),...N.refs.map(([a,b])=>"["+a+"]("+b+")"));
   return txt.join("\n\n");
 }
 function notebook(r){
   // Embed data, never executable user text. Validate successful trials with the discrete eigenmode.
   const rows=(r.rows||[]).map(v=>[v.p,v.result?.y??null,v.error??null]);
   const line="trials = json.loads("+JSON.stringify(JSON.stringify(rows))+")";
   const code=`import math, json
${line}
checked = 0
for p, y, error in trials:
    if error is not None:
        print("Recorded rejection:", error)
        continue
    n, m = p["n"], p["m"]
    theta = {"BE":1, "CN":0.5, "FE":0}[p["method"]]
    r = p["B"] * p["t"] / (p["S"] * p["L"]**2) * n**2 / m
    z = 4*r*math.sin(math.pi/(2*n))**2
    predicted = p["A"]*((1-(1-theta)*z)/(1+theta*z))**m
    assert math.isclose(y, predicted, rel_tol=1e-7, abs_tol=1e-9*max(1,p["A"])), (y,predicted)
    checked += 1
print("Verified trials:", checked)`;
   return JSON.stringify({nbformat:4,nbformat_minor:5,metadata:{kernelspec:{name:"python3",display_name:"Python 3",language:"python"}},
     cells:[{id:"record",cell_type:"markdown",metadata:{},source:markdown(r)},{id:"recheck",cell_type:"code",metadata:{},outputs:[],execution_count:null,source:code}]},null,2);
 }
 let incoming=null;
 function auditPanel(r){
   const a=r.audit;
   if(!a)return "";
   const label={
    failed:t("复算失败","Recalculation failed"),different:t("检测到差异","Differences found"),
    partial:t("复现了失败记录","Failures reproduced"),verified:t("数值与判据一致","Numerical outputs and tests match"),
    version:t("数值相符，版本不同","Numbers match across different versions")
   }[a.state];
   return `<section class="ar-audit"><h3>${t("独立复算","Replay audit")} · ${label}</h3>
    <p>${esc(a.revision.slice(0,12))} → ${esc(r.revision.slice(0,12))} · ${a.n} ${t("项试验","trials")} · ${a.compared} ${t("个数值","numbers")} · ${a.mismatches} ${t("处差异","differences")}</p>
    ${a.examples.length?table([t("位置（从 0 起）","Path (zero-based)"),t("文件值","File"),t("复算值","Recomputed")],a.examples):""}
    <small>${t("最多展示 8 处。按容差比较数值与判据，不认证文件来源。","Up to 8 differences. Tolerance checks cover results and verdicts, not file provenance.")}</small></section>`;
 }
 function uploadPanel(){
   return `<article class="ar-import"><div class="ar-head"><b>${t("从文件独立复算","Replay a file")}</b>${button("loadJSON",t("选择 JSON","Choose JSON"))}</div>
    <input id="ar-import" type="file" accept=".json,application/json" hidden>
    <p>${t("仅从完整实验记录提取参数，重新求解并检查输出。原记录保留。","Use a complete study export. Only its inputs are replayed. Original records are preserved.")}</p>
    ${incoming?`<p>${esc(title(incoming.draft.p.domain))} · ${incoming.source.rows.length} ${t("项","trials")} · ${incoming.source.revision===version?t("同版本","Same version"):t("版本不同，按当前代码重算","Version differs. Current code will be used.")}</p>
     <p>${esc(incoming.draft.question)}</p>
     ${button("verify",t("重新计算并核对","Recompute and verify"),"chosen")} ${button("discard",t("取消","Cancel"))}`:""}
    <p id="ar-file-status" role="alert"></p></article>`;
 }
 async function importJSON(file){
   if(!file||busy)return;
   incoming=null;
   try{
     if(file.size>16000000)throw Error("16 MB");
     const source=JSON.parse((await file.text()).replace(/^\uFEFF/,""));
     const draft=ResearchVerify.inputs(source,K,Suite);
     if(busy||tab!=="archive")return;
     incoming={source,draft};content();
   }catch(e){
     if(tab==="archive"&&!busy){
       content();$("file-status").textContent=t("无法载入该记录。","Unable to load record. ")+e.message;
     }
   }
 }
 function archive(){
   return `<section><div class="ar-head"><h2>${t("研究记录","Records")}</h2>${pill(t("仅本机","Local only"))}</div>
    <p>${esc(storageMessage||t("完成或失败的实验均保存在此浏览器。清除站点数据前请导出。","Completed and failed runs stay in this browser. Export before clearing site data."))}</p>
    ${uploadPanel()}
    ${active.id?`<article><b>${esc(active.question)}</b><p>${active.date} · ${active.revision.slice(0,12)} · ${active.rows?.length||0} ${t("项","trials")}</p>
    <div class="ar-head">${["Markdown","PDF","CSV","Jupyter","JSON"].map(x=>button(x,x+" ↓")).join("")}${button("rerun",t("按原参数复算","Replay inputs"))}</div>
    <p>${spec(active)?t("PDF 使用浏览器打印。Notebook 根据完整批次的逐行结果复核假设判定，完整复算请用原参数运行。","Print to PDF. Notebook checks verdicts from complete recorded rows. Replay inputs for a full solve."):t("PDF 使用浏览器打印。Notebook 用独立特征模态公式复核已完成试验。","Choose Save as PDF in print. Notebook verifies completed trials via an independent eigenmode calculation.")}</p></article>`:""}
    ${history.map((r,i)=>`<article class="ar-record">${button("open"+i,title(r.p.domain)+" · "+r.date.slice(0,19).replace("T"," "),r.id===active.id?"chosen":"")} ${pill(r.error?"ERROR":r.stats.failed+" "+t("失败","failed"),r.error||r.stats.failed?"ar-bad":"")}<p>${esc(r.question)} · seed ${r.p.seed??"—"} · ${r.revision.slice(0,10)}</p></article>`).join("")||"—"}</section>`;
 }
 function render(){
   const p=active.p;
   root.innerHTML=`<div class="ar-shell"><div class="ar-head ar-top"><span>SUBTERVIUM　 /　 RESEARCH　 <b>02</b></span><div>${button("lang",en?"中文":"English")} ${button("archive",t("本地记录","Records")+" · "+history.length)}</div></div>
    <div class="ar-presets" role="group" aria-label="${t("研究方向","Study")}">${domainList.map((k,i)=>button("pick-"+k,"0"+(i+1)+"　"+l(shortNames[k]),p.domain===k?"chosen":"")).join("")}</div>
    <div class="ar-layout"><aside><h2>${t("研究问题","Research question")}</h2>
    <textarea id="ar-question" aria-label="${t("研究问题","Question")}" maxlength="500" rows="3">${esc(active.question)}</textarea>
    <div class="ar-head">${button("suggest",t("生成假设","Propose hypotheses"),"chosen")}${button("example",t("重置","Reset"))}</div>
    <label>${t("物理模型","Model")}<select id="ar-domain">${domainList.map(v=>opt(v,title(v),p.domain)).join("")}</select></label>
    ${spec(active)?"":`<label>${t("数值格式","Scheme")}<select id="ar-method">${["BE","CN","FE"].map(v=>opt(v,({BE:"BE · Backward Euler",CN:"CN · Crank–Nicolson",FE:"FE · Forward Euler"})[v],p.method)).join("")}</select></label>`}\n    <details class="ar-params" ${root.clientWidth>805||!active.id&&tab==="plan"?"open":""}><summary>${t("实验参数","Experiment setup")} · ${spec(active)?spec(active).fields.length:"n "+p.n+" / m "+p.m}</summary><div class="ar-fields">${prepareFields(p)}</div></details>
    <button class="ar-primary" data-ar="run">▶　${t("运行实验","Run batch")}</button>
    <small>${t("合成实验 · 本地计算","Synthetic · local computation")} · ${version.slice(0,8)}</small></aside>
    <div class="ar-body"><nav>${Object.entries(tabs()).map(([k,v])=>button(k,v,tab===k?"chosen":"")).join("")}</nav>
    <div id="ar-status" role="status">${esc(active.error||storageMessage||"")}</div><div id="ar-content"></div></div></div></div>`;
   const picked=root.querySelector(".ar-presets .chosen");
   if(picked)picked.parentElement.scrollLeft=picked.offsetLeft-picked.parentElement.offsetLeft-8;
   content();
 }
 function content(){
   $("content").innerHTML=auditPanel(active)+({plan,results,review,network,archive})[tab]()+`<section class="ar-refs"><h3>${t("参考资料","References")}</h3>${refs(active).map(([a,b])=>`<a href="${esc(b)}" target="_blank" rel="noopener">${esc(l(a))} ↗</a>`).join("")}</section>`;
 }
 function dirty(){
   if(busy)return;
   active=read();
   if(["results","review","archive"].includes(tab)){
     tab="plan";root.querySelectorAll("nav button").forEach(e=>e.classList.toggle("chosen",e.dataset.ar==="plan"));
   }
   $("status").textContent=t("草稿已修改。检查假设后重新运行。","Draft changed. Review and rerun.");
   if(tab==="plan")content();
 }
 async function run(verification=null){
   if(busy)return;
   const draft=verification?.draft||read(),date=new Date().toISOString();
   const rec={...draft,revision:version,spec:Suite.models[draft.p.domain],id:date+"-"+crypto.getRandomValues(new Uint32Array(1))[0],date};
   busy=true;root.querySelectorAll("button,input,textarea,select").forEach(e=>e.disabled=true);
   $("status").textContent=t("正在准备实验…","Preparing batch…");
   try{
     if(!rec.question)throw Error(t("请填写研究问题","Enter a question"));
     if(rec.spec)for(const [key,,unit,,low,high,int] of rec.spec.fields){
       const v=rec.p[key];
       if(!Number.isFinite(v)||v<low||v>high||(int&&!Number.isInteger(v)))throw Error(key+" ∈ ["+low+", "+high+"] "+unit+(int?" · ℤ":""));
     }
     const {source,payload}=await Suite.prepare(rec.p);
     const data=await new Promise((resolve,reject)=>{
       const url=URL.createObjectURL(new Blob([source],{type:"text/javascript"}));
       try{worker=new Worker(url)}finally{URL.revokeObjectURL(url)}
       worker.onerror=e=>reject(Error(e.message||"Worker error"));
       worker.onmessage=({data:d})=>{
         if(d.error)reject(Error(d.error));
         else if(d.result)resolve(d.result);
         else if(Number.isFinite(d.done)&&d.total>0)$("status").innerHTML=`<progress value="${d.done}" max="${d.total}"></progress> ${d.done} / ${d.total}`;
       };
       worker.postMessage(payload);
     });
     Object.assign(rec,rec.spec?Suite.normalize(rec,data):data);
   }catch(e){rec.error=String(e.message)}
   finally{worker?.terminate();worker=null}
   rec.guidance=Suite.classify(rec.question);
   const recordNotes=rec.spec?Suite.protocol:N.content;
   rec.protocol={zh:recordNotes(rec,false),en:recordNotes(rec,true)};
   if(verification)rec.audit=ResearchVerify.audit(rec,verification.source);
   active=rec;history.unshift(rec);
   try{await transaction("readwrite",s=>s.add(rec))}
   catch(e){storageMessage=t("自动保存失败，请立即导出。","Save failed. Export now. ")+String(e)}
   tab=rec.error?"archive":rec.stats.failed?"review":"results";busy=false;group="method";render();
   if(root.clientWidth<=805)root.querySelector(".ar-body").scrollIntoView({block:"start"});
 }
 function paper(r){
   if(r.spec)return suitePaper(r);
   const {hypotheses,methods}=r.protocol[en?"en":"zh"],u=units(r.p);
   const pairs=[["B",u[0]],["S",u[1]],["L","m"],["t","s"],["A",u[2]],["left",u[2]],["right",u[2]],...["n","m","method","samples","spread","seed"].map(k=>[k,""])];
   const summary=pairs.map(([k,v])=>k+" = "+r.p[k]+" "+v).join("　·　");
   return `<h1>Subtervium · ${title(r.p.domain)}</h1><p>${r.date} · SHA-256 ${r.revision}</p>
   <h2>${esc(r.question)}</h2><p>${notation()}</p><p>${esc(summary)}</p>
   ${methods.map(m=>`<p>${m}</p>`).join("")}
   ${hypotheses.map(h=>`<article><h3>${h.id} · ${h.claim}　${h.verdict}</h3><p>${h.basis}　·　${h.x} → ${h.y}</p><p>${h.design}　${t("反例","Challenge")} · ${h.counter}</p></article>`).join("")}
   ${r.error?`<p>${esc(r.error)}</p>`:`<div class="ar-paper-results">${results()}${review()}</div>`}
   <h2>${t("参考资料","References")}</h2>${N.refs.map(([a,b])=>`<p>${a}<br>${b}</p>`).join("")}`;
 }
 function download(op){
   if(op==="PDF"){
     const print=document.createElement("div");print.id="ar-print";
     print.innerHTML=auditPanel(active)+paper(active);
     document.body.append(print);try{window.print()}finally{print.remove()}return;
   }
   const [ext,data]=({Markdown:["md",markdown],CSV:["csv",csv],Jupyter:["ipynb",notebook],JSON:["json",r=>JSON.stringify(r,null,2)]})[op];
   const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([active.spec&&op!=="JSON"?Suite[{CSV:"csv",Markdown:"markdown",Jupyter:"notebook"}[op]](active,en):data(active)],{type:"text/plain;charset=utf-8"}));
   a.download="research-"+active.id.replaceAll(":","-")+"."+ext;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
 }
 root.addEventListener("input",e=>{if(e.target.matches("input[type=number],textarea"))dirty()});
 root.addEventListener("change",e=>{
   if(e.target===$("import"))return importJSON(e.target.files[0]);
   if(e.target===$("baseline")){baseline=e.target.value;content();return}
   if(e.target===$("trace")){chartKey=e.target.value;content();return}
   if(e.target===$("group")){group=e.target.value;content();return}
   if(e.target===$("domain")){active=blank(e.target.value);tab="plan";render()}
   if(e.target===$("method"))dirty();
 });
 root.addEventListener("click",e=>{
   const op=e.target.closest("[data-ar]")?.dataset.ar;if(!op||busy)return;
   if(op==="loadJSON")return $("import").click();
   if(op==="verify"&&incoming){const batch=incoming;incoming=null;return run(batch)}
   if(op==="discard"){incoming=null;content();return}
   if(op.startsWith("pick-")){
     const domain=op.slice(5);if(domain===active.p.domain)return;
     active=blank(domain);chartKey=baseline="";tab="plan";
   }
   else if(op==="lang")en=!en;
   else if(Object.hasOwn(tabs(),op))tab=op;
   else if(op.startsWith("node"))link=+op.slice(4);
   else if(op.startsWith("open")){active=history[+op.slice(4)];tab="archive"}
   else if(op==="run"||op==="rerun")return run();
   else if(op==="example"){active=blank($("domain").value);tab="plan"}
   else if(op==="suggest"){
     const draft=read(),domain=Suite.classify(draft.question).domain;
     active=domain&&domain!==draft.p.domain?blank(domain,draft.question):draft;tab="plan";
   }else if(active.id)return download(op);
   render();
   if(root.clientWidth<=805&&op!=="example"&&op!=="lang")root.querySelector(".ar-body").scrollIntoView({block:"start"});
 });
 init();
})();

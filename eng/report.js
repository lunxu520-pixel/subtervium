"use strict";
(function(){
 const {esc,table,t,fmt}=Phase3Learn,{bi}=EngViews,W=Eng.workspace;
 const tr=x=>globalThis.petroTranslate?.(String(x))??String(x);
 const T=(zh,en)=>tr(t(zh,en)),label=x=>tr(bi(x));
 const mode=p=>p.linked?T("项目联算","Connected"):T("单独实验","Standalone");
 const preview=x=>String(x).length>100?String(x).slice(0,100)+"…":String(x);
 function comparison({p,review,field,title,show,ul},print=false){
   if(!review)return "";
   const {prior,saved,keys,errors}=review;
   const headers=[T("指标","Metric"),T("基准","Baseline"),T("当前","Current"),"Δ"];
   const unit=u=>u?" · "+ul(u):"";
   const value=(x,u,raw)=>typeof x==="string"?(raw?preview(x):label(x)):show(x,u);
   const row=(name,a,b,u,raw=false)=>[name+unit(u),value(a,u,raw),value(b,u,raw),fmt(W.delta(a,b,u,field))];
   const blocks=keys.map(k=>{
     const issue=errors[k]||!p.results[k];
     const diff=W.differences(p,prior,k);
     const metrics=issue?[]:W.compare(p,prior,k);
     const changed=metrics.filter(([,a,b])=>a!==b);
     const rows=diff.map(([type,n,a,b,u])=>row((type==="input"?T("原始输入","Input"):T("计算采用","Effective"))+" · "+label(n),a,b,u,true));
     const scope=keys.length===1?metrics:changed;
     rows.push(...scope.map(([n,a,b,,u])=>row(label(n),a,b,u)));
     if(!rows.length&&!issue)return "";
     const failure=issue?`<p class="issue">${esc(errors[k]||T("当前结果不可用","Current result unavailable"))}</p>`:"";
     const body=failure+(rows.length?table(headers,rows):"");
     const heading=esc(tr(title(k)))+" · "+rows.length;
     return print?`<h3>${heading}</h3>${body}`:`<details ${keys.length===1||issue?"open":""}><summary>${heading}</summary>${body}</details>`;
   }).join("");
   return `<section class="review" id="review"><h2>${T("方案对比","Scenario comparison")} · ${keys.length===1?esc(tr(title(keys[0]))):T("全部模块","All modules")}</h2>
   <p>${T("基准","Baseline")} · ${esc(prior.name)} · ${esc(saved)} · ${mode(prior)} → ${mode(p)}</p>
   <p>${T("基准按保存的输入重算。Δ 为当前值减基准值，按未舍入数值计算。","Baseline recalculated from saved inputs. Δ uses unrounded current minus baseline values.")} ${keys.length>1?T("仅列出有变化的参数、指标和计算异常。","Only changes and calculation errors are listed."):""}</p>
   ${blocks||T("未发现差异","No differences")}</section>`;
 }
 // Serialize only drawing primitives. Never copy live markup, handlers, links or styles.
 function drawing(node){
   if(node.nodeType===3)return esc(node.textContent);
   const name=node.localName;
   if(!/^(svg|g|defs|clipPath|path|circle|ellipse|rect|line|polyline|polygon|title|text|tspan)$/.test(name))return "";
   const attrs=new Map();
   for(const {name:key,value} of node.attributes){
     if(!/^(viewBox|x|y|x1|x2|y1|y2|rx|ry|width|height|r|cx|cy|d|points|fill|stroke|opacity|fill-opacity|stroke-width|stroke-dasharray|font-size|text-anchor|transform|visibility|id|clip-path)$/.test(key))continue;
     if(/url\s*\(/i.test(value)&&!/^url\(#[\w-]+\)$/.test(value))continue;
     attrs.set(key,value);
   }
   for(const k of ["opacity","stroke","stroke-width"]){
     const v=node.style?.getPropertyValue(k);
     if(v&&/^[#a-z0-9., ()%]+$/i.test(v)&&!v.includes("url"))attrs.set(k,v);
   }
   return "<"+name+[...attrs].map(([k,v])=>` ${k}="${esc(v)}"`).join("")+">"+Array.from(node.childNodes,drawing).join("")+"</"+name+">";
 }
 function snapshot(id,title){
   const get=s=>document.querySelector?.(s);
   const cell=get("#ev-cell")?.textContent||"";
   const sample=get("#ev-val")?.textContent||"";
   const dataset=get("#ew-data")?.selectedOptions?.[0]?.textContent||"";
   const figures=[];
   for(const area of ["#ev-visual","#ev-trace","#ew-plots"]){
     for(const svg of get(area)?.querySelectorAll("svg")||[]){
       const legends=svg.parentNode.querySelectorAll('.ds-key button[aria-pressed="true"]');
       const legend=Array.from(legends,el=>`<span style="border-color:${esc(el.style.borderLeftColor)}">${esc(el.textContent.replace(/^● /,""))}</span>`).join("");
       const caption=area==="#ev-visual"?[sample,cell].filter(Boolean).join(" · "):area==="#ev-trace"?get("#ev-trace strong")?.textContent:dataset;
       const scales=Array.from(svg.parentNode.querySelectorAll('.ds-controls button[aria-pressed="true"]'),b=>b.textContent);
       const reference=svg.parentNode.querySelector('.ds-controls input[type=number]')?.valueAsNumber;
       if(Number.isFinite(reference))scales.push("Y ref. = "+reference);
       figures.push(`<figure><figcaption>${esc([caption,...scales].filter(Boolean).join(" · "))}</figcaption>${drawing(svg)}<div>${legend}</div></figure>`);
     }
   }
   return figures.length?`<section id="views"><h2>${esc(tr(title(id)))} · ${T("当前视图","Current view")}</h2><p>${T("保留选定的视角和图表范围。空间示意图不按工程比例绘制。","Selected view and chart ranges. Spatial sketches are not to scale.")}</p>${figures.join("")}</section>`:"";
 }
 const css=`:root{--ink:#132d48;--line:#ccd9e6;--muted:#52657c;--link:#1459ac}
 *{box-sizing:border-box}body{font:15px/1.55 system-ui;color:var(--ink);margin:0 auto;padding:24px;max-width:990px;overflow-wrap:anywhere}
 header{border-top:5px solid #137e84;padding:18px 0;border-bottom:1px solid var(--line)}
 header b{letter-spacing:2px;color:#137278;font-size:13px}h1{margin:6px 0;font-size:30px}h2{font-size:21px;border-bottom:1px solid var(--line);padding-bottom:8px;margin-top:24px}
 h3{font-size:16px;margin:18px 0 6px}p{margin:6px 0;color:var(--muted)}nav{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:8px;padding:10px 0}
 a{color:#1459ac;text-decoration:none}a:hover{text-decoration:underline}.issue{color:#ac3815}
 figure{margin:16px 0;border:1px solid var(--line);padding:12px;border-radius:6px;break-inside:avoid;text-align:center}
 figcaption{font-weight:600;text-align:left}figure span{display:inline-block;border-left:5px solid;margin:4px 10px;padding:0 6px;font-size:13px}
 svg{width:100%;display:block;max-height:395px;font:15px system-ui}
 table{border-collapse:collapse;width:100%;font-size:14px;font-variant-numeric:tabular-nums}
 th,td{text-align:right;border-bottom:1px solid var(--line);padding:7px 10px;max-width:260px}
 th{background:#eef4fa}th:first-child,td:first-child{text-align:left}code{display:block;padding:10px;background:#eef4fa}article{margin-top:40px}
 @media(max-width:580px){body{padding:12px}th,td{padding:5px;font-size:12px}h1{font-size:23px}}
 @page{margin:14mm}@media print{body{font-size:10pt;padding:0}th,td{font-size:9pt;padding:4px 6px}div[style]{overflow:visible!important}article{break-before:page;margin:0}h2,h3{break-after:avoid}tr{break-inside:avoid}a{color:inherit}svg{max-height:82mm}}`;
 function generate(ctx){
   const {p,id,errors,title,ability,provenance,checks,refs,show,ul,ulNative,field}=ctx;
   const metrics=[T("指标","Metric"),T("结果","Result")],diagnostics=[];
   const body=W.ids.map((k,i)=>{
     const a=p.results[k],m=Eng.modules[k];
     const heading=`<article id="m-${k}"><h2>${i+1} / ${esc(tr(title(k)))}</h2>`;
     if(!a)return heading+`<p class="issue">${esc(errors[k]||"—")}</p></article>`;
     const rows=a.metrics.map(([n,x,u])=>{
       const pair=[label(n),typeof x==="string"?label(x):show(x,u)+" "+ul(u)];
       if(/(?:\||^)(?:Balance|.*residual|RMSE)$/i.test(n))diagnostics.push([tr(title(k)),...pair]);
       return pair;
     });
     const inputs=m.fields.map(([key,,,,u,n])=>[label(n)+" · "+key,preview(a.v[key])+" "+ulNative(u),preview(a.effective?.[key]??a.v[key])+" "+ulNative(u)]);
     return heading+`<p>${esc(tr(ability(k)))} · ${esc(tr(provenance(k)))}</p>
      <p>${esc(label(a.note||""))}</p>${table(metrics,rows)}
      <h3>${T("输入与原始单位","Inputs and native units")}</h3>${table([T("参数","Parameter"),T("原始输入","Input"),T("计算采用","Effective")],inputs)}
      <h3>${T("方法与适用范围","Method and scope")}</h3><code>${esc(m.formula)}</code><p>${esc(label(m.scope))}</p>
      <p>${T("回归测试覆盖项","Regression test coverage")} · ${esc(label(checks[k]))}</p><ul>${refs(m.refs)}</ul></article>`;
   }).join("");
   const links=W.ids.map((k,i)=>`<a href="#m-${k}" class="${p.results[k]?"":"issue"}">${i+1} / ${esc(tr(title(k)))} ${p.results[k]?"":"⚠"}</a>`).join("");
   const jump=[[ctx.review,"review",T("方案对比","Scenario comparison")],[diagnostics.length,"diagnostics",T("数值诊断","Numerical diagnostics")],[true,"modules",T("模块索引","Module index")]]
     .filter(([show])=>show).map(([,anchor,text])=>`<a href="#${anchor}">${text} ↓</a>`).join("　");
   const name=esc(p.name),heading=T("工程分析报告","Engineering review");
   return `<!doctype html><html lang="${esc(document.documentElement.lang)}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
   <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'">
   <title>${name} · ${heading}</title><style>${css}</style><body>
   <header><b>SUBTERVIUM / ${heading}</b><h1>${name}</h1>
   ${new Date().toISOString()} · ${mode(p)} · ${field?T("油田单位","Field units"):"SI"} · ${T("已计算模块","Modules calculated")} ${W.ids.filter(k=>p.results[k]).length} / ${W.ids.length}
   <p>${T("仅供教学研究。长输入预览前 100 字，复算请另存项目 JSON。","For study only. Long inputs are limited to 100 characters. Save the project JSON separately to rerun.")}</p>${jump}</header>
   ${Object.entries(errors).map(([k,msg])=>`<p class="issue">${esc(title(k))} · ${esc(msg)}</p>`).join("")}
   ${p.results[id]?snapshot(id,title):""}
   ${comparison(ctx,true)}
   ${diagnostics.length?`<h2 id="diagnostics">${T("数值诊断","Numerical diagnostics")}</h2><p>${T("本次求解的误差与残差，未执行独立验收。","Solver errors and residuals for this run. No independent acceptance test.")}</p>${table([T("专业模块","Module"),...metrics],diagnostics)}`:""}
   <h2 id="modules">${T("模块索引","Module index")}</h2><nav>${links}</nav>${body}</body></html>`;
 }
 globalThis.EngReport={comparison,generate};
})();

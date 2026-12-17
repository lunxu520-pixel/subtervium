"use strict";
// NLOD 2.0 monthly sales snapshot from prepare_sodir.py. All local files have unverified provenance.
(function(){
 const source="https://factpages.sodir.no/en/field/tableview/production/saleable/monthly";
 const licence="https://data.norge.no/nlod/en/2.0";
 const archive={source,licence,credit:"Norwegian Offshore Directorate · FactPages · NLOD 2.0",
   originalCSV_SHA256:"fb9677fb5bd6bb70067e545bec0063d7e82b47163e8b3eaa35a176f15c3735b8",
   conversion:"prfPrdOilNetMillSm3 × 10⁶ → Sm³, signed",ids:{GRANE:1035937,OSEBERG:43625,STATFJORD:43658}};
 const maxBytes=16*1024*1024;
 function monthIndex(s){
   if(typeof s!=="string"||!/^(19|20|21)\d\d-(0[1-9]|1[0-2])$/.test(s))throw RangeError("YYYY-MM [1900–2199]");
   return +s.slice(0,4)*12+(+s.slice(5))-1;
 }
 function monthKey(m){return Math.floor(m/12)+"-"+String(1+m%12).padStart(2,"0")}
 function days(m){return new Date(Date.UTC(Math.floor(m/12),m%12+1,0)).getUTCDate()}
 function snapshot(raw){
   const data=new Map();
   for(const k of Object.keys(archive.ids)){
     if(!Array.isArray(raw?.[k])||raw[k].length!==120||!raw[k].every(Number.isSafeInteger))throw Error("geo/sodir.js · "+k);
     data.set(k,new Map(raw[k].map((v,j)=>[2015*12+j,v])));
   }
   return data;
 }
 // Commas and double quotes are supported. Reject multi-line cells, embedded controls and malformed rows.
 function parseLine(line,row){
   const fields=[];
   let i=0;
   do{
     let cell="";
     if(line[i]==='"'){
       i++;
       while(i<line.length){
         if(line[i]!=='"'){cell+=line[i++];continue}
         if(line[i+1]==='"'){cell+='"';i+=2;continue}
         break;
       }
       if(line[i++]!=='"'||(i<line.length&&line[i]!==","))throw Error("#"+row+" · CSV \"");
     }else{
       const start=i;
       while(i<line.length&&line[i]!==","){
         if(line[i]==='"')throw Error("#"+row+" · CSV \"");
         i++;
       }
       cell=line.slice(start,i);
     }
     fields.push(cell.trim());
     if(fields.length>64)throw RangeError("#"+row+" · CSV >64");
   }while(++i<=line.length);
   return fields;
 }
 function parse(text){
   if(typeof text!=="string"||text.length>maxBytes)throw RangeError("CSV ≤ 16 MiB");
   const lines=text.replace(/^\uFEFF/,"").split(/\r\n?|\n/);
   if(lines.length>150002)throw RangeError("CSV ≤ 150000");
   const headers=parseLine(lines[0],1);
   const raw=headers.includes("prfPrdOilNetMillSm3");
   const cols=(raw?["prfInformationCarrier","prfYear","prfMonth","prfPrdOilNetMillSm3"]:["field","month","oil_sm3"]).map(c=>headers.indexOf(c));
   if(cols.includes(-1)||new Set(headers).size!==headers.length)throw Error("CSV · field,month,oil_sm3 / FactPages");
   const data=new Map();
   for(let j=1;j<lines.length;j++){
     if(!lines[j].trim())continue;
     const row=parseLine(lines[j],j+1),loc="#"+(j+1)+" · ";
     if(row.length!==headers.length)throw Error(loc+"CSV");
     const [field,y,m,v]=cols.map(i=>row[i]);
     if(!field||field.length>96||/^[=+\-@]|[\x00-\x1f<>]/.test(field))throw Error(loc+"field");
     const s=raw?y+"-"+m.padStart(2,"0"):y;
     let t;
     try{t=monthIndex(s)}catch(e){throw Error(loc+e.message)}
     const value=raw?v:m;
     if(value&&!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(value))throw Error(loc+"oil_sm3");
     const volume=value===""?null:Number(value)*(raw?1e6:1);
     if(volume!==null&&(!Number.isFinite(volume)||Math.abs(volume)>1e12))throw Error(loc+"|Sm³| ≤ 10¹²");
     if(!data.has(field))data.set(field,new Map());
     const series=data.get(field);
     if(series.has(t))throw Error(loc+"duplicate · "+s);
     const nearest=Math.round(volume);
     series.set(t,raw&&volume!==null&&Math.abs(volume-nearest)<1e-8?nearest:volume);
   }
   if(!data.size||data.size>2000)throw Error("CSV · 1–2000 fields");
   return data;
 }
 function limits(series){
   let lo=Infinity,hi=-Infinity;
   for(const m of series.keys()){lo=Math.min(lo,m);hi=Math.max(hi,m)}
   return [monthKey(lo),monthKey(hi)];
 }
 function windowStats(series,from,to,ref){
   const a=monthIndex(from),b=monthIndex(to);
   if(b<a)throw Error("Start ≤ End");
   const rows=[];
   let total=0,observedDays=0,negative=0,zero=0,missing=0,overlap=0,revised=0;
   for(let m=a;m<=b;m++){
     const oil=series.get(m)??null,n=days(m),month=monthKey(m);
     const delta=oil!==null&&ref?.has(m)?oil-ref.get(m):null;
     if(delta!==null){overlap++;if(delta!==0)revised++}
     if(oil===null)missing++;
     else {observedDays+=n;total+=oil;negative+=+(oil<0);zero+=+(oil===0)}
     rows.push({month,oil,days:n,rate:oil===null?null:oil/n,delta});
   }
   return {from,to,rows,observedDays,negative,zero,missing,overlap,revised,total:observedDays?total:null,mean:observedDays?total/observedDays:null};
 }
 function csv(field,summary,local){
   const q=s=>'"'+String(s??"").replaceAll('"','""')+'"';
   const meta=local?["local-unverified","",""]: [archive.credit+" / Subtervium: subset, Sm3 conversion and calendar-day averages",source,licence];
   return [["field","month","oil_sm3","calendar_days","sm3_day","origin","source","licence"],
     ...summary.rows.map(r=>[field,r.month,r.oil,r.days,r.rate,...meta])].map(a=>a.map(q).join(",")).join("\r\n");
 }
 if(typeof module!=="undefined"&&module.exports){module.exports={parse,snapshot,limits,windowStats,csv,archive};return}
 const root=document.getElementById("svr-data");
 if(!root)return;
 const idx=["zh","en","ja","fr"].indexOf(document.documentElement.lang.slice(0,2));
 const t=s=>s.split("|")[idx]||s.split("|")[1];
 const get=k=>root.querySelector("#sd-"+k);
 const localText=t("本机导入 · 来源未核验|Local file · unverified|ローカル・出典未確認|Import local · non vérifié");
 const publicText=t("公开月报 · 离线快照|Public records · offline snapshot|公開月報・保存版|Relevés publics · copie hors ligne");
 const oil=t("净油量|Net oil|原油純量|Pétrole net"),rate=t("日均|Daily mean|日平均|Moyenne journalière");
 const missing=t("缺测|Missing|欠測|Manquant"),negative=t("负值|Negative|負値|Négatif");
 const month=t("月份|Month|月|Mois");
 const nf=new Intl.NumberFormat(document.documentElement.lang,{maximumFractionDigits:3});
 const fmt=v=>v==null?"—":v!==0&&Math.abs(v)<.001?v.toExponential(2):nf.format(v);
 root.innerHTML=`<div class="svr-row"><h2>${t("月度产量档案|Monthly production archive|月別生産データ|Archives de production mensuelle")}</h2><span id="sd-tag"></span></div>
 <p id="sd-origin" class="svr-note"></p>
 <div class="svr-row">
   <label>${t("油田|Field|油田|Gisement")}<select id="sd-field"></select></label>
   <label>${t("起始月|From|開始月|Début")}<select id="sd-from"></select></label>
   <label>${t("结束月|Through|終了月|Fin")}<select id="sd-to"></select></label>
   <label>${t("指标|Metric|指標|Mesure")}<select id="sd-measure"><option value="oil">${oil} · Sm³</option><option value="rate">${rate} · Sm³/d</option></select></label>
   <button id="sd-reset" type="button">${t("完整时段|Full period|全期間|Toute la période")}</button>
 </div>
 <p role="alert" id="sd-error"></p>
 <div id="sd-output"><div id="sd-stats"></div><div id="sd-chart"></div>
 <div id="sd-read" aria-live="polite"></div><input id="sd-scrub" type="range" min="0" value="0" aria-label="${month}">
 <p id="sd-quality" class="svr-note"></p>
 <details><summary>${t("查看月表与质量标记|Monthly table & flags|月別一覧と品質|Table mensuelle et contrôles")}</summary>
 <div class="svr-scroll" id="sd-table"></div></details></div>
 <div class="svr-row"><button id="sd-save" type="button" class="svr-primary">CSV ↓</button>
 <button type="button" id="sd-import">${t("导入 CSV|Import CSV|CSV 読込|Importer CSV")}</button>
 <input type="file" accept=".csv,text/csv" id="sd-file" hidden>
 <button type="button" id="sd-snapshot">${t("恢复公开快照|Restore snapshot|公開版に戻す|Restaurer la copie")}</button>
 <a href="${source}" target="_blank" rel="noopener">FactPages ↗</a><a href="${new URL("data-credits.txt",document.currentScript.src)}" target="_blank" rel="noopener">${t("数据署名|Data credits|出典|Crédits")} · NLOD ↗</a></div>
 <details id="sd-guide"><summary>${t("数据出处、导入与计算口径|Source, import and methods|出典・読込・計算法|Source, import et méthode")}</summary>
 <p>FactPages · NLOD 2.0 · <a href="${licence}" target="_blank" rel="noopener">${t("许可|Licence|ライセンス|Licence")} ↗</a> · <a href="https://www.sodir.no/en/facts/data-and-analyses/open-data/" target="_blank" rel="noopener">Open data ↗</a></p>
 <p>${t("快照为油田月度净油销售量。取 FactPages 全量 CSV 中三个油田的 2015–2024 年记录。本站未实时同步，原表可能修订。|Snapshot of monthly net saleable oil for three fields, 2015–2024. The source may be revised. No live feed.|3油田の2015–2024年月間販売可能原油純量。保存版であり、原表が改訂される場合があります。|Volumes mensuels nets commercialisables de trois gisements, 2015–2024. Copie hors ligne, révisions possibles.")}</p>
 <p>${archive.conversion} · <code>SHA-256 · CSV: ${archive.originalCSV_SHA256}</code></p>
 <p>${t("从上方 FactPages 下载完整英文月表 CSV 后直接导入，或使用以下列名。支持 UTF-8 逗号分隔，≤16 MiB。数据只在当前页面处理，不上传。|Import the full English monthly CSV from FactPages or use these headers. UTF-8, comma-separated, ≤16 MiB. Files stay in this page, with no uploads.|FactPagesの英語版月次CSVか下記ヘッダーを使用。UTF-8、カンマ区切り、16 MiB以下。ページ内のみで処理。|Importez le CSV mensuel anglais de FactPages ou utilisez ces colonnes. UTF-8, virgules, ≤16 Mio. Traitement local sans envoi.")}</p>
 <code>field,month,oil_sm3　·　YYYY-MM　·　Sm³</code>
 <p>${t("日均等于有效月总净量除以这些月的日历天数。缺月与空值不补零，零值与负净量保留。重复月份拒收。|Mean rate equals signed total divided by observed calendar days. Gaps and blanks are excluded. Zeros and negatives remain. Duplicate months are rejected.|有効月の純量を対象暦日数で除算。欠測は除外、ゼロ・負値は保持。重複月は拒否。|Débit moyen calculé sur les jours calendaires observés. Lacunes exclues, zéros et valeurs négatives conservés, doublons refusés.")}</p>
 </details>`;
 const original=snapshot(globalThis.GeoLab.production);
 let data=original,summary=null,fileName="",generation=0;
 const local=()=>data!==original;
 function setSource(d,file=""){
   data=d;fileName=file;
   get("field").replaceChildren(...Array.from(d.keys()).sort().map(k=>new Option(k,k)));
   const tag=get("tag");
   tag.textContent=local()?localText:publicText;tag.dataset.local=String(local());
   get("snapshot").disabled=!local();setPeriod();
 }
 function setPeriod(){
   const field=get("field").value,series=data.get(field);
   const [start,end]=limits(series),first=monthIndex(start),len=monthIndex(end)-first+1;
   for(const k of ["from","to"]){
     get(k).replaceChildren(...Array.from({length:len},(_,i)=>new Option(monthKey(first+i))));
     get(k).value=k==="from"?start:end;
   }
   get("origin").textContent=(local()?fileName:"FactPages · NLOD 2.0 · "+archive.ids[field])+" · "+field+" · "+start+" → "+end+" · "+series.size+" "+t("条记录|records|件|relevés");
   redraw();
 }
 const flag=r=>r.oil===null?missing:r.oil<0?negative:r.oil===0?"0":"—";
 function readout(){
   const i=+get("scrub").value,r=summary.rows[i];
   get("read").textContent=`${r.month}　${fmt(r.oil)} Sm³　${fmt(r.rate)} Sm³/d　${flag(r)}`;
   const marker=get("cursor"),column=get("plot").dataset;
   marker.setAttribute("x1",+column.left+i*column.gap);
   marker.setAttribute("x2",+column.left+i*column.gap);
 }
 function plot(){
   const rows=summary.rows,n=rows.length,mode=get("measure").value;
   const width=Math.max(280,get("chart").clientWidth||750),height=202;
   const points=rows.map(r=>r[mode]).filter(v=>v!==null);
   const low=Math.min(...points,0),max=Math.max(...points,0),high=max===low?1:max;
   const tick=x=>Math.abs(x)>=1e6||x!==0&&Math.abs(x)<.01?x.toExponential(1):String(+x.toPrecision(4));
   const left=72,last=width-24,space=(last-left)/n,x=i=>left+(i+.5)*space,y=v=>height-(v-low)/(high-low)*170;
   const unit=mode==="oil"?"Sm³":"Sm³/d";
   const ticks=Array.from({length:5},(_,i)=>low+(high-low)*i/4);
   const paths=rows.map((r,i)=>{
     if(r[mode]===null)return "";
     const previous=rows[i-1]?.[mode],next=rows[i+1]?.[mode];
     const dot=r[mode]<0||n<=36||(previous==null&&next==null);
     return (previous==null?"":`<line x1="${x(i-1)}" y1="${y(previous)}" x2="${x(i)}" y2="${y(r[mode])}" stroke="var(--link)" stroke-width="1.8"/>`)+
       (dot?`<circle cx="${x(i)}" cy="${y(r[mode])}" r="3" fill="${r[mode]<0?"var(--danger)":"var(--link)"}"/>`:"");
   }).join("");
   get("chart").innerHTML=`<svg id="sd-plot" data-gap="${space}" data-left="${x(0)}" width="100%" height="234" viewBox="0 0 ${width} 234" role="img" aria-label="${unit} · ${summary.from} – ${summary.to}">
   <text x="6" y="14">${unit}</text>
   ${ticks.map(v=>`<line x1="${left}" x2="${last}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${left-6}" y="${y(v)+4}" text-anchor="end">${tick(v)}</text>`).join("")}
   <line x1="${left}" x2="${last}" y1="${y(0)}" y2="${y(0)}" stroke="var(--muted)"/>
   ${paths}
   <line id="sd-cursor" y1="30" y2="202" stroke="var(--muted)" stroke-dasharray="4 3"/>
   <text x="${left}" y="225">${summary.from}</text>${n===1?"":`<text x="${last}" y="225" text-anchor="end">${summary.to}</text>`}
   </svg>`;
   const select=e=>{
     const box=get("plot").getBoundingClientRect();
     get("scrub").value=Math.floor(((e.clientX-box.left)*width/box.width-left)/space);
     readout();
   };
   get("plot").onpointermove=select;get("plot").onclick=select;
   readout();
 }
 function redraw(){
   const field=get("field").value;
   get("error").textContent="";get("save").disabled=true;get("output").hidden=true;summary=null;
   if(get("from").value>get("to").value){
     get("error").textContent=t("起始月不能晚于结束月|Start must not exceed end|開始月が終了月を超えています|Début après la fin");return;
   }
   summary=windowStats(data.get(field),get("from").value,get("to").value,local()?original.get(field):null);
   get("save").disabled=false;get("output").hidden=false;
   const {rows,missing:gaps,zero,negative:neg,total,mean,overlap,revised}=summary;
   const metrics=[[t("有效月|Observed months|有効月|Mois observés"),(rows.length-gaps)+" / "+rows.length],[oil+" · Sm³",fmt(total)],[rate+" · Sm³/d",fmt(mean)],[missing+" / 0 / "+negative,gaps+" / "+zero+" / "+neg]];
   get("stats").innerHTML=metrics.map(([label,v])=>`<div>${label}<b>${v}</b></div>`).join("");
   get("scrub").max=rows.length-1;get("scrub").value=rows.length-1;
   const compare=local()?t("同名同月对比，差异数 / 可比数|Same name & month, changed / matched|同名・同月の差異 / 比較数|Même nom et mois, écarts / comparables")+" "+revised+" / "+overlap+" · ":"";
   get("quality").textContent=compare+t("保留带符号净量。缺测处断线，不补零。|Signed values retained. Gaps are not interpolated.|符号を保持。欠測は補間しません。|Volumes signés conservés. Aucune interpolation.");
   get("table").replaceChildren();
   if(get("table").parentElement.open)fillTable();
   plot();
 }
 function fillTable(){
   if(!summary||get("table").childElementCount)return;
   get("table").innerHTML=`<table><thead><tr><th>${month}</th><th>Sm³</th><th>d</th><th>Sm³/d</th><th>QC</th>${local()?"<th>Δ Sm³</th>":""}</tr></thead><tbody>${summary.rows.map(r=>`<tr><td>${r.month}</td><td>${r.oil??"—"}</td><td>${r.days}</td><td>${fmt(r.rate)}</td><td>${flag(r)}</td>${local()?"<td>"+fmt(r.delta)+"</td>":""}</tr>`).join("")}</tbody></table>`;
 }
 get("table").parentElement.ontoggle=fillTable;
 get("scrub").oninput=readout;
 get("measure").onchange=()=>{if(summary)plot()};
 get("field").onchange=get("reset").onclick=setPeriod;
 get("from").onchange=get("to").onchange=redraw;
 get("snapshot").onclick=()=>{generation++;setSource(original)};
 get("import").onclick=()=>{get("file").value="";get("file").click()};
 get("file").onchange=async()=>{
   const file=get("file").files[0];if(!file)return;
   const seq=++generation;
   try{
     if(file.size>maxBytes)throw RangeError("CSV ≤ 16 MiB");
     const text=new TextDecoder("utf-8",{fatal:true}).decode(await file.arrayBuffer());
     if(seq!==generation)return;
     setSource(parse(text),file.name);
   }catch(e){
     if(seq===generation)get("error").textContent=t("未导入，保留当前记录|Import rejected, current data retained|読込不可、現データを保持|Import refusé, données conservées")+" · "+e.message;
   }
 };
 get("save").onclick=()=>{
   const a=document.createElement("a");
   a.href=URL.createObjectURL(new Blob(["\uFEFF"+csv(get("field").value,summary,local())],{type:"text/csv;charset=utf-8"}));
   a.download="Subtervium-"+(local()?"local":"FactPages")+"-"+summary.from+"-"+summary.to+".csv";
   a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);
 };
 setSource(original);
 if(typeof ResizeObserver!=="undefined"){
   let width=0;
   new ResizeObserver(entries=>{
     const w=entries[0].contentRect.width;
     if(w>0&&width!==w&&summary){width=w;plot()}
   }).observe(get("chart"));
 }
})();

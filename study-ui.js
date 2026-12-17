"use strict";
(() => {
  const $=id=>document.getElementById(id);
  const en=!document.documentElement.lang.startsWith("zh"), li=en?1:0, t=(zh,eng)=>en?(globalThis.petroTranslate||String)(eng):zh;
  const U=studyUnits;
  const spec=(globalThis.classicTools||globalThis.marineTools||globalThis.projectTools||globalThis.studyLibrary.tools).find(s=>s.id===document.body.dataset.tool);
  const {inputs,outputs}=spec;
  const getStore=(name,otherwise)=>{try{return JSON.parse(localStorage.getItem("pst:"+name))??otherwise;}catch{return otherwise;}};
  function saveStore(key,v){try{localStorage.setItem("pst:"+key,JSON.stringify(v));return true;}catch{$("status").textContent=t("当前浏览器未提供本地存储。","Local storage is unavailable in this browser.");return false;}}
  const historyKey="history:"+spec.id;
  let field=getStore("units","si")==="field", values={}, result=null, charts=[], activeChart=null, seriesIndex=0, tick=0, timer=null;
  const numbers=new Intl.NumberFormat(en?"en-US":"zh-CN",{maximumSignificantDigits:6});
  const fmt=v=>v===0?"0":numbers.format(v);
  const numberText=v=>String(Number(v.toPrecision(14)));
  const formatted=(v,key)=>fmt(U.display(v,key,field))+" "+U.label(key,field);
  const textNode=(tag,value)=>{const n=document.createElement(tag);n.textContent=value;return n;};
  const defaults=()=>Object.fromEntries(inputs.map(i=>[i[0],i[4]]));
  const pickName=i=>i[1+li];
  const axisName=a=>a[li];
  const check=v=>studyCheck(spec,v,li,field);
  const compare=globalThis.ScenarioComparison?.({spec,check,history:getStore,store:saveStore,U,t,name:pickName,fmt});
  let chartLayers=[];
  const overlayCache=new WeakMap();
  function parameterGroup(i){
    const [k,,,u]=i;
    if(["seed","trials"].includes(k))return t("高级数值设置","Advanced numerical settings");
    if(String(u).startsWith("USD")||["royalty","tax","discount","disc"].includes(k))return t("经济假设","Economic assumptions");
    if(["MPa","kPa","Pa","C","K","day","year"].includes(u))return t("边界与工况","Boundary and operating conditions");
    if(["m","km","mm","m2","km2","m3","deg"].includes(u)||Array.isArray(u)&&["cm³","mm²"].includes(u[0]))return t("几何与体积","Geometry and volume");
    if(["kgm3","mPaS","mD"].includes(u)||["phi","sw","perm","bo"].includes(k))return t("岩石与流体物性","Rock and fluid properties");
    return t("模型与运行参数","Model and operating parameters");
  }
  function makeInputs(){
    $("fields").replaceChildren();
    const groups=new Map();
    for(const i of inputs){
      const [key,,,unit,,min,max,kind,options]=i, label=textNode("label",pickName(i)+" ");
      const u=U.label(unit,field);if(u)label.append(textNode("small","("+u+")"));
      const control=document.createElement(Array.isArray(options)?"select":"input"); control.id="param-"+key;
      if(Array.isArray(options)){for(const item of options)control.add(new Option(item[1+li],item[0]));}
      else {control.type="number";control.step=kind==="integer"?"1":"any";control.min=numberText(U.display(min,unit,field));control.max=numberText(U.display(max,unit,field));}
      control.value=Number.isFinite(values[key])?numberText(U.display(values[key],unit,field)):"";
      control.addEventListener("input",()=>{
        const val=control.value===""?NaN:Number(control.value);
        let canonical=U.canonical(val,unit,field);
        for(const bound of [min,max])if(Math.abs(canonical-bound)<=1e-12*Math.max(1,Math.abs(bound)))canonical=bound;
        if(!Object.is(values[key],canonical)){values[key]=canonical;redraw();}
      });
      const group=parameterGroup(i);
      if(!groups.has(group)){
        const set=document.createElement("fieldset");set.append(textNode("legend",group));groups.set(group,set);$("fields").append(set);
      }
      const secondary=textNode("small",en?i[1]:i[2]);secondary.className="wb-alt";secondary.lang=en?"zh-CN":"en";label.append(secondary);
      label.append(control);const hint=textNode("small",key+(control.type==="number"?" · ["+control.min+", "+control.max+"]":""));hint.className="ds-hint";PetroWorkbench.UnitInput(control,hint,u);control.title=i[1]+" / "+i[2]+" · "+control.title;label.append(hint);groups.get(group).append(label);
    }
    $("unit").value=field?"field":"si";
  }
  function sensitivity(caseValues=values){
    const i=inputs[Number($("sweepX").value)],o=outputs[Number($("sweepY").value)];
    const [key,,,unit,,min,max,kind]=i, curr=caseValues[key];
    let radius=curr===0?(max-min)*.05:Math.abs(curr)*.5;
    if(kind==="integer")radius=Math.max(2,radius);
    const lo=Math.max(min,curr-radius),hi=Math.min(max,curr+radius);
    const points=[];
    for(let k=0;k<=40;k++){
      let x=lo+(hi-lo)*k/40;
      if(kind==="integer")x=Math.round(x);
      if(points.length && points.at(-1)[0]===x)continue;
      const v={...caseValues,[key]:x};
      try{points.push([x,check(v)[o[0]]]);}catch{points.push([x,null]);}
    }
    return {x:[i[1],i[2],unit],y:[o[1],o[2],o[3]],points};
  }
  function mkSvg(tag,attrs,value){
    const n=document.createElementNS("http://www.w3.org/2000/svg",tag);
    Object.entries(attrs).forEach(([k,v])=>n.setAttribute(k,v));
    if(value!==undefined)n.textContent=value;return n;
  }
  function stop(){if(timer)clearInterval(timer);timer=null;$("play").textContent=t("播放","Play");}
  function plot(){
    const svg=$("plot"),c=activeChart;if(!c)return;
    const pairs=chartLayers[0].p;
    $("scan").max=Math.max(0,pairs.length-1);tick=Math.max(0,Math.min(tick,pairs.length-1));$("scan").value=tick;
    const point=pairs[tick];
    const xt=axisName(c.x)+" ("+U.label(c.x[2],field)+")",yt=axisName(c.y)+" ("+U.label(c.y[2],field)+")";
    $("readout").textContent=point?xt+" = "+fmt(point[0])+" · "+yt+" = "+(point[1]===null?"—":fmt(point[1])):t("无有效点","No valid points");
    if(globalThis.ScientificChart){ScientificChart(svg,chartLayers,xt,yt,tick);return;}
    svg.replaceChildren();const valid=pairs.filter(p=>p.every(Number.isFinite));if(!valid.length)return;
    const xvals=valid.map(p=>p[0]),yvals=valid.map(p=>p[1]);
    const minmax=arr=>arr.reduce(([lo,hi],v)=>[Math.min(lo,v),Math.max(hi,v)],[Infinity,-Infinity]);
    let [xl,xh]=minmax(xvals),[yl,yh]=minmax(yvals);
    if(xl===xh){xl-=.5;xh+=.5;}if(yl===yh){const d=Math.max(Math.abs(yl)*.05,.1);yl-=d;yh+=d;}
    const x=v=>88+(v-xl)/(xh-xl)*460,y=v=>164-(v-yl)/(yh-yl)*130;
    const label=(a,b,str,anchor="middle")=>svg.append(mkSvg("text",{x:a,y:b,"text-anchor":anchor,fill:"#385a52"},str));
    for(let i=0;i<4;i++){const v=yl+(yh-yl)*i/3;svg.append(mkSvg("line",{x1:88,x2:548,y1:y(v),y2:y(v),stroke:"#cdded4"}));label(83,y(v)+4,fmt(Number(v.toPrecision(3))),"end");}
    for(const v of [xl,(xl+xh)/2,xh])label(x(v),184,fmt(Number(v.toPrecision(4))));
    label(8,16,axisName(c.y)+" ("+U.label(c.y[2],field)+")","start");
    label(315,214,axisName(c.x)+" ("+U.label(c.x[2],field)+")");
    let gap=true,path="";
    for(const [a,b] of pairs){if(b===null){gap=true;continue;}path+=(gap?"M":"L")+x(a).toFixed(2)+" "+y(b).toFixed(2)+" ";gap=false;}
    svg.append(mkSvg("path",{d:path,fill:"none",stroke:"#157663","stroke-width":2.5}));
    if(!point)return;
    const [a,b]=point;
    if(b!==null)svg.append(mkSvg("circle",{cx:x(a),cy:y(b),r:4.5,fill:"#ab571e"}));
    $("readout").textContent=axisName(c.x)+" = "+fmt(a)+" "+U.label(c.x[2],field)+" · "+axisName(c.y)+" = "+(b===null?"—":fmt(b)+" "+U.label(c.y[2],field));
    svg.setAttribute("aria-label",$("readout").textContent);

  }
  function customDisplays(){
    if(spec.matrix){
      const g=$("risk");g.hidden=false;g.replaceChildren(textNode("p",t("纵轴为可能性（5 至 1），横轴为后果（1 至 5）。框内为本次评分。","Likelihood decreases from 5 to 1 down the rows; consequence increases from 1 to 5 across columns. The outline marks this case.")));
      const grid=document.createElement("div");grid.className="matrix";
      for(let l=5;l>=1;l--)for(let c=1;c<=5;c++){const n=textNode("span",l*c);n.style.backgroundColor="hsl("+ (110-4*l*c)+" 52% 84%)";if(l===values.likelihood&&c===values.consequence)n.className="sel";grid.append(n);}g.append(grid);
    }
    if(spec.path3d){
      $("pathbox").hidden=false;
      const pts=spec.path3d(values),a=Number($("rotation").value)*Math.PI/180;
      const points=pts.map(([e,n,d])=>[e*Math.cos(a)-n*Math.sin(a),d*.8+(e*Math.sin(a)+n*Math.cos(a))*.35]);
      const extent=Math.max(1,...points.flat().map(Math.abs)),svg=$("path");svg.replaceChildren();
      const xy=points.map(([u,v])=>[280+u*160/extent,52+v*125/extent]);
      svg.append(mkSvg("polyline",{points:xy.map(p=>p.join(",")).join(" "),fill:"none",stroke:"#157663","stroke-width":3}));
      for(const p of xy)svg.append(mkSvg("circle",{cx:p[0],cy:p[1],r:2.5,fill:"#974315"}));
      const pt=pts.at(-1);$("pathend").textContent="E / N / TVD: "+pt.map(v=>formatted(v,"m")).join(" · ");
    }
  }
  function chooseChart(){
    const builtin=seriesIndex<charts.length;
    $("sweeps").hidden=builtin;
    activeChart=builtin?charts[seriesIndex]:sensitivity();
    function layer(c,name){return {name,source:{},p:c.points.map(([x,y])=>[U.display(x,c.x[2],field),Number.isFinite(y)?U.display(y,c.y[2],field):null])};}
    const slots=compare?.slots()||[];
    chartLayers=[layer(activeChart,slots.length?compare.currentLabel:axisName(activeChart.y))];
    for(const slot of slots){
      const v=slot.inputs;
      const signature=[seriesIndex,$("sweepX").value,$("sweepY").value,field].join("/");
      const prior=overlayCache.get(v);
      if(prior?.signature===signature){chartLayers.push(prior.layer);continue;}
      const c=builtin?(seriesIndex===0?spec.series(v):spec.extraSeries(v)[seriesIndex-1]):sensitivity(v);
      if(c){const overlay=layer(c,slot.label);overlayCache.set(v,{signature,layer:overlay});chartLayers.push(overlay);}
    }
    if(!Number.isFinite(chartLayers[0].p[tick]?.[1])){
      const firstValid=chartLayers[0].p.findIndex(p=>p.every(Number.isFinite));
      if(firstValid>=0)tick=firstValid;
    }
    plot();
  }
  function redraw(){
    $("status").textContent="";
    stop();result=null;$("fault").textContent="";
    try{
      result=check(values);
      const stats=$("stats");stats.replaceChildren();
      for(const o of outputs){
        stats.append(PetroWorkbench.MetricCard(pickName(o),formatted(result[o[0]],o[3])));
      }
      const expl=spec.explain?.(values,result);$("interpretation").textContent=Array.isArray(expl)?expl[li]:expl||"";
      charts=spec.series?[spec.series(values)]:[];
      if(spec.extraSeries)charts.push(...spec.extraSeries(values));
      $("metric").replaceChildren();charts.forEach((c,i)=>$("metric").add(new Option(axisName(c.y),i)));
      $("metric").add(new Option(t("单参数敏感性","One-input sensitivity"),charts.length));
      seriesIndex=Math.min(seriesIndex,charts.length);$("metric").value=seriesIndex;
      $("results").hidden=false;chooseChart();customDisplays();
    }catch(e){result=null;$("results").hidden=true;$("fault").textContent=e.message;}
    $("save").disabled=$("csv").disabled=!result;
    compare?.update(values,result,field);
    PetroWorkbench.FormulaPanel(spec.id,values,result,fmt);
    if($("wb-state")){
      PetroWorkbench.SimulationStatus($("wb-state"),!!result,t);
      const flag=PetroWorkbench.RiskIndicator(spec.id,result,t),indicator=$("wb-risk");
      indicator.hidden=!flag;indicator.textContent=flag?.text||"";indicator.dataset.state=flag?.warning?"warning":"neutral";
      for(const [key,,,,,min,max,kind] of inputs){
        const x=values[key],invalid=!Number.isFinite(x)||x<min||x>max||(kind==="integer"&&!Number.isInteger(x));
        $("param-"+key).setAttribute("aria-invalid",String(invalid));
      }
      const invalidField=$("fields").querySelector('[aria-invalid="true"]');
      const jump=$("wb-locate");
      jump.hidden=!!result;
      if(!result){
        $("interpretation").textContent="";
        const input=invalidField||$("fields").querySelector("input,select");
        jump.onclick=()=>{
          if($("wb-parameters").hidden)$("wb-fold").click();
          input?.focus();input?.scrollIntoView({block:"center"});
        };
      }
      try{localStorage.setItem("ds:last-run",JSON.stringify({page:"tools/"+spec.id+".html",at:new Date().toISOString(),ok:!!result,inputs:result?values:null}));}catch{}
    }
  }
  function showHistory(){
    const area=$("saved");area.replaceChildren();
    const records=getStore(historyKey,[]);if(!Array.isArray(records)||!records.length){area.textContent=t("尚无已保存的计算。","No saved calculations yet.");return;}
    records.forEach(row=>{if(!row.v)return;const b=textNode("button",new Date(row.at).toLocaleString(en?"en-US":"zh-CN")+" · "+row.summary);b.className="historyItem";
      b.onclick=()=>{values={...defaults(),...row.v};makeInputs();redraw();};area.append(b);});
  }
  function favorite(){const ids=getStore("favs",[]);const on=Array.isArray(ids)&&ids.includes(spec.id);$("fav").setAttribute("aria-pressed",on);$("fav").textContent=on?t("已收藏","Bookmarked"):t("收藏工具","Bookmark tool");}
  $("fav").onclick=()=>{const old=getStore("favs",[]),s=new Set(Array.isArray(old)?old:[]);if(s.has(spec.id))s.delete(spec.id);else s.add(spec.id);saveStore("favs",[...s]);favorite();};
  $("save").onclick=()=>{if(!result)return;const list=getStore(historyKey,[]);const o=outputs[0];if(saveStore(historyKey,[{v:{...values},at:new Date().toISOString(),summary:formatted(result[o[0]],o[3])},...(Array.isArray(list)?list:[])].slice(0,20))){showHistory();$("status").textContent=t("已保存到本机。","Saved on this device.");}};
  $("csv").onclick=()=>{
    if(!result)return;const rows=[["tool",spec.id],["unit_system",field?"field":"metric"],["section","key","label","value","unit"]];
    for(const [section,list,vals] of [["input",inputs,values],["output",outputs,result]])for(const i of list)rows.push([section,i[0],pickName(i),U.display(vals[i[0]],i[3],field),U.label(i[3],field)]);
    if($("interpretation").textContent)rows.push(["interpretation","","",$("interpretation").textContent,""]);
    for(const c of (seriesIndex===charts.length?[...charts,activeChart]:charts)){rows.push([], [axisName(c.x)+" ("+U.label(c.x[2],field)+")",axisName(c.y)+" ("+U.label(c.y[2],field)+")"]);for(const [x,y] of c.points)rows.push([U.display(x,c.x[2],field),Number.isFinite(y)?U.display(y,c.y[2],field):""]);}
    if(spec.path3d){const u=U.label("m",field);rows.push([],["East ("+u+")","North ("+u+")","TVD ("+u+")"]);for(const p of spec.path3d(values))rows.push(p.map(v=>U.display(v,"m",field)));}
    const csv=rows.map(row=>row.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(",")).join("\r\n");
    const link=document.createElement("a");link.href=URL.createObjectURL(new Blob(["\uFEFF",csv],{type:"text/csv;charset=utf-8"}));link.download=spec.id+"-"+(field?"field":"si")+".csv";link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000);
  };
  $("reset").onclick=()=>{values=defaults();tick=0;seriesIndex=0;makeInputs();redraw();};
  $("unit").onchange=()=>{field=$("unit").value==="field";saveStore("units",field?"field":"si");makeInputs();redraw();};
  for(const [list,id] of [[inputs,"sweepX"],[outputs,"sweepY"]])list.forEach((v,i)=>$(id).add(new Option(pickName(v),i)));
  $("metric").onchange=()=>{stop();seriesIndex=Number($("metric").value);tick=0;chooseChart();};
  for(const id of ["sweepX","sweepY"])$(id).onchange=()=>{tick=0;chooseChart();};
  $("scan").oninput=()=>{tick=Number($("scan").value);plot();};
  $("play").onclick=()=>{if(timer){stop();return;}if(!activeChart?.points.length)return; timer=setInterval(()=>{tick=(tick+1)%activeChart.points.length;plot();},240);$("play").textContent=t("暂停","Pause");};
  $("rotation").oninput=customDisplays;
  if($("wb-fold")){
    $("wb-fold").onclick=()=>{
      const hidden=$("wb-parameters").hidden=!$("wb-parameters").hidden;
      $("wb-fold").setAttribute("aria-expanded",String(!hidden));$("wb-fold").textContent=hidden?t("展开参数","Show parameters"):t("收起参数","Hide parameters");
    };
    $("wb-comparison").addEventListener("caseschange",()=>{if(result)chooseChart()});
  }
  values=defaults();
  if(new URLSearchParams(location.search).get("latest")==="1"){
    try{
      const last=JSON.parse(localStorage.getItem("ds:last-run"));
      if(last?.page==="tools/"+spec.id+".html"&&last.inputs){
        check(last.inputs);values={...last.inputs};
      }
    }catch{/* Corrupt or unavailable storage falls back to the reproducible example. */}
  }
  const locate=textNode("button",t("检查输入参数","Review inputs"));
  locate.id="wb-locate";locate.type="button";$("fault").after(locate);
  makeInputs();showHistory();favorite();redraw();
  if(document.querySelector){
    const area=$("reset").parentElement;
    const action=(name,fn)=>{const b=textNode("button",name);b.type="button";b.onclick=fn;area.append(b);return b};
    const file=document.createElement("input");file.type="file";file.accept=".json";file.hidden=true;area.append(file);
    let old=null;
    function load(v){check(v);values={...v};makeInputs();redraw()}
    $("wb-comparison").addEventListener("restorecase",e=>{
      if(result)old={...values};
      load(e.detail);
      $("results").scrollIntoView({block:"nearest"});
    });
    action(t("撤销","Undo"),()=>{if(old){const last=old;old=result?{...values}:null;load(last)}});
    $("fields").addEventListener("focusin",()=>{if(result)old={...values}});
    $("reset").addEventListener("click",()=>{if(result)old={...values}},true);
    action(t("导出参数","Export inputs"),()=>{
      if(!result)return;
      const a=document.createElement("a");a.download=spec.id+".json";a.href=URL.createObjectURL(new Blob([JSON.stringify({tool:spec.id,units:"canonical",values},null,2)],{type:"application/json"}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
    });
    action(t("导入参数","Import inputs"),()=>file.click());
    file.onchange=async()=>{
      try{
        const f=file.files[0];if(!f)return;if(f.size>200000)throw Error("Max. 200 kB");
        const data=JSON.parse(await f.text());if(data.tool!==spec.id||data.units!=="canonical"||!inputs.every(([k])=>Number.isFinite(data.values?.[k])))throw Error(t("参数文件与工具不匹配","Incompatible parameter file"));
        const v=Object.fromEntries(inputs.map(([k])=>[k,data.values[k]]));check(v);if(result)old={...values};load(v);
      }catch(e){$("status").textContent=e.message}finally{file.value=""}
    };
  }
})();


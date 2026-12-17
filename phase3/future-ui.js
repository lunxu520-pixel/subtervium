"use strict";
(function(){
 const filter=document.getElementById("ft-filter");
 if(filter){
   const ns=!document.documentElement.lang.startsWith("zh");
   filter.oninput=()=>{
     const q=filter.value.toLowerCase().trim();let count=0;
     for(const section of document.querySelectorAll(".ft-group")){
       const all=section.querySelector("h2").textContent.toLowerCase().includes(q);
       for(const card of section.querySelectorAll(".ft-card")){
         card.hidden=!all&&!card.textContent.toLowerCase().includes(q);if(!card.hidden)count++;
       }
       section.hidden=!section.querySelector(".ft-card:not([hidden])");
     }
     document.getElementById("ft-count").textContent=count+(ns?" topics":" 个专题");
   };
   document.querySelectorAll(".ft-hub nav a").forEach(a=>a.onclick=()=>{filter.value="";filter.oninput();});
   return;
 }
 const {by,t,en,fmt,plot,esc,number,select,download,csv}=Phase3Learn;
 const id=by("ft-lab").dataset.future,M=OffshoreFuture,m=M.cases[id],U=studyUnits;
 const l=s=>s.split("|")[en?1:0],inputs=m.inputs;
 let field=false,values=inputs.map(i=>i.value),result;
 const unit=u=>U.label(u,field),disp=(n,u)=>U.display(n,u,field),label=(name,u)=>l(name)+(unit(u)?" ("+unit(u)+")":"");
 const records=id==="maintenance";
 by("ft-work").innerHTML=`<div class="ft-controls">${select("ft-unit",["单位制","Unit system"],[["si",["工程公制","Metric"]],["field",["油田单位","Field"]]])}<button id="ft-reset">${t("恢复示例","Reset example")}</button><button id="ft-csv">${t("导出输入与结果 CSV","Export inputs and results CSV")}</button></div><div id="ft-inputs" class="ft-fields"></div>
 ${records?`<label>${t("每行输入模型评分与实际故障标签，以英文逗号分隔（0 正常，1 故障）。初始八行是合成教学样例，可替换为相同预测期的独立验证数据，最多 5000 行。","Enter score and observed label per row, comma-separated (0 normal, 1 failure). The eight initial examples are synthetic. Replace them with held-out predictions for one horizon, up to 5,000 rows.")}<textarea id="ft-scores" rows="6" spellcheck="false"></textarea></label>`:""}
 <p id="ft-error" role="alert"></p><div id="ft-results"><div id="ft-metrics"></div>
 <div class="ft-controls"><label id="ft-scan-label"><span></span><input id="ft-scan" type="range" min="0" max="1000" step="1"></label>${m.outputs.length>1?select("ft-target",["图表指标","Plot metric"],m.outputs.map(([key],i)=>[String(i),l(key)])):""}</div>
 <div id="ft-chart"></div><small>${t("移动滑块改变首项输入，其余参数保持当前值。","The slider varies the first input while holding the others fixed.")}</small></div>`;
 if(records)by("ft-scores").value=M.example;
 function fill(){
   by("ft-inputs").innerHTML=inputs.map(({name,unit:u,min,max},i)=>number("ft-v"+i,label(name,u),Number(disp(values[i],u).toPrecision(12)),disp(min,u),disp(max,u))).join("");
 }
 function render(){
   const choice=Number(by("ft-target")?.value||0),[name,outUnit]=m.outputs[choice],first=inputs[0];
   by("ft-metrics").innerHTML=m.outputs.map(([key,u],i)=>`<div><small>${esc(l(key))}</small><strong>${fmt(disp(result.output[i],u))} ${esc(unit(u))}</strong></div>`).join("");
   by("ft-scan-label").firstElementChild.textContent=label(first.name,first.unit)+" · "+fmt(disp(values[0],first.unit));
   by("ft-scan").value=(values[0]-first.min)/(first.max-first.min)*1000;
   const p=result.sweep.map(row=>[disp(row[0],first.unit),disp(row[choice+1],outUnit)]);
   plot(by("ft-chart"),[{name:l(name),p,dots:records},{name:t("当前输入","Current input"),p:[[disp(values[0],first.unit),disp(result.output[choice],outUnit)]],dots:true}],label(first.name,first.unit),label(name,outUnit));
 }
 function update(){
   result=null;by("ft-results").hidden=true;by("ft-csv").disabled=true;by("ft-error").textContent="";
   try{
     result=M.run(id,values,by("ft-scores")?.value);render();by("ft-results").hidden=false;by("ft-csv").disabled=false;
   }catch(e){by("ft-error").textContent=e.message;}
 }
 by("ft-inputs").oninput=e=>{
   const i=Number(e.target.id.slice(4)),{min,max,unit:u,name}=inputs[i];
   const x=U.canonical(e.target.valueAsNumber,u,field);
   values[i]=Math.abs(x-min)<1e-9?min:Math.abs(x-max)<1e-9?max:x;
   update();
   if(!result)for(let j=0;j<inputs.length;j++){
     const a=inputs[j];if(!Number.isFinite(values[j])||values[j]<a.min||values[j]>a.max){by("ft-error").textContent=label(a.name,a.unit)+` ∈ [${fmt(disp(a.min,a.unit))}, ${fmt(disp(a.max,a.unit))}]`;break;}
   }
 };
 if(records)by("ft-scores").oninput=update;
 by("ft-unit").onchange=e=>{field=e.target.value==="field";fill();update();};
 by("ft-reset").onclick=()=>{values=inputs.map(v=>v.value);if(records)by("ft-scores").value=M.example;fill();update();};
 by("ft-scan").oninput=e=>{
   const {min,max,unit:u}=inputs[0];values[0]=min+(max-min)*Number(e.target.value)/1000;
   by("ft-v0").value=Number(disp(values[0],u).toPrecision(12));update();
 };
 if(by("ft-target"))by("ft-target").onchange=render;
 by("ft-csv").onclick=()=>{
   if(!result)return;
   const rows=[["study",id],["kind","name","value","unit"],...inputs.map((a,i)=>["input",l(a.name),disp(values[i],a.unit),unit(a.unit)]),...m.outputs.map(([k,u],i)=>["output",l(k),disp(result.output[i],u),unit(u)]),[],[label(inputs[0].name,inputs[0].unit),...m.outputs.map(([k,u])=>label(k,u))],...result.sweep.map(row=>row.map((v,i)=>disp(v,i===0?inputs[0].unit:m.outputs[i-1][1])))];
   if(records)rows.push([],["score","observed_label"],...by("ft-scores").value.trim().split(/\r?\n/).map(s=>s.split(",").map(Number)));
   download("offshore-future-"+id+".csv",csv(rows),"text/csv;charset=utf-8");
 };fill();update();
})();

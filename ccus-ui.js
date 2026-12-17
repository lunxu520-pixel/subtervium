"use strict";
const byId=id=>document.getElementById(id);
const fmt=value=>value.toLocaleString("zh-CN",{maximumSignificantDigits:4});
const inputs=byId("inputs");
for (const {key,name,unit,values} of parameters) {
  const row=inputs.insertRow();
  const label=document.createElement("th");
  label.scope="row";label.innerHTML=name+"<small>"+unit+"</small>";row.append(label);
  values.forEach((v,i)=>{
    const input=document.createElement("input");
    input.type="number";input.step="any";input.id=key+i;input.value=v;
    input.setAttribute("aria-label",name+"（"+unit+"），"+cases[i]+"情景");
    row.insertCell().append(input);
  });
}

function updatePlan(amounts) {
  const annual=byId("annual").valueAsNumber, years=byId("years").valueAsNumber;
  const scenario=Number(byId("geocase").value), resource=amounts[scenario];
  try {
    const plan=injectionPlan(resource,annual,years,byId("wellCount").valueAsNumber,
      byId("daily").valueAsNumber,byId("uptime").valueAsNumber);
    byId("wellRate").textContent=fmt(plan.wellRate)+" Mt/年";
    byId("delivered").textContent=fmt(plan.delivered)+" Mt";
    byId("deficit").textContent=fmt(plan.shortfall)+" Mt";
    const x=72+414*(plan.plateauYear/years), y=138-120*(plan.delivered/plan.target);
    byId("planCurve").setAttribute("d",`M72 138 L${x} ${y} H486`);
    byId("topMass").textContent=fmt(plan.target)+" Mt";
    byId("lastYear").textContent=fmt(years)+" 年";
    byId("chartDesc").textContent=cases[scenario]+"情景，"+years+" 年计划 "+fmt(plan.target)+" Mt，情景累计 "+fmt(plan.delivered)+" Mt。";
    const note=["按当前开井率和单井速率，达到年目标至少需要 "+fmt(plan.requiredWells)+" 口同等能力的井。"];
    if (resource<plan.target) note.push("该情景可用资源量比累计目标少 "+fmt(plan.target-resource)+" Mt，单靠增加井数无法补足空间缺口。");
    if (plan.plateauYear<years) note.push("按此排程，约在第 "+fmt(plan.plateauYear)+" 年达到情景资源量上限。");
    byId("planNote").textContent=note.join("");
    byId("planError").textContent="";
    byId("planResult").hidden=false;
  } catch(error) {
    byId("planError").textContent=error.message;
    byId("planResult").hidden=true;
  }
}

function recalculate() {
  try {
    const rows=Object.fromEntries(parameters.map(({key})=>[key,cases.map((_,i)=>byId(key+i).valueAsNumber)]));
    const {amounts,target,impacts}=screen(rows,byId("annual").valueAsNumber,byId("years").valueAsNumber);
    byId("bars").innerHTML=amounts.map((mass,i)=>
      '<div class="mass"><header><span>'+cases[i]+'情景</span><strong>'+fmt(mass)+' Mt</strong></header><div class="track"><div class="fill" style="width:'+100*mass/amounts[2]+'%"></div></div></div>'
    ).join("");
    byId("goal").textContent="项目累计目标 "+fmt(target)+" Mt";
    const diff=amounts[1]-target;
    byId("verdict").textContent=(diff===0?"中情景估算量与目标相等。":"中情景估算量比累计目标"+(diff>0?"高 ":"低 ")+fmt(Math.abs(diff))+" Mt。")+"年注入能力需单独评估。";
    byId("impact").innerHTML="<ol>"+impacts.map(v=>"<li><b>"+v.name+"</b>　变化 "+fmt(v.span)+" Mt <span>（"+fmt(v.low)+" 至 "+fmt(v.high)+" Mt）</span></li>").join("")+"</ol>";
    byId("output").hidden=false;
    byId("msg").textContent="";
    updatePlan(amounts);
  } catch(error) {
    byId("msg").textContent=error.message;
    byId("output").hidden=true;
    byId("impact").textContent="修正参数后显示敏感性排序。";
    byId("planResult").hidden=true;
    byId("planError").textContent="请先修正上方的地质参数或项目目标。";
  }
}
document.querySelector(".board").addEventListener("input",recalculate);
byId("injection").addEventListener("input",recalculate);
byId("restore").addEventListener("click",()=>{
  parameters.forEach(({key,values})=>values.forEach((v,i)=>byId(key+i).value=v));
  byId("annual").value=0.5;byId("years").value=20;
  byId("geocase").value="1";
  for(const id of ["wellCount","daily","uptime"]) byId(id).value=byId(id).defaultValue;
  recalculate();
});
recalculate();

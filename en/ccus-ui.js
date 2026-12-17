// Generated from ../ccus-ui.js by localization/scripts.py.
"use strict";
const byId=id=>document.getElementById(id);
const fmt=value=>value.toLocaleString("en-US",{maximumSignificantDigits:4});
const inputs=byId("inputs");
for (const {key,name,unit,values} of parameters) {
  const row=inputs.insertRow();
  const label=document.createElement("th");
  label.scope="row";label.innerHTML=name+"<small>"+unit+"</small>";row.append(label);
  values.forEach((v,i)=>{
    const input=document.createElement("input");
    input.type="number";input.step="any";input.id=key+i;input.value=v;
    input.setAttribute("aria-label",name+" ("+unit+"), "+cases[i]+" case");
    row.insertCell().append(input);
  });
}

function updatePlan(amounts) {
  const annual=byId("annual").valueAsNumber, years=byId("years").valueAsNumber;
  const scenario=Number(byId("geocase").value), resource=amounts[scenario];
  try {
    const plan=injectionPlan(resource,annual,years,byId("wellCount").valueAsNumber,
      byId("daily").valueAsNumber,byId("uptime").valueAsNumber);
    byId("wellRate").textContent=fmt(plan.wellRate)+" Mt/yr";
    byId("delivered").textContent=fmt(plan.delivered)+" Mt";
    byId("deficit").textContent=fmt(plan.shortfall)+" Mt";
    const x=72+414*(plan.plateauYear/years), y=138-120*(plan.delivered/plan.target);
    byId("planCurve").setAttribute("d",`M72 138 L${x} ${y} H486`);
    byId("topMass").textContent=fmt(plan.target)+" Mt";
    byId("lastYear").textContent=fmt(years)+" yr";
    byId("chartDesc").textContent=cases[scenario]+" case: "+years+"-year target of "+fmt(plan.target)+" Mt; cumulative injection of "+fmt(plan.delivered)+" Mt.";
    const note=["At the selected uptime and rate per well, the minimum well count for the annual target is "+fmt(plan.requiredWells)+"."];
    if (resource<plan.target) note.push(" The resource falls short of the cumulative target by "+fmt(plan.target-resource)+" Mt. Adding wells cannot close the storage gap.");
    if (plan.plateauYear<years) note.push(" The schedule reaches the resource limit after approximately "+fmt(plan.plateauYear)+" years.");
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
      '<div class="mass"><header><span>'+cases[i]+" case</span><strong>"+fmt(mass)+' Mt</strong></header><div class="track"><div class="fill" style="width:'+100*mass/amounts[2]+'%"></div></div></div>'
    ).join("");
    byId("goal").textContent="Cumulative project target: "+fmt(target)+" Mt";
    const diff=amounts[1]-target;
    byId("verdict").textContent=(diff===0?"The central estimate equals the target.":"The central estimate "+(diff>0?"exceeds the cumulative target by ":"falls short of the cumulative target by ")+fmt(Math.abs(diff))+" Mt.")+" Check annual injection capacity separately.";
    byId("impact").innerHTML="<ol>"+impacts.map(v=>"<li><b>"+v.name+"</b> · change of "+fmt(v.span)+" Mt <span>("+fmt(v.low)+" to "+fmt(v.high)+" Mt)</span></li>").join("")+"</ol>";
    byId("output").hidden=false;
    byId("msg").textContent="";
    updatePlan(amounts);
  } catch(error) {
    byId("msg").textContent=error.message;
    byId("output").hidden=true;
    byId("impact").textContent="Correct the inputs to see the sensitivity ranking.";
    byId("planResult").hidden=true;
    byId("planError").textContent="Correct the geological inputs or project target above.";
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

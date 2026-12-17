// Generated from ../drilling.js by localization/scripts.py.
"use strict";
const rows=forgeBins, el=id=>document.getElementById(id);
const units=["","","ft/h","klbf","rpm","gpm"];
const names=["","","ROP","WOB","Rotary speed","Flow"];
const segment=r=>r[0]+"–"+(r[0]+50)+" ft";
const number=v=>Number(v.toFixed(2)).toLocaleString("en-US");
let fit, selected;
const slider=el("station");
slider.max=rows.length-1;

function appendValues(body, values) {
  const line=body.insertRow();
  for(const value of values) line.insertCell().textContent=value;
}

function showNeighbors(row, estimate) {
  const body=el("neighbors");
  body.replaceChildren();
  el("neighbor-grid").hidden=!estimate;
  if(!estimate) {
    el("neighbor-note").textContent=segment(row)+" is a training interval. Select a holdout interval or use “Find largest error” to inspect a blind prediction.";
    return;
  }
  el("neighbor-note").textContent=segment(row)+" has a predicted ROP of "+number(estimate.prediction)+" ft/h, the median ROP of the five training intervals below. Smaller distances indicate a closer match in weight on bit, rotary speed and flow rate.";
  for(const neighbor of estimate.neighbors) {
    const r=rows[neighbor.index];
    appendValues(body,[segment(r),neighbor.distance.toFixed(3),number(r[3]),number(r[4]),number(r[5]),number(r[2])]);
  }
}

function showAblation(fraction) {
  const body=el("ablation");
  body.replaceChildren();
  appendValues(body,["WOB, rotary speed and flow",fit.mae.toFixed(2),"0.00"]);
  for(const [label,columns] of [["Omit WOB",[4,5]],["Omit rotary speed",[3,5]],["Omit flow",[3,4]]]) {
    const reduced=drillTest(rows,fraction,5,columns);
    const delta=reduced.mae-fit.mae;
    appendValues(body,[label,reduced.mae.toFixed(2),(delta>0?"+":"")+delta.toFixed(2)]);
  }
  el("ablation-note").textContent="This comparison covers "+fit.estimates.length+" holdout intervals. The previous-interval baseline has a mean absolute error of "+fit.base.toFixed(2)+" ft/h.";
}

function selectRow(i) {
  selected=i;slider.value=i;
  const row=rows[i], prediction=fit.estimates[i-fit.split];
  el("depth").value=segment(row);
  const values=[2,3,4,5].map(c=>names[c]+" "+number(row[c])+" "+units[c]);
  if(prediction) values.push("Model "+number(prediction.prediction)+" ft/h","Baseline "+number(prediction.baseline)+" ft/h");
  el("inspection").textContent=(prediction?"Holdout interval":"Training interval")+" · "+row[1]+" valid one-foot samples · "+values.join(" · ");
  showNeighbors(row,prediction);
  draw();
}

function draw() {
  const canvas=el("log"),w=canvas.clientWidth,h=canvas.clientHeight,scale=window.devicePixelRatio||1;
  canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);
  const c=canvas.getContext("2d");c.scale(scale,scale);c.font="12px system-ui";
  const left=45,right=w-20;
  const start=rows[0][0],end=rows.at(-1)[0]+50;
  const x=d=>left+(right-left)*(d-start)/(end-start);
  const track=Number(el("track").value);
  function panel(top,bottom,label,series) {
    const max=Math.max(...series.flatMap(s=>s.values.filter(Number.isFinite)))*1.04;
    const y=v=>bottom-(bottom-top)*v/max;
    c.fillStyle="#e8f2f0";c.fillRect(x(rows[fit.split][0]),top,right-x(rows[fit.split][0]),bottom-top);
    c.textAlign="left";c.fillStyle="#42565b";c.fillText(label,left,top-5);
    for(let k=0;k<=2;k++){
      const tick=max*k/2;c.strokeStyle="#d7e1df";c.lineWidth=1;c.beginPath();c.moveTo(left,y(tick));c.lineTo(right,y(tick));c.stroke();
      c.textAlign="right";c.fillText(Math.round(tick),left-6,y(tick)+4);
    }
    for(const s of series){
      c.beginPath();c.setLineDash(s.dash||[]);c.strokeStyle=s.color;c.lineWidth=1.8;
      s.values.forEach((v,i)=>{if(v===null)return;
        const xp=x(rows[i][0]+25);
        if(!i||s.values[i-1]===null||rows[i][0]-rows[i-1][0]>50)c.moveTo(xp,y(v));else c.lineTo(xp,y(v));
      });c.stroke();c.setLineDash([]);
      s.values.forEach((v,i)=>{if(v!==null){c.fillStyle=s.color;c.fillRect(x(rows[i][0]+25)-1,y(v)-1,2,2);}});
    }
    c.strokeStyle="#874c73";c.beginPath();c.moveTo(x(rows[selected][0]+25),top);c.lineTo(x(rows[selected][0]+25),bottom);c.stroke();
  }
  const empty=Array(fit.split).fill(null);
  panel(25,h*.57,"ROP (ft/h)",[
    {values:rows.map(r=>r[2]),color:"#374f62"},
    {values:empty.concat(fit.estimates.map(v=>v.prediction)),color:"#087e73"},
    {values:empty.concat(fit.estimates.map(v=>v.baseline)),color:"#ad690d",dash:[5,4]}]);
  panel(h*.69,h-30,names[track]+" ("+units[track]+")",[{values:rows.map(r=>r[track]),color:"#527c98"}]);
  c.fillStyle="#516870";c.textAlign="center";
  for(const d of [1000,3000,5000,7000]) c.fillText(d+" ft",x(d),h-8);
}

function update() {
  const fraction=Number(el("split").value);
  fit=drillTest(rows,fraction);
  showAblation(fraction);
  const r=rows[fit.worst], estimate=fit.estimates[fit.worst-fit.split];
  el("extent").textContent=fit.split+" training intervals · "+fit.estimates.length+" holdout intervals · holdout starts at "+rows[fit.split][0]+" ft";
  for(const [id,v] of [["mae",fit.mae],["base",fit.base],["worst",estimate.error]])
    el(id).innerHTML=number(v)+" <em>ft/h</em>";
  el("finding").textContent="The largest error occurs at "+segment(r)+". Observed ROP was "+number(r[2])+" ft/h, the model predicted "+number(estimate.prediction)+" ft/h and the baseline predicted "+number(estimate.baseline)+" ft/h. The nearest training interval was "+segment(rows[estimate.nearest])+". Similar surface conditions can yield different drilling responses.";
  el("evidence").textContent=reportNotes[r[0]]||"The operational cause has not been verified for this interval.";
  selectRow(fit.worst);
}
el("log").addEventListener("click",e=>{
  const w=e.currentTarget.clientWidth, start=rows[0][0], end=rows.at(-1)[0]+50;
  const depth=start+((e.clientX-e.currentTarget.getBoundingClientRect().left-45)/(w-65))*(end-start);
  selectRow(rows.reduce((best,r,i)=>Math.abs(r[0]+25-depth)<Math.abs(rows[best][0]+25-depth)?i:best,0));
});
slider.addEventListener("input",()=>selectRow(Number(slider.value)));
el("track").addEventListener("change",draw);el("split").addEventListener("change",update);
el("jump").onclick=()=>selectRow(fit.worst);window.addEventListener("resize",draw);
const reportNotes={
  4850:"Daily report 25, 20 Aug 2017: slide drilling at 4,855–4,863 ft, followed by a trip at 4,875 ft to change the bit and motor. This 50-foot interval spans an operational change that its median can obscure.",
  5500:"Daily report 30, 25 Aug 2017: drilling from 5,477 to 5,582 ft took 12.5 hours for 105 ft, averaging 8.4 ft/h. This is consistent with slow drilling in the selected 50-foot interval. The two summaries cover different depths and use different statistics. The report confirms slow drilling; its cause remains unresolved.",
  7300:"Daily report 46, 10 Sep 2017: drilling from 7,200 to 7,393 ft used a mud motor with full returns. This documents the equipment and circulation conditions. The cause of the model’s underprediction remains unresolved."
};
update();

const summaryTable=el("sweep");
for (const option of el("split").options) {
  const comparison=drillTest(rows,Number(option.value));
  const line=summaryTable.insertRow();
  for (const field of [option.text,comparison.estimates.length,comparison.mae.toFixed(2),comparison.base.toFixed(2)])
    line.insertCell().textContent=field;
}
el("download").addEventListener("click",()=>{
  const csv=validationCsv(rows,fit);
  const url=URL.createObjectURL(new Blob(["\uFEFF",csv],{type:"text/csv;charset=utf-8"}));
  const link=document.createElement("a");
  link.href=url;
  link.download="Subtervium-FORGE58-32-train"+Math.round(Number(el("split").value)*100)+".csv";
  document.body.append(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
});

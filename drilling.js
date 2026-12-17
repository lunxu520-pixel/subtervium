"use strict";
const rows=forgeBins, el=id=>document.getElementById(id);
const units=["","","ft/h","klbf","rpm","gpm"];
const names=["","","钻速","钻压","转速","排量"];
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
    el("neighbor-note").textContent=segment(row)+" 属于训练集。移动到验证井段，或点击“定位最大误差井段”查看一次盲测预测。";
    return;
  }
  el("neighbor-note").textContent=segment(row)+" 的预测为 "+number(estimate.prediction)+" ft/h，取自下表五个训练井段钻速的中位数。表中距离按钻压、转速和排量计算，越小表示工况越接近。";
  for(const neighbor of estimate.neighbors) {
    const r=rows[neighbor.index];
    appendValues(body,[segment(r),neighbor.distance.toFixed(3),number(r[3]),number(r[4]),number(r[5]),number(r[2])]);
  }
}

function showAblation(fraction) {
  const body=el("ablation");
  body.replaceChildren();
  appendValues(body,["钻压、转速、排量",fit.mae.toFixed(2),"0.00"]);
  for(const [label,columns] of [["去掉钻压",[4,5]],["去掉转速",[3,5]],["去掉排量",[3,4]]]) {
    const reduced=drillTest(rows,fraction,5,columns);
    const delta=reduced.mae-fit.mae;
    appendValues(body,[label,reduced.mae.toFixed(2),(delta>0?"+":"")+delta.toFixed(2)]);
  }
  el("ablation-note").textContent="本次比较覆盖 "+fit.estimates.length+" 个验证段。作为参照，沿用上一有效井段钻速的平均绝对误差为 "+fit.base.toFixed(2)+" ft/h。";
}

function selectRow(i) {
  selected=i;slider.value=i;
  const row=rows[i], prediction=fit.estimates[i-fit.split];
  el("depth").value=segment(row);
  const values=[2,3,4,5].map(c=>names[c]+" "+number(row[c])+" "+units[c]);
  if(prediction) values.push("模型 "+number(prediction.prediction)+" ft/h","基准 "+number(prediction.baseline)+" ft/h");
  el("inspection").textContent=(prediction?"验证段":"训练段")+" · "+row[1]+" 个有效英尺 · "+values.join("　");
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
  panel(25,h*.57,"钻速（ft/h）",[
    {values:rows.map(r=>r[2]),color:"#374f62"},
    {values:empty.concat(fit.estimates.map(v=>v.prediction)),color:"#087e73"},
    {values:empty.concat(fit.estimates.map(v=>v.baseline)),color:"#ad690d",dash:[5,4]}]);
  panel(h*.69,h-30,names[track]+"（"+units[track]+"）",[{values:rows.map(r=>r[track]),color:"#527c98"}]);
  c.fillStyle="#516870";c.textAlign="center";
  for(const d of [1000,3000,5000,7000]) c.fillText(d+" ft",x(d),h-8);
}

function update() {
  const fraction=Number(el("split").value);
  fit=drillTest(rows,fraction);
  showAblation(fraction);
  const r=rows[fit.worst], estimate=fit.estimates[fit.worst-fit.split];
  el("extent").textContent=fit.split+" 个训练段 · "+fit.estimates.length+" 个验证段 · 从 "+rows[fit.split][0]+" ft 开始验证";
  for(const [id,v] of [["mae",fit.mae],["base",fit.base],["worst",estimate.error]])
    el(id).innerHTML=number(v)+" <em>ft/h</em>";
  el("finding").textContent="最大误差出现在 "+segment(r)+"。实测 "+number(r[2])+" ft/h，模型给出 "+number(estimate.prediction)+" ft/h，基准给出 "+number(estimate.baseline)+" ft/h。工况最接近的训练段位于 "+segment(rows[estimate.nearest])+"，相近的地面参数可能对应不同的钻进响应。";
  el("evidence").textContent=reportNotes[r[0]]||"这个井段的作业原因尚未核实。";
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
  4850:"日报核对 · 2017-08-20，第 25 号报告：4,855–4,863 ft 采用滑动钻进，4,875 ft 起钻、更换钻头与马达。该 50 ft 箱横跨工况转换，中位数会掩盖段内变化。",
  5500:"日报核对 · 2017-08-25，第 30 号报告：5,477–5,582 ft 用 12.5 小时钻进 105 ft，区间平均为 8.4 ft/h。它与所选 50 ft 箱的低钻速相符；两者统计区间和口径不同。该记录可印证慢钻，无法单独判定成因。",
  7300:"日报核对 · 2017-09-10，第 46 号报告：7,200–7,393 ft 采用泥浆马达钻进，记录为全返。该记录提供钻具背景，但未确定本段预测偏低的原因。"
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

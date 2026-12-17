// Generated from ../ui.js by localization/scripts.py.
const el = id => document.getElementById(id);
const well = el("well"), hold = el("hold"), exponent = el("exponent");
let obs, result, hit, dates, imported;
let selectionVersion = 0;

function surface(id) {
  const canvas = el(id), w = canvas.clientWidth, h = canvas.clientHeight;
  const scale = window.devicePixelRatio || 1;
  canvas.width = Math.round(w*scale);
  canvas.height = Math.round(h*scale);
  const ctx = canvas.getContext("2d");
  ctx.scale(scale,scale);
  return {ctx,w,h};
}

function geology() {
  const {ctx:c,w,h} = surface("rock");
  // Cross-section schematic: gently folded layers and a deviated well path.
  const layer = (x,i) => h*(.20+i*.023+.08*Math.sin(6*x/w+i*.06)+.055*Math.cos(10*x/w-i*.04)) + .07*x*h/w;
  for (let i=0;i<29;i++) {
    c.beginPath();
    for (let x=0;x<=w+2;x+=2) x ? c.lineTo(x,layer(x,i)) : c.moveTo(x,layer(x,i));
    c.strokeStyle = i%6===0 ? "#66ac9d" : "#355e61"; c.lineWidth = i%6===0 ? 1.7 : .85; c.stroke();
  }
  c.beginPath();c.moveTo(.25*w,.08*h);c.lineTo(.25*w,.42*h);
  c.bezierCurveTo(.25*w,.78*h,.38*w,.73*h,.52*w,.70*h);
  c.lineTo(.83*w,.74*h);c.strokeStyle="#edb65d";c.lineWidth=3;c.stroke();
  c.fillStyle="#edb65d";c.beginPath();c.arc(.83*w,.74*h,4,0,2*Math.PI);c.fill();
}

function draw() {
  const {ctx:c,w,h}=surface("chart");
  const left=38,right=w-12,top=27,bottom=h-26;
  const peak = Math.max(...obs,...result.engineering,...result.ml);
  const step = 10**Math.floor(Math.log10(peak));
  const max = Math.ceil(peak/step)*step;
  const x=i=>left+(right-left)*i/(obs.length-1);
  const y=q=>bottom-(bottom-top)*q/max;
  hit=px=>Math.min(obs.length-1,Math.max(0,Math.round((px-left)*(obs.length-1)/(right-left))));
  const split=x(result.n-.5);
  c.fillStyle="#edf5f2";c.fillRect(split,top,right-split,bottom-top);
  c.font="12px system-ui";c.fillStyle="#466760";c.textAlign="right";c.fillText("Holdout",right,16);
  for(let j=0;j<=4;j++){
    const v=max*j/4; c.beginPath();c.moveTo(left,y(v));c.lineTo(right,y(v));c.strokeStyle="#d9e2e1";c.lineWidth=1;c.stroke();
    c.fillStyle="#52686b";c.fillText(Number(v.toPrecision(3)).toLocaleString('en',{notation:'compact'}),left-5,y(v)+4);
  }
  c.textAlign="center";Array.from({length:5},(_,k)=>Math.round((obs.length-1)*k/4)).forEach(i=>c.fillText((i+1)+" mo",x(i)-3,bottom+18));
  function line(values,color,dash) {
    c.beginPath();let start=true;
    values.forEach((v,i)=>{if(v!==null){if(start)c.moveTo(x(i),y(v));else c.lineTo(x(i),y(v));start=false;}});
    c.strokeStyle=color;c.lineWidth=2.5;c.setLineDash(dash);c.stroke();c.setLineDash([]);
  }
  line(obs.map((_,i)=>i>=result.n-1?result.baseline:null),"#826b99",[2,4]);
  line(result.engineering,"#087e73",[]);line(result.ml,"#b57319",[6,4]);
  obs.forEach((v,i)=>{c.beginPath();c.arc(x(i),y(v),2.5,0,2*Math.PI);c.fillStyle="#344c54";c.fill();});
}

function refresh() {
  const custom = well.value === "custom";
  obs = custom ? imported.rates : sample(well.value);
  dates = custom ? imported.dates : obs.map((_,i)=>String(i+1));
  hold.max = Math.min(18,obs.length-12);
  const months = Number(hold.value), b=Number(exponent.value);
  result=analyze(obs,months,b);
  el("sourceTag").textContent=custom?"User-imported history":"Synthetic teaching data";
  el("ho").value=months+" months";el("bo").value=b.toFixed(2);
  el("caseText").textContent=custom ? imported.name+" · "+dates[0]+" to "+dates.at(-1)+" · "+obs.length+" months" : well.value==="A"?"48 months of natural decline with small production fluctuations.":"A simulated intervention boosts production in month 33. Its effect fades over subsequent months.";
  function metric(id,value,unit) {el(id).innerHTML=value.toFixed(2)+" <em>"+unit+"</em>";}
  metric("mb",result.maeBase,"bbl/d");metric("ma",result.maeA,"bbl/d");metric("mm",result.maeM,"bbl/d");metric("di",result.di*100,"% / month");
  const scores=[["Arps",result.maeA],["Ridge regression",result.maeM],["Flat baseline",result.maeBase]];
  const best = Math.min(...scores.map(([,error])=>error));
  const winners = scores.filter(([,error])=>Math.abs(error-best)<1e-9).map(([name])=>name);
  const comparison = winners.join(", ")+" — lowest holdout MAE ("+best.toFixed(2)+" bbl/d). ";
  const note=well.value==="B" && result.n<=32?"The intervention first appears in the holdout period. Both models must forecast from pre-intervention production alone.":"Vary the holdout length to see how the time split affects the comparison.";
  el("insight").textContent="Trained on the first "+result.n+" months and forecast the last "+months+" months. "+comparison+note;
  el("rows").innerHTML=obs.map((v,i)=>"<tr><td>"+dates[i]+"</td><td>"+(i<result.n?"Training":"Holdout")+"</td><td>"+v.toFixed(1)+"</td><td>"+result.engineering[i].toFixed(1)+"</td><td>"+(i<result.n?"—":result.ml[i].toFixed(1))+"</td><td>"+(i<result.n?"—":result.baseline.toFixed(1))+"</td></tr>").join("");
  el("readout").textContent="Move the pointer over the plot to inspect monthly production.";draw();
}

for(const control of [well,hold,exponent]) control.addEventListener("input",refresh);
el("reset").onclick=()=>{well.value="A";selectionVersion++;hold.max=18;hold.value=12;exponent.value=.7;refresh();};
el("chart").addEventListener("pointermove",event=>{
  const i=hit(event.clientX-el("chart").getBoundingClientRect().left);
  el("readout").textContent=(well.value==="custom"?dates[i]:"Month "+(i+1)+"")+" · Observed "+obs[i].toFixed(1)+" · Arps "+result.engineering[i].toFixed(1)+(i>=result.n?" · Ridge "+result.ml[i].toFixed(1)+" · Baseline "+result.baseline.toFixed(1):"")+" bbl/d";
});
well.addEventListener("change",()=>selectionVersion++);
el("csv").addEventListener("change",async event=>{
  const file=event.target.files[0];
  if (!file) return;
  const version=++selectionVersion;
  const status=el("status");
  try {
    if (file.size>256*1024) throw new Error("The file exceeds 256 KB. Keep just the month and production columns for one well.");
    const history=parseHistory(await file.text());
    if (version!==selectionVersion) return;
    imported={...history,name:file.name};
    if (!Array.from(well.options).some(option=>option.value==="custom"))
      well.add(new Option("Imported well history","custom"));
    well.value="custom";refresh();
    status.textContent="Imported "+history.rates.length+" months. ";
  } catch(error) {
    if (version===selectionVersion) status.textContent="Import failed. "+error.message;
  } finally { if (version===selectionVersion) event.target.value=""; }
});
el("export").onclick=()=>{
  const text=forecastCSV(dates,obs,result,Number(exponent.value));
  const url=URL.createObjectURL(new Blob(["\uFEFF",text],{type:"text/csv;charset=utf-8"}));
  const link=document.createElement("a");
  link.href=url;link.download="subtervium-"+well.value+"-hold"+hold.value+"-b"+exponent.value+".csv";
  document.body.append(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
};
window.addEventListener("resize",()=>{geology();draw();});refresh();geology();

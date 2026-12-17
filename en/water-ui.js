// Generated from ../water-ui.js by localization/scripts.py.
"use strict";
const byId=id=>document.getElementById(id);
const settings=[
  ["muOil","Oil viscosity (mPa·s)",1,20,0.5,5],
  ["muWater","Water viscosity (mPa·s)",0.5,3,0.1,1],
  ["krOil","Oil endpoint relative permeability",0.1,1,0.05,0.8],
  ["krWater","Water endpoint relative permeability",0.1,1,0.05,0.4]
];
for (const [key,title,min,max,step,initial] of settings) {
  const label=document.createElement("label");label.htmlFor=key;label.textContent=title;
  const value=document.createElement("output");value.id=key+"Value";label.append(value);
  const input=document.createElement("input");
  Object.assign(input,{id:key,type:"range",min,max,step,value:initial});
  byId("settings").append(label,input);
}
function renderProfile(fit,time) {
  const x=v=>48+545*v, y=v=>207-180*v;
  const stop=Math.min(fit.front,1);
  const points=[];
  for(let i=0;i<=150;i++){
    const pos=stop*i/150;
    points.push([x(pos),y(i===150&&stop<1&&time>0?fit.shockSw:fit.saturation(pos))]);
  }
  if(stop<1) points.push([x(stop),y(.2)],[x(1),y(.2)]);
  const path=points.map(pair=>pair.join(",")).join(" ");
  let lines="";
  for(const s of [0,.2,.4,.6,.8,1])
    lines+='<line x1="48" x2="593" y1="'+y(s)+'" y2="'+y(s)+'" stroke="#d9e5e4"/><text x="41" y="'+(y(s)+4)+'" text-anchor="end">'+Math.round(100*s)+'%</text>';
  byId("profile").innerHTML=lines+'<polygon points="48,207 '+path+' 593,207" fill="#b5ddd8" opacity=".7"/><polyline points="'+path+"\" stroke=\"#08756f\" stroke-width=\"3\" fill=\"none\"/><text x=\"48\" y=\"234\">Injector 0</text><text x=\"593\" y=\"234\" text-anchor=\"end\">Producer 1</text>";
}
function update() {
  const params={pvi:Number(byId("pvi").value)};
  for(const [key] of settings){
    params[key]=Number(byId(key).value);byId(key+"Value").value=params[key].toFixed(2);
  }
  const fit=waterflood(params), percent=x=>(100*x).toFixed(1)+"%";
  byId("pvValue").value=params.pvi.toFixed(2)+" PV";
  byId("ratio").textContent=fit.ratio.toFixed(2);
  byId("breakthrough").textContent=fit.breakthrough.toFixed(3)+" PV";
  byId("cut").textContent=percent(fit.waterCut);
  byId("recovery").textContent=percent(fit.recovery);
  byId("phase").textContent=fit.front<1?"Before breakthrough. The front has reached "+percent(fit.front)+" of the distance between wells. Only oil is flowing at the producer.":"Water has reached the producer. The current water cut is "+percent(fit.waterCut)+".";
  renderProfile(fit,params.pvi);
  const values=[...new Set([1,params.muOil,20])].sort((a,b)=>a-b);
  byId("scenarios").innerHTML=values.map(muOil=>{
    const s=waterflood({...params,muOil});
    return "<tr><th>"+muOil+(muOil===params.muOil?" (current)":"")+"</th><td>"+s.breakthrough.toFixed(3)+"</td><td>"+percent(s.waterCut)+"</td><td>"+percent(s.recovery)+"</td></tr>";
  }).join("");
}
document.querySelector(".floodLayout").addEventListener("input",update);
byId("reset").onclick=()=>{for(const [key,,,,,v] of settings) byId(key).value=v;byId("pvi").value=.3;update();};
update();

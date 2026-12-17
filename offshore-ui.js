"use strict";
const pick=id=>document.getElementById(id);
const english=!document.documentElement.lang.startsWith("zh");
const words=(zh,en)=>english?en:zh;
const one=value=>value.toFixed(1);
const fields=["lengthKm","massRate","u","fraction","waxTemperature"];
const units=["km","kg/s","W/(m²·K)","%","°C"];

function plotRoute(length, threshold, normal, reduced) {
  const {sea,inlet}=tiebackConditions;
  const x=km=>54+520*km/length;
  const y=temp=>184-152*(temp-sea)/(inlet-sea);
  const svg=pick("routeChart");
  const label=(px,py,caption,anchor="end")=>
    `<text x="${px}" y="${py}" text-anchor="${anchor}">${caption}</text>`;
  let marks=label(44,17,"°C")+label(574,222,words("回接距离 / km","Tieback distance / km"));
  for(const temp of [4,25,50,70]) {
    marks+=`<path d="M54 ${y(temp)}H574" stroke="#d4e1e5"/>`+label(44,y(temp)+4,temp);
  }
  for(const km of [0,length/2,length]) marks+=label(x(km),203,km,"middle");
  marks+=`<path d="M54 ${y(threshold)} H574" stroke="#936718" stroke-width="2" stroke-dasharray="3 5"/>`;
  for(const [i,profile] of [normal,reduced].entries()) {
    const color=i?"#a44e36":"#096c78";
    const points=Array.from({length:101},(_,j)=>{
      const km=j*length/100;
      return x(km).toFixed(2)+","+y(profile.temperatureAt(km)).toFixed(2);
    }).join(" ");
    marks+=`<polyline points="${points}" fill="none" stroke="${color}" stroke-width="3" ${i?'stroke-dasharray="9 3"':""}/>`;
    if(profile.crossingKm!==null) marks+=`<circle cx="${x(profile.crossingKm)}" cy="${y(threshold)}" r="4.5" fill="${color}"/>`;
  }
  svg.innerHTML=marks;
}

function updateOffshore() {
  const values={};
  fields.forEach((id,i)=>{
    values[id]=pick(id).valueAsNumber;
    pick(id+"Value").value=values[id]+" "+units[i];
  });
  const normal=flowlineProfile(values);
  const reducedRate=values.massRate*values.fraction/100;
  const reduced=flowlineProfile({...values,massRate:reducedRate});
  const body=pick("thermalRows");
  body.replaceChildren();
  for(const [label,rate,p] of [[words("正常生产","Normal production"),values.massRate,normal],
      [words("降产","Turndown"),reducedRate,reduced]]) {
    const tr=body.insertRow();
    for(const value of [label,one(rate),one(p.outlet),(p.margin>0?"+":"")+one(p.margin),
      p.crossingKm===null?words("全程高于阈值","Above WAT throughout"):one(p.crossingKm)+" km"]) {
      tr.insertCell().textContent=value;
    }
  }
  pick("thermalResult").textContent=words("正常工况到站温度 "+one(normal.outlet)+" °C；降产至 "+values.fraction+"% 后为 "+one(reduced.outlet)+" °C。",
    "Arrival temperature is "+one(normal.outlet)+" °C at the normal rate and "+one(reduced.outlet)+" °C at "+values.fraction+"% of that rate.");
  plotRoute(values.lengthKm,values.waxTemperature,normal,reduced);
}
pick("thermalInputs").addEventListener("input",updateOffshore);
pick("thermalInputs").addEventListener("reset",()=>requestAnimationFrame(updateOffshore));
updateOffshore();

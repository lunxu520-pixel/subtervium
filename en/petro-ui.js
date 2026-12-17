// Generated from ../petro-ui.js by localization/scripts.py.
"use strict";
const element=id=>document.getElementById(id);
const percentage=value=>(value*100).toFixed(1)+"%";
const interval=bed=>bed.top+"–"+bed.base+" m";
const layerSelect=element("layer");
logBeds.forEach((bed,i)=>layerSelect.add(new Option(interval(bed),i)));
layerSelect.value="3";

function drawTracks(beds, settings) {
  const y=depth=>52+(depth-beds[0].top)*8;
  const starts=[72,257,442], width=154;
  let svg="";
  const columns=[
    {key:"phi",label:"Porosity φ",left:"0%",right:"30%",scale:v=>v/.30,color:"#287960",cut:settings.minPhi},
    {key:"rt",label:"True resistivity Rt",left:"1 Ω·m",right:"100 Ω·m",scale:v=>Math.log10(v)/2,color:"#9b642f"},
    {key:"sw",label:"Water saturation Sw",left:"0%",right:"100%",scale:v=>v,color:"#315c8c",cut:settings.maxSw}
  ];
  function label(x,cy,txt,anchor="start") {
    return `<text x="${x}" y="${cy}" text-anchor="${anchor}" fill="#334b52" font-size="13">${txt}</text>`;
  }
  svg+=label(58,20,"Depth (m)","end");
  for(const depth of [beds[0].top,...beds.map(b=>b.base)]) svg+=label(58,y(depth)+4,depth,"end");
  columns.forEach((col,j)=>{
    const left=starts[j], x=v=>left+width*col.scale(v);
    svg+=label(left,20,col.label)+label(left,43,col.left)+label(left+width,43,col.right,"end");
    let prev=null;
    for(const bed of beds) {
      const top=y(bed.top), bottom=y(bed.base);
      svg+=`<rect x="${left}" y="${top}" width="${width}" height="${bottom-top}" fill="${bed.included?"#e2f2e9":"#f7f9f8"}" stroke="#cad7d3"/>`;
      if(col.key==="sw" && bed.sw>1) {
        svg+=label(left+width-5,(top+bottom)/2+4,"Off scale","end");
        prev=null;
      } else {
        const current=x(bed[col.key]);
        svg+=`<path d="M${prev??current} ${top} H${current} V${bottom}" fill="none" stroke="${col.color}" stroke-width="2.6"/>`;
        prev=current;
      }
    }
    if(col.cut!==undefined) svg+=`<path d="M${x(col.cut)} 52 V292" stroke="#78634e" stroke-dasharray="4 4"/>`;
  });
  element("tracks").innerHTML=svg;
}

function refresh() {
  const settings={};
  for(const key of ["rw","m","n","minPhi","maxSw"]) {
    const v=element(key).valueAsNumber, threshold=key==="minPhi" || key==="maxSw";
    settings[key]=threshold?v/100:v;
    element(key+"-out").value=threshold?v+"%":(key==="rw"?v.toFixed(2)+" Ω·m":v.toFixed(1));
  }
  const {beds,net,gross}=interpretBeds(settings);
  element("net").textContent="Selected: "+net+" m out of "+gross+" m ("+percentage(net/gross)+")";
  drawTracks(beds,settings);
  const body=element("beds");
  body.replaceChildren();
  for(const bed of beds) {
    const row=body.insertRow();
    if(bed.included) row.className="pass";
    for(const value of [interval(bed),bed.base-bed.top,percentage(bed.phi),bed.rt,percentage(bed.sw),bed.included?"Included":bed.flags.join(", ")])
      row.insertCell().textContent=value;
  }
  const b=beds[Number(layerSelect.value)];
  element("readback").textContent=interval(b)+": Sw = ["+settings.rw+" / ("+b.phi+"^"+settings.m+" × "+b.rt+")]^(1/"+settings.n+") = "+percentage(b.sw)+". "+(b.included?"Included thickness: "+(b.base-b.top)+" m.":"Excluded: "+b.flags.join(", ")+". ");
}
element("settings").addEventListener("input",refresh);
element("settings").addEventListener("reset",()=>{layerSelect.value="3";requestAnimationFrame(refresh);});
layerSelect.addEventListener("change",refresh);
refresh();

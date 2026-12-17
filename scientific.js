"use strict";(function(){
 if(typeof document==="undefined"||!document.createElementNS)return;
 const t=(a,b)=>!document.documentElement.lang.startsWith("zh")?b:a;
 const esc=s=>String(s).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll('"',"&quot;");
 let uid=0;
 function save(name,blob){const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)}
 globalThis.deskSVG=svg=>{
 const copy=svg.cloneNode(true);
 copy.setAttribute("xmlns","http://www.w3.org/2000/svg");copy.setAttribute("width",svg.viewBox.baseVal.width);copy.setAttribute("height",svg.viewBox.baseVal.height);
 copy.style.background=getComputedStyle(document.body).getPropertyValue("--card");copy.style.transform="none";
 const src=svg.querySelectorAll("text,rect,line,path,polyline,polygon,circle");
 copy.querySelectorAll("text,rect,line,path,polyline,polygon,circle").forEach((n,i)=>{const cs=getComputedStyle(src[i]);for(const k of ["fill","stroke","font-family","font-size"])n.style.setProperty(k,cs.getPropertyValue(k))});
 save("subtervium.svg",new Blob([new XMLSerializer().serializeToString(copy)],{type:"image/svg+xml"}));
 };
 globalThis.ScientificChart=function(container,series,xt,yt,tick){
 const existing=container.id==="plot",id="sc"+(++uid);
 let root=container;
 if(existing){
 if(!container.parentElement.classList.contains("ds-sc")){root=document.createElement("div");container.before(root);root.append(container)}
 else root=container.parentElement;
 if(root.updateChart&&root.source===series[0].source){root.updateChart(tick);return}
 root.source=series[0].source;
 }
 root.classList.add("ds-sc");
 const svg=existing?container:document.createElementNS("http://www.w3.org/2000/svg","svg");
 const bar=document.createElement("div"),legend=document.createElement("div"),read=document.createElement("output");
 root.replaceChildren(bar,svg,legend,read);bar.className="ds-controls";legend.className="ds-key";
 svg.setAttribute("viewBox","0 0 680 282");svg.setAttribute("aria-label",yt+" / "+xt);svg.setAttribute("role","img");
 const colors=["#3383ed","#0ca99a","#a276e5","#cf608d","#6288b6","#0b86aa"];
 let view,log=[false,false],ref=null,points=[],drag=null,off=new Set();
 function btn(parent,name,fn){const b=document.createElement("button");b.type="button";b.textContent=name;b.onclick=()=>fn(b);parent.append(b);return b}
 function scale(k){if(!view)return;view=view.map((v,i)=>v+(view[i^1]-v)*(1-k)/2);draw()}
 btn(bar,"＋",()=>scale(.75));btn(bar,"−",()=>scale(1.3));btn(bar,t("复位","Reset"),()=>{view=null;draw()});
 for(let i=0;i<2;i++){
 const b=btn(bar,"log "+(i?"Y":"X"),b=>{log[i]=!log[i];b.setAttribute("aria-pressed",log[i]);view=null;draw()});
 if(i===0&&container.dataset?.logTime&&series.every(s=>s.p.every(p=>p[0]>0))){
   log[0]=true;b.setAttribute("aria-pressed","true");
 }
 b.disabled=!!container.dataset?.equalAxes||series.some(s=>s.p.some(p=>Number.isFinite(p[i])&&p[i]<=0));if(b.disabled)b.title=container.dataset?.equalAxes?"1:1":t("含非正值，无法取对数","Non-positive values");
 }
 const input=document.createElement("input");input.type="number";input.step="any";input.placeholder=t("Y 参考线","Y ref.");input.setAttribute("aria-label",input.placeholder+" · "+yt);bar.append(input);input.oninput=()=>{ref=input.valueAsNumber;draw()};
 btn(bar,"SVG",()=>deskSVG(svg));btn(bar,"CSV",()=>{
 const quote=v=>'"'+String(v??"").replaceAll('"','""')+'"';
 const rows=[["Series",xt,yt],...series.flatMap(s=>s.p.map(p=>[s.name,...p]))];
 save("series.csv",new Blob(["\ufeff"+rows.map(r=>r.map(quote).join(",")).join("\r\n")],{type:"text/csv;charset=utf-8"}));
 });
 if(root.requestFullscreen)btn(bar,"⛶",()=>document.fullscreenElement?document.exitFullscreen():root.requestFullscreen()).title=t("全屏","Fullscreen");
 series.forEach((s,i)=>{const b=btn(legend,"● "+s.name,b=>{if(off.has(i))off.delete(i);else if(off.size<series.length-1)off.add(i);b.setAttribute("aria-pressed",!off.has(i));draw()});b.style.borderLeft="4px solid "+colors[i%colors.length];b.setAttribute("aria-pressed","true")});
 const tr=(x,i)=>log[i]?Math.log10(x):x,inv=(x,i)=>log[i]?10**x:x;
 const fmt=x=>{
   const absolute=Math.abs(x);
   return absolute>=1e7||absolute>0&&absolute<1e-4?x.toExponential(3):String(Number(x.toPrecision(5)));
 };
 function draw(){
 if(!view){
 view=[Infinity,-Infinity,Infinity,-Infinity];for(const s of series)for(const p of s.p)if(p.every(Number.isFinite))for(let i=0;i<2;i++){const x=tr(p[i],i);view[2*i]=Math.min(view[2*i],x);view[2*i+1]=Math.max(view[2*i+1],x)}
 if(container.yExtent&&!log[1]){view[2]=container.yExtent[0];view[3]=container.yExtent[1]}
 if(!view.every(Number.isFinite)){view=null;svg.replaceChildren();read.textContent=t("无有效点","No valid points");return}
 for(const i of [0,2])if(view[i]===view[i+1]){const d=Math.max(.01,Math.abs(view[i])*.02);view[i]-=d;view[i+1]+=d}
 }
 // Opt-in equal scales keep engineering circles circular on the 550 × 186 plot.
 if(container.dataset?.equalAxes){
   const [a,b,c,d]=view,m=(a+b)/2,n=(c+d)/2,s=1.05*Math.max((b-a)/550,(d-c)/186);
   if(Math.abs((b-a)/(d-c)-550/186)>1e-6){
     view=[m-275*s,m+275*s,n-93*s,n+93*s];
   }
 }
 const [l,r,b,h]=view,x=v=>90+(tr(v,0)-l)*550/(r-l),y=v=>224-(tr(v,1)-b)*186/(h-b);
 let html=`<defs><clipPath id="${id}"><rect x="89" y="37" width="552" height="188"/></clipPath></defs><g font-size="14" fill="var(--ink)"><text x="10" y="19">${esc(yt)}</text><text x="365" y="275" text-anchor="middle">${log[0]?"log₁₀ · ":""}${esc(xt)}</text>`;
 for(let i=0;i<=4;i++){
 const u=90+i*137.5,v=224-i*46.5;
 html+=`<path d="M90 ${v}h550M${u} 38v186" stroke="var(--line)"/><text x="82" y="${v+4}" text-anchor="end">${fmt(inv(b+(h-b)*i/4,1))}</text><text x="${u}" y="247" text-anchor="${i===4?"end":"middle"}">${fmt(inv(l+(r-l)*i/4,0))}</text>`;
 }
 html+=`</g><g clip-path="url(#${id})">`;points=[];
 series.forEach((s,i)=>{
 if(off.has(i))return;
 const col=colors[i%colors.length];let d="",move=true;
 s.p.forEach(([a,c],j)=>{if(!Number.isFinite(a)||!Number.isFinite(c)){move=true;return}const u=x(a),v=y(c);
 if(u>=89&&u<=641&&v>=37&&v<=225)points.push([u,v,s.name,a,c]);
 if(s.dots||s.p.length===1||(j===tick&&i===0))html+=`<circle cx="${u}" cy="${v}" r="${j===tick&&i===0?5:3}" fill="${col}"/>`;
 if(!s.dots){d+=(move?"M":"L")+u.toFixed(3)+" "+v.toFixed(3);move=false}});
 if(d&&!existing)for(const line of d.split("M").filter(Boolean))html+=`<polyline points="${line.replaceAll("L"," ")}" fill="none" stroke="${col}" stroke-width="2.5"/>`;
 else if(d)html+=`<path d="${d}" fill="none" stroke="${col}" stroke-width="2.5"/>`;
 });
 if(Number.isFinite(ref)&&Number.isFinite(y(ref)))html+=`<path d="M90 ${y(ref)}h550" stroke="var(--muted)" stroke-width="2" stroke-dasharray="6 4"/>`;
 svg.innerHTML=html+`</g><circle r="5" fill="var(--link)" visibility="hidden"/>`;
 read.textContent=t("悬停读数 · 拖动平移","Hover to inspect · drag to pan");
 }
 root.updateChart=i=>{tick=i;draw()};
 const pos=e=>new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());
 svg.onpointerdown=e=>{if(!view)return;drag=pos(e);svg.setPointerCapture(e.pointerId)};
 svg.onlostpointercapture=()=>drag=null;
 svg.onpointermove=e=>{const {x,y}=pos(e);if(drag){const dx=(drag.x-x)*(view[1]-view[0])/550,dy=(y-drag.y)*(view[3]-view[2])/186;drag={x,y};view=view.map((v,i)=>v+(i<2?dx:dy));draw();return}
 let d=Infinity,p;for(const a of points){const q=(a[0]-x)**2+(a[1]-y)**2;if(q<d){d=q;p=a}}
 if(p){const n=svg.lastElementChild;n.setAttribute("cx",p[0]);n.setAttribute("cy",p[1]);n.setAttribute("visibility","visible");read.textContent=p[2]+" · "+xt+" = "+Number(p[3].toPrecision(10))+" · "+yt+" = "+Number(p[4].toPrecision(10))}};
 draw();
 };
})();
"use strict";
(function(){
 const {t,fmt:f,esc,en,table}=Phase3Learn;
 const bi=x=>typeof x!=="string"?x:x.split("|")[+en]??x.split("|")[0];
 const line=(x,y,a,b,col="#93acb4",w=1)=>`<line x1="${x}" y1="${y}" x2="${a}" y2="${b}" stroke="${col}" stroke-width="${w}"/>`;
 const label=(x,y,s,col="#234654",anchor="middle")=>`<text x="${x}" y="${y}" text-anchor="${anchor}" fill="${col}">${esc(bi(s))}</text>`;
 const box=(x,y,w,h,color,extra="")=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${color}" ${extra}/>`;
 const dot=(x,y,r,col)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${col}"/>`;
 const svg=(s,h=330)=>`<svg viewBox="0 0 800 ${h}" class="ew-drawing" role="group">${s}</svg>`;
 const poly=(points,color,width=2)=>`<polyline points="${points.map(a=>a.join(",")).join(" ")}" stroke="${color}" stroke-width="${width}" fill="none"/>`;
 const control=(id,title,n,i=0,play=false)=>`<label>${title} <output id="ev-val">${i}</output><input type="range" id="${id}" min="0" max="${n}" value="${i}"></label>${play?`<button id="ev-play">${t("播放","Play")}</button>`:""}`;
 const click=(i,content,name)=>`<g role="button" tabindex="0" data-pick="${i}" aria-label="${esc(bi(name))}">${content}</g>`;
 function logView(rows,idx){
   let s="",n=rows.length;
   const y=i=>54+400*(rows[i][0]-rows[0][0])/(rows[n-1][0]-rows[0][0]);
   const tracks=[["GR",1,0,180],["log Rt",2,-1,3],["RHOB",3,1.8,3],["NPHI",4,-.1,.5],["DT",5,40,160],["φe",9,0,.4],["Sw",10,0,1]];
   s+=label(27,18,"MD m");
   for(let j=0;j<=5;j++)s+=label(28,58+80*j,f(rows[0][0]+j*(rows[n-1][0]-rows[0][0])/5));
   for(const [j,[name,k,lo,hi]] of tracks.entries()){
     const x=62+88*j;s+=box(x,54,86,400,j%2?"#f1f7f6":"#f9fbfb")+label(x+43,18,name)+label(x+43,39,lo+" / "+hi,"#5b757c");
     for(let i=0;i<=5;i++)s+=line(x,54+80*i,x+86,54+80*i,"#d9e6e7");
     let d="",move=true;
     rows.forEach((r,i)=>{if(r[k]===null){move=true;return;}
       const a=k===2?Math.log10(r[k]):r[k];if(!Number.isFinite(a)){move=true;return;}
       if(i&&r[14].includes("GAP")&&rows[i-1][14].includes("GAP"))move=true;
       d+=(move?"M":"L")+(x+86*Eng.bound((a-lo)/(hi-lo))).toFixed(2)+" "+y(i).toFixed(2);move=false;});
     s+=`<path d="${d}" fill="none" stroke="${["#207444","#9a4f2a","#bf4f36","#1869a1","#9361a4","#04625f","#13518a"][j]}" stroke-width="1.8"/>`;
   }
   s+=label(709,19,"岩性|Rock")+label(765,19,"流体|Fluid");
   rows.forEach((r,i)=>{
     const y0=i?(y(i-1)+y(i))/2:54,y1=i===n-1?454:(y(i)+y(i+1))/2;
     const fluid=r[13][0];
     s+=box(680,y0,55,y1-y0,r[6]==null?"#d9dce0":r[6]>.5?"#766f61":r[6]>.2?"#ccad79":"#f1cf86")+box(739,y0,52,y1-y0,({"气":"#d45733","水":"#448ecd","油":"#168169"})[fluid]||"#e0e6e5");
   });
   s+=line(55,y(idx),796,y(idx),"#0d3345",2);
   return svg(s,470)+`<p>${t("岩性由浅黄砂岩过渡到褐色泥岩。流体候选绿为油、橙为气、蓝为水，灰为未判定。","Rock ranges from pale sand to dark shale. Candidate fluids use green for oil, orange for gas, blue for water and grey for unclassified.")}</p>`;
 }
 function network(r,id,pick){
   const process=id==="process",nodes=process?r.paths.map(a=>a[0]):r.network.nodes;
   const coords=process?[[100,155],[300,50],[515,50],[300,155],[515,155],[515,265],[705,220],[705,275],[705,330]]:nodes.map((_,i)=>[100+200*(i%4),45+110*Math.floor(i/4)]);
   const links=process?[[0,1],[1,2],[0,3],[3,4],[0,5],[1,5],[3,5],[5,6],[5,7],[5,8]]:r.network.links;
   let s=`<defs><marker id="ew-arrow" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto"><path d="M0 0L6 3L0 6Z" fill="#247868"/></marker></defs>`;
   links.forEach(([a,b],j)=>{
     const [x,y]=coords[a],[X,Y]=coords[b],turn=process&&b===5?x+85+15*j:Math.abs(X-x)>210?x: (X+x)/2;
     const end=X>x?X-82:X+82;
     const d=Math.abs(X-x)>210&&!process?`M${x} ${y+22}V${y+53}H${X}V${Y-24}`:`M${x} ${y}H${turn}V${Y}H${end}`;
     s+=`<path d="${d}" fill="none" stroke="${r.network?.down.includes(a)?"#c35036":"#247868"}" stroke-width="2" marker-end="url(#ew-arrow)"/>`;
   });
   nodes.forEach((z,i)=>{const [x,y]=coords[i];s+=click(i,box(x-80,y-22,160,44,r.network?.down.includes(i)?"#a84630":i===pick?"#123c52":"#166c62",'rx="7"')+label(x,y+(process?-2:5),z,"white")+(process?label(x,y+14,f(r.paths[i][1])+" kg/s","#cbf9ed"):""),z);});
   const a=r.tables[0];return svg(s,365)+table(a.cols.map(k=>bi(k[0])+" "+(k[1]||"")),[a.rows[pick].map(x=>typeof x==="number"?f(x):bi(x))]);
 }
 function atlas(r,pick){
   if(!r.cases.length)return `<p>${t("没有匹配的记录","No matching records")}</p>`;
   let s=box(0,0,800,400,"#e2f2f5",'rx="9"');
   const X=x=>(x+180)*800/360,Y=y=>(90-y)*400/180;
   for(let i=-150;i<180;i+=30)s+=line(X(i),0,X(i),400,"#cbdee1");
   for(let i=-60;i<=60;i+=30)s+=line(0,Y(i),800,Y(i),"#cbdee1");
   for(const p of [[[-168,66],[-142,70],[-109,73],[-79,75],[-61,56],[-52,47],[-75,40],[-81,25],[-89,30],[-96,19],[-80,9],[-92,12],[-107,22],[-125,48],[-131,58]],[[-81,8],[-64,12],[-50,2],[-35,-6],[-40,-23],[-54,-36],[-66,-55],[-75,-43],[-72,-17]],[[-17,15],[-10,33],[10,37],[33,31],[52,12],[43,-6],[34,-25],[18,-35],[9,-20],[9,0],[-6,5]],[[-9,36],[-9,44],[7,54],[5,61],[21,71],[43,67],[65,70],[100,77],[161,68],[179,63],[145,45],[121,40],[122,23],[105,20],[107,9],[99,8],[90,22],[77,7],[66,25],[45,30],[42,42],[28,41],[15,45]],[[113,-23],[125,-14],[137,-17],[144,-10],[154,-28],[148,-39],[132,-32],[115,-35]],[[-73,78],[-25,83],[-20,71],[-46,60]]])s+=`<polygon points="${p.map(([x,y])=>X(x)+","+Y(y)).join(" ")}" fill="#94b9ad"/>`;
   r.cases.forEach((a,i)=>{const x=X(a[2]),y=Y(a[3]);s+=click(i,dot(x,y,10,i===pick?"#bc5128":"#0b5062")+label(x,y+4,i+1,"white"),a[0]);});
   const a=r.cases[pick];return svg(s,400)+`<div class="ew-actions">${r.cases.map((v,i)=>`<button data-pick="${i}">${i+1} · ${esc(bi(v[0]))}</button>`).join("")}</div><h3>${esc(bi(a[0]))} · ${esc(bi(a[1]))} · ${a[5]}${a[4]} m</h3>`+table([t("档案","Attribute"),t("记录","Evidence")],a.slice(6,14).map((v,i)=>[bi(r.tables[0].cols[i+3][0]),v==="?"?t("未核实","Unknown"):bi(v)]))+`<a href="${esc(a[15])}">${esc(a[14])} ↗</a>`;
 }
 function projection(id,r,index,angle,property,layer,view="iso",perspective=false,range,field=false){
   const rot=(view==="front"||view==="top"?0:view==="side"?90:angle)*Math.PI/180,c=Math.cos(rot),s=Math.sin(rot);
   const pitch=view==="top"?Math.PI/2:view==="iso"?.42:0,cp=Math.cos(pitch),sp=Math.sin(pitch);
   const pr=(x,y,z)=>{
     const a=x*c-y*s,b=x*s+y*c,depth=b*cp-z*sp,k=perspective?900/(900-depth):1;
     return [320+1.25*a*k,158+(b*sp+z*cp)*k];
   };
   let html="";
   if(id==="geomechanics"){
     const pts=Eng.arr(8,i=>pr(i&1?68:-68,i&2?68:-68,i&4?64:-64));
     pts.forEach((a,i)=>[1,2,4].forEach(n=>{if(!(i&n))html+=line(...a,...pts[i+n],"#3b7278",2);}));
     for(let i=0;i<3;i++){
       const sign=r.stress[i]<0?-1:1,u=84+Math.min(60,Math.abs(r.stress[i])),vec=d=>pr(i===0?d:0,i===1?d:0,i===2?d:0);
       for(const j of [-1,1]){const a=vec(j*u),b=vec(j*70);html+=line(...a,...b,["#ba512d","#23726a","#355d9d"][i],5)+dot(...(sign>0?b:a),5,"#113d50");}
       html+=label(...vec(u+14),["SH′","Sh′","Sv′"][i]+" "+f(r.stress[i])+" MPa");
     }
     return svg(html,335);
   }
   if(id==="completion"){
     const rows=r.tables[0].rows,md=rows.at(-1)[0];
     const a=rows.map(([d,x,y,z])=>{const [X,Y]=pr(x*210/md,y*210/md,245*z/md);return [X,view==="top"?Y:Y-112];});
     return svg(line(364,46,364,304)+poly(a,"#0f7768",5)+dot(...a[index],7,"#de7243")+label(110,60,"MD "+f(rows[index][0])+" m")+label(110,88,"TVD "+f(rows[index][3])+" m"),360);
   }
   const reservoir=id==="reservoir",cells=reservoir?r.fields[index][property]:r.cells.map(a=>a[property]);
   const [lo,hi]=range||[Math.min(...cells),Math.max(...cells)];
   const u=({p:"MPa",k:"mD",oil:"m³"})[property],unit=u?Eng.unit(u,field):"";
   const display=x=>f(u?Eng.convert(x,u,field):x);
   const quantity=({p:"P",sw:"Sw",k:"k",oil:"STOIIP",phi:"φ"})[property]+(unit?" / "+unit:"");
   const color=v=>`hsl(${205-180*(v-lo)/(hi-lo||1)} 55% 47%)`;
   const order=Eng.arr(cells.length,i=>i).sort((i,j)=>Math.floor(j/48)-Math.floor(i/48)+(s*(i%8-j%8)+c*(Math.floor(i/8)%6-Math.floor(j/8)%6))*.02);
   for(const i of order){
     const x=(i%8-4)*32,y=(Math.floor(i/8)%6-3)*32,z=Math.floor(i/48);
     if(z<layer)continue;
     const corners=[[x,y],[x+31,y],[x+31,y+31],[x,y+31]];
     const face=(dz)=>corners.map(([X,Y])=>pr(X,Y,z*35-38+dz));
     const top=face(0),base=face(33),name="I "+(i%8+1)+" · J "+(Math.floor(i/8)%6+1)+" · K "+(z+1)+" · "+quantity+" = "+display(cells[i]);
     const polygon=pts=>`<polygon points="${pts.map(q=>q.join(",")).join(" ")}" fill="${color(cells[i])}" stroke="#eaf3ff" stroke-width=".6"><title>${esc(name)}</title></polygon>`;
     html+=`<g data-cell="${i}" aria-label="${esc(name)}">`;
     if(view!=="top")for(const j of [s>0?1:3,c>0?2:0]){
       const k=(j+1)%4;html+=polygon([top[j],top[k],base[k],base[j]]);
     }
     html+=polygon(top)+"</g>";
   }
   for(let j=0;j<60;j++)html+=box(596+j*3,272,3.1,9,color(lo+(hi-lo)*j/59));
   for(let j=0;j<48;j++)html+=box(596+j%8*23,90+Math.floor(j/8)*23,22,22,color(cells[j+48*layer]),`data-slice="${j+48*layer}"`);
   html+=label(690,69,t("水平切片","Horizontal slice")+" "+(layer+1))+label(690,255,quantity)+label(596,303,display(lo),"#234654","start")+label(776,303,display(hi),"#234654","end");
   if(!reservoir){
     const w=430/r.cut.length;r.cut.forEach((a,i)=>a.slice(1).forEach((v,j)=>html+=box(165+i*w,348+18*j,w,17,`hsl(${205-180*Eng.bound((v-.08)/.27)} 56% 46%)`)));
     html+=label(380,338,t("沿方位剖面 φ","Porosity section")+" · "+r.v.az+"°");
   }
   return svg(html,reservoir?330:420);
 }
 let timer;
 function clear(){clearInterval(timer);timer=null;}
 function mount(root,id,r,field=false){
   clear();root.replaceChildren();
   const animated=["reservoir","completion","robotics","environment"].includes(id),grid=["geology","reservoir"].includes(id),rot=grid||["completion","geomechanics"].includes(id),n=id==="reservoir"?r.fields.length:r.tables[0].rows.length;
   if(!rot&&!animated&&!["atlas","equipment","process","logs"].includes(id))return;
   // Reuse a single range across all frames so a colour always means the same value.
   const ranges={};
   if(id==="reservoir")for(const prop of ["p","sw"]){
     let lo=Infinity,hi=-Infinity;
     for(const a of r.fields)for(const v of a[prop]){lo=Math.min(lo,v);hi=Math.max(hi,v)}
     ranges[prop]=[lo,hi];
   }
   const props=id==="reservoir"?[["p","P ("+Eng.unit("MPa",field)+")"],["sw","Sw"]]:[["phi","φ"],["k","k (mD)"],["oil","STOIIP ("+Eng.unit("m³",field)+")"]];
   const picker=grid?`<div class="ew-actions ev-picker">${["I","J","K"].map((axis,i)=>`<label>${axis}<select id="ev-${axis}">${Eng.arr([8,6,3][i],j=>`<option value="${j}">${j+1}</option>`).join("")}</select></label>`).join("")}<button id="ev-query">${t("定位网格","Inspect cell")}</button><output id="ev-cell"></output></div>`:"";
   root.innerHTML=`<div class="ew-actions">${animated||id==="logs"?control("ev-i",t("记录","Sample"),n-1,0,animated):""}${rot?`<label>${t("视角","Rotation")} <input id="ev-a" type="range" min="0" max="360" value="30"></label><select id="ev-camera" aria-label="View"><option value="iso">${t("自由旋转","Orbit")}</option><option value="front">${t("正视","Front")}</option><option value="side">${t("侧视","Side")}</option><option value="top">${t("俯视","Top")}</option></select><label><input type="checkbox" id="ev-persp">${t("透视","Perspective")}</label>`:""}${grid?`<select aria-label="Property" id="ev-p">${props.map(([k,n])=>`<option value="${k}">${n}</option>`).join("")}</select><label>${t("切层","Layer")}<input id="ev-layer" type="range" min="0" max="2" value="0"></label>`:""}<button id="ev-minus">−</button><button id="ev-plus">＋</button><button id="ev-reset">${t("复位","Reset")}</button><button id="ev-svg">SVG</button>${grid?`<label>${t("不透明度","Opacity")}<input type="range" id="ev-opacity" min="15" max="100" value="100"></label>`:""}</div>${picker}<div id="ev-visual"></div><div id="ev-trace"></div><div id="ev-probe"></div>`;
   const q=k=>root.querySelector("#ev-"+k);
   let pick=0,zoom=1,dx=0,dy=0,start=null,selected=null;
   let prior=null,traceKey="";
   // The solver writes one field per recorded time, including the initial condition.
   function trace(){
     if(!grid||!q("trace"))return;
     const el=q("trace"),prop=q("p").value,key=selected+"-"+prop;
     if(traceKey===key)return;
     traceKey=key;el.replaceChildren();
     if(selected==null||id!=="reservoir")return;
     const j=+selected,unit=prop==="p"?"MPa":"",name=unit?"P · "+Eng.unit(unit,field):"Sw";
     const points=result=>result.fields.map((a,i)=>[result.tables[0].rows[i][0],Eng.convert(a[prop][j],unit,field)]);
     const series=[{name:t("当前","Current")+" · "+name,p:points(r)}];
     if(prior?.fields?.[0]?.[prop]?.length===r.fields[0][prop].length)series.push({name:t("基准","Baseline")+" · "+name,p:points(prior)});
     const header=document.createElement("strong"),chart=document.createElement("div");
     header.textContent=t("单元时间序列","Cell history")+" · "+coords(j);
     el.append(header,chart);Phase3Learn.plot(chart,series,"t · d",name);
   }
   function coords(j){return "I "+(j%8+1)+" · J "+(Math.floor(j/8)%6+1)+" · K "+(Math.floor(j/48)+1)}
   function inspect(j){
     selected=String(j);
     q("I").value=j%8;q("J").value=Math.floor(j/8)%6;q("K").value=Math.floor(j/48);
     q("layer").value=q("K").value;draw();
   }
   if(grid)q("query").onclick=()=>inspect(+q("I").value+8*q("J").value+48*q("K").value);
   function viewport(){
     const svg=q("visual")?.querySelector?.("svg");if(!svg)return;
     const [w,h]=svg.dataset.initial?.split(" ").map(Number)||[svg.viewBox.baseVal.width,svg.viewBox.baseVal.height];
     svg.dataset.initial=w+" "+h;
     svg.setAttribute("viewBox",[(w-w/zoom)/2+dx,(h-h/zoom)/2+dy,w/zoom,h/zoom].join(" "));
     if(grid){
       svg.querySelectorAll("[data-cell]").forEach(el=>el.style.opacity=q("opacity").value/100);
       const cell=svg.querySelector('[data-cell="'+selected+'"]');
       if(!cell){q("cell").textContent=t("点击网格查询 I / J / K · 示意比例","Select a cell for I / J / K · schematic scale");return;}
       const j=+selected,i=+(q("i")?.value||0);
       const value=(x,u)=>f(Eng.convert(x,u,field))+" "+Eng.unit(u,field);
       q("cell").textContent=coords(j)+" · "+(id==="reservoir"
         ? "t "+f(r.tables[0].rows[i][0])+" d · P "+value(r.fields[i].p[j],"MPa")+" · Sw "+f(r.fields[i].sw[j])
         : "φ "+f(r.cells[j].phi)+" · k "+value(r.cells[j].k,"mD")+" · Sw "+f(r.cells[j].sw)+" · STOIIP "+value(r.cells[j].oil,"m³"));
       cell.querySelectorAll("polygon").forEach(n=>{n.style.stroke="#081528";n.style.strokeWidth=2});
       const tile=svg.querySelector('[data-slice="'+j+'"]');
       if(tile){tile.setAttribute("stroke","#081528");tile.setAttribute("stroke-width",3)}
     }
   }
   if(q("plus")){
     q("plus").onclick=()=>{zoom=Math.min(8,zoom*1.25);viewport()};
     q("minus").onclick=()=>{zoom=Math.max(.5,zoom/1.25);viewport()};
     q("reset").onclick=()=>{zoom=1;dx=dy=0;selected=null;if(grid)q("layer").value=0;if(rot){q("camera").value="iso";q("a").value=30;q("persp").checked=false}draw()};
     q("svg").onclick=()=>{const svg=q("visual").querySelector("svg");if(svg)globalThis.deskSVG?.(svg)};
     const box=q("visual");
     box.onpointerdown=e=>{if(e.target.closest("[data-pick]"))return;start=[e.clientX,e.clientY,dx,dy,e.target.closest("[data-cell]")?.dataset.cell??e.target.dataset.slice];box.setPointerCapture(e.pointerId)};
     box.onpointermove=e=>{if(!start)return;const scale=800/box.clientWidth/zoom;dx=start[2]+(start[0]-e.clientX)*scale;dy=start[3]+(start[1]-e.clientY)*scale;viewport()};
     box.onpointerup=e=>{if(start&&start[4]!=null&&Math.hypot(e.clientX-start[0],e.clientY-start[1])<4){inspect(+start[4])}start=null};
     box.onpointercancel=()=>start=null;
   }
   function draw(){
     const i=+(q("i")?.value||0),rows=r.tables[0].rows,a=rows[i];
     if(q("val"))q("val").textContent=(i+1)+" / "+n;
     let html="";
     if(rot)html=projection(id,r,i,+q("a").value,q("p")?.value,+q("layer")?.value,q("camera")?.value,q("persp")?.checked,ranges[q("p")?.value],field);
     if(id==="logs")html=logView(rows,i);
     if(id==="atlas")html=atlas(r,pick);
     if(["equipment","process"].includes(id))html=network(r,id,pick);
     if(id==="robotics"){
       const xy=([x,y])=>[45+700*x/r.v.length,253-y*2.5],pos=xy(a.slice(1));
       html=svg(box(0,0,800,330,"#103e54")+poly(r.route.map(xy),"#9bc3c6",9)+poly(rows.slice(0,i+1).map(v=>xy(v.slice(1))),"#77eacc",3)+r.events.map(e=>dot(...xy(e),6,"#fa995c")).join("")+dot(...pos,10,"white")+label(700,92,t("管汇与采油树","Manifold & tree"),"white")+label(200,39,r.v.type.toUpperCase()+" · "+f(a[0])+" s · "+f(a[5])+" kWh","white"));
     }
     if(id==="environment"){
       const x=400+Eng.bound(a[2]*12,-150,150),y=125-Eng.bound(a[4]*12,-90,90);
       const trace=Eng.arr(200,j=>[4*j,125-rows[(1024+i+j-100)%1024][1]*12]);
       const a0=r.tables[3].rows;
       html=svg(box(0,0,800,330,"#153950")+poly(trace,"#73e0cb",3)+poly(a0.map((v,j)=>[j*20,270+40*(v[1]/r.v.depth-1)]),"#e1bf83",4)+line(392,267,x,y,"#82a6ad")+`<g transform="translate(${x} ${y}) rotate(${a[6]})">${box(-58,-12,116,24,"#f5b361")}${box(-29,-33,58,22,"#f5f8f7")}</g>`+label(22,30,t("时间剖面 · 横向为时间偏移","Temporal trace · horizontal time lag"),"white","start")+label(400,307,t("海床与设施位置示意","Seabed and facility sketch"),"white"));
     }
     q("visual").innerHTML=html;viewport();trace();
     if(animated||id==="logs"){
       const cols=r.tables[0].cols;
       q("probe").innerHTML=table(cols.map(([k,u])=>bi(k)+(u?" / "+Eng.unit(u,field):"")),[a.map((x,j)=>typeof x==="string"?bi(x):f(Eng.convert(x,cols[j][1],field)))]);
     }
   }
   root.oninput=e=>{
     if(e.target.closest?.(".ev-picker"))return;
     if(grid&&e.target===q("layer")){selected=null;q("K").value=q("layer").value}
     if(rot&&e.target===q("a"))q("camera").value="iso";draw()};
   root.onclick=e=>{const a=e.target.closest("[data-pick]");if(a){pick=+a.dataset.pick;draw();}};
   root.onkeydown=e=>{if(e.key==="Enter"&&e.target.hasAttribute("data-pick")){pick=+e.target.dataset.pick;draw();}};
   if(q("play"))q("play").onclick=()=>{if(timer){clear();q("play").textContent=t("播放","Play");return;}
     q("play").textContent=t("暂停","Pause");timer=setInterval(()=>{q("i").value=(+q("i").value+Math.max(1,Math.floor(n/300)))%n;draw();},n<30?350:80);};
   draw();
   return baseline=>{prior=baseline;traceKey="";trace()};
 }
 globalThis.EngViews={mount,clear,bi};
})();

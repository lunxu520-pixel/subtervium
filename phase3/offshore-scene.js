"use strict";
globalThis.OffshoreScene=function(canvas,onPick){
 const hit=document.createElement("canvas"),ctx=canvas.getContext("2d"),hc=hit.getContext("2d",{willReadFrequently:true});
 const ids=Object.keys(OffshoreCatalog.equipment), sea=0, floor=-4.6;
 const palette={ship:"#cd784a",deck:"#e9d6a7",steel:"#6a98aa",tree:"#edb74d",pipe:"#e7a152",control:"#43c9bc",drill:"#94bada"};
 let angle=15,pitch=17,current="tree",down,zoom=1,panX=0,panY=0,perspective=false;
 const t=Phase3Learn.t;
 const tools=document.createElement("div");tools.className="ds-scene";
 canvas.after(tools);
 function action(text,fn){const el=document.createElement("button");el.type="button";el.textContent=text;el.onclick=()=>{fn();draw()};tools.append(el);return el}
 for(const [name,yaw,elev] of [[t("正视","Front"),0,0],[t("侧视","Side"),90,0],[t("俯视","Top"),0,90]]){
   action(name,()=>{angle=yaw;pitch=elev;panX=panY=0});
 }
 action("＋",()=>zoom=Math.min(4,zoom*1.2));action("−",()=>zoom=Math.max(.5,zoom/1.2));
 const mode=action(t("透视","Perspective"),()=>{perspective=!perspective;mode.setAttribute("aria-pressed",perspective)});
 action("PNG",()=>{const a=document.createElement("a");a.download="offshore-schematic.png";a.href=canvas.toDataURL();a.click()});
 const help=document.createElement("small");help.textContent=t("教学示意 · 拖动旋转，Shift + 拖动平移。","Teaching schematic · Drag to rotate. Shift + drag to pan.");tools.append(help);
 new MutationObserver(()=>draw()).observe(document.documentElement,{attributes:true,attributeFilter:["data-theme"]});
 function draw(){
   const w=Math.max(240,canvas.clientWidth),h=Math.max(290,Math.min(530,w*.59)),dpr=Math.min(window.devicePixelRatio||1,2);
   canvas.style.height=h+"px";canvas.width=hit.width=Math.round(w*dpr);canvas.height=hit.height=Math.round(h*dpr);
   for(const c of [ctx,hc]){c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,w,h);c.lineCap="round";c.lineJoin="round";}
   const a=angle*Math.PI/180,b=pitch*Math.PI/180,ca=Math.cos(a),sa=Math.sin(a),cb=Math.cos(b),sb=Math.sin(b);
   const raw=([x,y,z])=>{const front=x*sa+y*ca;return [x*ca-y*sa,front*sb-z*cb,front*cb+z*sb];};
   const corners=[];for(const x of [-6.5,6.5])for(const y of [-3,3])for(const z of [floor-.15,2.5])corners.push(raw([x,y,z]));
   const min=i=>Math.min(...corners.map(p=>p[i])),max=i=>Math.max(...corners.map(p=>p[i]));
   const scale=zoom*Math.min((w-20)/(max(0)-min(0)),(h-22)/(max(1)-min(1))),ox=panX+w/2-scale*(min(0)+max(0))/2,oy=panY+h/2-scale*(min(1)+max(1))/2;
   const project=v=>{const [x,y,d]=raw(v);const k=perspective?32/(32-d):1;return [ox+x*scale*k,oy+y*scale*k,d];};
   const night=document.documentElement.dataset.theme==="dark";const bg=ctx.createLinearGradient(0,0,0,h);bg.addColorStop(0,night?"#163b5c":"#d6e6e3");bg.addColorStop(.42,night?"#12516f":"#91b4bf");bg.addColorStop(1,night?"#071427":"#27495a");ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);
   const parts=[];
   function part(id,vs,color,width=0){
     const points=vs.map(project),depth=points.reduce((n,p)=>n+p[2],0)/points.length;
     parts.push({id,points,depth,color,width});
   }
   function plane(z,color){part(null,[[-6,-2.6,z],[6,-2.6,z],[6,2.6,z],[-6,2.6,z]],color);}
   // Paint reference planes before interactive geometry so submerged equipment stays visible.
   function path(c,points,close){c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));if(close)c.closePath();}
   plane(floor-.1,night?"#193c51":"#54706d");plane(sea,"rgba(180,235,241,.22)");
   for(const p of parts){path(ctx,p.points,true);ctx.fillStyle=p.color;ctx.fill();ctx.strokeStyle="#a9c8c4";ctx.lineWidth=.7;ctx.stroke();}parts.length=0;
   for(let x=-6;x<=6;x++){path(ctx,[[x,-2.6,floor],[x,2.6,floor]].map(project));ctx.strokeStyle="#789293";ctx.lineWidth=.6;ctx.stroke();}
   function line(id,pts,color,width){for(let i=1;i<pts.length;i++)part(id,[pts[i-1],pts[i]],color,width);}
   function box(id,x,y,z,dx,dy,dz,color){
     const xs=[x-dx/2,x+dx/2],ys=[y-dy/2,y+dy/2];
     const bottom=[[xs[0],ys[0],z],[xs[1],ys[0],z],[xs[1],ys[1],z],[xs[0],ys[1],z]],top=bottom.map(([i,j])=>[i,j,z+dz]);
     for(let i=0;i<4;i++){const j=(i+1)%4;part(id,[bottom[i],bottom[j],top[j],top[i]],color);}
     part(id,top,color);
   }
   function cylinder(id,x,y,z,r,height,color){
     const ring=Array.from({length:12},(_,i)=>[x+r*Math.cos(i*Math.PI/6),y+r*Math.sin(i*Math.PI/6),z]),top=ring.map(([x,y])=>[x,y,z+height]);
     ring.forEach((p,i)=>{const j=(i+1)%ring.length;part(id,[p,ring[j],top[j],top[i]],color);});part(id,top,color);
   }
   // Ship-shaped bow, topsides and living quarters.
   const hull=[[.9,-.8],[3.5,-.8],[4.45,-.15],[3.5,.5],[.9,.5]],deck=hull.map(([x,y])=>[x,y,.32]);
   hull.forEach(([x,y],i)=>{const j=(i+1)%hull.length;part("fps",[[x,y,-.25],[...hull[j],-.25],deck[j],deck[i]],palette.ship);});part("fps",deck,palette.deck);
   box("fps",1.4,-.15,.32,.55,.95,.7,"#e9ece1");box("fps",2.4,-.15,.32,1,.75,.32,"#9faea6");
   for(const x of [2.1,2.5,2.9])cylinder("fps",x,-.2,.65,.14,.42,palette.deck);
   box("rig",-3.8,.1,.28,2,1.5,.28,palette.deck);
   for(const y of [-.4,.6]){box("rig",-3.8,y,-.48,2,.3,.24,palette.steel);for(const x of [-4.45,-3.15])cylinder("rig",x,y,-.26,.18,.55,palette.tree);}
   for(const dx of [-.43,.43])for(const dy of [-.36,.36]){const base=[-3.8+dx,.1+dy,.55],tip=[-3.8+dx*.23,.1+dy*.23,2.15];line("rig",[base,tip],palette.drill,2.5);line("rig",[base,[-3.8-dx*.55,.1+dy*.55,1.42]],palette.drill,1.8);}
   const block=(id,x,y,width,height,color,z=floor)=>box(id,x,y,z,width,width*.9,height,color);
   block("drillwell",-3.8,.1,1,.22,palette.steel);cylinder("drillwell",-3.8,.1,floor+.22,.23,.26,palette.tree);
   for(let i=0;i<3;i++)block("bop",-3.8,.1,.62-i*.065,.24,"#d69357",floor+.48+i*.25);
   line("drillriser",[[-3.8,.1,floor+1.23],[-3.8,.1,-2.8],[-3.8,.1,-1.8],[-3.8,.1,.32]],palette.drill,5);
   block("prodwell",-1.55,1.75,.9,.25,palette.steel);cylinder("prodwell",-1.55,1.75,floor+.25,.2,.18,palette.steel);
   block("tree",-1.55,1.75,.56,.42,palette.tree,floor+.43);cylinder("tree",-1.55,1.75,floor+.85,.16,.28,palette.tree);
   line("tree",[[-1.55,1.75,-3.9],[-.95,1.75,-3.9],[-.85,1.5,-4.3],[.2,1.3,-4.3]],palette.pipe,3);
   block("man",.4,1.15,1.2,.35,palette.tree);for(const x of [.15,.65])cylinder("man",x,1.15,floor+.35,.13,.32,palette.deck);
   line("flow",[[.75,1.15,-4.32],[1.5,1.3,-4.48],[2.7,1.38,-4.48],[3.9,1.05,-4.4],[4.55,.7,-4.38]],palette.pipe,5);
   line("riser",[[4.55,.7,-4.38],[4.85,.62,-4.2],[4.75,.55,-3.75],[4.28,.4,-3.22],[4.08,.31,-2.7],[3.96,.25,-1.9],[3.75,.22,-1],[3.6,.2,.12]],palette.pipe,5);
   line("umb",[[2,-.72,.15],[1.5,-.9,-1.2],[1.1,-1.12,-2.35],[.7,-1.2,-3.55],[.4,-1.05,-4.17],[-.2,-.9,-4.4],[-.9,-.85,-4.35]],palette.control,4);
   block("sdu",-1,-.85,.68,.32,palette.control);
   for(const end of [[-1.55,1.75,-4.1],[.4,1.15,-4.35]])line("sdu",[[-1,-.85,-4.35],[end[0],.05,-4.52],end],palette.control,2);
   parts.sort((p,q)=>p.depth-q.depth);
   for(const p of parts){
     const code=ids.indexOf(p.id)+1,highlight=p.id===current;
     path(ctx,p.points,!p.width);path(hc,p.points,!p.width);
     const hitColor="rgb("+code+",0,0)";
     if(p.width){
       ctx.strokeStyle=highlight?"#fff1af":p.color;ctx.lineWidth=p.width+(highlight?1.5:0);ctx.stroke();
       hc.strokeStyle=hitColor;hc.lineWidth=Math.max(10,p.width+4);hc.stroke();
     }else{
       ctx.fillStyle=p.color;ctx.fill();ctx.strokeStyle=highlight?"#fff0ad":"#3e5558";ctx.lineWidth=highlight?1.8:.7;ctx.stroke();
       hc.fillStyle=hitColor;hc.fill();hc.strokeStyle=hitColor;hc.lineWidth=1;hc.stroke();
     }
   }
   const focus=parts.filter(p=>p.id===current).flatMap(p=>p.points);
   if(focus.length){
     const x=focus.reduce((sum,p)=>sum+p[0],0)/focus.length,y=Math.min(...focus.map(p=>p[1]));
     const name=OffshoreCatalog.equipment[current][0].split("|")[Phase3Learn.en?1:0];
     ctx.font="600 13px system-ui";const labelWidth=ctx.measureText(name).width+16;
     const left=Math.max(4,Math.min(w-labelWidth-4,x-labelWidth/2)),top=Math.max(5,y-32);
     ctx.strokeStyle="#24464d";ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(left+labelWidth/2,top+20);ctx.stroke();
     ctx.fillStyle="#193a41";ctx.fillRect(left,top,labelWidth,20);ctx.fillStyle="white";ctx.fillText(name,left+8,top+14);
   }
 }
 function hitTest(e){const rect=canvas.getBoundingClientRect(),px=(e.clientX-rect.left)*hit.width/rect.width,py=(e.clientY-rect.top)*hit.height/rect.height;
   const pixel=hc.getImageData(Math.floor(px),Math.floor(py),1,1).data;return pixel[3]===255?ids[pixel[0]-1]:null;}
 canvas.onpointerdown=e=>{down={x:e.clientX,y:e.clientY,a:angle,p:pitch,drag:false,pan:e.shiftKey,ox:panX,oy:panY};canvas.setPointerCapture(e.pointerId);};
 canvas.onpointermove=e=>{if(!down){const id=hitTest(e);canvas.style.cursor=id?"pointer":"grab";canvas.title=id?OffshoreCatalog.equipment[id][0].split("|")[Phase3Learn.en?1:0]:"";return;}const dx=e.clientX-down.x,dy=e.clientY-down.y;if(Math.hypot(dx,dy)>4)down.drag=true;if(down.drag){if(down.pan){panX=down.ox+dx;panY=down.oy+dy;draw();return}angle=down.a+dx*.45;pitch=Math.max(5,Math.min(55,down.p+dy*.2));draw();}};
 canvas.onpointerup=e=>{if(down&&!down.drag){const id=hitTest(e);if(id)onPick(id);}down=null;};canvas.onpointercancel=()=>{down=null;};
 new ResizeObserver(draw).observe(canvas.parentElement);draw();
 return {select(id){current=id;draw();},rotate(degrees){angle+=degrees;draw();},reset(){angle=15;pitch=17;zoom=1;panX=panY=0;perspective=false;mode.setAttribute("aria-pressed","false");draw();}};
};

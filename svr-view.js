"use strict";
// Orthographic view of axis-aligned voxels. Exposed faces only, no interpolated field.
function studioView(canvas,M,pick){
 const ctx=canvas.getContext("2d"),W=900,H=483;
 const ramp=["#14386d","#205ca1","#1583ae","#0fa5a6","#4fc5ac","#b6d991","#f6d277","#e89049","#c84f2f"];
 const [nx,ny,nz]=M.dimensions;
 let yaw=.54,tilt=.43,faces=[],drag=null,state=null,frame=0;
 function render(data){
   state=data;
   const {values,cut,marks,lo,hi,unit}=data;
   faces=[];
   ctx.setTransform(2,0,0,2,0,0);
   ctx.fillStyle="#0a1c32";ctx.fillRect(0,0,W,H);
   const c=Math.cos(yaw),s=Math.sin(yaw),ct=Math.cos(tilt),st=Math.sin(tilt);
   const raw=([x,y,z])=>[x*c+y*s,(x*s-y*c)*st+z*.5*ct];
   const corners=[];
   for(const x of [0,nx])for(const y of [0,ny])for(const z of [0,nz])corners.push(raw([x,y,z]));
   const min=i=>Math.min(...corners.map(p=>p[i])),max=i=>Math.max(...corners.map(p=>p[i]));
   const zoom=Math.min((W-110)/(max(0)-min(0)),(H-94)/(max(1)-min(1)));
   const a=W/2-(min(0)+max(0))*zoom/2,b=H/2+10-(min(1)+max(1))*zoom/2;
   const at=p=>{const [x,y]=raw(p);return [a+x*zoom,b+y*zoom]};
   const dims=[nx,ny,nz],side=[s>0,c<0,false];
   function face(axis,i,j){
     const u=(axis+1)%3,v=(axis+2)%3,p=[];
     p[axis]=side[axis]?dims[axis]-1:cut[axis];p[u]=i;p[v]=j;
     const t=(values[M.index(p)]-lo)/(hi-lo||1);
     const path=new Path2D();
     for(const [du,dv] of [[0,0],[1,0],[1,1],[0,1]]){
       const q=p.slice();q[u]+=du;q[v]+=dv;if(side[axis])q[axis]++;
       path.lineTo(...at(q));
     }
     path.closePath();
     ctx.fillStyle=ramp[Math.max(0,Math.min(ramp.length-1,Math.floor(t*ramp.length)))];
     ctx.fill(path);ctx.lineWidth=.75;ctx.strokeStyle=ctx.fillStyle;ctx.stroke(path);
     ctx.lineWidth=.55;ctx.strokeStyle="rgba(0,16,38,.44)";ctx.stroke(path);
     faces.push({p,path});
   }
   for(let d=0;d<3;d++){
     const u=(d+1)%3,v=(d+2)%3;
     if((d===0&&Math.abs(s)<1e-6)||(d===1&&Math.abs(c)<1e-6))continue;
     for(let i=cut[u];i<dims[u];i++)for(let j=cut[v];j<dims[v];j++)face(d,i,j);
   }
   function line(p,q,color,width=1){
     ctx.beginPath();ctx.moveTo(...p);ctx.lineTo(...q);ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke();
   }
   ctx.font="600 15px Consolas,monospace";ctx.textAlign="center";
   // Marks are projected symbols, not assertions about line-of-sight.
   for(const [k,point] of Object.entries(marks)){
     const xyz=point.map(v=>v+.5);
     if(xyz.some((v,d)=>v<cut[d]))continue;
     const head=at([xyz[0],xyz[1],cut[2]]),end=at(xyz);
     head[1]-=21;
     const color={I:"#b3ffed",P:"#ffe197",W:"#ffe197",A:"#b3ffed",B:"#ccd8ff"}[k];
     line(head,end,"#081d3499",5);ctx.setLineDash([5,3]);line(head,end,color,2);ctx.setLineDash([]);
     for(const [p,r] of [[head,12],[end,5]]){
       ctx.beginPath();ctx.arc(...p,r,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();ctx.strokeStyle="#0e2847";ctx.stroke();
     }
     ctx.fillStyle="#0a1c32";ctx.fillText(k,head[0],head[1]+5);
   }
   for(const [ch,dx,dy] of [["X",c,s*st],["Y",s,-c*st],["Z",0,ct]]){
     line([55,H-56],[55+dx*33,H-56+dy*33],"#78dfda",1.7);
     ctx.fillStyle="#c9e5ff";ctx.fillText(ch,55+dx*47,H-51+dy*46);
   }
   ctx.textAlign="left";ctx.fillStyle="#c1dcf5";ctx.fillText(unit,18,25);
   ctx.textAlign="right";ctx.fillText(M.dimensions.join(" × ")+"    Z ×"+(M.zScale??2),W-18,H-18);
 }
 function rotate(azimuth,elevation){yaw=azimuth;tilt=elevation;render(state)}
 function hit(e){
   const r=canvas.getBoundingClientRect(),x=(e.clientX-r.left)*W/r.width,y=(e.clientY-r.top)*H/r.height;
   for(let i=faces.length-1;i>=0;i--)if(ctx.isPointInPath(faces[i].path,x*2,y*2)){
     pick(faces[i].p);return;
   }
 }
 canvas.addEventListener("pointerdown",e=>{
   if(!state||!e.isPrimary)return;
   drag={x:e.clientX,y:e.clientY,yaw,tilt,moved:false};canvas.setPointerCapture(e.pointerId)
 });
 canvas.addEventListener("pointermove",e=>{
   if(!drag||!e.isPrimary)return;
   const x=e.clientX-drag.x,y=e.clientY-drag.y;
   if(Math.hypot(x,y)<4&&!drag.moved)return;
   drag.moved=true;yaw=drag.yaw+.009*x;tilt=Math.max(.05,Math.min(1.56,drag.tilt+.008*y));
   if(!frame)frame=requestAnimationFrame(()=>{frame=0;render(state)});
 });
 canvas.addEventListener("pointerup",e=>{if(drag&&e.isPrimary){if(!drag.moved)hit(e);drag=null}});
 canvas.addEventListener("pointercancel",()=>drag=null);
 canvas.addEventListener("keydown",e=>{
   if(!e.key.startsWith("Arrow")||!state)return;
   e.preventDefault();
   rotate(yaw+({ArrowLeft:-.15,ArrowRight:.15}[e.key]||0),Math.max(.05,Math.min(1.56,tilt+({ArrowUp:.12,ArrowDown:-.12}[e.key]||0))));
 });
 return {render,rotate,ramp};
}

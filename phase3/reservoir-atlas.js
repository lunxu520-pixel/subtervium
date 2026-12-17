"use strict";
globalThis.ReservoirAtlas=(function(){
 const {t,fmt}=Phase3Learn;
 function series(result,property,frame){
   if(property==="k"||property==="phi")return result[property];
   if(property==="pressure")return frame.pressure;
   if(property==="so")return frame.sw.map(sw=>1-sw);
   return frame.sw;
 }
 function extent(result,property){
   let min=Infinity,max=-Infinity;
   for(const frame of result.frames){
     for(const v of series(result,property,frame)){min=Math.min(min,v);max=Math.max(max,v);}
     if(property==="k"||property==="phi")break;
   }
   return [min,max];
 }
 const colors=[[32,67,100],[31,121,145],[73,174,156],[200,213,136],[248,194,100]];
 function color(value,[lo,hi],light=1){
   const v=Math.max(0,Math.min(4,hi>lo?4*(value-lo)/(hi-lo):2)),i=Math.min(3,Math.floor(v));
   return "rgb("+colors[i].map((a,j)=>Math.round(light*(a+(colors[i+1][j]-a)*(v-i)))).join(",")+")";
 }
 function setup(canvas){
   const width=Math.max(200,canvas.clientWidth),height=Math.round(width*.59),dpr=Math.min(devicePixelRatio||1,2);
   canvas.width=Math.round(width*dpr); canvas.height=Math.round(height*dpr);
   const ctx=canvas.getContext("2d");ctx.setTransform(dpr,0,0,dpr,0,0);
   ctx.fillStyle="#f3f7f3"; ctx.fillRect(0,0,width,height);
   return {ctx,width,height};
 }
 function drawMap(canvas,r,values,scale,z,selected){
   const {ctx,width,height}=setup(canvas),dx=width/r.nx,dy=height/r.ny;
   const idx=(x,y)=>x+r.nx*(y+z*r.ny);
   for(let y=0;y<r.ny;y++)for(let x=0;x<r.nx;x++){
     ctx.fillStyle=color(values[idx(x,y)],scale);
     ctx.fillRect(x*dx,(r.ny-1-y)*dy,dx+.3,dy+.3);
   }
   ctx.lineWidth=2;
   for(const w of r.wells.filter(w=>Math.floor(w.cell/(r.nx*r.ny))===z)){
     const x=(w.cell%r.nx+.5)*dx,y=(r.ny-.5-Math.floor(w.cell/r.nx)%r.ny)*dy,s=Math.min(7,dx*.35,dy*.35);
     ctx.beginPath(); ctx.fillStyle=w.type==="inject"?"#0053a1":"#862945";
     if(w.type==="inject")ctx.rect(x-s,y-s,2*s,2*s);else ctx.arc(x,y,s,0,2*Math.PI);
     ctx.fill();ctx.strokeStyle="white";ctx.stroke();
   }
   const sx=selected%r.nx,sy=Math.floor(selected/r.nx)%r.ny;
   ctx.strokeStyle="#102c3a";ctx.strokeRect(sx*dx+1,(r.ny-1-sy)*dy+1,dx-2,dy-2);
 }
 function drawVolume(canvas,r,values,scale,azimuth,firstLayer){
   const {ctx,width,height}=setup(canvas),a=azimuth*Math.PI/180,cs=Math.cos(a),sn=Math.sin(a);
   // Plan dimensions follow the model's fixed L:W ratio; thickness is exaggerated.
   const lx=1,ly=2/3,space=.45/r.nz,thick=space*.65;
   const raw=(x,y,z)=>[(x-.5)*cs-(y-ly/2)*sn,((x-.5)*sn+(y-ly/2)*cs)*.47+z];
   const corners=[];
   for(const x of [0,lx])for(const y of [0,ly])for(const z of [0,(r.nz-1)*space+thick])corners.push(raw(x,y,z));
   const bounds=i=>[Math.min(...corners.map(p=>p[i])),Math.max(...corners.map(p=>p[i]))];
   const [left,right]=bounds(0),[top,bottom]=bounds(1),s=Math.min((width-24)/(right-left),(height-24)/(bottom-top));
   const project=(x,y,z)=>{const p=raw(x,y,z);return [(p[0]-(left+right)/2)*s+width/2,(p[1]-(top+bottom)/2)*s+height/2];};
   function face(points,fill){
     ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fillStyle=fill;ctx.fill();
     ctx.strokeStyle="rgba(20,58,62,.24)";ctx.lineWidth=.55;ctx.stroke();
   }
   const cells=[];
   for(let y=0;y<r.ny;y++)for(let x=0;x<r.nx;x++)cells.push({x,y,d:(x+.5)/r.nx*sn+ly*(y+.5)/r.ny*cs});
   cells.sort((a,b)=>a.d-b.d);
   // Paint complete deeper layers before shallower ones (exploded layer view).
   for(let z=r.nz-1;z>=firstLayer;z--)for(const {x,y} of cells){
     const x0=x/r.nx,x1=(x+1)/r.nx,y0=ly*y/r.ny,y1=ly*(y+1)/r.ny,z0=z*space,z1=z0+thick;
     const v=values[x+r.nx*(y+r.ny*z)],xf=sn>0?x1:x0,yf=cs>0?y1:y0;
     face([project(xf,y0,z0),project(xf,y1,z0),project(xf,y1,z1),project(xf,y0,z1)],color(v,scale,.72));
     face([project(x0,yf,z0),project(x1,yf,z0),project(x1,yf,z1),project(x0,yf,z1)],color(v,scale,.85));
     face([project(x0,y0,z0),project(x1,y0,z0),project(x1,y1,z0),project(x0,y1,z0)],color(v,scale));
   }
 }
 return {series,extent,drawMap,drawVolume};
})();

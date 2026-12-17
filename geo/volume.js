"use strict";
// Orthographic exploded view of the actual cell-centred output. z increases down.
GeoLab.volume=function(canvas,a,probe,field,yaw,layer){
 const n=a.nx,N=n*n,W=960,H=790,ctx=canvas.getContext("2d");
 canvas.width=W;canvas.height=H;
 const angle=yaw*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle);
 const {data,unit:u}=a,unit=Eng.unit(u,field);
 const point=i=>[(i%n+.5)*200/n,(Math.floor(i/n)%n+.5)*200/n,3+6*Math.floor(i/N)];
 const to=(val,key)=>Phase3Learn.fmt(Eng.convert(val,key,field));
 let [lo,hi]=a.range;
 if(a.symmetric){hi=Math.max(-lo,hi);lo=-hi}
 const paint=(x,d=0)=>{
   const t=hi===lo?.5:Eng.bound((x-lo)/(hi-lo));
   return a.symmetric?`hsl(${t<.5?209:17} 82% ${96-Math.abs(t-.5)*112-d}%)`:
     `hsl(${222-60*t} 74% ${25+48*t-d}%)`;
 };
 ctx.fillStyle="#0b1c30";ctx.fillRect(0,0,W,H);
 ctx.lineWidth=1.3;ctx.strokeStyle="#091d3999";ctx.font="20px system-ui";
 const objects=[],targets=[];
 for(let i=0;i<data.length;i++){
   const bed=Math.floor(i/N);if(layer&&bed!==layer-1)continue;
   const x=i%n-n/2,y=Math.floor(i/n)%n-n/2;
   const center=layer?345:132+bed*222;
   const project=(x,y,z)=>[480+440*(c*x-s*y)/n,center+(layer?320:135)*(s*x+c*y)/n+z*(layer?32:17)];
   const top=[[x,y],[x+1,y],[x+1,y+1],[x,y+1]];
   objects.push({i,z:bed*100+(s*x+c*y),top:top.map(([x,y])=>project(x,y,0)),bottom:top.map(([x,y])=>project(x,y,1))});
 }
 function face(poly,i,d){
   const p=new Path2D();poly.forEach(([x,y],j)=>j?p.lineTo(x,y):p.moveTo(x,y));p.closePath();
   ctx.fillStyle=paint(data[i],d);ctx.fill(p);ctx.stroke(p);targets.push({p,i});
 }
 for(const {i,top,bottom} of objects.sort((a,b)=>a.z-b.z)){
   for(const k of [s>=0?2:0,c>=0?1:3]){
     const j=(k+1)%4;
     face([top[k],top[j],bottom[j],bottom[k]],i,7);
   }
   face(top,i,0);
   if(i===0||i===data.length-1){
     const x=(top[0][0]+top[2][0])/2,y=(top[0][1]+top[2][1])/2;
     ctx.fillStyle="white";ctx.beginPath();ctx.arc(x,y,14,0,7);ctx.fill();ctx.fillStyle="#112846";ctx.textAlign="center";ctx.fillText(i?"P":"I",x,y+7);
   }
 }
 ctx.fillStyle="#dfedff";ctx.textAlign="left";
 for(let j=0;j<3;j++)if(!layer||j===layer-1){
   const h=layer?345:132+222*j;
   ctx.fillText("L"+(j+1),24,h);ctx.fillText("z "+to(3+6*j,"m")+" "+Eng.unit("m",field),24,h+27);
 }
 ctx.textAlign="center";
 for(let j=0;j<360;j++){ctx.fillStyle=paint(lo+(hi-lo)*j/359);ctx.fillRect(300+j,722,1,14)}
 ctx.fillStyle="#dfedff";ctx.fillText(to(lo,u),230,737);ctx.fillText(to(hi,u),730,737);
 ctx.fillText(a.name+"  ·  "+unit,480,768);
 const read=i=>{
   canvas.geoIndex=i;
   const [x,y,z]=point(i);
   probe.textContent="L"+(1+Math.floor(i/N))+" · (x,y,z) = ("+[x,y,z].map(v=>to(v,"m")).join(", ")+") "+Eng.unit("m",field)+" · "+a.name+" = "+to(data[i],u)+" "+unit;
 };
 const first=layer?(layer-1)*N:0,last=layer?layer*N-1:data.length-1;
 read(Eng.bound(canvas.geoIndex??first,first,last));
 canvas.onpointermove=canvas.onclick=e=>{
   const rect=canvas.getBoundingClientRect(),x=(e.clientX-rect.left)*W/rect.width,y=(e.clientY-rect.top)*H/rect.height;
   const hit=targets.findLast(o=>ctx.isPointInPath(o.p,x,y));if(hit)read(hit.i);
 };
 canvas.onkeydown=e=>{
   const step={ArrowRight:1,ArrowLeft:-1,ArrowUp:n,ArrowDown:-n,PageUp:-N,PageDown:N}[e.key];
   if(step){e.preventDefault();read(Eng.bound(canvas.geoIndex+step,first,last))}
 };
 return ()=>[["x / m","y / m","z / m",a.name+" / "+u],...data.map((x,i)=>[...point(i),x])];
};

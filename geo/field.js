"use strict";
// Coordinates use cell centres. Only time samples include both endpoints.
GeoLab.paint=function(canvas,a,probe,field,contour,stream){
 const {nx,ny,data,axes:[L,H,ux,uy],down,time,center,vectors}=a;
 const W=860,V=center?860:440,X=88,Y=40;
 canvas.width=W+X+36;canvas.height=V+140;
 const c=canvas.getContext("2d"),dx=W/nx,dy=V/ny;
 const fmt=x=>Phase3Learn.fmt(x),unit=u=>Eng.unit(u,field),num=(x,u)=>fmt(Eng.convert(x,u,field));
 let lo=Infinity,hi=-Infinity;
 for(const x of data)if(x!=null){lo=Math.min(lo,x);hi=Math.max(hi,x)}
 if(a.range)[lo,hi]=a.range;
 if(a.symmetric){hi=Math.max(-lo,hi);lo=-hi}
 const ink="#dcecff";
 const color=v=>{
   if(v==null)return "#071a2b";
   const t=hi===lo?.5:Eng.bound((v-lo)/(hi-lo));
   if(a.risk&&v<0)return "hsl(10 77% "+(42+18*t)+"%)";
   if(a.symmetric)return "hsl("+(t<.5?212:17)+" 75% "+(96-59*Math.abs(2*t-1))+"%)";
   const stops=[[23,54,119],[19,114,179],[12,164,177],[132,212,191],[255,226,138]];
   const b=Math.min(3,Math.floor(4*t)),f=4*t-b;
   return "rgb("+stops[b].map((x,j)=>Math.round(x*(1-f)+stops[b+1][j]*f)).join(",")+")";
 };
 c.fillStyle="#0b1c30";c.fillRect(0,0,canvas.width,canvas.height);
 c.save();c.translate(X,Y);c.beginPath();c.rect(0,0,W,V);c.clip();
 if(!down){c.translate(0,V);c.scale(1,-1)}
 data.forEach((v,i)=>{c.fillStyle=color(v);c.fillRect((i%nx)*dx,Math.floor(i/nx)*dy,dx+.5,dy+.5)});
 if(!a.classes&&!a.ticks&&contour&&hi>lo){
   c.strokeStyle="rgba(255,255,255,.65)";c.lineWidth=1;
   for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){
     const k=i+nx*j,b=[data[k],data[k+1],data[k+nx+1],data[k+nx]];
     if(b.includes(null))continue;
     const p=[[0,0],[1,0],[1,1],[0,1]];
     for(let z=1;z<8;z++){
       const level=lo+(hi-lo)*z/8;let count=0;c.beginPath();
       for(let m=0;m<4;m++){
         const n=(m+1)%4;if((b[m]<level)===(b[n]<level))continue;
         const f=(level-b[m])/(b[n]-b[m]);
         c[count++%2?"lineTo":"moveTo"]((i+.5+p[m][0]*(1-f)+p[n][0]*f)*dx,(j+.5+p[m][1]*(1-f)+p[n][1]*f)*dy);
       }
       c.stroke();
     }
   }
 }
 if(a.sample!==undefined){
   c.save();c.strokeStyle="#091f3d";c.lineWidth=2;c.setLineDash([8,5]);
   c.beginPath();c.moveTo(W*a.sample,0);c.lineTo(W*a.sample,V);c.stroke();c.restore();
 }
 if(a.rim){
   c.lineWidth=5;
   for(let j=0;j<360;j++){
     c.beginPath();c.arc(W/2,V/2,W/L,(j-.5)*Math.PI/180,(j+.5)*Math.PI/180);
     c.strokeStyle=a.rim[j]<0?"#ff694f":"#e4f6ff";c.stroke();
   }
 }
 if(vectors&&stream){
   const dir=(x,y)=>{
     const i=Eng.bound(x-.5,0,nx-1),j=Eng.bound(y-.5,0,ny-1);
     const m=Math.min(nx-2,Math.floor(i)),n=Math.min(ny-2,Math.floor(j));
     const d=[0,1].map(q=>{const at=(u,v)=>vectors[m+u+(n+v)*nx][q];
       const row=v=>at(0,v)*(1-i+m)+at(1,v)*(i-m);
       return (row(0)*(1-j+n)+row(1)*(j-n))*(q?ny/H:nx/L)});
     const norm=Math.hypot(...d);return norm<1e-11?[0,0]:d.map(v=>v/norm);
   };
   c.strokeStyle="#071a2b";c.lineWidth=1.7;
   for(let l=0;l<10;l++){
     let y=(l+.5)*ny/10,x=dir(.5,y)[0]>=0?0:nx;
     c.beginPath();c.moveTo(x*dx,y*dy);
     for(let k=0;k<18*nx;k++){
       const [u,v]=dir(x,y);x+=u*.15;y+=v*.15;c.lineTo(x*dx,y*dy);
       if(x<0||y<0||x>nx||y>ny||!Math.hypot(u,v))break;
     }c.stroke();
   }
   c.strokeStyle="#fff";
   for(let y=1;y<ny;y+=3)for(let x=1;x<nx;x+=3){
     const [u,v]=dir(x+.5,y+.5);if(!Math.hypot(u,v))continue;
     c.save();c.translate((x+.5)*dx,(y+.5)*dy);c.rotate(Math.atan2(v*dy,u*dx));
     c.beginPath();c.moveTo(-9,0);c.lineTo(9,0);c.lineTo(3,4);c.moveTo(9,0);c.lineTo(3,-4);c.stroke();c.restore();
   }
 }
 c.restore();c.font="18px system-ui";c.fillStyle=ink;c.textAlign="center";
 if(a.classes){
   a.classes.forEach((code,j)=>{
     c.fillStyle=ink;c.fillText(code,X+(j+.5)*dx,Y+V+24);c.fillText(code,42,Y+(j+.5)*dy+6);
   });
   data.forEach((v,k)=>{
     c.fillStyle=(v-lo)/Math.max(1,hi-lo)>.55?"#071a2b":"white";
     c.fillText(v,X+(k%nx+.5)*dx,Y+(Math.floor(k/nx)+.5)*dy+6);
   });
 }else if(a.ticks){
   a.ticks[0].forEach((label,i)=>c.fillText(label,X+(i+.5)*dx,Y+V+24));
   a.ticks[1].forEach((label,i)=>c.fillText(label,42,Y+(i+.5)*dy+6));
 }else for(let j=0;j<=4;j++){
   const t=j/4-(center?.5:0);
   c.fillText(num(t*L,ux),X+j*W/4,Y+V+24);
   c.fillText(num(t*H,uy),42,Y+(down?j:4-j)*V/4+6);
 }
 c.fillText(unit(uy),Math.max(42,c.measureText(unit(uy)).width/2+6),21);c.fillText(unit(ux),X+W/2,Y+V+49);
 for(let i=0;i<300;i++){c.fillStyle=color(lo+(hi-lo)*i/299);c.fillRect(X+W/2-150+i,Y+V+66,1,12)}
 c.fillStyle=ink;c.fillText(num(lo,a.unit),X+W/2-215,Y+V+79);c.fillText(num(hi,a.unit),X+W/2+215,Y+V+79);c.fillText(unit(a.unit),X+W/2,Y+V+98);
 for(const [k,name] of a.marks||[]){
   const x=X+(k%nx+.5)*dx,y=Y+V-(Math.floor(k/nx)+.5)*dy;
   c.fillStyle="#fff";c.beginPath();c.arc(x,y,14,0,7);c.fill();c.fillStyle="#102139";c.fillText(name,x,y+6);
 }
 const point=(i,j)=>a.ticks?[a.ticks[0][i],a.ticks[1][j]]:a.classes?[i+1,j+1]:[L*((i+.5)/nx-(center?.5:0)),H*(time?j/(ny-1):(j+.5)/ny-(center?.5:0))];
 const read=(i,j)=>{
   const [x,y]=point(i,j),val=data[i+nx*j];
   probe.textContent=a.classes?`${a.classes[j]} → ${a.classes[i]} · ${val}`:num(x,ux)+" "+unit(ux)+"  /  "+num(y,uy)+" "+unit(uy)+"   →   "+(val==null?"—":num(val,a.unit)+" "+unit(a.unit));
 };
 let i=Math.floor(nx/2),j=Math.floor(ny/2);
 canvas.onpointermove=e=>{
   const rect=canvas.getBoundingClientRect();
   i=Eng.bound(Math.floor(((e.clientX-rect.left)*canvas.width/rect.width-X)/dx),0,nx-1);
   j=Eng.bound(Math.floor(((e.clientY-rect.top)*canvas.height/rect.height-Y)/dy),0,ny-1);
   if(!down)j=ny-1-j;read(i,j);
 };
 canvas.onkeydown=e=>{
   if(!e.key.startsWith("Arrow"))return;e.preventDefault();
   i=Eng.bound(i+(e.key==="ArrowRight")-(e.key==="ArrowLeft"),0,nx-1);
   j=Eng.bound(j+((e.key==="ArrowUp")-(e.key==="ArrowDown"))*(down?-1:1),0,ny-1);read(i,j);
 };
 read(i,j);
 return ()=>[["x / "+ux,(time?"t":"y")+" / "+uy,(a.name.split("|")[1]||a.name)+" / "+Eng.unit(a.unit,false)],...data.map((x,k)=>[...point(k%nx,Math.floor(k/nx)),x])];
};

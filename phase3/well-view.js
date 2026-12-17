"use strict";
globalThis.WellView=(function(){
 const {fmt,t,esc}=Phase3Learn;
 const palette=["#117263","#c45e28","#415fa0","#943e59"];
 const path=points=>points.map(([x,y],i)=>(i?"L":"M")+x.toFixed(2)+" "+y.toFixed(2)).join(" ");
 function svg(title,body){return `<svg viewBox="0 0 480 350" role="img" aria-label="${esc(title)}">${body}</svg>`;}
 function well(r,index,angle,pitch,scaleLabel){
   const a=angle*Math.PI/180,b=pitch*Math.PI/180,cs=Math.cos(a),sn=Math.sin(a),cb=Math.cos(b),sb=Math.sin(b);
   const raw=(x,y,z)=>[x*cs-y*sn,(x*sn+y*cs)*sb+z*cb];
   const {rows,bit,v}=r;
   const axis=key=>{const values=rows.map(p=>p[key]);const pad=Math.max(80,.08*bit.tvd);return [Math.min(...values)-pad,Math.max(...values)+pad];};
   const [xmin,xmax]=axis("east"),[ymin,ymax]=axis("north"),floor=bit.tvd*1.025;
   const bounds=[];for(const x of [xmin,xmax])for(const y of [ymin,ymax])for(const z of [0,floor])bounds.push(raw(x,y,z));
   const min=i=>Math.min(...bounds.map(p=>p[i])),max=i=>Math.max(...bounds.map(p=>p[i]));
   const scale=Math.min(390/(max(0)-min(0)),274/(max(1)-min(1)));
   const proj=(x,y,z)=>{const [u,w]=raw(x,y,z);return [240+scale*(u-(min(0)+max(0))/2),174+scale*(w-(min(1)+max(1))/2)];};
   const point=p=>proj(p.east,p.north,p.tvd);
   const plane=(z,color)=>`<path d="${path([[xmin,ymin],[xmax,ymin],[xmax,ymax],[xmin,ymax]].map(([x,y])=>proj(x,y,z)))}Z" fill="${color}" stroke="#91ada5" stroke-width=".8"/>`;
   let body=plane(floor,"#dce9e2")+plane(0,"#f8fcfa");
   for(let j=0;j<=5;j++){
     const x=xmin+(xmax-xmin)*j/5,y=ymin+(ymax-ymin)*j/5;
     body+=`<path d="${path([proj(x,ymin,floor),proj(x,ymax,floor)])} ${path([proj(xmin,y,floor),proj(xmax,y,floor)])}" stroke="#b5cdc3" fill="none"/>`;
   }
   if(v.water)body+=plane(v.water,"#b9dfed99");
   for(const x of [xmin,xmax])for(const y of [ymin,ymax])body+=`<path d="${path([proj(x,y,0),proj(x,y,floor)])}" stroke="#97b1ac" stroke-dasharray="3 4"/>`;
   body+=`<path d="${path(rows.map(p=>proj(p.east,p.north,floor)))}" stroke="#7e9f94" fill="none" stroke-width="2" stroke-dasharray="4 3"/>`;
   const S=rows.findIndex(p=>p.open),sections=[[rows.slice(0,S+1),"#586f80",6],[rows.slice(S),"#147969",4],[rows.filter(p=>p.md<=v.water),"#387aaa",7]];
   for(const [part,color,w] of sections)if(part.length>1)body+=`<path d="${path(part.map(point))}" stroke="${color}" stroke-width="${w}" stroke-linecap="round" fill="none"/>`;
   for(const [p,label,fill] of [[rows[S],t("鞋","Shoe"),"#794f25"],[bit,"TD","#10463e"],[rows[index],"","#eb812a"]]){
     const [x,y]=point(p);body+=`<circle cx="${x}" cy="${y}" r="5.5" fill="${fill}" stroke="white" stroke-width="1.5"/><text x="${x+9}" y="${y-5}">${label}</text>`;
   }
   for(const [x,y,name] of [[cs,sn*sb,"E"],[-sn,cs*sb,"N"],[0,cb,"↓"]]){
     body+=`<path d="M45 46 l${25*x} ${25*y}" stroke="#526b67"/><text x="${45+34*x}" y="${50+34*y}" text-anchor="middle">${name}</text>`;
   }
   body+=`<text x="15" y="340">TVD ${scaleLabel(bit.tvd)}</text><text x="466" y="340" text-anchor="end">MD ${scaleLabel(bit.md)}</text>`;
   return svg(t("井眼三维轨迹","3D trajectory"),body);
 }
 function profile(r,index,density,convert,unit){
   const {rows,v}=r,series=density?[
     [t("下界","Lower"),p=>p.lower],[t("上界","Upper"),p=>p.upper],[t("泥浆","Mud"),()=>v.mud],["ECD",p=>p.ecd]
   ]:[[t("孔压","Pore"),p=>p.pore],[t("破裂","Fracture"),p=>p.frac],[t("静压","Static"),p=>p.hydro],[t("循环","Circulating"),p=>p.pressure]];
   const key=density?"kgm3":"MPa",data=series.map(([,fn])=>rows.filter(p=>fn(p)!==null).map(p=>[fn(p),p.md]));
   const xs=data.flat().map(p=>p[0]),min=Math.min(...xs),max=Math.max(...xs),pad=Math.max(.01,(max-min)*.045);
   const x=n=>75+(n-min+pad)/(max-min+2*pad)*383,y=n=>38+273*n/v.md;
   let body=`<text x="5" y="16">MD (${unit("m")})</text><text x="461" y="16" text-anchor="end">${unit(key)}</text>`;
   for(let i=0;i<=4;i++){const d=v.md*i/4,Y=y(d);
     body+=`<path d="M75 ${Y}H458" stroke="#d1ddd6"/><text x="68" y="${Y+4}" text-anchor="end">${fmt(convert(d,"m"))}</text>`;
   }
   for(let i=0;i<=3;i++){const n=min+(max-min)*i/3;
     body+=`<text x="${x(n)}" y="335" text-anchor="middle">${fmt(convert(n,key))}</text>`;}
   const lower=data[0].filter(p=>p[1]>=r.shoe-1e-7),upper=data[1].filter(p=>p[1]>=r.shoe-1e-7);
   const points=arr=>path(arr.map(([a,b])=>[x(a),y(b)]));
   if(lower.length>1&&lower.every((p,i)=>p[0]<=upper[i][0]))body+=`<path d="${points(lower.concat(upper.reverse()))}Z" fill="#c7e7d9" opacity=".76"/>`;
   data.forEach((arr,i)=>{body+=`<path d="${points(arr)}" stroke="${palette[i]}" stroke-width="2.35" ${i===2?'stroke-dasharray="5 3"':""} fill="none"/>`;});
   body+=`<path d="M75 ${y(r.shoe)}H458" stroke="#73634d" stroke-dasharray="2 5"/><path d="M75 ${y(rows[index].md)}H458" stroke="#233e39" stroke-width="1.6"/>`;
   return svg(density?"ECD":"P",body)+`<div class="dw-legend">${series.map(([name],i)=>`<span style="color:${palette[i]}">● ${name}</span>`).join("")}</div>`;
 }
 return {well,profile};
})();

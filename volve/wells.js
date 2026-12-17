"use strict";
globalThis.VolveWells=(()=>{
 const check=(ok,msg)=>{if(!ok)throw Error(msg)};
 function last(events,well,date){
   const state=new Map();
   for(const [day,name,i,j,k,open] of events){
     if(name!==well||day!=="INIT"&&(date==="INIT"||day>date))continue;
     state.set([i,j,k].join(),{day,name,i,j,k,status:open?"OPEN":"SHUT"});
   }
   return Array.from(state.values());
 }
 function parsed(text,header){
   const lines=text.replace(/^\uFEFF/,"").trim().split(/\r?\n/);
   check(lines.shift()?.trim()===header&&lines.length>0&&lines.length<=10000,header);
   return lines.map((r,i)=>{
     const fields=r.split(",").map(v=>v.trim());
     check(fields.length===header.split(",").length&&fields.every(Boolean)&&/^[\p{L}\d][\p{L}\d. _/-]{0,64}$/u.test(fields[0]),"CSV · "+(i+2));
     return fields;
   });
 }
 const survey="well,md_m,tvd_m,e_m,n_m",perf="well,top_md_m,base_md_m,status";
 function parse(track,completion){
   const data=parsed(track,survey),name=data[0][0];
   let prev=-1;
   const stations=data.map(([well,...a],i)=>{
     const p=a.map(Number);
     check(well===name&&p.every(x=>Number.isFinite(x)&&Math.abs(x)<1e8)&&p[0]>=0&&p[0]>prev,"MD ↑ / ID · "+(i+2));
     prev=p[0];return p;
   });
   check(stations.length>=2,"MD ≥ 2");
   const intervals=completion===null?[]:parsed(completion,perf).map(([well,t,b,status],i)=>{
     const top=+t,base=+b;
     check(well===name&&top>=stations[0][0]&&base>top&&base<=prev&&["OPEN","SHUT","PERF"].includes(status),"ID / MD / OPEN / SHUT / PERF · "+(i+2));
     return {top,base,status};
   });
   intervals.sort((a,b)=>a.top-b.top);
   check(intervals.every((v,j)=>!j||v.top>=intervals[j-1].base),"Overlapping MD");
   return {name,stations,intervals};
 }
 function point(stations,md){
   check(md>=stations[0][0]&&md<=stations.at(-1)[0],"MD");
   let a=0,b=stations.length-1;
   while(b-a>1){const mid=(a+b)>>1;if(stations[mid][0]<md)a=mid;else b=mid}
   const r=stations[a],q=stations[b],w=(md-r[0])/(q[0]-r[0]);
   return r.slice(0,4).map((v,i)=>v+w*(q[i]-v));
 }
 return {last,parse,point,survey,perf};
})();
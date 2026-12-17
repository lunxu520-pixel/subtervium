"use strict";
onmessage=async({data})=>{
 const progress=v=>postMessage({pct:Math.min(99,Math.floor(100*v))});
 try{
   if(data.kind==="joint"){
     postMessage({joint:JointStudy.run(data.mesh,data.wells,data.p,progress)});return;
   }
   if(data.kind==="loop"){
     postMessage({loop:VolveLoop.run(data.mesh,data.p,progress)});return;
   }
   if(data.kind==="fit"){
     const study=VolveStudy.run(data.p,t=>progress(.4*t));
     study.audit=VolveAudit.audit(study,data.p,t=>progress(.4+.6*t));
     postMessage({study});return;
   }
   if(data.kind==="sector"){
     const coarse=VolveSector.run(data.mesh,data.p,t=>progress(t/3));
     const fine=VolveSector.run(data.mesh,data.p,t=>progress((1+2*t)/3),2);
     postMessage({sector:{coarse,fine}});return;
   }
   const texts=[];
   if(data.files){
     let total=0;
     for(const f of data.files){
       total+=f.size;if(total>160*1024*1024)throw Error("160 MiB");
       texts.push(await f.text());
     }
   }else{
     for(const [i,meta] of VolveManifest.entries()){
       const bytes=Uint8Array.from(atob(data.parts[i].join("")),c=>c.charCodeAt(0));
       const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
       const raw=await new Response(stream).arrayBuffer();
       const sha=[...new Uint8Array(await crypto.subtle.digest("SHA-256",raw))].map(v=>v.toString(16).padStart(2,"0")).join("");
       if(sha!==meta.sha256||raw.byteLength!==meta.bytes)throw Error("SHA-256 · "+meta.file);
       texts.push(new TextDecoder().decode(raw));progress((i+1)*.075);
     }
   }
   const grid=CornerGrid.parse(texts,x=>progress(.3+.7*x));
   const transfer=Object.values(grid).filter(x=>ArrayBuffer.isView(x)).map(x=>x.buffer);
   postMessage({grid},transfer);
 }catch(e){postMessage({error:e.message})}
};
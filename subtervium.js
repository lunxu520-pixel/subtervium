"use strict";
(()=>{
 const lang=document.documentElement.lang.slice(0,2),i=["zh","en","ja","fr"].indexOf(lang);
 const L=s=>s.split("|")[i]??s.split("|")[1];
 const $=id=>document.getElementById("sv-"+id);
 if($("products")){
   const filters=document.querySelectorAll("#sv-products button");
   filters.forEach(btn=>btn.onclick=()=>{
     filters.forEach(b=>b.setAttribute("aria-pressed",String(btn===b)));
     document.querySelectorAll("#sv [data-group]").forEach(a=>a.hidden=btn.dataset.filter!=="0"&&a.dataset.group!==btn.dataset.filter);
   });
   // Same x-fast, then z, then y ordering as the blind-survey engine.
   const D=discoveryVolume(discoveryEngine()),g=D.world(41321,"truth");
   const {nx,ny,nz,top,dy,dz}=D.config;
   const palette=["#14274d","#234982","#196993","#228b94","#37b69c","#9ac389","#e1c470","#f59953","#cd6346"];
   const configs={k:[-1,3.3,"log₁₀ k [mD]"],phi:[.035,.31,"φ"],temp:[46,65,"T [°C]"],water:[.2,1,"Sw"]};
   const ctx=$("block").getContext("2d");
   const transform=(x,y,z)=>[57+x*14.6+y*12.4,88+x*2.82-y*5.9+z*6.22];
   const lerp=(hex,p)=>[1,3,5].map((j,k)=>Math.round(parseInt(hex.slice(j,j+2),16)*p));
   const probe=document.createElement("div");probe.className="sv-probe";
   $("block").parentElement.append(probe);
   const hint=L("轻触地质体读取单元属性|Tap a cell to inspect its value|セルをタップして値を確認|Touchez une cellule pour lire sa valeur");
   const cells=[];
   function draw(){
     cells.length=0;probe.textContent=hint;
     const start=+$("y").value,field=$("attr").value,values=g[field],n=nx*nz;
     const [low,high,unit]=configs[field];
     ctx.setTransform(2,0,0,2,-start*12,start*5);
     ctx.clearRect(-100,-100,900,600);
     const path=pts=>{ctx.beginPath();for(const p of pts)ctx.lineTo(...transform(...p))};
     function face(x,y,z,pts,shade){
       const t=Math.max(0,Math.min(1,(values[y*n+z*nx+x]-low)/(high-low)))*(palette.length-1);
       const a=Math.min(Math.floor(t),palette.length-2),f=t-a;
       const c=lerp(palette[a],shade),d=lerp(palette[a+1],shade);
       const rgb="rgb("+c.map((v,k)=>Math.round(v+(d[k]-v)*f)).join(",")+")";
       const shape=new Path2D();
       for(const p of pts)shape.lineTo(...transform(...p));
       shape.closePath();cells.push({shape,x,y,z});
       path(pts);ctx.closePath();ctx.fillStyle=rgb;ctx.fill();
       ctx.lineWidth=.8;ctx.strokeStyle=rgb;ctx.stroke();
       ctx.lineWidth=.4;ctx.strokeStyle="#081d3760";ctx.stroke();
     }
     for(let y=ny-1;y>=start;y--)for(let x=0;x<nx;x++)face(x,y,0,[[x,y,0],[x+1,y,0],[x+1,y+1,0],[x,y+1,0]],1.08);
     for(let z=0;z<nz;z++){
       for(let y=start;y<ny;y++)face(nx-1,y,z,[[nx,y,z],[nx,y+1,z],[nx,y+1,z+1],[nx,y,z+1]],.77);
       for(let x=0;x<nx;x++)face(x,start,z,[[x,start,z],[x+1,start,z],[x+1,start,z+1],[x,start,z+1]],1);
     }
     ctx.lineWidth=.95;ctx.strokeStyle="#d1fff7c0";
     path([[0,start,nz],[0,start,0],[0,ny,0],[nx,ny,0],[nx,ny,nz],[nx,start,nz],[0,start,nz]]);ctx.stroke();
     path([[0,start,0],[nx,start,0],[nx,ny,0]]);ctx.stroke();
     path([[nx,start,0],[nx,start,nz]]);ctx.stroke();
     ctx.fillStyle="#c4d9ee";ctx.font="12px monospace";ctx.textAlign="right";
     for(let z=0;z<=nz;z+=6){
       const [x,y]=transform(0,start,z);
       ctx.fillText(top+z*dz,x-12,y+3);
       ctx.fillRect(x-8,y-1,5,1);
     }
     const [xx,yy]=transform(0,start,0);
     ctx.fillText("z / m",xx-10,yy-15);
     ctx.textAlign="left";ctx.fillText("X  →",...transform(4,start,nz+3));
     if(start<7)ctx.fillText("Y  ↗",...transform(nx+.8,start+2,nz+2));
     $("depth").textContent=(start-(ny-1)/2)*dy+" m";
     $("key").innerHTML=`<span>${unit}</span> ≤${low}<i style="background:linear-gradient(90deg,${palette.join(",")})"></i>≥${high}`;
   }
   function inspect(event){
     const rect=$("block").getBoundingClientRect(),scale=Math.min(rect.width/620,rect.height/290);
     const a=2*((event.clientX-rect.left-rect.width/2)/scale+310);
     const b=2*((event.clientY-rect.top-rect.height/2)/scale+145);
     let cell;
     for(let j=cells.length-1;j>=0;j--){
       if(ctx.isPointInPath(cells[j].shape,a,b)){cell=cells[j];break}
     }
     if(!cell){probe.textContent=hint;return}
     const {x,y,z}=cell,k=$("attr").value,v=g[k][y*nx*nz+z*nx+x];
     probe.textContent="XYZ ("+[(x+.5)*D.config.dx,(y-(ny-1)/2)*dy,top+(z+.5)*dz].join(", ")+") m · "+
       (k==="k"?(10**v).toPrecision(4)+" mD":v.toFixed(3)+" "+configs[k][2]);
   }
   if(ctx){
     $("block").addEventListener("pointermove",inspect);
     $("block").addEventListener("click",inspect);
     $("attr").onchange=draw;$("y").oninput=draw;draw()}
 }
 const label=L("反馈与建议|Feedback|ご意見|Votre avis");
 const side=document.querySelector("#ds-side>div");
 if(side)side.insertAdjacentHTML("beforeend",`<button id="sv-feedback" type="button" data-no-i18n data-feedback><svg class="ds-icon" viewBox="0 0 24 24"><path d="M4 4h16v13H9l-5 4zM8 9h8M8 13h5"/></svg><span>${label}</span></button>`);
 const storage="subtervium.feedback.v1",notes=()=>{
   try{const a=JSON.parse(localStorage.getItem(storage)||"[]");return Array.isArray(a)?a:[]}catch{return []}
 };
 function show(){
   if(!$("dialog")){
     const d=document.createElement("dialog");d.id="sv-dialog";d.setAttribute("data-no-i18n","");d.setAttribute("aria-labelledby","sv-caption");
     d.innerHTML=`<form><div><strong id="sv-caption">${label}</strong><button type="button" id="sv-close" aria-label="Close">×</button></div>
       <p>${L("反馈保存在此浏览器。导出后可自行分享，不会自动上传。|Notes stay in this browser. Export to share them yourself. No automatic uploads.|このブラウザだけに保存します。共有には書き出しを利用してください。|Vos notes restent dans ce navigateur. Exportez-les pour les partager.")}</p>
       <label>${L("类别|Category|種類|Catégorie")}<select id="sv-type">${L("计算与数据,界面问题,功能建议,翻译|Computation,Interface,Feature request,Translation|計算,画面,機能要望,翻訳|Calcul,Interface,Suggestion,Traduction").split(",").map((x,j)=>`<option value="${["model","ui","idea","language"][j]}">${x}</option>`).join("")}</select></label>
       <label>${L("问题或改进建议|Observation or suggestion|問題または改善案|Observation ou suggestion")}<textarea id="sv-note" maxlength="1800" rows="5" required></textarea></label>
       <div><button type="submit">${L("保存到本机|Save locally|端末に保存|Enregistrer")}</button><button type="button" id="sv-export"></button></div><p id="sv-status" role="status"></p></form>`;
     document.body.append(d);
     $("close").onclick=()=>d.close();
     d.querySelector("form").onsubmit=e=>{
       e.preventDefault();const note=$("note").value.trim();if(!note)return;
       const records=notes();
       records.push({page:document.body.dataset.desk,locale:lang,category:$("type").value,note,date:new Date().toISOString()});
       try{
         localStorage.setItem(storage,JSON.stringify(records));$("note").value="";
         $("status").textContent=L("已保存在本机|Saved locally|端末に保存しました|Enregistré localement");refresh();
       }catch{$("status").textContent=L("本机存储不可用，请复制内容。|Storage unavailable. Copy your note.|保存できません。内容をコピーしてください。|Stockage indisponible. Copiez le texte.")}
     };
     $("export").onclick=()=>{
       const a=document.createElement("a");
       a.download="Subtervium-feedback.json";a.href=URL.createObjectURL(new Blob([JSON.stringify(notes(),null,2)],{type:"application/json"}));
       a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);
     };
   }
   function refresh(){
     const count=notes().length;
     $("export").textContent="JSON ↓  ("+count+")";$("export").disabled=!count;
   }
   refresh();$("status").textContent="";$("dialog").showModal();
 }
 document.querySelectorAll("[data-feedback]").forEach(b=>b.addEventListener("click",show));
})();
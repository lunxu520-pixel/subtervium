"use strict";
(()=>{
 const root=document.querySelector("#vfl");if(!root)return;
 const home=new URL(".",document.currentScript.src);
 const i=["zh","en","ja","fr"].indexOf(document.documentElement.lang.slice(0,2));
 const l=v=>v.split("|")[i]||v.split("|")[1]||v;
 const id=k=>document.getElementById("vf-"+k);
 const f=v=>v==null?"—":typeof v==="number"?String(+v.toPrecision(5)):String(v);
 const button=(k,label,primary=false)=>`<button type="button" id="vf-${k}" class="${primary?"svr-primary":""}">${l(label)}</button>`;
 const select=(k,label,opts)=>`<label>${l(label)}<select id="vf-${k}">${opts.map(([v,n])=>`<option value="${v}">${l(n)}</option>`).join("")}</select></label>`;
 const table=(h,rows)=>`<div class="svr-scroll"><table><thead><tr>${h.map(v=>`<th>${l(v)}</th>`).join("")}</tr></thead><tbody>${rows.map(row=>`<tr>${row.map(v=>`<td>${f(v)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
 const cards=a=>`<div class="ss-stats">${a.map(([name,v,u])=>`<div><span>${l(name)}</span><strong>${f(v)}</strong><small>${l(u)}</small></div>`).join("")}</div>`;
 function file(name,data,type){
   const a=document.createElement("a");a.download="Volve-"+name;a.href=URL.createObjectURL(new Blob([data],{type}));
   a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000);
 }
 const csv=(name,rows)=>file(name+".csv","\ufeff"+[Object.keys(rows[0]),...rows.map(Object.values)].map(r=>r.join(",")).join("\r\n"),"text/csv;charset=utf-8");
 const tabs={grid:"角点网格|Corner grid|格子|Maillage",sector:"三维水驱|3D flood|三次元水攻|Injection 3D",fit:"连通性反演|Connectivity|坑井間応答|Connectivité",plan:"注采优化|Allocation|配分最適化|Allocation",wells:"井轨迹与完井|Well records|坑跡と仕上げ|Puits",loop:"反演与闭环|Closed loop|逆解析と制御|Boucle fermée",joint:"联合研究|Joint study|統合研究|Étude conjointe"};
 const tab=()=>["sector","fit","plan","wells","loop","joint"].includes(location.hash.slice(1))?location.hash.slice(1):"grid";
 const source="https://github.com/dabiged/Volve2OPM/tree/8c724cfca4ec44c0a95ed880d7473eefae0a531a/Includes";
 const wells=["F-1 C","F-11","F-12","F-14","F-15 D"];
 let worker=null,seq=0,g=null,official=false,result=null,mode,parts=null,renderId=0;
 const defaults={n:64,passes:4,seed:2031,hold:5,sigma:180,total:9200,cap:7800,limit:6200,penalty:.2,risk:.75};
 let p={...defaults};
 function status(text,warn=false){id("status").textContent=text;id("status").classList.toggle("ss-warn",warn)}
 function cancel(){
   clearInterval(clock);clock=null;observer?.disconnect();observer=null;
   seq++;worker?.terminate();worker=null;
   for(const k of ["bar","cancel"])if(id(k))id(k).hidden=true;
   if(id("run"))id("run").disabled=false;
 }
 function fail(err){cancel();status(String(err),true)}
 function begin(){
   cancel();id("out").replaceChildren();id("cancel").hidden=id("bar").hidden=false;
   id("bar").value=0;id("run").disabled=true;status(l("正在计算|Computing|計算中|Calcul en cours"));
   return seq;
 }
 function dispatch(msg,j){
   const url=URL.createObjectURL(new Blob([VolveBuild.volveSource],{type:"text/javascript"}));
   try{worker=new Worker(url)}finally{URL.revokeObjectURL(url)}
   worker.onerror=e=>{if(j===seq)fail(e.message)};
   worker.onmessage=({data})=>{
     if(j!==seq)return;
     if(data.error)return fail(data.error);
     if(data.pct!=null){id("bar").value=msg.parts?40+.6*data.pct:data.pct;return}
     cancel();status(l("完成|Complete|完了|Terminé"));
     try{
       if(data.grid){
         if(!msg.files)sectorGrid=data.grid;
         if(mode==="joint")jointUI.start();
         else if(mode==="loop")fieldUI.runLoop();
         else if(mode==="sector")sectorRun();
         else{g=data.grid;official=!msg.files;showGrid()}
       }
       else if(data.loop)fieldUI.showLoop(data.loop);
       else if(data.joint)jointUI.show(data.joint);
       else if(data.sector)showSector(data.sector,msg.mesh);
       else{result=data.study;renderStudy()}
     }catch(e){fail(e.message)}
   };
   worker.postMessage(msg);
 }
 const scripts=new Map();
 globalThis.VolvePart=(i,j,x)=>{parts[i][j]=x};
 async function grid(files){
   const j=begin();if(mode==="grid")g=null;
   try{
     if(!files){
       parts??=VolveManifest.map(()=>[]);
       const jobs=VolveManifest.flatMap(({chunks},i)=>Array.from({length:chunks},(_,j)=>[i,j]));
       let n=0;
       await Promise.all(jobs.map(async ([i,k])=>{
         const key=i+"-"+k;
         if(!scripts.has(key))scripts.set(key,new Promise((resolve,reject)=>{
           const s=document.createElement("script");s.src=new URL("part-"+key+".js",home).href;
           s.onload=()=>{s.remove();resolve()};s.onerror=()=>{scripts.delete(key);s.remove();reject(Error("Volve · "+key))};
           document.head.append(s);
         }));
         await scripts.get(key);
         if(j===seq){status("Volve2OPM · "+(++n)+" / "+jobs.length);id("bar").value=40*n/jobs.length}
       }));
     }
     if(j===seq){status("GRDECL · COORD / ZCORN");dispatch({kind:"grid",files,parts:files?null:parts},j)}
   }catch(e){if(j===seq)fail(e.message)}
 }
 const ramp=["#26467d","#215b9c","#1d77ac","#1698af","#2eb4a5","#7dc79f","#c4d784","#f3ce6a","#ef9b4c","#ce5838"];
 function showGrid(){
   const opts=[["z","深度 · m|Depth · m|深度 · m|Profondeur · m"],["h","厚度 · m|Thickness · m|層厚 · m|Épaisseur · m"]];
   if(g.PORO)opts.push(["PORO","φ"]);if(g.PERMX)opts.push(["PERMX","kx · mD"]);
   const masks={external:"ACTNUM_2013 / "+l("独立文件|Separate file|別ファイル|Fichier séparé"),embedded:"ACTNUM / "+l("内嵌|Embedded|内蔵|Intégré"),all:"ALL"};
   if(!official)masks.external="ACTNUM / 2";
   const maskKeys=["external","embedded","all"].filter(k=>g[k]);
   const K=official?11:1;
   id("out").innerHTML=`<h3>${official?"Volve2OPM · 2013":l("本地文件 · 来源未核验|Local input · unverified|ローカル・未検証|Fichier local · non vérifié")}</h3>
    <div id="vf-count"></div><div class="svr-row">${select("mask","ACTNUM",maskKeys.map(k=>[k,masks[k]]))}${select("field","属性|Property|物性|Propriété",opts)}
    ${select("filter","筛选|Filter|抽出|Filtre",[[1,"h > 0 · φ > 0"],[0,"ACTNUM"]])}
    <label>K <output id="vf-kn">${K}</output><input type="range" id="vf-k" min="1" max="${g.nz}" value="${K}"></label>
    <label>↻ °<input type="range" id="vf-angle" min="-180" max="180" value="26"></label>
    <label>Z ×<select id="vf-tilt"><option>3</option><option>1</option><option>6</option><option>0</option></select></label></div>
    <canvas id="vf-map" width="1440" height="810" tabindex="0" aria-label="IJK · XYZ"></canvas><div class="vf-scale"></div>
    <div id="vf-legend"></div><div id="vf-pick"></div>
    <div class="svr-row">${button("cells","当前层 CSV|Layer CSV|層 CSV|Couche CSV")}${button("image","PNG")}</div>
    <p>${l("拖动旋转，点击单元查看八角点。各面按角点真实坐标绘制，颜色为所在层单元属性。深度为八点平均，厚度为上下角点垂向差的均值。灰色表示非正厚度。|Drag to rotate. Pick a cell for its eight corners. Faces use actual coordinates. Depth averages eight corners and thickness averages vertical differences. Grey denotes nonpositive thickness.|ドラッグ回転、クリックで8頂点。深度は8点平均、層厚は上下差の平均。灰色は非正層厚。|Glissez pour pivoter et cliquez pour les huit sommets. Profondeur moyenne et épaisseur verticale moyenne. Gris si épaisseur non positive.")}</p>
    <div id="vf-xyz"></div>
    <p class="svr-note">${l("仅显示掩码选中的层顶面。色标随切层变化。未执行断层传导、尖灭、MINPV 或后续属性编辑，掩码计数不等于最终模拟活动单元数。网格不参与井史模型。|Masked layer tops only. Scale varies per layer. Fault transmissibility, pinch, MINPV and later edits are excluded. Mask counts are not final simulator counts. Grid is separate from history fitting.|各層上面のみ。断層、尖滅、MINPV、後処理なし。マスク数と最終セル数は異なる。履歴モデルとは独立。|Toits masqués, échelle par couche. Hors failles, pincements, MINPV et éditions. Le nombre actif final peut différer. Calage indépendant.")}</p>
    <a href="${source}" target="_blank" rel="noopener">Volve2OPM · Chris Dinneen</a>　<a href="${new URL("NOTICE.txt",home)}">Equinor · CC BY-NC-SA 4.0</a>`;
   if(!g.PORO)id("filter").options[0].text="h > 0";
   if(!official)id("filter").value=0;
   const canvas=id("map"),ctx=canvas.getContext("2d");
   let cells=[],faces=[],pick=null,drag=null,frame=0;
   const prop=()=>id("field").value;
   function inspect(){
     if(!pick){id("pick").textContent="—";id("xyz").replaceChildren();return}
     const a=pick;
     id("pick").textContent="IJK "+[a.i+1,a.j+1,a.k+1].join(" / ")+"　Z "+a.z.toFixed(3)+" m　h "+a.h.toFixed(3)+" m　φ "+f(a.PORO)+"　kx "+f(a.PERMX)+" mD";
     id("xyz").innerHTML=table(["#","X · m","Y · m","Z · m"],a.c.map((c,j)=>[j+1,...c.map(v=>v.toFixed(3))]));
   }
   function draw(){
     frame=0;if(!canvas.isConnected)return;
     ctx.fillStyle="#0a1c32";ctx.fillRect(0,0,1440,810);faces=[];
     id("cells").disabled=!cells.length;
     if(!cells.length){id("legend").textContent=l("空层|Empty layer|空層|Couche vide");return}
     const a=+id("angle").value*Math.PI/180,t=+id("tilt").value,c=Math.cos(a),s=Math.sin(a);
     const project=([x,y,z])=>[x*c+y*s,(-y*c+x*s)*(t ? .62 : 1)+t*z*Math.sqrt(1-.62**2),x*s-y*c];
     let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity,v0=Infinity,v1=-Infinity;
     const key=prop(),color=v=>key==="PERMX"?Math.log1p(v):v;
     for(const cell of cells){
       const pts=[0,1,3,2].map(i=>project(cell.c[i]));
       for(const [x,y] of pts){x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)}
       v0=Math.min(v0,cell[key]);v1=Math.max(v1,cell[key]);faces.push({cell,pts,depth:pts.reduce((v,p)=>v+p[2],0)});
     }
     faces.sort((a,b)=>a.depth-b.depth);
     const scale=Math.min(1360/(x1-x0||1),735/(y1-y0||1));
     for(const face of faces){
       const shape=new Path2D();
       face.pts.forEach(([x,y])=>shape.lineTo(720+scale*(x-(x0+x1)/2),405+scale*(y-(y0+y1)/2)));shape.closePath();face.shape=shape;
       const ratio=(color(face.cell[key])-color(v0))/(color(v1)-color(v0)||1);
       ctx.fillStyle=face.cell.h<=0?"#364c60":ramp[Math.min(9,Math.floor(10*ratio))];ctx.fill(shape);
     }
     const chosen=faces.find(x=>x.cell===pick);
     if(chosen){ctx.strokeStyle="white";ctx.lineWidth=3;ctx.stroke(chosen.shape)}
     const label="K "+(+id("k").value)+" · "+id("field").selectedOptions[0].text+" · "+f(v0)+" — "+f(v1)+(key==="PERMX"?" · ln(1 + kx)":"")+" · Z ×"+t;
     id("legend").textContent=label;ctx.fillStyle="#f2fbff";ctx.font="22px monospace";ctx.fillText(label,24,28);
   }
   function redraw(){if(!frame)frame=requestAnimationFrame(draw)}
   function change(){
     const k=+id("k").value-1,key=id("mask").value;
     id("kn").textContent=k+1;
     try{
       const masked=CornerGrid.layer(g,k,key);
       cells=+id("filter").value?masked.filter(c=>c.h>0&&(!g.PORO||c.PORO>0)):masked;
       id("count").innerHTML=cards([["I × J × K",[g.nx,g.ny,g.nz].join(" × "),String(g.n)],["ACTNUM = 1",String(g.counts[key]),"Σ IJK"],["K = "+(k+1),String(cells.length)," / "+masked.length+" · ACTNUM"]]);
       pick=cells.find(v=>v.i===pick?.i&&v.j===pick?.j)??cells[Math.floor(cells.length/2)];inspect();redraw();
     }catch(e){id("out").replaceChildren();fail(e.message)}
   }
   for(const k of ["mask","k","filter"])id(k).oninput=change;
   for(const k of ["angle","tilt","field"])id(k).oninput=redraw;
   canvas.onpointerdown=e=>{drag=[e.clientX,e.clientY,+id("angle").value];canvas.setPointerCapture(e.pointerId)};
   canvas.onpointermove=e=>{if(!drag)return;id("angle").value=drag[2]+(e.clientX-drag[0])*.55;redraw()};
   canvas.onpointerup=e=>{
     if(drag&&Math.hypot(e.clientX-drag[0],e.clientY-drag[1])<5){
       const b=canvas.getBoundingClientRect(),x=(e.clientX-b.left)*1440/b.width,y=(e.clientY-b.top)*810/b.height;
       for(let i=faces.length-1;i>=0;i--)if(ctx.isPointInPath(faces[i].shape,x,y)){pick=faces[i].cell;inspect();redraw();break}
     }drag=null;
   };
   canvas.onpointercancel=()=>drag=null;
   canvas.onkeydown=e=>{if(["ArrowLeft","ArrowRight"].includes(e.key)){id("angle").value=+id("angle").value+(e.key==="ArrowLeft"?-5:5);redraw()}};
   id("image").onclick=()=>{draw();const a=document.createElement("a");a.href=canvas.toDataURL();a.download="grid-K"+id("k").value+".png";a.click()};
   id("cells").onclick=()=>csv("K"+id("k").value,cells.map(v=>({I:v.i+1,J:v.j+1,K:v.k+1,depth_m:v.z,h_m:v.h,phi:v.PORO,kx_mD:v.PERMX,...Object.fromEntries(v.c.flatMap((p,j)=>p.map((x,b)=>["XYZ"[b]+(j+1),x])))})));
   change();
 }

 function chart(rows,keys,labels,unit){
   const field=mode==="fit",lo=Math.min(0,...rows.flatMap(v=>keys.map(k=>v[k])),...rows.map(v=>v.p10)),hi=Math.max(lo+.01,...rows.flatMap(v=>keys.map(k=>v[k])),...rows.map(v=>v.p90));
   const x=i=>rows.length===1?396:80+632*(field?i/(rows.length-1):(rows[i].a-rows[0].a)/(rows.at(-1).a-rows[0].a)),y=v=>231-196*(v-lo)/(hi-lo),stamp=r=>r.month||f(r.a);
   const colors=["#109581","#417de9","#b2752e","#925bcc"];
   const line=k=>rows.flatMap((v,i)=>k==="flat"&&!v.test?[]:[x(i)+","+y(v[k])]);
   const split=field?x(result.split-.5):0;
   id("plot").innerHTML=`<svg viewBox="0 0 770 282" aria-label="${unit}" role="img"><g fill="currentColor" font-size="13">
    <text x="12" y="22">${unit}</text>${field?`<rect x="${split}" y="34" width="${720-split}" height="197" fill="#129d97" opacity=".12"/><text x="${split}" y="24">${l("留出|Test|検証|Test")}</text>`:""}
    ${[0,1,2,3,4].map(j=>`<text text-anchor="end" x="72" y="${235-49*j}">${f(lo+(hi-lo)*j/4)}</text><path d="M80 ${231-j*49}h632" stroke="currentColor" opacity=".14"/>`).join("")}
    ${rows.map((v,i)=>i!==rows.length-1&&(i%5||x(i)>646)?"":`<text x="${x(i)}" y="258" text-anchor="middle">${stamp(v)}</text>`).join("")}</g>
    <polygon points="${line("p10").concat(line("p90").reverse()).join(" ")}" fill="#568cec" opacity=".18"/>
    ${keys.map((k,j)=>`<polyline points="${line(k).join(" ")}" fill="none" stroke="${colors[j]}" stroke-width="2.5" stroke-dasharray="${j>1?"6 4":"none"}"/>`).join("")}
    ${rows.map((v,i)=>`<circle cx="${x(i)}" cy="${y(v[keys[0]])}" r="3" fill="${colors[0]}"><title>${stamp(v)} · ${f(v[keys[0]])}</title></circle>`).join("")}
    </svg><div class="ss-legend">${labels.map((v,j)=>`<span><i style="background:${colors[j]}"></i>${l(v)}</span>`).join("")}　P10–P90</div>`;
   const show=r=>id("read").textContent=stamp(r)+"　"+keys.map((k,i)=>k==="flat"&&!r.test?"":l(labels[i])+" "+f(r[k])).join("　");
   const svg=id("plot").querySelector("svg");
   svg.onpointermove=e=>{const b=svg.getBoundingClientRect();const px=(e.clientX-b.left)*770/b.width;show(rows[rows.reduce((j,_,i)=>Math.abs(x(i)-px)<Math.abs(x(j)-px)?i:j,0)])};
   show(rows.at(-1));
 }
 function renderStudy(){
   const r=result,d=r.decision,a=d.best,b=d.base,field=mode==="fit",last=r.rows[r.split-1].m;
   const win=r.wells.filter(v=>v.test<v.flat).length;
   const prior="先验|Prior|事前|Initial",real="观测|Observed|実測|Observé",flat="末三月|Last 3M|直近3か月|3 mois";
   const trace=r.trace;
   id("out").innerHTML=`<div class="vf-shared"><p class="ss-warn">${l("Volve 月报 · 留出期优于三个月均值的井数|Volve · wells beating the three-month mean on test|Volve · 検証で直近3か月平均を上回る坑井|Volve · puits meilleurs que la moyenne sur trois mois en test")}　${win} / 5　·　r(F-4,F-5) = ${f(r.rho)}　·　${l("注水同步变化会削弱可辨识性。仅作情景研究。|Correlated injections limit identification. Scenarios only.|注水の相関で識別が困難。研究用。|Les injections corrélées limitent l’identification. Étude uniquement.")}</p>
   ${field?cards([["RMSE · 0",trace[0].rmse,"Sm³/d"],["RMSE · "+p.passes,trace.at(-1).rmse,"Sm³/d"],["N × α",p.n+" × "+p.passes,"Σ 1/α = 1"]]):cards([["F-4 / F-5",f(a.a)+" / "+f(a.b),"Sm³/d"],["Δ E[U]",d.gain.mean,"Sm³/d"],["P10 · ΔU",d.gain.p10,"Sm³/d"]])}
   <div class="svr-row">${field?select("well","15/9",wells.map((w,i)=>[i,w])):select("beta","β",[0,.25,.5,.75,1].map(v=>[v,String(v)]))}<b>${field?"qL · 201404 – 201603":"U · F-4 → Sm³/d"}</b></div>
   <div id="vf-plot"></div><div id="vf-read"></div></div>
   <div id="vf-wide"></div>`;
   const metric=table(["15/9","Train 0","Train +","Test 0","Test +","Test 3M"],r.wells.map(w=>[w.name,w.train0,w.train,w.test0,w.test,w.flat]));
   const interval=v=>f(v.mean)+" ["+f(v.p10)+", "+f(v.p90)+"]";
   const results=field?`<h3>${l("井间响应系数 · 均值 [P10, P90]|Response gains · mean [P10, P90]|坑井間応答 · 平均 [P10, P90]|Gains · moyenne [P10, P90]")}</h3>
   <div class="vf-pairs">${r.wells.map(w=>`<strong>${w.name}</strong>${[w.pars.a,w.pars.b].map((v,j)=>`<div title="${interval(v)}">F-${4+j}　${f(v.mean)}<meter min="0" max="1" value="${v.mean}"></meter></div>`).join("")}`).join("")}</div>
   ${table(["15/9","F-4","F-5","τ · d","B · Sm³/d"],r.wells.map(w=>[w.name,...["a","b","tau","base"].map(k=>interval(w.pars[k]))]))}
   <h3>${l("迭代与留出检验|Iteration & test errors|反復と検証|Itérations et test")} · RMSE · Sm³/d</h3>
   ${table(["#","RMSE","Mean SD"],trace.map(t=>[t.iter,t.rmse,t.spread]))}${metric}
   <p>${l("训练误差可能暂时升高。留出期使用已知注水量，未同化同期产量。0 为先验，+ 为末轮。|Training errors may increase. Test uses known injections without fitting test production. 0 denotes prior and + final.|誤差は増加し得る。検証は既知注水量で生産量を同化しない。0 は事前、+ は最終。|L’erreur peut augmenter. Injections connues au test sans caler la production. 0 initial, + final.")}</p>`:
   `<h3>${l("约束下的注采分配|Constrained allocation|制約下の配分|Répartition sous contraintes")} · 30 d · Sm³/d</h3>
    ${table(["","F-4","F-5","β","qo","qw","E[U]","SD","Score"],[b,a].map((v,j)=>[j?l("候选最佳|Best tested|候補最良|Meilleur"):l("基线|Baseline|基準|Référence"),v.a,v.b,v.beta,v.oil,v.water,v.mean,v.sd,v.score]))}
    ${table(["15/9","fw %","qL · base","qL · best","qo · best","qw · best"],wells.map((w,i)=>[w,100*d.cut[i],b.rates[i],a.rates[i],a.rates[i]*(1-d.cut[i]),a.rates[i]*d.cut[i]]))}
    <p>${l("从训练期末状态推演 30 天。总注水固定，在单井上限内枚举分配，基线沿用最近三个月注水比例并按比例限液。β 从等比例限液过渡到低含水优先。表中单井液量是各成员执行策略后的均值。|30 days from the training cutoff. Fixed injection split within well caps. Baseline uses recent three-month shares and proportional curtailment. β interpolates toward low-cut priority. Rates are member-averaged policy outcomes.|学習末から30日。注水配分を制約下で探索。基準は直近3か月比。β は比例制限から低含水優先へ。表は集合平均。|30 jours après calage. Injection fixe répartie sous plafonds. Référence sur trois mois. β passe de la réduction proportionnelle à la priorité aux faibles teneurs en eau. Débits moyens.")}</p>
    <p>U = qo − γ qw　·　Score = E[U] − λ SD(U)　·　n = ${d.grid.length}</p>
    <p class="ss-warn">${l("含水率固定为训练末三月体积比。无井底压力、注入能力曲线、经济成本或后续窜流反馈。ΔU 是模型效用差，不代表增产、收益或可执行井控。|Water cuts fixed at trailing three-month volume fractions. No BHP, injectivity, economics or future breakthrough feedback. ΔU is simulated utility only. Not operating guidance.|含水率は末尾3か月固定。坑底圧、圧入性、経済性、将来の水突破を無視。ΔU はモデル上の差。操業利用不可。|Fractions d’eau fixes sur trois mois. Sans pression de fond, injectivité, coûts ni percée future. ΔU simulée. Aucune consigne opérationnelle.")}</p>${metric}`;
   id("wide").innerHTML=`<div class="svr-row">${button("html","报告 HTML / PDF|Report HTML / PDF|報告 HTML / PDF|Rapport HTML / PDF",true)}${button("export",field?"qL · CSV":"Score · CSV")}${button("ens","ES-MDA · CSV")}${button("json","JSON")}</div>
   ${results}${field?auditPanel(r.audit):""}<h3>${l("方法与数据|Method & data|手法とデータ|Méthode et données")}</h3>
   <p>Volve · 201404 – ${last} · ${l("首月初始化，按日历天数折算两注五采月均量。拟合总液量。|First month initializes liquid rates. Calendar-day rates for two injectors and five producers.|初月初期化、2圧入井と5生産井の暦日平均液量。|Premier mois pour initialiser les débits liquides. Deux injecteurs, cinq producteurs.")}</p>
   <p>τ dqL/dt + qL = B + f₄ I₄ + f₅ I₅　·　Σⱼ fᵢⱼ ≤ 1　·　R = σ² I　·　α = ${p.passes}</p>
   <p>${l("按月恒注入解析积分，逐轮扰动观测并重新正演。条件响应系数受作业、其他井和共同停产影响，不能解释为地质连通概率。CRM 未使用三维网格。|Exact monthly integration at constant input. Perturb observations and rerun each pass. Operations and outages confound gains. They are not geological probabilities. Grid independent.|月間一定注水の解析積分。各反復で観測摂動と再計算。操業の影響を含み地質確率ではない。格子は独立。|Intégration mensuelle exacte à injection constante, observations perturbées à chaque passe. Gains influencés par les arrêts, sans probabilité géologique. Grille indépendante.")}</p>
   <a href="https://www.equinor.com/energy/volve-data-sharing">Volve · Equinor</a>　<a href="${new URL("NOTICE.txt",home)}">CC BY-NC-SA 4.0</a>　<a href="https://www.sciencedirect.com/science/article/pii/S0098300412000994">Emerick & Reynolds (2013)</a>　<a href="https://www.sciencedirect.com/science/article/pii/S0920410509002046">Sayarpour et al. (2009)</a>
   <p class="svr-note">${JSON.stringify(p)} · SHA-256 ${VolveBuild.volveHash}</p>`;
   function redraw(){
     if(field)chart(r.wells[+id("well").value].series,["obs","mean","prior","flat"],[real,"ES-MDA",prior,flat],"qL · Sm³/d");
     else chart(d.grid.filter(v=>v.beta===+id("beta").value).sort((a,b)=>a.a-b.a),["score","mean"],["Score","E[U]"],"Sm³/d");
   }
   if(!field)id("beta").value=a.beta;
   id(field?"well":"beta").onchange=redraw;redraw();
   id("export").onclick=()=>csv(mode,field?r.wells.flatMap((w,j)=>w.series.map((v,i)=>({well:w.name,I4:r.rows[i].iw[0],I5:r.rows[i].iw[1],...v}))):d.grid);
   id("ens").onclick=()=>csv("ensemble",r.models.flatMap((m,j)=>m.map((v,i)=>({member:j+1,well:wells[i],...v}))));
   id("json").onclick=()=>file("study.json",JSON.stringify({revision:VolveBuild.volveHash,p,trace,decision:d.best,summary:r.wells,audit:r.audit},null,2),"application/json");
   if(field){
     id("export").insertAdjacentHTML("afterend",button("audit","预测复核 CSV|Audit CSV|検証 CSV|Contrôle CSV"));
     id("audit").onclick=()=>csv("audit",r.audit.wells.flatMap(w=>w.series.map(v=>({...v,beta:w.beta,J:w.J,online:v.online??null,pressure:v.pressure??null,extrapolate:v.extrapolate??null}))));
   }
   id("html").onclick=()=>{
     const clone=id("out").cloneNode(true);
     clone.querySelectorAll("select").forEach(el=>el.parentElement.replaceWith(document.getElementById(el.id).selectedOptions[0].text));
     clone.querySelectorAll("button").forEach(el=>el.remove());
     file("report.html",`<!doctype html><html><meta charset="utf-8"><title>Volve · ${l(tabs[mode])}</title><style>body{font:14px/1.5 system-ui;color:#183655;margin:auto;padding:3%;max-width:950px;overflow-wrap:anywhere}table{font-size:12px;text-align:right;width:100%;border-collapse:collapse}td,th{border-bottom:1px solid #d1dee4;padding:5px}.ss-stats,.ss-legend{display:flex;gap:12px;flex-wrap:wrap}strong{margin:0 8px}i{display:inline-block;width:20px;height:3px;margin-right:5px}svg{width:100%;break-inside:avoid}h3{break-after:avoid}#vf-read,.vf-pairs{display:none}@media print{button{display:none}table{font-size:10px}}</style><body><button onclick="window.print()">PDF</button><h2>Subtervium · Volve · ${l(tabs[mode])}</h2>${clone.innerHTML}</body></html>`,"text/html;charset=utf-8");
   };
 }

 const inputs=[
  ["n","成员 N|Members|メンバー|Membres",16,160,1],["passes","轮数 α|Passes α|反復数 α|Passes α",1,8,1],["seed","种子|Seed|シード|Graine",1,99999999,1],
  ["hold","留出月数|Test months|検証月数|Mois test",3,9,1],["sigma","σ · Sm³/d",20,1500],
  ["total","总注水|Injection|総圧入|Injection",0,16000],["limit","单井注水上限|Injector cap|圧入井上限|Plafond par injecteur",0,12000],
  ["cap","总产液上限|Liquid cap|総液量上限|Plafond liquide",0,18000],["penalty","产水惩罚 γ|Water penalty γ|水ペナルティ γ|Pénalité eau γ",0,1],["risk","风险权重 λ|Risk weight λ|リスク λ|Risque λ",0,4]
 ];
 function fit(){
   const j=begin();result=null;
   try{dispatch({kind:"fit",p},j)}catch(e){fail(e.message)}
 }
 let sectorP={...VolveSector.defaults},clock=null,sectorGrid=null,observer=null;
 function sectorForm(){
   const labels={i:"I₀",j:"J₀",k:"K₀",dPin:"Δp max · MPa",bhp:"BHPₚ · MPa",limit:"Q max · m³/d",kv:"kᵥ / kₕ",days:"t · d",dt:"Δt max · d"};
   return `<h3>Volve · 5 × 5 × 3</h3>
    ${select("region","网格起点 · IJK|Grid origin · IJK|格子始点 · IJK|Origine · IJK",[["27,30,2","A · 27 / 30 / 2"],["73,33,2","B · 73 / 33 / 2"],["63,40,38","C · 63 / 40 / 38"],["","自定义|Custom|指定|Libre"]])}
    <div class="vf-inputs">${Object.entries(labels).map(([k,v])=>{
      const [min,max]=VolveSector.bounds[k];
      return `<label>${v}<input type="number" name="${k}" min="${min}" max="${max}" value="${sectorP[k]}" required step="${k.length===1?1:"any"}" title="${min} – ${max}"></label>`;
    }).join("")}</div>
    ${select("pattern","中层注采对角线|Middle layer pair|中層の対角線|Paire médiane",[[0,"(1,1) → (5,5)"],[1,"(5,1) → (1,5)"]])}
    <p class="svr-note">${l("只用内置 Volve 网格。自选窗口必须全部有效、相邻面吻合。|Bundled grid only. All cells must be active with matching faces.|内蔵格子のみ。全セル有効、面の一致が必要。|Grille intégrée. Toutes les cellules doivent être actives avec faces conformes.")}</p>`;
 }
 function sectorRun(){
   const form=id("form");
   if(!form.reportValidity())return;
   sectorP={...Object.fromEntries(Array.from(new FormData(form),([k,v])=>[k,+v])),pattern:+id("pattern").value};
   if(!sectorGrid){grid(null);return}
   const j=begin();
   try{dispatch({kind:"sector",mesh:VolveSector.mesh(sectorGrid,sectorP),p:sectorP},j)}
   catch(e){fail(e.message)}
 }
 function bindSector(){
   const form=id("form"),region=id("region");
   region.value=[sectorP.i,sectorP.j,sectorP.k].join(",");
   if(region.selectedIndex<0)region.value="";
   id("pattern").value=sectorP.pattern;
   form.oninput=e=>{
     cancel();id("out").replaceChildren();status(l("请重新运行|Run again|再実行|Relancez"));
     if(e.target===region&&region.value)region.value.split(",").forEach((x,j)=>form.elements["ijk"[j]].value=x);
     if(["i","j","k"].includes(e.target.name))region.value="";
   };
   form.onsubmit=e=>{e.preventDefault();sectorRun()};
   id("run").onclick=sectorRun;id("reset").onclick=()=>{sectorP={...VolveSector.defaults};mount()};
   sectorRun();
 }
 function showSector({coarse,fine:r},m){
   const p=sectorP,{cells,inj,prod}=m;
   const frames=r.frames,last=frames.at(-1);
   const label="教学情景 · 真实网格，假设井位与井控。独立于历史拟合。|Teaching scenario · real grid, hypothetical wells and controls. Independent of history matching.|実格子・仮想坑井の教材。履歴適合とは独立。|Scénario pédagogique · grille réelle, puits hypothétiques, indépendant du calage.";
   const diff=Math.abs(coarse.oil-r.oil)/r.oil*100;
   id("out").innerHTML=`<div>
     <p class="ss-warn">${l(label)}</p>
     ${cards([["PV",m.pv,"m³"],["Σ qo Δt",r.oil,"m³"],["fw",100*last.wc,"% · "+p.days+" d"],["ΔNp",diff,"% · Δt / 2"]])}
     <div class="svr-row">${select("prop","场|Field|物性|Champ",[["sw","Sw"],["pressure","p · MPa"],["kx","kx · mD"],["phi","φ"]])}
     ${select("level","K",[[0,"分层 3D|3D layers|3D 層|3D éclatée"],...[0,1,2].map(j=>[j+1,String(p.k+j)])])}
     ${button("play","播放|Play|再生|Lecture")}<label><output id="vf-day"></output><input id="vf-t" type="range" min="0" max="24" value="24"></label></div>
     <div id="vf-block"></div><small>${l("分层展开 · 层均值按孔隙体积加权 · 点击查看单元|Exploded layers · PV-weighted means · select a cell|分解図・間隙体積加重平均・セルを選択|Vue éclatée · moyennes pondérées par volume poreux · sélectionner une maille")}</small><div class="vf-scale"></div><div id="vf-range"></div><div id="vf-pick" aria-live="polite"></div>
     </div><div id="vf-wide">
     <div class="svr-row">${button("flowcsv","井动态 CSV|Well CSV|坑井 CSV|Puits CSV",true)}${button("fieldcsv","全时步场 CSV|All frames CSV|全時刻 CSV|Tous les pas CSV")}${button("replay","JSON")}</div>
     <h3>${l("产液剖面与含水率|Liquid rates & water cut|液量・含水率|Débits et teneur en eau")}</h3>
     <div id="vf-curves"></div>
     ${table(["Δt max · d","CFL","Steps","Np · m³","Wp · m³","Max ε / PV","Max |Σq| · m³/d"],[coarse,r].map((v,j)=>[p.dt/(j+1),.12/(j+1),v.steps,v.oil,v.water,v.error,v.residual]))}
     <p>${l("上图采用细时间步。两次计算同时减半时间步上限和单元流出体积分数上限。差值仅反映时间步敏感性。|Fine run shown. Both time and outflow limits are halved. Difference measures time sensitivity only.|細かい時間刻みを表示。時間と流出率の上限を半減し時間感度のみ比較。|Résultat fin. Pas maximal et fraction sortante divisés par deux. Écart temporel uniquement.")}</p>
     <h3>${l("控制方程与边界|Equations & boundaries|方程式と境界|Équations et limites")}</h3>
     <p>Σ qᵢⱼ = Qᵢ　·　PVᵢ ΔSwᵢ/Δt = Qwᵢ − Σ fw,up qᵢⱼ　·　qᵢⱼ = Tᵢⱼ λₜ,ₕ (pᵢ − pⱼ)</p>
     <p>Sw₀ = Swc = Sor = 0.2　·　s = (Sw − 0.2)/0.6　·　krw = s²　·　kro = (1 − s)²　·　μw/o = 0.7 / 3 cP</p>
     <p>${l("封闭、不可压、不计重力及毛管力。井指数固定，注入纯水，达到注量上限后降低注井压力。压力随当前饱和度稳态求解。|Closed, incompressible, no gravity or capillarity. Constant well conductance, pure water injection. Reduce injector pressure at rate cap. Steady pressure at each saturation state.|閉境界・非圧縮、重力と毛管力なし。井指数固定。純水注入、上限時に圧入圧低下。各飽和度で定常圧力。|Système fermé incompressible sans gravité ni capillarité. Indice fixe, eau pure, pression réduite au plafond. Pression stationnaire à chaque saturation.")}</p>
     <p>J = 120 m³/(d·MPa)　·　Q max: ${f(r.capDays)} d　·　I+ ${ijk(inj)} → P− ${ijk(prod)}</p>
     <p class="ss-warn">${l("八点高斯积分体积。两点通量近似使用面法向距离，面导流按串联阻力计算，流度取调和均值。非正交会引入空间误差。无断层跨面连接，不用于现场设计。|Eight-point Gauss volume. Two-point flux uses normal distances, series resistance and harmonic mobility. Skew causes spatial error. No fault connections or field design.|8点積分。面法線距離・直列抵抗・調和移動度の二点流束。非直交誤差あり。断層接続なし、現場設計不可。|Volume par huit points de Gauss. Flux à deux points, distances normales, résistances en série et mobilité harmonique. Erreur de non-orthogonalité. Sans failles, hors conception réelle.")} θmax = ${f(m.skew)}°</p>
     <a href="${source}">Volve2OPM ↗</a>　<a href="https://www.cambridge.org/core/books/an-introduction-to-reservoir-simulation-using-matlabgnu-octave/consistent-discretizations-on-polyhedral-grids/85B4E512E3EA746EF141885FEAF066CC">Lie · Discretization ↗</a>
     </div>`;
   function ijk(n){const c=cells[n];return [c.i,c.j,c.k].join("/")}
   function resize(){
     const svg=id("block")?.querySelector("svg");
     if(svg)svg.setAttribute("viewBox",id("block").clientWidth<480?svg.dataset.narrow:svg.dataset.full);
   }
   observer?.disconnect();observer=new ResizeObserver(resize);observer.observe(id("block"));
   let picked=inj;
   function inspect(){
     const row=frames[+id("t").value],c=cells[picked];
     id("pick").textContent=`IJK ${ijk(picked)}  ·  z ${f(c.x[2])} m  ·  φ ${f(c.phi)}  ·  kx ${f(c.kx)} mD  ·  Sw ${f(row.sw[picked])}  ·  ${f(row.pressure[picked])} MPa`;
   }
   function draw(){
     const row=frames[+id("t").value],prop=id("prop").value,level=+id("level").value;
     const values=row[prop]||cells.map(c=>c[prop]);
     const [lo,hi]=prop==="sw"?[.2,.8]:prop==="pressure"?[p.bhp,p.bhp+p.dPin]:[Math.min(...values),Math.max(...values)];
     id("day").textContent=f(row.day)+" d";
     id("range").textContent=`${f(lo)} — ${f(hi)} · ${id("prop").selectedOptions[0].text}　 I+ ${f(row.pin)} MPa　 P− ${p.bhp} MPa`;
     const offset=cells[0].c[0],shapes=cells.map((c,n)=>[0,1,3,2].map(b=>{
       const [x,y,z]=c.c[b].map((v,j)=>v-offset[j]);
       return level?[x,-y]:[x+.55*y,.22*x-.4*y+.3*z+Math.floor(n/25)*196];
     }));
     const flat=shapes.flat(),xs=flat.map(r=>r[0]),ys=flat.map(r=>r[1]);
     const minX=Math.min(...xs),minY=Math.min(...ys),width=Math.max(...xs)-minX,height=Math.max(...ys)-minY;
     const polys=shapes.map((points,n)=>{
       if(level&&Math.floor(n/25)!==level-1)return "";
       const color=ramp[Math.min(9,Math.max(0,Math.floor(10*(values[n]-lo)/(hi-lo||1))))];
       const [x,y]=[0,1].map(k=>points.reduce((s,v)=>s+v[k],0)/4);
       return `<g data-cell="${n}" tabindex="0" role="button" aria-label="IJK ${ijk(n)}"><polygon points="${points.join(" ")}" stroke="${picked===n?"#fff":"#0b2438"}" stroke-width="${picked===n?3:1}" fill="${color}"/><title>${ijk(n)} · ${f(values[n])}</title>${n===inj||n===prod?`<circle cx="${x}" cy="${y}" r="12" fill="#0b192c"/><text x="${x}" y="${y+4}" text-anchor="middle" fill="white" font-size="12">${n===inj?"I+":"P−"}</text>`:""}</g>`;
     }).join("");
     const stamps=[];
     const labels=[0,1,2].map(z=>{
       if(level&&level!==z+1)return "";
       const top=shapes.slice(z*25,(z+1)*25).flat();
       const x=Math.max(...top.map(v=>v[0])),y=top.reduce((s,v)=>s+v[1],0)/top.length;
       const layer=cells.slice(z*25,(z+1)*25);
       const mean=key=>layer.reduce((s,c,j)=>s+c.pv*row[key][25*z+j],0)/layer.reduce((s,c)=>s+c.pv,0);
       stamps.push(`<div><b>K ${p.k+z}</b> <span>Sw ${(100*mean("sw")).toFixed(1)}%</span> <span>${mean("pressure").toFixed(2)} MPa</span></div>`);
       return `<g class="vf-layer-text" transform="translate(${minX+width+34},${y})" font-family="monospace" font-size="14" fill="#b8cbe2">
        <path stroke="#688aa7" d="M${x-(minX+width)-29} 0 H-9"/><text fill="#58ddce" y="-18">K = ${p.k+z}</text>
        <text y="4">Sw ${(100*mean("sw")).toFixed(1)}%</text><text y="25">${mean("pressure").toFixed(2)} MPa</text></g>`;
     }).join("");
     id("block").innerHTML=`<svg style="--vf-aspect:${width+32}/${height+32}" data-narrow="${minX-16} ${minY-16} ${width+32} ${height+32}" viewBox="${minX-16} ${minY-16} ${width+158} ${height+32}" role="group" aria-label="IJK">${polys}${labels}</svg><div class="vf-stamps">${stamps.join("")}</div>`;
     const svg=id("block").querySelector("svg");
     svg.dataset.full=svg.getAttribute("viewBox");
     resize();
     inspect();
     const yMax=Math.max(...frames.map(v=>v.q))*1.04;
     const curves=[["qo","#128f81",v=>v.q*(1-v.wc)],["qw","#4681e8",v=>v.q*v.wc],["fw","#ba792e",v=>v.wc*yMax]];
     id("curves").innerHTML=`<svg viewBox="0 0 680 182"><g fill="currentColor" font-size="13"><text x="6" y="16">${f(yMax)} m³/d</text><text x="595" y="16">100% fw</text><text x="12" y="170">0</text><text x="596" y="170">${p.days} d</text><path stroke="currentColor" opacity=".25" fill="none" d="M28 22H650M28 86H650M28 150H650"/><path stroke="currentColor" d="M${28+622*row.day/p.days} 22v128"/></g>${curves.map(([,color,u])=>`<polyline stroke="${color}" stroke-width="2.5" fill="none" points="${frames.map(v=>[28+622*v.day/p.days,150-128*u(v)/yMax]).join(" ")}"/>`).join("")}</svg><div class="ss-legend">${curves.map(([name,color,u],j)=>`<span><i style="background:${color}"></i>${name} ${j===2?f(100*row.wc)+"%":f(u(row))+" m³/d"}</span>`).join("")}</div>`;
   }
   const play=l("播放|Play|再生|Lecture");
   function stop(){clearInterval(clock);clock=null;id("play").textContent=play}
   id("play").onclick=()=>{
     if(clock)return stop();
     if(+id("t").value===24)id("t").value=0;
     draw();id("play").textContent="Ⅱ";
     clock=setInterval(()=>{id("t").value=+id("t").value+1;draw();if(+id("t").value>=24)stop()},300);
   };
   for(const k of ["t","level","prop"])id(k).oninput=()=>{
     if(k==="t")stop();
     if(k==="level"&&+id(k).value)picked=picked%25+25*(+id(k).value-1);
     draw();
   };
   id("block").onclick=e=>{
     const node=e.target.closest("[data-cell]");if(!node)return;
     picked=+node.dataset.cell;draw();
   };
   id("block").onkeydown=e=>{
     if(["Enter"," "].includes(e.key)){e.preventDefault();e.target.dispatchEvent(new MouseEvent("click",{bubbles:true}));id("block").querySelector('[data-cell="'+picked+'"]')?.focus()}
   };
   id("flowcsv").onclick=()=>csv("synthetic-wells",frames.map(v=>({days:v.day,Pin_MPa:v.pin,Pout_MPa:p.bhp,I_m3d:v.q,qo_m3d:v.q*(1-v.wc),qw_m3d:v.q*v.wc,fw:v.wc,Np_m3:v.oil,Wp_m3:v.water,Wi_m3:v.injected})));
   id("fieldcsv").onclick=()=>csv("synthetic-fields",frames.flatMap(v=>cells.map(({i,j,k,x,phi,kx,pv},n)=>({days:v.day,i,j,k,x_m:x[0],y_m:x[1],z_m:x[2],phi,kx_mD:kx,PV_m3:pv,Sw:v.sw[n],P_MPa:v.pressure[n]}))));
   id("replay").onclick=()=>file("sector.json",JSON.stringify({scenario:"Synthetic controls / Volve2OPM",revision:VolveBuild.volveHash,p,mesh:m,coarse,fine:r},(_,v)=>ArrayBuffer.isView(v)?Array.from(v):v),"application/json");
   draw();
 }
 function auditPanel(a){
   return `<h3>${l("留出预测复核|Holdout audit|検証期間の再評価|Contrôle hors échantillon")} · RMSE · Sm³/d</h3>
   ${table(["15/9","3M","CRM","β","3M + βΔCRM"],[...a.wells.map(w=>[w.name,w.flat,w.crm,w.beta,w.blend]),["Σ",a.scores[0],a.scores[1],"—",a.scores[2]]])}
   <p>${l("仅在训练期内滚动重拟合三次，每次验证随后三个月。逐井最小二乘选择 β ∈ [0,1]。在末三月实测均值上叠加 CRM 相对自身末三月均值的变化，负值截零。β = 0 表示仅用基线。留出期注水已知。|Three expanding fits with three-month validation blocks inside training only. Per-well least squares β ∈ [0,1] adds the CRM change from its own trailing mean to the observed three-month mean, floored at zero. β = 0 retains the baseline. Test injection is known.|訓練期間内で3回再推定し各3か月検証。直近3か月の実測平均に CRM の同期間平均からの変化を加算し負値はゼロ。坑井別最小二乗 β ∈ [0,1]。ゼロなら基準のみ。検証時の注水量は既知。|Trois ajustements croissants et validations de trois mois sur entraînement seul. β ∈ [0,1] par moindres carrés par puits. Ajouter à la moyenne observée sur trois mois la variation du CRM depuis sa moyenne, minimum zéro. β nul garde la référence. Injection connue.")}</p>
   <h3>${l("井下压力条件回放|Downhole pressure replay|坑内圧力による再現|Rejeu avec pression de fond")}</h3>
   ${table(["15/9","Train","Test","J · Sm³/d/bar","RMSE · u","RMSE · u + p","p ↗↘"],a.wells.map(w=>[w.name,w.n,w.m,w.J,w.online,w.pressure,w.m?w.series.filter(x=>x.extrapolate).length:null]))}
   <p class="ss-warn">${l("使用同期实际开井时数与井下仪表压力，仅作条件回放，不能视为提前预测。F-12 无有效压力，留空。J 为表观响应，压力越界月份计入末列。|Uses actual concurrent hours and gauge pressure for conditional replay, not advance prediction. F-12 lacks pressure. J is apparent response. Last column counts extrapolated months.|同月の実稼働時間と坑内計測圧を使う条件付き再現。事前予測不可。F-12 は欠測。J は見かけの応答。末列は外挿月数。|Heures et pression mesurées du même mois. Rejeu conditionnel sans prévision anticipée. F-12 sans pression. J apparent. Dernière colonne : mois extrapolés.")}</p>
   <p>q = u max(0, q̄on − J (p − p̄))　·　J ≥ 0　·　u = h / (24 d)</p>
   <p>${l("日压力按有效生产小时加权。有效覆盖 ≥90%，开井占比 ≥25%，训练 ≥6 月且压力方差 ≥1 bar²。按小时加权回归，在相同月份与 J=0 比较。|Daily pressure weighted by producing hours. Coverage ≥90%, uptime ≥25%, ≥6 train months and pressure variance ≥1 bar². Hour-weighted regression versus J=0 on identical months.|生産時間加重。網羅率90%以上、稼働25%以上、訓練6か月以上、分散1 bar²以上。同月で J=0 と時間加重回帰を比較。|Pression pondérée par heures. Couverture ≥90 %, activité ≥25 %, ≥6 mois, variance ≥1 bar². Régression pondérée en heures face à J=0 sur les mêmes mois.")}</p>`;
 }
 const fieldUI=VolveFieldUI({l,id,f,button,select,table,cards,csv,file,source,begin,cancel,dispatch,status,fail,grid,getGrid:()=>sectorGrid});
 const jointUI=JointUI({l,id,f,button,select,table,cards,csv,file,source,begin,cancel,dispatch,status,fail,grid,getGrid:()=>sectorGrid});
 function mount(){
   cancel();mode=tab();const isGrid=mode==="grid";
   const items=inputs.map(([k,label,min,max,step],i)=>`<label>${l(label)}${i>=5&&i<=7?" · Sm³/d":""}<input name="${k}" id="vf-${k}" type="number" required min="${min}" max="${max}" value="${p[k]}" step="${step??"any"}" title="${min} – ${max}"></label>`);
   root.innerHTML=`<div class="vf-tabs">${Object.entries(tabs).map(([k,v],i)=>`<a href="#${k}" ${mode===k?'aria-current="page"':""}>0${i+1}　${l(v)}</a>`).join("")}</div>
    <div class="vf-layout"><form class="svr-panel" id="vf-form">
    ${mode==="joint"?jointUI.form():["loop","wells"].includes(mode)?fieldUI.form(mode):mode==="sector"?sectorForm():isGrid?`<h3>Volve2OPM · METRIC</h3><p class="svr-note">108 × 100 × 63 · 13.7 MB</p>
    <label>${l("本地文件 · 支持多选|Local files · multi-select|複数選択|Fichiers locaux")}<input type="file" multiple id="vf-file"></label>
    <p class="svr-note">GRDECL · SPECGRID / DIMENS + COORD + ZCORN · m<br>+ ACTNUM / PORO / PERMX<br>≤ 160 MiB · ≤ 1.5M cells</p>
    <p>${l("请选择几何和配套属性文件。支持重复值 n*v。仅解析文本，文件不上传。|Select geometry with optional property files. Text and n*v repeats only. Files stay local.|形状と物性を選択。テキスト・n*v 対応。端末内で処理。|Sélectionnez géométrie et propriétés. Texte et répétitions n*v. Traitement local.")}</p>`:
    `<h3>ES-MDA · CRM</h3><div class="vf-inputs">${items.slice(0,5).join("")}</div><details ${fieldOpen()}><summary>${l(tabs.plan)}</summary><div class="vf-inputs">${items.slice(5).join("")}</div></details>`}
    <div class="svr-row">${button("run",isGrid?"载入 Volve|Load Volve|Volve 読込|Charger Volve":"运行|Run|実行|Exécuter",true)}${button("cancel","取消|Cancel|中止|Annuler")}${isGrid?"":button("reset","默认|Reset|初期値|Défaut")}</div>
    <progress id="vf-bar" max="100" hidden></progress><div role="status" id="vf-status"></div>
    <a class="svr-link" href="ensemble-lab.html">EnKF ↗</a></form>
    <section id="vf-out"></section></div>`;
   function fieldOpen(){return mode==="plan"?"open":""}
   id("cancel").hidden=true;
   id("cancel").onclick=()=>{cancel();status(l("已取消|Cancelled|中止|Annulé"))};
   if(mode==="joint"){jointUI.bind();return}
   if(["loop","wells"].includes(mode)){fieldUI.bind(mode);return}
   if(mode==="sector"){bindSector();return}
   if(isGrid){
     id("run").onclick=()=>grid(null);
     id("file").onchange=e=>{const a=Array.from(e.target.files);e.target.value="";if(a.length)grid(a)};
     if(!g&&sectorGrid){g=sectorGrid;official=true}
     if(g)showGrid();else grid(null);
   }else{
     const form=id("form");
     form.oninput=()=>{cancel();result=null;id("out").replaceChildren();status(l("请重新运行|Run again|再実行|Relancez"))};
     const start=e=>{
       e.preventDefault();if(!form.reportValidity())return;
       p=Object.fromEntries(Array.from(new FormData(form),([k,v])=>[k,+v]));fit();
     };
     id("run").onclick=start;form.onsubmit=start;
     id("reset").onclick=()=>{p={...defaults};result=null;mount()};
     if(result)renderStudy();else fit();
   }
 }
 window.addEventListener("hashchange",()=>{if(mode!==tab())mount()});mount();
})();

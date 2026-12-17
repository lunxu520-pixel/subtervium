"use strict";
(()=>{
 const root=document.getElementById("discovery"),$=id=>document.getElementById("v-"+id);
 const locale=["zh","en","ja","fr"].indexOf(document.documentElement.lang.slice(0,2));
 const L=s=>s.split("|")[locale]||s.split("|")[0],F=(v,d=2)=>Number(v).toFixed(d);
 const eng=discoveryVolume(discoveryEngine()),c=eng.config;
 const {nx,ny,nz,stations,dx,dy,dz,times,channels,top}=c,plane=nx*nz,n=plane*ny;
 const xM=x=>(x+.5)*dx,yM=y=>(y-5)*dy,zM=z=>top+(z+.5)*dz;
 const xyz=(x,y,z)=>[xM(x),yM(y),zM(z)].join(" / ")+" m";
 const index=(x,y,z)=>y*plane+z*nx+x,loc=i=>[i%nx,Math.floor(i/plane),Math.floor(i/nx)%nz];
 const screen=q=>{const {site,layer}=eng.decode(q);return loc(eng.cell(site,channels[layer??1]))};
 const range=(size,fn)=>Array.from({length:size},(_,i)=>fn(i)),sum=a=>a.reduce((x,y)=>x+y,0);
 const opt=(v,t,current)=>`<option value="${v}" ${current===v?"selected":""}>${t}</option>`;
 const button=(act,t,cl="",props="")=>`<button type="button" data-op="${act}" class="${cl}" ${props}>${t}</button>`;
 const label={
   seed:L("种子|Seed|シード|Graine"),restart:L("重新开始|Restart|やり直す|Recommencer"),
   rnd:L("新世界|New world|新規|Nouveau"),remaining:L("剩余预算|Credits left|残り予算|Crédits restants"),
   wells:L("井位|Wells|坑井|Puits"),acq:L("观测记录|Survey log|観測記録|Relevés"),
   sigma:L("对数渗透率不确定性|RMS uncertainty|二乗平均平方根偏差|Incertitude RMS"),
   volume:L("高渗期望体积|Expected high-k volume|高浸透期待体積|Volume perméable attendu"),
   k:L("反演|Estimate|推定|Estimation"),initial:L("先验|Prior|事前|A priori"),
   sd:L("不确定性|Uncertainty|不確実性|Incertitude"),probability:L("高渗概率|P(high k)|高浸透確率|P(k élevé)"),
   truth:L("真值|Truth|真値|Vérité"),err:L("误差|Error|誤差|Erreur"),pressure:L("压降|Drawdown|圧力降下|Rabattement"),
   m:L("观测|Observed|観測|Mesuré"),previous:L("采集前预测|Pre-survey|観測前|Avant mesure"),
   bill:L("费用|Cost|費用|Coût"),gain:L("信息增益|Information gain|情報利得|Gain d’information"),
   drop:L("方差降幅|Variance reduction|分散減少|Réduction de variance"),
   reveal:L("提交靶点并揭晓|Submit & reveal|確定して検証|Valider et révéler"),
   target:L("靶点|Target|目標|Cible"),sample:L("采集观测|Acquire|観測する|Mesurer"),
   replay:L("复盘|Replay|再現|Rejouer"),cancel:L("取消|Cancel|キャンセル|Annuler"),
   survey:L("布井与观测|Survey design|観測計画|Plan de mesure"),compare:L("验证与误差|Validation|検証|Validation"),
   rank:L("每点预算收益|Benefit per credit|費用対効果|Gain par crédit"),
   synthetic:L("合成数据|Synthetic data|合成データ|Données synthétiques")
 };
 const store="petro:discovery:3d:v1",tag="SYNTHETIC · "+c.version;
 let logarithmic=true,state,busy=false,mode="k",criterion="drop",t=3,channel=1,selected=0,x=6,y=5,z=9,accept;
 let previousSize=0,resetSelection=false;
 const cell=()=>index(x,y,z);
 const pricePoint=()=>eng.encode(y*stations+Math.round(x/2),sensor,channel);
 let sensor="pressure",guess={};
 const channelNames={
   pressure:"Δp(t)",phi:L("孔隙度 φ|Porosity φ|孔隙率 φ|Porosité φ"),
   sand:L("砂质指数|Sand index|砂質指数|Indice de sable"),
   temp:L("温度 T|Temperature T|温度 T|Température T"),
   resistivity:L("电阻率|Resistivity|比抵抗|Résistivité"),
   reflection:L("地震反射|Reflection|反射係数|Réflexion")
 };
 const locationText=q=>{
   const [a,b,d]=screen(q);
   return eng.decode(q).type==="pressure"?xyz(a,b,d):[xM(a),yM(b)].join(" / ")+" m";
 };
 const fluids={water:L("水|Water|水|Eau"),oil:L("油|Oil|油|Huile"),gas:L("气|Gas|ガス|Gaz")};
 const layers={
   meanTemp:[channelNames.temp,48,68,"T / °C"],sdTemp:["σ T",0,4,"σ T / °C"],
   heat:["P(T ≥ 60 °C)",0,1],hc:["P(Sw ≤ 0.65)",0,1],
   meanLogSw:["μ log₁₀ Sw",-1,0],sdLogSw:["σ log₁₀ Sw",0,.3],
   temp:[channelNames.temp,48,68,"T / °C"],p0:[L("初始压力|Static pressure|初期圧力|Pression initiale"),11.8,13.8,"p₀ / MPa"],
   phi:[channelNames.phi,.03,.31],sand:[channelNames.sand,0,1],
   oil:[fluids.oil+" · So",0,1],gas:[fluids.gas+" · Sg",0,1],water:[fluids.water+" · Sw",0,1],
   fracture:[L("裂缝|Fracture|亀裂|Fracture"),0,1],fault:[L("断层分区|Fault block|断層区分|Bloc de faille"),0,1]
 };
 const guessFields={k:["k / mD",0,1e7],temp:["T / °C",-273.15,1000],vol:["V (k ≥ 100 mD) / 10⁶ m³",0,n*dx*dy*dz/1e6]};
 function checked(raw){
   const out={};
   if(!raw||typeof raw!=="object"||Array.isArray(raw))throw Error("forecast");
   for(const [k,[,min,max]] of Object.entries(guessFields)){
     const v=raw[k];if(v==null)continue;
     if(!Number.isFinite(v)||v<min||v>max)throw Error(k);
     out[k]=v;
   }
   if(typeof raw.fluid==="string"&&Object.hasOwn(fluids,raw.fluid))out.fluid=raw.fluid;
   return out;
 }
 function hypothesis(){
   const r=state.result,a=state.attributes,i=r?r.target:cell();
   const title=L("资源假设|Resource hypothesis|資源仮説|Hypothèse de ressources");
   const type=L("主导流体|Dominant fluid|主要流体|Fluide dominant");
   const volume=p=>F(sum(p)*dx*dy*dz/1e6,3);
   const estimate={k:10**state.estimate.k[i],temp:a.meanTemp[i],vol:state.estimate.expectedVolume/1e6};
   const head=heading(title,"◎ "+xyz(...loc(i)));
   const info=`<p>μ T = ${F(estimate.temp)} ± ${F(a.sdTemp[i])} °C · P(Sw ≤ 0.65) = ${F(100*a.hc[i],1)}% · E[V] (T ≥ 60 °C / Sw ≤ 0.65) = ${volume(a.heat)} / ${volume(a.hc)} × 10⁶ m³</p>`;
   if(!r)return `<article class="dd-card v-stage">${head}${info}
    <p>${L("可选预测随当前靶点提交。体积按全区岩石体积计算，不是可采储量。|Optional forecasts follow the selected target. Volume refers to bulk rock across the grid, not recoverable reserves.|予測は現在の目標で確定。体積は全域の岩石体積で可採量ではありません。|Prévisions facultatives pour la cible sélectionnée. Volume de roche sur toute la grille, hors réserves récupérables.")}</p>
    <div class="v-pred">${Object.entries(guessFields).map(([k,[name,min,max]])=>`<label>${name}<input data-guess="${k}" id="v-pred-${k}" type="number" min="${min}" max="${max}" step="any" placeholder="—" value="${guess[k]??""}"></label>`).join("")}
    <label>${type}<select data-guess="fluid" id="v-pred-fluid">${opt("","—",guess.fluid)}${Object.entries(fluids).map(([k,v])=>opt(k,v,guess.fluid)).join("")}</select></label></div></article>`;
   const g=r.geology,Q=r.quality,actual={k:10**g.k[i],temp:g.temp[i],vol:r.actual/1e6};
   const dominant=Object.keys(fluids).sort((u,v)=>g[v][i]-g[u][i])[0];
   const row=(name,pred,est,val,err)=>`<tr><td>${name}</td><td>${pred??"—"}</td><td>${est}</td><td>${val}</td><td>${err}</td></tr>`;
   return `<article class="dd-card v-stage">${head}${info}<div class="dd-scroll"><table><thead><tr><th>${label.target}</th><th>${title}</th><th>${label.k}</th><th>${label.truth}</th><th>${L("个人绝对误差|Your absolute error|予測絶対誤差|Votre erreur absolue")}</th></tr></thead><tbody>
    ${Object.entries(guessFields).map(([k,[name]])=>row(name,guess[k],F(estimate[k],3),F(actual[k],3),guess[k]==null?"—":F(Math.abs(guess[k]-actual[k]),3))).join("")}
    ${row(type,fluids[guess.fluid],"—",fluids[dominant],guess.fluid?guess.fluid===dominant?"✓":"×":"—")}</tbody></table></div>
    <p>RMSE · T = ${F(Q.temperatureRMSE,3)} °C · log₁₀ Sw = ${F(Q.logSwRMSE,4)}</p>
    ${[["T ≥ 60 °C",Q.hot],["Sw ≤ 0.65",Q.hydrocarbon]].map(([name,q])=>`<p>${name} · ${label.k} / ${label.truth} = ${F(q.expected/1e6,3)} / ${F(q.volume/1e6,3)} × 10⁶ m³ · Brier = ${F(q.brier,5)}</p>`).join("")}</article>`;
 }
 const point=q=>{const [ix,iy,iz]=screen(q);return String.fromCharCode(65+ix/2)+(iy+1)+" · "+(eng.decode(q).type==="pressure"?zM(iz)+" m":channelNames[eng.decode(q).type])};
 root.innerHTML=`<div class="dd-strip"><div><a href="discovery.html">← 2D Lab</a> <strong id="v-stage">${label.synthetic}</strong></div>
 <div><label>${label.seed}<input id="v-seed" type="number" required min="1" max="99999999" value="202612"></label>${button("restart",label.restart)}${button("random","+ "+label.rnd)}</div></div>
 <div role="status" id="v-status" aria-live="polite"></div><div id="v-main"></div>
 <dialog id="v-confirm"><p></p><div>${button("cancel",label.cancel)}${button("confirm","OK","dd-primary")}</div></dialog>`;
 const url=URL.createObjectURL(new Blob([discoveryEngine.toString(),"\n",discoveryVolume.toString(),"\n(",volumeWorker.toString(),")()"],{type:"text/javascript"}));
 const worker=new Worker(url);URL.revokeObjectURL(url);
 function fail(e){
   busy=false;$("main").inert=false;
   $("status").textContent=L("无法完成，请检查输入。|Unable to finish. Check input.|入力を確認してください。|Vérifiez les données.")+" "+e.message;
 }
 function send(d){
   if(busy)return;
   busy=true;$("main").inert=true;
   $("status").textContent=L("更新反演…|Updating inverse model…|推定中…|Inversion en cours…");
   if(d.cmd==="start"&&!state)d.cache=globalThis.discoveryPrior;
   worker.postMessage({...d,sensor});
 }
 const record=()=>({meta:tag,sensor,guess,seed:state.seed,actions:state.history.slice(1).map(v=>v.q),target:state.result?.target??null});
 function save(){try{localStorage.setItem(store,JSON.stringify({...record(),cursor:cell(),channel}))}catch{}}
 function start({meta,seed,actions,target,cursor,channel:ch,sensor:instrument="pressure",guess:raw={}}){
   if(meta!==tag||!Number.isInteger(seed)||seed<1||seed>99999999||
      typeof instrument!=="string"||!Object.hasOwn(eng.sensors,instrument)||
      (target!=null&&(!Number.isInteger(target)||target<0||target>=n)))throw Error("3D JSON");
   eng.validateActions(actions);guess=checked(raw);sensor=instrument;
   [x,y,z]=Number.isInteger(cursor)&&cursor>=0&&cursor<n?loc(cursor):target!=null?loc(target):screen(actions.at(-1)??(c.origin*3+1));
   channel=[0,1,2].includes(ch)?ch:1;mode="k";t=3;
   resetSelection=true;   send({cmd:"start",seed,actions,target});
 }
 worker.onerror=fail;
 worker.onmessage=({data:d})=>{
   if(d.error){fail(Error(d.error));return}
   if(d.phase){
     $("status").textContent=(d.phase==="prior"?label.initial:"PCG")+" · "+d.i+" / "+d.total;return;
   }
   state=d.state;globalThis.discoveryPrior=null;
   busy=false;$("main").inert=false;$("status").textContent="";$("seed").value=state.seed;
   if(state.history.length!==previousSize||resetSelection)selected=state.history.length-1;
   previousSize=state.history.length;resetSelection=false;save();render();
 };
 try{start(JSON.parse(localStorage.getItem(store)))}catch{start({meta:tag,seed:202612,actions:[]})}
 const colors=["#112244","#214d83","#197a9d","#0ea096","#6cd5b0","#ceea9d","#ffd072","#f18647"];
 const palettes={};
 function ramp(p){
   const name=p.join();if(palettes[name])return palettes[name];
   const rgb=p.map(s=>[1,3,5].map(i=>parseInt(s.slice(i,i+2),16)));
   return palettes[name]=range(256,j=>{
     const a=j*(p.length-1)/255,i=Math.min(p.length-2,Math.floor(a));
     return "rgb("+rgb[i].map((v,h)=>Math.round(v+(a-i)*(rgb[i+1][h]-v))).join(",")+")";
   });
 }
 function current(layer=mode){
   const r=state.result;
   let a=state.estimate[layer],unit="log₁₀ k [mD]",lo=-1,hi=3.3,p=colors;
   if(layer==="sd"){lo=0;hi=1.1;unit="σ log₁₀ k"}
   if(layer==="probability"){lo=0;hi=1;unit="P(k ≥ 100 mD)"}
   if(layer==="initial")a=state.initial;
   if(layer==="truth")a=r.truth;
   if(layer==="err"){a=r.err;lo=-2;hi=2;unit="Δ log₁₀ k";p=["#3976cd","#e9eef4","#de5656"]}
   if(layer==="pressure"){a=r.snapshots[t];lo=0;hi=Math.ceil(Math.max(...r.snapshots.at(-1)));unit="kPa"}
   if(Object.hasOwn(layers,layer)){
     const [name,min,max,u]=layers[layer];lo=min;hi=max;unit=u||name;
     a=state.attributes[layer]??r.geology[layer];
   }
   const lut=ramp(p);
   const log=layer==="pressure"&&logarithmic;
   const ratio=v=>log?Math.log10(Math.max(.001,v)/.001)/Math.log10(hi/.001):(v-lo)/(hi-lo);
   return {a,lo:log ? .001 :lo,hi,unit,p,log,color:i=>lut[Math.max(0,Math.min(255,Math.round(ratio(a[i])*255)))]};
 }
 // Linked plan, section and cutaway use the exact same cell, without smoothing.
 function block(f){
   const canvas=$("block"),g=canvas.getContext("2d");
   const pt=(a,b,h)=>[65+a*25+b*22,168+a*4-b*13+h*17];
   function face(ix,iy,iz,corners){
     g.beginPath();for(const [a,b,h] of corners)g.lineTo(...pt(ix+a,iy+b,iz+h));
     g.closePath();g.fillStyle=f.color(index(ix,iy,iz));g.fill();g.strokeStyle="#05142741";g.lineWidth=1;g.stroke();
   }
   for(let i=0;i<nx;i++)for(let j=y;j<ny;j++)face(i,j,z,[[0,0,0],[1,0,0],[1,1,0],[0,1,0]]);
   for(let h=z;h<nz;h++){
     for(let i=0;i<nx;i++)face(i,y,h,[[0,0,0],[1,0,0],[1,0,1],[0,0,1]]);
     for(let j=y;j<ny;j++)face(nx-1,j,h,[[1,0,0],[1,1,0],[1,1,1],[1,0,1]]);
   }
   for(const q of new Set(drilled(state.history))){
     const [i,j]=screen(q*3);if(j<y)continue;
     const [u,v]=pt(i+.5,j+.5,z);
     g.beginPath();g.moveTo(u,v);g.lineTo(u,v-58);g.strokeStyle="#d1ffff";g.lineWidth=3;g.stroke();
     g.beginPath();g.arc(u,v,6,0,Math.PI*2);g.fillStyle="#0b192c";g.fill();
   }
   const [u,v]=pt(x+.5,y,z+.5);
   for(const [width,color] of [[8,"#0b192c"],[3,"#ffffff"]]){
     g.strokeStyle=color;g.lineWidth=width;g.beginPath();g.arc(u,v,12,0,Math.PI*2);g.stroke();
   }
   g.fillStyle="#d8eafe";g.font="24px monospace";g.fillText("x → 1000 m",300,592);
   g.fillText("y ↗",873,88);g.fillText("z ↓",12,125);
 }
 function section(f,plan){
   const rows=plan?ny:nz,w=22,h=plan?17:12;
   let cells="",pins="",labels="";
   for(let j=0;j<rows;j++){
     for(let i=0;i<nx;i++){
       const k=plan?index(i,ny-1-j,z):index(i,y,j);
       cells+=`<rect x="${i*w}" y="${j*h}" width="${w}" height="${h}" fill="${f.color(k)}"><title>${xyz(...loc(k))} · ${F(f.a[k],3)} ${f.unit}</title></rect>`;
     }
     if((plan?[0,2,5,8,10].includes(j):j%3===0||j===rows-1))labels+=`<text x="-8" y="${(j+.5)*h+5}" text-anchor="end">${plan?yM(ny-1-j):zM(j)}</text>`;
   }
   for(let j=0;j<stations;j++)labels+=`<text x="${(j*2+.5)*w}" y="-9">${String.fromCharCode(65+j)}</text>`;
   for(const o of state.history){
     const [i,j,d]=screen(o.q);
     if(!plan&&j!==y)continue;
     const X=(i+.5)*w,Y=((plan?ny-1-j:d)+.5)*h;
     if(o.type==="reflection"){
       pins+=`<path d="M${X+7} ${plan?Y-5:0}l10 0 -5 9Z" fill="#ffd072" stroke="#102345"/>`;continue;
     }
     if(o.type!=="pressure"&&!plan){
       pins+=`<path d="M${X} 0V${rows*h}" stroke="#fff" stroke-dasharray="4 3" stroke-width="3"/>`;continue;
     }
     if(!plan)pins+=`<path d="M${X} 0V${Y}" stroke="#bcebf6" stroke-width="2"/>`;
     pins+=`<circle cx="${X}" cy="${Y}" r="5" fill="#0b192c" stroke="#fff" stroke-width="2"/>`;
   }
   const X=(x+.5)*w,Y=((plan?ny-1-y:z)+.5)*h;
   return `<svg data-map="${plan?"plan":"profile"}" tabindex="0" role="img" aria-label="${plan?"x y":"x z"} / m" viewBox="0 0 626 ${rows*h+42}"><g transform="translate(58 28)" font-size="15" text-anchor="middle" fill="#cde0f7">
   <g shape-rendering="crispEdges">${cells}</g>${labels}<text x="-24" y="-9">${plan?"y":"z"}/m</text>
   ${pins}<path d="M0 ${Y}H550M${X} 0V${rows*h}" stroke="#fff" opacity=".8" stroke-dasharray="4 4"/>
   <circle cx="${X}" cy="${Y}" r="9" stroke="#071e35" stroke-width="6" fill="none"/><circle cx="${X}" cy="${Y}" r="9" stroke="#fff" stroke-width="2" fill="none"/></g></svg>`;
 }
 const stat=(k,v,h)=>`<div><small>${k}</small><strong>${v}</strong><small>${h}</small></div>`;
 const heading=(name,controls="")=>`<div class="dd-head"><b>${name}</b>${controls}</div>`;
 const drilled=h=>h.filter(o=>o.type!=="reflection").map(o=>o.site);
 function survey(){
   const q=pricePoint(),chosen=state.choices.find(a=>a.q===q);
   const ranked=state.choices.filter(a=>a.bill<=state.budget).sort((a,b)=>b[criterion]/b.bill-a[criterion]/a.bill);
   return `<article class="dd-card">${heading(label.survey,`<select id="v-sensor" aria-label="${label.survey}">${Object.entries(channelNames).map(([v,t])=>opt(v,t+" · "+eng.sensors[v].fee,sensor)).join("")}</select>${sensor==="pressure"?`<select id="v-channel" aria-label="z / m">${channels.map((a,i)=>opt(i,"z = "+zM(a)+" m",channel)).join("")}</select>`:""}`)}
   <p>${L("按最近站位采样，靶点独立选择。新井加收 18 点，反射剖面无需钻井。下方按当前观测类型排名。|Nearest station, independent target. New well +18. Reflection needs no well. Ranking uses this channel.|最寄りの地点で観測。目標は別。新井＋18、反射は掘削不要。選んだ観測で順位付け。|Station la plus proche, cible distincte. Forage +18, inutile pour la réflexion. Classement par type choisi.")}</p>
   <div class="dd-pin"><b>${point(q)}</b> ${locationText(q)}</div>
   <p>${chosen?"E = "+F(chosen.gain)+" bit · ΔVar = "+F(chosen.drop,5):"✓ "+label.m}</p>
   <div class="v-action">${button("collect",label.sample+(chosen?" · "+chosen.bill:""),"dd-primary",chosen&&chosen.bill<=state.budget?"":"disabled")}${button("reveal",label.reveal)}</div>
   <hr>${heading(label.rank,`<select aria-label="Design" id="v-criterion">${["drop","gain"].map(m=>opt(m,label[m],criterion)).join("")}</select>`)}
   <p>${L("选择建议可定位到该测点。|Select to locate a suggested sensor.|候補を選択して位置を確認。|Sélectionnez pour localiser le capteur.")}</p>
   ${ranked.slice(0,3).map((v,j)=>button("locate",`<span>${j+1}　${point(v.q)}</span><b>${F(v[criterion]/v.bill,criterion==="gain"?3:6)}</b>`,v.q===q?"v-rank dd-current":"v-rank",`data-q="${v.q}"`)).join("")||"—"}
   </article>`;
 }
 function assessment(){
   const r=state.result,maximum=Math.max(...r.slices.flatMap(a=>[a.prior,a.rmse]));
   return `<article class="dd-card">${heading(label.compare,button("target","◎ "+label.target))}
   <div class="dd-pin">${xyz(...loc(r.target))} · ${label.truth} ${F(10**r.truth[r.target],1)} mD · ${label.k} ${F(10**state.estimate.k[r.target],1)} mD</div>
   <div class="dd-scoring">
   ${stat("RMSE · log₁₀ k",F(r.before,3)+" → "+F(r.after,3),label.initial+" → "+label.k)}
   ${stat(L("留井压力 RMSE|Held-out RMSE|未観測井 RMSE|RMSE hors puits"),F(r.heldRMSE,3)+" kPa","n = "+r.heldCount)}
   ${stat("k ≥ 100 mD · 10⁶ m³",F(r.inferred/1e6)+" / "+F(r.actual/1e6),label.k+" / "+label.truth)}
   ${stat(L("区间覆盖率|Coverage|被覆率|Couverture"),F(r.covered*100,1)+"%","±1.96 σ")}
   </div><p>y / m　·　RMSE　${label.initial} → ${label.k}</p>
   ${r.slices.map((v,j)=>button("slice",`<span>${v.y}</span><span class="v-bars"><i style="width:${100*v.prior/maximum}%"></i><i style="width:${100*v.rmse/maximum}%"></i></span><span>${F(v.prior,3)} → ${F(v.rmse,3)}</span>`,j===y?"v-rank dd-current":"v-rank",`data-y="${j}"`)).join("")}</article>`;
 }
 const historyMenu=()=>`<select id="v-history" aria-label="${label.acq}">${state.history.map((v,j)=>opt(j,(j+1)+" · "+point(v.q),selected)).join("")}</select>`;
 const depthAt=(o,i)=>top+(i+(o.type==="reflection"?1:.5))*dz;
 function profilePanel(o){
   const trace=o.type==="reflection",all=[...o.data,...o.before];
   const lo=Math.min(...all),hi=Math.max(...all);
   const X=p=>85+(p-lo)*407/(hi-lo||1),Y=i=>30+(depthAt(o,i)-top)*279/(nz*dz);
   const line=(a,c,d)=>`<polyline points="${a.map((v,i)=>X(v)+","+Y(i)).join(" ")}" fill="none" stroke="${c}" stroke-dasharray="${d}" stroke-width="2.7"/>`;
   return `<article class="dd-card">${heading(label.acq,historyMenu())}
    <p>${locationText(o.q)} · σ = ${o.sigma} ${o.unit} · ${label.bill} ${o.bill}</p>
    <svg class="dd-plot" role="img" aria-label="${channelNames[o.type]}" viewBox="0 0 550 343"><g fill="currentColor" font-size="15">
    <text x="13" y="19">z / m</text><text x="280" y="19" text-anchor="middle">${o.unit}</text>
    ${range(7,j=>`<path d="M77 ${30+j*46.5}h425" stroke="currentColor" opacity=".17"/><text x="67" y="${35+j*46.5}" text-anchor="end">${top+dz*j*3}</text>`).join("")}
    ${range(5,j=>`<text x="${85+407*j/4}" y="331" text-anchor="middle">${F(lo+(hi-lo)*j/4,3)}</text>`).join("")}</g>
    ${trace?o.interfaces.map(z=>`<path d="M77 ${30+(z-top)*279/(nz*dz)}h425" stroke="#e78b25" stroke-dasharray="3 2"/>`).join(""):""}
    ${line(o.before,"#899db8","6 4")}${line(o.data,"#10a598","0")}
    ${o.data.map((v,i)=>`<circle cx="${X(v)}" cy="${Y(i)}" r="4" fill="#10a598"><title>${depthAt(o,i)} m · ${F(v,5)} ${o.unit}</title></circle>`).join("")}</svg>
    <p>┄ ${label.previous}　● ${label.m} · E = ${F(o.gain)} bit · KL = ${F(o.kl)} bit · ΔVar = ${F(o.drop,5)}</p>
    ${trace?`<p>${L("候选界面|Candidate interfaces|境界候補|Interfaces possibles")} · |R| &gt; 3σ　${o.interfaces.length?o.interfaces.join(", ")+" m":"—"}</p>`:""}
    <details><summary>${label.m} · ${o.unit} ↓</summary><div class="dd-scroll"><table><thead><tr><th>z / m</th><th>${label.previous}</th><th>${label.m}</th>${trace?"<th>Zᵢ₊₁ / Z₀</th>":""}</tr></thead>
    <tbody>${o.data.map((v,i)=>`<tr><td>${depthAt(o,i)}</td><td>${F(o.before[i],4)}</td><td>${F(v,4)}</td>${trace?`<td>${F(o.relativeZ[i+1],4)}</td>`:""}</tr>`).join("")}</tbody></table></div></details></article>`;
 }

 function logPanel(){
   const o=state.history[selected];
   if(o.type!=="pressure")return profilePanel(o);
   const v=[...o.data,...o.before,0],lo=Math.min(...v),hi=Math.max(...v),a=i=>67+440*times[i]/36,b=p=>175-150*(p-lo)/(hi-lo||1);
   const plot=(vs,col,dash)=>`<polyline points="${vs.map((p,i)=>a(i)+","+b(p)).join(" ")}" fill="none" stroke="${col}" stroke-dasharray="${dash}" stroke-width="2.6"/>${vs.map((p,i)=>`<circle r="4.5" cx="${a(i)}" cy="${b(p)}" fill="${col}"><title>${times[i]} h · ${F(p,4)} kPa</title></circle>`).join("")}`;
   return `<article class="dd-card">${heading(label.acq,historyMenu())}
   <p>${xyz(...screen(o.q))} · σ = ${c.sigma} kPa · ${label.bill} ${o.bill}</p>
   <svg viewBox="0 0 550 222" class="dd-plot" role="img" aria-label="Δp / kPa"><g fill="currentColor" font-size="14" text-anchor="end">
   ${range(5,i=>`<path d="M67 ${25+37.5*i}h440" stroke="currentColor" opacity=".15"/><text x="60" y="${30+37.5*i}">${F(hi-(hi-lo)*i/4,hi-lo<1?3:1)}</text>`).join("")}
   ${times.map((v,i)=>`<text x="${a(i)}" y="198" text-anchor="middle">${v}</text>`).join("")}
   <text x="56" y="14">kPa</text><text x="305" y="218">t / h</text></g>
   ${plot(o.before,"#899db8","6 4")}${plot(o.data,"#10a598","0")}</svg>
   <table><thead><tr><th>t / h</th><th>┄ ${label.previous}</th><th>● ${label.m}</th></tr></thead><tbody>
   ${times.map((v,i)=>`<tr><td>${v}</td><td>${F(o.before[i],3)}</td><td>${F(o.data[i],3)}</td></tr>`).join("")}</tbody></table>
   <p>E = ${F(o.gain)} bit · KL = ${F(o.kl)} bit · ΔVar = ${F(o.drop,5)}</p></article>`;
 }
 function render(){
   const r=state.result,a=state.estimate,h=state.history,f=current();
   const choices=["k","probability","sd","initial",...(r?["truth","err","pressure"]:[])];
   const sites=new Set(drilled(h));
   $("stage").textContent=label.synthetic+" · "+(r?label.compare:L("盲勘|Blind|ブラインド|À l’aveugle"));
   $("main").innerHTML=`${r?`<div class="dd-strip"><div><strong>◎ ${xyz(...loc(r.target))}</strong></div><a id="v-flood" href="discovery-flood.html#${encodeURIComponent(JSON.stringify(record()))}">${L("用该靶点对比三维水驱方案|Compare 3D waterfloods here|この地点で水攻法を比較|Comparer les injections sur cette cible")} →</a></div>`:""}<div class="dd-stats">
   ${stat(label.remaining,state.budget+" / 100",label.acq+" · "+h.length)}
   ${stat(label.wells,sites.size+" / 143","D6 · 45 m³/d")}
   ${stat(label.sigma,F(Math.sqrt(a.variance),3),"log₁₀ k [mD]")}
   ${stat(label.volume,F(a.expectedVolume/1e6)+" × 10⁶ m³","k ≥ 100 mD")}
   </div>
   <article class="dd-card v-stage">
   ${heading("3D FV　25 × 11 × 18",`<div class="dd-tabs">${choices.map(m=>button("mode",label[m],m===mode?"dd-current":"",`data-mode="${m}" aria-pressed="${m===mode}"`)).join("")}<select aria-label="3D" id="v-property">${opt("k",label.k+" · k",Object.hasOwn(layers,mode)?mode:"k")}${Object.entries(layers).filter(([v])=>state.attributes[v]||r).map(([v,[name]])=>opt(v,(state.attributes[v]?label.k:label.truth)+" · "+name,mode)).join("")}</select></div>`)}
   ${mode==="pressure"?`<div class="dd-tabs">t / h ${times.map((v,i)=>button("time",v,i===t?"dd-current":"",`data-t="${i}"`)).join("")}${button("scale",logarithmic?"log₁₀ kPa ⇄":"kPa ⇄","dd-current")}${button("source","◎ D6")}</div>`:""}
   <div class="v-scenes"><div><canvas id="v-block" width="970" height="620" aria-label="3D x y z"></canvas>
   <div class="dd-key"><b>${f.log?"log₁₀ · ":""}${f.unit}</b><span>≤ ${f.lo}</span><i style="background:linear-gradient(90deg,${f.p.join(",")})"></i><span>≥ ${f.hi}</span></div>
   <div class="dd-pin"><b>◎ ${r?L("查询|Probe|照会|Sonde"):label.target}</b> ${xyz(x,y,z)} · ${["k","truth","initial"].includes(mode)?F(10**f.a[cell()],2)+" mD":(mode==="pressure"&&f.a[cell()]<.001?f.a[cell()].toExponential(2):F(f.a[cell()],4))+" "+f.unit} · P≥100 = ${F(a.probability[cell()]*100,1)}%</div>
   </div><div class="v-pair">${section(f,true)}${section(f,false)}</div></div>
   <div class="v-coords">${[["x",x,nx,xM],["y",y,ny,yM],["z",z,nz,zM]].map(([axis,v,num,units])=>`<label>${axis} = ${units(v)} m <input id="v-${axis}" type="range" min="0" max="${num-1}" value="${v}"></label>`).join("")}</div>
   <p>${L("点击平面图或剖面图定位，方向键微调。圆点为测压或井位，虚线为测井，三角为反射，三维图保留 y、z 不小于当前切片的部分。|Click plan or section, refine with arrows. Dots mark wells, dashes logs, triangles reflections. The cutaway retains y and z at or above the selected values.|平面と断面をクリックし矢印で調整。白点は観測、立体は選択した y、z 以上の範囲。|Cliquez sur la carte ou la coupe, ajustez avec les flèches. Points blancs pour les mesures. Bloc conservé aux valeurs de y et z supérieures ou égales.")}</p>
   </article>
   ${r?`<article class="dd-card v-stage">${heading(L("同剖面对照|Matched sections|同一断面の比較|Comparaison des coupes"),"y = "+yM(y)+" m · log₁₀ k [mD] · −1 … 3.3")}
   <div class="v-dual"><div>${label.k}${section(current("k"),false)}</div><div>${label.truth}${section(current("truth"),false)}</div></div></article>`:""}
   ${hypothesis()}
   <div class="dd-grid dd-even">${r?assessment():survey()}${logPanel()}</div>
   <div class="dd-strip"><div>${button("csv",label.acq+" CSV ↓")}${r?button("volume","3D CSV ↓")+button("log","PCG ↓"):""}</div><div>${button("json","JSON ↓")}${button("load",label.replay+" ↑")}<input type="file" id="v-file" hidden accept=".json"></div></div>
   ${r?`<div class="dd-pin">PCG · max ‖r‖/‖b‖ = ${Math.max(...r.log.map(v=>v.relativeResidual)).toExponential(2)} · ΔV (36 h) = ${r.log.at(-1).closure.toExponential(3)} m³ · Σ iter = ${sum(r.log.map(v=>v.iterations))}</div>`:""}`;
   block(f);
 }
 function confirm(text,fn){accept=fn;$("confirm").querySelector("p").textContent=text;$("confirm").showModal()}
 function output(op){
   const r=state.result,h=state.history;
   let rows,content;
   if(op==="json")content=JSON.stringify({...record(),cursor:cell(),channel,config:c,history:h,attributes:state.attributes,estimate:state.estimate,result:r},(_,v)=>ArrayBuffer.isView(v)?Array.from(v):v);
   else{
     if(op==="csv"){
       rows=[["synthetic_seed","action","type","unit","sigma","x_m","y_m","z_m","t_h","before","sd_before","observed","relative_impedance_below","candidate_boundary","cost_once","expected_bits_once","kl_bits_once","variance_drop_once"]];
       h.forEach((v,j)=>{
         const [a,b,d]=screen(v.q),p=v.type==="pressure";
         v.data.forEach((value,i)=>rows.push([state.seed,j,v.type,v.unit,v.sigma,xM(a),yM(b),p?zM(d):depthAt(v,i),p?times[i]:"",v.before[i],v.sd[i],value,v.relativeZ?.[i+1],v.interfaces?+v.interfaces.includes(depthAt(v,i)):"",...(i?["","","",""]:[v.bill,v.gain,v.kl,v.drop])]));
       });
     }else if(op==="volume"){
       const geoKeys=["phi","sand","oil","gas","water","temp","p0","fracture","fault","impedance"],estKeys=Object.keys(state.attributes);
       rows=[["synthetic_seed","x_m","y_m","z_m","median_mD","truth_mD","posterior_sd_log10k","p_ge_100mD",...estKeys,...geoKeys.map(k=>"truth_"+k+(k==="temp"?"_C":k==="p0"?"_MPa":k==="impedance"?"_MRayl":"")),...times.map(t=>"drawdown_"+t+"h_kPa")]];
       for(let i=0;i<n;i++){
         const [a,b,d]=loc(i);rows.push([state.seed,xM(a),yM(b),zM(d),10**state.estimate.k[i],10**r.truth[i],state.estimate.sd[i],state.estimate.probability[i],...estKeys.map(k=>state.attributes[k][i]),...geoKeys.map(k=>r.geology[k][i]),...r.snapshots.map(s=>s[i])]);
       }
     }else rows=[["synthetic_seed","t_h","iterations","relative_residual","storage_error_m3"],...r.log.map(v=>[state.seed,v.hour,v.iterations,v.relativeResidual,v.closure])];
     content=rows.map(v=>v.join(",")).join("\r\n");
   }
   const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([content],{type:op==="json"?"application/json":"text/csv"}));
   a.download="synthetic-3D-"+state.seed+"-"+op+(op==="json"?".json":".csv");a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);
 }
 function move(i,j,h){
   x=Math.min(nx-1,Math.max(0,i));y=Math.min(ny-1,Math.max(0,j));z=Math.min(nz-1,Math.max(0,h));
   save();render();
 }
 root.addEventListener("keydown",e=>{
   if(!e.target.dataset.map||busy)return;
   const [a,b]=({ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]})[e.key]||[];
   if(a===undefined)return;
   e.preventDefault();
   const plan=e.target.dataset.map==="plan";
   move(x+a,y-(plan?b:0),z+(plan?0:b));
   root.querySelector('[data-map="'+e.target.dataset.map+'"]').focus({preventScroll:true});
 });
 const replaceText=L("替换当前三维实验并重算？|Replace the 3D run and recompute?|現在の3D実験を置き換えて再計算しますか。|Remplacer et recalculer l’expérience 3D ?");
 root.addEventListener("click",e=>{
   if(busy)return;
   const svg=e.target.closest("[data-map]");
   if(svg){
     const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());
     const plan=svg.dataset.map==="plan",row=Math.floor((p.y-28)/(plan?17:12));
     move(Math.floor((p.x-58)/22),plan?ny-1-row:y,plan?z:row);return;
   }
   const btn=e.target.closest("[data-op]");if(!btn)return;
   const d=btn.dataset,op=d.op;
   if(op==="cancel"||op==="confirm"){$("confirm").close();if(op==="confirm")accept();return}
   if(op==="random"||op==="restart"){
     if(op==="restart"&&!$("seed").reportValidity())return;
     const seed=op==="random"?1+crypto.getRandomValues(new Uint32Array(1))[0]%99999999:+$("seed").value;
     confirm(replaceText+" #"+seed,()=>start({meta:tag,seed,actions:[]}));return;
   }
   if(["csv","volume","log","json"].includes(op))return output(op);
   if(op==="load")return $("file").click();
   if(op==="collect"){
     const q=pricePoint(),choice=state.choices.find(a=>a.q===q);
     confirm(label.sample+" · "+point(q)+" · "+locationText(q)+" · "+label.bill+" "+choice.bill+" / "+state.budget,()=>send({cmd:"collect",q}));return;
   }
   if(op==="reveal"){
     for(const input of root.querySelectorAll("[data-guess]"))if(!input.reportValidity())return;
     const target=cell();confirm(label.reveal+" · "+xyz(x,y,z)+" ?",()=>send({cmd:"reveal",target}));return;
   }
   if(op==="target")return move(...loc(state.result.target));
   if(op==="mode")mode=d.mode;
   if(op==="time")t=+d.t;
   if(op==="scale")logarithmic=!logarithmic;
   if(op==="source")return move(...screen(c.origin*3+1));
   if(op==="slice")y=+d.y;
   if(op==="locate"){
     const info=eng.decode(+d.q);if(info.type==="pressure"){[x,y,z]=screen(+d.q);channel=info.layer}else [x,y]=screen(+d.q);
   }
   save();render();
 });
 function trackGuess(e){
   const k=e.target.dataset.guess;if(!k||busy||state.result)return;
   const v=e.target.value;
   if(!v||!e.target.validity.valid)delete guess[k];
   else guess=checked({...guess,[k]:k==="fluid"?v:+v});
   save();
 }
 root.addEventListener("input",trackGuess);
 root.addEventListener("change",async e=>{
   const v=+e.target.value,id=e.target.id;
   if(e.target.dataset.guess)return trackGuess(e);
   if(id==="v-sensor"){sensor=e.target.value;send({cmd:"sensor"});return}
   if(id==="v-property"){mode=e.target.value;render();$("property").focus({preventScroll:true});return}
   if(id==="v-file"){
     const file=e.target.files[0];e.target.value="";if(!file)return;
     try{
       if(file.size>4000000)throw Error("4 MB");
       const data=JSON.parse(await file.text());
       confirm(replaceText,()=>{try{start(data)}catch(err){fail(err)}});
     }catch{fail(Error("3D JSON"))}
     return;
   }
   if(id==="v-x")x=v;
   else if(id==="v-y")y=v;
   else if(id==="v-z")z=v;
   else if(id==="v-channel")channel=v;
   else if(id==="v-criterion")criterion=e.target.value;
   else if(id==="v-history")selected=v;
   else return;
   save();render();document.getElementById(id).focus({preventScroll:true});
 });
 const notes=[
  ["联合观测|Joint survey|複合観測|Mesures combinées","孔隙度、砂质指数、温度与电阻率逐层采样。理想洁净岩石假设 log₁₀ Rt = log₁₀[0.08/(φ Sw)²]。反射系数 R = ΔZ/ΣZ，已知深度，Z₀ 归一为 1。3σ 界面仅为候选。|Cell logs include porosity, sand index, T and resistivity. Ideal clean rock: log₁₀ Rt = log₁₀[0.08/(φ Sw)²]. Depth-indexed R = ΔZ/ΣZ, normalized Z₀ = 1. A 3σ pick is tentative.|各層の孔隙率・砂質指数・温度・比抵抗。清浄岩を仮定し log₁₀ Rt = log₁₀[0.08/(φ Sw)²]。既知深度の R = ΔZ/ΣZ、Z₀ = 1。3σ は境界候補。|Mesures par couche. Roche propre idéale, log₁₀ Rt = log₁₀[0.08/(φ Sw)²]. Profondeurs connues, R = ΔZ/ΣZ, Z₀ = 1. Seuil indicatif de 3σ."],
  ["解释边界|Limitations|限界|Limites","温度与饱和度是合成地质属性，非多相热流计算。概率由温度与 log₁₀ Sw 的高斯近似获得。低含水率不能区分油气。Brier 是概率对 0/1 真值的均方误差，越低越好。|T and saturation are synthetic attributes without multiphase heat transport. Gaussian T and log₁₀ Sw give proxy probabilities. Low Sw cannot separate oil and gas. Brier is mean squared probability error, lower is better.|温度・飽和率は合成属性で多相熱流解析は含みません。温度と log₁₀ Sw の正規近似。低 Sw から油とガスは識別不能。Brier は確率の平均二乗誤差で小さいほど良好。|T et saturation sont synthétiques, sans transport thermique multiphasique. Lois normales pour T et log₁₀ Sw. Un faible Sw ne distingue pas huile et gaz. Brier mesure l’erreur quadratique moyenne des probabilités."],
 ["盲勘|Blind survey|ブラインド探査|Exploration à l’aveugle","每个地质种子独立于 96 个固定先验样本。D6 在 1295 m 的记录免费。每层测压 12 点，首次钻井另加 18 点。噪声标准差 0.25 kPa，按种子、井位和深度固定。模型与二维版使用相同地质场，压力解、预算和存档相互独立。|Seed independent of 96 fixed prior samples. D6 at 1295 m is free. Each interval costs 12, new wells add 18. Noise SD 0.25 kPa, fixed by seed, site and depth. Same geology as 2D, separate flow solution, budget and saves.|事前96例とは独立。D6の1295 mは無料。各深度12点、新井は追加18点。ノイズ標準偏差0.25 kPa。2Dと同じ地質、圧力計算・予算・保存は独立。|96 modèles a priori indépendants du tirage. D6 à 1295 m gratuit. Mesure 12 crédits, forage 18 de plus. Écart-type 0,25 kPa fixé par graine et capteur. Géologie commune à la 2D, calcul, budget et sauvegarde séparés."],
 ["三维渗流|3D flow|3D 浸透流|Écoulement 3D","等温单相微可压缩，等向渗透率，六面封闭，初始压降零。抽采井为恒流量单元汇。网格中心有限体积，面传导率调和平均，后向欧拉。IC(0) 预条件共轭梯度法逐步核验相对残差，未达标中止。无井储、表皮、重力分异及多相耦合。|Isothermal slightly compressible single phase, isotropic k. Closed box, zero initial drawdown. Cell sink at fixed rate. Cell-centred FV, harmonic faces, backward Euler. IC(0)-PCG checks relative residual every step and stops on failure. No well storage, skin, segregation or multiphase coupling.|等温単相微圧縮・等方。全境界閉鎖、初期圧力降下ゼロ、一定流量。有限体積、調和平均、後退オイラー。IC(0)-PCG は相対残差未達で停止。坑井貯留・スキン・重力分離・多相連成なし。|Fluide monophasique légèrement compressible isotherme, milieu isotrope fermé. Rabattement initial nul, débit constant. Volumes finis, moyenne harmonique, Euler implicite. Arrêt si le résidu IC(0)-PCG dépasse le seuil. Sans stockage de puits, skin, ségrégation ni couplage multiphasique.","φ cₜ V Δs/Δt + ∑ Tᵢⱼ(sᵢ − sⱼ) = Qᵢ · Δt = 1 h · Δx/y/z = 40/40/10 m · μ = 1 mPa·s · cₜ = 1.4 × 10⁻⁹ Pa⁻¹ · ‖r‖/‖b‖ ≤ 10⁻⁹"],
 ["反演与验证|Inference & validation|逆解析と検証|Inversion et validation","先验响应由同一三维求解器预计算。低秩高斯条件化近似，有限样本可能产生伪相关和区间欠覆盖。E 为潜变量的预期信息增益，ΔVar 为全域平均对数渗透率方差减少量。两者按费用归一化后排序。留井误差在完全未钻的井位计算，对比无噪声正演值与条件预测。体积按 k ≥ 100 mD 的网格统计，不表示储量。|Prior responses precomputed with this solver. Low-rank Gaussian conditioning may give spurious correlations and undercoverage. E measures expected information on latent coefficients. ΔVar is mean log-k variance reduction. Rank per credit. Held-out error compares noiseless and predicted drawdown at undrilled wells. High-k volume is not reserves.|同一ソルバーで事前応答を計算。低ランクガウス推定には偽相関や過小評価の可能性。潜在係数の期待情報利得または全域平均分散減少を費用で割る。未掘削井の無雑音圧力で検証。体積は埋蔵量ではありません。|Réponses a priori précalculées par ce solveur. Approximation gaussienne de rang limité, corrélations parasites possibles. Gain latent E ou réduction de variance moyenne par crédit. Validation sur pressions sans bruit aux puits non forés. Le volume ne mesure pas les réserves.","E = ½ Σ log₂(1 + vᵀCv/σ²) · ΔVar = tr[G(C − C′)] · G = AᵀA / 4950"]
 ];
 root.insertAdjacentHTML("beforeend",`<details class="dd-card dd-notes"><summary>${L("方法、适用条件与参考资料|Methods, limits & references|手法・条件・資料|Méthodes, limites et références")}</summary>${notes.map(([h,p,s])=>`<h3>${L(h)}</h3><p>${L(p)}</p>${s?"<code>"+s+"</code>":""}`).join("")}
 <h3>${L("同预算盲测|Equal-budget test|同予算の検証|Essai à budget égal")} · 91001–91016</h3>
 <p>${L("16 个合成世界。两种增测方案各花 78 点。压力误差统一在三种方案均未钻的 140 个井位上比较。观测压力拟合更好，不保证渗透率更准确。|16 synthetic worlds. Each additional design costs 78. Pressure errors use the same 140 undrilled sites. Better pressure prediction need not improve permeability recovery.|合成16例。両追加案の費用は78点。共通の未掘削140地点で検証。圧力予測の改善は浸透率精度を保証しません。|16 mondes synthétiques. Chaque plan supplémentaire coûte 78. Comparaison sur les mêmes 140 sites non forés. Une meilleure prévision des pressions ne garantit pas une meilleure perméabilité.")}</p>
 <div class="dd-scroll"><table><tr><th>${label.survey}</th><th>${label.bill}</th><th>RMSE log₁₀ k</th><th>RMSE kPa</th><th>±1.96 σ</th></tr>${globalThis.volumeScores.map(({id,values:v})=>`<tr><td>${label[id]||id}</td><td>${v[0]}</td><td>${F(v[1],4)}</td><td>${F(v[2],4)}</td><td>${F(100*v[3],1)}%</td></tr>`).join("")}</table></div>
 <p><a download href="${locale===0?"":"../"}geo/volume-validation.csv">${label.compare} CSV ↓</a></p>
 <h3>${L("联合观测盲测|Joint survey benchmark|複合探査の検証|Évaluation conjointe")} · 92001–92008</h3>
 <p>${L("每组花费 90 点，比较 8 个合成世界的平均误差，留出相同的 139 个站位。联合观测改善了温度与压降预测，但 log₁₀ k 误差上升。模型给出的不确定性减小，不代表真值误差一定减小。|Each design costs 90 credits. Mean errors over 8 synthetic worlds and 139 common holdout stations. Joint data improve T and drawdown here, but log₁₀ k error increases despite lower estimated uncertainty.|各案90点、合成8例で平均し共通139地点で検証。複合観測で温度と圧力の予測は改善しましたが、不確実性の低下に反し log₁₀ k の誤差は増加しました。|Chaque plan coûte 90 crédits. Moyennes sur 8 mondes synthétiques avec 139 stations de contrôle communes. T et pression sont mieux prédites mais l’erreur log₁₀ k augmente malgré la baisse de l’incertitude estimée.")}</p>
 <div class="dd-scroll"><table><thead><tr><th>${label.survey}</th><th>RMSE log₁₀ k</th><th>RMSE °C</th><th>RMSE log₁₀ Sw</th><th>RMSE kPa</th><th>RMS σ log₁₀ k</th></tr></thead><tbody>
 ${globalThis.jointScores.map((row,j)=>`<tr><td>${j?L("联合|Joint|複合|Combiné"):"Δp"}</td>${row.map(v=>`<td>${F(v,4)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>
 <p><a download href="${locale===0?"":"../"}geo/joint-validation.csv">92001–92008 CSV ↓</a></p>
 <a href="https://wiki.aapg.org/Archie_equation">Archie</a> · <a href="https://www.ahay.org/RSF/book/tccs/aii/paper_html/node2.html">Reflection</a> ·
 <a href="https://pubs.usgs.gov/tm/06/a55/tm6a55.pdf">Groundwater flow</a> · <a href="https://water.usgs.gov/nrp/gwsoftware/modflow2005/PCG-usgs-wrir_90-4048-second_printing.pdf">PCG</a> · <a href="https://arxiv.org/abs/2212.11466">Bayesian D-optimality</a></details>`);
})();

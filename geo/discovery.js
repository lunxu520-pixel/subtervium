"use strict";
(()=>{
 const root=document.getElementById("discovery"),$=id=>document.getElementById("dd-"+id);
 const lang=["zh","en","ja","fr"].indexOf(document.documentElement.lang.slice(0,2));
 const l=s=>s.split("|")[lang]||s.split("|")[1]||s;
 const {nx,nz,ny,dx,dz,dy,top,screen,stations,budget,noise,times}=discoveryEngine().config;
 const num=(x,d=2)=>Number(x).toFixed(d),md=v=>10**v<10000?num(10**v,1):(10**v).toExponential(2);
 const station=x=>String.fromCharCode(65+x),site=x=>station(x)+" · "+(2*x+.5)*dx+" m";
 const depth=j=>top+(Math.floor(j/nx)+.5)*dz;
 const title={pressure:"压力干扰|Interference|圧力干渉|Interférence",porosity:"孔隙度测井|Porosity log|孔隙率検層|Porosité",temperature:"温度测井|Temperature|温度検層|Température",seismic:"地震反射|Reflection|反射法|Réflexion",core:"岩性取样|Sand fraction|砂岩比率|Fraction de grès"};
 const labels={probability:"高渗概率|P(high k)|高浸透確率|P(k élevé)",k:"渗透率|Permeability|浸透率|Perméabilité",sd:"不确定性|Uncertainty|不確実性|Incertitude",initial:"先验|Prior|事前|A priori",sand:"砂岩比例|Sand fraction|砂岩比率|Fraction de grès",phi:"孔隙度|Porosity|孔隙率|Porosité",temp:"温度|Temperature|温度|Température",water:"水饱和度|Water saturation|水飽和率|Saturation en eau",oil:"油饱和度|Oil saturation|油飽和率|Saturation en huile",gas:"气饱和度|Gas saturation|ガス飽和率|Saturation en gaz",fracture:"裂缝指示|Fracture flag|亀裂|Fractures",fault:"断层两侧|Fault blocks|断層ブロック|Blocs de faille",p0:"静水压力|Hydrostatic|静水圧|Hydrostatique",pressure:"压降|Drawdown|圧力降下|Rabattement",err:"反演误差|Residual|推定誤差|Écart"};
 const common={target:l("靶点|Target|目標|Cible"),truth:l("隐藏真值|Ground truth|真値|Vérité terrain"),est:l("反演结果|Estimate|推定|Estimation"),left:l("剩余预算|Budget left|残り予算|Budget restant"),new:l("新世界|New world|新しい世界|Nouveau monde"),seed:l("种子|Seed|シード|Graine"),reset:l("重新开始|Restart|最初から|Recommencer"),well:l("观测井|Well|観測井|Puits"),gain:l("预期增益|Expected gain|期待利得|Gain attendu"),cost:l("费用|Cost|費用|Coût"),observed:l("观测值|Observed|観測|Mesure"),before:l("采集前预测|Pre-survey prediction|観測前の予測|Prévision initiale"),reveal:l("提交靶点并揭晓|Submit & reveal|目標を確定し答え合わせ|Valider et révéler"),cancel:l("取消|Cancel|キャンセル|Annuler")};
 const opt=(v,t,on)=>`<option value="${v}" ${on?"selected":""}>${t}</option>`;
 const btn=(action,text,cl="",extra="")=>`<button type="button" class="${cl}" data-act="${action}" ${extra}>${text}</button>`;
 const key="petro:discovery:v1",meta="SYNTHETIC · Discovery v1",range=(n,f)=>Array.from({length:n},(_,i)=>f(i));
 let state,idx=3,zpick=9*nx+6,mode="k",selected=0,field="k",slice=5,cut=0,time=3,busy=false;
 root.innerHTML=`<div class="dd-strip"><div><strong id="dd-phase"></strong> <span> · 2D FV · 25 × 18</span><a href="discovery-3d.html">${l("三维联合盲勘|3D joint exploration|3D 複合探査|Exploration 3D conjointe")} ↗</a></div><div><label>${common.seed} <input id="dd-seed" type="number" min="1" max="99999999" step="1" value="202612" required></label>${btn("restart",common.reset)}${btn("new","＋ "+common.new)}</div></div>
 <div id="dd-msg" role="status" aria-live="polite"></div><div id="dd-panel"></div>
 <dialog id="dd-confirm"><p></p><div>${btn("cancel",common.cancel)}${btn("confirm","OK","dd-primary")}</div></dialog>`;
 const workerURL=URL.createObjectURL(new Blob(["\"use strict\";\n",discoveryEngine.toString(),"\n(",discoveryWorker.toString(),")()"],{type:"text/javascript"}));
 const worker=new Worker(workerURL);URL.revokeObjectURL(workerURL);
 function send(data){
   if(busy)return;
   busy=true;$("panel").inert=true;
   $("msg").textContent=l("正在更新模型…|Updating model…|計算中…|Calcul en cours…");
   worker.postMessage(data);
 }
 function fail(e){
   busy=false;$("panel").inert=false;
   $("msg").textContent=l("计算未完成，请检查输入或重新开始。|Check inputs or restart.|入力を確認してください。|Vérifiez les entrées ou recommencez.")+" "+e.message;
 }
 const record=()=>({seed:state.seed,actions:state.history.slice(1).map(({x,type})=>({x,type})),target:state.results?.target??null});
 function save(){try{localStorage.setItem(key,JSON.stringify({...record(),idx,zpick}))}catch{}}
 worker.onerror=fail;
 worker.onmessage=({data})=>{
   if(data.progress){$("msg").textContent=l("地质样本|Prior ensemble|事前サンプル|Ensemble a priori")+" "+data.progress.join(" / ");return}
   if(data.error){fail({message:data.error});return}
   state=data.state;busy=false;$("panel").inert=false;$("msg").textContent="";
   selected=state.history.length-1;
   $("seed").value=state.seed;
   if(state.results)zpick=state.results.target;
   save();render();
 };
 let old;try{old=JSON.parse(localStorage.getItem(key))}catch{}
 if(old&&Number.isInteger(old.idx)&&old.idx>=0&&old.idx<stations&&Number.isInteger(old.zpick)&&old.zpick>=0&&old.zpick<nx*nz){
   idx=old.idx;zpick=old.zpick;send({...old,cmd:"new"});
 }else send({cmd:"new",seed:202612});
 const palette=["#101e41","#1d4677","#166c93","#139899","#54c6af","#d4df9b","#f6c161","#e78446"];
 const scales={probability:[0,1,"P(k ≥ 100 mD)"],k:[-1,3.3,"log₁₀ k [mD]"],sd:[0,1.1,"σ log₁₀ k"],temp:[48,68,"°C"],p0:[11.8,13.8,"MPa"],phi:[.03,.31,"φ"],err:[-2,2,"Δ log₁₀ k"]};
 const scale=f=>scales[f]||[0,1,"0–1"];
 const mapColor=(v,[a,b],f)=>{
   const colors=f==="err"?["#2d65bb","#e2edf2","#d95145"]:palette;
   const x=Math.max(0,Math.min(1,(v-a)/(b-a)))*(colors.length-1),i=Math.min(colors.length-2,Math.floor(x));
   const channel=(k,j)=>parseInt(colors[k].slice(j,j+2),16);
   return "rgb("+[1,3,5].map(j=>Math.round(channel(i,j)*(1-x+i)+channel(i+1,j)*(x-i))).join(",")+")";
 };
 function legend(f,s){
   const [lo,hi,u]=s;
   return `<div class="dd-key"><span>${u}</span><span>≤ ${num(lo,2)}</span><i style="background:linear-gradient(90deg,${range(15,i=>mapColor(lo+(hi-lo)*i/14,s,f)).join(",")})"></i><span>≥ ${num(hi,2)}</span></div>`;
 }
 // No interpolation of the cell values. White strokes outline the 100 mD footprint.
 function cross(a,f,id,s=scale(f)){
   const left=58,y0=57,w=28,h=16,overlay=id!=="truth"||slice===5||["pressure","err"].includes(f);
   let cells="",lines="",axes="",wells="";
   a.forEach((v,i)=>{
     const x=i%nx,y=Math.floor(i/nx),X=x*w,Y=y*h;
     cells+=`<rect x="${X}" y="${Y}" width="${w}" height="${h}" fill="${mapColor(v,s,f)}"><title>x ${(x+.5)*dx} m · z ${depth(i)} m · ${f==="k"?md(v)+" mD":num(v,3)}</title></rect>`;
     if(f==="k"&&v>=2){
       if(!x||a[i-1]<2)lines+="M"+X+" "+Y+"v"+h;
       if(x===nx-1||a[i+1]<2)lines+="M"+(X+w)+" "+Y+"v"+h;
       if(!y||a[i-nx]<2)lines+="M"+X+" "+Y+"h"+w;
       if(y===nz-1||a[i+nx]<2)lines+="M"+X+" "+(Y+h)+"h"+w;
     }
   });
   for(let x=0;x<stations;x++){
     const X=(x*2+.5)*w,well=overlay&&state.wells.includes(x),scan=overlay&&state.history.some(o=>o.x===x&&o.type==="seismic");
     axes+=`<g transform="translate(${X} 0)"><text y="-28" fill="${x===idx?"#5de5d0":"#c7dcf4"}" font-weight="bold">${station(x)}</text><path d="M0 -19V0" stroke="#5c7793"/>${scan?'<path d="M-6 -14H6L0 -7Z" fill="#ffc05c"/>':""}<circle cy="-1" r="${well?5:3}" fill="${well?"#56e3d0":"#8ea5bf"}"/></g>`;
     if(well)wells+=`<path d="M${X} 0v${nz*h}" stroke="#071b32" stroke-width="4"/><path d="M${X} 0v${nz*h}" stroke="#cbfffc" stroke-width="1.8"/><circle cx="${X}" cy="${(screen+.5)*h}" r="5" fill="#102641" stroke="white" stroke-width="2"/>`;
   }
   for(let j=0;j<=nz;j+=3)axes+=`<text x="-31" y="${j*h+5}">${top+j*dz}</text><path d="M0 ${j*h}h700" stroke="#c3d9ee" opacity=".14"/>`;
   for(let j=0;j<=25;j+=5)axes+=`<text x="${w*j}" y="314">${j*dx}</text>`;
   const X=(zpick%nx+.5)*w,Y=(Math.floor(zpick/nx)+.5)*h;
   return `<svg id="dd-${id}" class="dd-section" viewBox="0 0 790 396" role="img" aria-label="${l(labels[f])} x,z (m)"><g transform="translate(${left} ${y0})" fill="#b1cae4" font-size="14" text-anchor="middle"><g shape-rendering="crispEdges">${cells}</g><path d="${lines}" stroke="white" stroke-width="1.4" fill="none" opacity=".85"/>${axes}<text x="-30" y="-27">z/m</text><text x="350" y="333">x / m</text><g visibility="${overlay?"visible":"hidden"}">${wells}
 
    <path d="M${(2*idx+.5)*w} -18V288" stroke="#66ffef" stroke-width="2" stroke-dasharray="5 4"/>
    <g transform="translate(${X} ${Y})" stroke="#0b192c" fill="none" stroke-width="5"><circle r="10"/><path d="M-16 0H16M0 -16V16"/><g stroke="#fff" stroke-width="2"><circle r="10"/><path d="M-16 0H16M0 -16V16"/></g></g>
    </g></g></svg>${legend(f,s)}`;
 }
 const metric=(name,value,sub="")=>`<div><small>${name}</small><strong>${value}</strong><small>${sub}</small></div>`;
 const findTarget=()=>`<div class="dd-pin"><b>◎ ${common.target}</b> x ${(zpick%nx+.5)*dx} m · z ${depth(zpick)} m <b>${md(state.estimate.k[zpick])} mD</b> · σ ${num(state.estimate.sd[zpick])} · P(k ≥ 100 mD) ${num(state.estimate.probability[zpick]*100,1)}%</div>
 <p>${l("高渗区期望面积|Expected high-k area|高浸透域の期待面積|Aire attendue à forte perméabilité")} · ${num(state.estimate.expectedArea,0)} m²</p>`;
 function controls(){
   const active=state.wells.includes(idx),next=state.choices.find(c=>c.bill<=state.remaining);
   const rows=Object.keys(title).map(t=>{
     const a=state.choices.find(c=>c.x===idx&&c.type===t);
     return btn("observe",`<span>${l(title[t])}</span><span>${a?num(a.bits,1):"—"}</span><b>${a?a.bill:"✓"}</b>`,"dd-buy",`data-type="${t}" ${!a||a.bill>state.remaining?"disabled":""}`);
   }).join("");
   return `<aside class="dd-card"><div class="dd-head"><b>${l("勘探计划|Survey plan|探査計画|Plan d’exploration")}</b><select id="dd-site" aria-label="x">${range(stations,x=>opt(x,site(x),x===idx)).join("")}</select></div>
   <p>${active?l("已有井 · 仅计采集费|Existing well · acquisition only|既存井 · 計測費のみ|Puits existant · mesure seule"):l("新井费 18 已计入，地震无需钻井。|Includes 18 for drilling except seismic.|新井費18込み、反射法は掘削不要。|Forage inclus (18), sauf sismique.")}</p>
   <div class="dd-cols"><span>${l("采集|Acquire|観測|Mesure")}</span><span>${common.gain} · bit</span><span>${common.cost}</span></div>${rows}
   ${next?btn("suggest",`↗ ${l("单位预算增益最高|Best gain per credit|費用対利得最大|Gain par crédit maximal")}<br><b>${station(next.x)} · ${l(title[next.type])} · ${num(next.ratio)} bit</b>`,"dd-suggest"):"<p>"+l("预算不足，请提交靶点。|Submit your target.|目標を確定してください。|Validez votre cible.")+"</p>"}
   ${btn("reveal",common.reveal,"dd-primary")}</aside>`;
 }
 function answer(){
   const r=state.results,x=idx,k=r.truth[zpick],selected=field==="pressure"?r.pressure[time]:field==="err"?r.err:r.slices[slice][field];
   const sc=field==="pressure"?[0,Math.ceil(Math.max(...r.pressure[3])),"kPa"]:scale(field);
   const volume=!["pressure","err"].includes(field);
   return `<div class="dd-card"><div class="dd-head"><b>${common.truth}</b>
    <select id="dd-field" aria-label="3D">${Object.keys(labels).filter(k=>!["sd","initial","probability"].includes(k)).map(k=>opt(k,l(labels[k]),field===k)).join("")}</select></div>
    ${cross(selected,field,"truth",sc)}
    <p>${volume?"y = "+((slice-5)*dy)+" m · ":""}x ${(zpick%nx+.5)*dx} m · z ${depth(zpick)} m · ${field==="k"?md(selected[zpick])+" mD":num(selected[zpick],3)}</p>
    ${volume?`<label>y / m <input id="dd-slice" type="range" min="0" max="10" value="${slice}"></label>`:field==="pressure"?`<label>t = ${times[time]} h <input id="dd-time" type="range" min="0" max="3" value="${time}"></label>`:""}
    </div>
    <div class="dd-card"><div class="dd-head"><b>${volume?l("三维地质切块|3D geological cutaway|3D 地質断面|Coupe géologique 3D"):l("二维模型|2D model|2D モデル|Modèle 2D")}</b></div>
    ${volume?`<canvas id="dd-block" width="1000" height="610" aria-label="x y z"></canvas><label>z ≥ ${top+cut*dz} m <input id="dd-cut" type="range" min="0" max="17" value="${cut}"></label>
    <p>${l("横向切片联动。压力与反演只计算 y = 0。|Linked slice. Pressure and inversion only at y = 0.|圧力と逆解析は y = 0 のみ。|Pression et inversion uniquement à y = 0.")}</p>`: `<p>${l("全域渗透率 ±10% 时的压降中心差分|Drawdown sensitivity to uniform k scaling ±10%|浸透率一律 ±10% の圧力応答|Sensibilité à une variation globale de k de ±10%")} · ${site(x)}</p><table><tr><th>t / h</th><th>Δp / kPa</th><th>∂Δp/∂(k/k₀) · kPa</th></tr>${times.map((t,i)=>`<tr><td>${t}</td><td>${num(r.pressure[i][screen*nx+x*2])}</td><td>${num(r.sensitivity[x][i])}</td></tr>`).join("")}</table>`}
    </div>`;
 }
 function block(){
   const canvas=$("block");if(!canvas)return;
   const ctx=canvas.getContext("2d"),s=scale(field);
   const pt=(x,y,z)=>[50+27*x+21*y,154+4*x-12*y+17*z];
   function face(x,y,z,points){
     ctx.beginPath();
     for(const [a,b,c] of points)ctx.lineTo(...pt(x+a,y+b,z+c));
     ctx.closePath();ctx.fillStyle=mapColor(state.results.slices[y][field][x+z*nx],s,field);ctx.fill();ctx.strokeStyle="#0b192c45";ctx.stroke();
   }
   for(let x=0;x<nx;x++)for(let y=slice;y<ny;y++)face(x,y,cut,[[0,0,0],[1,0,0],[1,1,0],[0,1,0]]);
   for(let z=cut;z<nz;z++){
     for(let x=0;x<nx;x++)face(x,slice,z,[[0,0,0],[1,0,0],[1,0,1],[0,0,1]]);
     for(let y=slice;y<ny;y++)face(nx-1,y,z,[[1,0,0],[1,1,0],[1,1,1],[1,0,1]]);
   }
   ctx.font="23px monospace";ctx.fillStyle="#cbe7f7";
   ctx.fillText("x → 1000 m",315,573);ctx.fillText("y ↗",877,60);ctx.fillText("z ↓",14,115);
 }
 function evidence(){
   const h=state.history,o=h[selected],pressure=o.type==="pressure",seis=o.type==="seismic";
   const unit={pressure:"kPa",porosity:"φ",temperature:"°C",seismic:"R",core:"f"}[o.type];
   const xs=pressure?times:o.data.map((_,i)=>top+(i+(seis?1:.5))*dz);
   const values=[...o.predicted,...o.data],min=Math.min(...values),max=Math.max(...values),span=max-min||1;
   const X=i=>62+455*(xs[i]-xs[0])/(xs.at(-1)-xs[0]),Y=v=>177-144*(v-min)/span;
   const curve=(a,c,dash)=>`<polyline points="${a.map((v,i)=>[X(i),Y(v)].join(",")).join(" ")}" stroke="${c}" fill="none" stroke-width="2.5" stroke-dasharray="${dash}"/>${a.map((v,i)=>`<circle cx="${X(i)}" cy="${Y(v)}" r="4" fill="${c}"><title>${xs[i]} · ${num(v,4)} ${unit}</title></circle>`).join("")}`;
   return `<div class="dd-card"><div class="dd-head"><b>${l("观测记录|Observations|観測記録|Observations")}</b>
   <select id="dd-log" aria-label="Log">${h.map((v,j)=>opt(j,(j+1)+" · "+station(v.x)+" / "+l(title[v.type]),selected===j)).join("")}</select></div>
   <p>${site(o.x)} · σ = ${noise[o.type]} ${unit} ${pressure?" · z "+depth(screen*nx)+" m":""}</p>
   <svg viewBox="0 0 550 224" class="dd-plot" role="img" aria-label="${l(title[o.type])}"><g fill="currentColor" font-size="13">
   ${range(5,i=>`<path d="M62 ${33+i*36}h455" stroke="currentColor" opacity=".17"/><text x="55" y="${38+i*36}" text-anchor="end">${num(max-span*i/4,span<.1?3:2)}</text>`).join("")}
   ${xs.map((x,i)=>pressure||i%4===0?`<text x="${X(i)}" y="198" text-anchor="middle">${x}</text>`:"").join("")}
   <text x="14" y="16">${unit}</text><text x="285" y="219">${pressure?"t / h":"z / m"}</text></g>${curve(o.predicted,"#91a1bc","6 4")}${curve(o.data,"#0ca999","0")}</svg>
   <p><b style="color:var(--d-green)">● ${common.observed}</b>　┄ ${common.before}</p>
   ${seis?`<p>|R| &gt; 3σ · z / m · ${o.interfaces.join(", ")||"—"}</p>`:""}
   <details><summary>${l("逐点数据|Samples|試料値|Échantillons")}</summary><table><tr><th>${pressure?"t / h":"z / m"}</th><th>${common.observed}</th><th>${common.before}</th>${seis?"<th>Zⱼ₊₁ / Z₀</th>":""}</tr>${xs.map((v,i)=>`<tr><td>${v}</td><td>${num(o.data[i],4)}</td><td>${num(o.predicted[i],4)}</td>${seis?"<td>"+num(o.relativeZ[i+1],3)+"</td>":""}</tr>`).join("")}</table></details>
   </div><div class="dd-card"><div class="dd-head"><b>${l("信息与支出|Information & cost|情報と費用|Information et coût")}</b>${btn("csv","CSV ↓")}${btn("json","JSON ↓")}${btn("load",l("复盘|Replay|再現|Rejouer")+" ↑")}<input id="dd-file" hidden type="file" accept=".json"></div>
   <p>${l("KL 为采集后的信息增益，σ 为全剖面平均标准差。|KL is realized information gain. σ is mean section uncertainty.|KL は観測後の情報利得、σ は断面平均標準偏差。|KL est le gain observé. σ est l’écart-type moyen de la coupe.")}</p>
   <div class="dd-scroll"><table><thead><tr><th>${l("观测|Survey|観測|Mesure")}</th><th>${common.cost}</th><th>E / bit</th><th>KL / bit</th><th>σ</th></tr></thead><tbody>${h.map((v,j)=>`<tr class="${selected===j?"dd-current":""}"><td>${btn("history",station(v.x)+" · "+l(title[v.type]),"",`data-j="${j}"`)}</td><td>${v.bill}</td><td>${num(v.bits,1)}</td><td>${num(v.kl,1)}</td><td>${num(v.after,3)}</td></tr>`).reverse().join("")}</tbody></table></div></div>`;
 }
 function render(){
   const {results:r,estimate:e,initial,remaining,wells}=state;
   $("phase").textContent=r?l("已揭晓 · 合成数据|Revealed · Synthetic|結果 · 合成データ|Révélé · Synthétique"):l("盲勘 · 合成数据|Blind · Synthetic|ブラインド探査 · 合成|À l’aveugle · Synthétique");
   $("panel").innerHTML=`
   <div class="dd-stats">${metric(common.left,remaining+" / "+budget,l("虚拟点数|Credits|ポイント|Crédits"))}
   ${metric(common.well,wells.length+" / 13",l("D 井抽采|D pumping|D 揚水|Pompage D")+" · 45 m³/d")}
   ${metric(l("平均不确定性|Mean uncertainty|平均不確実性|Incertitude moyenne"),num(e.avg,3),"σ log₁₀ k")}
   ${metric(l("平均标准差降幅|Mean SD reduction|平均標準偏差の低下|Baisse de σ moyen"),num((1-e.avg/initial.avg)*100,1)+"%",l("相对先验|vs prior|事前比|vs a priori"))}</div>
   <div class="dd-grid ${r?"dd-even":""}">
   <section class="dd-card"><div class="dd-head"><b>${common.est} · y = 0</b><div class="dd-tabs">${["k","probability","sd","initial"].map(f=>btn("mode",l(labels[f]),mode===f?"dd-current":"",`data-mode="${f}" aria-pressed="${f===mode}"`)).join("")}</div></div>
   ${cross(mode==="initial"?initial.k:e[mode],mode==="sd"?"sd":"k","map")}
   ${findTarget()}
   <p>${r?l("靶点已锁定。|Target locked.|目標確定。|Cible verrouillée."):l("点击剖面选靶点及最近井位，方向键微调。|Pick a target and nearest station. Arrow keys refine.|断面をクリックし矢印キーで微調整。|Cliquez sur la coupe, ajustez avec les flèches.")} ${l("白线圈出 k ≥ 100 mD 的区域，三角为地震点。|White outline: k ≥ 100 mD. Triangles: seismic.|白線は k ≥ 100 mD、三角は反射法。|Contour blanc pour k ≥ 100 mD, triangles pour la sismique.")}</p>
   </section>
   ${r?"":controls()}
   ${r?answer():""}
   ${r?`<aside class="dd-card"><div class="dd-head"><b>${l("验证与误差|Validation|検証|Validation")}</b>${btn("grid","CSV ↓")}</div>
   <p>${common.target} · ${r.truth[zpick]>=2?l("命中高渗区|High k hit|高浸透域|Cible atteinte"):l("低于阈值|Below threshold|閾値未満|Sous le seuil")}</p>
   <div class="dd-scoring">${metric(common.truth,md(r.truth[zpick])+" mD",common.est+" "+md(e.k[zpick])+" mD")}${metric("RMSE · log₁₀ k",num(r.before,3)+" → "+num(r.after,3),l("先验 → 反演|Prior → posterior|事前 → 事後|Avant → après"))}
   ${metric(l("95% 区间覆盖率|95% coverage|95% 被覆率|Couverture à 95 %"),num(100*r.covered,1)+"%","± 1.96 σ")}
   ${metric("Brier · P(k ≥ 100 mD)",num(r.brier,3),l("概率均方误差|Probability MSE|確率の平均二乗誤差|Erreur quadratique"))}
   ${metric("k ≥ 100 mD · m²",r.inferredArea+" / "+r.area,l("估算面积 / 真实面积|Estimated / true area|推定 / 真の面積|Aire estimée / réelle"))}</div>
   <p>ΔV = ${r.closure.toExponential(2)} m³ · ${l("储量变化与抽采量之差|Storage residual|貯留量残差|Résidu volumique")}</p>
   <label>${common.well} <select id="dd-site">${range(stations,x=>opt(x,site(x),x===idx)).join("")}</select></label></aside>`:""}
   </div><div class="dd-grid dd-even">${evidence()}</div>`;
   const map=$("map");map.setAttribute("tabindex",0);
   map.onkeydown=event=>{
     if(r)return;
     const [x,y]=({ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]})[event.key]||[];
     if(x==null)return;event.preventDefault();
     pick(zpick%nx+x,Math.floor(zpick/nx)+y);$("map").focus({preventScroll:true});
   };
   map.onclick=event=>{
     if(r)return;
     const pt=new DOMPoint(event.clientX,event.clientY).matrixTransform(map.getScreenCTM().inverse());
     pick(Math.floor((pt.x-58)/28),Math.max(0,Math.floor((pt.y-57)/16)));
   };
   block();
 }
 function pick(x,z){
   if(x<0||x>=nx||z<0||z>=nz)return;
   idx=Math.round(x/2);zpick=x+z*nx;save();render();
 }
 function exportData(name,text,type){
   const link=document.createElement("a");link.href=URL.createObjectURL(new Blob([text],{type}));link.download="synthetic-"+state.seed+"-"+name;
   link.click();setTimeout(()=>URL.revokeObjectURL(link.href),3000);
 }
 let pending;
 function confirmAction(msg,act){
   pending=act;$("confirm").querySelector("p").textContent=msg;$("confirm").showModal();
 }
 root.addEventListener("click",ev=>{
   const b=ev.target.closest("[data-act]");if(!b||busy)return;
   const {act,type,j}=b.dataset;
   if(act==="confirm"||act==="cancel"){$("confirm").close();if(act==="confirm")pending();return}
   if(act==="new"||act==="restart"){
     if(act==="restart"&&!$("seed").reportValidity())return;
     const seed=act==="new"?1+crypto.getRandomValues(new Uint32Array(1))[0]%99999999:+$("seed").value;
     confirmAction(l("重新开始会替换本地进度。|Replace saved progress?|現在の記録を上書きしますか。|Remplacer la progression enregistrée ?")+" #"+seed,()=>{
       idx=3;zpick=screen*nx+6;mode=field="k";slice=5;cut=0;time=3;send({cmd:"new",seed});
     });return;
   }
   if(!state)return;
   if(act==="mode")mode=b.dataset.mode;
   if(act==="suggest")idx=state.choices.find(c=>c.bill<=state.remaining).x;
   if(act==="history")selected=+j;
   if(act==="observe"){
     const c=state.choices.find(a=>a.x===idx&&a.type===type);
     confirmAction(site(idx)+" · "+l(title[type])+" · "+common.cost+" "+c.bill+" / "+state.remaining,()=>send({cmd:"observe",x:idx,type}));return;
   }
   if(act==="reveal"){
     confirmAction(l("提交后结束本轮采集并公开合成真值。|End acquisition and reveal synthetic truth?|観測を終了し、合成真値を表示しますか。|Terminer les mesures et révéler la vérité synthétique ?")+" x "+(zpick%nx+.5)*dx+" m · z "+depth(zpick)+" m",()=>send({cmd:"reveal",target:zpick}));return;
   }
   if(act==="load"){$("file").click();return}
   if(act==="json"){
     const plain=(_,v)=>ArrayBuffer.isView(v)?Array.from(v):v;
     exportData("experiment.json",JSON.stringify({meta,...record(),config:discoveryEngine().config,remaining:state.remaining,observations:state.history,posterior:state.estimate,results:state.results},plain),"application/json");return;
   }
   if(act==="csv"||act==="grid"){
     const lines=act==="csv"?["synthetic_seed,action,x_m,measurement,t_h,z_m,observed,prediction_before,sigma,unit,cost_per_action,expected_bits,KL_bits,mean_sd_after",...state.history.flatMap((o,i)=>o.data.map((v,j)=>[state.seed,i,(2*o.x+.5)*dx,o.type,o.type==="pressure"?times[j]:"",o.type==="pressure"?depth(screen*nx):top+(j+(o.type==="seismic"?1:.5))*dz,v,o.predicted[j],noise[o.type],{pressure:"kPa",temperature:"degC"}[o.type]||"fraction",j?"":o.bill,j?"":o.bits,j?"":o.kl,j?"":o.after].join(",")))]:
     ["synthetic_seed,x_m,z_m,k_true_mD,k_median_mD,sd_log10k,log10_error,p_k_ge_100mD",...state.results.truth.map((v,i)=>[state.seed,(i%nx+.5)*dx,depth(i),10**v,10**state.estimate.k[i],state.estimate.sd[i],state.results.err[i],state.estimate.probability[i]].join(","))];
     exportData(act+".csv",lines.join("\r\n"),"text/csv");return;
   }
   save();render();
 });
 root.addEventListener("change",async ev=>{
   if(ev.target.id==="dd-file"){
     const file=ev.target.files[0];ev.target.value="";if(!file)return;
     try{
       if(file.size>4000000)throw Error("4 MB");
       const {meta:tag,seed,actions,target}=JSON.parse(await file.text());
       if(tag!==meta||!Number.isInteger(seed)||seed<1||seed>99999999||!Array.isArray(actions)||actions.length>16||
         actions.some(a=>!Number.isInteger(a.x)||a.x<0||a.x>=stations||!Object.hasOwn(title,a.type))||
         (target!=null&&(!Number.isInteger(target)||target<0||target>=nx*nz)))throw Error("JSON");
       confirmAction(l("替换进度，仅用种子和观测顺序重新求解。|Replace progress and recompute from seed and survey sequence?|現在の記録を置換しシードと観測順で再計算しますか。|Remplacer la progression et recalculer avec la graine et les mesures ?")+" #"+seed,()=>{
         idx=actions.at(-1)?.x??3;zpick=target??(screen*nx+idx*2);mode=field="k";slice=5;cut=0;time=3;
         send({cmd:"new",seed,actions,target});
       });
     }catch{fail(Error("JSON · Discovery v1"))}
     return;
   }
   const {id,value}=ev.target;
   if(id==="dd-site")idx=+value;
   else if(id==="dd-field")field=value;
   else if(id==="dd-log")selected=+value;
   else if(id==="dd-slice")slice=+value;
   else if(id==="dd-cut")cut=+value;
   else if(id==="dd-time")time=+value;
   else return;
   save();render();document.getElementById(id)?.focus({preventScroll:true});
 });
 const notes=[
 ["高渗靶区|High-k target|高浸透域|Cible perméable","以 log₁₀ k 后验正态近似计算超越概率。概率之和乘单元面积为期望面积。误差页另列中位数阈值面积。Brier 为 450 个单元的概率均方误差，越低越好。剖面垂向夸大约 2.29 倍。|Gaussian log₁₀ k exceedance probabilities sum to the expected cell count. Multiply by cell area. The scorecard also thresholds the median map. Brier is mean squared probability error over 450 cells. Vertical exaggeration ≈ 2.29×.|対数正規近似による超過確率の総和とセル面積の積が期待面積。中央値による面積も表示。Brier は450セルの確率平均二乗誤差。縦倍率は約2.29倍。|Probabilités de dépassement par approximation log-normale. Aire attendue par somme pondérée des surfaces, distincte du seuil sur la médiane. Brier est l’erreur quadratique des probabilités sur 450 cellules. Exagération verticale ≈ 2,29×.","P(k ≥ 100 mD) = Φ((μlog − 2) / σlog)"],

 ["实验规则|Protocol|手順|Protocole","D 井压降记录免费。选 A–M 测站，地震不钻井，其他首次采集含 18 点钻井费。每站每项一次。可提前提交任意网格。点数不代表实际成本。进度仅在本浏览器自动保存。种子输入后点重新开始，同一实验可重放。|The D pressure record is free. Choose A–M. First borehole measurement adds 18 credits, seismic needs no well. Each channel once per station. Submit any cell anytime. Credits are fictional. Local autosave. Enter a seed and restart to replay.|D 井の圧力は無料。A–M を選び、反射法以外の初回は掘削費18点込み。各地点・種類は1回。任意のセルを提出。費用は仮想、端末に自動保存。シードを指定して再現。|Pression D gratuite. Choisir A–M. Premier forage inclus (18 crédits), sauf sismique. Une mesure par type et par station. Cible libre. Coûts fictifs. Sauvegarde locale. Saisir la graine et recommencer."],
 ["地下世界|World|地下モデル|Géologie","三维相关傅里叶随机场叠加沉积旋回、断距、裂缝与透镜体。孔隙度、砂岩比例、渗透率、饱和度与地温为合成属性。油气水分区与热异常仅供解释，不参加单相压力求解。高渗面积不等于资源量。|Correlated 3D Fourier fields, layered beds, fault throw, fracture flags and a lens. Porosity, sand, permeability, saturations and temperature are synthetic. Fluid zones and heat anomalies do not drive the single-phase solver. Area is not reserves.|相関3Dフーリエ場と堆積層・断層・亀裂・レンズを合成。油ガス水分布と温度異常は単相圧力に非連成。面積は埋蔵量ではありません。|Champs de Fourier 3D corrélés, strates, faille, fractures et lentille synthétiques. Saturations et anomalie thermique découplées du calcul monophasique. La surface ne mesure pas les réserves."],
 ["压力正演|Pressure solve|圧力計算|Pression","静水基准下的正压降，D 井在 1295 m 恒定抽采。封闭边界、初值零、各向同性、单相微可压缩。网格中心有限体积，面传导率调和平均，后向欧拉与带状 Cholesky。无井储或表皮。|Positive drawdown from hydrostatic pressure. D pumps at 1295 m. Closed boundaries, zero initial drawdown, isotropic slightly compressible single phase. Cell-centred FV, harmonic faces, backward Euler, banded Cholesky. No skin or well storage.|静水圧からの降下量。D 井深度1295 m、閉境界・初期ゼロ、等方微圧縮単相。有限体積、調和平均、後退オイラー、帯行列コレスキー。坑井貯留とスキン無視。|Rabattement positif, pompage D à 1295 m. Bords fermés, état initial nul, fluide légèrement compressible, milieu isotrope. Volumes finis, moyenne harmonique, Euler implicite et Cholesky en bande. Sans stockage de puits ni skin.","φ cₜ ∂s/∂t − ∇·(k ∇s/μ) = Q/V · 𝟙ᴰ　·　Δx × Δz × b = 40 × 10 × 40 m³　·　Δt = 0.5 h　·　μ = 1 mPa·s　·　cₜ = 1.4 × 10⁻⁹ Pa⁻¹"],
 ["测量与界面|Sensors & interfaces|観測と境界|Mesures et interfaces","各深度独立高斯噪声。地震为深度域、法向入射、无子波的反射系数。以首层阻抗为 1 递推相对阻抗，超过 3σ 标记候选界面。绝对阻抗、速度与密度无法单独确定。|Independent Gaussian errors. Normal incidence depth reflectivity without wavelet. Relative impedance starts at 1. Flag candidates above 3σ. Absolute impedance, velocity and density are not separately identifiable.|独立ガウス誤差。深度領域の垂直入射反射係数、波形なし。上層を1とし相対インピーダンスを推定。3σ超を候補とする。絶対値、速度、密度は分離不能。|Erreurs gaussiennes indépendantes. Réflectivité en profondeur à incidence normale sans ondelette. Impédance relative initiale 1, seuil 3σ. Impédance absolue, vitesse et densité non identifiables séparément.","Z = (2.68 − 1.67φ)(4.35 − 5.1φ − 0.25f) MRayl　·　Zⱼ₊₁/Zⱼ = (1+Rⱼ)/(1−Rⱼ)"],
 ["反演与实验设计|Inversion & design|逆解析と実験計画|Inversion et planification","96 个独立先验样本的联合高斯近似，按观测逐点条件化 log₁₀ k。推荐按候选观测组对全部潜变量的期望信息增益 / 费用排序，不保证误差下降。KL 衡量更新后与更新前分布的差异。有限样本、线性化与噪声会引入偏差，95% 区间可能欠覆盖。|Joint Gaussian approximation from 96 separate prior worlds. Condition log₁₀ k sequentially. Rank surveys by expected information on all latent coefficients per credit. KL measures the realized distribution shift. Limited rank and nonlinearity can yield undercoverage and rising error.|独立した96サンプルから同時ガウス近似で log₁₀ k を更新。全潜在変数への期待情報利得を費用で割り順位付け。KL は分布変化。有限ランク・非線形性で被覆不足や誤差増大があり得ます。|Approximation gaussienne jointe de 96 modèles indépendants. Mise à jour de log₁₀ k. Classement par gain attendu sur toutes les variables latentes par crédit. KL mesure le changement observé. Rang limité et non-linéarité peuvent accroître l’erreur et réduire la couverture.","C′ = C − CvvᵀC/(σ² + vᵀCv)　·　E = ½ Σ log₂(1 + vᵀCv/σ²)　·　k̃ = 10^E[log₁₀ k]"]
 ];
 root.insertAdjacentHTML("beforeend",`<details class="dd-card dd-notes"><summary>${l("方法、单位与局限|Methods, units & limits|手法・単位・限界|Méthodes, unités et limites")}</summary>${notes.map(([a,b,c])=>`<h3>${l(a)}</h3><p>${l(b)}</p>${c?"<code>"+c+"</code>":""}`).join("")}
 <h3>${l("压力布井验证 · 32 个合成世界|Pressure design · 32 synthetic worlds|圧力測定 · 32 合成モデル|Pression · 32 mondes synthétiques")}</h3>
 <p>${l("种子 91001–91032。两组均加测 3 口压力井，费用 90。按每点预算信息增益选井时，32 例中有 12 例的反演误差高于先验。|Seeds 91001–91032. Both designs add three pressure wells for 90 credits. The information-based design had higher error than the prior in 12 of 32 cases.|シード91001–91032。両案とも圧力井3本で90点。情報利得で選んだ場合も32例中12例は事前より誤差大。|Graines 91001–91032. Trois puits de pression pour 90 crédits. Avec le gain par crédit, 12 cas sur 32 dépassent l’erreur a priori.")}</p>
 <table><tr><th>${common.well}</th><th>${common.cost}</th><th>RMSE · log₁₀ k</th><th>± 1.96 σ</th></tr><tr><td>D</td><td>0</td><td>0.6947</td><td>94.8%</td></tr><tr><td>D + B H L</td><td>90</td><td>0.6933</td><td>93.2%</td></tr><tr><td>D + C E A</td><td>90</td><td>0.6866</td><td>92.8%</td></tr></table>
 <p><a download href="${lang===0?"":"../"}geo/discovery-benchmark.csv">${l("逐例验证|Validation runs|検証データ|Résultats détaillés")} · CSV ↓</a> · <a href="https://arxiv.org/abs/2212.11466">Bayesian D-optimality</a> · <a href="https://pubs.usgs.gov/tm/06/a55/tm6a55.pdf">Groundwater flow discretization</a> · <a href="https://www.ahay.org/RSF/book/tccs/aii/paper_html/node2.html">Acoustic impedance</a> · <a href="geosphere.html">GeoLab ↗</a></p></details>`);
})();

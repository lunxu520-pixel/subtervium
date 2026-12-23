"use strict";
(()=>{
 globalThis.ResourceGuide={dfn:DfnGuide,multiscale:TransportGuide.multiscale,field:FieldGuide,mixture:TransportGuide.mixture,thm:ThmGuide};
 const idle={show(){},stop(){}};
 function field({r,v,n,t,tab,q}){
   const test=t("留出检验|Held out|評価|Test"),fit=t("拟合|Fit|推定|Ajustement");
   const dir=document.documentElement.lang.slice(0,2)==="zh"?"":"../";
   q("#rs-spatial").innerHTML=`<div class="rs-row st-record">
    <a href="${r.source.url}" target="_blank" rel="noopener">${r.source.name} ↗</a>
    <span>${fit} · ${v.start}–${r.lastTrain}</span>
    <b>${test} · ${r.lastTrain+1}–2025</b>
    <a href="${dir}strata/fields.csv" download>${t("原始数据|Raw data|元データ|Données")} ↓</a></div>`;
   const q0=v.basis?"bbl/(well·yr)":"bbl/yr";
   q("#rs-diagnostic").innerHTML=`<div class="st-audit">
    <strong>${test} · RMSE / bbl</strong>
    <div class="st-checks"><div>Arps <b>${n(r.metrics[3],6)}</b></div>
    <div>${t("指数递减|Exponential|指数減退|Exponentielle")} <b>${n(r.expRMSE,6)}</b></div>
    <div>${t("末年持平|Last value|最終年維持|Dernière valeur")} <b>${n(r.flatRMSE,6)}</b></div></div>
    <div class="rs-scroll" id="st-scores">${tab([t("口径|Basis|推定単位|Base"),fit+" RMSE",test+" RMSE",t("预测偏差|Test bias|評価偏差|Biais")],Object.values(r.byBasis).map((b,i)=>[t(FieldGuide.choices.basis[i]),b.trainRMSE,b.holdRMSE,b.bias]))}</div>
    <p>${t("留出偏差（预测减实测）|Test bias (predicted − observed)|評価偏差（推定−実績）|Biais (prédit − observé)")} · ${n(r.bias)} bbl</p>
    <p>${t("按井模型预测期固定井数|Per-well model · fixed test count|坑井別モデルの評価期間の井数|Par puits · nombre fixe en test")} · ${r.lastCount}</p>
    <p>${t("近优指数范围|Near-fit exponent range|準最適指数範囲|Exposants admissibles")} · b ∈ [${r.nearB.join(", ")}]　Jₘᵢₙ = ${n(r.best.loss)}</p>
    ${r.best.b===0||r.best.b===1?`<p>${t("最优 b 落在搜索边界，不能据此确定唯一的递减规律。|Best b is on the search boundary. The decline law remains uncertain.|最適 b は探索の境界にあり、減退則は一意に決まりません。|L’optimum de b est à la limite de la recherche. La loi de déclin reste incertaine.")}</p>`:""}
    </div>
    <details id="st-scan"><summary>${t("逐个指数的拟合结果|Parameter profile|係数ごとの推定|Profil des paramètres")} · ${r.scan.length}</summary><div class="rs-scroll">${tab(["b","D (%/yr)","q₀ ("+q0+")","J"],r.scan.map(a=>[a.b,100*a.D,a.q0,a.loss]))}</div></details>`;
   return idle;
 }
 function spatial({r,v,n,t,q,id,step,read}){
   const thm=id==="thm",gas=id==="multiscale",g=ResourceGuide[id];
   const length=thm?v.path:r.length,N=v.cells;
   const profiles=thm?r.frames.map(a=>[a.T,a.p,a.b]):r.profiles;
   const labels=thm?[t("温度|Temperature|温度|Température"),t("压力|Pressure|圧力|Pression"),t("开度|Aperture|開口幅|Ouverture")]:
     gas?[t("基质压力|Matrix pressure|基質圧力|Pression matricielle"),t("裂缝压力|Fracture pressure|亀裂圧力|Pression de fracture")]:["H₂","CH₄","N₂"];
   const units=thm?["°C","MPa","µm"]:labels.map(()=>gas?"MPa":"mol%");
   const times=r.rows.map(row=>row[0]),tf=times.at(-1);
   const name=t("时空剖面|Space–time section|時空間断面|Coupe espace-temps");
   const play=t("播放|Play|再生|Lecture"),pause=t("暂停|Pause|停止|Pause");
   const left=gas?t("井端|Well|坑井|Puits"):t("入口|Inlet|入口|Entrée");
   const right=gas?t("封闭端|Sealed|閉端|Fermé"):t("出口|Outlet|出口|Sortie");
   q("#rs-spatial").innerHTML=`<div class="st-field">
    <div class="rs-row"><strong>${name}</strong><div><select id="st-layer" aria-label="${name}">${labels.map((a,j)=>`<option value="${j}">${a} / ${units[j]}</option>`).join("")}</select> <button id="st-play" type="button">${play}</button></div></div>
    <div class="st-matrix"><div><span>0</span><span>${g.x[1]} ↓</span><span>${n(tf)}</span></div>
     <div class="st-canvas"><canvas id="st-map" width="960" height="450" role="img" aria-label="${name}"></canvas><i id="st-h"></i><i id="st-v"></i></div></div>
    <div class="rs-row st-x"><span>${left} · 0 m</span><span>${right} · ${length} m</span></div>
    <div class="st-bar"><span id="st-min"></span><i></i><span id="st-max"></span></div>
    <div class="rs-row st-current"><output id="st-read"></output><input id="st-cell" type="range" min="0" max="${N-1}" step="1" value="${Math.floor(N/2)}" aria-label="x (m)"></div>
    </div>`;
   const layer=q("#st-layer"),canvas=q("#st-map"),cell=q("#st-cell"),button=q("#st-play");
   const context=canvas.getContext("2d"),rgb=[[26,45,92],[31,105,173],[18,166,177],[126,220,193],[237,250,220]];
   if(gas)layer.value="1";
   function show(i){
     const j=+layer.value,k=+cell.value;
     q("#st-h").style.top=100*times[i]/tf+"%";q("#st-v").style.left=100*(k+.5)/N+"%";
     q("#st-read").textContent=`${n(times[i])} ${g.x[1]} · ${n((k+.5)*length/N)} m · ${n(profiles[i][j][k],6)} ${units[j]}`;
   }
   function nearest(when){
     return times.reduce((a,x,i)=>Math.abs(x-when)<Math.abs(times[a]-when)?i:a,0);
   }
   function paint(){
     const j=+layer.value,all=profiles.flatMap(row=>row[j]);
     const low=thm?Math.min(...all):gas?v.pw:0,high=thm?Math.max(...all):gas?30:100;
     q("#st-min").textContent=n(low,6);q("#st-max").textContent=n(high,6)+" "+units[j];
     const {width:w,height:h}=canvas,pixels=context.createImageData(w,h);
     // Nearest stored time on the physical time axis. Do not stretch fine early steps.
     for(let y=0;y<h;y++){
       const values=profiles[nearest(y/(h-1)*tf)][j];
       const colors=values.map(val=>{
         const z=4*Math.max(0,Math.min(1,(val-low)/(high-low||1))),a=Math.min(3,Math.floor(z));
         return rgb[a].map((c,i)=>c+(rgb[a+1][i]-c)*(z-a));
       });
       for(let x=0;x<w;x++){
         const c=colors[Math.floor(x*N/w)],a=4*(w*y+x);
         pixels.data[a]=c[0];pixels.data[a+1]=c[1];pixels.data[a+2]=c[2];pixels.data[a+3]=255;
       }
     }
     context.putImageData(pixels,0,0);show(+step.value);
   }
   let clock;
   function stop(){clearInterval(clock);clock=null;button.textContent=play}
   canvas.onpointerdown=canvas.onpointermove=e=>{
     if(e.type==="pointermove"&&e.pointerType!=="mouse"&&!e.buttons)return;
     stop();const box=canvas.getBoundingClientRect();
     cell.value=Math.floor((e.clientX-box.left)/box.width*N);
     step.value=nearest((e.clientY-box.top)/box.height*tf);read();
   };
   cell.oninput=()=>show(+step.value);layer.onchange=paint;
   button.onclick=()=>{
     if(clock){stop();return}
     if(+step.value===times.length-1)step.value=0;
     button.textContent=pause;read();
     clock=setInterval(()=>{
       step.value=+step.value+1;read();if(+step.value>=times.length-1)stop();
     },95);
   };
   paint();
   const checks=thm?[[t("能量相对误差|Energy imbalance|エネルギー相対誤差|Écart relatif d’énergie"),r.audit.energyRel],["Re max",r.audit.maxRe],[t("最大迭代数|Max iterations|最大反復数|Itérations max."),r.audit.maxIterations]]:
    [[t("最大守恒差|Peak imbalance|最大収支誤差|Écart maximal"),r.balance,gas?"Sm³/m²":"kg/m²"],
     [gas?t("最大迭代数|Peak iterations|最大反復数|Itérations max."):"Pe Δx",gas?r.maxIterations:r.peclet],
     [t("时间步数|Time steps|時間ステップ数|Pas de temps"),r.substeps]];
   q("#rs-diagnostic").innerHTML=`<div class="st-checks">${checks.map(([key,x,u])=>`<div>${key}<b>${n(x)} ${u||""}</b></div>`).join("")}</div>`;
   return {show,stop};
 }
 globalThis.StrataView={mount(o){
   if(o.id==="dfn"){drawDfn(o.q("#rs-spatial"),o.r,o.v,o.t);return idle}
   if(o.id==="field")return field(o);
   return spatial(o);
 }};
})();
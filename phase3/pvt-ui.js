"use strict";
(function(){
 const {by,t,fmt:f,number:num,select,table,plot,val,csv,download,esc}=Phase3Learn,M=PVT,C=M.components,names=C.map(c=>c[0]),ids=names.map((_,i)=>"pv-z"+i);
 const box=(id,title,content)=>`<section class="sheet" id="${id}"><h2>${title}</h2>${content}</section>`;
 const grid=s=>`<div class="pv-grid">${s}</div>`,stats=pairs=>grid(pairs.map(([k,v])=>`<div class="pv-stat">${esc(k)}<strong>${esc(v)}</strong></div>`).join(""));
 const presets=[["oil",t("原油","Oil")],["condensate",t("凝析气","Condensate")],["gas",t("轻气","Lean gas")],["propane",t("纯丙烷","Pure propane")]];
 const measure=(id,name,v,lo,hi,isT=false)=>num(id,name,v,lo,hi).replace(" <input",` <span data-u="${isT?'T':'P'}"></span> <input`);
 by("pvt-app").innerHTML=box("pv-input",t("01　配制流体","01　Define the fluid"),`
 <p>${t("教学配方 · 所有压力均为绝压。选择算例可重置温压、组成和实验流程。","Teaching mixtures · All pressures are absolute. A preset resets conditions, composition and experiment.")}</p>
 <div class="pv-actions">${presets.map(([id,label])=>`<button type="button" data-case="${id}">${label}</button>`).join("")}</div>
 ${grid(select("pv-model",t("状态方程","Equation of state"),[["PR","Peng–Robinson"],["SRK","Soave–Redlich–Kwong"]])+select("pv-unit",t("单位","Units"),[["si","SI"],["field",t("油田制","Field")]])+measure("pv-t","T",350,150,700,true)+measure("pv-p","P",6,.0001,150))}
 ${grid(ids.map((id,i)=>num(id,names[i]+" · mol %",M.presets.oil[i],0,100)).join(""))}
 <p id="pv-total"></p>`) +
 box("pv-flash",t("02　等温闪蒸","02　Isothermal flash"),`<div aria-live="polite" id="pv-state"></div><button id="pv-fcsv" disabled>${t("导出闪蒸","Export flash")} CSV</button>`) +
 box("pv-map",t("03　压力–温度相包络线","03　Pressure–temperature envelope"),`<div id="pv-bound" aria-live="polite"></div><div id="pv-pt"></div><p>${t("点击相界点，将对应温压送入闪蒸。纵轴为对数刻度。每 10 K 计算一次，只展示已收敛的离散根，不跨越缺口拟合。","Select a boundary point to flash at its conditions. Pressure uses a log scale. Only resolved roots at 10 K intervals are plotted. Gaps are left open.")}</p><button id="pv-ptcsv" disabled>${t("导出相界","Export envelope")} CSV</button>`) +
 box("pv-deplete",t("04　等温降压实验","04　Isothermal experiments"),`
 <p>${t("温度与初始配方沿用上方输入。DLE 可用原油算例，CVD 可用凝析气算例。拖动滑块检查各级排气与组成。","Uses the temperature and feed above. Try oil for DLE and condensate for CVD. Scrub through stages to inspect withdrawal and composition.")}</p>
 ${grid(select("pv-type",t("实验","Experiment"),[["DLE",t("DLE 差异释放","DLE · Differential liberation")],["CCE",t("CCE 恒组成膨胀","CCE · Constant composition expansion")],["CVD",t("CVD 恒容衰竭","CVD · Constant volume depletion")]])+measure("pv-hi",t("首压","Initial P"),30,.01,100)+measure("pv-lo",t("末压","Final P"),.5,.001,100)+num("pv-count",t("降压级数","Pressure steps"),16,2,100,1))}
 <div class="pv-actions"><button disabled id="pv-bubble">${t("从泡点开始 DLE","Start DLE at bubble point")}</button><button disabled id="pv-dew">${t("从上露点开始 CVD","Start CVD at upper dew point")}</button></div><p id="pv-note" role="status"></p><div id="pv-run">
 <label><span id="pv-index"></span><input type="range" id="pv-step" min="0" value="0"></label>
 <div id="pv-detail"></div><div class="pv-charts"><div id="pv-vol"></div><div>${select("pv-part",t("跟踪组分","Track component"),names.map((n,i)=>[i,n]))}<div id="pv-mol"></div></div></div>
 <div id="pv-inventory"></div><button id="pv-export">${t("导出全部实验级","Export all stages")} CSV</button></div>`) +
 box("pv-oil",t("05　饱和原油性质","05　Saturated oil properties"),`<p>${t("独立的黑油经验估算。输入饱和压力、温度、原油 API 度及相对空气的气体比重，不反演上方配方。","Independent black-oil correlations. Supply saturation pressure, temperature, API gravity and gas gravity relative to air. These inputs are independent of the EOS mixture.")}</p>${grid(measure("pv-op","Pb",10,.101325,48)+measure("pv-ot","T",350,293.15,422.04,true)+num("pv-api","°API",35,10,50)+num("pv-sg","γg",.75,.55,1.5))}<div id="pv-black"></div>`) +
 box("pv-rr",t("06　独立求解 Rachford–Rice","06　Standalone Rachford–Rice"),`<p>Σ zᵢ(Kᵢ − 1) / [1 + β(Kᵢ − 1)] = 0 · Kᵢ = yᵢ/xᵢ · 0 ≤ β ≤ 1</p>
 ${grid('<label>zᵢ<input id="pv-feed" value="0.5, 0.3, 0.2"></label><label>Kᵢ<input id="pv-k" value="1.685, 0.742, 0.532"></label>')}<div id="pv-answer"></div>`);
 by("pv-constants").innerHTML=table(["i","Tc / K","Pc / MPa","ω","M / g mol⁻¹"],C);
 let field=false,worker,scan,rows=[],record,timeout;
 const units=["pv-p","pv-t","pv-hi","pv-lo","pv-op","pv-ot"],isT=id=>id.endsWith("t"),bounds=units.map(id=>[+by(id).min,+by(id).max]);
 const disp=(x,temp=false)=>!field?x:temp?x*1.8-459.67:x*145.03773773,pu=()=>field?"psia":"MPa",tu=()=>field?"°F":"K";
 function read(id){
   const v=val(id),q=!field?v:isT(id)?(v+459.67)/1.8:v/145.03773773;
   const [lo,hi]=bounds[units.indexOf(id)];
   return Math.min(hi,Math.max(lo,q));
 }
 function changeUnit(){
   const before=units.map(id=>by(id).value===""?null:field?isT(id)?(+by(id).value+459.67)/1.8:+by(id).value/145.03773773:+by(id).value);
   field=by("pv-unit").value==="field";
   units.forEach((id,i)=>{
     const [a,b]=bounds[i].map(x=>disp(x,isT(id)));
     by(id).min=a-1e-10;by(id).max=b+1e-10;
     by(id).value=before[i]===null?"":+disp(before[i],isT(id)).toPrecision(14);
   });
   document.querySelectorAll("#pvt [data-u]").forEach(s=>s.textContent=s.dataset.u==="T"?tu():pu());
 }
 const phase=k=>({liquid:t("液相","Liquid"),vapor:t("气相","Vapor"),two:t("气液两相","Two phases"),saturated:t("饱和 · 干度未知","Saturated · unknown quality"),indeterminate:t("无法确定","Indeterminate")})[k];
 const err=x=>x==null?"—":x.toExponential(2),params=()=>({z:M.normalize(ids.map(val)),model:by("pv-model").value,T:read("pv-t")});
 const msg=(id,e)=>by(id).textContent=e.message;
 function flash(){
   by("pv-fcsv").disabled=true;
   try{
     const {model,T,z}=params(),P=read("pv-p"),s=M.flash(model,T,P,z),gas=s.G&&(!s.dense||z[0]>=.8)?M.gasViscosity(T,s.G,s.y):null;
     by("pv-state").innerHTML=stats([[t("当前相态","State"),s.dense?t("致密单相","Dense phase"):phase(s.phase)],["β · mol/mol",s.dense?"—":f(s.beta)],["Zᴸ",f(s.L?.Z)],[s.dense?"Z":"Zⱽ",f(s.G?.Z)],["μg · cP",f(gas?.mu)],["v · L/mol",f(s.V)]])+
     `<p>${t("收敛","Converged")} · ${s.steps} ${t("步","steps")} · ${s.phase==="two"?"max |Δ ln f|":t("稳定性残差","Stability residual")} ${err(s.error)} · ${t("物料残差","Material residual")} ${err(s.balance)}${s.phase==="two"?" · RR "+err(s.residual):""}</p>`+
     table(["i","zᵢ","xᵢ","yᵢ","Kᵢ"],z.map((a,i)=>[names[i],f(a),f(s.x?.[i]),f(s.y?.[i]),a?f(s.K?.[i]):"—"]));
     by("pv-fcsv").disabled=false;
     by("pv-fcsv").onclick=()=>save("flash",[["EOS","T_K","P_MPa","phase","beta","Z_L","Z_V_or_dense","V_L_per_mol","mu_g_cP","iterations","residual","balance","component","z","x","y","K"],...z.map((v,i)=>[model,T,P,s.dense?"dense":s.phase,s.dense?null:s.beta,s.L?.Z,s.G?.Z,s.V,gas?.mu,s.steps,s.error,s.balance,names[i],v,s.x?.[i],s.y?.[i],v?s.K?.[i]:null])]);
     if(gas&&(T<311||T>444||P<.69||P>55||gas.mw>30))by("pv-state").innerHTML+=`<p>${t("气体黏度涉及外推，详见关联式限制。","Gas viscosity extrapolation. See correlation limits.")}</p>`;
   }catch(e){msg("pv-state",e);}
 }
 function envelope(){
   const {at,points}=scan,{T,z}=params(),all=[...at.bubble,...at.dew];
   const label=z.includes(1)?t("纯物质","Pure fluid"):at.dew.length>=2?t("反凝析气型","Retrograde condensate"):at.bubble.length?t("油型","Oil-like"):at.dew.length?t("气体露点分支","Gas dew branch"):t("单相或相界未解析","Single phase or unresolved");
   const list=a=>a.map(r=>+disp(r.P).toPrecision(9)).join(" / ")||"—";
   by("pv-bound").innerHTML=stats([[`${f(disp(T,true))} ${tu()} · ${t("初判","Screen")}`,label],[t("泡点","Bubble")+" · "+pu(),list(at.bubble)],[t("露点","Dew")+" · "+pu(),list(at.dew)]])+`<p>${t("当前温度最大 |ln S|","Max |ln S| at selected T")} ${all.length?err(Math.max(...all.map(a=>a.error))):"—"} · ${t("扫描中未解出的变号区间","Unresolved scan brackets")} ${points.reduce((n,p)=>n+p.skipped,0)} · ${t("近临界区可能漏根","Roots may be missed near criticality")}</p>`;
   const x=a=>64+510*(a-190)/360,y=b=>24+(2-Math.log10(b))*35;
   let svg=`<svg viewBox="0 0 608 280" aria-label="P–T"><text x="6" y="13">${pu()}</text>`;
   for(let i=-4;i<=2;i++)svg+=`<path d="M64 ${y(10**i)}h510" stroke="#dae2e1"/><text x="59" text-anchor="end" y="${y(10**i)+4}">${f(disp(10**i))}</text>`;
   for(let a=190;a<=550;a+=60)svg+=`<text x="${x(a)}" text-anchor="middle" y="253">${f(disp(a,true))}</text>`;
   svg+=`<text x="310" y="274">T / ${tu()}</text>`;
   if(T>=190&&T<=550)svg+=`<path d="M${x(T)} 24v210" stroke="#526a80" stroke-dasharray="4 4"/>`;
   for(const p of points)for(const k of ["bubble","dew"])for(const r of p[k]){
     const title=`${k==="bubble"?t("泡点","Bubble"):t("露点","Dew")} · ${f(disp(p.T,true))} ${tu()} · ${f(disp(r.P))} ${pu()}`;
     svg+=`<circle tabindex="0" role="button" aria-label="${title}" data-temp="${p.T}" data-pressure="${r.P}" cx="${x(p.T)}" cy="${y(r.P)}" r="${k==="bubble"?4.7:3.3}" fill="${k==="bubble"?"#137663":"#bc4e24"}"><title>${title}</title></circle>`;
   }
   by("pv-pt").innerHTML=svg+`</svg><span style="color:#137663">● ${t("泡点","Bubble")}</span>　<span style="color:#bc4e24">● ${t("露点","Dew")}</span>　<output id="pv-hover"></output>`;
   by("pv-ptcsv").disabled=false;
   for(const kind of ["bubble","dew"]){
     const button=by("pv-"+kind),p=at[kind].at(-1)?.P;
     button.disabled=!(p>=.01)||z.includes(1)||(kind==="dew"&&at.dew.length<2);
     button.onclick=()=>{
       by("pv-hi").value=disp(p);
       by("pv-type").value=kind==="bubble"?"DLE":"CVD";
       deplete();
     };
   }
 }
 function cancel(){
   clearTimeout(timeout);worker?.terminate();worker=null;scan=null;by("pv-bubble").disabled=by("pv-dew").disabled=true;by("pv-ptcsv").disabled=true;by("pv-pt").replaceChildren();by("pv-bound").textContent="";
 }
 function update(){
   cancel();flash();deplete();
   try{
     const state=params();
     by("pv-total").textContent=`Σ = ${f(ids.map(val).reduce((a,b)=>a+b))}% · ${t("按总量归一化。重烃用正丁烷、正己烷和正癸烷表示。","Normalized by total. Heavy components use n-butane, n-hexane and n-decane.")}`;
     by("pv-bound").textContent=t("正在扫描相界…","Tracing boundaries…");
     timeout=setTimeout(()=>{
       try{
         const url=URL.createObjectURL(new Blob([M.workerSource()],{type:"text/javascript"}));
         const w=worker=new Worker(url);URL.revokeObjectURL(url);
         w.onmessage=({data})=>{if(worker!==w)return;w.terminate();if(data.error)by("pv-bound").textContent=data.error;else{scan=data;envelope();}};
         w.onerror=()=>{if(worker===w)by("pv-bound").textContent=t("相界计算失败","Envelope calculation failed");};
         w.postMessage(state);
       }catch(e){msg("pv-bound",e);}
     },120);
   }catch(e){msg("pv-total",e);}
 }
 function stage(){
   if(!rows.length)return;
   const i=+by("pv-step").value,r=rows[i],j=+by("pv-part").value;
   by("pv-index").textContent=`${t("级次","Stage")} ${i} / ${rows.length-1} · ${f(disp(r.P))} ${pu()}`;
   by("pv-detail").innerHTML=stats([["V / V₀",f(r.relative)],["Vᴸ / V₀",f(r.liquid)],[t("排气 Δn · mol","Removed Δn · mol"),f(r.dn)],[t("剩余 n · mol","Retained n · mol"),f(r.n)]]);
   const mark=a=>({name:t("选中级","Selected"),dots:true,p:[[disp(r.P),a]]});
   const curve=(name,get)=>({name,p:rows.map(a=>[disp(a.P),get(a)])});
   plot(by("pv-vol"),[curve(t("排气前","Before"),a=>a.V),curve(t("排气后","After"),a=>a.cell),curve(t("液体","Liquid"),a=>a.liquid*rows[0].V),mark(r.cell)],"P / "+pu(),"V / L");
   plot(by("pv-mol"),[curve(t("剩余混合物","Retained"),a=>a.z[j]),...["x","y"].map(k=>({...curve(k+"ᵢ",a=>a[k]?.[j]),dots:true})),mark(r.z[j])],"P / "+pu(),names[j]+" · mol/mol");
   by("pv-inventory").innerHTML=table(["i",t("排气后 z","Retained z"),"xᵢ","yᵢ"],names.map((n,k)=>[n,f(r.z[k]),f(r.x?.[k]),f(r.y?.[k])]));
 }
 function deplete(){
   rows=[];by("pv-run").hidden=true;by("pv-export").disabled=true;
   try{
     const {model,T,z}=params(),type=by("pv-type").value,a=M.experiment(model,T,z,type,read("pv-hi"),read("pv-lo"),val("pv-count"));
     rows=a.rows;record={model,T,z,type};
     by("pv-note").textContent=(a.reason?`${t("已中止","Stopped")} @ ${f(disp(a.stop))} ${pu()} · ${a.reason} · `:"")+`${rows.length} ${t("级收敛","states converged")}`+(rows.length?` · ${t("最大物料误差","Max balance error")} ${err(Math.max(...rows.map(a=>a.balance)))} mol`:"");
     if(!rows.length)return;
     by("pv-step").max=rows.length-1;by("pv-step").value=Math.floor((rows.length-1)/2);
     by("pv-run").hidden=false;by("pv-export").disabled=false;stage();
   }catch(e){msg("pv-note",e);}
 }
 function black(){
   try{
     const s=M.oil(read("pv-op"),read("pv-ot"),val("pv-api"),val("pv-sg"));
     by("pv-black").innerHTML=stats([["Rs · "+(field?"scf/STB":"Sm³/Sm³"),f(s.rs*(field?1:.1781076067))],["Bo · "+(field?"rb/STB":"m³/Sm³"),f(s.bo)],["μo · cP",f(s.viscosity)],["μdead · cP",f(s.dead)]]);
   }catch(e){msg("pv-black",e);}
 }
 function rr(){
   try{
     const parse=id=>by(id).value.trim().split(/[,，\s]+/).map(x=>x?Number(x):NaN);
     const z=M.normalize(parse("pv-feed")),K=parse("pv-k"),a=M.rr(z,K);
     by("pv-answer").innerHTML=`<p>${phase(a.phase)} · β = ${a.beta==null?"—":+a.beta.toPrecision(11)} · ${a.steps} ${t("步","steps")} · |F| = ${err(a.residual)}</p>`+table(["i","zᵢ","Kᵢ","xᵢ","yᵢ"],z.map((v,i)=>[i+1,f(v),f(K[i]),f(a.x?.[i]),f(a.y?.[i])]));
   }catch(e){msg("pv-answer",e);}
 }
 function save(key,data){download("PVT-"+key+".csv",csv(data),"text/csv;charset=utf-8");}
 by("pv-export").onclick=()=>{
   if(!rows.length)return;
   const {model,T,z,type}=record;
   save(type,[["EOS","T_K","test","P_MPa","before_L","after_L","V_V0","VL_V0","retained_mol","removed_mol","beta_before","iterations","residual","balance_mol",...["feed","retained","x","y"].flatMap(k=>names.map(n=>k+"_"+n))],...rows.map(r=>[model,T,type,r.P,r.V,r.cell,r.relative,r.liquid,r.n,r.dn,r.beta,r.steps,r.error,r.balance,...z,...r.z,...names.map((_,i)=>r.x?.[i]),...names.map((_,i)=>r.y?.[i])])]);
 };
 by("pv-ptcsv").onclick=()=>{
   if(!scan)return;
   const {model,T,z}=params();
   save("PT",[["EOS","T_K","branch","P_MPa","abs_ln_S","trial_residual","bisections",...names],...[...scan.points.filter(p=>p.T!==T),{T,...scan.at}].sort((a,b)=>a.T-b.T).flatMap(p=>["bubble","dew"].flatMap(k=>p[k].map(r=>[model,p.T,k,r.P,r.error,r.trialError,r.steps,...z])))]);
 };
 by("pv-pt").onclick=e=>{
   const {temp,pressure}=e.target.dataset;if(!temp)return;
   by("pv-t").value=disp(+temp,true);by("pv-p").value=disp(+pressure);
   scan.at=scan.points.find(p=>p.T===+temp);flash();envelope();deplete();
 };
 by("pv-pt").onkeydown=e=>{if(["Enter"," "].includes(e.key)){e.preventDefault();by("pv-pt").onclick(e);}};
 by("pv-pt").onpointerover=e=>{if(e.target.dataset.temp)by("pv-hover").textContent=e.target.getAttribute("aria-label");};
 by("pv-input").onclick=e=>{
   const key=e.target.dataset.case;if(!key)return;
   ids.forEach((id,i)=>by(id).value=M.presets[key][i]);
   by("pv-t").value=disp(key==="propane"?300:350,true);by("pv-p").value=disp(key==="propane"?.8:6);
   by("pv-hi").value=disp(30);by("pv-lo").value=disp(.5);by("pv-count").value=16;
   by("pv-type").value=key==="oil"?"DLE":key==="condensate"?"CVD":"CCE";update();
 };
 by("pv-input").oninput=e=>{
   if(e.target.id==="pv-p")return flash();
   if(e.target.id==="pv-unit"){changeUnit();black();}
   update();
 };
 by("pv-deplete").oninput=e=>["pv-step","pv-part"].includes(e.target.id)?stage():deplete();
 by("pv-oil").oninput=black;by("pv-rr").oninput=rr;
 changeUnit();update();black();rr();
})();

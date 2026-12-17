(function experimentsView(){
"use strict";
const {t,label,esc,number,select,by,val,fmt,plot,table,csv,download}=Phase3Learn,M=Phase3Experiments;
const root=by("lab");let m,rows=[],fit,config;
root.innerHTML=`<section class="sheet"><h2>${t("岩心与流体实验台","Core and fluid bench")}</h2>${select("ex-kind",t("虚拟装置","Virtual apparatus"),M.models.map(m=>[m.id,m.title]))}<div id="ex-rig"></div><div id="ex-controls" class="fields"></div><div class="actions"><button id="ex-run">${t("测量九组工况","Measure nine settings")}</button><button id="ex-add">${t("记录单次读数","Record one reading")}</button><button id="ex-clear">${t("清空记录","Clear readings")}</button></div><p id="ex-error" role="alert"></p></section><section class="sheet"><h2>${t("仪器记录与参数反演","Readings and inferred parameter")}</h2><p id="ex-result"></p><div id="ex-plot"></div><div id="ex-data"></div></section><section class="sheet"><h2>${t("实验报告","Laboratory report")}</h2><label>${t("观察与误差解释","Observations and uncertainty")}<textarea id="ex-notes" rows="3" style="width:100%"></textarea></label><div class="actions"><button id="ex-export">CSV</button><button id="ex-report">${t("下载实验报告","Download report")}</button></div></section>`;
function configure(){
 m=M.models.find(x=>x.id===by("ex-kind").value);rows=[];fit=null;by("ex-error").textContent="";by("ex-notes").value="";
 const scene=m.rig.map((n,i)=>`<g transform="translate(${10+i*165},12)"><rect x="0" y="0" width="138" height="44" rx="6" fill="#e8f1eb" stroke="#2d6a5b"/><text x="69" y="27" text-anchor="middle" font-size="13">${esc(label(n))}</text></g>`).join("");
 by("ex-rig").innerHTML=`<svg role="img" aria-label="${esc(label(m.title))}" style="display:block;width:min(100%,620px)" viewBox="0 0 500 70"><path d="M65 34 H420" stroke="#477565" stroke-width="3"/>${scene}</svg><p>${esc(label(m.method))}</p><p><code>${esc(m.formula)}</code></p><ol><li>${t("设置样品参数和读数分辨率。","Set the specimen parameter and instrument resolution.")}</li><li>${t("改变自变量并记录读数，或测量整个区间。","Record individual settings or sweep the interval.")}</li><li>${t("对照拟合值与给定值，保存误差解释。","Compare the estimate with the known input and record the error sources.")}</li></ol><p><a href="${m.source[1]}">${esc(m.source[0])}</a></p>`;
 by("ex-controls").innerHTML=number("ex-truth",m.param,m.truth,...m.prange)+number("ex-noise",t("噪声标准差（% 满量程）","Noise SD (% of signal scale)"),1,0,25)+number("ex-resolution",t("读数分辨率（输出单位）","Resolution (output units)"),m.resolution,0,100)+number("ex-seed",t("随机种子","Seed"),37,0,2147483647,1)+number("ex-x",m.x,(m.xrange[0]+m.xrange[1])/2,...m.xrange);
 run("sweep");
}
function display(){
 const f=fit;by("ex-result").textContent=f?`${label(m.param)} = ${fmt(f.value)} · ${t("相对误差","Relative error")} ${config.truth===0?"—":fmt((f.value/config.truth-1)*100)+"%"} · RMSE ${fmt(f.rmse)} · n = ${rows.length}`:t("至少需要两个可辨识的测点。","Collect at least two informative readings.");
 const series=[{name:t("虚拟测量","Virtual readings"),dots:true,p:rows.map(r=>[r.x,r.y])}];
 if(f)series.push({name:t("最小二乘拟合","Least-squares fit"),p:Array.from({length:61},(_,i)=>{const x=m.xrange[0]+(m.xrange[1]-m.xrange[0])*i/60;return [x,m.predict(x,f.value)];})});
 plot(by("ex-plot"),series,label(m.x),label(m.y));by("ex-data").innerHTML=table([label(m.x),label(m.y),t("读数 − 拟合","Reading − fit")],rows.map((r,i)=>[fmt(r.x),fmt(r.y),f?fmt(f.residual[i]):"—"]));by("ex-export").disabled=!rows.length;by("ex-report").disabled=!fit;
}
function run(mode){
 try{
 const options={truth:val("ex-truth"),noise:val("ex-noise"),precision:val("ex-resolution"),seed:val("ex-seed")};
 const prior=JSON.stringify(config)===JSON.stringify(options)?rows:[];
 const xs=mode==="single"?[...prior.map(r=>r.x),val("ex-x")]:Array.from({length:9},(_,i)=>m.xrange[0]+(m.xrange[1]-m.xrange[0])*i/8);
 xs[xs.length-1]=Math.min(xs.at(-1),m.xrange[1]);const next=M.measure(m.id,{...options,xs});config=options;rows=next;fit=null;by("ex-error").textContent="";
 if(rows.length>=2)fit=M.estimate(m.id,rows);
 }catch(e){by("ex-error").textContent=e.message;}display();
}
by("ex-kind").onchange=configure;by("ex-run").onclick=()=>run("sweep");by("ex-add").onclick=()=>run("single");
by("ex-clear").onclick=()=>{rows=[];fit=null;by("ex-error").textContent="";display();};
const record=()=>csv([["source","virtual laboratory"],["experiment",m.id],...Object.entries(config),[label(m.x),label(m.y),"unperturbed","residual"],...rows.map((r,i)=>[r.x,r.y,r.trueY,fit?.residual[i]])]);
by("ex-export").onclick=()=>download(m.id+".csv",record(),"text/csv;charset=utf-8");
by("ex-report").onclick=()=>download(m.id+".txt",[label(m.title),t("虚拟实验数据","Virtual laboratory data"),label(m.method),m.formula,by("ex-result").textContent,record(),t("观察与误差解释","Observations and uncertainty"),by("ex-notes").value,m.source.join(" · ")].join("\n\n"));
configure();
})();

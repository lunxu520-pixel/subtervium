"use strict";
// Tables 1, 4–7 adapted under CC BY 4.0. Each tuple is [component, z, xGas, xL1, xL2].
// Keep the printed phase order even when the fractions in Table 7 disagree.
(()=>{
 const source={
   citation:"Gao R, Yin X, Li Z (2018). Hybrid Newton–Successive Substitution Method for Multiphase Rachford-Rice Equations. Entropy 20(6), 452.",
   doi:"https://doi.org/10.3390/e20060452",license:"https://creativecommons.org/licenses/by/4.0/",
   scope:"Section 2 Table 1, Fig. 2 and Section 4.1 Tables 4–6 (feed and phase compositions), Table 7 (This Study). Transcribed and reformatted. Independent damped Newton solution using printed compositions.",
   order:["g","l1","l2"],table1Order:["g","o","w"],unit:"mole fraction"
 };
 const cases=[
   {table:1,ref:[.6725,.2981,.0294],rows:[["H₂O",.05,.02894,.004,.99825],["CH₄",.60,.74143,.33995,.0016],["n-C₄H₁₀",.35,.22963,.65605,.00015]]},
   {table:4,ref:[.2908,.5700,.1392],rows:[
     ["CH₄",.05,.078112,.036181,.038707],
     ["n-C₁₆",.05,.000069,.340224,.004609],
     ["CO₂",.90,.921819,.623595,.956683]]},
   {table:5,ref:[.0417,.9434,.0149],rows:[
     ["CH₄",.70592,.726129,.714973,.065262],
     ["C₂H₆",.06860,.006352,.072154,.012393],
     ["C₃H₈",.02967,.000466,.031333,.003738],
     ["H₂S",.10559,.008596,.097494,.897742],
     ["CO₂",.01996,.004933,.020621,.019166],
     ["N₂",.07026,.253524,.063425,.001699]]},
   {table:6,ref:[.4484,.1009,.4507],rows:[
     ["CH₄",.50000,.977599,.308646,.068425],
     ["n-C₆",.02627,.000001,.227252,.007764],
     ["H₂S",.41633,.007900,.363483,.833419],
     ["CO₂",.05740,.014499,.100618,.090391]]}
 ];
 const maxAbs=values=>Math.max(...values.map(Math.abs));
 const sum=values=>values.reduce((a,b)=>a+b,0);
 const tolerance=5e-5,epsilon=1e-12;
 function solve(index=0,component=0,factor=1){
   if(!Number.isInteger(index)||!cases[index])throw RangeError("Table 1, 4–6");
   const {table,ref,rows}=cases[index];
   if(!Number.isInteger(component)||!rows[component])throw RangeError("i");
   if(!Number.isFinite(factor)||factor<.8||factor>1.2)throw RangeError("λ ∈ [0.8, 1.2]");
   const feed=rows.map((r,i)=>r[1]*(i===component?factor:1)),total=sum(feed),z=feed.map(x=>x/total);
   const K=rows.map(r=>[r[2]/r[3],r[4]/r[3]]);
   // F is the gradient of Σ z log(D); the negative Jacobian is a weighted Gram matrix.
   function at(g,l2){
     let a=0,b=0,c=0,f=0,h=0;
     const x=[];
     for(let i=0;i<z.length;i++){
       const [k,t]=K[i],D=1+g*(k-1)+l2*(t-1);
       if(!(D>0))return null;
       const r=(k-1)/D,s=(t-1)/D;
       a+=z[i]*r*r;b+=z[i]*r*s;c+=z[i]*s*s;
       f+=z[i]*r;h+=z[i]*s;
       x.push([z[i]*k/D,z[i]/D,z[i]*t/D]);
     }
     return {a,b,c,f,h,x,beta:[g,1-g-l2,l2],norm:maxAbs([f,h])};
   }
   let r=at(1/3,1/3);
   const trace=[];
   for(let n=0;n<=80;n++){
     trace.push({n,beta:r.beta,residual:r.norm});
     if(r.norm<=epsilon)break;
     if(n===80)throw Error("RR · 80 iterations");
     const {a,b,c,f,h,beta}=r,det=a*c-b*b;
     if(!(det>1e-14*a*c))throw Error("RR · singular Jacobian");
     const dg=(c*f-b*h)/det,dl2=(a*h-b*f)/det;
     let next=null;
     for(let step=1;step>=2**-32;step/=2){
       const candidate=at(beta[0]+step*dg,beta[2]+step*dl2);
       if(candidate&&candidate.norm<r.norm){next=candidate;break}
     }
     if(!next)throw Error("RR · line search");
     r=next;
   }
   const balance=maxAbs(z.map((v,i)=>v-sum(r.beta.map((p,j)=>p*r.x[i][j]))));
   const closure=maxAbs(r.beta.map((_,j)=>1-sum(r.x.map(x=>x[j]))));
   if(!(balance<1e-10&&closure<1e-10))throw Error("RR · balance");
   const physical=r.beta.every(v=>v>=0&&v<=1);
   const comparison=factor===1&&physical?{
     delta:r.beta.map((p,i)=>p-ref[i]),match:r.beta.map((p,i)=>Math.abs(p-ref[i])<=tolerance),
     swappedMaxAbs:maxAbs([r.beta[0]-ref[0],r.beta[1]-ref[2],r.beta[2]-ref[1]]),
     // Independent check against the published equilibrium compositions, without K.
     printedBalance:maxAbs(z.map((v,i)=>v-sum(ref.map((p,j)=>p*rows[i][j+2])))),
     swappedBalance:maxAbs(z.map((v,i)=>v-sum([ref[0],ref[2],ref[1]].map((p,j)=>p*rows[i][j+2]))))
   }:null;
   return {table,component,factor,z,K,beta:r.beta,x:r.x,physical,balance,closure,trace,comparison};
 }
 const audit=()=>cases.map((_,i)=>solve(i));
 const api={cases,source,tolerance,epsilon,solve,audit};
 if(typeof module==="object"&&module.exports)module.exports=api;
 if(typeof document==="undefined")return;
 const root=document.getElementById("svr-paper");
 if(!root)return;
 const locale=["zh","en","ja","fr"].indexOf(document.documentElement.lang.slice(0,2));
 const t=s=>s.split("|")[locale]||s.split("|")[1]||s;
 const by=k=>document.getElementById("rp-"+k);
 const labels=[
   "气油水|Gas / oil / water|ガス・油・水|Gaz, pétrole, eau",
   "三元系|Ternary|三成分系|Ternaire",
   "酸性气|Sour gas|サワーガス|Gaz acide",
   "四元系|Quaternary|四成分系|Quaternaire"
 ].map(t);
 const phases=i=>i===0?["g","o","w"]:["g","ℓ₁","ℓ₂"];
 const tab=(headers,rows)=>`<div class="svr-scroll"><table><thead><tr>${headers.map(v=>"<th>"+v+"</th>").join("")}</tr></thead><tbody>${rows.map(r=>"<tr>"+r.map(v=>"<td>"+v+"</td>").join("")+"</tr>").join("")}</tbody></table></div>`;
 const all=audit();
 const pass=t("符合|Match|一致|Accord"),miss=t("超差|Outside|許容外|Écart");
 const tol=t("印刷精度|Print precision|掲載精度|Précision publiée");
 const method=t("由论文中的各相组成直接计算 K，独立复算三相摩尔分率。只验证固定 K 下的物料平衡，未复现作者的混合迭代算法或状态方程。|Independent phase split from K ratios of published compositions. Fixed-K material balance only. The hybrid algorithm and EOS are outside scope.|掲載組成比 K から三相モル分率を独立に再計算。固定 K の物質収支のみを検証。原著のハイブリッド法と状態方程式は対象外。|Recalcul indépendant des fractions de phase à partir des compositions publiées. Bilan matière à K fixes, sans algorithme hybride ni équation d’état.");
 root.innerHTML=`<h2>${t("论文复算 · 三相闪蒸|Paper replication · Three-phase flash|論文再計算 · 三相フラッシュ|Reproduction · Flash triphasique")}</h2>
 <p class="svr-note"><a href="${source.doi}" rel="noopener" target="_blank">Gao, Yin &amp; Li · Entropy 20, 452 (2018) ↗</a> · Sections 2, 4.1 · <a href="${source.license}">CC BY 4.0</a></p>
 <p>${method}</p>
 <div class="svr-row">
  <label>${t("论文算例|Paper case|例題|Exemple")}<select id="rp-case">${cases.map((item,i)=>`<option value="${i}">T${item.table} · ${labels[i]}</option>`).join("")}</select></label>
  <label>${t("扰动组分|Feed component|対象成分|Composant")}<select id="rp-comp"></select></label>
  <label>${t("进料倍率|Feed multiplier|供給倍率|Facteur d’entrée")} λ<input id="rp-factor" type="number" value="1" min="0.8" max="1.2" step="0.01" required></label>
  <button type="button" id="rp-reset" class="svr-primary">${t("恢复原例|Restore case|原例に戻す|Rétablir")}</button>
  <button type="button" id="rp-json">JSON ↓</button><button type="button" id="rp-csv">CSV ↓</button>
 </div>
 <div id="rp-status" role="status"></div><div id="rp-out"></div>
 <details id="rp-audit"><summary>${t("全部原例复算|All original cases|全例の検証|Tous les cas de référence")} · 4 × 3</summary>
 ${tab(["$","β",t("原文|Published|原著|Publié"),t("复算|Computed|計算|Calcul"),"Δ",tol],all.flatMap((s,i)=>s.beta.map((v,j)=>["T"+s.table,phases(i)[j],cases[i].ref[j].toFixed(4),v.toFixed(7),s.comparison.delta[j].toExponential(3),s.comparison.match[j]?pass:miss])))}
 <p>${t("表 1 对照图 2 正文，表 4–6 对照表 7 的 This Study 列。±0.00005 仅对应输出末位舍入，未计入输入舍入。超差保留，不推断成因。|Table 1 uses the text at Fig. 2. Tables 4–6 use Table 7, This Study. ±0.00005 reflects output rounding only. Input rounding is excluded. Discrepancies are retained without attributing a cause.|表1は図2本文、表4–6は表7の This Study 列と照合。±0.00005 は出力の丸めのみ。入力の丸めは含めず、差異の原因は特定しない。|Tableau 1 comparé au texte de la fig. 2, tableaux 4–6 à la colonne This Study du tableau 7. ±0,00005 couvre seulement l’arrondi des sorties. Les écarts restent visibles sans en déduire la cause.")}</p></details>
 <details><summary>${t("控制方程与溯源|Equations and provenance|方程式と出典|Équations et source")}</summary>
 <p>${source.citation} <a href="${source.doi}">DOI 10.3390/e20060452</a> · ${t("表 1、4–7 录入与改排|Tables 1, 4–7 transcribed and adapted|表1、4–7 転記・再構成|Tableaux 1, 4–7 transcrits et adaptés")} · CC BY 4.0</p>
 <p>${t("各量无量纲。进料中仅所选分量乘 λ 后整体归一化。以中间相为基准，利用阻尼牛顿法使两个残差的最大绝对值降至 10⁻¹²。|Dimensionless fractions. Scale only the selected feed component by λ and renormalize. The middle phase is the reference. Damped Newton iteration to a maximum residual of 10⁻¹².|無次元分率。選択成分だけを λ 倍し正規化。中央相を基準とし、減衰ニュートン法で最大残差を 10⁻¹² 以下にする。|Fractions sans dimension. Multiplier le composant choisi par λ puis normaliser. Phase centrale de référence. Newton amorti jusqu’à un résidu maximal de 10⁻¹².")}</p>
 <p>β⁰ = (⅓, ⅓, ⅓) · Kᵢⱼ = xᵢⱼ / xᵢ₂ · Dᵢ = 1 + β₁(Kᵢ₁−1) + β₃(Kᵢ₃−1) &gt; 0</p>
 <p>Fⱼ = Σᵢ zᵢ(Kᵢⱼ−1)/Dᵢ = 0, j ∈ {1, 3} · β₂ = 1 − β₁ − β₃</p>
 </details>`;
 const published=t("原文|Published|原著|Publié"),calc=t("复算|Computed|計算|Calcul");
 let current;
 function reset(){
   const i=+by("case").value;
   by("comp").innerHTML=cases[i].rows.map((r,j)=>`<option value="${j}">${r[0]}</option>`).join("");
   by("factor").value="1";render();
 }
 function render(){
   current=null;by("json").disabled=by("csv").disabled=true;by("out").replaceChildren();
   const i=+by("case").value;
   let s;
   try{s=solve(i,+by("comp").value,by("factor").valueAsNumber)}
   catch(e){by("status").textContent=e.message;return}
   const c=s.comparison,rows=cases[i].rows,ref=cases[i].ref;
   const status=!s.physical?t("代数根超出三相物理域。禁止用作相比例，需重新判断相态。|Algebraic root outside the physical simplex. Reassess phase count. Do not use as phase fractions.|代数解が物理領域外。相数の再判定が必要。相分率に使用不可。|Racine hors du domaine physique. Réévaluer le nombre de phases avant toute interprétation."):
     !c?t("进料已改变，暂停原文误差判定。|Modified feed. Published comparison paused.|供給組成を変更。照合を停止。|Composition modifiée. Comparaison suspendue."):
     `${i===0?"Fig. 2 · 13.8 MPa · 93.3 °C":"Table 7 · This Study"} · ${tol} ±0.00005 · ${pass} ${c.match.filter(Boolean).length} / 3`;
   by("status").textContent=status;
   by("status").classList.toggle("rp-flag",!s.physical||!!c&&!c.match.every(Boolean));
   const head=["β",calc,published,"Δ",tol];
   const display=phases(i).map((name,j)=>[name,s.beta[j].toFixed(7),c?ref[j].toFixed(4):"—",c?c.delta[j].toExponential(3):"—",c?c.match[j]?pass:miss:"—"]);
   const diag=i===1&&c?`<p class="svr-panel">${t("直接将表 7 分率代入表 4，最大组分衡算差为|Combining Table 7 fractions and Table 4 compositions gives a maximum component imbalance of|表7の分率と表4による最大成分収支差|Écart de bilan maximal entre les tableaux 7 et 4")} ${c.printedBalance.toExponential(4)} · ${t("仅交换两液相分率后|After swapping the two liquid fractions only|液相分率の交換後|Après permutation des fractions liquides")} ${c.swappedBalance.toExponential(4)}. ${t("差异仍在，原始标签保持不变。|The mismatch persists. Printed labels are retained.|差が残るため、原著表記を保持。|L’écart subsiste. Étiquettes publiées conservées.")}</p>`:"";
   by("out").innerHTML=`${s.physical?`<div class="rp-bar">${s.beta.map((v,j)=>`<span title="${display[j][0]} · ${(100*v).toFixed(3)}%" style="width:${v*100}%"></span>`).join("")}</div>`:""}
   ${tab(head,display)}${diag}
   <p class="svr-note">max |F| = ${s.trace.at(-1).residual.toExponential(2)} · max |z − Σβx| = ${s.balance.toExponential(2)} · max |1 − Σx| = ${s.closure.toExponential(2)}</p>
   <details><summary>${t("原表组成、扰动与求解轨迹|Input tables, perturbation and iterations|入力組成と計算過程|Compositions, perturbation et itérations")}</summary>
   ${tab(["i","z","z(λ)",...phases(i).map(k=>"x · "+k)],rows.map((r,j)=>[r[0],r[1],s.z[j].toFixed(6),...r.slice(2)]))}
   ${tab(["n",...phases(i).map(k=>"β · "+k),"max |F|"],s.trace.map(step=>[step.n,...step.beta.map(v=>v.toFixed(7)),step.residual.toExponential(3)]))}</details>`;
   current={source,tolerance,epsilon,cases,baseline:all,active:s};by("json").disabled=by("csv").disabled=false;
 }
 function save(csv){
   if(!current)return;
   const s=current.active,c=s.comparison;
   const sheet=[["doi","table","component_index_zero_based","feed_multiplier","phase","algebraic_root","physical","published","delta","tolerance","match","max_abs_F","balance_error"],
     ...s.beta.map((v,j)=>[source.doi,s.table,s.component,s.factor,(s.table===1?source.table1Order:source.order)[j],v,s.physical,c?cases.find(r=>r.table===s.table).ref[j]:null,c?.delta[j],tolerance,c?.match[j],s.trace.at(-1).residual,s.balance])];
   const data=csv?sheet.map(r=>r.join(",")).join("\r\n"):JSON.stringify(current,null,2);
   const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([data],{type:csv?"text/csv;charset=utf-8":"application/json"}));
   a.download="Subtervium-Gao-2018-T"+s.table+(csv?".csv":".json");a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2500);
 }
 by("case").onchange=by("reset").onclick=reset;
 by("comp").onchange=by("factor").oninput=render;
 by("json").onclick=()=>save(false);by("csv").onclick=()=>save(true);
 reset();
})();

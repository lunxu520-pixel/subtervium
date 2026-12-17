"use strict";
globalThis.ScenarioComparison = function({spec,check,history,store,U,t,name,fmt}){
  const get=id=>document.getElementById(id);
  const labels=[t("基准方案","Baseline case"),t("候选方案","Candidate case"),t("当前自定义方案","Current case")];
  const area=get("wb-comparison"), key="comparison:"+spec.id;
  let latest, valid, field, slots=[null,null];
  function snapshot(v){
    const inputs=Object.fromEntries(spec.inputs.map(([k])=>[k,v[k]]));
    return {inputs,outputs:check(inputs)};
  }
  const saved=history(key,[]);
  if(Array.isArray(saved))saved.slice(0,2).forEach((v,i)=>{if(v)try{slots[i]=snapshot(v)}catch{/* Old model range or incompatible case. */}});
  const actions=area.querySelector(".wb-pin");
  function button(label,click){
    const btn=document.createElement("button");btn.type="button";btn.textContent=label;btn.onclick=click;actions.append(btn);return btn;
  }
  function persist(){store(key,slots.map(s=>s?.inputs??null));render();area.dispatchEvent(new Event("caseschange"));}
  const pins=labels.slice(0,2).map((label,i)=>button(label+" ← "+t("当前","Current"),()=>{if(valid){slots[i]=snapshot(latest);persist();}}));
  const restore=labels.slice(0,2).map((label,i)=>button(t("载入","Load")+" · "+label,()=>{
    if(slots[i])area.dispatchEvent(new CustomEvent("restorecase",{detail:slots[i].inputs}));
  }));
  const download=button(t("导出对比 CSV","Export comparison CSV"),()=>{
    const rows=Array.from(get("wb-differences").querySelectorAll("tr"),tr=>Array.from(tr.cells,cell=>cell.dataset.value??cell.textContent));
    const csv=rows.map(row=>row.map(v=>'"'+v.replaceAll('"','""')+'"').join(",")).join("\r\n");
    const a=document.createElement("a");
    a.href=URL.createObjectURL(new Blob(["\ufeff",csv],{type:"text/csv;charset=utf-8"}));
    a.download=spec.id+"-comparison-"+(field?"field":"si")+".csv";a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),1500);
  });
  const clear=button(t("清除对照","Clear comparison"),()=>{slots=[null,null];persist();});
  function render(){
    pins.forEach(b=>b.disabled=!valid);
    restore.forEach((b,i)=>b.hidden=!slots[i]);
    download.hidden=!slots.some(Boolean);clear.disabled=download.hidden;
    const target=get("wb-differences");target.replaceChildren();
    if(!slots.some(Boolean)){target.textContent=t("固定当前工况后，可修改输入并比较结果。","Pin a case, then edit the inputs to compare results.");return;}
    const records=[...slots,valid?{inputs:latest,outputs:valid}:null];
    const rows=[[t("参数 / 指标","Parameter / metric"),...labels,"Δ "+labels[1]+" − "+labels[0],"Δ "+labels[2]+" − "+labels[0]]];
    const numeric=new Map();
    for(const [section,items] of [["inputs",spec.inputs],["outputs",spec.outputs]]){
      for(const item of items){
        const [k,,,unit]=item, vals=records.map(r=>r?.[section][k]);
        if(section==="inputs" && new Set(vals.filter(Number.isFinite)).size<=1)continue;
        const display=v=>U.display(v,unit,field);
        const shown=vals.map(v=>Number.isFinite(v)?display(v):null);
        const deltas=shown.slice(1).map(v=>v!==null&&shown[0]!==null?v-shown[0]:null);
        const numbers=[...shown,...deltas];
        numeric.set(rows.length,numbers);
        rows.push([name(item)+" "+U.label(unit,field),...numbers.map(v=>v===null?"—":fmt(v))]);
      }
    }
    if(spec.explain){
      const notes=records.map(r=>{if(!r)return "—";const text=spec.explain(r.inputs,r.outputs);return Array.isArray(text)?t(...text):text||"—";});
      rows.push([t("工程解释","Engineering interpretation"),...notes,"—","—"]);
    }
    const risks=records.map(r=>r&&PetroWorkbench.RiskIndicator(spec.id,r.outputs,t));
    if(risks.some(Boolean))rows.push([t("模型阈值","Model threshold"),...risks.map(r=>r?.text||"—"),"—","—"]);
    const table=PetroWorkbench.ResultTable(rows);
    for(const [row,numbers] of numeric){
      numbers.forEach((v,i)=>table.rows[row].cells[i+1].dataset.value=v===null?"":String(Number(v.toPrecision(14))));
    }
    target.append(table);
  }
  return {update(v,r,f){latest=v;valid=r;field=f;render();}, slots:()=>slots.map((slot,i)=>slot&&{...slot,label:labels[i]}).filter(Boolean),currentLabel:labels[2]};
};

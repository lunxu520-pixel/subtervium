"use strict";
globalThis.PetroWorkbench = (() => {
  const node=(tag,value)=>Object.assign(document.createElement(tag),{textContent:value});
  function MetricCard(name,value){
    const card=document.createElement("div");card.append(node("small",name),node("strong",value));return card;
  }
  function UnitInput(control,hint,unit){
    control.required=true;hint.id=control.id+"-hint";
    control.setAttribute("aria-describedby",hint.id);control.title=hint.textContent+" "+unit;
  }
  function SimulationStatus(output,ok,t){
    output.textContent=ok?t("计算完成","Computed"):t("输入需修正","Check inputs");
    output.dataset.state=ok?"ok":"error";
  }
  function RiskIndicator(id,values,t){
    if(!values)return null;
    if(id==="miner-fatigue")return {warning:values.damage>=1,text:values.damage>=1?t("累计损伤已达到或超过 1","Cumulative damage at or above 1"):t("累计损伤低于 1","Cumulative damage below 1")};
    if(["hydrate-margin","wax-margin","pipeline-stability","pressure-balance"].includes(id))return {
      warning:values.margin<=0,text:values.margin<=0?t("模型裕量小于或等于零","Model margin at or below zero"):t("模型裕量为正","Positive model margin")
    };
    return null;
  }
  function ResultTable(rows){
    const table=document.createElement("table");
    for(const [r,row] of rows.entries()){
      const tr=(r?table.tBodies[0]||table.createTBody():table.createTHead()).insertRow();
      for(const [i,val] of row.entries()){
        const cell=node(!r||!i?"th":"td",val);
        if(!r)cell.scope="col";else if(!i)cell.scope="row";tr.append(cell);
      }
    }
    return table;
  }
  // Use the model's own outputs for the final value. Inputs here are in canonical units.
  function FormulaPanel(id,v,result,fmt){
    const box=document.getElementById("wb-steps");
    const equations={
      "core-porosity":()=>`Vp = ${v.bulk} − ${v.grain} = ${fmt(result.pv)} cm³\nφ = 100 × ${fmt(result.pv)} / ${v.bulk} = ${fmt(result.phi)} %`,
      "linear-darcy":()=>`k = ${v.k} × 9.869233 × 10⁻¹⁶ m²\nQ = k × ${v.a} × ${v.dp} × 10⁶ × 86400 / (${v.mu} × 10⁻³ × ${v.length}) = ${fmt(result.q)} m³/d`,
      "oil-in-place":()=>`N = ${v.a} × 10⁶ × ${v.h} × (${v.phi}/100) × (1 − ${v.sw}/100) / ${v.bo} = ${fmt(result.n)} m³`,
      "equivalent-density":()=>`ECD = ${v.rho} + ${v.dp} × 10⁶ / (9.80665 × ${v.z}) = ${fmt(result.ecd)} kg/m³`,
      "linear-ipr":()=>`q = ${v.j} × (${v.pr} − ${v.pw}) = ${fmt(result.q)} m³/d`,
      "subsea-temperature":()=>`T = ${v.sea} + (${v.tin} − ${v.sea}) × exp[−${v.u}π × ${v.d} × ${v.l} × 1000 / (${v.m} × ${v.cp})] = ${fmt(result.out)} °C`,
      "wax-margin":()=>`ΔT = ${v.t} − (${v.wat}) = ${fmt(result.margin)} Δ°C`,
      "miner-fatigue":()=>`D = ${v.n1}/${v.N1} + ${v.n2}/${v.N2} = ${fmt(result.damage)}`
    };
    box.hidden=!result||!equations[id];
    box.querySelector("code").textContent=box.hidden?"":equations[id]();
  }
  return {MetricCard,UnitInput,SimulationStatus,RiskIndicator,ResultTable,FormulaPanel};
})();

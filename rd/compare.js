"use strict";
(function(){
 const en=!document.documentElement.lang.startsWith("zh"),t=(a,b)=>en?b:a,r=JSON.parse(document.querySelector("#rd-records").textContent);
 const root=document.querySelector("#rd-compare"),table=document.createElement("table"),wrap=document.createElement("div");
 const cols=t(["项目","区域","水深 m","平台","开发方式","流体","地质","钻完井","水下系统","流动保障","技术特点","来源"],["Project","Region","Depth m","Host","Concept","Fluid","Geology","Wells","Subsea","Flow assurance","Engineering","Source"]);
 const selects=[0,r.length-1].map((idx,i)=>{
  const el=document.createElement("select");el.setAttribute("aria-label","Project "+(i+1));r.forEach((a,j)=>el.add(new Option(a[0],j)));el.value=idx;el.onchange=render;root.append(el);return el
 });
 wrap.className="rd-scroll";wrap.append(table);root.append(wrap);
 function render(){
  table.replaceChildren();cols.forEach((label,i)=>{
   const row=table.insertRow(),th=document.createElement("th");th.scope="row";th.textContent=label;row.append(th);
   for(const s of selects){
    const rec=r[+s.value],cell=row.insertCell();
    if(i===11){const link=document.createElement("a");link.textContent=rec[i]+" ↗";link.href=rec[i+1];cell.append(link)}else cell.textContent=rec[i];
   }
  })
 }
 render()
})();


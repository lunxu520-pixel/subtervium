globalThis.Phase3Scenes=function(id,el,v,row,r,dataset){
const {label,t,fmt,esc}=Phase3Learn;
if(!["structures","subsurface","lifecycle"].includes(id))return;
if(dataset!==0||(id==="subsurface"&&v.mode!==0)){el.replaceChildren();return;}
const text=(x,y,val)=>`<text x="${x}" y="${y}" fill="#204741" font-size="14">${esc(val)}</text>`,wrap=(title,shape)=>`<h3>${esc(title)}</h3><svg role="img" aria-label="${esc(title)}" viewBox="0 0 600 175" style="display:block;width:100%">${shape}</svg>`;
if(id==="structures"){
const wave=r.metrics[0][1],omega=2*Math.PI/v.T,amp=20,phase=omega*row.t,points=Array.from({length:101},(_,j)=>{const x=13+5.7*j,y=48-amp*Math.cos(2*Math.PI*(1.4*j/100)-phase);return [x,y];});
const d=points.map(([x,y],j)=>(j?"L":"M")+x.toFixed(1)+" "+y.toFixed(1)).join(" ");
const max=Math.max(1e-6,...r.rows.map(o=>Math.abs(o.deflect))),sag=22*row.deflect/max,span=Array.from({length:31},(_,j)=>{const f=j/30;return (55+470*f).toFixed(1)+","+(123+sag*(16/5)*f*(1-2*f*f+f**3)).toFixed(1);}).join(" ");
el.innerHTML=wrap(t("波面与管跨准静态响应","Wave surface and quasistatic span response"),`<path d="${d} L583 88H13Z" fill="#d9ecec"/><path d="${d}" fill="none" stroke="#26897e" stroke-width="3"/>${text(15,18,"λ = "+fmt(wave)+" m · t = "+fmt(row.t)+" s")}<path d="M44 133l11-11 11 11z M514 133l11-11 11 11z" fill="#58746b"/><polyline points="${span}" fill="none" stroke="#b35b2a" stroke-width="4"/>${text(15,167,t("跨中位移（图中放大）","Midspan displacement (exaggerated)")+" = "+fmt(row.deflect)+" mm")}`);}
if(id==="subsurface"){const max=Math.max(1,r.rows.at(-1).radius),px=68*row.radius/max;el.innerHTML=wrap(t("封存羽流平面投影","Plan view of the storage plume"),`<circle cx="88" cy="84" r="68" stroke="#689388" stroke-dasharray="5 4" fill="#f1f7f2"/><circle cx="88" cy="84" r="${px}" fill="#6eaa97" opacity=".7"/><circle cx="88" cy="84" r="4" fill="#1a473e"/>${text(183,55,t("均质圆盘等效半径","Equivalent homogeneous disk radius"))}${text(183,83,fmt(row.radius)+" m · "+fmt(row.day)+" d")}${text(183,115,t("可动 CO₂","Mobile CO₂")+"   "+fmt(row.mobile)+" t")}${text(183,143,t("残余 / 溶解","Residual / dissolved")+"   "+fmt(row.residual)+" / "+fmt(row.dissolved)+" t")}`);}
if(id==="lifecycle"){const items=[[t("井组产液","Wells"),fmt(row.liquid)+" m³/d"],[t("主机交付","Host"),fmt(row.handled)+" m³/d"],[t("用电功率","Power"),fmt(row.power)+" kW"],["NPV",fmt(row.npv)+" M USD"]];el.innerHTML="<h3>"+t("本期模块交接量","Coupled values at the cursor")+"</h3><div class='stats'>"+items.map(([k,n])=>`<div><small>${esc(k)}</small><strong>${esc(n)}</strong></div>`).join("")+"</div>";}
};

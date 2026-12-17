"use strict";
globalThis.Phase3Learn=(()=>{
  const en=typeof document!=="undefined"&&!document.documentElement.lang.startsWith("zh");
  const t=(zh,eng)=>en?eng:zh;
  const label=pair=>Array.isArray(pair)?pair[en?1:0]:pair;
  function finite(x,lo,hi,name="input"){
    if(!Number.isFinite(x)||x<lo||x>hi)throw new RangeError(name+" ∉ ["+lo+", "+hi+"]");return x;
  }
  function integer(x,lo,hi,name="integer"){finite(x,lo,hi,name);if(!Number.isInteger(x))throw new RangeError(name+" ∉ ℤ");return x;}
  function random(seed){
    integer(seed,0,2147483647,"seed");let s=seed;
    const u=()=>{s=(s+0x6D2B79F5)>>>0;let v=Math.imul(s^(s>>>15),s|1);v^=v+Math.imul(v^(v>>>7),v|61);return ((v^(v>>>14))>>>0)/4294967296;};
    return {u,normal:()=>Math.sqrt(-2*Math.log(Math.max(1e-14,u())))*Math.cos(2*Math.PI*u())};
  }
  function quantile(v,p){if(!v.length)throw Error("Empty sample");const a=[...v].sort((x,y)=>x-y),x=(a.length-1)*p,k=Math.floor(x);return a[k]+(x-k)*(a[Math.min(k+1,a.length-1)]-a[k]);}
  const avg=a=>a.reduce((s,x)=>s+x,0)/a.length;
  const fmt=x=>Number.isFinite(x)?String(Number(x.toPrecision(5))):"—";
  const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
  function number(id,title,v,min,max,step="any"){return '<label>'+esc(label(title))+' <input id="'+id+'" type="number" value="'+v+'" min="'+min+'" max="'+max+'" step="'+step+'"></label>';}
  function select(id,title,options){return '<label>'+esc(label(title))+' <select id="'+id+'">'+options.map(([k,n])=>'<option value="'+esc(k)+'">'+esc(label(n))+'</option>').join("")+'</select></label>';}
  function table(head,rows){return '<div style="overflow:auto"><table><thead><tr>'+head.map(x=>'<th>'+esc(x)+'</th>').join("")+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(x=>'<td>'+esc(x)+'</td>').join("")+'</tr>').join("")+'</tbody></table></div>';}
  function download(name,data,type="text/plain;charset=utf-8"){
    const url=URL.createObjectURL(new Blob([data],{type})),a=document.createElement("a");a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  const csv=rows=>"\uFEFF"+rows.map(r=>r.map(x=>'"'+String(x??"").replaceAll('"','""')+'"').join(",")).join("\r\n");
  const by=id=>document.getElementById(id);
  function val(id){const input=by(id);if(input.value.trim()===""||!input.checkValidity())throw Error(t("请检查参数：","Check input ")+input.parentElement.textContent.trim());return Number(input.value);}
  function plot(container,series,xTitle,yTitle){
    if(globalThis.ScientificChart && container?.classList) return ScientificChart(container,series,xTitle,yTitle);
    const lines=series.map((s,i)=>({...s,color:["#136f60","#c05b27","#4469a2","#884069","#718200"][i%5],p:s.p.filter(p=>p.every(Number.isFinite))})).filter(s=>s.p.length);
    if(!lines.length){container.textContent="—";return;}
    const point=lines.flatMap(s=>s.p),xx=point.map(p=>p[0]),yy=point.map(p=>p[1]);
    let xmin=Math.min(...xx),xmax=Math.max(...xx),ymin=Math.min(...yy),ymax=Math.max(...yy);if(xmin===xmax)xmax=xmin+1;if(ymin===ymax)ymax=ymin+1;
    const x=a=>65+(a-xmin)/(xmax-xmin)*481,y=b=>137-(b-ymin)/(ymax-ymin)*108;
    const grid=[0,.5,1].map(f=>{const b=ymin+f*(ymax-ymin);return '<path d="M65 '+y(b)+'h481" stroke="#d6dfd9"/><text x="61" y="'+(y(b)+3)+'" text-anchor="end">'+fmt(b)+'</text>';}).join("");
    const traces=lines.map(s=>'<g stroke="'+s.color+'">'+(s.dots?s.p.map(([a,b])=>'<circle cx="'+x(a)+'" cy="'+y(b)+'" r="2.8" fill="'+s.color+'"/>').join(""):'<polyline fill="none" stroke-width="2" points="'+s.p.map(([a,b])=>x(a).toFixed(2)+","+y(b).toFixed(2)).join(" ")+'"/>')+'</g>').join("");
    container.innerHTML='<svg style="width:100%;min-width:0;display:block;font:12px system-ui" viewBox="0 0 570 177" role="img" aria-label="'+esc(yTitle)+'"><text x="10" y="17">'+esc(yTitle)+'</text>'+grid+traces+'<text x="65" y="153">'+fmt(xmin)+'</text><text x="546" text-anchor="end" y="153">'+fmt(xmax)+'</text><text x="300" y="171" text-anchor="middle">'+esc(xTitle)+'</text></svg><div>'+lines.map(s=>'<span style="margin-inline-end:1em;color:'+s.color+'">● '+esc(s.name)+'</span>').join("")+'</div>';
  }
  return {en,t,label,finite,integer,random,quantile,avg,fmt,esc,number,select,table,download,csv,by,val,plot};
})();
if(typeof module!=="undefined")module.exports=Phase3Learn;

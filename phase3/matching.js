"use strict";
globalThis.Phase3Matching=(()=>{
  const L=globalThis.Phase3Learn||(typeof require==="function"&&require("./learning-common.js"));
  const axes=["oil","pressure","water"],bounds=[[.5,700],[100,200000],[300,1e7]];
  const nominal={j:50,c:12000,sweep:80000,pi:23,pwf:12};
  const keys=["j","c","sweep"];
  function predict(day,p){
    L.finite(day,0,10000);for(let k=0;k<keys.length;k++)L.finite(p[keys[k]],...bounds[k]);L.finite(p.pi,.1,150);L.finite(p.pwf,0,p.pi);
    if(p.pi<=p.pwf)throw Error(L.t("初压须高于流压。","Initial pressure must exceed flowing pressure."));
    const head=(p.pi-p.pwf)*Math.exp(-p.j*day/p.c),ql=p.j*head,total=p.c*(p.pi-p.pwf)*(-Math.expm1(-p.j*day/p.c));
    const oilFraction=.90*Math.exp(-total/p.sweep);
    return {day,oil:ql*oilFraction,pressure:p.pwf+head,water:100*(1-oilFraction),cumOil:.9*p.sweep*(-Math.expm1(-total/p.sweep))};
  }
  function data(seed=37){const rng=L.random(seed),p={...nominal,j:85,c:16000,sweep:120000};return Array.from({length:16},(_,i)=>{const z=predict(10*i,p);return {day:z.day,oil:Math.max(0,z.oil+5*rng.normal()),pressure:z.pressure+.035*rng.normal(),water:Math.max(0,Math.min(100,z.water+.45*rng.normal()))};});}
  function parse(text){if(typeof text!=="string"||text.length>60000)throw Error(L.t("文件限 60 KB。","CSV limit is 60 KB."));const lines=text.replace(/^\uFEFF/,"").trim().split(/\r?\n/);const raw=lines.shift()?.toLowerCase().split(",").map(x=>x.trim());
    if(!raw||!raw.includes("day")||!axes.some(k=>raw.includes(k))||new Set(raw).size!==raw.length||raw.some(k=>!["day",...axes].includes(k)))throw Error(L.t("首行需含 day 和 oil、pressure、water 中至少一列。","Header requires day and at least one of oil, pressure, water."));
    L.integer(lines.length,3,120,"rows");const rows=lines.map((line,i)=>{const cells=line.split(",");if(cells.length!==raw.length)throw Error("CSV #"+(i+2));const r={};raw.forEach((name,k)=>{if(cells[k].trim()!=="")r[name]=L.finite(Number(cells[k]),0,({day:10000,oil:1e6,pressure:150,water:100})[name],name);});if(!Number.isFinite(r.day)||!axes.some(k=>Number.isFinite(r[k])))throw Error("CSV #"+(i+2));return r;}).sort((a,b)=>a.day-b.day);
    if(rows.some((r,i)=>i&&r.day===rows[i-1].day))throw Error(L.t("日期重复。","Duplicate observation day."));return rows;
  }
  function fit(rows,start,weights=[10,.1,1]){
    L.integer(rows.length,3,120);weights.forEach(x=>L.finite(x,.00001,1e6));predict(0,start);
    const errors=p=>{let sse=0,count=0;for(const r of rows){const z=predict(r.day,p);axes.forEach((k,i)=>{if(Number.isFinite(r[k])){sse+=((z[k]-r[k])/weights[i])**2;count++;}});}if(count<3)throw Error("Need three observations");return sse/count;};
    // Independent one-dimensional pattern searches in log parameters preserve positivity.
    const p={...start};let score=errors(p),step=.55;
    for(let it=0;it<180&&step>1e-6;it++){
      let improved=false;keys.forEach((key,i)=>{const base=p[key];let best=base;for(const sign of [-1,1]){
        p[key]=Math.max(bounds[i][0],Math.min(bounds[i][1],base*Math.exp(sign*step)));const loss=errors(p);
        if(loss<score-1e-12){score=loss;best=p[key];improved=true;}
      }p[key]=best;});if(!improved)step*=.5;
    }
    const res=rows.map(r=>{const z=predict(r.day,p);return Object.fromEntries(["day",...axes].map(k=>[k,k==="day"?r.day:Number.isFinite(r[k])?r[k]-z[k]:null]));});
    const metrics=Object.fromEntries(axes.map(k=>{const a=res.map(r=>r[k]).filter(Number.isFinite);return [k,a.length?{rmse:Math.sqrt(L.avg(a.map(x=>x*x))),bias:L.avg(a)}:null];}));
    const sensitivity=keys.map((k,i)=>{const q={...p,[k]:Math.min(bounds[i][1],p[k]*1.05)};if(q[k]===p[k])q[k]=p[k]*.95;return errors(q)-score;});
    return {p,score,initialScore:errors(start),res,metrics,sensitivity};
  }
  function geology(seed,spread,mean=100){
    const g=L.random(seed);L.finite(spread,0,1.5);L.finite(mean,.01,1e5);
    const waves=Array.from({length:8},()=>[g.u()*2*Math.PI,(.3+g.u())*2,2*Math.PI*g.u(),g.normal()]);
    const log=Array.from({length:144},(_,idx)=>waves.reduce((s,[a,k,b,w])=>s+w*Math.cos(k*(idx%12*Math.cos(a)+Math.floor(idx/12)*Math.sin(a))+b),0));
    const m=L.avg(log),std=Math.sqrt(L.avg(log.map(x=>(x-m)**2)))||1;const vals=log.map(x=>Math.exp((x-m)/std*spread));const a=L.avg(vals);return vals.map(x=>mean*x/a);
  }
  function forecast(p,{seed,n,spread,horizon,ct,phi,area}){
    L.integer(n,10,400);L.finite(spread,0,.6);L.finite(horizon,1,5000);L.finite(ct,.0001,.05);L.finite(phi,.05,.45);L.finite(area,.01,300);
    const rng=L.random(seed),cases=[],go=(k,x)=>Math.max(bounds[k][0],Math.min(bounds[k][1],x));
    // Unknown future connected thickness and effective transmissibility are scenario draws, not a posterior.
    for(let i=0;i<n;i++){
      const fields=geology(Math.floor(rng.u()*2147483647),spread);
      const rowK=Array.from({length:12},(_,j)=>12/fields.slice(j*12,j*12+12).reduce((s,k)=>s+1/k,0));const effective=L.avg(rowK);
      const q={...p,j:go(0,p.j*effective/100*Math.exp(spread*rng.normal())),c:go(1,p.c*Math.exp(spread*rng.normal())),sweep:go(2,p.sweep*Math.exp(spread*rng.normal()))};
      const pv=q.c/ct,withdrawal=q.c*(q.pi-q.pwf),ultimate=.9*q.sweep*(-Math.expm1(-withdrawal/q.sweep));cases.push({p:q,field:fields,ultimate:Math.min(.9*pv,ultimate),ooip:.9*pv,thickness:pv/(area*1e6*phi),future:predict(horizon,q)});
    }
    const quant=a=>[.9,.5,.1].map(q=>L.quantile(a,q));return {cases,ultimate:quant(cases.map(q=>q.ultimate)),volume:quant(cases.map(q=>q.ooip)),rate:quant(cases.map(q=>q.future.oil)),cumulative:quant(cases.map(q=>q.future.cumOil))};
  }
  return {axes,keys,bounds,nominal,predict,data,parse,fit,forecast,geology};
})();if(typeof module!=="undefined")module.exports=Phase3Matching;

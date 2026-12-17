"use strict";
(()=>{
 const G=GeoLab,{sum,check}=Eng;
 // Pass the concentration deficit through the same implicit upwind stencil.
 // cr=lambda=0 leaves only φ Cw storage and Cw flux. Cw divides out exactly.
 function circulate(v,n,m,stage){
   const dt=v.years*365.25/m,volume=v.phi*v.L*v.H*v.h;
   const tracer={...v,Tin:0,Ti:1,cr:0,lambda:0};
   let old=Array(n*n).fill(1),input=0,output=0,error=0;
   const fields=[],rows=[];
   const state=G.thm(v,n,m,stage===0,(i,s)=>G.progress?.(stage,i,s),(j,f)=>{
     let c=0;
     if(j){
       const next=G.transport(tracer,f,old,dt);
       old=next.temp;c=v.cin*(1-next.Tout);
       check(old.every(x=>x>=-1e-7&&x<=1+1e-7),"CO₂ · 0 ≤ C ≤ Cin");
       input+=v.cin*f.Qin*dt/1000;output+=c*f.Qout*dt/1000;
     }
     const cells=old.map(x=>v.cin*(1-x)),mass=volume*sum(cells)/cells.length/1000;
     error=Math.max(error,Math.abs(input-output-mass)/Math.max(input,1e-12));
     if(stage===0)fields.push(cells);
     rows.push([j*dt/365.25,c,input,output,mass,input-output-mass]);
   });
   rows.forEach((r,j)=>r.push(...state.rows[j].slice(1,5)));
   return {state,fields,rows,error,last:rows.at(-1)};
 }
 G.circulate=circulate;
 G.add("carbon","地热与溶解 CO₂|Geothermal & dissolved CO₂|地熱と溶存 CO₂|Géothermie et CO₂ dissous",[
   ["cin",4,.1,15,"kg/m³","入口过量溶解 CO₂|Inlet excess CO₂|流入過剰 CO₂|Excès de CO₂ injecté"],
   ...G.models.thm.fields
 ],G.models.thm.formula+"\nφ ∂c/∂t + ∇·(vc)=0, c₀=0, cw=Cin\nM=Σ φ cᵢ Vᵢ, ΔM=Δt(Qin Cin−Qout Cout)",
 G.models.thm.scope.split("|").map((s,i)=>s+" "+[
 "CO₂ 作为已溶解的保守示踪剂，初始增量为零，西进东出，孔隙度固定。共用每步面通量，仅单向传递。忽略弥散、反应、浮力及溶解度限制，网格会引入数值扩散。库存不代表永久封存。",
 "Excess dissolved CO₂ is a passive tracer, initially zero. West to east, fixed porosity, shared face fluxes. No dispersion, chemistry, buoyancy or solubility limits. Numerical diffusion. Inventory is not permanent storage.",
 "溶存 CO₂ は初期増分ゼロの受動トレーサー。西から東へ同じ面流量を使用。孔隙率固定。分散・浮力・反応・溶解度制限なし。数値拡散あり。永久貯留の評価外。",
 "Traceur dissous passif, excès initial nul. Ouest vers est, mêmes flux, porosité fixe. Sans dispersion, flottabilité, réaction ni limite de solubilité. Diffusion numérique. Stock temporaire uniquement."
 ][i]).join("|"),G.models.thm.ref,v=>{
   const {n,m}=v,a=circulate(v,n,m,0),b=circulate(v,2*n,m,1),d=circulate(v,n,2*m,2);
   const maps=[["CO₂","kg/m³"],["T","°C"],["p","MPa"],["tr ε","µε"],["σxx","MPa"],["k","mD"]].map(([name,u],i)=>{
     const frames=i?a.state.frames.map(f=>f[i-1]):a.fields;
     const flat=frames.flat();
     return G.map(name,u,n,n,frames.at(-1),[v.L,v.H,"m","m"],{frames,range:i?[Math.min(...flat),Math.max(...flat)]:[0,v.cin]});
   });
   return {notice:"教学模拟 · CO₂ 是已溶解的被动示踪剂，库存不能作为永久封存量。图层跟随时间，指标显示末期或累计值。|Dissolved tracer only. Inventory does not imply permanent storage. Maps follow time, metrics summarize the run.|溶存トレーサーのみ。永久貯留量ではありません。分布は選択時刻、指標は最終値か累積値。|Traceur dissous, stock temporaire uniquement. Cartes instantanées, mesures finales ou cumulées.",maps,metrics:[["储层增量|Inventory|貯留増分|Stock",a.last[4],"t"],["CO₂ out",a.last[1],"kg/m³"],["累计采出|Produced|累計生産|Production cumulée",a.last[3],"t"],["T out",a.last[6],"°C"],["取热|Heat|採熱|Chaleur",a.last[9],"GWh"]],
     checks:[["max abs ΔM / Min",a.error],["ΔE / E₀",a.state.energy],["ΔM · 2N",b.last[4]-a.last[4],"t"],["ΔM · 2M",d.last[4]-a.last[4],"t"],["ΔT · 2N",b.last[6]-a.last[6],"Δ°C"],["ΔT · 2M",d.last[6]-a.last[6],"Δ°C"]],
     tables:[G.table("碳收支与取热|Mass balance and heat|物質収支と熱|Bilan et chaleur",["t@yr","C out@kg/m³","In@t","Out@t","Inventory@t","ΔM@t","T out@°C","Q@m³/d","P@MW","E@GWh"],a.rows,[[0,2,3,4],[0,1],[0,6]]),
       G.table("出口响应|Outlet response|流出応答|Réponse en sortie",["t@yr","C/Cin","(T₀−T)/(T₀−Tin)"],a.rows.map(r=>[r[0],r[1]/v.cin,(v.Ti-r[6])/(v.Ti-v.Tin)]),[[0,1,2]])]};
 },["rd-thm","rd-verify"]);
})();

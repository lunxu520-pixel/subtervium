"use strict";
(()=>{
 const G=GeoLab,{arr,check}=Eng;
 // Two conducting paths under the same end-pressure difference. Their flows
 // split in proportion to kA. Temperature at the producer is enthalpy mixed.
 function channels(v,n=v.n,m=v.m){
   const base={...Eng.defaults("heat"),...v};
   check(v.Ti>v.Tin,"T₀ > Tin");
   const share=v.f*v.ratio/(1-v.f+v.f*v.ratio);
   const run=(area,flow,ratio)=>G.heat({...base,A:v.A*area,q:v.q*flow,k:v.k*ratio},n,m,true);
   const a=run(v.f,share,v.ratio),b=run(1-v.f,1-share,1),uniform=run(1,1,1);
   const threshold=v.Ti-v.loss*(v.Ti-v.Tin);
   let first=null,last=v.Ti;
   const rows=a.history.map(([t,x,p],j)=>{
     const y=b.history[j][1],out=share*x+(1-share)*y;
     if(first===null&&j&&out<=threshold)first=t-v.years/m*(threshold-out)/(last-out);
     last=out;
     return [t,out,x,y,uniform.history[j][1],threshold,p+b.history[j][2],a.history[j][4]+b.history[j][4]];
   });
   return {rows,share,first,last,a,b,uniform};
 }
 G.channels=channels;
 const no="期内未达|Not reached|未到達|Non atteint";
 G.add("channels","地热快速通道|Thermal short circuit|地熱短絡流|Court-circuit thermique",[
   ["f",.15,.02,.8,"–","快速通道面积占比|Fast area fraction|高速流路面積比|Part de section rapide"],
   ["ratio",8,1,40,"–","快慢渗透率比|Fast/slow k|浸透率比|Rapport k rapide/lent"],
   ["q",500,5,2500,"m³/d","总循环量|Total flow|全流量|Débit total"],
   ...G.models.heat.fields.filter(f=>["L","A","Ti","Tin","phi","k","mu","lambda","cr","loss","years","n","m"].includes(f[0]))
 ],"Q₁/Q = fR/(1−f+fR), A₁=fA, k₁=Rk₂\nC ∂Tᵢ/∂t + Cw (Qᵢ/Aᵢ)∂Tᵢ/∂x = λ∂²Tᵢ/∂x²\nTout=(Q₁T₁+Q₂T₂)/Q, Tcrit=T₀−loss·(T₀−Tin)",
 "等长并联通道、相同压差、固定流量。输入 k 为慢通道渗透率。均匀初温，入口定温，出口无导热，通道间无交换。岩水局部热平衡，C=(1−φ)Cr+φCw。隐式迎风有限体积，出口混合温度首次达阈值时线性插值。无相变或裂缝演化。|Equal lengths and pressure drops. Fixed total flow. k is slow-path permeability. Uniform initial T, fixed inlet, zero conductive outlet flux. No lateral exchange. Local equilibrium with C=(1−φ)Cr+φCw. Implicit upwind finite volumes, linear interpolation at first mixed threshold. No phase change or fracture evolution.|等長・同圧差、全流量一定。k は低速流路。初温一様、入口定温、出口伝導なし。流路間交換なし。局所熱平衡、陰的風上有限体積、混合温度の初回閾値を補間。相変化なし。|Conduits de même longueur et perte de charge. Débit total fixé, k du trajet lent. Température initiale uniforme, entrée imposée, sortie sans conduction. Aucun transfert latéral. Équilibre local, volumes finis amont implicites, interpolation du premier franchissement après mélange. Sans changement de phase.",
 ["Equivalent flow channel model for doublets · research context","https://www.sciencedirect.com/science/article/abs/pii/S0960148121003785"],v=>{
   const z=channels(v),{n,m}=v,x=channels(v,2*n,m),t=channels(v,n,2*m);
   const summary=[z,x,t].map((s,i)=>[i===1?2*n:n,i===2?2*m:m,s.first,s.uniform.breakthrough,s.last,s.rows.at(-1)[7],Math.max(s.a.closure,s.b.closure)]);
   return {notice:"合成情景 · 按两路流体在储层出口的混合温度判断热突破，忽略井筒热损。期内未达不作外推。|Synthetic. Reservoir outlet mixing, no wellbore losses or extrapolation.|合成例。貯留層出口で混合。坑井損失・外挿なし。|Scénario synthétique. Mélange en sortie du réservoir, sans pertes en puits ni extrapolation.",
     metrics:[["末期混合温度|Final mixed T|最終混合温度|Température mélangée",z.last,"°C"],["混合突破|Mixed breakthrough|混合到達|Percée mélangée",z.first??no,"yr"],["均质突破|Uniform case|均質|Milieu homogène",z.uniform.breakthrough??no,"yr"],["Q₁/Q",100*z.share,"%"],["累计取热|Heat recovered|採熱量|Chaleur extraite",z.rows.at(-1)[7],"GWh"]],
     checks:[["Δp₁ − Δp₂",z.a.pressure-z.b.pressure,"MPa"],["max ΔE/E",summary[0][6]],["ΔT · 2N",x.last-z.last,"Δ°C"],["ΔT · 2M",t.last-z.last,"Δ°C"]],
     maps:[z.a,z.b,z.uniform].map((r,i)=>G.map(["快速通道|Fast|高速|Rapide","慢速通道|Slow|低速|Lent","均质参照|Uniform|均質|Homogène"][i],"°C",n,m+1,r.frames.flat(),[v.L,v.years,"m","yr"],{time:true,range:[v.Tin,v.Ti]})),
     tables:[G.table("混合出口与取热|Mixing and heat|混合と採熱|Mélange et chaleur",["t@yr","Mix@°C","Fast@°C","Slow@°C","Uniform@°C","Threshold@°C","Pth@MW","Eth@GWh"],z.rows,[[0,1,2,3,4,5],[0,6],[0,7]]),
       G.table("离散检验|Refinement|細分化|Raffinement",["N","M","Mix@yr","Uniform@yr","T@°C","E@GWh","max ΔE/E"],summary)]};
 },["rd-thm","labs/subsurface"]);
})();

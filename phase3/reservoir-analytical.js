"use strict";
(function(){
 const {num,value,unit,conv}=ReservoirControls,{t,by,fmt,plot,select,csv,download}=Phase3Learn,S=ReservoirStudies;
 const options=[["bl",["水驱与含水率","Waterflood and water cut"]],["rock",["相渗与毛管压力","Relative permeability and capillarity"]],["arps",["Arps 递减","Arps decline"]],["balance",["储量与采收率","Oil in place and recovery"]],["mc",["Monte Carlo 地质不确定性","Monte Carlo geological uncertainty"]]];
 const el=by("re-analytical");
 el.innerHTML=select("re-study",["实验","Study"],options)+`<div id="re-inputs" class="re-fields"></div><p id="re-info"></p><div id="re-numbers" role="status"></div><div class="re-charts"><div id="re-line"></div><div id="re-second"></div></div><button id="re-table">${t("导出实验数据 CSV","Export study data CSV")}</button>`;
 const geo=()=>[num("area","净含油面积","Net oil-bearing area",500000,10,1e9,"any","a"),num("thick","净厚度","Net pay",10,.1,1000,"any","h"),num("por","孔隙度","Porosity",.2,.01,.65),num("swi","初始含水饱和度","Initial water saturation",.25,0,.9),num("boi","Boi (rm³/Sm³)","Boi (rm³/Sm³)",1.2,.5,5)];
 const headings={
   bl:["均质岩心注入纯水，跟踪出口含水率与水驱前缘。","Inject pure water into a uniform core and track outlet water cut and the displacement front."],
   rock:["同一饱和度下比较选定岩石参数与二次 Corey 基准。","Compare rock parameters against quadratic Corey curves at the same saturation."],
   arps:["三种模型共用初产量与名义递减率，比较有限年限的预测。","Compare all three finite-horizon forecasts at the same initial rate and nominal decline."],
   balance:["用独立的容积参数估算地质储量，并用累产与 PVT 反演对照。","Compare a volumetric estimate with a separate inversion using cumulative production and PVT."],
   mc:["抽样的是地质输入，每个样本的储量都由容积法计算。","Sample geological inputs, then calculate each realization’s oil volume by material inventory."]};
 function form(){
   const mode=by("re-study").value;let args;
   if(mode==="bl")args=[num("muo","油黏度 (cP)","Oil viscosity (cP)",1,.1,500),num("muw","水黏度 (cP)","Water viscosity (cP)",1,.1,50),num("pvi","累计注入 (PV)","Injected volume (PV)",.8,0,5)];
   if(mode==="rock")args=[num("nw","水相指数 nw","Water exponent nw",3,1,8),num("no","油相指数 no","Oil exponent no",2,1,8),num("pc","最大毛管压","Capillary scale",.07,0,2,"any","p")];
   if(mode==="arps")args=[num("qi","初始标准产油量","Initial stock-tank oil rate",100,.001,1e6,"any","q"),num("di","名义递减率 (1/年)","Nominal decline (1/yr)",.2,0,5),num("b","双曲指数 b","Hyperbolic exponent b",.5,.001,.999),num("years","预测年限","Forecast years",10,.01,100)];
   if(mode==="balance")args=[...geo(),num("np","当前累计标准产油量","Current stock-tank production",10000,.001,1e10,"any","v"),num("bo","当前 Bo (rm³/Sm³)","Current Bo (rm³/Sm³)",1.22,.5,5),num("bf","预测 Bof (rm³/Sm³)","Forecast Bof (rm³/Sm³)",1.24,.5,5)];
   if(mode==="mc")args=[...geo(),num("spread","相对半宽 δ","Relative half-range δ",.15,0,.9),num("sampleN","样本数","Realizations",1000,2,10000,1),num("sampleSeed","抽样种子","Sampling seed",42,0,2147483647,1)];
   by("re-inputs").innerHTML=args.join("");by("re-info").textContent=t(...headings[mode]);calc();
 }
 const grid=(end,n=100)=>Array.from({length:n+1},(_,i)=>end*(i/n));
 let rows=[];
 function calc(){
   const mode=by("re-study").value,one=by("re-line"),two=by("re-second"),stats=by("re-numbers"),exp=by("re-table");
   one.replaceChildren();two.replaceChildren();stats.replaceChildren();exp.disabled=true;rows=[];
   try{
     const v=Object.fromEntries([...by("re-inputs").querySelectorAll("input")].map(el=>[el.id,value(el.id)]));
     const line=(name,p)=>({name,p}), metric=(name,val,suffix="")=>{const item=document.createElement("div"),k=document.createElement("small"),n=document.createElement("strong");k.textContent=name;n.textContent=fmt(val)+" "+suffix;item.append(k,n);stats.append(item);};
     if(mode==="bl"){
       const calc=pvi=>S.flood({muOil:v.muo,muWater:v.muw,krOil:1,krWater:1,pvi}),solution=calc(v.pvi);
       const times=[...new Set([...grid(Math.max(1,v.pvi)),v.pvi,Math.max(0,solution.breakthrough-1e-8),solution.breakthrough+1e-8])].sort((a,b)=>a-b);
       const history=times.map(x=>[x,calc(x).waterCut]);
       const xnodes=[...new Set([...grid(1),...((solution.front>0&&solution.front<1)?[solution.front,Math.min(1,solution.front+1e-9)]:[])])].sort((a,b)=>a-b);
       const profile=xnodes.map(x=>[x,solution.saturation(x)]);
       plot(one,[line("fw",history)],t("累计注入 (PV)","Injected pore volumes"),t("出口含水率","Outlet water cut"));
       plot(two,[line("Sw",profile)],"x/L",t("含水饱和度","Water saturation"));
       metric(t("见水注入量","Breakthrough"),solution.breakthrough,"PV");metric(t("出口含水率","Outlet water cut"),100*solution.waterCut,"%");metric(t("采收率","Recovery"),solution.recovery*100,"%");
       rows=[["curve","x_or_PVI","fraction"],...history.map(p=>["outlet_water_cut",...p]),...profile.map(p=>["Sw_vs_x/L",...p])];
     }else if(mode==="rock"){
       const points=grid(.6).map(dx=>{const sw=Math.min(.8,.2+dx);return {sw,s:S.rock(sw,v.nw,v.no,v.pc),b:S.rock(sw,2,2,.04)};});
       const curve=(type,key,name,mul=1)=>line(name,points.map(p=>[p.sw,p[type][key]*mul]));
       plot(one,[curve("b","water","krw (n=2)"),curve("b","oil","kro (n=2)"),curve("s","water","krw (n="+v.nw+")"),curve("s","oil","kro (n="+v.no+")")],"Sw","kr");
       plot(two,[curve("b","pc",t("基准","Baseline"),conv("p")),curve("s","pc",t("选定","Selected"),conv("p"))],"Sw","Pc ("+unit("p")+")");
       rows=[["Sw","krw","kro","Pc_MPa","base_krw","base_kro","base_Pc_MPa"],...points.map(({sw,s,b})=>[sw,s.water,s.oil,s.pc,b.water,b.oil,b.pc])];
     }else if(mode==="arps"){
       const bs=[0,v.b,1],names=[t("指数","Exponential"),t("双曲","Hyperbolic"),t("调和","Harmonic")];
       const series=bs.map(b=>grid(v.years).map(y=>({y,...S.decline(v.qi,v.di,b,y)})));
       const traces=(key,u)=>series.map((set,i)=>line(names[i],set.map(p=>[p.y,p[key]*conv(u)])));
       plot(one,traces("q","q"),t("年","Years"),"q ("+unit("q")+")");plot(two,traces("cumulative","v"),t("年","Years"),"Np ("+unit("v")+")");
       series.forEach((s,i)=>metric(names[i]+" Np",s.at(-1).cumulative*conv("v"),unit("v")));
       rows=[["b","year","q_Sm3_d","Np_Sm3"],...series.flatMap((s,i)=>s.map(p=>[bs[i],p.y,p.q,p.cumulative]))];
     }else if(mode==="balance"){
       const n=S.stockTank(v.area,v.thick,v.por,v.swi,v.boi),m=S.balance(v.np,v.boi,v.bo,v.bf);
       metric(t("容积法原油地质储量","Volumetric oil in place"),n*conv("v"),unit("v"));metric(t("物质平衡反演储量","Material-balance oil in place"),m.inPlace*conv("v"),unit("v"));metric(t("预测累计标准产油量","Forecast stock-tank production"),m.cumulative*conv("v"),unit("v"));metric(t("预测采收率","Forecast recovery"),m.recovery*100,"%");
       const path=grid(v.bf-v.boi).map(d=>{const b=v.boi+d;return [b,m.inPlace*d/b,d/b];});
       plot(one,[line("Np",path.map(([b,np])=>[b,np*conv("v")]))],"Bo (rm³/Sm³)","Np ("+unit("v")+")");
       rows=[["Bo_rm3_Sm3","Np_forecast_Sm3","RF","volumetric_N_Sm3","balance_N_Sm3"],...path.map(p=>[...p,n,m.inPlace])];
     }else{
       const r=S.ensemble({area:v.area,thickness:v.thick,phi:v.por,sw:v.swi,boi:v.boi,spread:v.spread,count:v.sampleN,seed:v.sampleSeed});
       r.percentiles.forEach((x,i)=>metric(["P90","P50","P10"][i],x*conv("v"),unit("v")));
       const ordered=r.samples.map(s=>s[4]).sort((a,b)=>a-b),last=ordered.length-1;
       plot(one,[line(t("样本分位","Sample quantiles"),grid(1,Math.min(200,last)).map(p=>[100*p,ordered[Math.round(p*last)]*conv("v")]))],t("累计概率 (%)","Cumulative probability (%)"),"N ("+unit("v")+")");
       rows=[["area_m2","net_pay_m","phi","Swi","N_Sm3","Boi","seed"],...r.samples.map(p=>[...p,v.boi,v.sampleSeed])];
     }exp.disabled=false;
   }catch(e){stats.textContent=e.message;}
 }
 by("re-study").onchange=form;by("re-inputs").oninput=calc;by("re-lab").addEventListener("re-units",calc);
 by("re-table").onclick=()=>download("reservoir-"+by("re-study").value+".csv",csv(rows),"text/csv;charset=utf-8");form();
})();

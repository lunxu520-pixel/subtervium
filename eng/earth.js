"use strict";
(function(){
 const {register,arr,sum,avg,bound,check,section:S,choice,file,parse,solve,L}=Eng;
 const pi=Math.PI;
 function estimate(points,p,c,ordinary){
   const distance=(a,b)=>Math.hypot((a[0]-b[0])/c.range,(a[1]-b[1])/(c.range*c.ratio),(a[2]-b[2])/c.vertical);
   const q=points.map(a=>[a,distance(a,p)]).sort((a,b)=>a[1]-b[1]).slice(0,10);
   if(q[0][1]<1e-10)return [q[0][0][3],0];
   const A=q.map(([a])=>q.map(([b])=>Math.exp(-distance(a,b)))),b=q.map(r=>Math.exp(-r[1]));
   if(ordinary){for(const r of A)r.push(1);A.push([...b.map(()=>1),0]);b.push(1);}
   const w=solve(A,b),mean=ordinary?0:c.mean;
   return [mean+sum(q.map(([a],i)=>w[i]*(a[3]-mean))),Math.sqrt(Math.max(0,1-sum(w.map((v,i)=>v*b[i]))))*c.sd];
 }
 Eng.estimate=estimate;
 register("geology","储层地质建模|Geological modeling",[
 ["mean",.22,.05,.45,"–","背景孔隙度|Prior porosity"],["sd",.035,.001,.12,"–","标准差|Std. deviation"],["range",150,10,5000,"m","东西相关长度|E–W range"],["ratio",.6,.05,4,"–","南北/东西|N–S / E–W"],["vertical",8,.5,100,"m","垂向相关长度|Vertical range"],["cut",.18,.01,.5,"–","净层孔隙度下限|Net cutoff"],["k",120,1,2000,"mD","基准渗透率|Reference k"],["fracture",2,1,10,"–","裂缝带 k 倍率|Fracture multiplier"],["bo",1.2,1,3,"–","原油体积系数|Oil FVF"],["seed",73,1,1e6,"seed","随机种子|Seed"],["n",5,2,20,"int","实现次数|Realizations"],["az",35,0,180,"deg","剖面方位（自东逆时针）|Section angle from east"],choice("mode","空间估计|Estimator",[["sgs","序贯高斯模拟|Sequential Gaussian"],["ok","普通克里金|Ordinary kriging"]]),file("data","井点 CSV · x,y,z (m), φ|Well CSV · x,y,z (m), φ","x,y,z,phi\n20,20,3,0.18\n300,20,3,0.26\n20,220,9,0.21\n300,220,15,0.29\n140,100,9,0.235")
 ],"C(r)=exp(−r) · Cλ + 1ν = c · Σλ=1 · γ(h)=Σ(φᵢ−φⱼ)²/(2N) · Nₒ=ΣVφ(1−Swi)/Bo",
 "8×6×3 格，40×40×6 m。最近 10 点局部估计，SGS 按随机路径用已知均值简单克里金，孔隙度截至 0.04–0.45。中列设等效裂缝带。假定 k=k₀ exp[15(φ−φ₀)]，相带由阈值解释。Swi=0.2。实现分位为条件情景，不代表储量认证。|8×6×3 cells at 40×40×6 m. Ten-neighbor simple kriging on a shuffled SGS path, clipped to 0.04–0.45. A central fracture corridor multiplies assumed k=k₀ exp[15(φ−φ₀)]. Threshold facies. Swi=0.2. Conditional scenarios only.","krig kriging",c=>{
   const points=parse(c.data,4);check(points.length>=2&&points.length<=100&&new Set(points.map(a=>a.slice(0,3).join())).size===points.length&&points.every(([x,y,z,p])=>x>=0&&x<=320&&y>=0&&y<=240&&z>=0&&z<=18&&p>=.04&&p<=.45),"Check distinct x,y,z,φ / 检查井点坐标及范围");
   const coords=arr(144,i=>[20+40*(i%8),20+40*(Math.floor(i/8)%6),3+6*Math.floor(i/48)]);
   const ok=coords.map(a=>estimate(points,a,c,true)),random=L.random(c.seed),vols=[],occupied=[];
   let cells;
   for(let it=0;it<c.n;it++){
     const seq=coords.map((_,i)=>i),known=points.slice(),sample=[];
     for(let i=143;i>0;i--){const j=Math.floor(random.u()*(i+1));[seq[i],seq[j]]=[seq[j],seq[i]];}
     for(const i of seq){
       const [m,s]=estimate(known,coords[i],c,false),p=bound(m+s*random.normal(),.04,.45);
       sample[i]=p;if(s>1e-10)known.push([...coords[i],p]);
     }
     const oil=a=>a>=c.cut?9600*a*.8/c.bo:0;
     vols.push(sum(sample.map(oil)));
     if(!it)cells=coords.map(([x,y,z],i)=>{
       const phi=c.mode==="ok"?bound(ok[i][0],.04,.45):sample[i],k=bound(c.k*Math.exp(15*(phi-c.mean))*(x===180?c.fracture:1),.01,10000);
       return {x,y,z,phi,k,sw:.2,oil:oil(phi),net:phi>=c.cut,facies:phi<c.cut?"泥质相|Shaly":phi<c.mean?"粉砂相|Silty":"砂相|Sandy"};
     });
   }
   const ntg=cells.filter(r=>r.net).length/144;
   const bins=arr(10,()=>[]);points.forEach((a,i)=>points.slice(i+1).forEach(b=>{const d=Math.hypot(...a.slice(0,3).map((v,j)=>v-b[j]));bins[Math.floor(d/50)].push(.5*(a[3]-b[3])**2);}));
   const cut=arr(81,i=>{const u=(i-40)*5,x=160+u*Math.cos(c.az*pi/180),y=120+u*Math.sin(c.az*pi/180);if(x>=0&&x<320&&y>=0&&y<240)return [u,...arr(3,z=>cells[Math.floor(x/40)+8*Math.floor(y/40)+48*z].phi)];}).filter(Boolean);
   return {cells,cut,metrics:[["净毛比|NTG",ntg],["平均净厚|Mean net",ntg*18,"m"],["净层地质油量|Net STOIIP",sum(cells.map(a=>a.oil)),"m³"],... [.1,.5,.9].map(p=>["SGS Q"+100*p,L.quantile(vols,p),"m³"])],
    tables:[S("三维网格|3D grid",["X@m","Y@m","Z@m","φ","k@mD","STOIIP@m³","相|Facies","OK φ","OK σ"],cells.map((a,i)=>[a.x,a.y,a.z,a.phi,a.k,a.oil,a.facies,...ok[i]])),
    S("中心剖面|Central section",["距离|Offset@m","φ₁","φ₂","φ₃"],cut,[[0,1,2,3]]),
    S("实验变差函数|Empirical variogram",["h@m","γ","N"],bins.map((b,i)=>b.length?[i*50+25,avg(b),b.length]:null).filter(Boolean),[[0,1]]),
    S("条件实现|SGS ensemble",["#","STOIIP@m³"],vols.map((v,i)=>[i+1,v]),[[0,1]])]};
 });
 register("reservoir","网格油藏交接|Reservoir transfer",[
 ["pressure",26,5,70,"MPa","初始压力|Initial pressure"],["bhp",21,.5,65,"MPa","生产井流压|Producer BHP"],["days",40,1,500,"d","模拟时长|Duration"],["injection",70,0,300,"m³/d","注水量|Injection"],["mu",3,.2,200,"mPa·s","油黏度|Oil viscosity"],["k",120,1,2000,"mD","独立模式渗透率|Standalone k"],file("pvt","可选等温 PVT CSV · P(MPa), μ(cP), Bo|Optional isothermal PVT CSV · P(MPa), μ(cP), Bo")
 ],"∑Tᵢⱼ λ(pⱼ−pᵢ)+q = PV cₜ Δp/Δt · J=q/(p̄−pwf)",
 "复用油藏有限体积引擎。闭边界、角点注采，144 格均参与流动，净层下限只用于地质统计。产能传递用末期体积加权平均压力和表观采液指数，不计井筒储集。可选 PVT 表在初压处插值，黏度冻结，Bo 仅用于累计地面油量换算，不参与黑油相态求解。|Existing finite-volume flow engine. Closed box, corner wells. All cells flow. Net cutoff is volumetric only. Transfer final PV-weighted pressure and apparent PI. Optional isothermal PVT table interpolated at initial pressure. Freeze μ and convert cumulative oil using Bo. No black-oil phase transfer.","mrst",(c,ctx)=>{
   check(c.pressure>c.bhp,"pᵢ > BHP");
   const samples=c.pvt.trim()?parse(c.pvt,3):null;
   let mu=c.mu,bo=ctx.geology?.v.bo??1;
   if(samples){
     check(samples.length>=2&&samples.every(([p,m,b],i)=>p>0&&m>=.1&&m<=500&&b>=.5&&b<=5&&(!i||p>samples[i-1][0])),"P ↑, 0.1 ≤ μ ≤ 500, 0.5 ≤ Bo ≤ 5");
     const read=k=>Eng.M.interpolate(samples.map(a=>a[0]),samples.map(a=>a[k]),c.pressure);
     mu=read(1);bo=read(2);
   }
   const grid={nx:8,ny:6,nz:3,length:320,width:240,thickness:18,initialPressure:c.pressure,producerBhp:c.bhp,days:c.days,injectRate:c.injection,muOil:mu,k:c.k,heterogeneity:0,frames:15,cells:ctx.geology?.cells};
   const r=Phase3Reservoir.run(grid),rows=r.frames.map(a=>[a.t,sum(Array.from(a.pressure,(p,i)=>p*r.phi[i]))/sum(r.phi),a.oilRate,a.waterRate,a.cumOil,a.materialError]);
   const [,pr,o,w]=rows.at(-1),q=o+w;
   check(q>0&&pr>c.bhp,"No positive productivity / 无正产能");
   return {effective:{...c,mu,bo},grid,fields:r.frames.map(a=>({p:Array.from(a.pressure),sw:Array.from(a.sw)})),out:{pr,J:q/(pr-c.bhp),wc:100*w/q},metrics:[["末期平均压力|Final pressure",pr,"MPa"],["表观采液指数|Apparent PI",q/(pr-c.bhp),"m³/d/MPa"],["累计产油|Cum. oil",r.cumOil,"m³"],["物料误差|Balance",r.materialError],["压力残差|Pressure residual",r.pressureResidual],["μ",mu,"mPa·s"],["Bo",bo],["累计地面油量|Cumulative stock oil",r.cumOil/bo,"m³"]],tables:[S("动态|History",["t@d","p@MPa","Oil@m³/d","Water@m³/d","Np@m³","Residual"],rows,[[0,1],[0,2,3]])]};
 },{deps:["geology"]});
})();


"use strict";
(function(){
 const {register,arr,check,section:S,file,M,choice,sum}=Eng;
 function E1(x){
   check(x>0,"E1(x), x>0");if(x<1){let a=1,s=0;for(let j=1;j<=50;j++){a*=-x/j;s+=a/j;}return -Math.log(x)-.5772156649015329-s;}
   let b=x+1,c=1e30,d=1/b,h=d;for(let j=1;j<=100;j++){const a=-j*j;b+=2;d=1/(a*d+b);c=b+a/c;const fac=c*d;h*=fac;if(Math.abs(fac-1)<1e-12)return h*Math.exp(-x);}throw Error("E1 convergence");
 }
 Eng.E1=E1;
 register("testing","试井与动态监测|Well Testing & Surveillance",[
 choice("mode","试井|Test",[["build","压力恢复|Buildup"],["draw","压力降落|Drawdown"]]),["q",200,1,5000,"m³/d","地面产量|Surface rate"],["bo",1.15,1,3,"–","体积系数|FVF"],["mu",2,.1,100,"mPa·s","黏度|Viscosity"],["h",18,.5,300,"m","厚度|Thickness"],["phi",.21,.01,.6,"–","孔隙度|Porosity"],["ct",.001,.0001,.1,"1/MPa","压缩系数|Compressibility"],["rw",.1,.02,.5,"m","井半径|Radius"],["tp",720,1,87600,"h","生产时长|Producing time"],["pi",30,1,150,"MPa","原始压力|Initial P"],["pw",25,0,150,"MPa","关井前流压（导入）|Pre-shut P (import)"],["k",80,1,5000,"mD","教学 k|Demo k"],["skin",3,-2,30,"–","教学表皮|Demo skin"],["start",1,.001,1e4,"h","拟合起点|Fit from"],["end",72,.01,1e5,"h","拟合终点|Fit to"],["radius",180,2,5000,"m","观察井距|Offset"],["fault",350,1,5000,"m","封闭断层距离|Seal distance"],["storage",.1,.001,500,"m³/MPa","井筒储集|Storage"],["tau",10,.1,1e4,"h","基质交换时间|Matrix exchange"],["omega",.1,.01,.99,"–","裂缝储容比|Fracture fraction"],file("data","CSV · t(h),P(MPa) 留空生成解析数据|CSV · t(h),P(MPa) blank = analytic case")],
 "A=qBμ/(4πkh) · Δp=A[ln(4ηt/rw²)−γ+2s] · η=k/(φμct) · pws=p*−A ln[(tp+t)/t]",
 "单相微可压缩、恒产量无限径向流晚期解析式。用户选段回归，恢复表皮另需关井前流压。导数为对 ln t 的不等距三点差分。镜像井及井间干扰用 E₁ 线源；储集直线 qt/C 和双储容交换是独立教学对照。双储容共用 C，平均压降 qt/C，基质压降 q[t−τ(1−exp(−t/τ))]/C，按 ω 加权守恒还原裂缝压降。斜率标准误假设独立同方差，边界提示不唯一。|Late-time constant-rate radial approximation. Select a fitting window. Buildup skin requires pre-shut pressure. Uneven three-point log derivative. E₁ image and interference, early storage qt/C and two-tank exchange are independent diagnostics. Two tanks share C with mean drop qt/C and matrix drop q[t−τ(1−exp(−t/τ))]/C. Weight by ω for fracture drop. Slope uncertainty assumes iid residuals. Boundary hints are nonunique.","well well2 e1",c=>{
   const coeff=c.q/86400*c.bo*c.mu*.001/(4*Math.PI*9.869233e-16*c.h*1e6),eta=k=>k*9.869233e-16/(c.phi*c.mu*.001*c.ct*1e-6),A=coeff/c.k;
   const term=(k,t)=>Math.log(4*eta(k)*t*3600/c.rw**2)-.5772156649015329,hor=t=>Math.log1p(c.tp/t),build=c.mode==="build";
   const pw=c.data.trim()?c.pw:c.pi-A*(term(c.k,c.tp)+2*c.skin);
   const rows=c.data.trim()?Eng.parse(c.data,2):arr(61,i=>{const t=.01*10**(i/15);return [t,c.pi-A*(build?hor(t):term(c.k,t)+2*c.skin)];});
   check(rows.every(([t,p],i)=>t>0&&p>0&&p<300&&(!i||t>rows[i-1][0])),"t ↑, P > 0 · Check rates / 请检查产量");
   const x=t=>build?hor(t):Math.log(t),part=rows.filter(([t])=>t>=c.start&&t<=c.end);
   check(part.length>=3,"≥ 3 samples in fit / 拟合段至少三点");
   const xs=part.map(a=>x(a[0])),fit=M.regress(xs,part.map(a=>a[1])),a=-fit.slope;
   check(a>1e-10,"Check test type / 压力趋势不符");
   const k=coeff/a,skin=((build?fit.intercept-pw:c.pi-fit.intercept)/a-term(k,build?c.tp:1))/2;
   const se=fit.rmse*Math.sqrt(xs.length/(xs.length-2)/sum(xs.map(z=>(z-Eng.avg(xs))**2)));
   const dp=i=>build?rows[i][1]-pw:c.pi-rows[i][1],log=z=>z>0?Math.log10(z):null;
   const out=rows.map(([t,p],i)=>{
     let d=null;if(i&&i<rows.length-1){const l=Math.log(t/rows[i-1][0]),r=Math.log(rows[i+1][0]/t);d=(r*(dp(i)-dp(i-1))/l+l*(dp(i+1)-dp(i))/r)/(l+r);}
     const pred=fit.intercept-a*x(t);return [t,p,pred,p-pred,x(t)/Math.LN10,log(t),log(dp(i)),log(d),d];
   });
   const aux=rows.map(([t])=>{
     const line=r=>a*E1(r*r/(4*eta(k)*t*3600)),single=line(c.rw);
     const decline=c.q*c.bo*t/c.storage,lag=c.q*c.bo*c.tau/c.storage*(1-Math.exp(-t/c.tau));
     return [t,single,single+line(2*c.fault),line(c.radius),decline,decline+(1-c.omega)/c.omega*lag,decline-lag];
   });
   const late=out.slice(-5).filter(a=>a[8]>0),ratio=late.length?Eng.avg(late.map(v=>v[8]/a)):null;
   return {metrics:[["k",k,"mD"],["Skin",skin],["A",a,"MPa"],["RMSE",fit.rmse,"MPa"],["k ±1 SE",k*se/a,"mD"],["P* / P(1h)",fit.intercept,"MPa"],["末段导数/A|Late derivative/A",ratio]],note:!build&&ratio>1.6?"末段导数升高，建议复核封闭边界或变产量|Derivative rise. Check seal or rate change.":"斜率变化不能单独确定断层|Slope change alone cannot identify a fault",
     tables:[S("拟合与诊断|Fit and diagnostics",["t@h","P@MPa","Fit@MPa","残差|Residual@MPa",build?"log₁₀ Horner":"log₁₀ t","log₁₀ t","log₁₀ Δp","log₁₀ p′","p′@MPa"],out,[[4,1,2],[5,6,7],[0,3]]),S("独立降压算例|Separate drawdown cases",["t@h","径向|Radial@MPa","封闭边界|Seal@MPa","干扰井|Offset@MPa","储集|Storage@MPa","裂缝|Fracture@MPa","基质|Matrix@MPa"],aux,[[0,1,2,3],[0,4,5,6]])]};
 });
})();

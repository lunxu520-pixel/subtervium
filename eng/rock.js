"use strict";
(()=>{
 const {register,arr,check,section:S,parse,file}=Eng,rad=Math.PI/180;
 register("geomechanics","岩石与地质力学|Geomechanics Lab",[
 ["E",18,.1,150,"GPa","试验杨氏模量|Test E"],["nu",.25,.01,.49,"–","泊松比|Poisson ν"],["conf",6,0,100,"MPa","围压（零为单轴）|Confinement (0 = UCS)"],["co",6,.1,100,"MPa","黏聚力|Cohesion"],["angle",30,1,60,"deg","内摩擦角|Friction angle"],["ucs",40,.1,400,"MPa","完整岩石 UCS|Intact UCS"],["mi",12,1,40,"–","Hoek–Brown mi"],["gsi",65,10,100,"–","地质强度指标|GSI"],["sv",65,1,200,"MPa","垂向应力|Vertical stress"],["SH",57,1,200,"MPa","最大水平应力|SHmax"],["Sh",42,1,200,"MPa","最小水平应力|Shmin"],["pp",29,0,150,"MPa","初始孔压|Pore pressure"],["drop",8,0,100,"MPa","衰竭幅度|Depletion"],["alpha",.9,.1,1,"–","Biot 系数|Biot coefficient"],["pw",32,0,180,"MPa","井内压力|Bore pressure"],["dip",55,0,90,"deg","断层倾角|Fault dip"],["thick",45,1,1000,"m","地层厚度|Thickness"],["factor",.5,0,1,"–","沉降传递系数|Subsidence factor"]],
 "σ′=σ−αp · K=E/[3(1−2ν)] · σ₁=σ₃(1+sinφ)/(1−sinφ)+2c cosφ/(1−sinφ) · σ₁=σ₃+UCS(mb σ₃/UCS+s)ᵃ",
 "压缩为正，固定总应力。三轴增量线弹性至 Mohr–Coulomb 破坏即停止，无塑性硬化。Hoek–Brown 取扰动 D=0。垂直井 Kirsch 环向应力仅作对比。断层法向位于垂向–小水平应力面。单向应变压实乘用户传递系数估沉降。|Compression positive, fixed total stresses. Incremental triaxial elasticity ends at MC failure, no plasticity. HB with D=0. Vertical-hole Kirsch hoop screen. Fault normal in Sv–Sh plane. Uniaxial strain compaction scaled by user factor.","geo rock stress",c=>{
   check(c.SH>=c.Sh&&c.pp>=c.drop,"SH ≥ Sh, p ≥ Δp");
   const E=c.E*1000,n=c.nu,K=E/(3*(1-2*n)),M=E*(1-n)/((1+n)*(1-2*n)),a=c.angle*rad;
   const mc=s=>(s*(1+Math.sin(a))+2*c.co*Math.cos(a))/(1-Math.sin(a));
   const mb=c.mi*Math.exp((c.gsi-100)/28),s=Math.exp((c.gsi-100)/9),ex=.5+(Math.exp(-c.gsi/15)-Math.exp(-20/3))/6,hb=p=>p+c.ucs*(mb*p/c.ucs+s)**ex;
   const stress=drop=>[c.SH,c.Sh,c.sv].map(x=>x-c.alpha*(c.pp-drop)),st=stress(c.drop);
   const R=(Math.max(...st)-Math.min(...st))/2,C=Math.min(...st)+R;
   const trial=arr(61,i=>{const q=(mc(c.conf)-c.conf)*i/60;return [q/E,-n*q/E,q,c.conf+q];});
   const path=arr(41,i=>{const d=c.drop*i/40,[H,h,v]=stress(d),p=c.dip*rad,sn=v*Math.cos(p)**2+h*Math.sin(p)**2,tau=Math.abs((v-h)*Math.sin(p)*Math.cos(p)),dz=c.thick*c.alpha*d/M;
     return [d,H,h,v,dz,dz*c.factor,sn,tau,sn>0?tau/sn:null,sn>=0?c.co+sn*Math.tan(a)-tau:null];});
   const wall=arr(73,i=>{const p=c.pw-c.alpha*(c.pp-c.drop),hoop=st[0]+st[1]-2*(st[0]-st[1])*Math.cos(i*10*rad)-p;return [i*5,hoop,p,p>=0?mc(p)-hoop:null];});
   return {stress:st,metrics:[["E",c.E,"GPa"],["ν",n],["K",K/1000,"GPa"],["MC σ₁",mc(c.conf),"MPa"],["HB σ₁",hb(c.conf),"MPa"],["压实|Compaction",path.at(-1)[4],"m"],["沉降|Subsidence",path.at(-1)[5],"m"],["滑移倾向|Slip tendency",path.at(-1)[8]]],tables:[
     S("三轴增量|Triaxial increments",["εa","εr","q@MPa","σ₁@MPa"],trial,[[0,2]]),
     S("莫尔圆与剪切包络|Mohr circle and shear envelope",["σ′@MPa","τ+@MPa","τ−@MPa","MC@MPa"],arr(101,i=>{const x=C+R*(i/50-1),y=Math.sqrt(Math.max(0,R*R-(x-C)**2));return [x,y,-y,c.co+x*Math.tan(a)];}),[[0,1,2,3]]),
     S("强度包络|Strength",["σ₃@MPa","MC@MPa","HB@MPa"],arr(51,i=>[i*2,mc(2*i),hb(2*i)]),[[0,1,2]]),
     S("衰竭与断层|Depletion and fault",["Δp@MPa","SH′@MPa","Sh′@MPa","Sv′@MPa","Δh@m","沉降|Subsidence@m","σn@MPa","τ@MPa","Ts","抗剪余量|Margin@MPa"],path,[[0,1,2,3],[0,4,5],[0,8]]),
     S("井壁筛查|Wall screening",["θ@deg","σθ@MPa","σr@MPa","MC−σθ@MPa"],wall,[[0,1,2]])],note:Math.min(...st)<=0?"非压缩状态，剪切解释失效|Non-compressive stress. Shear interpretation limited.":"线弹性与经验破坏包络，无弹塑性演化|Linear elasticity with empirical envelopes. No plastic evolution."};
 });
})();

"use strict";
(function(){
 const {register,arr,check,section:S,choice,file,sum,avg,parse,L}=Eng,pi=Math.PI,g=9.80665;
 const axes=["Surge","Sway","Heave","Roll","Pitch","Yaw"];
 register("environment","海况与六自由度响应|Offshore Environmental Dynamics",[
 choice("spectrum","波谱|Spectrum",[["js","JONSWAP"],["pm","修正 PM|Modified PM"]]),["hs",3,.05,15,"m","有效波高|Significant Hs"],["tp",10,4,25,"s","谱峰周期|Peak period"],["gamma",3.3,1,8,"–","峰值因子|Peakedness"],["seed",82,1,999999,"seed","随机相位种子|Phase seed"],["angle",35,0,360,"deg","波向|Direction"],["damp",.15,.02,1,"–","模态阻尼比|Damping ratio"],["depth",100,10,800,"m","水深|Depth"],["u",.6,-3,3,"m/s","表面海流|Surface current"],["wind",15,-60,60,"m/s","顺向风速|Wind speed"],["slope",2,-8,8,"deg","海床坡度|Seabed slope"],["limit",1,.01,10,"m","升沉绝对阈值|Heave limit"],["roll",5,.1,45,"deg","横摇绝对阈值|Roll limit"],["window",30,1,500,"s","所需持续时间|Minimum duration"],file("rao","RAO CSV · f(Hz), 纵/横/垂荡, 横/纵/艏摇（每轴幅值,相位° 共13列）|RAO CSV · Hz then amplitude,phase° pairs for surge,sway,heave,roll,pitch,yaw")],
 "S(f)∝f⁻⁵ exp[−1.25(fp/f)⁴] γ^exp[−(f/fp−1)²/(2σ²)] · η=Σ√(2SΔf)cos(ωt+φ) · Xⱼ=ΣA Re[RAOⱼ eⁱᶿ]",
 "512 s 单向周期样本，Δt=0.5 s。归一到 Hs²/16，σ=0.07/0.09。默认六个独立线性振子周期 60/55/12/16/13/40 s，静增益按波向投影，角运动假设波坡激励。导入数据用 m/m、°/m，正相位超前，复平面插值，需覆盖 0.01953–0.5 Hz。风作用面 100 m²，海流按 1/7 次幂，1 m 等效柱取上层 10 m，Cd=1、Cm=2。窗口仅对该样本和两项阈值有效。|512 s periodic one-direction record at 0.5 s. Normalize to Hs²/16, σ=0.07/0.09. Default independent oscillators with periods 60/55/12/16/13/40 s and projected wave-slope forcing. Imported m/m and °/m with positive lead, complex interpolation over 0.01953–0.5 Hz. Wind area 100 m², 1/7 current profile, top 10 m of a 1 m equivalent cylinder, Cd=1 and Cm=2. Windows apply only to this record.","sea airy morison",c=>{
   const data=c.rao.trim()?parse(c.rao,13):null;
   if(data)check(data[0][0]<=10/512&&data[0][0]>=0&&data.at(-1)[0]>=.5&&data.every((a,i)=>(!i||a[0]>data[i-1][0])&&axes.every((_,j)=>a[1+2*j]>=0)),"RAO f ↑, 0.01953–0.5 Hz, amplitude ≥ 0");
   const rand=L.random(c.seed),d=c.angle*pi/180,df=1/512,shape=f=>{const x=f*c.tp;return x**-5*Math.exp(-1.25/x**4)*(c.spectrum==="js"?c.gamma:1)**Math.exp(-.5*((x-1)/(x<1?.07:.09))**2);};
   const freq=arr(247,i=>(10+i)*df),scale=c.hs**2/16/(sum(freq.map(shape))*df);
   const modes=freq.map(f=>{
     const w=2*pi*f,k=OffshoreMechanics.wave(1,1/f,c.depth).k,Sf=shape(f)*scale,a=Math.sqrt(2*Sf*df),p=2*pi*rand.u();
     const gain=[Math.cos(d),Math.sin(d),1,Math.sin(d)*k*180/pi,Math.cos(d)*k*180/pi,Math.sin(2*d)*k*90/pi];
     const rao=axes.map((_,j)=>{
       if(data){const i=Math.max(1,data.findIndex(a=>a[0]>=f)),u=data[i-1],v=data[i],t=(f-u[0])/(v[0]-u[0]);return [Math.cos,Math.sin].map(fn=>u[1+2*j]*fn(u[2+2*j]*pi/180)*(1-t)+v[1+2*j]*fn(v[2+2*j]*pi/180)*t);}
       const r=f*[60,55,12,16,13,40][j],x=1-r*r,y=2*c.damp*r;return [gain[j]*x/(x*x+y*y),-gain[j]*y/(x*x+y*y)];
     });
     const decay=OffshoreMechanics.kinematics({H:2,h:c.depth},{k,w},5,0).u;
     return {f,Sf,a,p,w,rao,decay};
   });
   const wind=.5*1.225*100*c.wind*Math.abs(c.wind),u=c.u*(1-5/c.depth)**(1/7);
   const rows=arr(1024,i=>{
     const t=i*.5,r=Array(7).fill(0);let vel=0,acc=0;
     for(const m of modes){const x=m.w*t+m.p,z=m.a*Math.cos(x),y=m.a*Math.sin(x);r[0]+=z;vel+=z*m.decay;acc-=y*m.w*m.decay;
       for(let j=0;j<6;j++)r[j+1]+=m.rao[j][0]*z-m.rao[j][1]*y;}
     const force=OffshoreMechanics.morison({U:u,cd:1,cm:2},1,vel,acc).q*10+wind;
     return [t,...r,force/1000,+(Math.abs(r[3])<=c.limit&&Math.abs(r[4])<=c.roll),vel,acc];
   });
   let start=null;const windows=[];
   for(let i=0;i<=rows.length;i++){if(rows[i]?.[9])start??=i;else if(start!==null){if((i-start)/2>=c.window)windows.push([start/2,i/2,(i-start)/2]);start=null;}}
   const moments=4*Math.sqrt(avg(rows.map(a=>a[1]**2)));
   const sea=arr(41,i=>{const x=(i-20)*c.depth/5;return [x,c.depth+x*Math.tan(c.slope*pi/180),i*c.depth/40,c.u*(1-i/40)**(1/7)];});
   return {metrics:[["4√m₀",moments,"m"],["最大波面|Max crest",Math.max(...rows.map(a=>a[1])),"m"],["升沉 RMS|Heave RMS",Math.sqrt(avg(rows.map(a=>a[4]**2))),"m"],["窗口数|Windows",windows.length],["最长窗口|Longest",Math.max(0,...windows.map(a=>a[2])),"s"]],note:data?"使用导入 RAO，方向由数据决定|Imported RAO specifies direction":"合成海况与假设响应，不能用于海上作业许可|Synthetic sea and assumed RAO. No operational clearance.",
    tables:[S("动态海况|Time history",["t@s","η@m",...axes.map((a,i)=>a+(i<3?"@m":"@deg")),"联合水平力|Inline force@kN","窗口|Within limits","u@m/s","a@m/s²"],rows,[[0,1,4],[0,2,3],[0,5,6,7],[0,8]]),
      S("谱密度与 RAO|Spectrum and RAO",["f@Hz","S@m²/Hz",...axes.map((n,i)=>n+(i<3?"@m/m":"@°/m"))],modes.map(a=>[a.f,a.Sf,...a.rao.map(r=>Math.hypot(...r))]),[[0,1],[0,2,3,4],[0,5,6,7]]),
      S("连续窗口|Continuous windows",["起|From@s","止|To@s","长度|Length@s"],windows),
      S("地形与流速|Bed and current",["x@m","海床深度|Bed depth@m","d@m","U@m/s"],sea,[[0,1],[2,3]]),
      S("同相位极值扫描|Fixed-phase extremes",["Hs@m","峰值绝对力|Peak absolute force@kN"],arr(11,i=>{const s=.5+i*.1;return [c.hs*s,Math.max(...rows.map(a=>Math.abs(wind+10*OffshoreMechanics.morison({U:u,cd:1,cm:2},1,s*a[10],s*a[11]).q)))/1000];}),[[0,1]])]};
 });
})();

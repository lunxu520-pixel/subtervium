"use strict";
globalThis.Phase3Reliability=(()=>{
 const L=globalThis.Phase3Learn||(typeof require==="function"&&require("./learning-common.js"));
 const equipment=[
  ["pump","离心泵","Centrifugal pump",32,4.5,120,"叶轮磨损 / 扬程降低","Impeller wear / reduced head"],
  ["compressor","压缩机","Compressor",72,3.2,95,"密封退化 / 压比下降","Seal deterioration / lost compression"],
  ["booster","海底增压泵","Subsea booster",45,6.5,160,"轴承磨损 / 振动增强","Bearing wear / increased vibration"],
  ["exchanger","换热器","Heat exchanger",50,.25,100,"污垢热阻 / 有效换热能力下降","Fouling resistance / lost heat duty"],
  ["valve","阀门","Valve",36,.45,80,"阀芯冲蚀 / 调节偏差","Trim erosion / control offset"],
  ["separator","油气分离器","Separator",40,.18,110,"内件结垢 / 处理能力下降","Internals fouling / lost throughput"],
  ["pipeline","海底管道","Subsea pipeline",24,1.2,150,"沉积 / 输送能力下降","Deposits / restricted throughput"]
 ];
 function spectrum(values,fs){
   const n=L.integer(values.length,8,16384);if(n&(n-1))throw Error("FFT length must be a power of two");L.finite(fs,1,1e5);
   const m=L.avg(values),re=new Float64Array(n),im=new Float64Array(n);let gain=0;
   for(let j=0;j<n;j++){L.finite(values[j],-1e8,1e8);const w=.5*(1-Math.cos(2*Math.PI*j/n));re[j]=(values[j]-m)*w;gain+=w;}
   for(let i=1,j=0;i<n;i++){let bit=n>>1;for(;j&bit;bit>>=1)j^=bit;j^=bit;if(i<j)[re[i],re[j]]=[re[j],re[i]];}
   for(let size=2;size<=n;size*=2){const mid=size/2;for(let j=0;j<mid;j++){
     const c=Math.cos(-2*Math.PI*j/size),s=Math.sin(-2*Math.PI*j/size);
     for(let i=j;i<n;i+=size){const k=i+mid,ar=c*re[k]-s*im[k],ai=s*re[k]+c*im[k];re[k]=re[i]-ar;im[k]=im[i]-ai;re[i]+=ar;im[i]+=ai;}
   }}
   return Array.from({length:n/2+1},(_,j)=>[j*fs/n,Math.hypot(re[j],im[j])/gain*(j===0||j===n/2?1:2)]);
 }
 function regression(x,y){const a=L.avg(x),b=L.avg(y);let num=0,den=0;x.forEach((v,i)=>{num+=(v-a)*(y[i]-b);den+=(v-a)**2;});if(!den)throw Error("Singular fit");const slope=num/den;return {slope,intercept:b-slope*a};}
 function simulate({id,seed=37,rpm=1440,wear=.20,load=1,noise=1,limit=.75}){
   const asset=equipment.find(x=>x[0]===id);if(!asset)throw Error("Unknown asset");L.finite(rpm,300,3000);L.finite(wear,0,.65);L.finite(load,.3,1.2);L.finite(noise,0,3);L.finite(limit,.2,.98);
   const rng=L.random(seed),n=1024,fs=256,f=rpm/60;
   const wave=Array.from({length:n},(_,i)=>{const a=2*Math.PI*f*i/fs;return load*(.8*Math.sin(a)+wear*3*Math.sin(2*a))+.14*noise*rng.normal();});
   const fft=spectrum(wave,fs),peak=fft.slice(1).reduce((a,b)=>a[1]>=b[1]?a:b);
   const rotating=["pump","compressor","booster"].includes(id);
   const days=Array.from({length:180},(_,d)=>{
    const factor=1-wear*d/179;const perf=factor+.009*noise*rng.normal();const temp=asset[3]+10*load*(1-factor)+.3*noise*rng.normal();
    const dp=asset[4]*load*load*(rotating?factor:1/factor);
    return {day:d,performance:perf,temp,pressure:dp*(1+.004*noise*rng.normal()),flow:asset[5]*load*perf,rpm:rotating?rpm:null,vibration:Math.hypot(.8,3*wear*d/179)*load/Math.sqrt(2)+.015*noise*rng.normal()};
   });
   const train=days.slice(0,120),fit=regression(train.map(r=>r.day),train.map(r=>r.performance)),predict=x=>fit.intercept+fit.slope*x;
   const rmse=Math.sqrt(L.avg(days.slice(120).map(r=>(predict(r.day)-r.performance)**2)));
   const residual=train.map(r=>r.performance-predict(r.day)),sd=Math.sqrt(L.avg(residual.map(x=>x*x)));
   const anomalies=[];for(let d=14;d<days.length;d++){const prev=days.slice(d-14,d).map(r=>r.performance-predict(r.day)),mean=L.avg(prev),sigma=Math.sqrt(L.avg(prev.map(x=>(x-mean)**2)));days[d].rollingMean=L.avg(days.slice(d-14,d).map(r=>r.performance));days[d].rollingSD=sigma;if(Math.abs(days[d].performance-predict(d)-mean)>3*Math.max(sigma,sd*.25,1e-8))anomalies.push(d);}
   const crossing=fit.slope< -1e-8?(limit-fit.intercept)/fit.slope:null;
   return {asset,rotating,days,wave,fs,fft,peak,fit,rmse,anomalies,crossing:crossing!==null&&crossing>=0?crossing:null,limit};
 }
 function lifetimeSamples(seed,shape=2,scale=1200,n=24){const r=L.random(seed);L.finite(shape,.3,12);L.finite(scale,10,1e5);L.integer(n,3,200);return Array.from({length:n},()=>[scale*(-Math.log1p(-Math.min(.9999999999,r.u())))**(1/shape),4-14*Math.log(Math.max(1e-8,r.u()))]);}
 function weibull(records,horizon){
   L.integer(records.length,3,200);L.finite(horizon,0,1e6);for(const row of records){if(row.length!==2)throw Error("uptime,repair");L.finite(row[0],1e-5,1e8);L.finite(row[1],0,1e6);}
   const log=records.map(r=>Math.log(r[0])),mx=Math.max(...log),mean=L.avg(log);
   const score=b=>{const w=log.map(v=>Math.exp(b*(v-mx)));return 1/b+mean-w.reduce((s,v,i)=>s+v*log[i],0)/w.reduce((s,v)=>s+v,0);};
   let lo=.01,hi=200;if(score(lo)*score(hi)>=0)throw Error(L.t("寿命样本无法在形状范围内识别 Weibull 参数。","The lifetime sample cannot identify Weibull shape in the supported range."));
   for(let it=0;it<70;it++){const b=(lo+hi)/2;if(score(b)>0)lo=b;else hi=b;}
   const shape=(lo+hi)/2,scale=Math.exp(mx+Math.log(L.avg(log.map(v=>Math.exp(shape*(v-mx)))))/shape);
   const mtbf=L.avg(records.map(r=>r[0])),mttr=L.avg(records.map(r=>r[1]));return {shape,scale,mtbf,mttr,availability:mtbf/(mtbf+mttr),survival:Math.exp(-((horizon/scale)**shape))};
 }
 // Top event: loss of common supply, or simultaneous failure of the primary and standby units.
 function faultTree(common,primary,standby){[common,primary,standby].forEach(x=>L.finite(x,0,1));return common+(1-common)*primary*standby;}
 return {equipment,spectrum,simulate,lifetimeSamples,weibull,faultTree};
})();if(typeof module!=="undefined")module.exports=Phase3Reliability;

globalThis.Phase3Math=(function(){
"use strict";
function bounded(x,lo,hi,name="input"){if(!Number.isFinite(x)||x<lo||x>hi)throw RangeError(`${name} ∉ [${lo}, ${hi}]`);return x;}
function bisect(f,a,b,tol=1e-9){let fa=f(a),fb=f(b);if(!Number.isFinite(fa+fb)||fa*fb>0)throw RangeError("Root not bracketed");if(!fa)return a;if(!fb)return b;for(let i=0;i<100;i++){const c=(a+b)/2,fc=f(c);if(!Number.isFinite(fc))throw RangeError("Nonfinite residual");if(Math.abs(fc)<tol||b-a<tol)return c;if(Math.sign(fc)===Math.sign(fa)){a=c;fa=fc;}else b=c;}return (a+b)/2;}
function rng(seed){let s=seed>>>0;return ()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return (s+.5)/4294967296;};}
function normal(r){return Math.sqrt(-2*Math.log(r()))*Math.cos(2*Math.PI*r());}
function quantile(sorted,p){bounded(p,0,1);if(!sorted.length)throw RangeError("Empty sample");const pos=p*(sorted.length-1),i=Math.floor(pos);return sorted[i]+(pos-i)*((sorted[i+1]??sorted[i])-sorted[i]);}
function rk4(f,t,y,h){const a=f(t,y),b=f(t+h/2,y+h*a/2),c=f(t+h/2,y+h*b/2),d=f(t+h,y+h*c);return y+h*(a+2*b+2*c+d)/6;}
function interpolate(xs,ys,x){if(xs.length<2||xs.length!==ys.length||xs.some((v,i)=>i&&v<=xs[i-1]))throw RangeError("Interpolation axis");bounded(x,xs[0],xs.at(-1));let j=1;while(j<xs.length-1&&xs[j]<x)j++;return ys[j-1]+(ys[j]-ys[j-1])*(x-xs[j-1])/(xs[j]-xs[j-1]);}
function integrate(xs,ys){if(xs.length!==ys.length||xs.length<2)throw RangeError("Integration axis");let s=0;for(let j=1;j<xs.length;j++){if(xs[j]<=xs[j-1])throw RangeError("Unordered axis");s+=(xs[j]-xs[j-1])*(ys[j-1]+ys[j])/2;}return s;}
function regress(x,y){if(x.length<2||x.length!==y.length)throw RangeError("Insufficient data");const mean=a=>a.reduce((s,n)=>s+n,0)/a.length,xb=mean(x),yb=mean(y),xx=x.reduce((s,v)=>s+(v-xb)**2,0);if(!xx)throw RangeError("No predictor variance");const slope=x.reduce((s,v,j)=>s+(v-xb)*(y[j]-yb),0)/xx,intercept=yb-slope*xb;return {slope,intercept,rmse:Math.sqrt(mean(x.map((v,j)=>(y[j]-slope*v-intercept)**2)))};}
function cg(multiply,b,tol=1e-10,max=500){const n=b.length,x=new Float64Array(n),r=Float64Array.from(b),p=r.slice(),dot=(a,c)=>a.reduce((s,v,j)=>s+v*c[j],0);let rr=dot(r,r),scale=Math.max(1,Math.sqrt(rr)),k=0;while(Math.sqrt(rr)>tol*scale&&k++<max){const ap=multiply(p),den=dot(p,ap);if(!(den>0))throw RangeError("Matrix must be positive definite");const alpha=rr/den;for(let j=0;j<n;j++){x[j]+=alpha*p[j];r[j]-=alpha*ap[j];}const next=dot(r,r);for(let j=0;j<n;j++)p[j]=r[j]+next/rr*p[j];rr=next;}if(Math.sqrt(rr)>tol*scale)throw RangeError("CG failed to converge");return {x,iterations:k,residual:Math.sqrt(rr)};}
function fvStep(amount,flux,dt){if(flux.length!==amount.length+1)throw RangeError("Face count");return Float64Array.from(amount,(v,i)=>v+dt*(flux[i]-flux[i+1]));}
function optimize1(f,lo,hi){for(let k=0;k<70;k++){let a=lo+(hi-lo)/3,b=hi-(hi-lo)/3;if(f(a)<f(b))hi=b;else lo=a;}return (lo+hi)/2;}
function gasDensity(pMPa,tempC,molarMass,z=1){return bounded(pMPa,1e-6,200)*1e6*molarMass/(8.314462618*(bounded(tempC,-270,650)+273.15)*z);}
return {bounded,bisect,rng,normal,quantile,rk4,interpolate,integrate,regress,cg,fvStep,optimize1,gasDensity,version:"3.0.0"};
})();
if(typeof module!=='undefined')module.exports=Phase3Math;

// Paired experiments. Input ranges keep the dense reference solvers small.
(()=>{
"use strict";
const G=GeoLab,J=JointStudy;
G.progress=()=>{};
const def=k=>Object.fromEntries(G.models[k].fields.map(([id,d])=>[id,d]));
const sum=a=>a.reduce((s,v)=>s+v,0), mean=a=>sum(a)/a.length;
function check(ok,why){if(!ok)throw Error(why)}
function flood(rate,ratio,cap){
 const points=Array.from({length:20},(_,i)=>[40+80*(i%5)+17*Math.sin(7*i),37.5+75*Math.floor(i/5)+16*Math.cos(4*i)]);
 const {edges,polygons}=J.voronoi(points,400,300),N=points.length,n=N*3,prod=n-1;
 const pv=Array.from({length:n},(_,i)=>polygons[i%N].area*4*.2);
 const kh=pv.map((_,i)=>120*Math.exp(.65*Math.sin(i*3.85)+.5*Math.cos(i*.25)));
 const links=[];
 for(let z=0;z<3;z++){
   for(const e of edges)links.push([z*N+e.i,z*N+e.j,.08527017312*4*e.len/e.d]);
   if(z)polygons.forEach((c,i)=>links.push([(z-1)*N+i,z*N+i,.08527017312*ratio*c.area/4]));
 }
 const sw=pv.map(()=>.2),frames=[],rows=[];
 let t=0,oil=0,steps=0,balance=0,continuity=0,cross=0;
 for(let frame=0;frame<=14;){
   const w=sw.map(s=>((s-.2)/.6)**2/.7),total=sw.map((s,i)=>w[i]+((.8-s)/.6)**2/3);
   const fw=w.map((v,i)=>v/total[i]),A=new Float64Array(n*n),b=new Float64Array(n);
   const conduct=links.map(([i,j,g])=>{
     const T=2*g/(1/(kh[i]*total[i])+1/(kh[j]*total[j]));
     A[i*n+i]+=T;A[j*n+j]+=T;A[i*n+j]-=T;A[j*n+i]-=T;
     return T;
   });
   A[n*n-1]+=1;b[0]=rate;b[prod]=-rate;
   const p=J.factor(A,n)(b);
   if(t===50*frame){
     rows.push([t,oil,fw[prod],p[0]-p[prod],balance]);
     frames.push({sw:sw.slice(),p:Array.from(p,v=>20+v)});
     frame++;continue;
   }
   const out=new Float64Array(n),water=new Float64Array(n);
   water[0]=rate;water[prod]=-fw[prod]*rate;out[prod]=rate;
   links.forEach(([i,j],a)=>{
     const q=conduct[a]*(p[i]-p[j]),u=q>0?i:j;
     out[u]+=Math.abs(q);b[i]-=q;b[j]+=q;
     water[i]-=q*fw[u];water[j]+=q*fw[u];
     if(i<N&&j>=N)cross+=q;
   });
   continuity=Math.max(continuity,...Array.from(b,Math.abs));
   check(continuity<rate*1e-7&&Math.abs(cross-rate)<rate*1e-7,"Flux imbalance");
   cross=0;
   const dt=Math.min(50*frame-t,cap,...pv.map((v,i)=>(.02*cap)*v/(out[i]||1e-15)));
   check(dt>0&&++steps<20000,"CFL");
   for(let i=0;i<n;i++)sw[i]+=water[i]*dt/pv[i];
   check(sw.every(s=>s>=.2-1e-9&&s<=.8+1e-9),"Sw");
   oil+=dt*rate*(1-fw[prod]);t+=dt;
   balance=Math.max(balance,Math.abs(sum(sw.map((s,i)=>(s-.2)*pv[i]))-oil));
 }
 return {points,polygons,pv,kh,frames,rows,steps,oil,balance,continuity};
}
function drive({rate,ratio},tick){
 const base=flood(rate,ratio,5);tick(1,2);
 const fine=flood(rate,ratio,2.5);tick(2,2);
 return {...fine,coarse:base.rows,coarseSteps:base.steps,delta:Math.abs(base.oil/fine.oil-1)*100,
   columns:["d","Np_m3","fw","dP_MPa","max_balance_m3","Np_5d_m3"],rows:fine.rows.map((r,i)=>[...r,base.rows[i][1]])};
}
function neural({ratio,epochs},tick){
 const rows=[],maps=[],v=def("layers");
 for(const contrast of [1/ratio,1,ratio])for(const seed of [37,38,39]){
   const a=G.run("layers",{...v,contrast,epochs,seed});
   rows.push([contrast,seed,a.metrics[0][1],a.metrics[2][1],a.checks[4][1],a.checks[3][1]]);
   maps.push(Array.from(a.maps[3].data));
   tick(rows.length,9);
 }
 return {v:{...v,epochs},columns:["R","seed","PINN_MPa","FD_MPa","FD_fine_MPa","residual"],rows,maps,
   worst:rows.reduce((j,r,i)=>r[2]>rows[j][2]?i:j,0),wins:rows.filter(r=>r[2]<r[3]).length};
}
function pulse(v,n,m,stop){
 // G.transport solves an inlet-zero scalar. Use deficit until shutoff,
 // then switch to concentration without changing stored tracer mass.
 const tracer={...v,Tin:0,Ti:1,cr:0,lambda:0};
 let old=Array(n*n).fill(1),input=0,output=0,error=0;
 const series=[];
 const r=G.thm(v,n,m,false,null,(j,f,o,dt)=>{
   let c=0;
   if(j){
     if(j===stop+1)old=old.map(x=>1-x);
     const next=G.transport(tracer,f,old,dt);
     old=next.temp;c=v.cin*(j<=stop?1-next.Tout:next.Tout);
     check(old.every(x=>x>=-1e-8&&x<=1+1e-8),"Tracer");
     if(j<=stop)input+=v.cin*f.Qin*dt/1000;
     output+=c*f.Qout*dt/1000;
   }
   const mass=v.phi*v.L*v.H*v.h*v.cin*(j<=stop?1-mean(old):mean(old))/1000;
   error=Math.max(error,Math.abs(mass-input+output));
   series.push([c,input,output,mass]);
 });
 return {rows:r.rows.map((a,i)=>[a[0],a[1],a[4],a[5],...series[i]]),error,energy:r.energy,flow:r.worstF,mechanics:r.worstM};
}
function carbon({gamma,stop},tick){
 const v={...def("carbon"),gamma};
 const ref=pulse({...v,gamma:0},10,24,stop*2);tick(1,3);
 const base=pulse(v,10,24,stop*2);tick(2,3);
 const fine=pulse(v,16,48,stop*4);tick(3,3);
 return {v,ref,base,fine,columns:["yr","Tout_C","GWh","u_mm","Cout_kg_m3","in_t","out_t","stock_t","stock_gamma0_t","stock_coarse_t","GWh_gamma0","GWh_coarse"],
   rows:base.rows.map((a,i)=>[...fine.rows[2*i],ref.rows[i][7],a[7],ref.rows[i][2],a[2]])};
}
function transfer({year},tick,fields=G.production){
 const ids=Object.keys(fields),scores=[],rows=[],models=["12M","Seasonal","EWMA","Arps"];
 const cache={};
 function forecast(id,y){return cache[id+y]??=G.rollYear(fields[id],y,{alpha:.24,maxD:.8})}
 function mae(f,k){return mean(f.actual.map((a,i)=>Math.abs(a-f.preds[k][i])))}
 for(const id of ids){
   const training=[];
   for(const src of ids.filter(x=>x!==id))for(let y=2020;y<year;y++)training.push(forecast(src,y));
   const loss=models.map((_,k)=>mean(training.map(f=>mae(f,k+1)/f.preds[1][0])));
   const k=loss.indexOf(Math.min(...loss))+1,f=forecast(id,year);
   scores.push({id,loss,model:models[k-1],mae:mae(f,k),base:mae(f,1),local:mae(f,0)});
   f.actual.forEach((a,j)=>rows.push([id,year*100+j+1,a,f.preds[k][j],f.preds[1][j],f.preds[0][j],models[k-1]]));
   tick(scores.length,ids.length);
 }
 return {columns:["field","YYYYMM","actual_Sm3_d","transfer_Sm3_d","12M_Sm3_d","local_Sm3_d","model"],models,scores,rows};
}
const specs={drive:[drive,{rate:[100,400],ratio:[.001,.2]}],neural:[neural,{ratio:[2,20],epochs:[50,2000]}],carbon:[carbon,{gamma:[0,150],stop:[1,12]}],transfer:[transfer,{year:[2022,2024]}]};
function run(id,v,tick=()=>{}){
 check(Object.hasOwn(specs,id),"Study");
 const [fn,ranges]=specs[id];
 for(const [k,[min,max]] of Object.entries(ranges))check(Number.isFinite(v[k])&&v[k]>=min&&v[k]<=max&&(id==="drive"||Number.isInteger(v[k])),k+" ∈ ["+min+", "+max+"]");
 const r=fn(v,tick);
 check(r.rows.every(row=>row.every(x=>typeof x==="string"||Number.isFinite(x))),"Nonfinite output");
 return r;
}
globalThis.Bench={run,transfer,pulse,flood};
onmessage=({data:{id,v}})=>{
 try{postMessage({result:run(id,v,(step,total)=>postMessage({step,total}))})}
 catch(e){postMessage({error:e.message})}
};
})();

"use strict";
(()=>{
 const fields={twophase:[
   ["k",127,50,210,1,"mD"],["phi",.219,.14,.30,.001,"–"],
   ["cells",2,0,3,1,"–"],["noise",1,0,2,.1,"–"],["seed",51,1,99999,1,"–"],
   ["hold",12,4,32,1,"–"],["weight",1,.1,5,.1,"–"]
 ]};
 const constants={length_m:100,velocity_m_d:.12,swc:.2,sor:.2,muOil_Pa_s:.003,muWater_Pa_s:.001,
   mD_m2:9.869233e-16,truthCells:160,meshes:[20,40,80,160],sample_d:5,intervals:40,
   pressureScale_MPa:.1,cutScale_pp:2,nearTolerance:.2};
 const {length_m:L,velocity_m_d:u,swc,sor,muOil_Pa_s:muO,muWater_Pa_s:muW,mD_m2:md,sample_d:period,
   intervals,pressureScale_MPa:P,cutScale_pp:C,nearTolerance:tol}=constants;
 const mobile=1-swc-sor,M=muO/muW;
 const square=x=>x*x;
 const denom=s=>M*s*s+(1-s)*(1-s);
 const flux=s=>M*s*s/denom(s);
 const kGrid=Array.from({length:33},(_,j)=>50+5*j);
 const phiGrid=Array.from({length:33},(_,j)=>(140+5*j)/1000);
 // With prescribed velocity and homogeneous k, transport is independent of k.
 // Solve once for each porosity and scale the pressure-drop numerator by 1/k.
 function forward(phi,N,keep=false,periods=intervals){
   if(!(phi>0&&phi<1&&Number.isInteger(N)&&N>=1&&N<=640&&Number.isInteger(periods)&&periods>=0&&periods<=intervals))
     throw Error("Invalid flood grid");
   const dx=L/N,dtCoefficient=u/(phi*mobile*dx);
   // f' = 2 M s(1-s)/denom², and denom >= M/(1+M).
   const speedBound=(1+M)**2/(2*M);
   const sub=Math.ceil(period*dtCoefficient*speedBound/.8),a=period*dtCoefficient/sub;
   const scale=muO*u*dx/(86400*md*1e6),s=new Float64Array(N);
   const samples=[],profiles=[];
   let waterOut=0,maxBalance=0;
   for(let j=0;j<=periods;j++){
     if(j){
       for(let it=0;it<sub;it++){
         let left=1;
         for(let i=0;i<N;i++){
           const right=flux(s[i]);
           s[i]+=a*(left-right);
           left=right;
         }
         waterOut+=left*u*period/sub;
       }
     }
     let sum=0,resistance=0;
     for(const x of s){
       if(!(x>=-1e-12&&x<=1+1e-12))throw Error("Nonphysical saturation");
       sum+=x;
       resistance+=1/denom(x);
     }
     const stored=phi*mobile*dx*sum,oilOut=j*period*u-waterOut;
     maxBalance=Math.max(maxBalance,Math.abs(oilOut-stored));
     samples.push([scale*resistance,100*flux(s[N-1]),waterOut,oilOut,stored]);
     if(keep)profiles.push(Array.from(s,x=>swc+x*mobile));
   }
   if(!(maxBalance<1e-8))throw Error("Water balance residual");
   return {samples,profiles,audit:{maxBalance,substeps:sub*periods,cflBound:a*speedBound,dx}};
 }
 function generate({phi,k,seed,noise}){
   const truth=forward(phi,constants.truthCells,true);
   let state=seed>>>0;
   const draw=()=>{state=(Math.imul(1664525,state)+1013904223)>>>0;return 2*state/4294967296-1};
   const observations=truth.samples.map(([p,cut])=>{
     const f=cut/100;
     return [p/k+noise*P*draw(),cut+noise*C*4*f*(1-f)*draw()];
   });
   return {truth,observations};
 }
 // Only the training section and solver settings enter the inversion. Later
 // production, hidden truth, noise amplitude and seed are never passed here.
 function estimate(train,N,weight){
   if(!constants.meshes.includes(N)||!(weight>=.1&&weight<=5)||!Array.isArray(train)||
       train.length<1||train.length>intervals+1||train.some(row=>!Array.isArray(row)||row.length!==2||
       !row.every(Number.isFinite)||row[0]<=0||row[1]<0||row[1]>100))throw Error("Invalid training data");
   const maps={joint:[],pressure:[],cut:[]};
   for(const [i,phi] of phiGrid.entries()){
     const {samples}=forward(phi,N,false,train.length-1);
     const eCut=train.reduce((s,[,z],j)=>s+square((samples[j][1]-z)/C),0)/train.length;
     for(const k of kGrid){
       const ePress=train.reduce((s,[z],j)=>s+square((samples[j][0]/k-z)/P),0)/train.length;
       maps.pressure.push(Math.sqrt(ePress));
       maps.cut.push(Math.sqrt(eCut));
       maps.joint.push(Math.sqrt(ePress+weight*eCut));
     }
     globalThis.reportProgress?.(i+1,phiGrid.length);
   }
   const fits={};
   for(const [mode,errors] of Object.entries(maps)){
     const min=Math.min(...errors),ids=[];
     for(const [j,val] of errors.entries())if(val<=min+tol)ids.push(j);
     const at=errors.indexOf(min);
     const por=j=>phiGrid[Math.floor(j/kGrid.length)],perm=j=>kGrid[j%kGrid.length];
     const span=a=>[Math.min(...a),Math.max(...a)];
     fits[mode]={J:min,at,k:mode==="cut"?null:perm(at),phi:por(at),
       near:ids.length,kSpan:span(ids.map(perm)),phiSpan:span(ids.map(por))};
   }
   return {fits,maps};
 }
 const rmse=a=>Math.sqrt(a.reduce((s,x)=>s+x*x,0)/a.length);
 function run(id,v){
   if(id!=="twophase"||!v||Object.keys(v).length!==fields.twophase.length)throw Error("Flood inputs");
   for(const [k,,lo,hi] of fields.twophase)
     if(!Number.isFinite(v[k])||v[k]<lo||v[k]>hi||(["seed","hold","cells"].includes(k)&&!Number.isInteger(v[k])))
       throw Error("Invalid "+k);
   const {truth,observations}=generate(v),N=constants.meshes[v.cells],train=observations.length-v.hold;
   const {fits,maps}=estimate(observations.slice(0,train),N,v.weight);
   const data={};
   for(const [mode,f] of Object.entries(fits)){
     const model=forward(f.phi,N,mode==="joint");
     data[mode]=model;
     const test=observations.slice(train);
     f.testP=f.k===null?null:rmse(test.map(([p],j)=>model.samples[train+j][0]/f.k-p));
     f.testCut=rmse(test.map(([,z],j)=>model.samples[train+j][1]-z));
   }
   const b=fits.joint;
   const rows=observations.map(([p,c],j)=>{
     const a=data.joint.samples[j],d=data.pressure.samples[j],e=truth.samples[j];
     return [period*j,p,a[0]/b.k,d[0]/fits.pressure.k,c,a[1],d[1],data.cut.samples[j][1],
       e[0]/v.k,e[1],a[2],a[3],a[4],Number(j>=train)];
   });
   return {rows,columns:["day","obs_MPa","joint_MPa","pressure_only_MPa","obs_cut_pct","joint_cut_pct",
     "pressure_only_cut_pct","cut_only_cut_pct","truth_MPa","truth_cut_pct","water_out_m3_m2","oil_out_m3_m2",
     "water_stored_increment_m3_m2","test"],
     metrics:[b.k,b.phi,b.testP,b.testCut],fits,maps,constants,kGrid,phiGrid,cells:N,
     lastTrain:(train-.5)*period,train,truth:truth.profiles,joint:data.joint.profiles,
     audit:{truth:truth.audit,joint:data.joint.audit}};
 }
 globalThis.TwophaseLab={fields,run,forward,generate,estimate,flux,constants};
})();

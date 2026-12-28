"use strict";
(()=>{
 const fields={neural:[
   ["well",1,0,6,1,""],["hidden",16,6,24,1,"–"],["epochs",24,3,48,1,"–"],
   ["lr",.003,.0001,.01,.0001,"–"],["pe",1,0,1,1,""],["seed",51,1,99999,1,"–"],["cross",0,0,1,1,""]
 ]};
 const {names,forest,scores,uniqueWells}=LogLab;
 const ids=n=>Array.from({length:n},(_,i)=>i);
 const zeros=n=>new Float64Array(n);
 const argmax=a=>a.indexOf(Math.max(...a));
 function random(seed){
   let state=seed;
   return ()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
 }
 function network(sizes,rng){
   // Dense output-major matrices. Each row ends in its bias.
   let total=0;
   const layers=sizes.slice(1).map((out,i)=>{
     const input=sizes[i],base=total;
     total+=out*(input+1);
     return {input,out,base,y:zeros(out),delta:zeros(out)};
   });
   const weights=zeros(total),gradient=zeros(total),last=layers.at(-1);
   for(const {input,out,base} of layers){
     const a=Math.sqrt(6/(input+out));
     for(let j=0;j<out;j++)for(let i=0;i<input;i++)weights[base+j*(input+1)+i]=a*(2*rng()-1);
   }
   function forward(x,label){
     for(const layer of layers){
       const {input,out,base,y}=layer;
       for(let j=0;j<out;j++){
         const w=base+j*(input+1);
         let z=weights[w+input];
         for(let i=0;i<input;i++)z+=weights[w+i]*x[i];
         y[j]=layer===last?z:Math.tanh(z);
       }
       x=y;
     }
     let offset=-Infinity,sum=0;
     for(let j=0;j<x.length;j++)offset=Math.max(offset,x[j]);
     const d=offset-x[label];
     for(let j=0;j<x.length;j++)sum+=(x[j]=Math.exp(x[j]-offset));
     for(let j=0;j<x.length;j++)x[j]/=sum;
     return d+Math.log(sum);
   }
   function backward(x,label){
     for(let j=0;j<last.out;j++)last.delta[j]=last.y[j]-Number(j===label);
     for(let k=layers.length-1;k>=0;k--){
       const {input,out,base,delta}=layers[k],prev=layers[k-1];
       const a=k?prev.y:x;
       if(k)prev.delta.fill(0);
       for(let j=0;j<out;j++){
         const w=base+j*(input+1),s=delta[j];
         for(let i=0;i<input;i++){
           gradient[w+i]+=a[i]*s;
           if(k)prev.delta[i]+=weights[w+i]*s;
         }
         gradient[w+input]+=s;
       }
       if(k)for(let i=0;i<input;i++)prev.delta[i]*=1-a[i]*a[i];
     }
   }
   return {weights,gradient,forward,backward,probs:last.y};
 }
 function fit(train,valid,v,progress){
   const features=["GR","ILD_log10","DeltaPHI","PHIND","PE"].slice(0,v.pe?5:4);
   const mean=features.map((_,j)=>train.reduce((s,row)=>s+row[j+1],0)/train.length);
   const sigma=mean.map((m,j)=>Math.sqrt(train.reduce((s,row)=>s+(row[j+1]-m)**2,0)/train.length));
   if(!sigma.every(s=>s>0&&Number.isFinite(s)))throw Error("MLP · σ");
   const encode=r=>mean.map((m,j)=>(r[j+1]-m)/sigma[j]);
   const sample=r=>[encode(r),r[6]-1];
   const a=train.map(sample),b=valid.map(sample),order=ids(a.length);
   const sizes=[features.length,v.hidden,Math.ceil(v.hidden/2),9],rng=random(v.seed);
   const net=network(sizes,rng),{weights,gradient}=net;
   const m=zeros(weights.length),u=zeros(weights.length),curve=[],batch=64;
   let iteration=0,bestLoss=Infinity,bestEpoch=0,best;
   const loss=set=>set.reduce((s,row)=>s+net.forward(row[0],row[1]),0)/set.length;
   for(let epoch=1;epoch<=v.epochs;epoch++){
     for(let i=order.length-1;i>0;i--){
       const j=Math.floor(rng()*(i+1)),temp=order[i];order[i]=order[j];order[j]=temp;
     }
     for(let start=0;start<a.length;start+=batch){
       const end=Math.min(start+batch,a.length);
       gradient.fill(0);
       for(let i=start;i<end;i++){
         const [x,y]=a[order[i]];
         net.forward(x,y);net.backward(x,y);
       }
       iteration++;
       const mBias=1-.9**iteration,uBias=1-.999**iteration;
       for(let j=0;j<weights.length;j++){
         const g=gradient[j]/(end-start);
         m[j]=.9*m[j]+.1*g;u[j]=.999*u[j]+.001*g*g;
         weights[j]-=v.lr*(m[j]/mBias)/(Math.sqrt(u[j]/uBias)+1e-8);
       }
     }
     const training=loss(a),validation=loss(b);
     if(!Number.isFinite(training+validation))throw Error("MLP · loss");
     curve.push([epoch,training,validation]);
     if(validation<bestLoss){best=weights.slice();bestEpoch=epoch;bestLoss=validation}
     progress(epoch);
   }
   weights.set(best);
   return {encode,net,summary:{features,mean,sigma,sizes,curve,bestEpoch,batch,iterations:iteration,parameters:weights.length}};
 }
 function run(id,v,raw=GeoLab.wells){
   if(id!=="neural"||!v||typeof v!=="object"||Array.isArray(v)||Object.keys(v).length!==fields.neural.length)
     throw Error("MLP · input");
   for(const [k,,lo,hi] of fields.neural)if(!Number.isFinite(v[k])||v[k]<lo||v[k]>hi||(k!=="lr"&&!Number.isInteger(v[k])))throw Error(k);
   const wells=uniqueWells(raw);
   for(const name of names){
     const samples=wells[name];
     if(!samples.length||samples.some(row=>row.length!==7||!row.every(Number.isFinite)||
           !Number.isInteger(row[6])||row[6]<1||row[6]>9))throw Error("Invalid logs · "+name);
   }
   const total=(v.epochs+1)*(v.cross?names.length:1);
   if(!v.cross)return trial(v,raw,wells,i=>globalThis.reportProgress?.(i,total));
   // Refit every transformation and model per holdout. Never reuse a checkpoint.
   let detail;
   const folds=names.map((_,well)=>{
     const offset=well*(v.epochs+1);
     const r=trial({...v,well},raw,wells,i=>globalThis.reportProgress?.(offset+i,total));
     if(well===v.well)detail=r;
     return [r.well,r.validation,r.n,r.bestEpoch,...r.metrics];
   });
   const mean=detail.metrics.map((_,j)=>folds.reduce((s,a)=>s+a[4+j],0)/folds.length);
   return {...detail,folds,meanAcrossWells:mean,foldColumns:["test","validation","n","epoch","MLP_pct","macroF1_pct","RF_pct","majority_pct"]};
 }
 function trial(v,raw,wells,progress){
   const well=names[v.well],validation=names[(v.well+1)%names.length];
   const training=names.filter(name=>name!==well&&name!==validation);
   const train=training.flatMap(name=>wells[name]),valid=wells[validation],test=wells[well];
   const {encode,net,summary}=fit(train,valid,v,progress);
   // Train the forest on precisely the same five wells and channels.
   const rfConfig={trees:31,leaf:5,levels:10,pe:v.pe,seed:v.seed};
   const rf=forest(train,rfConfig,v.well);
   const freq=ids(9).fill(0);for(const row of train)freq[row[6]-1]++;
   const majority=argmax(freq)+1;
   const cm=ids(9).map(()=>ids(9).fill(0));
   let rfHits=0,baseHits=0;
   const rows=test.map(row=>{
     net.forward(encode(row),0);
     const p=Array.from(net.probs,x=>100*x),pred=argmax(p)+1,truth=row[6];
     const [rfPred]=rf.predict(rf.encode(row));
     cm[truth-1][pred-1]++;
     rfHits+=Number(rfPred===truth);baseHits+=Number(majority===truth);
     return [row[0]*.3048,p[pred-1],...row.slice(1,6),truth,pred,rfPred,+ (truth!==pred),...p];
   });
   const {accuracy,macro,perClass}=scores(cm),codes=perClass.map(r=>r[0]),n=rows.length;
   const metrics=[accuracy,macro,100*rfHits/n,100*baseHits/n];
   if(!metrics.every(Number.isFinite)||!rows.every(row=>row.every(Number.isFinite)))throw Error("MLP · output");
   progress(v.epochs+1);
   return {...summary,model:{activation:"tanh",output:"softmax",layout:"layer,out,in+bias",weights:Array.from(net.weights)},
     well,n,training,validation,nTrain:train.length,nValid:valid.length,cm,codes,perClass,rfConfig,majority,metrics,rows,
     columns:["depth_m","max_softmax_pct","GR","ILD_log10","DeltaPHI","PHIND","PE","label","MLP","RF","error_flag",...codes.map(c=>"pct_"+c)],
     source:{url:"https://github.com/seg/tutorials-2016/blob/master/1610_Facies_classification/training_data.csv",
       sha256:"8a74b444a165ce2ff97b11b5cf3c8b3fb796078d79f27b18b279d4e6b653be83",excluded:"Recruit F9",
       rawRows:names.reduce((s,k)=>s+raw[k].length,0),uniqueRows:train.length+valid.length+test.length}};
 }
 globalThis.NeuralLab={fields,run,network,random};
})();

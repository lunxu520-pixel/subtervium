"use strict";
(()=>{
 const names=Object.keys(GeoLab.wells),codes=["SS","CSiS","FSiS","SiSh","MS","WS","D","PS","BS"];
 const fields={logs:[
   ["well",1,0,6,1,""],["trees",31,9,81,2,""],["levels",10,2,15,1,""],
   ["leaf",5,2,30,1,""],["pe",1,0,1,1,""],["seed",51,1,99999,1,""]
 ]};
 const features=["GR","ILD_log10","DeltaPHI","PHIND","PE"];
 const range=n=>Array.from({length:n},(_,i)=>i);
 const maxClass=a=>a.indexOf(Math.max(...a));
 const sum=a=>a.reduce((s,x)=>s+x,0);
 // The seven-well subset contains three exact repeats at formation contacts.
 // Keep each physical sample once in both training and evaluation.
 function uniqueWells(raw){
   return Object.fromEntries(names.map(name=>[name,raw[name].filter((row,i,a)=>{
     if(!i||row[0]>a[i-1][0])return true;
     if(!row.every((x,j)=>x===a[i-1][j]))throw Error("Conflicting depth · "+name+" · "+row[0]);
     return false;
   })]));
 }
 function forest(train,v,fold){
   let state=(v.seed+fold*1000003)>>>0;
   const rand=n=>Math.floor((state=(Math.imul(1664525,state)+1013904223)>>>0)/4294967296*n);
   const n=train.length,p=v.pe?5:4;
   // Quantile cut points come solely from six training wells.
   const cuts=range(p).map(f=>{
     const col=train.map(row=>row[1+f]).sort((a,b)=>a-b);
     return [...new Set(range(31).map(i=>col[Math.floor(n*(i+1)/32)]))];
   });
   function encode(row){return cuts.map((c,f)=>{let i=0;while(i<c.length&&row[1+f]>c[i])i++;return i})}
   const bins=train.map(encode),labels=train.map(r=>r[6]-1);
   function grow(subset,depth){
     const freq=new Int32Array(9);
     for(const i of subset)freq[labels[i]]++;
     const k=maxClass(freq),m=subset.length;
     if(freq[k]===m||m<2*v.leaf||depth>=v.levels)return k;
     // Weighted Gini gain is proportional to the increase in Σ n_class²/n_node.
     const f=rand(p),other=rand(p-1);
     let gain=1e-10,axis,threshold;
     const sq=freq.reduce((s,x)=>s+x*x,0);
     for(const a of [f,other>=f?other+1:other]){
       const hist=new Int32Array(32*9);
       for(const i of subset)hist[bins[i][a]*9+labels[i]]++;
       let left=0,l2=0,r2=sq;
       const counts=new Int32Array(9);
       for(let b=0;b<cuts[a].length;b++){
         for(let j=0;j<9;j++){
           const h=hist[9*b+j];if(!h)continue;
           l2+=h*(2*counts[j]+h);r2+=h*(h-2*(freq[j]-counts[j]));
           counts[j]+=h;left+=h;
         }
         if(left<v.leaf||m-left<v.leaf)continue;
         const g=l2/left+r2/(m-left)-sq/m;
         if(g>gain){axis=a;threshold=b;gain=g}
       }
     }
     if(axis===undefined)return k;
     const l=[],r=[];
     for(const i of subset)(bins[i][axis]<=threshold?l:r).push(i);
     return [axis,threshold,grow(l,depth+1),grow(r,depth+1)];
   }
   const roots=range(v.trees).map(()=>grow(Array.from({length:n},()=>rand(n)),0));
   function predict(x){
     const votes=new Int32Array(9);
     for(let node of roots){
       while(typeof node!=="number")node=node[x[node[0]]<=node[1]?2:3];
       votes[node]++;
     }
     const k=maxClass(votes);
     return [k+1,100*votes[k]/v.trees];
   }
   return {encode,predict};
 }
 function scores(cm){
   let correct=0,total=0;
   const f=[];
   const perClass=cm.map((row,i)=>{
     const n=sum(row),m=sum(cm.map(a=>a[i])),tp=row[i];
     correct+=tp;total+=n;
     if(m+n)f.push(2*tp/(m+n));
     return [codes[i],n,m,n+m?200*tp/(n+m):null];
   });
   return {accuracy:100*correct/total,macro:100*sum(f)/f.length,perClass};
 }
 function trial(wells,v,fold,inspect){
   const train=names.filter((_,j)=>j!==fold).flatMap(name=>wells[name]);
   const test=wells[names[fold]],model=forest(train,v,fold);
   const samples=test.map(model.encode),cm=range(9).map(()=>range(9).fill(0));
   const freq=range(9).fill(0);train.forEach(row=>freq[row[6]-1]++);
   const rows=test.map((row,i)=>{
     const [pred,pct]=model.predict(samples[i]),truth=row[6];cm[truth-1][pred-1]++;
     return [row[0]*.3048,pct,...row.slice(1,6),truth,pred,+(pred!==truth)];
   });
   const {accuracy,macro,perClass}=scores(cm);
   const summary={well:names[fold],n:test.length,accuracy,macro,majority:100*sum(cm[maxClass(freq)])/test.length};
   if(!inspect)return summary;
   // Feature perturbation is a post-fit diagnostic. No threshold is selected here.
   const shifts=range(samples[0].length).map(j=>{
     const drops=[.25,.5,.75].map(f=>{
       const off=Math.floor(samples.length*f);
       let hits=0;
       for(let i=0;i<samples.length;i++){
         const x=[...samples[i]];x[j]=samples[(i+off)%samples.length][j];
         hits+=+(model.predict(x)[0]===test[i][6]);
       }
       return accuracy-100*hits/test.length;
     });
     return [features[j],sum(drops)/drops.length,...drops];
   });
   return {...summary,training:train.length,cm,perClass,shifts,rows};
 }
 function run(id,v){
   if(id!=="logs"||!v)throw Error("logs");
   for(const [k,,lo,hi] of fields.logs)if(!Number.isInteger(v[k])||v[k]<lo||v[k]>hi)throw Error(k);
   const wells=uniqueWells(GeoLab.wells);
   let chosen;
   const folds=names.map((_,i)=>{
     const r=trial(wells,v,i,i===v.well);
     if(i===v.well)chosen=r;
     globalThis.reportProgress?.(i+1,names.length);
     return [r.well,r.n,r.accuracy,r.macro,r.majority];
   });
   return {...chosen,codes,folds,columns:["depth_m","winner_vote_pct",...features,"label","predicted","error_flag"],
    metrics:[chosen.accuracy,chosen.macro,chosen.majority,sum(folds.map(a=>a[2]))/folds.length],
    source:{rawRows:names.reduce((s,k)=>s+GeoLab.wells[k].length,0),uniqueRows:chosen.n+chosen.training,url:"https://github.com/seg/tutorials-2016/blob/master/1610_Facies_classification/training_data.csv",
      sha256:"8a74b444a165ce2ff97b11b5cf3c8b3fb796078d79f27b18b279d4e6b653be83",excluded:"Recruit F9"}};
 }
 globalThis.LogLab={fields,run,trial,forest,scores,names,uniqueWells};
})();
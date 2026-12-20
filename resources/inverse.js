"use strict";
(() => {
  // Normal-incidence time-domain synthetic training experiment, 81 x 2 ms.
  // Normalized reflectivity is invariant to the absolute impedance scale.
  // Fixed random hidden features: Huang, Zhu & Siew, Neurocomputing 70 (2006).
  // Linearized baseline: https://pylops.readthedocs.io/en/v2.7.1/tutorials/poststack.html
  const N = 81, DT = .002, TOP = 6, WIDTH = 64, VALID = 24, BLIND = 32;
  const fields = {inverse: [
    ["freq",32,15,65,1,"Hz"],["noise",5,0,40,1,"%"],
    ["train",160,40,400,20,""],["seed",37,1,99999,1,""]
  ]};
  const seq = (n, f) => Array.from({length:n}, (_,i) => f(i));
  const zeros = n => new Float64Array(n);
  function check(ok, message) {
    if (!ok) throw new RangeError("inverse: " + message);
  }
  function parameters(input) {
    check(input && typeof input === "object" && !Array.isArray(input),"parameters");
    const v = Object.fromEntries(fields.inverse.map(([k,d])=>[k,d]));
    for (const key of Object.keys(input)) {
      check(Object.hasOwn(v,key),key);
      v[key] = input[key];
    }
    for (const [k,,min,max] of fields.inverse) {
      check(Number.isInteger(v[k]) && v[k]>=min && v[k]<=max, k+" "+min+"–"+max);
    }
    return v;
  }

  // One contiguous, non-overlapping PRNG block per geological model.
  // Training 0..399, validation 400..423, blind 424..455, feature bank 456.
  // Each block is 8192 draws; even the hidden layer consumes <5300 draws.
  function random(seed, block) {
    const step = 0x6d2b79f5;
    let state = (Math.imul(seed,0x9e3779b1) + Math.imul(block*8192,step)) >>> 0;
    return () => {
      let t = state = (state + step) >>> 0;
      t = Math.imul(t ^ (t>>>15), t|1);
      t ^= t + Math.imul(t ^ (t>>>7), t|61);
      return (((t ^ (t>>>14))>>>0)+.5)/4294967296;
    };
  }
  function dot(a,b) {
    let acc = 0;
    for (let i=0; i<a.length; i++) acc += a[i]*b[i];
    return acc;
  }
  function mse(a,b) {
    let s=0;
    for (let i=0; i<a.length; i++) s+=(a[i]-b[i])**2;
    return s/a.length;
  }
  // W[t][j] is the wavelet at sample t from the j+1 interface.
  function wavelet(freq) {
    return seq(N,i=>Float64Array.from({length:N-1},(_,j)=>{
      const a=(Math.PI*freq*DT*(i-j-1))**2;
      return (1-2*a)*Math.exp(-a);
    }));
  }
  function synth(z,W) {
    const reflect=seq(N-1,j=>(z[j+1]-z[j])/(z[j+1]+z[j]));
    return W.map(row=>dot(row,reflect));
  }
  function forward(z,freq) {
    check(z?.length===N && Array.from(z).every(v=>v>0&&Number.isFinite(v)),"Z");
    check(Number.isFinite(freq) && freq>0,"f");
    return synth(z,wavelet(freq));
  }
  function sample(v,W,index) {
    const rnd=random(v.seed,index);
    let end=5+Math.floor(9*rnd()), value=TOP;
    const z=seq(N,i=>{
      if(i===end){
        end+=4+Math.floor(12*rnd());
        value=TOP*Math.exp(.15*i/N+.6*(rnd()-.5));
      }
      return value;
    });
    const clean=synth(z,W);
    const sigma=v.noise/100*Math.sqrt(dot(clean,clean)/N);
    const trace=clean.map(x=>x+sigma*Math.sqrt(-2*Math.log(rnd()))*Math.cos(2*Math.PI*rnd()));
    return {z,clean,trace};
  }

  // Cholesky of XᵀX + λI. Solve one right-hand side per output coordinate.
  function gram(X) {
    const n=X[0].length, A=seq(n,()=>zeros(n));
    for (const row of X) for (let i=0; i<n; i++) {
      const a=A[i], value=row[i];
      for (let j=0; j<=i; j++) a[j]+=value*row[j];
    }
    return A;
  }
  function regularized(A,lambda) {
    const n=A.length,L=seq(n,()=>zeros(n));
    for(let i=0;i<n;i++)for(let j=0;j<=i;j++) {
      let s=A[i][j];
      for(let k=0;k<j;k++) s-=L[i][k]*L[j][k];
      if(i===j) {
        check(s+lambda>0,"Cholesky");
        L[i][i]=Math.sqrt(s+lambda);
      } else L[i][j]=s/L[j][j];
    }
    return rhs=>{
      const x=Float64Array.from(rhs);
      for(let i=0;i<n;i++){
        for(let j=0;j<i;j++)x[i]-=L[i][j]*x[j];
        x[i]/=L[i][i];
      }
      for(let i=n-1;i>=0;i--){
        for(let j=i+1;j<n;j++)x[i]-=L[j][i]*x[j];
        x[i]/=L[i][i];
      }
      return x;
    };
  }
  function pin(logZ) {
    const z=TOP*Math.exp(logZ);
    check(Number.isFinite(z)&&z>0,"Z reconstruction");
    return z;
  }
  // Ridge readout from [bias, raw trace, tanh hidden features] to log(Z/Z0).
  // Only pressure-independent synthetic training profiles supply labels.
  function learned(training,seed) {
    const rnd=random(seed,456);
    const features=seq(WIDTH,()=>Float64Array.from({length:N+1},()=>2*rnd()-1));
    function encode(d) {
      const x=[1,...d.map(q=>q*10)];
      return [...x,...features.map(a=>Math.tanh(dot(a,x)/3))];
    }
    const X=training.map(m=>encode(m.trace)), A=gram(X);
    const B=seq(N-1,()=>zeros(X[0].length));
    for(let i=0;i<training.length;i++)for(let j=0;j<N-1;j++){
      const y=Math.log(training[i].z[j+1]/TOP);
      for(let k=0;k<X[i].length;k++)B[j][k]+=X[i][k]*y;
    }
    return lambda=>{
      const weights=B.map(regularized(A,lambda));
      return d=>{
        const x=encode(d);
        return [TOP,...weights.map(row=>pin(dot(row,x)))];
      };
    };
  }
  function physics(W) {
    const A=gram(W);
    return lambda=>{
      const solve=regularized(A,lambda);
      return d=>{
        const rhs=zeros(N-1);
        for(let i=0;i<N;i++)for(let j=0;j<N-1;j++)rhs[j]+=W[i][j]*d[i];
        // Small-contrast log impedance integration, anchored at Z0.
        let cumulative=0;
        return [TOP,...Array.from(solve(rhs),r=>pin(cumulative+=2*r))];
      };
    };
  }
  function tune(factory,lambdas,validation) {
    const grid=[];
    let best=Infinity,predict,chosen;
    for(const lambda of lambdas) {
      const candidate=factory(lambda);
      const rmse=Math.sqrt(validation.reduce((s,m)=>s+mse(candidate(m.trace),m.z),0)/validation.length);
      check(Number.isFinite(rmse),"validation");
      grid.push({lambda,rmse});
      if(rmse<best){best=rmse;predict=candidate;chosen=lambda}
    }
    return {predict,grid,chosen};
  }

  function run(id,input={}) {
    check(id==="inverse","model");
    const v=parameters(input),W=wavelet(v.freq);
    const training=seq(v.train,i=>sample(v,W,i));
    const validation=seq(VALID,i=>sample(v,W,400+i));
    const ai=tune(learned(training,v.seed),[.0001,.01,.1,1,10],validation);
    const baseline=tune(physics(W),[.0001,.001,.01,.1,1],validation);
    // Blind data are generated only after selection of both hyperparameters.
    const scores=[];
    let rows,scaleMismatch=0;
    for(let i=0;i<BLIND;i++) {
      const {z,trace,clean}=sample(v,W,424+i);
      const a=ai.predict(trace),b=baseline.predict(trace);
      const da=synth(a,W),db=synth(b,W);
      const errors=[mse(z,a),mse(z,b),mse(trace,da),mse(trace,db)];
      scores.push(errors.map(Math.sqrt));
      if(!i){
        rows=seq(N,j=>[j*2,z[j],a[j],b[j],trace[j],da[j],db[j],clean[j]]);
        scaleMismatch=Math.sqrt(mse(clean,synth(z.map(q=>q*2),W)));
      }
    }
    const metrics=seq(4,j=>Math.sqrt(scores.reduce((s,row)=>s+row[j]**2,0)/BLIND));
    check(metrics.every(Number.isFinite),"held-out score");
    return {columns:["t_ms","Z_true","Z_AI","Z_Tikhonov","trace_observed","trace_AI","trace_Tikhonov","trace_clean"],
      rows,metrics,seed:v.seed,counts:{train:v.train,validation:VALID,test:BLIND},top:TOP,
      lambdaAI:ai.chosen,lambdaPhysics:baseline.chosen,validation:{ai:ai.grid,physics:baseline.grid},
      testRMSE:scores,scaleMismatch};
  }
  globalThis.InverseLab={fields,run,forward};
})();

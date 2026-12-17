// The month index starts at zero. All input rates are monthly mean bbl/d.
function arps(t, qi, di, b) {
  return qi * Math.exp(b === 0 ? -di*t : -Math.log1p(b*di*t)/b);
}

function sample(well) {
  return Array.from({length:48}, (_, t) => {
    const base = well === "A" ? arps(t,820,.085,.7) : arps(t,610,.052,.25);
    const noise = 1 + .028*Math.sin(t*2.33) + .017*Math.cos(t*1.47);
    const event = well === "B" && t >= 32 ? 1 + .45*Math.exp(-(t-32)/12) : 1;
    return Math.round(base*noise*event*10)/10;
  });
}

// Grid-search nominal monthly decline. The optimal log(qi) at a fixed
// decline and exponent equals the mean log residual against unit qi.
function fitArps(train, b) {
  let best = {loss:Infinity};
  for (let k=1; k<=300; k++) {
    const di = k/1000;
    const levels = train.map((q,t)=>Math.log(q/arps(t,1,di,b)));
    const mean = levels.reduce((sum,v)=>sum+v,0)/levels.length;
    const loss = levels.reduce((sum,v)=>sum+(v-mean)**2,0);
    if (loss < best.loss) best = {loss,di,qi:Math.exp(mean)};
  }
  return best;
}

// Fit a one-lag autoregression on log rates by ridge least squares.
// During holdout each forecast feeds the next step. No holdout labels enter training.
function fitRidge(train) {
  const log = train.map(Math.log);
  const mean = a=>a.reduce((sum,v)=>sum+v,0)/a.length;
  const x = log.slice(0,-1), y = log.slice(1);
  const mx = mean(x), my = mean(y);
  const covariance = x.reduce((sum,v,i)=>sum+(v-mx)*(y[i]-my),0);
  const variance = x.reduce((sum,v)=>sum+(v-mx)**2,0);
  const slope = covariance/(variance+.01);
  return {slope, intercept:my-slope*mx};
}

function analyze(obs, hold, b) {
  const n = obs.length-hold;
  const train = obs.slice(0,n);
  const {qi,di} = fitArps(train,b);
  const ridge = fitRidge(train);
  const engineering = obs.map((_,t)=>arps(t,qi,di,b));
  const ml = Array(n-1).fill(null).concat(train[n-1]);
  for (let t=n;t<obs.length;t++)
    ml.push(Math.exp(ridge.intercept + ridge.slope*Math.log(ml[t-1])));
  const mae = pred=>obs.slice(n).reduce((sum,v,i)=>sum+Math.abs(v-pred[n+i]),0)/hold;
  const baseline = train[n-1];
  const maeBase = obs.slice(n).reduce((sum,value)=>sum+Math.abs(value-baseline),0)/hold;
  return {n,qi,di,ridge,ml,engineering,baseline,maeBase,maeA:mae(engineering),maeM:mae(ml)};
}
if (typeof module !== "undefined") module.exports = {arps,sample,analyze};

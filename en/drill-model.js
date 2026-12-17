// Generated from ../drill-model.js by localization/scripts.py.
"use strict";
// Rows: start depth (ft), retained feet, median ROP, WOB, rotary speed, flow.
// A test interval supplies observed operating conditions only. Its ROP stays hidden.
function drillTest(rows, fraction, k=5, cols=[3,4,5]) {
  const split=Math.floor(rows.length*fraction);
  const train=rows.slice(0,split);
  if(k<1 || split<k || split>=rows.length) throw new Error("Insufficient intervals for training or validation.");
  const scales=cols.map(c=>{
    const mean=train.reduce((s,r)=>s+r[c],0)/split;
    return Math.sqrt(train.reduce((s,r)=>s+(r[c]-mean)**2,0)/split)||1;
  });
  const estimates=rows.slice(split).map((row,i)=>{
    const neighbors=train.map((example,index)=>{
      const dist=cols.reduce((sum,c,j)=>sum+((row[c]-example[c])/scales[j])**2,0);
      return {dist,index};
    }).sort((a,b)=>a.dist-b.dist).slice(0,k);
    const rates=neighbors.map(n=>train[n.index][2]).sort((a,b)=>a-b);
    const mid=Math.floor(k/2);
    const prediction=k%2 ? rates[mid] : (rates[mid-1]+rates[mid])/2;
    return {prediction,baseline:rows[split+i-1][2],error:Math.abs(prediction-row[2]),nearest:neighbors[0].index,
      neighbors:neighbors.map(n=>({index:n.index,distance:Math.sqrt(n.dist)}))};
  });
  const mae=estimates.reduce((s,v)=>s+v.error,0)/estimates.length;
  const base=estimates.reduce((s,v,i)=>s+Math.abs(v.baseline-rows[split+i][2]),0)/estimates.length;
  const worst=estimates.reduce((best,v,i)=>v.error>estimates[best].error?i:best,0);
  return {split,estimates,mae,base,worst:split+worst};
}
if(typeof module!=="undefined") module.exports=drillTest;

function validationCsv(rows, fit) {
  const records = [["from_ft","to_ft_exclusive","valid_feet","wob_klbf","rpm","flow_gpm",
    "observed_ft_h","knn_ft_h","previous_ft_h","knn_absolute_error_ft_h","baseline_absolute_error_ft_h",
    "nearest_training_start_ft","training_segments","source_doi","license"]];
  fit.estimates.forEach((estimate,index)=>{
    const [depth,count,observed,wob,rpm,flow] = rows[fit.split+index];
    records.push([depth,depth+50,count,wob,rpm,flow,observed,estimate.prediction,estimate.baseline,
      estimate.error,Math.abs(estimate.baseline-observed),rows[estimate.nearest][0],fit.split,
      "10.15121/1452735","CC BY 4.0"]);
  });
  return records.map(fields=>fields.join(",")).join("\r\n")+"\r\n";
}
if (typeof module!=="undefined") module.exports.validationCsv=validationCsv;

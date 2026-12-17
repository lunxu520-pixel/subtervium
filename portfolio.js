"use strict";
const homepageFit = drillTest(forgeBins, 0.7);
const interval = forgeBins[homepageFit.worst];
const estimate = homepageFit.estimates[homepageFit.worst-homepageFit.split];
document.getElementById("caseDepth").textContent = interval[0].toLocaleString("en-US")+"–"+(interval[0]+50).toLocaleString("en-US")+" ft · 默认切分的最大误差井段";
const comparison = [
  ["实测钻速",interval[2],"observed"],
  ["近邻预测",estimate.prediction,"predicted"],
  ["上段基准",estimate.baseline,"baseline"]
];
const max = Math.max(...comparison.map(item=>item[1]));
for (const [label,value,type] of comparison) {
  const row = document.createElement("div");
  row.className = "barRow "+type;
  row.innerHTML = "<div><span>"+label+"</span><strong>"+value.toFixed(2)+"</strong></div><div class='rail'><i></i></div>";
  row.querySelector("i").style.width = (100*value/max)+"%";
  document.getElementById("caseBars").append(row);
}

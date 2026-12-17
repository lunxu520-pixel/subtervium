// Generated from ../history.js by localization/scripts.py.
// CSV schema: two unambiguous fields, with optional quotes and UTF-8 BOM.
function parseHistory(text) {
  const lines = text.trim().split(/\r?\n/);
  const fields = line => line.split(",").map(v => v.trim().replace(/^"([^"]*)"$/, "$1"));
  if (fields(lines[0]).join(",").toLowerCase() !== "month,rate_bbl_d")
    throw new Error("Expected the header month,rate_bbl_d. Download the example to check the format.");
  const count = lines.length - 1;
  if (count < 15 || count > 1200) throw new Error("Provide 15–1,200 consecutive months, with at least 12 training months and 3 holdout months.");
  const dates = [], rates = [];
  let previous;
  lines.slice(1).forEach((line, i) => {
    const cells = fields(line);
    const [month, raw] = cells;
    if (cells.length !== 2 || !/^\d{4}-(0[1-9]|1[0-2])$/.test(month))
      throw new Error("Row " + (i+2) + " has an invalid format. Use YYYY-MM for the month.");
    const index = Number(month.slice(0,4))*12 + Number(month.slice(5));
    if (i && index !== previous+1) throw new Error("Row " + (i+2) + " breaks the monthly sequence. Check for missing, duplicate or out-of-order months.");
    const rate = Number(raw);
    if (!/^(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(raw) || !Number.isFinite(rate) || rate <= 0)
      throw new Error("Row " + (i+2) + " needs a positive oil rate. For zero production, review shut-in records and select a continuous producing period.");
    dates.push(month); rates.push(rate); previous=index;
  });
  return {dates,rates};
}

function forecastCSV(dates, rates, fit, b) {
  const rows = [["month","phase","rate_bbl_d","arps_bbl_d","ridge_bbl_d","baseline_bbl_d","b","di_per_month","qi_bbl_d"]];
  rates.forEach((rate,i)=>{
    const test = i>=fit.n;
    rows.push([dates[i],test?"validation":"training",rate,fit.engineering[i],test?fit.ml[i]:"",test?fit.baseline:"",b,fit.di,fit.qi]);
  });
  return rows.map(row=>row.join(",")).join("\r\n")+"\r\n";
}
if (typeof module !== "undefined") module.exports = {parseHistory,forecastCSV};

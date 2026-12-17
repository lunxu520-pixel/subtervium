// CSV schema: two unambiguous fields, with optional quotes and UTF-8 BOM.
function parseHistory(text) {
  const lines = text.trim().split(/\r?\n/);
  const fields = line => line.split(",").map(v => v.trim().replace(/^"([^"]*)"$/, "$1"));
  if (fields(lines[0]).join(",").toLowerCase() !== "month,rate_bbl_d")
    throw new Error("表头应为 month,rate_bbl_d，可下载示例查看格式。");
  const count = lines.length - 1;
  if (count < 15 || count > 1200) throw new Error("请提供 15 至 1200 个连续月份，至少预留 12 个月训练、3 个月验证。");
  const dates = [], rates = [];
  let previous;
  lines.slice(1).forEach((line, i) => {
    const cells = fields(line);
    const [month, raw] = cells;
    if (cells.length !== 2 || !/^\d{4}-(0[1-9]|1[0-2])$/.test(month))
      throw new Error("第 " + (i+2) + " 行格式有误，月份请用 YYYY-MM。");
    const index = Number(month.slice(0,4))*12 + Number(month.slice(5));
    if (i && index !== previous+1) throw new Error("第 " + (i+2) + " 行月份不连续，请检查缺月、重复或行序。");
    const rate = Number(raw);
    if (!/^(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(raw) || !Number.isFinite(rate) || rate <= 0)
      throw new Error("第 " + (i+2) + " 行日产油量须为正数。零产量月份请结合停井记录另选连续生产段。");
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

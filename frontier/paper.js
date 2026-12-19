"use strict";
// Only numeric outputs and known series names enter this manuscript.
globalThis.fieldPaper=(r,hash,dataHash)=>{
 const land=r.dataset===0,entity=land?"state":"field",column=land?"State":"Field";
 const study=land?"in three inland US states":"at three North Sea fields";
 const desc=land?"statewide crude oil volumes":"net oil volumes by field";
 const transform=land?"We multiplied monthly totals in thousands of barrels by 1,000 to recover barrels. We divided these volumes":"We divided monthly volumes in standard cubic metres";
 const limits=land?"Statewide totals combine many wells, regions and operating conditions. Their aggregate decline curves cannot identify any individual reservoir’s performance.":"The three fields have distinct operating histories.";
 const sources=land?"Monthly crude oil production by US state, in thousands of barrels.\n\n"+r.sources.map((url,i)=>r.matrix[i][0]+" · "+url).join("\n\n"):"FactPages. Monthly net oil by field, NLOD 2.0. "+r.sources[0];
 const f=x=>x.toFixed(2),years=r.years.join(", "),n=r.scores.length;
 const table=(cols,rows)=>[cols,cols.map(()=>"---"),...rows].map(row=>"| "+row.join(" | ")+" |").join("\n");
 const low=r.scores.reduce((a,b)=>b.delta<a.delta?b:a);
 const high=r.scores.reduce((a,b)=>b.delta>a.delta?b:a);
 const effect=r.effect<0?"lower":r.effect>0?"higher":"equal";
 const range=r.lo<=0&&r.hi>=0?"The resampled range includes zero. These observations do not resolve the sign of a general advantage.":"The range excludes zero within this limited resampling exercise. It cannot establish out-of-sample superiority.";
 return `# Forecasting monthly oil production a year ahead ${study}

Research draft · automated analysis · independent review required

## Abstract

We compared a tuned exponentially weighted moving average (EWMA) with a trailing twelve-month mean, a seasonal forecast and an Arps decline model. We evaluated ${r.rows.length} monthly observations across ${n} ${entity}-years. EWMA reduced mean absolute error (MAE) relative to the trailing mean in ${r.wins} of ${n} comparisons. Its mean normalized MAE was ${effect} (paired difference ${f(r.effect)} percentage points). ${range}

## Question and data

Does the EWMA forecast reduce the equally weighted mean normalized MAE relative to the trailing mean? We used the bundled January 2015 to December 2024 ${desc} for ${r.matrix.map(a=>a[0]).join(", ")} [1]. ${transform} by calendar days, including leap days, to obtain daily rates in ${r.unit}. The calculations retain the sign of recorded production. No simulated measurements enter this analysis.

## Methods

Each January (${years}) we trained on all preceding months since January 2015 and issued twelve forecasts without updating within that year [2]. For EWMA the initial level equals the first observation. Each subsequent level is α times the latest observation plus (1 − α) times the previous level. The final level forecasts every horizon. We selected α from ${r.candidates.join(", ")} by minimizing average MAE on the two preceding calendar years, each fitted only on earlier data. Ties use the first candidate.

The primary comparator forecasts the unweighted average daily rate over the last twelve monthly records. Seasonal forecasts repeat last year's corresponding month. Arps fits interval-averaged decline rates by least squares with nominal decline D in [0, 0.8] per year and exponent b in [0, 1], including the exponential limit [3]. These two comparisons are descriptive.

For each ${entity}-year, MAE is the mean of twelve absolute forecast errors. Define Δ as 100 times (MAE_EWMA − MAE_12M) divided by the training window's trailing twelve-month mean. Negative Δ favours EWMA. We averaged Δ equally across ${entity}s and then years. To examine sensitivity to year composition we enumerated all ${r.draws} ordered resamples of ${r.years.length} calendar years with replacement, retaining all three ${entity}s together within each year. The empirical 2.5th and 97.5th percentiles of the resulting means were ${f(r.lo)} and ${f(r.hi)} percentage points.

## Results

Table 1. Average annual MAE (${r.unit}). Each ${entity}-year has equal weight within a ${entity}.

${table([column,"EWMA","12M","Seasonal","Arps"],r.matrix.map(([field,...a])=>[field,...a.map(f)]))}

Table 2. Paired errors (${r.unit}) by evaluation year. The denominator for Δ uses only pre-forecast production.

${table(["Year",column,"α","EWMA MAE","12M MAE","Δ (pp)"],r.scores.map(a=>[a.year,a.name,a.alpha,f(a.errors[0]),f(a.errors[1]),f(a.delta)]))}

The smallest observed Δ was ${f(low.delta)} pp for ${low.name} in ${low.year}. The largest was ${f(high.delta)} pp for ${high.name} in ${high.year}.

## Discussion and limitations

${range} Only ${r.years.length} test years contribute to the resampling distribution. Overlapping training windows and serial dependence weaken the interpretation of year resampling. The ${entity}s are a convenience sample. ${limits} Repeated changes to the test window make this an exploratory study. Production totals do not identify shut-ins, facility changes or reservoir mechanisms. This analysis describes historical errors and cannot establish a causal effect or predict the economics of deployment.

## Reproducibility

Test years: ${years}. Input module SHA-256: ${dataHash}. Solver bundle SHA-256: ${hash}. No random draw is used. The companion JSON contains unrounded metrics, raw input volumes, all monthly forecasts and validation losses. Reproduce the run at https://lunxu520-pixel.github.io/subtervium/frontier.html#field with dataset ${r.dataset} (${study}) and the same start and end years.

## References

1. ${sources}

2. Hyndman, R. J. and Athanasopoulos, G. Forecasting: Principles and Practice, 3rd ed. Time series cross-validation. https://otexts.com/fpp3/tscv.html

3. Arps, J. J. (1945). Analysis of Decline Curves. https://doi.org/10.2118/945228-G
`;
};

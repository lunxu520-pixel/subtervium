"use strict";
// Narrative and comparisons use only the current worker record. No remote model or citation generation.
(()=>{
 const en=x=>x.split("|")[1]||x.split("|")[0];
 const num=x=>Number(x.toPrecision(7)).toString();
 const table=(headers,rows)=>[headers,headers.map(()=>"---"),...rows].map(a=>"| "+a.join(" | ")+" |").join("\n");
 const sections={
   wells(r,v){
     const [d,a,b,c]=r.metrics;
     const scores=[a,b,c],best=["partially pooled","separate","shared-slope"].filter((_,i)=>scores[i]===Math.min(...scores)).join(" and ");
     const bounds=r.details.filter(w=>w.params[0].edge).length;
     return [
       "Partial pooling of annual gas decline across eight Lakeshore wells",
       `We tested the predictive effect of regularizing well-specific slopes. Across ${8*v.hold} held-out well-years, RMSE was ${num(a)} Mcf/yr for partial pooling, ${num(b)} for separate fits and ${num(c)} for the shared slope. The lowest error in this split occurred for the ${best} fit.`,
       `The snapshot covers 192 calendar-year gas reports for Ripley, Medina formation, 2001–2024. One Mcf is 1,000 cubic feet. We used 2001–${2024-v.hold} to estimate parameters. The final ${v.hold} years were reserved for scoring. The objective combines well-normalized squared errors with a quadratic penalty in slope space. All slopes and the center were searched at ${r.spacing} yr⁻¹ increments. Each shared-slope fit retains a distinct amplitude.`,
       `For API ${r.well}, D = ${num(d)} yr⁻¹. The common penalty center ${r.center===null?"is unidentified at zero weight":"was "+num(r.center)+" yr⁻¹"}. ${bounds} joint slopes touched a search limit. RMSE below is computed per well in Mcf/yr.\n\n`+
       table(["API","Joint D (yr⁻¹)","Joint","Separate","Shared","Test months active"],r.details.map(w=>[w.api,num(w.params[0].D),...w.rmse.map(num),w.months.slice(-v.hold).reduce((x,y)=>x+y,0)+"/"+(12*v.hold)])),
       `Comparing multiple weights on this same holdout turns it into a tuning set. Confirm the ranking on a new cohort or later release. Snapshot SHA-256 ${r.source.sha256}.`
     ];
   },
   mesh(r,v){
     const [out,ref,,steady]=r.metrics;
     return [
       "A transient flow benchmark on a conforming matrix–fracture mesh",
       `At day ${v.days}, computed discharge was ${num(out)} m³/d with the selected aperture and ${num(ref)} m³/d in the intact control. The signed difference was ${num(out-ref)} m³/d.`,
       `The calculation used ${r.grid.N} matrix cells, ${r.grid.F} interface polygons and ${r.steps} time steps. The control preserves the matrix geometry. The steady analytical discharge is a limit for the transient under fixed forcing.`,
       `The modeled discharge differs from the steady limit of ${num(steady)} m³/d by ${num(out-steady)} m³/d at the endpoint. The relative balance residual was ${num(r.audit.imbalance)} for the chosen aperture and ${num(r.controlAudit.imbalance)} in the control.`,
       "The transient difference from steady state includes physical storage. Check time and space refinement separately before interpreting early fluxes. A single smooth plane does not represent an observed fracture network."
     ];
   },
   physics(r,v){
     const a=r.analytical,[D,err,pinn,control]=r.metrics;
     return [
       "Estimating hydraulic diffusivity from sparse synthetic pressure histories",
       `In a single-mode diffusion test, the physics-informed network estimated D = ${num(D)} m²/s (absolute relative error ${num(err)}%). Held-out RMSE was ${num(pinn)} kPa with the equation, ${num(control)} kPa without it and ${num(a.testRMSE)} kPa for a one-parameter analytical fit.`,
       `We used ${r.observations.length} synthetic pressure observations. Evaluation used ${r.testN} noiseless interior values from day 1.2 through day 2. The differential residual was enforced over the full domain including the evaluation times, with no late pressure labels in training.`,
       `The analytical least-squares fit gave D = ${num(a.D)} m²/s. Intersecting admissible values under the known error bound gives [${a.interval.map(num).join(", ")}] m²/s. The network estimate falls ${a.consistent?"inside":"outside"} this interval.${r.atBound?" The estimate touched a search bound.":""}`,
       "The admissible interval assumes a known waveform and strict bounds on noise. It has no probabilistic coverage guarantee. Repeat over different seeds and weights to check sensitivity."
     ];
   },
   partition(r,v){
     const [recovered,control,loss,formed]=r.metrics;
     return [
       "Hydrogen recovery under finite gas–water exchange and aqueous reaction",
       `For a ${v.hold}-day shut-in, predicted recovery was ${num(recovered)}% with reaction enabled and ${num(control)}% in the passive control. The signed change was ${num(recovered-control)} percentage points.`,
       `The calculation used ${v.cells} cells and ${r.steps} substeps. The prescribed rates are scenario inputs. An otherwise identical passive tracer isolates the effect of reaction.`,
       `Reaction consumed ${num(loss)}% of injected hydrogen and generated ${num(formed)} mol of methane. Maximum hydrogen and carbon balance errors were ${num(r.audit.maxH)} and ${num(r.audit.maxC)} mol.`,
       "Recovery also depends on inventory and distal outflow. The reaction sink alone cannot explain all unrecovered hydrogen. This dilute fixed-saturation benchmark does not predict storage pressure or phase mobility."
     ];
   }
 };
 globalThis.TerraReport=({id,v,result:r,revision,synthetic},baseline,g,view,pack)=>{
   const describe=sections[id]||globalThis.RidgeSections?.[id];
   const [title,abstract,method,results,limits]=describe(r,v);
   const inputs=ResourceBuild.fields[id].map(([k,,,,,u],i)=>[en(g.params[i]),g.choices?.[k]?en(g.choices[k][v[k]]):v[k],u]);
   const metrics=g.metrics.map(([label,u],i)=>[en(label),num(r.metrics[i]),u]);
   const [chart,u,...cols]=g.views[view];
   const figure=`${en(chart)} (${u}) against ${en(g.x[0])}. Series in the current run include ${cols.map(c=>en(g.cols[c-1])).join(", ")}.`;
   return [
     "# "+title,
     "**Automatically assembled research draft · not peer reviewed**  \n"+(synthetic?"Synthetic computational experiment.":"Public production records with modeled estimates."),
     "## Abstract",abstract,
     "## Data and methods",method,en(g.note),"    "+g.eq.replace(/\n/g,"\n    "),
     table(["Input","Value","Unit"],inputs),
     "## Results",results,table(["Metric","Estimate","Unit"],metrics),
     pack?"![Selected plot](figure.svg)\n\nFigure 1. "+figure:"Selected plot. "+figure,
     "## Limitations and follow-up",limits,
     "## Reproducibility",`Study ${id}. Solver SHA-256 ${revision}. ${r.rows.length} sampled abscissae. The ZIP export includes the raw record, solver and replay command. ${baseline?"A pinned run is included separately in the archive. Metrics above refer to the current run.":""}`,
     "## References",g.refs.map(([name,url],i)=>`${i+1}. [${name}](${url})`).join("\n")
   ].join("\n\n")+"\n";
 };
})();

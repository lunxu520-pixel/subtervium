"use strict";
(()=>{
 const n=x=>Number(x.toPrecision(7)).toString();
 globalThis.RidgeSections={
   crosswell(r,v){
     const {rmse,mae,n:count}=r.summary;
     const names=["Nearest analogs","Persistence","Five-year mean"];
     const winner=a=>names.filter((_,i)=>a[i]===Math.min(...a)).join(" and ");
     return [
       "Cross-well analogs for forecasting annual gas output at Lakeshore",
       `We evaluated four-year predictions starting in ${v.start} over ${count} reported well-years. ${winner(rmse)} attained the lowest RMSE. ${winner(mae)} attained the lowest MAE. The two criteria emphasize different parts of the error distribution.`,
       `The public panel spans 2001–2024. Each target contributed its own five-year context as a query. The candidate archive contained ${r.windows} complete windows through ${v.start-1} before excluding the query well. We selected ${v.neighbors} distinct other wells for each target. No target-well outcomes or contemporaneous donor reports entered the analog library. We forecast ${r.folds.length} wells and omitted ${4*r.folds.length-count} missing reports from the error calculation.`,
       names.map((name,i)=>`${name} yielded RMSE ${n(rmse[i])} and MAE ${n(mae[i])} Mcf/yr.`).join(" ")+` One Mcf is 1,000 cubic feet. The displayed diagnostic well is API ${r.well}. The CSV covers all forecast cases.`,
       `Forecasts from the same field share operational and calendar effects. Performance on this cohort does not establish transfer to new areas. Changing K after inspecting the outcomes makes this an exploratory comparison. Source snapshot SHA-256 ${r.source.sha256}.`
     ];
   },
   network(r,v){
     const [out,ref,vol,steady]=r.metrics;
     return [
       "Transient flow across intersecting fractures in a porous block",
       `At ${v.days} days the outlet flow was ${n(out)} m³/d for the chosen intersection contact and ${n(ref)} m³/d with cross-fracture contact disabled. The signed difference was ${n(out-ref)} m³/d.`,
       `The mesh contained ${r.grid.N} matrix cells and ${r.grid.F} fracture cells. The solver advanced ${r.steps} steps. The comparison preserves the fracture geometry, in-plane flow and exchange with the matrix.`,
       `Cumulative outlet volume was ${n(vol)} m³. Steady discharge was ${n(steady)} m³/d. Relative volume balance residuals were ${n(r.audit.imbalance)} and ${n(r.controlAudit.imbalance)}.`,
       "Grid alignment and idealized contact restrict interpretation. Check both grid and time refinement before interpreting early discharge. The disconnected crossings can still communicate through matrix flow."
     ];
   },
   twophase(r,v){
     const [k,phi,p,c]=r.metrics;
     return [
       "Identifiability from pressure drop and water cut in a synthetic waterflood",
       `The joint inversion gave ${n(k)} mD and porosity ${n(phi)}. The generating values were ${v.k} mD and ${v.phi}. Held-out RMSE was ${n(p)} MPa in pressure drop and ${n(c)} percentage points in water cut.`,
       `Synthetic truth used ${r.constants.truthCells} cells. Candidate predictions used ${r.cells} cells. The search evaluated ${r.kGrid.length*r.phiGrid.length} parameter pairs on the first ${r.train} observations. The remaining ${v.hold} samples were withheld.`,
       `The pressure-only fit yielded a water-cut test RMSE of ${n(r.fits.pressure.testCut)} percentage points. With water cut alone, the error was ${n(r.fits.cut.testCut)} percentage points and permeability was unidentifiable.`,
       "At imposed total velocity the saturation equation contains no absolute homogeneous permeability. Grid mismatch, measurement error and parameter spacing can all bias the estimates. Check the objective surface for nonunique solutions."
     ];
   },
   planar(r,v){
     const [D,err,pinn,control]=r.metrics,a=r.analytical;
     return [
       "Two-dimensional pressure diffusion inferred with a physics-informed neural network",
       `The network inferred D = ${n(D)} m²/s, an absolute relative error of ${n(err)}%. Late-time RMSE was ${n(pinn)} kPa with physics and ${n(control)} kPa for the network trained without the equation term.`,
       `The training set contained ${r.observations.length} synthetic pressure samples. The equation was enforced throughout the domain, including late times without pressure labels. Evaluation used ${r.testN} analytical interior values from ${r.constants.testStart_d} days through day 2.`,
       `Fitting the known modal solution directly yielded D = ${n(a.D)} m²/s and late-time RMSE ${n(a.testRMSE)} kPa. The PINN estimate fell ${a.consistent?"inside":"outside"} the feasible range [${a.interval.map(n).join(", ")}] m²/s under the imposed noise bound.`,
       "The analytical control uses the known initial modes. This single synthetic training run cannot establish general accuracy for heterogeneous media. The feasibility bounds are deterministic and have no confidence level."
     ];
   },
   seismic(r,v){
     const [peak,control,p,delta]=r.metrics;
     return [
       "A synthetic pressure-driven rate response to interrupted geothermal injection",
       `At ${v.radius} m, the maximum normalized rates were ${n(peak)} for split injection and ${n(control)} for continuous injection. Both histories injected ${n(r.volume)} m³.`,
       `Hydraulic diffusivity was ${n(r.D)} m²/s. Internal integration used ${r.dt*24} h steps. We integrated both rate histories over the same ${r.rows.at(-1)[0]} days.`,
       `Peak excess pressure during the split experiment was ${n(p)} MPa. The normalized rate peaked at day ${n(r.peakDay)} for split injection and day ${n(r.referencePeakDay)} for continuous injection. Integrated excesses were ${n(delta)} and ${n(r.controlArea-r.rows.at(-1)[0])} background-equivalent days.`,
       "The normalized rate is a response of an idealized population. It gives no local event probability or magnitude. Results depend on exposure time, constitutive assumptions and assumed hydraulic properties and provide no operational guidance."
     ];
   }
 };
})();

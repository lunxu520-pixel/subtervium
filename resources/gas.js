// Independent educational benchmarks in SI, with conversions only at input/output.
// Geometry, stresses and gas constants are synthetic assumptions, not field records.
(() => {
  "use strict";
  const fields = {
    fracture: [
      ["a",60,5,200,1,"m"], ["h",18,2,80,1,"m"],
      ["E",28,5,90,1,"GPa"], ["nu",.24,.05,.45,.01,"–"],
      ["p0",3,.1,10,.1,"MPa"], ["C",.015,0,.2,.001,"mm/√s"],
      ["minutes",20,1,240,1,"min"]
    ],
    tight: [
      ["pe",32,2,60,1,"MPa"], ["pw",9,.5,50,.5,"MPa"],
      ["k",.12,.001,1,.001,"mD"], ["h",14,1,80,1,"m"],
      ["skin",3,0,30,.5,"–"], ["sens",.035,0,.12,.005,"MPa⁻¹"],
      ["beta",4,0,100,.5,"10¹⁰ m⁻¹"]
    ],
    shale: [
      ["pi",30,2,60,1,"MPa"], ["pf",5,.5,50,.5,"MPa"],
      ["VL",4,0,20,.1,"Sm³/t"], ["PL",6,.5,25,.5,"MPa"],
      ["tau",120,0,3000,1,"d"], ["phi",.06,.01,.2,.01,"–"],
      ["days",720,1,3650,1,"d"]
    ]
  };
  for (const spec of Object.values(fields)) {
    spec.forEach(Object.freeze);
    Object.freeze(spec);
  }
  Object.freeze(fields);
  const series = fn => Array.from({length:101}, (_,i) => fn(i / 100,i));
  const gas = Object.freeze({Z:.9, T:333, ps:101325, Ts:288.15, Zs:1});
  // p * Q_res = gamma * Q_std. Pressures in Pa, temperatures in K.
  const gamma = gas.ps * gas.Z * gas.T / (gas.Zs * gas.Ts);

  // Sneddon-Elliott plane-strain opening and Carter flux per face C/sqrt(t).
  // DOI 10.1007/s12182-019-0317-7 and 10.1007/s11831-021-09653-z.
  // Constant rectangular footprint, no propagation, no compressibility,
  // no spurt. All surfaces start leaking at t=0. Stop loss at closure.
  function fracture({a,h,E,nu,p0,C,minutes}) {
    const plane = E * 1e9 / (1 - nu * nu), initial = 4 * p0 * 1e6 * a / plane;
    const V0 = Math.PI * a * h * initial / 2;
    const rows = series(f => {
      const minutesElapsed = minutes * f;
      const loss = Math.min(V0, 8 * a * h * C * 1e-3 * Math.sqrt(60 * minutesElapsed));
      const remaining = V0 - loss, ratio = remaining / V0;
      const w = initial * 1000 * ratio;
      return [minutesElapsed, w, w * Math.sqrt(.75), p0 * ratio, remaining, loss];
    });
    const last = rows.at(-1);
    const profile = series(f => {
      const x = 2 * f - 1, shape = Math.sqrt(1 - x * x);
      return [x * a, initial * 1000 * shape, last[1] * shape];
    });
    return {
      columns:["t_min","w_center_mm","w_at_half_mm","p_net_MPa","stored_m3","lost_m3"],
      rows, metrics:[V0,last[1],last[3],last[5]],
      profileColumns:["x_m","w0_mm","wEnd_mm"], profile
    };
  }

  // Steady isothermal radial Forchheimer model. DOI 10.1007/s13202-021-01222-1.
  // dp/dr = μv/k + βρv² ; v = gamma*q/(2πrh p) ; ρ = M p/(ZRT).
  // Integrate 2p dp over rw..re. Skin is attached to the Darcy term only.
  // Effective k at mean drawdown is a scenario assumption, not a calibration.
  function tight({pe,pw,k,h,skin,sens,beta}) {
    if (!(pe > pw)) throw new RangeError("pe > pw");
    const re = 300, rw = .1, mu = .015e-3, M = .016043, R = 8.314462618;
    const H = gamma / (2 * Math.PI * h);
    const A0 = 2 * mu * H * (Math.log(re/rw) + skin) / (k * 9.869233e-16);
    const B = 2 * beta * 1e10 * M / (gas.Z * R * gas.T) * H * H * (1/rw - 1/re);
    const rows = series(f => {
      const dd = f * (pe - pw), p = pe - dd;
      const dp2 = dd * (pe + p) * 1e12;
      const factor = Math.exp(-sens * dd / 2), A = A0 / factor;
      const darcy = dp2 / A0, sensitive = dp2 / A;
      // Rationalized positive root avoids cancellation and is exact at β=0.
      const q = 2 * dp2 / (A + Math.sqrt(A*A + 4*B*dp2));
      return [dd, darcy*86400, sensitive*86400, q*86400, p, k*factor];
    });
    const last = rows.at(-1);
    return {
      columns:["drawdown_MPa","q_base_Sm3_d","q_sensitive_Sm3_d","q_forchheimer_Sm3_d","pwf_MPa","k_eff_mD"],
      rows, metrics:[last[3],last[1],100*(1-last[3]/last[1]),last[5]],
      constants:{...gas,re,rw,mu_Pa_s:mu,M_kg_mol:M,R_J_mol_K:R}
    };
  }

  // Linear driving force relaxation to a Langmuir target.
  // DOI 10.1007/s11242-025-02257-2 (sorption background), PII S138589472101370X
  // (LDF method). No coupled diffusion, re-adsorption hysteresis or well model.
  // tau*dD/dt + D = L(pi) - L(p(t)). Integrate exactly for each linearly
  // interpolated equilibrium release. D measures cumulative desorption.
  function shale({pi,pf,VL,PL,tau,phi,days}) {
    if (!(pi > pf)) throw new RangeError("pi > pf");
    const rhoBulk = 2.45, Sw = .30, A0 = VL*pi/(PL+pi);
    const F0 = phi * (1-Sw) * pi * 1e6 / (rhoBulk * gamma);
    const initial = A0 + F0;
    const substeps = 16, n = 100 * substeps;
    const ratio = tau === 0 ? Infinity : days/(n*tau);
    const gain = -Math.expm1(-ratio);
    const ramp = ratio < 1e-4 ? ratio*(.5-ratio*(1/6-ratio/24)) : 1-gain/ratio;
    let D = 0, previous = 0;
    const rows = series((f,i) => {
      if (i) for (let j=1; j<=substeps; j++) {
        const dp = (pi-pf) * (((i-1)*substeps+j)/n);
        const target = VL*PL*dp/((PL+pi)*(PL+pi-dp));
        D = tau === 0 ? target : D + gain*(previous-D) + ramp*(target-previous);
        previous = target;
      }
      const releasedFree = F0 * ((pi-pf)*f/pi);
      return [days*f,previous,D,releasedFree,releasedFree+D,pi-(pi-pf)*f,A0-D];
    });
    const last = rows.at(-1);
    return {
      columns:["day","desorbed_eq_Sm3_t","desorbed_kin_Sm3_t","free_release_Sm3_t","total_release_Sm3_t","p_MPa","adsorbed_Sm3_t"],
      rows, metrics:[initial,last[2],last[3],100*last[4]/initial],
      constants:{...gas,rhoBulk_t_m3:rhoBulk,Sw},substeps
    };
  }

  function run(id,v) {
    if (!Object.hasOwn(fields,id)) throw new RangeError("GasLab: model");
    if (!v || typeof v !== "object" || Array.isArray(v)) throw new TypeError("GasLab: input");
    for (const [key,,lo,hi] of fields[id]) {
      if (!Number.isFinite(v[key]) || v[key]<lo || v[key]>hi) {
        throw new RangeError(key + " ∈ [" + lo + ", " + hi + "]");
      }
    }
    const result = ({fracture,tight,shale})[id](v);
    const finiteRow = row => row.every(Number.isFinite);
    if (!result.rows.every(finiteRow) || !finiteRow(result.metrics) ||
        (result.profile&&!result.profile.every(finiteRow))) throw new Error(id + " · nonfinite");
    return result;
  }
  globalThis.GasLab = Object.freeze({fields,run});
})();

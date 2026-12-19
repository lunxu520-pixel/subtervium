// Vertical pair screening in SI-derived oilfield units.
// Steady radial resistance with skin: Dake, Fundamentals of Reservoir
// Engineering, eq. 4.27. Displacement: Buckley–Leverett and Welge (1952).
// The endpoint-resistance approximation and square pattern are assumptions
// of this experiment. The BL solution does not feed back to the well rates.
(() => {
  "use strict";
  const defaults = Object.freeze({
    spacing: 240, k: 12, h: 12, phi: 0.16, dp: 10,
    rate: 30, skin: 2, muOil: 3, days: 3650
  });
  const bounds = Object.freeze({
    spacing: [80, 1200], k: [0.01, 100], h: [1, 100], phi: [0.03, 0.4],
    dp: [0.1, 30], rate: [1, 1000], skin: [0, 20], muOil: [0.5, 30],
    days: [1, 36500]
  });
  Object.values(bounds).forEach(Object.freeze);
  const constants = Object.freeze({
    rw: 0.1, Swi: 0.20, Sor: 0.25, Bo: 1.2, muW: 0.6, krw: 0.30, kro: 0.80,
    // 1 mD in m², pressure in MPa, viscosity in cP, time in d.
    darcy: 9.869233e-16 * 1e6 / 1e-3 * 86400
  });
  const {rw, Swi, Sor, Bo, muW, krw, kro, darcy} = constants;
  const columns = Object.freeze([
    "day", "oil75", "oil100", "oil125", "fw75", "fw100", "fw125",
    "x75", "x100", "x125"
  ]);

  function parameters(input) {
    if (!input || typeof input !== "object" || Array.isArray(input)) {
      throw new TypeError("OnshoreStudy: parameters");
    }
    for (const key of Object.keys(input)) {
      if (!Object.hasOwn(bounds, key)) throw new TypeError("OnshoreStudy: " + key);
    }
    const v = {...defaults, ...input};
    for (const [key, [min, max]] of Object.entries(bounds)) {
      if (!Number.isFinite(v[key]) || v[key] < min || v[key] > max) {
        throw new RangeError(key + " ∈ [" + min + ", " + max + "]");
      }
    }
    return v;
  }

  function pattern(v, spacing) {
    // The effective radial extent is D for both terms, consistent with the
    // leading log(D/rw) potential of a balanced pair in a uniform medium.
    const common = (Math.log(spacing / rw) + v.skin) / (2 * Math.PI * darcy * v.k * v.h);
    const ri = common * muW / krw, rp = common * v.muOil / kro;
    const capacity = v.dp / (ri + rp), q = Math.min(capacity, v.rate);
    const area = spacing ** 2, pv = v.phi * v.h * area;
    const ooip = pv * (1 - Swi) / Bo, mobilePV = pv * (1 - Swi - Sor);
    const movable = mobilePV / Bo, mobility = (krw / muW) / (kro / v.muOil);
    // f(s) = M s² / [M s² + (1-s)²], s = (Sw-Swi)/(1-Swi-Sor).
    // f'(s*)=f(s*)/s* gives s*=1/sqrt(1+M) and shock speed below.
    const shock = 1 / Math.sqrt(1 + mobility);
    const speed = (1 + Math.sqrt(1 + mobility)) / 2;
    const bt = mobilePV / (q * speed);
    return {
      spacing, capacity, q, dpI: ri * q, dpP: rp * q, dpRequired: v.rate * (ri + rp),
      area, pv, ooip, movable, mobility, shock, bt
    };
  }

  function atDay(plan, day) {
    const {spacing, movable, mobility: M, shock, q, bt, ooip} = plan;
    const tau = day * q / (movable * Bo);
    let oil = day * q / Bo, waterCut = 0;
    if (day >= bt) {
      // The branch s in [s*,1] is monotone. At breakthrough use the
      // right-hand limit of water cut. Oil production remains continuous.
      let lo = shock, hi = 1;
      for (let i = 0; i < 55; i++) {
        const s = (lo + hi) / 2, den = M * s * s + (1 - s) ** 2;
        if (2 * M * s * (1 - s) * tau > den * den) lo = s;
        else hi = s;
      }
      const s = (lo + hi) / 2, den = M * s * s + (1 - s) ** 2;
      waterCut = M * s * s / den;
      // Average effective saturation by the tangent construction. Compute
      // the oil fraction directly to avoid cancellation at high water cut.
      oil = movable * (s + tau * (1 - s) ** 2 / den);
    }
    if (!(oil >= 0 && oil <= movable * (1 + 1e-12) && waterCut >= 0 && waterCut <= 1)) {
      throw new Error("OnshoreStudy: displacement balance");
    }
    return {oil, rf: oil / ooip, waterCut, x: spacing * Math.min(1, day / bt)};
  }

  function run(input = {}) {
    const v = parameters(input);
    const plans = [0.75, 1, 1.25].map(scale => {
      const plan = pattern(v, v.spacing * scale);
      const end = atDay(plan, v.days);
      return {...plan, ...end, oilPerHa: end.oil * 1e4 / plan.area};
    });
    const series = Array.from({length: 101}, (_, i) => {
      const day = v.days * (i / 100);
      const values = plans.map(plan => atDay(plan, day));
      return [day, ...values.map(r => r.oil), ...values.map(r => r.waterCut), ...values.map(r => r.x)];
    });
    return {v, base: plans[1], plans, series, columns};
  }

  globalThis.OnshoreStudy = Object.freeze({defaults, bounds, constants, run});
})();

// Offer accounting for the arrival-rate scenarios. The stated shape must actually
// arrive: a stall surfaces as latency or named refusals, never as silently fewer
// iterations. `dropped_iterations` counts every iteration the executor could not
// start (the VU cap or the generator behind); `iterations` counts what ran. The
// floor is fixed before the run at ≥ 99% of the offered shape — a run that
// under-delivers is evidence, not a pass (workspace rule: thresholds are fixed
// before measuring, never moved after).

export function offerThresholds(scenario, offered) {
  return {
    [`dropped_iterations{scenario:${scenario}}`]: ['count==0'],
    // k6's grammar has no `>=`: `count > N-1` is `>= N` on an integer metric.
    [`iterations{scenario:${scenario}}`]: [`count>${Math.ceil(offered * 0.99) - 1}`],
  };
}

// Iterations a ramping-arrival-rate schedule offers: each stage contributes the
// trapezoid from the previous rate (the executor's startRate first) to its target
// across its seconds. A constant-arrival-rate offer is rate × seconds directly.
export function rampOffered(startRate, stages) {
  let at = startRate;
  let total = 0;
  for (const stage of stages) {
    total += ((at + stage.target) / 2) * secondsOf(stage.duration);
    at = stage.target;
  }
  return total;
}

export function secondsOf(duration) {
  const m = /^(\d+(?:\.\d+)?)(ms|s|m|h)$/.exec(duration);
  if (!m) throw new Error(`unparsable stage duration: ${duration}`);
  return Number(m[1]) * { ms: 0.001, s: 1, m: 60, h: 3600 }[m[2]];
}

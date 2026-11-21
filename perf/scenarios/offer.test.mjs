// Pure tests for the offer accounting — same convention as settle.test.mjs and
// drain.test.mjs (node --test, no k6).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { offerThresholds, rampOffered, secondsOf } from './offer.js';

test('secondsOf parses the stage durations the scenarios use', () => {
  assert.equal(secondsOf('5s'), 5);
  assert.equal(secondsOf('88s'), 88);
  assert.equal(secondsOf('2m'), 120);
  assert.equal(secondsOf('1.5s'), 1.5);
  assert.equal(secondsOf('500ms'), 0.5);
  assert.throws(() => secondsOf('ten'), /unparsable/);
  assert.throws(() => secondsOf(''), /unparsable/);
});

test('rampOffered sums trapezoids from the start rate', () => {
  // m2-lifecycle's first stage plus one round: 5s@100, 88s@100,
  // 1s ramp 100→500, 10s@500, 1s ramp 500→100.
  const offered = rampOffered(100, [
    { target: 100, duration: '5s' },
    { target: 100, duration: '88s' },
    { target: 500, duration: '1s' },
    { target: 500, duration: '10s' },
    { target: 100, duration: '1s' },
  ]);
  assert.equal(offered, 500 + 8800 + 300 + 5000 + 300);
  // m8-overload's shape: 750→3000 over 10 s, then 3000×60.
  assert.equal(
    rampOffered(750, [
      { target: 3000, duration: '10s' },
      { target: 3000, duration: '60s' },
    ]),
    18750 + 180000,
  );
  // A constant stage is a rectangle.
  assert.equal(rampOffered(25, [{ target: 25, duration: '10s' }]), 250);
});

test('offerThresholds names the scenario and fixes the floor before the run', () => {
  const t = offerThresholds('purchases', 432500);
  assert.deepEqual(t['dropped_iterations{scenario:purchases}'], ['count==0']);
  // >= 99% of 432,500 is >= 428,175, written as > 428,174 for k6's grammar.
  assert.deepEqual(t['iterations{scenario:purchases}'], ['count>428174']);
  // A sub-1 offer still requires at least one iteration to have run.
  assert.deepEqual(offerThresholds('resets', 0.67)['iterations{scenario:resets}'], ['count>0']);
});

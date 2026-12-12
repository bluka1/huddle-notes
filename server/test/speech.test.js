// Unit test for the speech gate's window builder. No server needed.
//
//   node test/speech.test.js
//
// Regression: buildWindows sized each window from the difference in seconds,
// but copied regions from floor(start) to ceil(end) samples. With fractional
// boundaries the copy could be one sample longer than the buffer and threw
// "RangeError: offset is out of bounds" (seen on a real 41 s mic track).
const assert = require('assert');
const { buildWindows } = require('../processing/speech');
const { SAMPLE_RATE } = require('../processing/decode');

const samples = new Float32Array(42 * SAMPLE_RATE).fill(0.1);
let checked = 0;

// Sweep fractional start/end offsets so every rounding combination is hit.
for (let i = 0; i < 2000; i++) {
  const start = 1 + i * 0.0137;
  const regions = [
    { start, end: start + 3.33331 },
    { start: start + 5.00007, end: start + 9.99993 },
  ];
  const windows = buildWindows(samples, regions);
  for (const w of windows) {
    const expected = Math.min(samples.length, Math.ceil(w.end * SAMPLE_RATE)) - Math.floor(w.start * SAMPLE_RATE);
    assert.strictEqual(w.audio.length, expected, `window length at start=${start}`);
  }
  checked++;
}

// A region that runs to the very end of the track must not overrun it.
const tail = buildWindows(samples, [{ start: 40.12345, end: 42 }]);
assert.ok(tail[0].audio.length <= samples.length);

// Silence between regions inside a window stays zeroed.
const [gap] = buildWindows(samples, [{ start: 1, end: 2 }, { start: 3, end: 4 }]);
assert.strictEqual(gap.audio[Math.floor(1.5 * SAMPLE_RATE)], 0);
assert.ok(Math.abs(gap.audio[Math.floor(0.5 * SAMPLE_RATE)] - 0.1) < 1e-6);

console.log(`speech.test.js: ${checked} rounding cases + edge cases passed`);

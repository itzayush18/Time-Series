// node --test src/lib/tasks.test.mjs  (from frontend/)
//
// Guards the two properties a hash cannot give us:
//   1. every task the site ships with renders in a different colour
//   2. all three spellings of a task resolve to the same colour
// Both broke in the wild: long/short-term forecasting silently shared slot 7,
// and /papers passes display labels ("Long Term Forecasting") where the rest of
// the site passes names, so it missed the pinned slot and hashed elsewhere.
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';

// tasks.ts is TypeScript, so read the literals out of the source rather than
// importing it — this check must not need a build step to run.
const src = readFileSync(new URL('./tasks.ts', import.meta.url), 'utf8');

const SHIPPED = [
  'long_term_forecasting',
  'short_term_forecasting',
  'imputation',
  'classification',
  'anomaly_detection',
  'overall',
];

const slots = new Map(
  [...src.matchAll(/^\s{2}(\w+): (\d+),/gm)].map(([, name, slot]) => [name, Number(slot)]),
);
const paletteSize = src.match(/\{ hex: '#/g).length;

test('every shipped task name is pinned to a slot', () => {
  assert.deepEqual([...slots.keys()].sort(), [...SHIPPED].sort());
});

test('no two shipped names share a palette slot', () => {
  assert.equal(new Set(slots.values()).size, slots.size);
});

test('every pinned slot exists in PALETTE', () => {
  for (const [name, slot] of slots) {
    assert.ok(slot >= 0 && slot < paletteSize, `${name} -> slot ${slot}, palette has ${paletteSize}`);
  }
});

test('canonicalTaskName still folds both spaces and dashes', () => {
  // The mirror below copies this regex; fail loudly if the source drifts from it.
  assert.match(src, /\.replace\(\/\[\\s-\]\+\/g, '_'\)/);
});

test('slug and label spellings hit the same pinned slot as the name', () => {
  const canon = (n) => n.trim().toLowerCase().replace(/[\s-]+/g, '_'); // mirrors tasks.ts
  for (const name of slots.keys()) {
    const slug = name.replace(/_/g, '-');                        // long-term-forecasting
    const label = name.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()); // Long Term Forecasting
    assert.equal(canon(slug), name, `slug ${slug}`);
    assert.equal(canon(label), name, `label ${label}`);
  }
});

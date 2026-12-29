import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { after, test } from 'node:test';

const wasm = readFileSync(new URL('../engine/starpost.wasm', import.meta.url));
const game = (await WebAssembly.instantiate(wasm)).instance.exports;
game.__wasm_call_ctors?.();
const pilot = game.blood_alloc(game.post_pilot_bytes(), 16);
const chart = game.blood_alloc(game.post_chart_bytes(), 16);
const journey = game.blood_alloc(game.post_journey_bytes(), 16);
const rack = game.blood_alloc(game.post_puffs_bytes(), 16);
after(() => {
  game.blood_free(rack, game.post_puffs_bytes());
  game.blood_free(journey, game.post_journey_bytes());
  game.blood_free(chart, game.post_chart_bytes());
  game.blood_free(pilot, game.post_pilot_bytes());
});

// Observe the same C layouts as the HUD. Only the game changes memory.
const mem = new DataView(game.memory.buffer);
const f = (address) => mem.getFloat32(address, true);
const i = (address) => mem.getInt32(address, true);
const body = (n) => chart + n * 24;
const kind = (n) => i(body(n) + 20);
const shot = (n) => rack + 32 + n * 32;
const alive = () => [0, 1, 2, 3].filter((n) => f(shot(n) + 20) > 0);
const fired = () => i(rack + 16);
const hit = () => i(rack + 20);
const hits = () => i(rack + 28);
const score = () => i(pilot + 40);
const smashed = () => i(pilot + 84);
const state = () => i(pilot + 72);
const hearts = () => i(pilot + 44);
const sky = () => i(journey + 120);

function start(free = false) {
  if (free) game.post_explore(pilot, chart, journey, 0);
  else game.post_reset(pilot, chart);
  game.post_puffs_reset(rack);
}

function shoot(free, held, x = 1, y = 0) {
  game.post_fire(pilot, chart, rack, free, held, x, y, f(pilot + 88));
}

function classic(held) {
  shoot(false, held);
  game.post_step(pilot, chart, 0, 0, false);
}

test('holding fire sets a steady cadence, releasing lets the last puffs fade', () => {
  start(true);
  assert.equal(game.post_puffs_bytes(), 160);
  assert.deepEqual([fired(), hit(), i(rack + 24), hits()], [-1, -1, -1, 0]);
  const launches = [];
  for (let t = 0; t < 240; t++) {
    shoot(true, t < 120, 0, -1);
    if (fired() >= 0) launches.push(t);
    if (!t) {
      // No lock. The shot leaves the nose in the supplied direction.
      assert.equal(i(shot(0) + 28), -1);
      assert.equal(f(shot(0)), f(pilot));
      assert.ok(f(shot(0) + 4) < f(pilot + 4));
    }
    game.post_roam(pilot, chart, journey, 0, 0, false);
  }
  assert.deepEqual(launches, [0, 33, 66, 99]);
  assert.deepEqual(alive(), []);
  assert.equal(smashed(), 0);
});

test('one shot from each side of the flight plane descends onto the first rock', () => {
  for (const direction of [-1, 1]) {
    start();
    assert.ok(game.post_swoop(pilot, direction));
    for (let t = 0; t < 67; t++) classic(false);
    classic(true);
    assert.equal(fired(), 0);
    const target = i(shot(0) + 28);
    assert.equal(kind(target), 2);
    assert.ok(f(shot(0) + 8) * direction > 200);
    assert.ok(f(shot(0)) > f(pilot) + f(pilot + 16));
    let count = 0;
    for (let t = 0; t < 120; t++) {
      const z = f(shot(0) + 8);
      classic(false);
      if (alive().length) assert.ok(Math.abs(f(shot(0) + 8)) < Math.abs(z));
      if (!hits()) continue;
      count += hits();
      assert.equal(hit(), target);
      assert.deepEqual(
        [f(rack + 4), f(rack + 8), f(rack + 12)],
        [f(body(target)), f(body(target) + 4), f(body(target) + 8)],
      );
    }
    assert.deepEqual([count, kind(target), smashed(), hearts()], [1, -2, 1, 3]);
    assert.deepEqual(alive(), []);
  }
});

test('the same straight Classic flight goes from three collisions to a full-heart finish', () => {
  start();
  for (let t = 0; t < 12000 && !state(); t++) classic(false);
  assert.deepEqual([state(), hearts(), smashed()], [-1, 0, 0]);

  start();
  let total = 0;
  for (let t = 0; t < 12000 && !state(); t++) {
    const before = score();
    shoot(false, true);
    assert.equal(score() - before, 100 * hits());
    total += hits();
    game.post_step(pilot, chart, 0, 0, false);
  }
  assert.ok(total > 9);
  assert.deepEqual([state(), hearts(), smashed()], [1, 3, total]);
  const final = score();
  shoot(false, true);
  assert.deepEqual([fired(), hits(), score()], [-1, 0, final]);
});

test('moving rocks stay popped after a black hole return while shots stay behind', () => {
  start(true);
  const cleared = new Set();
  for (const gate of [23, 24]) {
    const from = sky();
    for (let t = 0; t < 2400 && sky() === from; t++) {
      const x = f(body(gate)) - f(pilot) - f(pilot + 8) * 0.08;
      const y = f(body(gate) + 4) - f(pilot + 4) - f(pilot + 12) * 0.08;
      const distance = Math.max(100, Math.hypot(x, y));
      shoot(true, true, x / distance, y / distance);
      if (!from && hits()) {
        assert.equal(kind(hit()), -2);
        cleared.add(hit());
      }
      game.post_roam(
        pilot,
        chart,
        journey,
        x / distance,
        y / distance,
        distance > 800 && f(pilot + 32) === 1 && !f(pilot + 28),
      );
    }
    assert.equal(sky(), from === 0 ? 1 : 0);
    assert.equal(i(pilot + 76), 11);
    assert.ok(alive().length);
    game.post_puffs_reset(rack);
    assert.deepEqual(alive(), []);
    assert.deepEqual([f(rack), fired(), hit(), hits()], [0, -1, -1, 0]);
  }
  assert.ok(cleared.size);
  for (const n of cleared) assert.equal(kind(n), -2);
  assert.deepEqual([kind(8), kind(9), kind(10)], [7, 7, 7]);
});

// Compare the very same flight, first on the rock plane, then crossing it.
// These routes encounter a Classic boulder, a moving rock and an Ember core.
for (const [label, free, dx, dy] of [
  ['Classic', false, 0, 0],
  ['Sol', true, 1, 0.42],
  ['Ember Drift', true, -1, -1],
]) {
  test(label + ' allows both depth dodges without spending a dash or destroying the obstacle', () => {
    function step() {
      if (free) game.post_roam(pilot, chart, journey, dx, dy, false);
      else game.post_step(pilot, chart, dx, dy, false);
    }
    start(free);
    let at = 0;
    for (; at < 1400; at++) {
      step();
      if (i(pilot + 76) === 2) break;
    }
    assert.ok(at < 1400);
    const rock = i(pilot + 80);
    assert.equal(hearts(), 2);
    for (const direction of [1, -1]) {
      start(free);
      assert.equal(f(pilot + 88), 0);
      assert.equal(game.post_swoop(pilot, 0), 0);
      let clean = 0;
      for (let t = 0; t <= at + 94; t++) {
        if (t === at - 43) assert.ok(game.post_swoop(pilot, direction));
        const before = score();
        step();
        if (t === at) {
          assert.ok(f(pilot + 88) * direction > 175);
          assert.equal(game.post_swoop(pilot, -direction), 0);
          assert.equal(kind(rock), label === 'Ember Drift' ? 7 : 2);
        }
        if (i(pilot + 76) === 20) {
          assert.equal(score() - before, 200);
          assert.equal(i(pilot + 80), rock);
          assert.equal(f(pilot + 32), 1);
          clean++;
        }
      }
      assert.deepEqual([clean, hearts(), smashed(), f(pilot + 88)], [1, 3, 0, 0]);
    }
  });
}

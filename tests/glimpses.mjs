import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { after, test } from 'node:test';

const wasm = readFileSync(new URL('../engine/starpost.wasm', import.meta.url));
const game = (await WebAssembly.instantiate(wasm)).instance.exports;
game.__wasm_call_ctors?.();
function allocate(size) {
  const ptr = game.blood_alloc(size, 16);
  after(() => game.blood_free(ptr, size));
  return ptr;
}
const p = allocate(game.post_pilot_bytes()),
  m = allocate(game.post_chart_bytes());
const j = allocate(game.post_journey_bytes()),
  r = allocate(game.post_reel_bytes());
const rack = allocate(game.post_puffs_bytes());
const mem = new DataView(game.memory.buffer);
const [NONE, RAIN, TOWEL, STARS, PHONE, PASS, ORION, FLOWERS] = [0, 1, 2, 3, 4, 5, 6, 7];
const observe = (free = true, hits = 0) => game.post_glimpse(r, p, m, j, free, hits);

function reset(free = true) {
  game.post_explore(p, m, j, 0);
  if (!free) game.post_reset(p, m);
  game.post_puffs_reset(rack);
  game.post_reel_reset(r);
}

test('the same live flights with and without the observer leave identical scores, physics, pickups and jobs', () => {
  function replay(free, watch) {
    reset(free);
    const seen = [];
    for (let t = 0; t < (free ? 840 : 12000) && !mem.getInt32(p + 72, true); t++) {
      if (free && t === 305) game.post_orbit(p, m, j);
      game.post_fire(p, m, rack, free, true, 1, 0, 0);
      if (free) game.post_roam(p, m, j, 0.728198, -0.418722, false);
      else game.post_step(p, m, 0, 0, false);
      if (watch) {
        const id = observe(free, mem.getInt32(rack + 28, true));
        if (id) seen.push(id);
      }
    }
    if (watch) assert.deepEqual(seen, free ? [RAIN] : [STARS, RAIN, ORION, PHONE]);
    return [
      [p, game.post_pilot_bytes()],
      [m, game.post_chart_bytes()],
      [j, game.post_journey_bytes()],
      [rack, game.post_puffs_bytes()],
    ].map(([start, size]) => new Uint8Array(mem.buffer, start, size).slice());
  }
  for (const free of [true, false]) assert.deepEqual(replay(free, true), replay(free, false));
});

// Synthetic observer inputs for exact boundary conditions and rare coincidences.
// Only the fixtures below write Pilot, Journey or Chart memory. Reel stays opaque.
function fixture(base, floats, ints) {
  return (fields) => {
    for (const [name, value] of Object.entries(fields)) {
      if (Object.hasOwn(floats, name)) mem.setFloat32(base + floats[name], value, true);
      else {
        assert.ok(Object.hasOwn(ints, name), name);
        mem.setInt32(base + ints[name], value, true);
      }
    }
  };
}
const pilot = fixture(
  p,
  { x: 0, y: 4, vx: 8, vy: 12, scroll: 16, speed: 20, time: 24 },
  { stamps: 48, stars: 52, state: 72, event: 76, smashed: 84 },
);
const journey = fixture(
  j,
  { progress: 132 },
  {
    rings: 24,
    cores: 28,
    portals: 40,
    well: 68,
    lap: 72,
    tunnels: 112,
    system: 120,
    passes: 168,
    delivered: 184,
    job: 188,
  },
);

test('both black holes warn on approach only, accounting for range, relative motion and body kind', () => {
  for (const id of [23, 24]) {
    reset();
    const gate = fixture(m + 24 * id, { x: 0, y: 4, vx: 12 }, { kind: 20 });
    pilot({ x: 0, y: 0, speed: 418, vx: 418 });
    gate({ x: 1200, y: 0, vx: 0, kind: 2 });
    assert.equal(observe(), NONE);
    gate({ kind: 18, vx: 540 });
    assert.equal(observe(), NONE);
    gate({ vx: 0 });
    pilot({ vx: -418 });
    assert.equal(observe(), NONE);
    pilot({ vx: 0, vy: 418 });
    assert.equal(observe(), NONE);
    pilot({ vx: 418, vy: 0 });
    gate({ x: 2100 });
    assert.equal(observe(), NONE);
    pilot({ vx: 1100, speed: 1100 });
    assert.equal(observe(), TOWEL);
  }
});

test('settling after a jump suppresses arrivals, and a new jump restarts the delay', () => {
  reset();
  pilot({ time: 10, stamps: 3 });
  journey({ tunnels: 1 });
  assert.equal(observe(), NONE);
  journey({ tunnels: 2 });
  pilot({ time: 12 });
  assert.equal(observe(), NONE);
  pilot({ time: 14.6 });
  assert.equal(observe(), NONE);
  pilot({ time: 14.8 });
  assert.equal(observe(), PHONE);
});

test('rare events play once per flight, with reset restoring eligibility', () => {
  for (const [id, piloting, ledger] of [
    [RAIN, {}, { well: 0, rings: 2 }],
    [RAIN, {}, { well: 0, lap: 1 }],
    [RAIN, {}, { system: 1, progress: 0.76 }],
    [RAIN, {}, { system: 3, well: 0 }],
    [TOWEL, { stars: 42 }, {}],
    [PHONE, { stamps: 3 }, {}],
    [PASS, {}, { passes: 3 }],
    [PASS, {}, { portals: 2 }],
    [ORION, { event: 7 }, { cores: 3 }],
    [ORION, { event: 16 }, { system: 2 }],
    [FLOWERS, {}, { system: 4, lap: 2 }],
    [FLOWERS, {}, { well: 15, lap: 2 }],
  ]) {
    reset();
    pilot(piloting);
    journey(ledger);
    assert.equal(observe(), id);
    pilot({ time: 12, stars: 0 });
    journey({ passes: 0, portals: 0 });
    assert.equal(observe(), NONE);
    pilot(piloting);
    journey(ledger);
    assert.equal(observe(), NONE);
    game.post_reel_reset(r);
    assert.equal(observe(), id);
  }
});

test('cooldowns, active jobs and completed deliveries keep radio messages out of the way', () => {
  reset();
  pilot({ stamps: 3, state: 2 });
  assert.equal(observe(), NONE);
  pilot({ state: 0 });
  journey({ job: 4 });
  assert.equal(observe(), NONE);
  journey({ job: 0, delivered: 1, system: 1, progress: 0.75 });
  assert.equal(observe(), NONE);
  journey({ progress: 0.8 });
  assert.equal(observe(), RAIN);
  journey({ delivered: 0 });
  pilot({ time: 6.25 });
  assert.equal(observe(), NONE);
  pilot({ time: 6.35 });
  assert.equal(observe(), PHONE);
  journey({ passes: 3 });
  pilot({ time: 15.8 });
  assert.equal(observe(), NONE);
  pilot({ time: 16 });
  assert.equal(observe(), NONE);
  journey({ passes: 4 });
  assert.equal(observe(), PASS);
});

test('clearing the opening belt leaves room for the first planetary sighting', () => {
  reset();
  assert.equal(observe(true, 7), NONE);
  pilot({ time: 12.1 });
  assert.equal(observe(), NONE);
  assert.equal(observe(true, 1), STARS);
});

test('Classic ignores the previous galaxy and counts heart pops separately from dash smashes', () => {
  reset(false);
  journey({ system: 4, lap: 2, passes: 4, portals: 3, tunnels: 2 });
  pilot({ smashed: 12, event: 4, stamps: 3 });
  assert.equal(observe(false), NONE);
  assert.equal(observe(false, 5), NONE);
  assert.equal(observe(false, 2), STARS);
  pilot({ time: 9.6 });
  assert.equal(observe(false, 1), NONE);
  pilot({ time: 10, event: 3 });
  assert.equal(observe(false), PASS);
  pilot({ time: 20, event: 0, scroll: 25010, stars: 42 });
  assert.equal(observe(false), NONE);
});

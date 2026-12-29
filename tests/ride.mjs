import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { after, test } from 'node:test';

const wasm = readFileSync(new URL('../engine/starpost.wasm', import.meta.url));
const game = (await WebAssembly.instantiate(wasm)).instance.exports;
game.__wasm_call_ctors?.();
const pilot = game.blood_alloc(game.post_pilot_bytes(), 16);
const chart = game.blood_alloc(game.post_chart_bytes(), 16);
const journey = game.blood_alloc(game.post_journey_bytes(), 16);
after(() => {
  game.blood_free(journey, game.post_journey_bytes());
  game.blood_free(chart, game.post_chart_bytes());
  game.blood_free(pilot, game.post_pilot_bytes());
});

// Only the exported controls change the simulation. These views read the
// same @repr(C) flight instruments as the browser.
const memory = new DataView(game.memory.buffer);
const float = (p) => memory.getFloat32(p, true);
const int = (p) => memory.getInt32(p, true);
const x = () => float(pilot),
  y = () => float(pilot + 4);
const vx = () => float(pilot + 8),
  vy = () => float(pilot + 12);
const arc = () => float(journey + 48),
  sling = () => float(journey + 60);
const well = () => int(journey + 68),
  laps = () => int(journey + 72);
const launches = () => int(journey + 88);
const ride = () => int(journey + 172),
  queued = () => int(journey + 176),
  candidate = () => int(journey + 180);
const dx = (id) => float(chart + id * 24) - x(),
  dy = (id) => float(chart + id * 24 + 4) - y();
const radius = (id) => float(chart + id * 24 + 8);
const distance = (id) => Math.hypot(dx(id), dy(id));
const command = () => game.post_orbit(pilot, chart, journey);
const step = (u = 0, v = 0, dash = false) => game.post_roam(pilot, chart, journey, u, v, dash);
const reset = (seed = 0) => game.post_explore(pilot, chart, journey, seed);

function until(done, action, limit = 2400) {
  for (let i = 0; !done(); i++) {
    assert.ok(i < limit && !int(pilot + 72), 'Flight interrupted or timed out');
    action();
  }
}
function chase(id, stop = 0, boost = true) {
  until(
    () => (stop ? distance(id) < stop : candidate() === id),
    () => {
      const d = distance(id);
      step(dx(id) / d, dy(id) / d, boost && d > 550 && float(pilot + 32) === 1 && !float(pilot + 28));
    },
  );
}

test('orbit assistance ignores open space and both black holes', () => {
  for (const id of [23, 24]) {
    reset();
    command();
    assert.equal(ride(), -1);
    chase(id, 400);
    assert.equal(well(), id);
    command();
    assert.deepEqual([ride(), queued(), candidate()], [-1, 0, -1]);
  }
});

test('assistance catches moving planets, moons and suns, including from active dashes and slings', () => {
  let dashEntry = false,
    slingEntry = false;
  for (const id of [0, 1, 15, 16, 17, 18, 19, 20, 21, 22, 25]) {
    reset();
    chase(id);
    assert.ok(distance(id) <= radius(id) * 1.35);
    dashEntry ||= float(pilot + 28) > 0;
    slingEntry ||= sling() > 0;
    const before = [x(), y(), vx(), vy()];
    command();
    assert.deepEqual([x(), y(), vx(), vy()], before);
    assert.deepEqual([ride(), queued(), float(pilot + 28), sling()], [id, 0, 0, 0]);
    until(
      () => laps() === 2,
      () => {
        step(-1, 1);
        assert.deepEqual([ride(), well()], [id, id]);
      },
      1000,
    );
    const ratio = distance(id) / radius(id);
    assert.ok(ratio > 0.53 && ratio < 0.67);
  }
  assert.ok(dashEntry && slingEntry);
});

test('a head-on intercept can queue an early launch with either command', () => {
  for (const space of [false, true]) {
    reset();
    chase(25);
    command();
    if (!space) command();
    step(0, -1, space);
    assert.equal(queued(), space ? 2 : 1);
    until(
      () => Math.abs(arc()) >= Math.PI / 2,
      () => {
        step(0, -1);
        assert.equal(launches(), 0);
      },
      300,
    );
    const speed = Math.hypot(vx(), vy());
    const ux = space ? 0 : vx() / speed,
      uy = space ? -1 : vy() / speed;
    step(0, -1);
    assert.deepEqual([ride(), queued(), launches()], [-1, 0, 1]);
    assert.ok(sling() > 1 && vx() * ux + vy() * uy > 1100);
  }
});

test('both directions retain their manual loop count when assistance takes over', () => {
  for (const spin of [-1, 1]) {
    reset();
    for (let i = 0; i < 135; i++) step(-1, spin * 0.22);
    until(
      () => laps() === 1,
      () => step(),
    );
    const previous = arc();
    command();
    assert.equal(arc(), previous);
    until(
      () => laps() === 2,
      () => step(1, -spin),
      480,
    );
    assert.ok(arc() * spin >= 4 * Math.PI);
    command();
    step();
    assert.ok(ride() === -1 && sling() > 0);
  }
});

test('a close approach past a warp pool stays with the latched planet', () => {
  reset();
  chase(12, 115, false);
  command();
  let nearest = Infinity;
  until(
    () => laps() === 1,
    () => {
      step();
      nearest = Math.min(nearest, distance(12));
    },
    720,
  );
  assert.ok(nearest < radius(12));
  assert.deepEqual([int(journey + 40), ride()], [0, 0]);
  reset();
  assert.deepEqual([ride(), queued(), candidate()], [-1, 0, -1]);
});

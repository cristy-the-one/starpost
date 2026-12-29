import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { after, test } from 'node:test';

const wasm = readFileSync(new URL('../engine/starpost.wasm', import.meta.url));
const game = (await WebAssembly.instantiate(wasm)).instance.exports;
game.__wasm_call_ctors?.();
const pilot = game.blood_alloc(game.post_pilot_bytes(), 16);
const chart = game.blood_alloc(game.post_chart_bytes(), 16);
const journey = game.blood_alloc(game.post_journey_bytes(), 16);
const line = game.blood_alloc(16 * 8, 16);
after(() => {
  game.blood_free(line, 16 * 8);
  game.blood_free(journey, game.post_journey_bytes());
  game.blood_free(chart, game.post_chart_bytes());
  game.blood_free(pilot, game.post_pilot_bytes());
});

const memory = new DataView(game.memory.buffer);
const float = (p) => memory.getFloat32(p, true);
const int = (p) => memory.getInt32(p, true);
const reset = () => game.post_explore(pilot, chart, journey, 0);
const orbit = () => game.post_orbit(pilot, chart, journey);
const step = (x = 0, y = 0, dash = false) => game.post_roam(pilot, chart, journey, x, y, dash);
const ride = () => int(journey + 172);
const candidate = () => int(journey + 180);
const arc = () => float(journey + 48);
const launches = () => int(journey + 88);

function snapshot() {
  const copy = (p, bytes) => new Uint8Array(game.memory.buffer, p, bytes).slice();
  return {
    pilot: copy(pilot, game.post_pilot_bytes()),
    chart: copy(chart, game.post_chart_bytes()),
    journey: copy(journey, game.post_journey_bytes()),
  };
}

function preview(launch) {
  const before = snapshot();
  game.post_forecast(pilot, chart, journey, line, launch);
  assert.deepEqual(snapshot(), before, 'forecast changed live flight data');
  return new Float32Array(game.memory.buffer, line, 32).slice();
}

// Each guide point represents seven fixed 120 Hz physics ticks.
function follow(points, dash = false) {
  for (let tick = 1; tick <= 112; tick++) {
    step(0, 0, dash && tick === 1);
    if (tick % 7) continue;
    const i = (tick / 7 - 1) * 2;
    assert.deepEqual([float(pilot), float(pilot + 4)], [points[i], points[i + 1]], `tick ${tick}`);
  }
}

function approach(id) {
  reset();
  for (let i = 0; candidate() !== id; i++) {
    assert.ok(i < 2400, 'orbit target out of reach');
    const dx = float(chart + id * 24) - float(pilot);
    const dy = float(chart + id * 24 + 4) - float(pilot + 4);
    const d = Math.hypot(dx, dy);
    step(dx / d, dy / d, d > 550 && float(pilot + 32) === 1 && !float(pilot + 28));
  }
}

test('capture preview matches a real orbit tap and 112 ticks around a moving planet, moon and sun', () => {
  for (const id of [0, 18, 25]) {
    approach(id);
    const points = preview(false);
    assert.equal(ride(), -1);
    orbit();
    follow(points);
    assert.equal(ride(), id);
    assert.ok(Math.abs(arc()) > 0);
  }
});

test('previewing a queued launch leaves the coasting line and the live flight unchanged', () => {
  approach(25);
  orbit();
  for (let i = 0; i < 112; i++) step();
  const coast = preview(false);
  const queued = preview(true);
  assert.deepEqual(preview(false), coast);
  assert.notDeepEqual(queued, coast);
  assert.ok(Math.abs(arc()) < Math.PI / 2);
  follow(queued, true);
  assert.equal(launches(), 1);
});

test('charged launch preview matches the tangent, speed and actual path in both directions', () => {
  for (const spin of [-1, 1]) {
    reset();
    for (let i = 0; i < 135; i++) step(-1, spin * 0.22);
    orbit();
    assert.equal(ride(), 25);
    for (let i = 0; Math.abs(arc()) < 2 * Math.PI; i++) {
      assert.ok(i < 720, 'orbit never charged');
      step();
    }
    assert.equal(Math.sign(arc()), spin);
    const points = preview(true);
    const dx = points[0] - float(pilot);
    const dy = points[1] - float(pilot + 4);
    const vx = float(pilot + 8);
    const vy = float(pilot + 12);
    const alignment = (dx * vx + dy * vy) / (Math.hypot(dx, dy) * Math.hypot(vx, vy));
    assert.ok(alignment > 0.999, 'first segment should leave on the velocity tangent');
    const impulse = 1060 + (240 * Math.abs(arc())) / (2 * Math.PI);
    const speed = (Math.hypot(dx, dy) * 120) / 7;
    assert.ok(Math.abs(speed / impulse - 1) < 0.02, 'first segment should reflect the charged burn');
    orbit();
    follow(points);
    assert.equal(launches(), 1);
    assert.equal(ride(), -1);
  }
});

test('a beacon alignment cue predicts an actual moving intercept without steering', () => {
  for (const id of [0, 1, 15]) {
    approach(id);
    game.post_dispatch(pilot, chart, journey, 4, 0, id, 12);
    orbit();
    for (let i = 0; i < 800; i++) {
      step();
      if (Math.abs(arc()) >= Math.PI / 2 && game.post_forecast(pilot, chart, journey, line, true)) break;
      assert.ok(i < 799, 'no launch window');
    }
    orbit();
    for (let i = 0; i < 112; i++) step();
    assert.equal(int(pilot + 72), 2);
    assert.equal(int(journey + 212), 2500);
  }
});

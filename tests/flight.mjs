// Run with node --test tests/flight.mjs. Only the public game exports change memory.
import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { after, test } from 'node:test';

const wasm = readFileSync(new URL('../engine/starpost.wasm', import.meta.url));
const { instance } = await WebAssembly.instantiate(wasm);
const game = instance.exports;
game.__wasm_call_ctors?.();
const pilotBytes = game.post_pilot_bytes();
const chartBytes = game.post_chart_bytes();
const pilot = game.blood_alloc(pilotBytes, 16);
const chart = game.blood_alloc(chartBytes, 16);
assert.ok(pilot && chart);
after(() => {
  game.blood_free(chart, chartBytes);
  game.blood_free(pilot, pilotBytes);
});

// Pilot and Body are @repr(C) with four-byte fields.
assert.equal(pilotBytes, 30 * 4);
assert.equal(chartBytes, 216 * 3 * 24);
const memory = game.memory.buffer;
const floats = new Float32Array(memory, pilot, 10);
const ints = new Int32Array(memory, pilot + 40, 12);
const bodies = new Float32Array(memory, chart, chartBytes / 4);
const kinds = new Int32Array(memory, chart, chartBytes / 4);
function readPilot() {
  const [x, y, vx, vy, scroll, speed, time, dash, charge, shield] = floats;
  const [score, hearts, stamps, stars, chain, combo, award, sector, state, event, source, smashed] = ints;
  return {
    x,
    y,
    vx,
    vy,
    scroll,
    speed,
    time,
    dash,
    charge,
    shield,
    score,
    hearts,
    stamps,
    stars,
    chain,
    combo,
    award,
    sector,
    state,
    event,
    source,
    smashed,
  };
}

function snapshot() {
  return [
    new Uint8Array(memory, pilot, pilotBytes).slice(),
    new Uint8Array(memory, chart, chartBytes).slice(),
  ];
}

game.post_reset(pilot, chart);
const initial = snapshot();
const route = Array.from({ length: chartBytes / 72 }, (_, n) => {
  // The first body in each column is a breadcrumb, stamp, or blocking rock.
  const i = n * 18;
  return { x: bodies[i], y: bodies[i + 1], kind: kinds[i + 5] };
});

// Follow the trail using up/down key presses. Look a tenth of a second
// ahead to account for steering inertia and dash just before each obstacle.
function controls(p, mode) {
  if (mode === 'idle') return [0, 0, false];
  const x = p.scroll + p.x;
  const ahead = x + p.speed * 0.105;
  const next = route.findIndex((body) => body.x >= ahead);
  const b = route[next] ?? route.at(-1);
  const a = route[next - 1] ?? b;
  const target = a === b ? b.y : a.y + ((b.y - a.y) * (ahead - a.x)) / (b.x - a.x);
  const dy = Math.abs(target - p.y) < 2 ? 0 : Math.sign(target - p.y);
  const dash =
    mode === 'dash' &&
    p.charge >= 1 &&
    route.some((body) => body.kind === 2 && body.x - x > 90 && body.x - x < 145);
  return [0, dy, dash];
}

function fly(mode) {
  game.post_reset(pilot, chart);
  assert.deepEqual(snapshot(), initial);
  let p = readPilot();
  let lastHit = -Infinity;
  let blocked = 0;
  let healed = 0;
  let ticks = 0;
  while (p.state === 0) {
    assert.ok(++ticks < 120 * 100, 'flight timed out');
    const prev = p;
    game.post_step(pilot, chart, ...controls(prev, mode));
    p = readPilot();
    assert.ok(p.x >= 99 && p.x <= 610 && p.y >= 122 && p.y <= 613);
    assert.ok(p.scroll > prev.scroll && p.scroll <= game.post_length());
    assert.ok(p.charge >= 0 && p.charge <= 1);
    assert.ok(p.hearts >= 0 && p.hearts <= 3);
    assert.equal(p.score, prev.score + p.award);
    assert.equal(p.combo, Math.max(1, Math.min(4, Math.ceil(p.chain / 6))));
    if (p.state === 1) {
      assert.equal(p.scroll, game.post_length());
      assert.equal(p.award, 500 * (p.hearts + p.stamps));
    } else {
      assert.equal(p.award, [0, 50 * p.combo, 0, 500, 250, 0][p.event]);
    }
    if (p.event >= 1 && p.event <= 4) {
      assert.equal(kinds[6 * p.source + 5], p.event === 4 ? -2 : -p.event);
    }
    if (p.event === 2) {
      assert.ok(ticks - lastHit >= 1.85 * 120, 'hearts lost during damage cooldown');
      lastHit = ticks;
      assert.equal(p.hearts, prev.hearts - 1);
      assert.equal(p.chain, 0);
      assert.equal(p.shield, Math.fround(1.85));
    } else if (p.event === 3) {
      assert.equal(p.hearts, Math.min(3, prev.hearts + 1));
      assert.equal(p.charge, 1);
      if (p.hearts > prev.hearts) healed++;
    } else {
      assert.equal(p.hearts, prev.hearts);
      if (p.event === 4) assert.ok(p.dash > 0);
    }
    // Check an actual overlapping rock with the shield active. A timer
    // check alone wouldn't detect the shield removing rocks by mistake.
    if (p.shield > 0 && p.dash === 0) {
      for (let i = 0; i < kinds.length; i += 6) {
        if (
          kinds[i + 5] === 2 &&
          Math.hypot(bodies[i] - p.scroll - p.x, bodies[i + 1] - p.y) < bodies[i + 2] + 26
        ) {
          blocked++;
          break;
        }
      }
    }
  }
  const finished = snapshot();
  for (let i = 0; i < 120; i++) game.post_step(pilot, chart, 1, -1, true);
  assert.deepEqual(snapshot(), finished, 'terminal states must ignore all inputs');
  return { ...p, healed, blocked, ticks };
}

test('a complete delivery collects every star and stamp and smashes all nine blockers', () => {
  const p = fly('dash');
  assert.equal(p.state, 1);
  assert.equal(p.sector, 2);
  assert.deepEqual([p.hearts, p.stamps, p.stars, p.chain, p.smashed], [3, 3, 204, 204, 9]);
  assert.equal(p.score, 45_750);
});

test('idle pilot survives contacts during cooldown and loses on the third hit', () => {
  const p = fly('idle');
  assert.equal(p.state, -1);
  assert.equal(p.hearts, 0);
  assert.equal(p.event, 2);
  assert.ok(p.blocked > 0);
  assert.equal(p.score, 1000);
});

test('a pilot without dash recovers one heart at a stamp before running out of lives', () => {
  const p = fly('steer');
  assert.deepEqual([p.state, p.hearts, p.healed, p.stamps, p.smashed], [-1, 0, 1, 1, 0]);
});

test('a second dash cannot reset the countdown while charging', () => {
  game.post_reset(pilot, chart);
  game.post_step(pilot, chart, 0, 0, true);
  const first = readPilot();
  assert.equal(first.event, 5);
  assert.ok(first.charge < 0.01);
  game.post_step(pilot, chart, 0, 0, true);
  const second = readPilot();
  assert.equal(second.event, 0);
  assert.ok(second.dash < first.dash && second.charge > first.charge);
});

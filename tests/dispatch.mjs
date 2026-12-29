// Only the public Blood controls move the pilot. WASM views are read-only.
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

// Field order follows @repr(C) in galaxy.blood and dispatch.blood.
const memory = new DataView(game.memory.buffer);
function fields(base, offset, names, floating = false) {
  names.split(' ').forEach((key, index) => {
    const ptr = offset + 4 * index;
    Object.defineProperty(base, key, {
      get: () => (floating ? memory.getFloat32(ptr, true) : memory.getInt32(ptr, true)),
    });
  });
  return base;
}
const p = fields({}, pilot, 'x y vx vy scroll speed time dash charge shield', true);
fields(p, pilot + 40, 'score hearts stamps stars chain combo award sector state event source');
const j = fields({}, journey + 24, 'rings cores seals count portals seed');
fields(j, journey + 48, 'arc pull trim sling peak', true);
fields(j, journey + 68, 'well lap loops blueBest redBest launches bonus');
fields(j, journey + 120, 'system seen finds');
fields(j, journey + 136, 'localTime rate', true);
fields(j, journey + 184, 'delivered');
const job = journey + 188;
const d = fields({}, job, 'kind system world stage pieces target pay variant');
fields(d, job + 32, 'timer angle radius size', true);
const marks = Array.from({ length: 5 }, (_, i) => fields({}, job + 48 + 8 * i, 'x y', true));
const bodies = Array.from({ length: game.post_chart_bytes() / 24 }, (_, i) => {
  const body = chart + 24 * i;
  return fields(fields({}, body, 'x y radius', true), body + 20, 'kind');
});
const target = () => marks[d.target];
const distance = (to, from = p) => Math.hypot(to.x - from.x, to.y - from.y);
const nearest = (kind) =>
  bodies
    .slice(0, j.count)
    .filter((b) => b.kind === kind)
    .sort((a, b) => distance(a) - distance(b))[0];

function reset(seed = 0) {
  game.post_explore(pilot, chart, journey, seed);
  assert.deepEqual([p.state, p.score, j.seed, j.delivered, d.kind], [0, 0, seed, 0, 0]);
}
function accept(kind, sky = 0, world = 0, variant = 0) {
  const score = p.score;
  game.post_dispatch(pilot, chart, journey, kind, sky, world, variant);
  assert.deepEqual(
    [p.state, p.score, p.award, d.kind, d.system, d.world, d.variant],
    [0, score, 0, kind, sky, world, variant],
  );
  assert.deepEqual([d.stage, d.pieces, d.timer, d.pay, d.target], [0, 0, 0, 0, 0]);
}
function step(x = 0, y = 0, dash = false) {
  assert.equal(p.state, 0);
  const score = p.score;
  game.post_roam(pilot, chart, journey, x, y, dash);
  assert.equal(p.score, score + p.award);
  if (p.state !== 2) assert.equal(d.pay, 0);
}
function fly(to = target(), dash = false) {
  const x = to.x - p.x - p.vx * 0.08;
  const y = to.y - p.y - p.vy * 0.08;
  const length = Math.max(100, Math.hypot(x, y));
  step(x / length, y / length, dash);
}
function until(done, action = fly) {
  for (let ticks = 0; !done(); ticks++) {
    assert.ok(
      ticks < 120 * 30 && p.state === 0,
      'Stalled on job ' + d.kind + ' stage ' + d.stage + ' at ' + [p.x, p.y] + ' in system ' + j.system,
    );
    action();
  }
}
function paid(amount) {
  // These routes avoid other pickups on the winning tick.
  assert.deepEqual([p.state, d.pay, p.award, p.charge], [2, amount, amount, 1]);
}

test('the 88-byte dispatch precedes the story, mailbag and six saved skies and exposes the advertised base pay', () => {
  const pageSize = (5 + 22) * 4;
  assert.equal(game.post_journey_bytes(), 188 + 88 + 16 + 72 + 6 * pageSize);
  assert.deepEqual(
    [0, 1, 2, 3, 4, 5].map((k) => game.post_pay(k)),
    [0, 1800, 1500, 2200, 2500, 2600],
  );
  reset();
  accept(2, 0, 15, 3);
  assert.deepEqual([d.size, d.radius], [157, 2770]);
  for (const [i, mark] of marks.entries()) {
    const along = 540 + i * 685;
    const bend = i === 0 ? 0 : i % 2 ? 290 : -290;
    assert.equal(mark.x, p.x + along);
    assert.ok(Math.abs(mark.y - p.y + bend + 0.17 * along) < 0.001);
  }
});

test('the drone ignores a fast pass, docks after a slow hover and follows the ship to its planet', () => {
  reset();
  accept(1, 0, 0, 2);
  const start = { x: target().x, y: target().y };
  assert.equal(d.size, 176);
  until(() => distance(target()) < d.size);
  assert.ok(distance(start, target()) > 100 && p.speed > 170);
  assert.deepEqual([d.timer, d.stage], [0, 0]);
  until(
    () => d.stage === 1,
    () => {
      const before = d.timer;
      fly();
      if (d.timer > before) assert.ok(p.speed < 170);
      if (d.stage === 0) assert.ok(d.timer < 0.9);
    },
  );
  assert.ok(d.timer >= 0.9 && d.timer < 0.91);
  assert.equal(d.size, 425);
  until(
    () => p.state === 2,
    () => {
      assert.equal(distance(target(), bodies[0]), 0);
      fly();
    },
  );
  assert.ok(distance(bodies[0]) < d.size);
  paid(1800);
});

for (const [delay, bonus] of [
  [0, 1000],
  [5, 500],
  [11, 0],
]) {
  test('clearing five hoops with ' + delay + 's of waiting earns ' + bonus + ' time bonus points', () => {
    reset();
    accept(2);
    until(() => d.stage === 1);
    assert.deepEqual([d.timer, d.target], [0, 1]);
    const start = p.time;
    for (let i = 0; i < delay * 120; i++) step();
    for (let i = 1; i < 5; i++) {
      assert.equal(d.target, i);
      until(() => d.stage > i);
      assert.equal(d.stage, i + 1);
      assert.ok(distance(marks[i]) < d.size);
      assert.equal(p.charge, 1);
    }
    assert.ok(Math.abs(p.time - start - d.timer) < 0.001);
    assert.equal(d.timer < 10 ? 1000 : d.timer < 15 ? 500 : 0, bonus);
    paid(1500 + bonus);
  });
}

test('a powered impact splits the comet and each drifting shard is collected exactly once', () => {
  reset();
  accept(3);
  until(() => distance(target()) < 120);
  assert.ok(distance(target()) < d.size);
  assert.deepEqual([p.dash, j.sling, d.stage, d.pieces], [0, 0, 0, 0]);
  fly(target(), true);
  assert.ok(p.dash > 0);
  assert.deepEqual([d.stage, d.pieces, d.size, p.charge], [1, 0, 124, 1]);
  const impact = { x: marks[3].x, y: marks[3].y };
  for (let i = 0; i < 3; i++) {
    const previous = d.pieces;
    until(
      () => d.pieces !== previous,
      () => {
        assert.equal(distance(marks[3], impact), 0);
        assert.ok(d.target >= 0 && d.target < 3 && !(previous & (1 << d.target)));
        fly();
      },
    );
    const bit = d.pieces ^ previous;
    assert.ok([1, 2, 4].includes(bit) && !(previous & bit));
    const fragment = Math.log2(bit);
    assert.ok(distance(marks[fragment]) < d.size);
    assert.ok(Math.abs(distance(marks[fragment], impact) - (365 + 66 * fragment)) < 0.01);
    assert.deepEqual([d.stage, p.charge], [2 + i, 1]);
  }
  assert.equal(d.pieces, 7);
  paid(2200);
});

test('the relay loses its light after a missed launch and can be retried from the same world', () => {
  reset();
  accept(4);
  function launch(aim) {
    until(() => distance(target()) < 380);
    until(
      () => Math.abs(j.arc) >= 1.6,
      () => step(),
    );
    assert.deepEqual([j.well, d.stage, d.target], [0, 0, 0]);
    const count = j.launches;
    if (aim) fly(marks[1], true);
    else step(0, 1, true);
    assert.deepEqual([j.launches, d.stage, d.target, d.size], [count + 1, 1, 1, 218]);
    assert.ok(Math.abs(d.timer - 3.8) < 0.001);
    assert.ok(Math.abs(distance(target(), bodies[0]) - 963) < 0.01);
  }
  launch(false);
  let elapsed = 0;
  until(
    () => d.stage === 0,
    () => {
      step();
      elapsed += j.rate / 120;
      assert.ok(Math.abs(d.timer - Math.max(0, 3.8 - elapsed)) < 0.001);
    },
  );
  assert.deepEqual([p.state, d.pay, d.target, d.timer], [0, 0, 0, 0]);
  launch(true);
  until(() => p.state === 2);
  assert.ok(d.timer > 0 && distance(target()) < d.size);
  paid(2500);
});

function deliverToLumen() {
  until(
    () => j.system === 1,
    () => fly(bodies[23], distance(bodies[23]) > 860 && p.charge === 1 && !p.dash),
  );
  assert.deepEqual([d.kind, d.system, d.world, d.size, d.variant], [5, 1, 18, 225, 4]);
  assert.equal(distance(target(), bodies[18]), 0);
  until(() => p.state === 2);
  assert.ok(distance(bodies[18]) < d.size);
}

test('a fragile parcel is only deliverable at the right moon in the assigned system', () => {
  reset();
  accept(5, 1, 18, 4);
  until(
    () => distance(bodies[18]) < 225,
    () => fly(bodies[18]),
  );
  assert.deepEqual([j.system, p.state, d.pay], [0, 0, 0]);
  deliverToLumen();
  assert.equal(d.stage, 0);
  paid(3500);
});

test('an unshielded hit breaks the glass and forfeits only the intact bonus', () => {
  reset();
  accept(5, 1, 18, 4);
  until(
    () => p.event === 2,
    () => fly(nearest(7)),
  );
  assert.deepEqual([p.hearts, d.stage, d.pay], [2, 1, 0]);
  deliverToLumen();
  assert.deepEqual([p.hearts, d.stage], [3, 1]);
  paid(2600);
});

test('clearing an active job discards its targets and prevents a payout at the abandoned objective', () => {
  reset();
  accept(1);
  until(() => d.stage === 1);
  const flight = () => [p.x, p.y, p.vx, p.vy, p.time, p.score, p.hearts, j.localTime];
  const before = flight();
  accept(0);
  assert.deepEqual(flight(), before);
  assert.ok(marks.every((m) => m.x === 0 && m.y === 0));
  until(
    () => distance(bodies[0]) < 300,
    () => fly(bodies[0]),
  );
  assert.deepEqual([p.state, d.kind, d.pay], [0, 0, 0]);
});

test('Home pays once and two more contracts can be flown without resetting the voyage', () => {
  reset();
  // Earn the three original stamps, then fly to the moving cottage.
  for (let i = 0; i < 3; i++) {
    until(
      () => p.stamps === i + 1,
      () => {
        const body = nearest(6 + i);
        fly(body, i === 1 && distance(body) < 225 && !p.dash && p.charge === 1);
      },
    );
  }
  until(
    () => p.state === 1,
    () => fly(bodies[3]),
  );
  assert.deepEqual([j.seals, j.delivered, d.kind], [7, 1, 0]);
  assert.ok(p.award >= 500 * p.hearts);

  const voyage = () => [
    p.score,
    p.x,
    p.y,
    p.time,
    j.localTime,
    p.stamps,
    p.stars,
    j.loops,
    j.seals,
    j.delivered,
    j.seen,
    ...bodies.slice(0, j.count).map((b) => b.kind),
  ];
  function resume(kind) {
    const saved = voyage();
    for (let i = 0; i < 120; i++) game.post_roam(pilot, chart, journey, 1, -1, true);
    assert.deepEqual(voyage(), saved);
    accept(kind);
    assert.deepEqual(voyage(), saved);
  }
  resume(0);
  assert.deepEqual([p.hearts, p.charge, p.shield, p.speed], [3, 1, 2.5, 0]);
  // The ship is still within docking range, with all three stamps.
  const banked = p.score;
  step();
  assert.ok(distance(bodies[3]) < 124);
  assert.deepEqual([p.state, p.score, j.delivered], [0, banked, 1]);
  accept(1);
  until(() => p.state === 2);
  paid(1800);
  const velocity = [p.vx, p.vy, p.speed];
  resume(2);
  assert.deepEqual([p.vx, p.vy, p.speed], velocity);
  until(() => p.state === 2);
  paid(2500);
  resume(0);
  until(
    () => distance(bodies[3]) < 60,
    () => fly(bodies[3]),
  );
  assert.deepEqual([p.state, j.delivered, d.kind, d.pay], [0, 1, 0, 0]);
  reset();
});

test('starting the inward slalom near 1910 m leaves room around the sun', () => {
  reset();
  for (let i = 0; i < 600 && Math.hypot(p.x, p.y) < 1910; i++) step(1);
  assert.ok(Math.abs(Math.hypot(p.x, p.y) - 1910) < 5);
  for (let variant = 0; variant < 4; variant++) {
    accept(2, 0, 0, variant);
    for (const hoop of marks) assert.ok(Math.hypot(hoop.x, hoop.y) > 400);
  }
});

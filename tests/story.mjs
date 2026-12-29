import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { after, test } from 'node:test';

const wasm = readFileSync(new URL('../engine/starpost.wasm', import.meta.url));
const game = (await WebAssembly.instantiate(wasm)).instance.exports;
game.__wasm_call_ctors?.();
const pilot = game.blood_alloc(game.post_pilot_bytes(), 16);
const chart = game.blood_alloc(game.post_chart_bytes(), 16);
const journey = game.blood_alloc(game.post_journey_bytes(), 16);
const preview = game.blood_alloc(16 * 8, 16);
after(() => {
  game.blood_free(preview, 16 * 8);
  game.blood_free(journey, game.post_journey_bytes());
  game.blood_free(chart, game.post_chart_bytes());
  game.blood_free(pilot, game.post_pilot_bytes());
});

// Read the same @repr(C) fields as the browser. All movement and progress
// come from the public controls, including visits to the hidden branch.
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
const p = fields({}, pilot, 'x y vx vy scroll speed time dash charge', true);
fields(p, pilot + 40, 'score hearts stamps stars chain combo award sector state event source');
const j = fields({}, journey + 120, 'system seen finds');
fields(j, journey + 48, 'arc', true);
fields(j, journey + 132, 'progress', true);
fields(j, journey + 172, 'ride release candidate');
const job = fields({}, journey + 188, 'kind system world stage pieces target pay');
const marks = Array.from({ length: 5 }, (_, i) => fields({}, journey + 236 + 8 * i, 'x y', true));
const story = fields({}, journey + 276, 'step letters');
fields(story, journey + 284, 'x y', true);
const bodies = Array.from({ length: 26 }, (_, i) => {
  const ptr = chart + 24 * i;
  return fields(fields({}, ptr, 'x y radius', true), ptr + 20, 'kind');
});
const distance = (to) => Math.hypot(to.x - p.x, to.y - p.y);
const target = () => marks[job.target];
const lanternBit = 1 << 14;

function reset(step = 0, letters = 0, seed = 0) {
  game.post_explore(pilot, chart, journey, seed);
  if (step) game.post_story(pilot, journey, step, letters);
  assert.deepEqual([p.score, p.stamps, j.system, j.finds, job.kind], [0, 0, 0, 0, 0]);
  assert.deepEqual([story.step, story.letters], [step, letters]);
}
function accept(kind, system = j.system, world = 0, variant = 0) {
  game.post_dispatch(pilot, chart, journey, kind, system, world, variant);
  assert.deepEqual([p.state, job.kind, job.system, job.world], [0, kind, system, world]);
}
function tick(x = 0, y = 0, dash = false) {
  assert.equal(p.state, 0);
  const score = p.score;
  game.post_roam(pilot, chart, journey, x, y, dash);
  assert.equal(p.score, score + p.award);
}
function fly(to, dashAt = Infinity) {
  const x = to.x - p.x - p.vx * 0.08;
  const y = to.y - p.y - p.vy * 0.08;
  const length = Math.max(100, Math.hypot(x, y));
  tick(x / length, y / length, length > dashAt && p.charge === 1 && !p.dash);
}
function until(done, action, limit = 3600) {
  for (let i = 0; !done(); i++) {
    if (i >= limit)
      assert.fail('Stalled at chapter ' + story.step + ', job ' + job.kind + ', system ' + j.system);
    action();
  }
}
function jump(gate, destination) {
  const from = j.system;
  until(
    () => j.system !== from,
    () => fly(bodies[gate], 800),
  );
  assert.deepEqual([j.system, p.event, p.source], [destination, 11, gate === 3 ? 23 : 47 - gate]);
  assert.ok(j.seen & (1 << destination));
}
function lightBeacon() {
  accept(4, j.system, 1, 15);
  until(
    () => j.candidate === 1,
    () => fly(bodies[1], 950),
  );
  game.post_orbit(pilot, chart, journey);
  assert.equal(j.ride, 1);
  until(() => Math.abs(j.arc) >= Math.PI / 2, tick, 400);
  until(() => game.post_forecast(pilot, chart, journey, preview, true), tick, 700);
  game.post_orbit(pilot, chart, journey);
  until(() => p.state === 2, tick, 112);
  assert.deepEqual([story.step, job.pay], [4, 2500]);
}

test('skipping the rescue, replaying the race and loading a log mid-flight never advance the story', () => {
  reset();
  accept(2);
  until(
    () => p.state === 2,
    () => fly(target()),
  );
  assert.equal(story.step, 0);
  game.post_story(pilot, journey, 4, 63);
  assert.deepEqual([story.step, story.letters], [0, 0]);
  reset(2);
  accept(2);
  until(
    () => p.state === 2,
    () => fly(target()),
  );
  assert.equal(story.step, 2);
});

test('lighting a beacon in Lumen unlocks the Firefly Gate there without a return trip', () => {
  reset(3);
  game.post_dispatch(pilot, chart, journey, 5, 5, 2, 19);
  assert.equal(job.kind, 0);
  jump(23, 1);
  assert.deepEqual([bodies[3].kind, bodies[3].radius], [0, 0]);
  lightBeacon();
  assert.deepEqual([bodies[3].kind, bodies[3].radius], [22, 186]);
});

test('one continuous rescue, race, comet and beacon run opens the route to Lantern Post', () => {
  reset();
  accept(1, 0, 0, 3);
  until(
    () => p.state === 2,
    () => fly(target(), 800),
  );
  assert.deepEqual([story.step, job.pay], [1, 1800]);
  accept(2, 0, 1, 7);
  until(
    () => p.state === 2,
    () => fly(target(), 460),
  );
  assert.deepEqual([story.step, job.stage], [2, 5]);
  accept(3, 0, 15, 11);
  until(
    () => distance(target()) < 220,
    () => fly(target(), 1250),
  );
  tick(0, 0, true);
  until(
    () => p.state === 2,
    () => fly(target()),
  );
  assert.deepEqual([story.step, job.pieces], [3, 7]);
  lightBeacon();
  accept(5, 5, 2, 19);
  jump(23, 1);
  assert.equal(bodies[3].kind, 22);
  jump(3, 5);
  assert.equal(bodies[3].kind, 0);
  assert.equal(distance(target()), distance(bodies[2]));
  until(
    () => distance(target()) < 245,
    () => fly(target(), 750),
  );
  assert.ok(p.speed > 170);
  assert.deepEqual([story.step, j.progress, job.pay], [4, 0, 0]);
  const stamps = p.stamps;
  until(
    () => p.state === 2,
    () => {
      const before = j.progress;
      fly(target());
      if (j.progress > before) {
        assert.ok(distance(target()) < 245 && p.speed < 170);
        assert.ok(j.progress - before <= 1 / 120 + 1e-6);
      }
    },
  );
  assert.ok(j.progress >= 1.2 && j.finds & lanternBit);
  assert.deepEqual([story.step, p.event, p.stamps, job.pay, p.award], [5, 16, stamps + 1, 3500, 4500]);
  accept(0);
  game.post_dispatch(pilot, chart, journey, 5, 5, 2, 19);
  assert.equal(job.kind, 0);
  jump(23, 1);
  jump(3, 5);
  assert.ok(j.progress >= 1.2 && j.finds & lanternBit);
  jump(24, 1);
  assert.equal(story.step, 5);
});

test('a regular garden delivery and hovering without the seedling cannot restore Nightjar', () => {
  reset(4);
  accept(5, 1, 18);
  jump(23, 1);
  until(
    () => p.state === 2,
    () => fly(target(), 800),
  );
  assert.equal(story.step, 4);
  accept(0);
  jump(3, 5);
  const station = bodies[2];
  until(
    () => distance(station) < 120 && p.speed < 170,
    () => fly(station),
  );
  let slowTicks = 0;
  for (let i = 0; i < 300; i++) {
    fly(station);
    if (distance(station) < 245 && p.speed < 170) slowTicks++;
  }
  assert.ok(slowTicks >= 145);
  assert.deepEqual([story.step, j.progress, j.finds & lanternBit], [4, 0, 0]);
  reset(5);
  jump(23, 1);
  jump(3, 5);
  until(
    () => j.finds & lanternBit,
    () => fly(station),
  );
  assert.deepEqual([p.state, p.event, job.pay, story.step], [0, 16, 0, 5]);
});

test('Dot finds lost mail once per system, including after a fresh launch with the saved log', () => {
  reset(1);
  until(
    () => p.event === 18,
    () => fly(story),
  );
  assert.deepEqual([p.source, p.award, p.charge, story.letters], [0, 750, 1, 1]);
  jump(23, 1);
  until(
    () => p.event === 18,
    () => fly(story),
  );
  assert.deepEqual([p.source, p.award, story.letters], [1, 750, 3]);
  reset(story.step, story.letters, 7);
  const approach = () => {
    fly(story);
    assert.notEqual(p.event, 18);
  };
  until(() => distance(story) < 75, approach);
  for (let i = 0; i < 120; i++) approach();
  assert.equal(story.letters, 3);
});

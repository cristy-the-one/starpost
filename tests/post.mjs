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

// All inputs go through the public Blood controls. The views are read-only.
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
const j = fields({}, journey + 120, 'system');
fields(j, journey + 48, 'arc', true);
fields(j, journey + 172, 'ride release candidate');
fields(j, journey + 188, 'job');
const story = fields({}, journey + 276, 'step letters');
fields(story, journey + 284, 'x y', true);
const mail = fields({}, journey + 292, 'focus system world located delivered answered replies choices');
fields(mail, journey + 324, 'x y progress size', true);
const wait = (id) => memory.getFloat32(journey + 340 + 4 * id, true);
const bodies = Array.from({ length: 26 }, (_, i) => fields({}, chart + 24 * i, 'x y', true));
const distance = (to) => Math.hypot(to.x - p.x, to.y - p.y);

const addresses = [
  ['Nori', 1, 0],
  ['Tavi', 2, 2],
  ['Bram', 4, 0],
  ['Kit', 0, 16],
  ['Iris', 3, 2],
  ['Rue', 0, 15],
];

function reset(step = 5, letters = 63) {
  game.post_explore(pilot, chart, journey, 0);
  if (step) game.post_story(pilot, journey, step, letters);
  assert.deepEqual(
    [p.score, j.system, mail.focus, mail.located, mail.delivered, mail.replies],
    [0, 0, -1, 0, 0, 0],
  );
}
function restore(located, delivered, answered, replies, choices, focus = -1) {
  game.post_mail_restore(pilot, chart, journey, located, delivered, answered, replies, choices, focus);
}
function track(id) {
  game.post_track(pilot, chart, journey, id);
}
function answer(id, choice) {
  game.post_answer(pilot, journey, id, choice);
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
      assert.fail(`Stalled tracking ${mail.focus} in system ${j.system} with progress ${mail.progress}`);
    action();
  }
}
function jump(gate, destination) {
  const from = j.system;
  until(
    () => j.system !== from,
    () => fly(bodies[gate], 800),
  );
  assert.deepEqual([j.system, p.event, p.source], [destination, 11, 47 - gate]);
}

test('Dot can find a first letter, reach its recipient and bring the reply home in one flight', () => {
  reset(1, 0);
  track(0);
  assert.equal(mail.focus, -1);
  until(
    () => p.event === 18,
    () => fly(story),
  );
  assert.equal(story.letters, 1);
  for (const id of [-2, 1, 6]) {
    track(id);
    assert.equal(mail.focus, -1);
  }
  track(0);
  assert.deepEqual([mail.focus, mail.system, mail.world], [0, 1, 0]);
  answer(0, 1);
  assert.deepEqual([mail.answered, mail.choices], [0, 0]);
  track(-1);
  assert.deepEqual([mail.focus, story.letters], [-1, 1]);
  track(0);
  jump(23, 1);
  until(
    () => mail.delivered,
    () => fly(mail),
  );
  assert.deepEqual([mail.delivered, p.event, p.source], [1, 19, 0]);
  answer(0, 1);
  assert.deepEqual([mail.answered, mail.choices, mail.replies], [1, 1, 0]);
  jump(24, 0);
  assert.deepEqual([mail.replies, story.step, p.state], [1, 1, 0]);
});

function investigate(id, world) {
  const clue = bodies[world];
  assert.deepEqual([mail.x, mail.y], [clue.x, clue.y]);
  if (id === 1) {
    // Let the tunnel's speed boost wear off before trying a slow approach.
    until(() => p.speed < 170, tick);
    until(
      () => distance(clue) < 225 && p.charge === 1,
      () => fly(clue),
    );
    assert.equal(mail.located, 0);
    tick(0, 0, true);
  } else if (id === 2 || id === 3) {
    until(
      () => j.candidate === world,
      () => fly(clue, 900),
    );
    game.post_orbit(pilot, chart, journey);
    assert.equal(j.ride, world);
    until(() => Math.abs(j.arc) >= Math.PI / 2, tick, 400);
    // Rosette needs the turn alone. Glacier needs a launch as well.
    assert.equal(mail.located, id === 2 ? 1 << id : 0);
    game.post_orbit(pilot, chart, journey);
    until(() => j.ride < 0, tick, 200);
  } else if (id === 4) {
    until(
      () => distance(clue) < 240,
      () => fly(clue),
    );
    assert.ok(p.speed > 170);
    assert.equal(mail.progress, 0);
    until(
      () => mail.located,
      () => {
        const before = mail.progress;
        fly(clue);
        if (mail.progress > before) {
          assert.ok(distance(clue) < 250 && p.speed < 170);
          assert.ok(mail.progress - before <= 1 / 90 + 1e-6);
        }
      },
    );
  } else {
    until(
      () => mail.located,
      () => fly(clue, 900),
    );
    assert.ok(distance(clue) < 520);
  }
  assert.deepEqual([mail.located, mail.delivered, mail.size], [1 << id, 0, 182]);
}

for (const [id, [name, system, world]] of addresses.entries()) {
  test(`tracking ${name} reveals a moving ship and pays once without ending the flight`, () => {
    reset();
    assert.deepEqual([game.post_destination(id), game.post_landmark(id)], [system, world]);
    track(id);
    assert.deepEqual([mail.focus, mail.system, mail.world], [id, system, world]);
    while (j.system !== system) {
      if (system < 3) jump(23, j.system + 1);
      else jump(24, (j.system + 4) % 5);
      assert.deepEqual([mail.focus, mail.located], [id, 0]);
    }
    investigate(id, world);
    const start = [mail.x, mail.y];
    fly(mail);
    assert.notDeepEqual([mail.x, mail.y], start);
    until(
      () => mail.delivered,
      () => fly(mail),
    );
    assert.deepEqual([p.event, p.source, p.award, p.state], [19, id, 1800, 0]);
    assert.deepEqual([mail.focus, mail.delivered, story.letters], [-1, 1 << id, 63]);
    track(id);
    assert.equal(mail.focus, -1);
    tick();
    assert.notEqual(p.event, 19);
  });
}

test('switching correspondence or taking a job keeps a located ship on the saved route', () => {
  reset();
  restore(32, 0, 0, 0, 0, 5);
  assert.deepEqual([mail.focus, mail.size], [5, 182]);
  track(3);
  assert.deepEqual([mail.focus, mail.located], [3, 32]);
  track(5);
  game.post_dispatch(pilot, chart, journey, 5, 1, 18, 0);
  assert.deepEqual([mail.focus, mail.size, j.job], [5, 182, 5]);
  until(
    () => mail.delivered,
    () => fly(mail),
  );
  assert.deepEqual([p.event, p.source, p.state, j.job], [19, 5, 0, 5]);
});

test('restore only credits found mail and cannot replace a live flight log', () => {
  reset(1, 5);
  restore(63, 63, 63, 63, 63, 0);
  assert.deepEqual(
    [mail.located, mail.delivered, mail.answered, mail.replies, mail.choices],
    [5, 5, 5, 5, 5],
  );
  assert.deepEqual([p.score, mail.focus], [0, -1]);
  tick();
  restore(0, 0, 0, 0, 0);
  assert.deepEqual([mail.delivered, mail.replies, mail.choices], [5, 5, 5]);
  reset();
  // Invalid flags are removed at each step from located through answered.
  restore(0b000111, 0b011011, 0b010101, 63, 63, 4);
  assert.deepEqual(
    [mail.located, mail.delivered, mail.answered, mail.replies, mail.choices],
    [7, 3, 1, 1, 1],
  );
});

test('both answers are final and the replies arrive after twelve seconds of flight', () => {
  reset();
  restore(3, 3, 0, 0, 0);
  answer(0, -1);
  answer(1, 2);
  assert.equal(mail.answered, 0);
  answer(0, 0);
  answer(1, 1);
  answer(0, 1);
  answer(1, 0);
  assert.deepEqual([mail.answered, mail.choices, mail.replies], [3, 2, 0]);
  for (let i = 0; i < 1439; i++) tick();
  assert.equal(mail.replies, 0);
  until(() => mail.replies === 3, tick, 3);
  assert.equal(mail.choices, 2);
});

test('a jump brings pending replies back early while preserving old replies and unsent mail', () => {
  reset();
  restore(7, 7, 3, 1, 2, 3);
  assert.deepEqual([mail.answered, mail.choices, mail.replies], [3, 2, 1]);
  jump(23, 1);
  assert.ok(p.time < 12);
  assert.deepEqual([mail.delivered, mail.answered, mail.replies, mail.choices, mail.focus], [7, 3, 3, 2, 3]);
});

test('only an outstanding reply can resume its saved countdown', () => {
  reset();
  restore(7, 7, 3, 1, 2);
  for (const id of [0, 1, 2]) game.post_mail_wait(pilot, journey, id, 0.5);
  for (const invalid of [-1, 0, 13, NaN]) game.post_mail_wait(pilot, journey, 1, invalid);
  assert.deepEqual([wait(0), wait(1), wait(2)], [0, 0.5, 0]);
  tick();
  game.post_mail_wait(pilot, journey, 1, 12);
  for (let i = 1; i < 59; i++) tick();
  assert.equal(mail.replies, 1);
  until(() => mail.replies === 3, tick, 2);
  assert.equal(wait(1), 0);
});

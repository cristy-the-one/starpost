// Real flight controls drive the compiled Blood module. No test teleports a pilot,
// edits the chart or grants itself a pickup.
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

// Read-only views of the @repr(C) types in the order specified by Blood.
function view(ptr, floats, integers) {
  const keys = [...floats, ...integers];
  const data = new DataView(game.memory.buffer, ptr, keys.length * 4);
  const result = {};
  keys.forEach((key, i) =>
    Object.defineProperty(result, key, {
      get: () => (i < floats.length ? data.getFloat32(i * 4, true) : data.getInt32(i * 4, true)),
    }),
  );
  return result;
}
const p = view(
  pilot,
  ['x', 'y', 'vx', 'vy', 'scroll', 'speed', 'time', 'dash', 'charge', 'shield'],
  [
    'score',
    'hearts',
    'stamps',
    'stars',
    'chain',
    'combo',
    'award',
    'sector',
    'state',
    'event',
    'source',
    'smashed',
  ],
);
const j = view(
  journey,
  ['aimX', 'aimY', 'song', 'aurora', 'warp', 'buffer'],
  ['rings', 'cores', 'seals', 'count', 'portals', 'seed'],
);
const orbit = view(
  journey + 48,
  ['arc', 'pull', 'trim', 'sling', 'peak'],
  ['well', 'lap', 'loops', 'blueBest', 'redBest', 'launches', 'bonus'],
);
const signal = view(
  journey + 136,
  ['localTime', 'rate', 'strength', 'ratio', 'closing', 'echo'],
  ['radio', 'tuned', 'passes'],
);
const bodies = Array.from({ length: game.post_chart_bytes() / 24 }, (_, i) =>
  view(chart + 24 * i, ['x', 'y', 'radius', 'home', 'sway'], ['kind']),
);
const snapshot = () =>
  [
    [pilot, game.post_pilot_bytes()],
    [chart, game.post_chart_bytes()],
    [journey, game.post_journey_bytes()],
  ].map(([start, size]) => new Uint8Array(game.memory.buffer, start, size).slice());

function reset(seed) {
  game.post_explore(pilot, chart, journey, seed);
  assert.equal(j.seed, seed);
  assert.deepEqual([p.x, p.y, p.hearts, p.score, j.seals, j.portals], [740, 0, 3, 0, 0, 0]);
}
function step(dx = 0, dy = 0, dash = false) {
  const score = p.score;
  game.post_roam(pilot, chart, journey, dx, dy, dash);
  assert.equal(p.score, score + p.award);
  assert.ok(p.charge >= 0 && p.charge <= 1);
  assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y));
}
const distance = (target) => Math.hypot(target.x - p.x, target.y - p.y);
function nearest(kind) {
  let best;
  for (let i = 0; i < j.count; i++) {
    const b = bodies[i];
    if (b.kind === kind && (!best || distance(b) < distance(best))) best = b;
  }
  return best;
}
// Send an analog stick vector. Ease off near the goal to account for glide.
function approach(target, dash = false) {
  const x = target.x - p.x - p.vx * 0.08;
  const y = target.y - p.y - p.vy * 0.08;
  const scale = Math.max(100, Math.hypot(x, y));
  step(x / scale, y / scale, dash);
}
function until(done, action, limit = 120 * 20) {
  for (let i = 0; !done(); i++) {
    assert.ok(
      i < limit && !p.state,
      'Pilot stuck or lost at ' + [p.x, p.y] + ' on chart ' + j.seed + ' with seals ' + j.seals,
    );
    action();
  }
}

test('a chart replays from a seed, and different seeds move the landmarks', () => {
  reset(107);
  const initial = snapshot();
  const first = bodies[0].x;
  reset(108);
  assert.notEqual(bodies[0].x, first);
  for (let i = 0; i < 80; i++) step(1, -1, i === 0);
  reset(107);
  assert.deepEqual(snapshot(), initial);
});

test('the pilot can idle, glide on release, countersteer and dash along the last heading', () => {
  reset(1); // Clear of star pickups during this dash.
  for (let i = 0; i < 240; i++) step();
  assert.deepEqual([p.x, p.y, p.state, p.stamps], [740, 0, 0, 0]);
  for (let i = 0; i < 40; i++) step(1);
  const x = p.x;
  const speed = p.vx;
  for (let i = 0; i < 12; i++) step();
  assert.ok(p.x - x > 24 && p.vx > 0 && p.vx < speed);
  for (let i = 0; i < 10; i++) step(-1);
  assert.ok(p.vx < 0);
  step(0, 0, true);
  assert.ok(p.vx < -700 && p.dash > 0 && p.charge === 0);
  const dash = p.dash;
  step(0, 0, true);
  assert.ok(p.dash < dash && p.charge > 0);
});

test('all three pools transport once, then require leaving and re-entering', () => {
  for (let i = 0; i < 3; i++) {
    reset(0);
    const target = 12 + ((i + 1) % 3);
    until(
      () => j.portals,
      () => approach(bodies[12 + i]),
    );
    assert.deepEqual([p.event, p.source, p.charge, distance(bodies[target])], [9, target, 1, 0]);
    assert.equal(p.sector, target - 12);
    // Stay inside the moving pool beyond the cooldown. Then drift away and fly back in.
    for (let tick = 0; tick < 360; tick++) {
      approach(bodies[target]);
      assert.ok(distance(bodies[target]) < bodies[target].radius);
    }
    assert.equal(j.portals, 1);
    for (let tick = 0; tick < 720; tick++) step();
    assert.ok(distance(bodies[target]) > 140);
    assert.equal(j.portals, 1);
    until(
      () => j.portals === 2,
      () => approach(bodies[target]),
    );
    assert.equal(p.sector, (i + 2) % 3);
  }
});

test('the galaxy rim slows repeated outward dashes and nudges the pilot back', () => {
  reset(0);
  for (let i = 0; i < 2100; i++) {
    step(0, 1, p.charge === 1 && !p.dash);
    assert.ok(Math.hypot(p.x, p.y) < 5900);
  }
  assert.ok(Math.hypot(p.x, p.y) > 5600);
  for (let i = 0; i < 300; i++) step();
  assert.ok(Math.hypot(p.x, p.y) < 5600);
});

test('twelve collected stars start a temporary aurora and a scoring chain', () => {
  reset(0);
  const doubled = [];
  function collect(star) {
    approach(star);
    if (p.event !== 1) return;
    if (signal.echo > 0) doubled.push(p.stars);
    assert.equal(p.award, 50 * p.combo * (signal.echo > 0 ? 2 : 1));
  }
  for (let i = 29; i < 38; i++) {
    until(
      () => bodies[i].kind < 0,
      () => collect(bodies[i]),
    );
  }
  assert.equal(j.aurora, 0);
  until(
    () => p.stars >= 12,
    () => collect(nearest(1)),
  );
  assert.equal(j.aurora, 4);
  assert.equal(p.combo, 2);
  assert.deepEqual(doubled, [11, 12]);
  assert.equal(p.score, 900 + 2 * 100 + 300 * j.rings);
  for (let i = 0; i < 490; i++) step();
  assert.equal(j.aurora, 0);
});

test('flying into a cinder unpowered hurts but leaves the objective intact', () => {
  reset(0);
  let hits = 0;
  let lastHit = -2;
  let cinderHits = 0;
  until(
    () => p.state === -1,
    () => {
      approach(nearest(7));
      if (p.event !== 2) return;
      assert.ok(p.time - lastHit >= 1.74, 'incoming damage during the shield window');
      lastHit = p.time;
      hits++;
      if (p.source >= 8 && p.source <= 10) {
        cinderHits++;
        assert.equal(bodies[p.source].kind, 7);
      }
      assert.equal(p.hearts, 3 - hits);
      assert.equal(j.cores, 0);
      assert.equal(p.charge, 1);
    },
  );
  assert.ok(cinderHits > 0);
  assert.equal(hits, 3);
  const lost = snapshot();
  game.post_roam(pilot, chart, journey, 0, 1, true);
  assert.deepEqual(snapshot(), lost);
});

// Exercise all six permutations of the three tasks. Return via the mailbox
// after each one so we also check that partial collections never finish.
for (const [seed, order] of [
  [0, '123'],
  [7, '132'],
  [21, '213'],
  [42, '231'],
  [76, '312'],
  [901, '321'],
]) {
  test('delivery on chart ' + seed + ' in order ' + order, () => {
    reset(seed);
    let seals = 0;
    for (const key of order) {
      const task = Number(key) - 1;
      const before = p.stamps;
      seals |= 1 << task;
      until(
        () => j.seals === seals,
        () => {
          const target = nearest(6 + task);
          const smash = task === 1 && distance(target) < 225;
          approach(target, smash && !p.dash && p.charge === 1);
        },
      );
      assert.equal(p.stamps, before + 1);
      assert.ok(p.award >= 1000 && p.charge === 1);
      until(
        () => distance(bodies[3]) < 124,
        () => approach(bodies[3]),
      );
      assert.equal(p.state, seals === 7 ? 1 : 0);
    }
    assert.deepEqual([j.rings, j.cores, j.song, p.stamps], [4, 3, 3, 3]);
    assert.ok(p.award >= p.hearts * 500);
    const delivered = snapshot();
    for (let i = 0; i < 120; i++) game.post_roam(pilot, chart, journey, 1, -1, true);
    assert.deepEqual(snapshot(), delivered);
  });
}

test('the sky whale joins the ship and blocks exactly one unpowered impact', () => {
  reset(0);
  until(
    () => j.seals === 4,
    () => approach(bodies[11]),
  );
  assert.equal(bodies[11].kind, 14);
  const target = () => nearest(7);
  until(
    () => p.event === 10,
    () => approach(target()),
  );
  assert.equal(bodies[11].kind, -14);
  assert.equal(p.hearts, 3);
  assert.ok(p.shield > 0);
  until(
    () => p.event === 2,
    () => approach(target()),
  );
  assert.equal(p.hearts, 2);
});

test('the Ember stamp doubles the idle dash recharge rate', () => {
  reset(0);
  until(
    () => j.seals === 2,
    () => {
      const core = nearest(7);
      approach(core, distance(core) < 225 && p.dash === 0 && p.charge === 1);
    },
  );
  until(
    () => p.dash === 0 && p.speed < 1,
    () => step(),
  );
  step(1, 0, true);
  assert.equal(p.charge, 0);
  step();
  assert.ok(Math.abs(p.charge - 1.34 / 120) < 0.00001);
});

test('the Sapphire stamp collects a distant star after Aurora wears off', () => {
  reset(0);
  until(
    () => j.seals === 1,
    () => approach(nearest(6)),
  );
  // Follow the mailbox out of the well and make sure Aurora actually activates.
  until(
    () => distance(bodies[3]) < 60,
    () => approach(bodies[3]),
  );
  until(
    () => p.stars >= 12,
    () => approach(nearest(1)),
  );
  assert.ok(j.aurora > 0 && orbit.well === -1);
  until(
    () => j.aurora === 0 && p.speed < 1,
    () => step(),
  );
  const star = nearest(1);
  assert.ok(distance(star) > 160);
  until(
    () => star.kind === -1,
    () => approach(star),
  );
  assert.ok(distance(star) > 150 && distance(star) <= 162);
});

// Aim to one side of the planet, then let go inside its gravity well.
// The sign chooses a clockwise or counterclockwise approach in screen coordinates.
function bank(world, spin) {
  const b = bodies[world];
  const offset = (spin * 240) / Math.hypot(b.x, b.y);
  until(
    () => distance(b) < 390,
    () => approach({ x: b.x + b.y * offset, y: b.y - b.x * offset }),
  );
  assert.equal(orbit.well, world);
  assert.ok(orbit.pull > 0.9);
}

// On moving planets home and sway carry the planet's own velocity.
const relativeSpeed = (b) => Math.hypot(p.vx - b.home, p.vy - b.sway);

test('a direct dive skims the atmosphere and a hands-off bank gathers speed in both directions', () => {
  reset(0);
  for (let tick = 0; tick < 800; tick++) {
    approach(bodies[0]);
    assert.ok(distance(bodies[0]) >= 215.99);
  }
  assert.ok(distance(bodies[0]) < 220);
  for (const spin of [-1, 1]) {
    reset(0);
    bank(0, spin);
    const entrySpeed = relativeSpeed(bodies[0]);
    until(
      () => orbit.lap === 1,
      () => {
        step();
        assert.ok(distance(bodies[0]) > 215 && distance(bodies[0]) < 400);
      },
    );
    assert.ok(orbit.arc * spin >= Math.PI * 2);
    assert.ok(orbit.trim > 0.9 && relativeSpeed(bodies[0]) > entrySpeed + 100);
    assert.ok(orbit.peak >= p.speed);
    const firstLapSpeed = relativeSpeed(bodies[0]);
    until(
      () => orbit.lap === 2,
      () => step(),
    );
    assert.ok(relativeSpeed(bodies[0]) > firstLapSpeed + 50);
  }
});

test('the first three laps pay once per planet, even after leaving and banking the other way', () => {
  reset(42);
  for (const world of [0, 1]) {
    for (const spin of [1, -1]) {
      bank(world, spin);
      const bonuses = [];
      until(
        () => orbit.lap === 4,
        () => {
          step();
          if (orbit.bonus) {
            bonuses.push(orbit.bonus);
            assert.ok(p.award >= orbit.bonus);
          }
        },
      );
      assert.deepEqual(bonuses, spin === 1 ? [500, 1000, 1500] : []);
      assert.equal(world === 0 ? orbit.blueBest : orbit.redBest, 4);
      until(
        () => distance(bodies[3]) < 60,
        () => approach(bodies[3]),
      );
      until(
        () => p.speed < 1,
        () => step(),
      );
      assert.deepEqual([orbit.well, orbit.arc, orbit.lap], [-1, 0, 0]);
    }
  }
  assert.equal(orbit.loops, 16);
});

test('a quarter turn unlocks a tangent slingshot that carries past dash expiry', () => {
  reset(0);
  bank(0, 1);
  step(0, 0, true);
  assert.ok(p.dash > 0 && orbit.launches === 0 && orbit.sling === 0);
  reset(0);
  bank(0, 1);
  until(
    () => orbit.arc >= Math.PI / 2,
    () => step(),
  );
  const dx = p.vx / p.speed;
  const dy = p.vy / p.speed;
  step(0, 0, true);
  assert.ok((p.vx * dx + p.vy * dy) / p.speed > 0.99);
  assert.ok(p.speed > 1050 && orbit.launches === 1 && orbit.arc === 0);
  for (let i = 0; i < 70; i++) step();
  assert.ok(orbit.well === -1 && p.dash === 0 && orbit.sling > 0 && p.speed > 750);
});

test('a pilot can aim the slingshot outward, steer across it and brake with reverse thrust', () => {
  reset(0);
  bank(0, 1);
  until(
    () => orbit.arc >= Math.PI / 2,
    () => step(),
  );
  const dx = (p.x - bodies[0].x) / distance(bodies[0]);
  const dy = (p.y - bodies[0].y) / distance(bodies[0]);
  assert.ok(Math.abs((p.vx * dx + p.vy * dy) / p.speed) < 0.15);
  step(dx, dy, true);
  assert.ok(orbit.launches === 1 && (p.vx * dx + p.vy * dy) / p.speed > 0.99);
  for (let i = 0; i < 20; i++) step(-dy, dx);
  assert.ok(orbit.sling > 0 && (p.vy * dx - p.vx * dy) / p.speed > 0.4);
  const speed = p.speed;
  step(-p.vx / speed, -p.vy / speed);
  assert.ok(p.speed < speed && orbit.sling === 0 && p.dash === 0);
});

const system = view(
  journey + 96,
  [],
  ['once', 'twice', 'thrice', 'crystals', 'tunnels', 'visits', 'id', 'seen', 'finds'],
);
const remote = view(journey + 132, ['progress'], []);
const separation = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
test('the solar system moves during idle flight, with moons, gates and crystals tied to their parents', () => {
  reset(0);
  const start = bodies.slice(0, 29).map((b) => ({ x: b.x, y: b.y }));
  for (let i = 0; i < 120 * 12; i++) {
    step();
    for (const [moon, parent] of [
      [18, 0],
      [19, 1],
      [20, 15],
      [21, 16],
      [22, 17],
    ]) {
      assert.ok(Math.abs(separation(bodies[moon], bodies[parent]) - 776) < 0.01);
    }
    for (let id = 0; id < 3; id++) {
      assert.ok(Math.abs(separation(bodies[12 + id], bodies[id]) - 555) < 0.01);
      assert.ok(Math.abs(separation(bodies[26 + id], bodies[16]) - 287) < 0.01);
    }
  }
  for (const i of [0, 1, 2, 3, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24]) {
    assert.ok(separation(bodies[i], start[i]) > 300, 'stationary body ' + i);
  }
  assert.deepEqual([bodies[25].x, bodies[25].y, p.x, p.y], [0, 0, 740, 0]);
  assert.ok(Math.abs(separation(bodies[23], bodies[24]) - 9980) < 0.02);
});

// Hold each stick vector for four 120 Hz physics ticks. Offset the aim
// toward one side of the well to skim the outside of its horizon.
function intercept(id, radius, offset = 0) {
  const target = bodies[id];
  let frame = 0;
  until(
    () => distance(target) < radius,
    () => {
      const x = target.x - p.x,
        y = target.y - p.y;
      const d = Math.hypot(x, y);
      const dx = x - (offset * y) / d,
        dy = y + (offset * x) / d;
      const len = Math.hypot(dx, dy);
      for (let i = 0; i < 4; i++) step(dx / len, dy / len, i === 0 && frame % 51 === 0);
      frame++;
    },
    600,
  );
  assert.equal(orbit.well, id);
}

test('Glacier crystals, a Verdant orbit and a Marigold launch earn distinct stamps', () => {
  reset(0);
  intercept(16, 384);
  until(
    () => system.crystals === 3,
    () => step(),
  );
  assert.deepEqual([j.seals, p.stamps, p.event], [16, 1, 13]);
  for (let i = 0; i < 120 * 3; i++) step();
  assert.equal(system.crystals, 3);
  reset(0);
  intercept(15, 384);
  until(
    () => orbit.lap === 1,
    () => step(),
  );
  assert.deepEqual([j.seals, p.stamps, j.aurora], [8, 1, 6]);
  assert.ok(p.award >= 1500);
  reset(0);
  intercept(17, 384);
  until(
    () => orbit.lap === 2,
    () => step(),
  );
  assert.equal(p.stamps, 0);
  const before = orbit.launches;
  step(0, 0, true);
  assert.deepEqual([j.seals, p.stamps, orbit.launches], [32, 1, before + 1]);
  assert.ok(p.speed > 1780);
});

test('a sun loop and a moon loop use different orbit radii and a moon grants Aurora', () => {
  for (const id of [18, 25]) {
    reset(0);
    intercept(id, bodies[id].radius * 0.8);
    until(
      () => orbit.lap === 1,
      () => step(),
    );
    assert.equal(orbit.well, id);
    assert.ok(system.once & (1 << id));
    assert.ok(system.visits & (1 << id));
    assert.equal(orbit.bonus, 500);
    if (id === 18) {
      assert.ok(distance(bodies[id]) < 180);
      assert.equal(j.aurora, 4);
    } else assert.ok(distance(bodies[id]) > 240);
  }
});
test('a black hole accepts a fast escape burn or sends a dive into the adjacent system exactly once', () => {
  reset(0);
  intercept(23, 440, 320);
  until(
    () => orbit.lap === 1,
    () => step(),
  );
  step(0, 0, true);
  assert.ok(p.speed > 1900 && orbit.sling > 0);
  for (let i = 0; i < 88; i++) step();
  assert.equal(system.tunnels, 0);
  assert.ok(distance(bodies[23]) > 540);
  for (const id of [23, 24]) {
    reset(0);
    intercept(id, 420);
    const hearts = p.hearts;
    until(
      () => p.event === 11,
      () => step(),
    );
    assert.deepEqual(
      [p.source, p.hearts, orbit.well, orbit.arc, system.tunnels],
      [47 - id, hearts, -1, 0, 1],
    );
    assert.ok(Math.abs(distance(bodies[47 - id]) - 566) < 0.01);
    assert.equal(system.id, id === 23 ? 1 : 4);
    assert.equal(system.seen, 1 | (1 << system.id));
    for (let i = 0; i < 420; i++) step();
    assert.equal(system.tunnels, 1);
    assert.ok(distance(bodies[47 - id]) > 1500);
  }
});

test('keyboard flight chains a moon, Verdant, the Lumen manta and Ember before returning home', () => {
  reset(0);
  let frame = 0;
  function fly(end, x = 0, y = 0, dash = false) {
    while (frame < end) {
      for (let i = 0; i < 4 && !p.state; i++) {
        step(x, y, dash);
        dash = false;
        assert.ok(p.speed <= 2041);
      }
      frame++;
    }
  }
  fly(32, 1);
  fly(52, 1, 1);
  fly(86, 1);
  fly(176);
  assert.equal(orbit.well, 18);
  assert.ok(system.once & (1 << 18));
  fly(374, 0, 0, true);
  assert.deepEqual([j.seals, orbit.well], [8, 15]);
  fly(438, 0, 0, true);
  fly(486, 0, -1, true);
  fly(534, 0, -1, true);
  fly(608, 0, -1, true);
  assert.equal(orbit.well, 23);
  // Ride the ejection burn inward. One small correction puts the ship
  // alongside Lumen's manta. Turn back into the orange gate for Sol.
  fly(747);
  assert.deepEqual([system.id, system.tunnels], [1, 1]);
  fly(761, 0, -1);
  fly(824);
  assert.deepEqual([system.finds, remote.progress, p.stamps], [4, 2, 2]);
  fly(850, -1, -1, true);
  fly(892, -1);
  fly(946, -1, 0, true);
  assert.deepEqual([system.id, system.tunnels, remote.progress], [0, 2, 0]);
  fly(1005);
  fly(1043, -1, 1, true);
  fly(1205);
  assert.deepEqual([j.seals, system.finds, p.stamps, orbit.well, p.state], [10, 4, 3, 1, 0]);
  fly(1238, -1, 1, true);
  fly(1268, -1);
  fly(1300);
  assert.deepEqual([p.state, p.hearts, orbit.launches, orbit.loops], [1, 3, 3, 6]);
  assert.ok(distance(bodies[3]) <= 124);
});

// The two gate colors take opposite steps around the five-system ring.
// Check the state on the exact crossing tick, before any new pickups.
function transit(gate, beforeCrossing) {
  const origin = system.id;
  const next = (origin + (gate === 23 ? 1 : 4)) % 5;
  const tunnels = system.tunnels;
  const seen = system.seen;
  const target = bodies[gate];
  until(
    () => distance(target) < 180,
    () => approach(target, distance(target) > 860 && p.charge === 1 && !p.dash),
    120 * 40,
  );
  assert.equal(orbit.well, gate);
  beforeCrossing?.();
  const inventory = () => [p.score, p.hearts, p.stamps, p.stars, j.seals, system.finds];
  const cargo = inventory();
  until(
    () => system.id !== origin,
    () => approach(target),
  );
  assert.deepEqual(inventory(), cargo);
  assert.deepEqual([p.event, p.source, system.id, system.tunnels], [11, 47 - gate, next, tunnels + 1]);
  assert.equal(system.seen, seen | (1 << next));
}

test('a circuit in both directions restores each local chart and advances the orbits while away', () => {
  reset(0);
  const page = () => ({
    visits: system.visits,
    progress: remote.progress,
    pickups: bodies.slice(0, j.count).map((b) => b.kind),
  });
  const pages = new Map();
  for (const gate of [23, 24]) {
    for (let hop = 0; hop < 5; hop++) {
      transit(gate, () =>
        pages.set(system.id, { state: page(), planet: { x: bodies[0].x, y: bodies[0].y } }),
      );
      const previous = pages.get(system.id);
      if (previous) {
        assert.deepEqual(page(), previous.state);
        assert.ok(separation(previous.planet, bodies[0]) > 50);
      } else {
        assert.equal(system.visits, 0);
        assert.ok(!page().pickups.some((kind) => kind < 0));
      }
      if (system.id !== 0) {
        for (const [moon, parent] of [
          [18, 0],
          [19, 1],
          [20, 15],
        ]) {
          assert.ok(Math.abs(separation(bodies[moon], bodies[parent]) - 742) < 0.01);
        }
      }
    }
    assert.deepEqual([system.id, system.seen], [0, 31]);
  }
  assert.equal(system.tunnels, 10);
  reset(0);
  assert.deepEqual([system.id, system.tunnels, system.seen, system.finds, system.visits], [0, 0, 1, 0, 0]);
});

function completeOrbit(id, laps = 1) {
  const body = bodies[id];
  let captured = false;
  until(
    () => orbit.well === id && orbit.lap >= laps,
    () => {
      captured = distance(body) < (captured ? body.radius - 10 : body.radius * 0.76);
      if (captured) step();
      else approach(body, distance(body) > 900 && !p.dash && p.charge === 1);
    },
    120 * 30,
  );
}

function encounter() {
  const target = bodies[2];
  until(
    () => p.event === 16,
    () => {
      if (system.id === 4) return approach(nearest(21));
      if (system.id === 3 && distance(target) < 160) return step();
      approach(target, system.id === 2 && distance(target) < 140);
    },
  );
}

test('a pilot can log all twelve discoveries in one flight and deliver four distant stamps in Sol', () => {
  reset(0);
  for (let id = 1; id <= 4; id++) {
    transit(23);
    const shift = (id - 1) * 3;
    const earlier = (1 << shift) - 1;
    assert.deepEqual([system.id, system.finds, remote.progress], [id, earlier, 0]);
    encounter();
    assert.ok(Math.abs(remote.progress - [0, 2, 1, 0.8, 3][id]) < 0.001);
    assert.deepEqual(
      [p.source, p.award, p.stamps, j.aurora, system.finds],
      [2, 1000, id, 6, earlier | (4 << shift)],
    );
    completeOrbit(0);
    assert.deepEqual(
      [p.event, p.source, p.award, p.stamps, system.finds],
      [14, 0, 750 + 500, id, earlier | (5 << shift)],
    );
    completeOrbit(18);
    assert.deepEqual(
      [p.event, p.source, p.award, p.stamps, system.finds],
      [15, 18, 750 + 500, id, earlier | (7 << shift)],
    );
    assert.equal(p.state, 0);
  }
  transit(23);
  assert.deepEqual([system.id, j.seals, system.finds, p.stamps], [0, 0, 0xfff, 4]);
  until(
    () => p.state === 1,
    () => approach(bodies[3]),
  );
  assert.ok(distance(bodies[3]) < 124);
});

test('leaving Lumen saves local lap bonuses without transferring them to the same planet slot in Sol', () => {
  reset(0);
  const paid = () => [system.once, system.twice, system.thrice];
  transit(23);
  completeOrbit(0, 3);
  assert.deepEqual(paid(), [1, 1, 1]);
  assert.deepEqual([orbit.bonus, p.stamps, system.finds], [1500, 1, 1]);
  transit(24);
  assert.deepEqual(paid(), [0, 0, 0]);
  transit(23);
  assert.deepEqual(paid(), [1, 1, 1]);
  completeOrbit(0);
  assert.deepEqual([orbit.bonus, p.stamps, system.finds], [0, 1, 1]);
});

test('a moon slingshot before the first full loop also earns a discovery', () => {
  reset(0);
  transit(23);
  until(
    () => distance(bodies[19]) < 175,
    () => approach(bodies[19]),
  );
  until(
    () => Math.abs(orbit.arc) > 1.65,
    () => step(),
  );
  assert.deepEqual([orbit.well, orbit.lap, system.finds], [19, 0, 0]);
  const burns = orbit.launches;
  step(0, 0, true);
  assert.deepEqual([orbit.launches, p.event, p.source, p.stamps, system.finds], [burns + 1, 15, 19, 1, 2]);
});

test('the whale travels between systems and stays spent after protecting the pilot abroad', () => {
  reset(0);
  until(
    () => j.seals === 4,
    () => approach(bodies[11]),
  );
  transit(23);
  assert.ok(bodies[11].kind === 14 && distance(bodies[11]) < 160);
  until(
    () => !j.aurora && !orbit.sling && !p.dash,
    () => step(),
  );
  until(
    () => p.event === 10,
    () => approach(nearest(2)),
  );
  assert.deepEqual([p.hearts, bodies[11].kind], [3, -14]);
  transit(24);
  assert.deepEqual([j.song, j.seals, p.stamps, bodies[11].kind], [3, 4, 1, -14]);
});

test('Lumen pulls in distant stars even without the Sapphire stamp or Aurora', () => {
  reset(0);
  transit(23);
  until(
    () => !j.aurora && !orbit.sling && !p.dash,
    () => step(),
  );
  until(
    () => p.event === 1,
    () => approach(nearest(1)),
  );
  assert.deepEqual([j.seals, j.aurora, p.dash], [0, 0, 0]);
  const star = bodies[p.source];
  assert.ok(distance(star) > 142 + star.radius && distance(star) <= 150 + star.radius);
});

test('Cinderwake’s forge bell needs a powered dash, which lasts longer in this system', () => {
  reset(0);
  transit(23);
  transit(23);
  const bell = bodies[2];
  until(
    () => distance(bell) < 100,
    () => approach(bell),
  );
  for (let i = 0; i < 120; i++) approach(bell);
  assert.ok(distance(bell) < 150 && p.dash === 0 && remote.progress === 0);
  approach(bell, true);
  assert.ok(p.dash > 0.55);
  assert.deepEqual([p.event, p.award, system.finds], [16, 1000, 32]);
});

test('Mirrorglass requires a hover and then collects a star from the opposite side of the system', () => {
  reset(0);
  transit(24);
  transit(24);
  until(
    () => distance(bodies[2]) < 180,
    () => approach(bodies[2]),
  );
  assert.ok(p.speed > 105 && remote.progress === 0);
  encounter();
  assert.ok(p.speed < 105 && system.finds === 256);
  until(
    () => p.event === 1 && distance(bodies[p.source]) > 600,
    () => approach(bodies[0]),
  );
  const star = bodies[p.source];
  assert.equal(star.kind, -1);
  assert.ok(Math.hypot(star.x + p.x, star.y + p.y) <= 185 + star.radius);
});

test('Wildbloom remembers the exact pollen already collected across a round trip', () => {
  reset(0);
  transit(24);
  const pollen = () => bodies.slice(4, 7).map((b) => b.kind);
  until(
    () => p.event === 17,
    () => approach(nearest(21)),
  );
  const partial = pollen();
  assert.equal(partial.filter((kind) => kind === -21).length, 1);
  transit(23);
  assert.equal(remote.progress, 0);
  transit(24);
  assert.deepEqual(pollen(), partial);
  assert.deepEqual([remote.progress, system.finds, p.stamps], [1, 0, 0]);
  encounter();
  assert.deepEqual(pollen(), [-21, -21, -21]);
  assert.deepEqual([remote.progress, system.finds, p.stamps], [3, 2048, 1]);
});

test('Wildbloom heals one heart on the twelfth star without requiring a stamp', () => {
  reset(0);
  transit(24);
  until(
    () => !j.aurora && !orbit.sling && !p.dash,
    () => step(),
  );
  until(
    () => p.event === 2,
    () => approach(nearest(2)),
  );
  assert.equal(p.hearts, 2);
  until(
    () => p.stars === 12,
    () => {
      assert.equal(p.hearts, 2);
      approach(nearest(1));
    },
  );
  assert.deepEqual([p.hearts, p.stamps, j.aurora], [3, 0, 4]);
});

test('after the third stamp, a pilot can explore all six worlds and deliver the complete set', () => {
  for (const seed of [0, 7]) {
    reset(seed);
    // Keep flying away from the cottage after it unlocks. At each planet
    // release the stick and let its gravity carry us through the objective.
    function steer(id, boost) {
      const target = bodies[id];
      const x = target.x - p.x - p.vx * 0.08,
        y = target.y - p.y - p.vy * 0.08;
      const length = Math.max(100, Math.hypot(x, y));
      for (let i = 0; i < 4 && !p.state; i++) step(x / length, y / length, boost && i === 0);
    }
    const dashTo = (id) => steer(id, distance(bodies[id]) > 900 && p.charge === 1 && !p.dash);
    for (const [id, bit] of [
      [0, 1],
      [15, 8],
      [11, 4],
      [17, 32],
      [1, 2],
      [16, 16],
    ]) {
      let coast = false;
      until(
        () => j.seals & bit,
        () => {
          if (id === 11) return steer(11, false);
          coast = distance(bodies[id]) < (coast ? 478 : 371);
          if (!coast) return dashTo(id);
          const fire = id === 17 && Math.abs(orbit.arc) > 1.6;
          for (let i = 0; i < 4; i++) step(0, 0, fire && i === 0);
        },
        550,
      );
    }
    assert.deepEqual([p.state, j.seals, p.stamps], [0, 63, 6]);
    until(
      () => p.state === 1,
      () => dashTo(3),
      600,
    );
    assert.ok(distance(bodies[3]) <= 124);
  }
});

test('a fresh flight has a neutral receiver and both clocks advance together at ordinary speed', () => {
  reset(0);
  assert.deepEqual(
    [
      signal.localTime,
      signal.rate,
      signal.radio,
      signal.tuned,
      signal.strength,
      signal.ratio,
      signal.echo,
      signal.passes,
    ],
    [0, 1, -1, -1, 0, 1, 0, 0],
  );
  for (let i = 0; i < 120; i++) step();
  assert.deepEqual([signal.radio, signal.closing, signal.ratio], [25, 0, 1]);
  for (let i = 0; i < 100; i++) step(-1);
  assert.ok(p.speed > 400 && signal.ratio > 1);
  assert.equal(signal.rate, 1);
  assert.equal(signal.localTime, p.time);
});

test('Doppler uses the moving moon’s line-of-sight velocity, including the motion of its parent', () => {
  reset(0);
  intercept(18, bodies[18].radius * 0.8);
  const moon = bodies[18];
  const dx = (moon.x - p.x) / distance(moon);
  const dy = (moon.y - p.y) / distance(moon);
  const approachSpeed = (p.vx - moon.home) * dx + (p.vy - moon.sway) * dy;
  assert.ok(Math.abs(moon.home * dx + moon.sway * dy) > 20);
  assert.deepEqual([signal.radio, signal.tuned], [18, 18]);
  assert.ok(Math.abs(signal.closing - approachSpeed) < 0.001);
  assert.ok(signal.ratio > 1.6 && signal.ratio <= 1.62);
});

test('a blue approach and red slingshot trigger one Echo lasting three seconds aboard the ship', () => {
  reset(0);
  const planet = bodies[0];
  until(
    () => distance(planet) < 380,
    () => approach(planet),
  );
  assert.deepEqual([signal.radio, signal.tuned, signal.passes], [0, 0, 0]);
  assert.ok(signal.strength > 0.9 && signal.closing > 250 && signal.ratio > 1);
  // Align a long burn with the first star in the outbound belt.
  until(
    () => orbit.arc >= 2.9 * Math.PI,
    () => step(),
  );
  step(1, 0, true);
  assert.ok(p.speed > 1300 && signal.rate < 0.8);
  assert.ok(signal.closing < -250 && distance(planet) < 0.72 * planet.radius);
  assert.equal(signal.echo, 0);
  until(
    () => signal.passes === 1,
    () => step(),
  );
  assert.ok(distance(planet) >= 0.72 * planet.radius && signal.ratio >= 0.62 && signal.ratio < 1);
  assert.deepEqual([signal.radio, signal.tuned, signal.echo], [0, -1, 3]);
  const start = signal.localTime;
  const world = p.time;
  until(
    () => p.event === 1,
    () => step(),
  );
  assert.ok(signal.echo > 0);
  assert.equal(p.award, 2 * 50 * p.combo);
  until(
    () => !signal.echo,
    () => step(),
  );
  assert.ok(Math.abs(signal.localTime - start - 3) < 0.009);
  assert.ok(p.time - world > 3.05);
  assert.equal(signal.passes, 1);
  until(
    () => p.event === 1,
    () => approach(nearest(1)),
  );
  assert.equal(p.award, 50 * p.combo);
});

test('drifting out of range clears a tuned station so a later dash cannot claim its Echo', () => {
  reset(0);
  until(
    () => signal.tuned === 0,
    () => approach(bodies[0]),
  );
  until(
    () => signal.radio === -1,
    () => step(-0.36),
  );
  step(-1, 0, true);
  assert.ok(p.speed > 700);
  assert.deepEqual([signal.tuned, signal.passes, signal.echo, signal.ratio], [-1, 0, 0, 1]);
});

test('a black hole slows the onboard clock, shield and Aurora without slowing the moving system', () => {
  // The route on seed 29 hits a rock on the way in, while seed 0 picks up Aurora.
  for (const seed of [0, 29]) {
    reset(seed);
    intercept(23, 440, 320);
    const timer = () => (seed === 0 ? j.aurora : p.shield);
    const start = timer();
    const local = signal.localTime;
    const world = p.time;
    const passes = signal.passes;
    let elapsed = 0;
    let ticks = 0;
    until(
      () => orbit.lap === 1,
      () => {
        elapsed += signal.rate / 120;
        ticks++;
        step();
      },
    );
    assert.ok(Math.abs(p.time - world - ticks / 120) < 0.001);
    assert.ok(Math.abs(signal.localTime - local - elapsed) < 0.001);
    assert.ok(timer() > 0 && Math.abs(start - timer() - elapsed) < 0.001);
    assert.ok(signal.rate < 0.32 && elapsed < (p.time - world) / 2);
    step(0, 0, true);
    assert.ok(p.speed > 1900 && Math.abs(signal.rate - 0.22) < 0.001);
    until(
      () => distance(bodies[23]) > 545,
      () => step(),
    );
    assert.deepEqual([signal.passes, system.tunnels], [passes + 1, 0]);
    assert.ok(signal.echo > 2.8 && signal.rate < 1);
  }
});

test('jumping across a horizon silences the input station without crediting a Doppler pass', () => {
  for (const gate of [23, 24]) {
    reset(0);
    intercept(gate, 420);
    assert.equal(signal.tuned, gate);
    const passes = signal.passes;
    until(
      () => p.event === 11,
      () => step(),
    );
    assert.deepEqual([signal.radio, signal.tuned, signal.closing, signal.ratio], [-1, -1, 0, 1]);
    step();
    assert.equal(signal.radio, 47 - gate);
    assert.ok(signal.closing < -250);
    assert.deepEqual([signal.passes, signal.echo], [passes, 0]);
  }
});

test('a slow approach to the local warp pool clears the lock without earning an Echo', () => {
  reset(0);
  until(
    () => signal.tuned === 0,
    () => approach(bodies[0]),
  );
  const pool = bodies[12];
  until(
    () => p.event === 9,
    () => {
      assert.equal(signal.tuned, 0);
      const scale = 0.38 / distance(pool);
      step((pool.x - p.x) * scale, (pool.y - p.y) * scale);
    },
  );
  assert.deepEqual([signal.radio, signal.tuned, signal.passes, signal.echo], [-1, -1, 0, 0]);
});

test('the delivery time bonus uses elapsed ship time even after two interstellar jumps', () => {
  reset(0);
  transit(23);
  encounter();
  transit(24);
  completeOrbit(0, 2);
  completeOrbit(15);
  until(
    () => p.state === 1,
    () => approach(bodies[3]),
  );
  assert.ok(p.time - signal.localTime > 0.5);
  assert.equal(p.award, p.hearts * 500 + Math.floor(4200 - signal.localTime * 42));
});

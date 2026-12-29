import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { after, test } from 'node:test';
import { runInNewContext } from 'node:vm';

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

// Same read-only views and 120 Hz ordering as the game. Fly through public controls.
const mem = new DataView(game.memory.buffer);
const f = (address) => mem.getFloat32(address, true);
const i = (address) => mem.getInt32(address, true);
const body = (n) => chart + n * 24;
const kind = (n) => i(body(n) + 20);
const rockZ = (n) => game.post_rock_z(pilot, n);
const z = () => f(pilot + 88);
const spread = () => f(pilot + 112);
const hearts = () => i(pilot + 44);
const sky = () => i(journey + 120);
const count = () => i(journey + 36);
const hit = () => i(rack + 20);
const shotZ = () => f(rack + 40);
const target = () => i(rack + 60);

function start(free = true) {
  if (free) game.post_explore(pilot, chart, journey, 0);
  else game.post_reset(pilot, chart);
  game.post_puffs_reset(rack);
}

function tick(lift, { chase = true, fire = false, x = 0, y = 0, dash = false, free = true } = {}) {
  game.post_altitude(pilot, chase, lift);
  game.post_fire(pilot, chart, rack, free, fire, free ? x : 1, free ? y : 0, z());
  if (free) game.post_roam(pilot, chart, journey, x, y, dash);
  else game.post_step(pilot, chart, x, y, dash);
  assert.equal(i(pilot + 72), 0);
}

test('climbing and swooping combine smoothly, then level out across a camera change', () => {
  start();
  const baseline = count();
  let prev = 0;
  for (let t = 0; t < 160; t++) {
    tick(1);
    assert.ok(z() >= prev && z() - prev < 10);
    prev = z();
  }
  assert.deepEqual([z(), spread(), count()], [200, 1, 544]);
  assert.ok(game.post_swoop(pilot, 1));
  for (let t = 0; t < 67; t++) tick(1);
  assert.ok(z() > 424 && z() <= 425);
  prev = z();
  for (let t = 0; t < 165; t++) {
    tick(1, { chase: false });
    assert.ok(Math.abs(z() - prev) < 14);
    prev = z();
  }
  assert.deepEqual([z(), spread(), count(), rockZ(278)], [0, 0, baseline, 0]);
  for (let t = 0; t < 165; t++) tick(-0.5);
  assert.equal(z(), -100);
  for (let t = 0; t < 165; t++) tick(0);
  assert.equal(z(), 0);
});

test('Classic clears the same obstacle with either climb direction, without a swoop award', () => {
  for (const lift of [-1, 0, 1]) {
    start(false);
    for (let t = 0; t < 650; t++) {
      tick(lift, { free: false });
      assert.notEqual(i(pilot + 76), 20);
    }
    assert.equal(rockZ(31), 0);
    assert.equal(hearts(), lift === 0 ? 2 : 3);
    assert.equal(kind(31), lift === 0 ? -2 : 2);
  }
});

test('the opening chase lane is clear at mail height, with a solid moving rock above it', () => {
  for (const lift of [0, 1]) {
    start();
    for (let t = 0; t < 181; t++) tick(lift, { x: 0.855, y: -0.52 });
    assert.ok(rockZ(451) > 100 && rockZ(457) < -100);
    assert.equal(hearts(), 3 - lift);
    assert.equal(kind(451), lift ? -2 : 2);
  }
});

test('unguided puffs keep their launch altitude and locked puffs seek an elevated rock', () => {
  start();
  for (let t = 0; t < 160; t++) tick(1);
  tick(1, { fire: true, x: -1 });
  assert.equal(target(), -1);
  for (let t = 0; t < 44; t++) tick(-1);
  assert.ok(z() < 0);
  assert.equal(shotZ(), 200);

  start(false);
  for (let t = 0; t < 72; t++) tick(-1, { free: false });
  tick(-1, { fire: true, free: false });
  assert.equal(target(), 13);
  assert.ok(shotZ() < -170 && rockZ(13) > 100);
  for (let t = 0; t < 65 && hit() < 0; t++) tick(-1, { free: false });
  assert.equal(hit(), 13);
  assert.ok(Math.abs(shotZ() - rockZ(13)) < f(body(13) + 8) + 20);
});

test('extra chase rocks stay cleared after switching to side and flying through two gates', () => {
  start();
  for (let t = 0; t < 100; t++) tick(0, { fire: t === 65, x: 0.855, y: -0.52 });
  assert.equal(kind(451), -2);
  for (let t = 0; t < 100; t++) tick(0, { chase: false });
  assert.ok(count() < 448);
  for (const gate of [23, 24]) {
    const from = sky();
    for (let t = 0; t < 1800 && sky() === from; t++) {
      const dx = f(body(gate)) - f(pilot) - f(pilot + 8) * 0.08;
      const dy = f(body(gate) + 4) - f(pilot + 4) - f(pilot + 12) * 0.08;
      const d = Math.max(100, Math.hypot(dx, dy));
      tick(0, {
        chase: gate === 24,
        x: dx / d,
        y: dy / d,
        dash: d > 800 && f(pilot + 32) === 1 && !f(pilot + 28),
      });
    }
    assert.equal(sky(), 1 - from);
    game.post_puffs_reset(rack);
  }
  assert.deepEqual([count(), kind(451), kind(448)], [544, -2, 2]);
});

test('the brake cuts a dash short and slows the ship for a drone pickup', () => {
  start();
  tick(0, { x: 1, dash: true });
  assert.ok(f(pilot + 20) > 700);
  for (let t = 0; t < 24; t++) {
    game.post_brake(pilot, journey);
    tick(0);
  }
  assert.ok(f(pilot + 20) < 170);
  assert.equal(f(pilot + 28), 0);
  for (let t = 0; t < 60; t++) tick(0, { x: 0.84 });
  assert.ok(f(pilot + 20) > 320);
});

// Exercise the actual projection without a browser or a second copy of the formulas.
const cameraSource = readFileSync(new URL('../src/chase.js', import.meta.url), 'utf8');
function camera(width, height, free = true) {
  const ship = { x: 590, y: 170, scroll: free ? 0 : 7800, dash: 0, speed: 300, time: 1, z: 0 };
  const ctx = {
    ship,
    free,
    trip: { sling: 0, system: 0 },
    storage: () => null,
    W: width,
    H: height,
    portrait: width / height <= 1.1,
    lowMotion: false,
    clamp: (x) => Math.max(0, Math.min(x, 1)),
  };
  return runInNewContext(cameraSource + '\n;({rear,ship,chaseCamera})', ctx);
}

test('yaw projects the same lane ahead, and nearer rocks grow as they approach', () => {
  for (const free of [false, true]) {
    const { rear, ship, chaseCamera } = camera(1280, 720, free);
    for (const yaw of free ? [0, Math.PI / 2, Math.PI, 4.7] : [0]) {
      rear.yaw = yaw;
      const view = chaseCamera();
      const point = (d, right = 0, z = 0) =>
        view.point(
          ship.x + ship.scroll + d * view.cs - right * view.sn,
          ship.y + d * view.sn + right * view.cs,
          z,
        );
      assert.ok(Math.abs(point(830).x - 640) < 0.001);
      assert.ok(point(400).s > point(950).s);
      assert.ok(point(400, 60).x > point(400).x);
      assert.ok(point(400, 0, 140).y < point(400).y);
      assert.ok(point(-900).depth < 0);
    }
  }
});

test('a combined dive or climb keeps Skylark in frame on phone and desktop', () => {
  for (const [w, h] of [
    [1280, 720],
    [360, 740],
    [768, 1024],
    [932, 430],
  ]) {
    const { rear, ship, chaseCamera } = camera(w, h);
    for (const dir of [-1, 1]) {
      ship.z = 425 * dir;
      Object.assign(rear, { pitch: dir, bank: dir, z: dir * 290 });
      const v = chaseCamera();
      if (w === 768) assert.ok(v.ship.y > h * 0.43 && v.ship.y < h * 0.63);
      else assert.ok(v.ship.y > h * 0.55 && v.ship.y < h * 0.75);
      assert.ok(Math.abs(v.ship.y - v.point(ship.x, ship.y, ship.z).y) < 0.001);
    }
  }
});

// Separate buttons and pointers let a thumb steer while the other fires.
const popClouds = [];
const shotWings = new Int8Array(4);
let firePointer = null,
  bufferedShot = 0;
function resetActionInput() {
  bufferedShot = 0;
  firePointer = null;
}
function clearPuffs() {
  engine.post_puffs_reset(launcher);
  popClouds.length = liftWake.length = 0;
}
function triggerHeart() {
  bufferedShot = 0.14;
}
function bindActions() {
  const press = (e) => {
    if (dialog || scene !== 'play') return;
    if (e.currentTarget === canvas ? e.button !== 2 : e.button !== 0) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    firePointer = e.pointerId;
    triggerHeart();
  };
  const release = (e) => {
    if (e.pointerId === firePointer) firePointer = null;
  };
  for (const el of [canvas, $('shoot')]) {
    el.addEventListener('pointerdown', press);
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(ev, release);
  }
  canvas.addEventListener('contextmenu', (e) => {
    if (scene === 'play' && !dialog) e.preventDefault();
  });
  $('shoot').addEventListener('click', (e) => {
    if (e.detail === 0) triggerHeart();
  });
  $('swoop').addEventListener('pointerdown', (e) => {
    e.preventDefault();
    trySwoop(touchSide);
  });
  $('swoop').addEventListener('click', (e) => {
    if (e.detail === 0) trySwoop(touchSide);
  });
}
function shooting() {
  return bufferedShot > 0 || keys.has('KeyX') || firePointer !== null;
}
function updateActions() {
  $('swoop').style.setProperty('--ready', String(clamp(1 - ship.reload / 1.8)));
  $('swoop').setAttribute('aria-disabled', String(ship.reload > 0));
  $('shoot').classList.toggle('active', shooting() || puffData[0] > 0.18);
}
function fireStep(dx, dy) {
  // Fire along the flight tangent in orbit. At low speed use steering
  // immediately instead of waiting for the ship's nose to catch up.
  let ax = 1,
    ay = ship.vy / 1030;
  if (free) {
    if (trip.ride >= 0 || (ship.speed > 75 && !(dx || dy))) {
      ax = ship.vx;
      ay = ship.vy;
    } else if (dx || dy) {
      ax = dx;
      ay = dy;
    } else {
      ax = trip.dx;
      ay = trip.dy;
    }
  }
  if (rear.enabled && free) {
    ax = Math.cos(rear.heading);
    ay = Math.sin(rear.heading);
  }
  engine.post_fire(pilot, chart, launcher, free, shooting(), ax, ay, ship.z);
  bufferedShot = Math.max(0, bufferedShot - 1 / 120);
  if (puffEvents[0] >= 0) {
    // Pick a launch wing once, so banking past the sight never flips a shot.
    const slot = puffEvents[0],
      k = (slot + 1) * 8;
    const lateral = free
      ? puffData[k + 4] * Math.cos(rear.yaw) - puffData[k + 3] * Math.sin(rear.yaw)
      : puffData[k + 4];
    shotWings[slot] = Math.abs(lateral) > 42 ? Math.sign(lateral) : slot % 2 ? 1 : -1;
    bufferedShot = 0;
    fx(500, 1160, 0.112, 0.14, 'sine');
    fx(1440, 660, 0.139, 0.11, 'sine', 0.045);
  }
  if (puffEvents[1] >= 0) {
    const [, worldX, y, r] = puffData;
    const x = worldX - ship.scroll;
    const hits = puffEvents[3];
    const z = engine.post_rock_z(pilot, puffEvents[1]);
    popClouds.push({ worldX, y, z, r, time: ship.time });
    burst(x, y, '#ffb8df', 17, 6, 229, z);
    burst(x, y, '#ffed87', 11, 4, 272, z);
    notices.push({ x, y: y - r, z, life: 0.85, text: '+' + 100 * hits });
    fx(320, 130, 0.18, 0.27, 'triangle');
    fx(840, 1810, 0.177, 0.22, 'sine', 0.04);
    fx(1780, 1200, 0.156, 0.14, 'sine', 0.12);
  }
  while (popClouds.length && ship.time - popClouds[0].time > 0.78) popClouds.shift();
}
function rockWarning() {
  const k = puffEvents[2] * 6;
  if (k < 0 || shooting() || ship.reload > 0 || ship.dash > 0 || ship.shield > 0) return false;
  const x = field[k] - ship.scroll - ship.x,
    y = field[k + 1] - ship.y;
  if (rear.enabled && Math.abs(engine.post_rock_z(pilot, puffEvents[2]) - ship.z) > field[k + 2] + 73)
    return false;
  const vx = free ? ship.vx : ship.vx + ship.speed;
  const d = Math.hypot(vx, ship.vy);
  return (
    x * vx + y * ship.vy > 0 &&
    Math.hypot(x, y) < Math.max(500, d * 1.38) &&
    Math.abs(x * ship.vy - y * vx) < (field[k + 2] + 73) * d
  );
}
const rockHint = () => (coarse ? 'Hold Heart pop or tap Swoop!' : 'Hold X for hearts  •  E or Q to dodge');

// A winged heart with a little smile, in the same colors as the postmark.
const puffHeart = new Path2D(
  'M0 17 C-4 14 -21 3 -18 -8 C-16 -18 -5 -18 0 -11 C6 -19 17 -17 18 -8 C21 2 6 13 0 17Z',
);
const puffWing = new Path2D('M12 -3 Q24 -5 32 -14 Q34 0 24 2 Q24 10 10 9Z');
function drawPuff(x, y, size, t) {
  c.save();
  c.translate(x, y);
  c.rotate(0.115 * Math.sin(t * 23));
  c.scale(size, size);
  c.lineJoin = 'round';
  halo(0, 0, 66, '#ff4e97', 0.89);
  for (const k of [-1, 1]) {
    c.save();
    c.scale(k, 1);
    c.rotate(0.2 * Math.cos(t * 33));
    c.fillStyle = '#fffbda';
    c.strokeStyle = '#c68251';
    c.lineWidth = 2.2;
    c.stroke(puffWing);
    c.fill(puffWing);
    c.restore();
  }
  c.strokeStyle = '#802054';
  c.lineWidth = 7;
  c.stroke(puffHeart);
  c.strokeStyle = '#ffeec0';
  c.lineWidth = 4;
  c.stroke(puffHeart);
  const glaze = c.createLinearGradient(0, -14, 0, 15);
  glaze.addColorStop(0, '#ff97bb');
  glaze.addColorStop(0.59, '#ff4780');
  glaze.addColorStop(1, '#e01361');
  c.fillStyle = glaze;
  c.fill(puffHeart);
  c.fillStyle = '#56204c';
  for (const k of [-1, 1]) {
    c.beginPath();
    c.ellipse(k * 7, -2.5, 1.9, 3, 0, 0, tau);
    c.fill();
  }
  strokeCircle(0, 0.1, 3.8, '#56204c', 1.8, 0.26, Math.PI - 0.26);
  gleam(-12, -10, 5, '#fffada');
  c.restore();
}

function drawPuffs() {
  const target = puffEvents[2],
    t = ship.time;
  if (target >= 0 && kind[6 * target + 5] === 2) {
    // Soft, widely spaced arcs around the next rock. Never mark a core.
    const a = 6 * target,
      x = field[a] - ship.scroll,
      y = field[a + 1];
    const r = field[a + 2] + 13 + (lowMotion ? 0 : 3 * Math.sin(6 * t));
    c.save();
    c.globalAlpha = clamp((850 - Math.hypot(x - ship.x, y - ship.y)) / 260) * 0.86;
    c.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      const start = (i * tau) / 4 + 0.48;
      strokeCircle(x, y, r, '#400e40', 6, start, start + 0.6);
      strokeCircle(x, y, r, '#ffb3da', 3, start, start + 0.6);
    }
    c.restore();
  }
  for (let k = 8; k < puffData.length; k += 8) {
    const life = puffData[k + 5];
    if (life <= 0) continue;
    const age = puffData[k + 6],
      x = puffData[k] - ship.scroll,
      y = puffData[k + 1];
    const p = projectDepth(x, y, puffData[k + 2]);
    if (!free && t < 1.06) p.x -= 210 * ease(1 - t / 1.06) * (1 - ease(age / 0.39));
    const a = Math.atan2(puffData[k + 4], puffData[k + 3]);
    const r = (free ? clamp(0.97 / Math.max(0.35, cam.zoom), 1, 1.52) : 1) * p.scale;
    c.save();
    c.globalAlpha = clamp(life * 10);
    const length = clamp(age * 9) * 121 * r;
    streak(p.x, p.y, length, a, '#ff76bf', 12 * r);
    streak(p.x, p.y, length * 0.88, a, '#fffaae', 4 * r);
    for (let j = 1; j <= 4; j++) {
      const d = ((j + ((t * 11) % 1)) * length) / 5;
      const side = r * Math.sin(j * 3 + t * 5) * d * 0.08;
      gleam(
        p.x - d * Math.cos(a) - side * Math.sin(a),
        p.y - d * Math.sin(a) + side * Math.cos(a),
        (8 - j) * r,
        j % 2 ? '#ffabd4' : '#fff6b8',
      );
    }
    drawPuff(p.x, p.y, r, t);
    c.restore();
  }
  for (const cloud of popClouds) {
    const u = clamp((t - cloud.time) / 0.78);
    const x = cloud.worldX - ship.scroll,
      y = cloud.y;
    c.save();
    c.translate(x, y);
    scatterHearts(cloud.r, u);
    c.restore();
  }
}

function scatterHearts(radius, u) {
  c.globalAlpha *= 1 - ease(u);
  strokeCircle(0, 0, radius + u * 100, '#ffd3e6', 5 * (1 - u));
  for (let i = 0; i < 10; i++) {
    const a = (i * tau) / 10 + u * 0.44;
    const d = (0.35 + 2.35 * (1 - (1 - u) ** 3)) * (radius + 8 * Math.sin(i * 4));
    c.save();
    c.translate(Math.cos(a) * d, Math.sin(a) * d + 42 * u * u);
    const s = (1 - u) * (0.64 + 0.17 * Math.sin(i * 6));
    c.scale(s, s);
    c.rotate(0.45 * Math.sin(i + 3 * u));
    if (i % 2) {
      c.lineWidth = 3.5;
      c.strokeStyle = '#fff4bf';
      c.stroke(puffHeart);
      c.fillStyle = i % 3 ? '#ff5e98' : '#ffb4e8';
      c.fill(puffHeart);
    } else gleam(0, 0, 21, '#fff2a1');
    c.restore();
  }
}

// A ship on the far side of the belt is actually behind the rocks.
// Only re-paint rocks crossing the pilot, keeping the trail easy to follow.
function drawOverpass() {
  if (ship.z >= -18) return;
  const p = shipProjection(ship.x, ship.y);
  c.save();
  c.globalAlpha = clamp(-ship.z / 96) * 0.96;
  const limit = free ? chaseStart * 6 : field.length;
  for (let k = 0; k < limit; k += 6) {
    const type = kind[k + 5];
    if (type !== 2 && type !== 7) continue;
    const x = field[k] - ship.scroll,
      y = field[k + 1],
      r = field[k + 2],
      i = k / 6;
    if (Math.hypot(x - p.x, y - p.y) > r + 101) continue;
    if (free) drawToken(i, ship.time, x, y);
    else classicRock(i, x, y, r, ship.time);
  }
  c.restore();
}

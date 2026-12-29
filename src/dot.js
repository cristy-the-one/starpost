// Dot flies a spring-damped bearing and distance from Skylark. Keeping
// those two axes separate lets her change sides without crossing Pippa.
let wingmate;

function resetDot() {
  wingmate = null;
  if (!free || story.step < 1) return;
  const angle = Math.atan2(trip.dy, trip.dx) - 1.08;
  wingmate = {
    angle,
    radius: 152,
    turn: 0,
    drift: 0,
    bank: 0,
    x: ship.x + Math.cos(angle) * 152,
    y: ship.y + Math.sin(angle) * 152,
    wake: [],
  };
}

function dotTick() {
  if (!free || story.step < 1) return;
  if (!wingmate || ship.event === 9 || ship.event === 11) resetDot();
  const d = wingmate;
  const t = trip.localTime;
  const target = dotTarget();
  const heading = Math.atan2(trip.dy, trip.dx);
  const speed = clamp(ship.speed / 850);
  // A double bob accompanies the little smile midway through a long coast.
  const nod = !lowMotion && t % 4.9 > 4.48 ? Math.sin((((t % 4.9) - 4.48) * tau) / 0.42) : 0;
  const lift = lowMotion ? 0 : Math.sin(t * 3.1) + 1.4 * nod;
  let bearing = heading - 1.08 + 0.13 * lift;
  let radius = 145 + 8 * lift + 24 * speed;
  if (target) {
    const dx = target.x - ship.x,
      dy = target.y - ship.y;
    const ahead = ease((Math.hypot(dx, dy) - 205) / 420);
    // Swing clear as Pippa arrives. Leave room behind the ship for the tow.
    const aim = Math.atan2(dy, dx) - mix(1.2, 0.45, ahead);
    const diff = aim - heading;
    const side = Math.atan2(Math.sin(diff), Math.cos(diff));
    // Keep the same shoulder when the target is almost directly behind.
    const previous = Math.sin(d.angle - heading);
    bearing = heading + (Math.abs(side) > 2.85 ? Math.sign(previous) * 1.35 : clamp(side, -1.35, 1.35));
    radius += ahead * (target.secret ? 88 : 48);
  }
  const offset = bearing - d.angle;
  const delta = Math.atan2(Math.sin(offset), Math.cos(offset));
  d.turn += (160 * delta - 21 * d.turn) / 120;
  d.drift += (98 * (radius - d.radius) - 16 * d.drift) / 120;
  d.angle += d.turn / 120;
  d.radius += d.drift / 120;
  const oldX = d.x;
  d.x = ship.x + Math.cos(d.angle) * d.radius;
  d.y = ship.y + Math.sin(d.angle) * d.radius;
  d.bank = mix(d.bank, clamp((d.x - oldX) * 0.044, -0.26, 0.26), 0.08);
  if (lowMotion) return;
  if (!d.wake.length || ship.time - d.wake.at(-1).time >= 0.024) {
    d.wake.push({ x: d.x, y: d.y, time: ship.time });
    if (d.wake.length > 9) d.wake.shift();
  }
}

function drawLetterCache(target, scale, t, u) {
  if (
    Math.abs(target.x - cam.x) > W / (2 * scale) + 165 ||
    Math.abs(target.y - cam.y) > H / (2 * scale) + 165
  )
    return;
  c.save();
  c.translate(target.x, target.y);
  halo(0, 0, 150, '#ffb321', 0.44);
  c.setLineDash([9, 14]);
  c.lineDashOffset = -20 * t;
  strokeCircle(0, 0, 156, '#ffdc7fcd', 1.7 * u);
  c.setLineDash([]);
  const pulse = (t * 0.68) % 1;
  c.globalAlpha = 0.54 * Math.sin(Math.PI * pulse);
  strokeCircle(0, 0, 54 + 102 * pulse, '#fff0a5', 1.35 * u);
  c.globalAlpha = 1;
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4 + t * 0.58;
    const r = 104 + 24 * Math.sin(i + t * 3);
    gleam(Math.cos(a) * r, Math.sin(a) * r, 5 + 3 * Math.cos(i * 5 + t * 5), '#ffe589');
  }
  c.rotate(0.09 * Math.sin(t * 2.5));
  drawDispatchArt(c, 6, 0, 7 * Math.cos(3 * t), 80 + 7 * u, t);
  c.restore();
}

function drawDotScan(d, target, t, u) {
  const dx = target.x - d.x,
    dy = target.y - d.y;
  const distance = Math.hypot(dx, dy);
  const length = Math.min(290, distance - 78);
  // Avoid sweeping the cockpit when a new objective is behind the pilot.
  if (length < 95 || dx * (d.x - ship.x) + dy * (d.y - ship.y) < -0.7 * d.radius * distance) return;
  c.save();
  c.translate(d.x, d.y);
  c.rotate(Math.atan2(dy, dx));
  if (target.secret) {
    const light = c.createLinearGradient(0, 0, length, 0);
    light.addColorStop(0, '#ffdf7680');
    light.addColorStop(1, '#ffc53500');
    c.fillStyle = light;
    for (const spread of [0.24, 0.18, 0.12]) {
      c.globalAlpha = 0.54;
      c.beginPath();
      c.moveTo(0, 0);
      c.arc(0, 0, length, -spread, spread);
      c.fill();
    }
    const pulse = (t * 1.2 + 0.5) % 1;
    c.globalAlpha = Math.sin(Math.PI * pulse);
    strokeCircle(0, 0, mix(48, length, pulse), '#ffeba6', 1.65 * u, -0.19, 0.19);
    c.globalAlpha = 1;
  }
  const count = target.secret ? 7 : 3;
  for (let i = 0; i < count; i++) {
    const f = (i / count + t * 0.91) % 1;
    const x = mix(44, length, f);
    const y = Math.sin(i * 5 + 8 * t) * x * (target.secret ? 0.095 : 0.025);
    gleam(x, y, (2 + 3 * Math.sin(f * Math.PI)) * Math.sqrt(u), target.secret ? '#ffeb96' : '#9ffff0');
  }
  c.restore();
}

function drawDot(scale) {
  if (!free || story.step < 1) return;
  if (!wingmate) resetDot();
  const d = wingmate,
    target = dotTarget();
  const t = lowMotion ? 0 : trip.localTime;
  const u = clamp(U / scale, 1, 3.6);
  c.save();
  c.lineCap = 'round';
  if (mailWaiting()) drawLetterCache(story, scale, t, u);
  if (target) drawDotScan(d, target, t, u);
  if (ship.speed > 150 && d.wake.length > 1) {
    c.save();
    c.globalCompositeOperation = 'lighter';
    const color = target?.secret ? '#ffbb43' : '#47ecff';
    for (let i = 1; i < d.wake.length; i++) {
      const a = d.wake[i - 1],
        b = d.wake[i];
      const f = (i / d.wake.length) * clamp(ship.speed / 540);
      c.globalAlpha = f * 0.72;
      c.lineWidth = 6 * u * f;
      c.strokeStyle = color;
      c.beginPath();
      c.moveTo(a.x, a.y);
      c.lineTo(b.x, b.y);
      c.stroke();
    }
    c.restore();
  }
  c.translate(d.x, d.y);
  c.rotate(d.bank);
  const look = clamp(((target?.x ?? ship.x) - d.x) / 125, -1, 1);
  drawDispatchArt(c, 1, 0, 0, 41 + 6 * u, t, 2, look);
  c.restore();
}

// The play surface is z=0. Project the ship, its wake and the mail shots
// through the same tilted camera. Keep the HUD and the maps orthographic.
const bankArt = [];
const liftWake = [];
let touchSide = 1;

function trySwoop(direction) {
  if (dialog || scene !== 'play') return;
  if (!engine.post_swoop(pilot, direction)) return;
  touchSide = -direction;
  fx(direction > 0 ? 255 : 845, direction > 0 ? 1040 : 210, 0.45, 0.21, 'sine');
  fx(320, 2100, 0.37, 0.31, 'noise');
  fx(1720, 480, 0.66, 0.24, 'noise', 0.41);
}

function flightDepthStep() {
  if (ship.event === 20) {
    const k = ship.source * 6;
    burst(field[k] - ship.scroll, field[k + 1], '#96fff7', 20, 5, 220);
    notices.push({
      x: ship.x,
      y: ship.y + (ship.z > 0 ? 105 : -103),
      text: 'Swoop  +200',
      life: 0.98,
      vy: ship.z > 0 ? 40 : -40,
    });
    message('Clean pass!   •   Dash refilled', 1.45);
    chime();
  }
  if (free && (ship.event === 9 || ship.event === 11)) clearPuffs();
  // Blend a small bank into ordinary turns. The two sides of the
  // manoeuvre point in opposite directions as the ship climbs and returns.
  const forward = free ? ship.vx : ship.speed + ship.vx;
  const turn =
    (cam.lastVx * ship.vy - cam.lastVy * forward) / Math.max(9000, forward * forward + ship.vy * ship.vy);
  cam.lastVx = forward;
  cam.lastVy = ship.vy;
  const pitch = clamp(ship.vy / (free ? 440 : 530), -1, 1);
  const target = clamp(pitch * 0.38 + clamp(31 * turn, -0.27, 0.27) * cam.facing, -0.55, 0.55);
  cam.bank += (target - cam.bank) * 0.076;
  const u = ship.lift ? clamp((1.8 - ship.reload) / 1.12) : 0;
  cam.crossing = ship.lift * (0.87 * Math.sin(tau * u) + 0.28 * Math.sin(Math.PI * u));
  const tail = liftWake.at(-1);
  if (ship.lift && (!tail || ship.time - tail.time >= 0.015)) {
    liftWake.push({ x: ship.x + ship.scroll, y: ship.y, z: ship.z, time: ship.time, side: ship.lift });
  }
  while (liftWake.length && ship.time - liftWake[0].time > 0.48) liftWake.shift();
}

// A little visual follow-through after countersteering. The actual dodge
// height always comes from Blood, independent of the selected camera zoom.
function projectDepth(x, y, z) {
  const k = lowMotion ? 0.42 : 1;
  const scale = 1 / (1 - (z * k) / 694);
  // Keep the enlarged cockpit on screen at either edge of Classic.
  const room = free ? 1 : z > 0 ? ease((ship.y - 126) / 134) : ease((615 - ship.y) / 80);
  return {
    x: x + clamp((x - ship.x) * 0.34, -115, 115) * (scale - 1),
    y: y + clamp((y - ship.y) * 0.34, -115, 115) * (scale - 1) - 0.31 * z * scale * k * room,
    scale,
  };
}
function shipProjection(x, y) {
  const point = projectDepth(x, y, ship.z);
  point.scale *= 1 + (lowMotion ? 0 : 0.18 * cam.bank);
  return point;
}

function drawBank(size, pitch, power, throttle) {
  const turn = cam.crossing + cam.bank * (1 - Math.abs(cam.crossing));
  const n = 8 + Math.round(8 * clamp(turn, -1, 1));
  if (n === 8) return false;
  const pose = bundle.bankPoses[n];
  c.save();
  c.rotate(pose.roll + pitch - 0.07);
  c.scale(size / 1000, size / 1000);
  c.translate(-493, -520);
  const jetPower = throttle * (1 - 0.32 * Math.abs(turn));
  const plume = () => {
    jet(...pose.engine, 145, 566 * jetPower, -pose.roll, power);
    jet(...pose.near, 69, 520 * jetPower, -pose.roll, power);
  };
  if (n < 8) jet(...pose.far, 62, 440 * jetPower, -pose.roll, power);
  else plume();
  c.drawImage(bankArt[n], 0, 0, 1000, 1000);
  if (n < 8) {
    plume();
    halo(...pose.engine, 135, '#69faff', 0.6);
  }
  gleam(...pose.nose, 23, '#9bfcff');
  c.restore();
  return true;
}

function drawLiftWake() {
  if (!liftWake.length) return;
  const t = ship.time;
  c.save();
  const color = liftWake[0].side > 0 ? '#84fff9' : '#c3a7ff';
  // This ring stays on the pickup plane right below or above the rocket.
  if (ship.z) {
    c.save();
    c.translate(ship.x, ship.y);
    c.scale(1, 0.42);
    c.globalAlpha = clamp(Math.abs(ship.z) / 204) * 0.7;
    halo(0, 0, 104, color, 0.5);
    c.setLineDash([6, 10]);
    c.lineDashOffset = -t * 36;
    strokeCircle(0, 0, 65, color, 3);
    c.restore();
  }
  let prev;
  c.globalCompositeOperation = 'lighter';
  c.lineCap = 'round';
  for (let i = 0; i < liftWake.length; i++) {
    const a = liftWake[i],
      age = t - a.time;
    const point = projectDepth(a.x - ship.scroll, a.y, a.z);
    const strength = clamp((0.48 - age) / 0.44);
    if (prev) {
      c.beginPath();
      c.moveTo(prev.x, prev.y);
      c.lineTo(point.x, point.y);
      c.strokeStyle = color;
      c.globalAlpha = strength * 0.26;
      c.lineWidth = 35 * strength * point.scale;
      c.stroke();
      c.strokeStyle = '#fffbda';
      c.globalAlpha = strength * 0.74;
      c.lineWidth = 6 * strength * point.scale;
      c.stroke();
    }
    if (i % 3 === 0 && !lowMotion) {
      const offset = age * 122;
      gleam(
        point.x + offset * Math.sin(a.time * 51),
        point.y + offset * Math.cos(a.time * 32),
        9 * strength,
        color,
      );
    }
    prev = point;
  }
  c.restore();
}

// Close stardust passes at different speeds from the remote sky. Its
// apparent position also changes as the camera follows the depth arc.
function nearStars() {
  if (lowMotion) return;
  const x = free ? cam.x : ship.scroll + offset;
  const y = free ? cam.y : ship.y * 0.23;
  const dx = free ? cam.vx : ship.speed;
  const dy = free ? cam.vy : ship.vy * 0.23;
  const heading = Math.atan2(dy, dx);
  const drift = clamp(Math.hypot(dx, dy) / 960);
  c.save();
  c.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 56; i++) {
    const [a, b, z, f] = dust[107 + i];
    const factor = (1.05 + 0.71 * z) * U;
    const u = W + 220,
      v = H + 220;
    const k = 1 + ship.z * (0.00032 + 0.00053 * z);
    const px = (((((a * u - x * factor) % u) + u) % u) - u / 2) * k + W / 2;
    const py = (((((b * v - y * factor) % v) + v) % v) - v / 2) * k + H / 2;
    if (px < -75 || py < -75 || px > W + 75 || py > H + 75) continue;
    const alpha = clamp((Math.hypot((px - W / 2) / W, (py - H / 2) / H) - 0.1) * 2.7);
    c.globalAlpha = alpha * (0.24 + 0.4 * f);
    const col = i % 3 ? '#acfbff' : '#ffd584';
    const radius = U * (1.55 + z * 2.35) * k;
    if (i % 5 === 0) halo(px, py, radius * 6, col, 0.46);
    streak(px, py, radius * (1.4 + drift * 4), heading, col, Math.max(1, radius * 0.86));
  }
  c.restore();
}

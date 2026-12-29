// The audio receiver, wave spacing, trail and readouts all use the same
// radial measurement from Blood. The small plot remains useful when muted.
const shiftBlue = '#62eaff';
const shiftRed = '#ff8072';
const lowMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
function signalTick() {
  cam.wave = (cam.wave + (trip.ratio * 2.15) / 120) % 1;
  if (trip.passes !== cam.passes) {
    cam.passes = trip.passes;
    cam.echoTime = ship.time;
    cam.echoX = ship.x;
    cam.echoY = ship.y;
    burst(ship.x, ship.y, shiftRed, 21, 5, 243);
    fx(680, 315, 0.33, 0.32, 'triangle');
    fx(1080, 1710, 0.27, 0.15, 'sine', 0.078);
  }
  if (ship.event === 11 || ship.event === 9) cam.echoTime = -5;
}

// Draw the received fronts in an arc facing the courier. A high received
// frequency compresses the spacing, a low one stretches it out.
function fronts(id) {
  if (id !== trip.radio || trip.strength < 0.02) return;
  const k = 6 * id,
    x = field[k],
    y = field[k + 1];
  const heading = Math.atan2(ship.y - y, ship.x - x);
  const amplitude = ease((Math.abs(trip.closing) - 45) / 330) * trip.strength;
  const col = trip.ratio > 1 ? shiftBlue : shiftRed;
  const scale = field[k + 2] / 480;
  c.save();
  c.translate(x, y);
  c.rotate(heading);
  c.scale(scale, scale);
  c.lineCap = 'round';
  c.globalCompositeOperation = 'lighter';
  if (amplitude > 0.01) {
    // Slide the crests outward and taper both ends, keeping the ship legible.
    const spacing = 96 / trip.ratio;
    for (let i = 0; i < 8; i++) {
      const radius = 175 + spacing * (i + (lowMotion ? 0.5 : cam.wave));
      if (radius >= 620) break;
      const light = amplitude * Math.sin((Math.PI * (radius - 175)) / 445);
      const half = 0.25 + 0.2 * (1 - (radius - 175) / 445);
      c.globalAlpha = light * 0.16;
      strokeCircle(0, 0, radius, col, 12, -half, half);
      c.globalAlpha = light * 0.74;
      strokeCircle(0, 0, radius, col, 2.4, -half, half);
      c.globalAlpha = light * 0.88;
      strokeCircle(0, 0, radius, '#fafcff', 1.8, -half * 0.4, half * 0.4);
    }
  }
  if (trip.tuned === id) {
    c.globalAlpha = 0.5;
    strokeCircle(0, 0, 435, shiftBlue, 5, -0.35, 0.35);
    for (const dir of [-1, 1]) {
      const a = 0.35 * dir;
      gleam(435 * Math.cos(a), 435 * Math.sin(a), 10, shiftBlue);
    }
  }
  c.restore();
}
function drawTimeTrail() {
  const lag = 1 - trip.rate;
  const age = ship.time - cam.echoTime;
  if (age < 0.65) {
    c.save();
    c.globalAlpha = 0.8 * (1 - age / 0.65);
    strokeCircle(cam.echoX, cam.echoY, 65 + 354 * age, shiftBlue, 4);
    strokeCircle(cam.echoX, cam.echoY, 72 + 469 * age, shiftRed, 8);
    c.restore();
  }
  if (lag < 0.07 || lowMotion) return;
  // Reuse old poses at the actual points of the turn, never extrapolate
  // a straight trail through a tight orbit.
  c.save();
  c.globalCompositeOperation = 'lighter';
  for (let i = 1; i <= 4; i++) {
    const pose = trail[trail.length - 1 - i * 5];
    if (!pose || ship.time - pose.t > 0.46) break;
    c.save();
    c.translate(pose.x, pose.y);
    c.rotate(pose.a);
    c.globalAlpha = lag * (1 - i * 0.17) * 0.55;
    halo(0, 0, 116, i % 2 ? '#7b66ff' : shiftBlue, 0.64);
    if (pose.facing < 0) c.scale(1, -1);
    c.rotate(0.327);
    c.drawImage(frames[pose.frame] || frames[0], -81, -85, 164, 164);
    c.restore();
  }
  c.restore();
}

// Show a pair of clock hands only when the two clocks are separating.
// The amber hand is the system clock. Cyan follows the pilot's seconds.
function dial(x, y) {
  c.save();
  c.translate(x, y);
  strokeCircle(0, 0, 10.5, '#adcfff', 1.5);
  for (const [t, col, r] of [
    [ship.time, '#ffb95e', 8.4],
    [trip.localTime, shiftBlue, 6.6],
  ]) {
    const a = (t * tau) / 3 - Math.PI / 2;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(r * Math.cos(a), r * Math.sin(a));
    c.lineWidth = 2.3;
    c.strokeStyle = col;
    c.stroke();
  }
  c.restore();
}
function drawReceiver() {
  const { rate, ratio, strength, closing, tuned, echo } = trip;
  const shifted = strength > 0.22 && Math.abs(closing) > 150;
  const hasLock = tuned >= 0;
  const slow = rate < 0.97;
  const bonus = echo > 0;
  if (!shifted && !hasLock && !slow && !bonus) return;
  const width = (shifted || hasLock ? 134 : 0) + (slow ? 122 : 0) + (bonus ? 113 : 0);
  const u = portrait ? 0.89 * U : U;
  const x = portrait ? (W - u * width) / 2 : 33 * U;
  const y = portrait ? Math.max(0.1 * H + 68 * U, 0.176 * H) : 85 * U;
  c.save();
  c.translate(x, y);
  c.scale(u, u);
  c.lineCap = 'round';
  c.beginPath();
  c.roundRect(0, -17, width, 34, 17);
  c.fillStyle = '#06132ded';
  c.fill();
  c.strokeStyle = '#bdd8ff49';
  c.lineWidth = 1.2;
  c.stroke();
  c.textBaseline = 'middle';
  c.textAlign = 'left';
  c.font = 'bold 14px Space';
  if (shifted || hasLock) {
    const color = shifted && ratio < 1 ? shiftRed : shiftBlue;
    c.strokeStyle = color;
    c.lineWidth = 2.2;
    c.beginPath();
    for (let n = 0; n < 27; n++) {
      const hump = Math.sin((n * Math.PI) / 26);
      c.lineTo(12 + n, 9 * hump * Math.sin(((n * ratio) / 12 - (lowMotion ? 0 : cam.wave)) * tau));
    }
    c.stroke();
    c.fillStyle = color;
    c.fillText(!shifted ? 'TUNED' : ratio > 1 ? 'BLUESHIFT' : 'REDSHIFT', 46, 1);
    c.translate(134, 0);
  }
  if (slow) {
    dial(20, 0);
    c.fillStyle = '#e3d3ff';
    c.fillText('TIME ×' + rate.toFixed(2), 38, 1);
    c.translate(122, 0);
  }
  if (bonus) {
    sprite(art.star, 17, 0, 23);
    c.fillStyle = '#ffe397';
    c.fillText('×2   ' + Math.max(0.1, echo).toFixed(1) + ' s', 35, 1);
    strokeCircle(17, 0, 12.5, '#ff9459', 2, -tau / 4, -tau / 4 + (tau * echo) / 3);
  }
  c.restore();
}

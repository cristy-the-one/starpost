// The depth queue is shared by the courier routes and the open galaxy.
// Camera space uses metres until the last transform, including pop effects.
function drawChase() {
  const v = chaseCamera();
  drawPanorama(v);
  glimpses.weather();
  const items = [];
  function put(x, y, z, r, paint, range = Infinity, opacity = 1, solid = false) {
    const p = v.point(x, y, z);
    if (p.depth < 90 || p.depth > range) return;
    const rim = p.s * r;
    if (p.x + rim < 0 || p.y + rim < 0 || p.x - rim > W || p.y - rim > H) return;
    // A close flyby can put a whole planet between Pippa and the camera.
    // Let it slip out of view, retaining fast rocks at the edges.
    const off = Math.hypot(p.x - v.ship.x, p.y - v.ship.y);
    const near = solid ? v.ship.depth - 90 : 100;
    const fade = solid ? 150 : Math.max(145, v.ship.depth - 100 - 170 * clamp(((off - rim) / v.focal) * 3));
    const alpha = opacity * clamp((p.depth - near) / fade) * clamp((range - p.depth) / 720);
    if (alpha > 0.004) items.push({ p, alpha, paint });
  }
  if (free) chaseSystems(put, v);
  else chaseCourse(put, v);
  const count = free ? trip.count : field.length / 6;
  for (let k = free ? 4 : 0; k < count; k++) {
    if (free && k >= 15 && k <= 25) continue;
    const a = 6 * k,
      type = kind[a + 5];
    if (type < 1) continue;
    const rock = type === 2;
    const z = rock ? engine.post_rock_z(pilot, k) : 0;
    const alpha = free && k >= chaseStart ? ship.spread : 1;
    put(
      field[a],
      field[a + 1],
      z,
      rock ? field[a + 2] + 45 : 200,
      (p) => {
        if (!free && type === 3) {
          halo(0, 0, 85, '#ffb73b', 0.89);
          sprite(stampArt[Math.floor(k / 216)], 0, 0, 69);
        } else if (rock) {
          const r = field[a + 2];
          if (free) drawToken(k, v.t, 0, 0);
          else classicRock(k, 0, 0, r, v.t);
          if (k === puffEvents[2]) lockHeart(r, p.s, v.t);
        } else drawToken(k, v.t, 0, 0);
      },
      type === 1 ? 2420 : rock ? 3550 : 4800,
      alpha,
    );
  }
  chaseHearts(put, v);
  items.sort((a, b) => b.p.depth - a.p.depth);
  for (const { p, alpha, paint } of items) {
    c.save();
    c.globalAlpha = alpha;
    c.translate(p.x, p.y);
    c.scale(p.s, p.s);
    paint(p);
    c.restore();
  }
  glimpses.paint(v);
  if (free) chaseForecast(v);
  chaseParticles(v);
  const shade = c.createLinearGradient(0, 0, 0, H);
  shade.addColorStop(0, '#000820dc');
  shade.addColorStop(0.21, '#00102700');
  shade.addColorStop(0.78, '#00102700');
  shade.addColorStop(1, '#010721ae');
  c.fillStyle = shade;
  c.fillRect(0, 0, W, H);
  rearPilot(v);
  chaseGuidance(v);
  if (free) {
    drawArrival();
    drawReceiver();
    if (scene === 'paid') paymentOverlay();
    if (trip.system === 3 && notesFor(3) & 4) drawEchoWindow();
  }
  drawStick();
  drawFlightFlash();
}

function chaseSystems(put, v) {
  for (const id of systemIds) {
    if (id === 2 && !v.sys) continue;
    const a = id * 6;
    put(field[a], field[a + 1], 0, 490, () => drawCelestial(id, 0, 0, v.t), Infinity, 1, true);
  }
  if (job.type && job.system === trip.system) {
    for (const i of markList()) put(markX(i), markY(i), 0, 230, (p) => drawJobMark(i, p.s));
  }
  if (mailWaiting()) put(story.x, story.y, 0, 105, () => drawDispatchArt(c, 6, 0, 0, 80, v.t), 4900);
  if (addressing() && trip.system === postal.system && located(postal.focus))
    put(postal.x, postal.y, 0, 130, () => drawRecipient(c, postal.focus, 0, 0, 97, v.t));
  if (farewell) {
    const { x, y, id, system, t } = farewell;
    const age = v.t - t;
    if (system !== v.sys || age > 2.6) farewell = null;
    else
      put(x, y, age * 42, 150, () => drawRecipient(c, id, 0, 0, 97, v.t, true), Infinity, clamp(2.6 - age));
  }
}
function chaseCourse(put, v) {
  // In Classic, the course runs between the planets.
  for (let i = 0; i < 6; i++) {
    const ring = i % 2 === 0;
    put(
      1660 + i * 4380,
      360 + (ring ? -940 : 1040),
      180 + 120 * Math.cos(i),
      900,
      () => {
        if (ring) globe(art.saturn, 0, 0, 1540, -0.17, '#5ff5ff');
        else globe(art.ember, 0, 0, 965, 0.25, '#ff8745');
      },
      7500,
      1,
      true,
    );
  }
  put(trackLength + 500, 360, 0, 300, () => sprite(art.home, 0, 0, 395), 5600);
}
function lockHeart(r, s, t) {
  const reach = r + 13 + (lowMotion ? 0 : 3 * Math.sin(6 * t));
  c.lineCap = 'round';
  for (let i = 0; i < 4; i++) {
    const a = (i * tau) / 4 + 0.48;
    strokeCircle(0, 0, reach, '#3a0c42c7', (6 * U) / s, a, a + 0.61);
    strokeCircle(0, 0, reach, '#ffafd8', (3 * U) / s, a, a + 0.61);
  }
}
function chaseForecast(v) {
  const path = plotForecast();
  if (!path) return;
  const { aligned, tint } = path;
  if (aligned) {
    const p = v.point(markX(1), markY(1));
    if (p.depth > 200) {
      halo(p.x, p.y, 247 * p.s, '#ffe466', 0.67);
      strokeCircle(p.x, p.y, 166 * p.s, tint, 3 * U);
    }
  }
  c.save();
  let prev = v.ship;
  for (let i = 0; i < 16; i++) {
    const p = v.point(predicted[2 * i], predicted[2 * i + 1], ship.z);
    const radius = U * (4.7 - i * 0.106);
    if (p.depth > 270) {
      c.save();
      c.translate(p.x, p.y);
      c.rotate(Math.atan2(p.y - prev.y, p.x - prev.x));
      c.globalAlpha = clamp((p.depth - 270) / 200) * (1 - i * 0.03);
      c.beginPath();
      if (i === 5 || i === 12) {
        c.moveTo(-2 * radius, -2 * radius);
        c.lineTo(1.3 * radius, 0);
        c.lineTo(-2 * radius, 2 * radius);
        c.lineTo(-radius, 0);
        c.closePath();
      } else c.arc(0, 0, radius, 0, tau);
      c.strokeStyle = '#032041ba';
      c.lineWidth = 2 * U;
      c.stroke();
      c.fillStyle = tint;
      c.fill();
      c.restore();
    }
    prev = p;
  }
  c.restore();
}
function chaseHearts(put, v) {
  for (let k = 8; k < puffData.length; k += 8) {
    const life = puffData[k + 5];
    if (life <= 0) continue;
    const x = puffData[k],
      y = puffData[k + 1],
      z = puffData[k + 2];
    put(
      x,
      y,
      z,
      96,
      (p) => {
        const age = puffData[k + 6],
          dt = Math.min(0.11, age);
        const tail = v.point(x - dt * puffData[k + 3], y - dt * puffData[k + 4], z);
        // The wings clear the pilot's ears before converging on the lock.
        const offset = (portrait ? 49 : 71) * U * shotWings[k / 8 - 1];
        const nose = offset * ease(1 - age / 0.24);
        const back = offset * ease(1 - (age - dt) / 0.24);
        c.translate(nose / p.s, 0);
        const dx = (p.x + nose - tail.x - back) / p.s,
          dy = (p.y - tail.y) / p.s;
        const len = Math.hypot(dx, dy),
          a = Math.atan2(dy, dx);
        streak(0, 0, len, a, '#ff78c6', 13);
        streak(0, 0, len * 0.96, a, '#fff6bd', 4);
        for (let j = 1; j <= 4; j++) {
          const f = (j + ((v.t * 9) % 1)) / 5;
          gleam(-dx * f + Math.cos(j * 2.7 + v.t * 6) * 14, -dy * f, 9 - j, j % 2 ? '#ff8bdf' : '#fff9a7');
        }
        drawPuff(0, 0, 1.05, v.t);
      },
      3200,
      clamp(life * 10),
    );
  }
  for (const cloud of popClouds)
    put(cloud.worldX, cloud.y, cloud.z, 220, () => {
      scatterHearts(cloud.r, clamp((v.t - cloud.time) / 0.78));
    });
}
function chaseParticles(v) {
  c.save();
  for (const pt of particles) {
    const p = v.point(pt.x + ship.scroll, pt.y, pt.z);
    if (p.depth < 260) continue;
    c.globalAlpha = clamp(pt.life * 4) * clamp((p.depth - 260) / 180);
    c.fillStyle = pt.color;
    c.beginPath();
    c.arc(p.x, p.y, (p.s * pt.r * pt.life) / pt.end, 0, tau);
    c.fill();
  }
  c.font = 'bold ' + 24 * U + 'px Space';
  c.textAlign = 'center';
  c.lineWidth = 5 * U;
  for (const n of notices) {
    const p = v.point(n.x + ship.scroll, n.y, n.z);
    if (p.depth < 180) continue;
    c.globalAlpha = clamp(n.life * 4) * clamp((p.depth - 180) / 260);
    c.strokeStyle = '#071637';
    c.fillStyle = '#ffef9f';
    const y = p.y - 78 * U;
    c.strokeText(n.text, p.x, y);
    c.fillText(n.text, p.x, y);
  }
  c.restore();
}

function rearPilot(v) {
  const t = lowMotion ? 0 : v.t;
  const bank = rear.bank;
  const lean = Math.round(bank * 5);
  const scarf = Math.floor(t * 23) % 12;
  const frame = lean ? 5 + lean : scarf ? 10 + scarf : 5;
  const anchors = bundle.rearPoses[frame];
  const size = (portrait ? 150 : 218) * U * (1 - 0.28 * rear.wide) * (1 - v.boost * 0.06);
  const throttle = clamp(rear.speed / 500);
  const shield = clamp(ship.shield * 3);
  const gold = free && trip.aurora > 0;
  const glow = clamp(Math.abs(ship.z - ship.altitude) / 170);
  c.save();
  c.translate(v.ship.x, v.ship.y + Math.sin(3 * t) * U * 2.7);
  c.rotate(0.28 * bank);
  c.scale(size / 1000, size / 1000);
  c.translate(-500, -500);
  halo(500, 530, 600, '#67d6ff', 0.19 + v.boost * 0.53);
  if (shield || glow || gold) {
    const color = gold ? '#ffdc6b' : shield ? '#74ffff' : ship.z > 0 ? '#84faff' : '#fba6ff';
    halo(500, 500, 680, color, 0.52);
    strokeCircle(500, 500, 490, color, 8);
    for (let i = 0; i < 5; i++) {
      const a = (i * tau) / 5 + t * 4;
      strokeCircle(500, 500, 506, color, 13, a, a + 0.41);
    }
  }
  c.drawImage(rearArt[frame], 0, 0, 1000, 1000);
  for (const key of ['near', 'far', 'engine']) {
    const [ex, ey] = anchors[key];
    const main = key === 'engine';
    const side = key === 'near' ? 1 : key === 'far' ? -1 : 0;
    const power = (0.33 + throttle * 0.73) * (1 + glow * 0.22);
    const length = (main ? 810 : 541) * power;
    const width = main ? 268 : 132;
    const angle = -Math.PI * 0.5 - 0.24 * bank + 0.25 * side;
    jet(ex, ey, width, length, angle, v.boost);
    halo(ex, ey, width, '#34deff', 0.54);
    halo(ex, ey, width * 0.67, '#bfffff', 0.78);
    halo(ex, ey, width * 0.45, '#ffffff');
    if (throttle > 0.3) streak(ex, ey, length * (1.32 + v.boost * 0.91), angle, '#8efaff', width * 0.125);
  }
  c.restore();
  if (!free) return;
  if (story.step && wingmate) {
    const bob = Math.cos(t * 4.4) * size * 0.05;
    drawDispatchArt(c, 1, v.ship.x - size * 0.64, v.ship.y - bob, size * 0.23, t, 2, bank);
  }
  if ((job.type === 1 && job.stage) || job.type === 5) {
    drawDispatchArt(
      c,
      job.type,
      v.ship.x + size * 0.62,
      v.ship.y + size * 0.24 + Math.sin(t * 5) * U * 8,
      size * 0.25,
      t,
      1,
    );
  }
  if (cam.win > 0 && !planting()) {
    c.save();
    c.globalAlpha = clamp(cam.win * 3);
    sprite(
      stampArt[cam.stamp],
      v.ship.x + size * 0.75,
      v.ship.y - size * (0.3 + (1.4 - cam.win) * 0.26),
      77 * U,
    );
    c.restore();
  }
}

function chaseDestination() {
  if (addressing()) return { ...postalTarget(), name: recipientName(postal.focus), color: '#ffe095' };
  if (guidingMail()) return { x: story.x, y: story.y, name: 'Lost letter', color: '#ffe095' };
  if (job.type && tracked < 0 && job.system === trip.system) {
    const i = job.type === 4 && trip.ride === job.world ? 1 : job.target;
    return {
      x: markX(i),
      y: markY(i),
      name: job.type === 4 && i === 1 ? 'Beacon' : jobLabel(),
      color: jobColors[job.type],
    };
  }
  let id = localTargets()[0];
  if (tracked < 0 && !job.type) {
    if (isHole(trip.well)) id = trip.well;
    else if (story.step === 4 && trip.system === 1) id = 3;
    else if (story.step === 4 && trip.system === 5) id = 2;
  }
  if (id == null) return null;
  const a = 6 * waypoint(id);
  return { x: field[a], y: field[a + 1], name: bodyName(id), color: bodyTint(id), id };
}
function chaseGuidance(v) {
  const u = Math.max(U, Math.min(W / 680, H / 600));
  c.save();
  // Sight the actual firing line at mid-range. The brackets on a nearby
  // rock take precedence over the empty-space reticle.
  if (puffEvents[2] < 0 && (!free || (!cam.ready && trip.ride < 0))) {
    const p = v.point(
      ship.x + ship.scroll + 700 * Math.cos(rear.heading),
      ship.y + 700 * (free ? Math.sin(rear.heading) : ship.vy / 1030),
      ship.z,
    );
    c.save();
    c.translate(p.x, p.y);
    c.scale(u, u);
    c.lineCap = 'round';
    c.globalAlpha = 0.78;
    for (let i = 0; i < 4; i++) {
      strokeCircle(0, 0, 13, '#0520419e', 4, 0.26, 1.31);
      strokeCircle(0, 0, 13, '#aaf4ff', 1.8, 0.26, 1.31);
      c.rotate(Math.PI / 2);
    }
    gleam(0, 0, 3.8, '#ccfcff');
    c.restore();
  }
  if (Math.abs(ship.z) > 4 || Math.abs(ship.climb) > 30) {
    c.save();
    c.translate(W - 33 * u, H * 0.48);
    c.scale(u, u);
    c.globalAlpha = clamp(Math.abs(ship.z) / 57 + 0.3);
    c.lineCap = 'round';
    for (let i = -5; i <= 5; i++) {
      c.beginPath();
      c.moveTo(i === 0 ? -14 : -7, i * 12);
      c.lineTo(1, i * 12);
      c.lineWidth = 4;
      c.strokeStyle = '#041134b9';
      c.stroke();
      c.lineWidth = 2;
      c.strokeStyle = '#c2edff';
      c.stroke();
    }
    const y = clamp(-ship.z * 0.29, -65, 65);
    c.fillStyle = '#ffdc70';
    c.beginPath();
    c.moveTo(-12, y);
    c.lineTo(-23, y - 6);
    c.lineTo(-23, y + 6);
    c.fill();
    c.restore();
  }
  c.restore();
  if (!free) return;
  const point = chaseDestination();
  if (!point) return;
  const p = v.point(point.x, point.y);
  const dx = point.x - ship.x,
    dy = point.y - ship.y;
  const delta = angleDelta(Math.atan2(dy, dx), v.yaw);
  const distance = Math.hypot(dx, dy);
  const name =
    point.name +
    '   ' +
    (distance >= 1000 ? (distance / 1000).toFixed(1) + ' km' : Math.round(distance) + ' m');
  const bound = Math.max(portrait ? 106 : 124, name.length * 4.65 + 34);
  const side = Math.abs(delta) > 1.52 || p.x < bound * u || p.x > W - bound * u;
  const dir = Math.sign(delta);
  const radius = isMoon(point.id) ? 72 : isHole(point.id) ? 110 : 167;
  const x = side ? W / 2 + dir * (W / 2 - bound * u) : p.x;
  const y = side ? H * 0.44 : clamp(p.y - radius * p.s - 31 * u, H * (portrait ? 0.245 : 0.185), H * 0.52);
  if ((distance < 130 && !side) || (v.t - cam.exitTime < 1.6 && !side && Math.abs(x - W / 2) < 185 * u))
    return;
  c.save();
  c.translate(x, glimpses.labelY(x, y, (bound - 20) * u, u, side));
  c.scale(u, u);
  c.font = 'bold 15px Space';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  const w = c.measureText(name).width * 0.5 + 14;
  c.fillStyle = '#061530d1';
  c.strokeStyle = point.color + '85';
  c.lineWidth = 1.3;
  c.beginPath();
  c.roundRect(-w, -15, w * 2, 30, 15);
  c.fill();
  c.stroke();
  c.fillStyle = point.color;
  c.fillText(name, 0, 1);
  if (side) c.rotate((-dir * Math.PI) / 2);
  c.beginPath();
  const edge = side ? w + 4 : 19;
  c.moveTo(-6, edge);
  c.lineTo(6, edge);
  c.lineTo(0, edge + 7);
  c.fill();
  c.restore();
}

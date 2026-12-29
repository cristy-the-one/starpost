const regions = ['Sapphire Rings', 'Ember Drift', 'Whale Song', 'Home'];
const perks = [
  'Star magnet • Double reach',
  'Dash recharges twice as fast',
  'The whale will block one hit',
  'Verdant   •   Six seconds of Aurora',
  'Glacier   •   Longer shields',
  'Marigold   •   Super slingshots',
];
const tones = ['#86f9ff', '#ff9965', '#ffbef7', '#ffe99b'];
const elapsed = (t) => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');
const shipInfo = () =>
  trip.loops +
  (trip.loops === 1 ? ' loop' : ' loops') +
  ' &nbsp; • &nbsp; ' +
  Math.round(trip.peak) +
  ' m/s peak';
const slingReady = () => Math.abs(trip.arc) >= tau / 4 && !ship.dash && ship.charge >= 1;
const stickRadius = () => clamp(72 * U, 44, 100);
const turnArt = [],
  cam = {},
  trail = [];
let voyageHud = '';
function resetFlightCamera() {
  Object.assign(cam, {
    x: ship.x,
    y: ship.y,
    pitch: 0,
    crossing: 0,
    bank: 0,
    lastVx: 0,
    lastVy: 0,
    omega: 0,
    facing: 1,
    yaw: 0,
    zoom: 0.4,
    warp: 0,
    win: 0,
    vx: 0,
    vy: 0,
    roll: false,
    request: 0,
    signalTime: -5,
    held: null,
    wave: 0,
    passes: 0,
    echoTime: -5,
    launches: 0,
    loops: 0,
    ready: false,
    lapTime: -5,
    fireTime: -5,
    exitTime: -5,
    found: -5,
    hintTime: 0,
  });
  route = tracked = -1;
  if (free) changeSky();
  setView(false);
  setDashName(false);
  $('telemetry').hidden = true;
  trail.length = 0;
  voyageHud = '';
}
// The camera follows the actual trajectory. Looking ahead independently of
// the ship's pitch lets the nose lead a turn without moving the whole sky.
function moveCamera() {
  const { vx, vy, x, y, speed, dash } = ship;
  const h = 1 / 120;
  if (!free) {
    cam.omega += ((vy * 0.00081 - cam.pitch) * 214 - 21 * cam.omega) * h;
    cam.pitch += cam.omega * h;
    return;
  }
  // Hold a single side view through the loop. Wrapping the pitch error
  // keeps the nose travelling through vertical without a half-turn in yaw.
  const inWell = trip.well >= 0 && trip.pull > 0.05 && !trip.sling;
  if (inWell && speed > 105) cam.roll = true;
  else if (!trip.sling || speed < 95) cam.roll = false;
  if (!cam.roll && Math.abs(vx) > 65) cam.facing = Math.sign(vx);
  const heading = cam.roll ? Math.atan2(vy, cam.facing * vx) + 0.06 : clamp(vy / 400, -1, 1) * 1.02;
  const delta = heading - cam.pitch;
  const error = Math.atan2(Math.sin(delta), Math.cos(delta));
  cam.omega += (error * (cam.roll ? 850 : 214) - (cam.roll ? 44 : 21) * cam.omega) * h;
  cam.pitch += cam.omega * h;
  if (Math.abs(cam.pitch) > Math.PI) cam.pitch -= Math.sign(cam.pitch) * tau;
  const turn = cam.facing < 0 ? 16 : 0;
  cam.yaw += clamp(turn - cam.yaw, -65 * h, 65 * h);
  let tx = x + vx * 0.17,
    ty = y + vy * 0.16;
  let zoom = (portrait ? 0.91 : 0.79) - 0.052 * clamp(speed / 445) - (dash > 0 ? 0.101 : 0);
  if (inWell) {
    const k = trip.well * 6;
    const focus = ease((0.93 - distanceTo(trip.well) / field[k + 2]) / 0.27);
    tx = mix(tx, field[k], focus * 0.88);
    ty = mix(ty, field[k + 1], focus * 0.88);
    zoom = mix(zoom, isMoon(trip.well) ? 0.98 : trip.well === 25 ? 0.62 : portrait ? 0.87 : 0.68, trip.pull);
  }
  if (trip.sling) zoom = 0.49;
  if (job.type === 4 && !job.stage && job.system === trip.system && trip.well === job.world) {
    tx = mix(markX(0), markX(1), 0.29);
    ty = mix(markY(0), markY(1), 0.29);
    zoom = portrait ? 0.44 : 0.355;
  }
  if (cam.wide) zoom = portrait ? 0.245 : 0.225;
  else zoom = mix(0.405, zoom, ease((ship.time - 0.18) / 1.65));
  if (ship.event === 11) {
    cam.exitTime = ship.time;
    cam.exit = ship.source;
    cam.zoom = Math.min(cam.zoom, 0.32);
  }
  const emerge = 1 - ease((ship.time - cam.exitTime - 0.18) / 0.82);
  if (emerge > 0) {
    tx = mix(tx, field[cam.exit * 6], 0.42 * emerge);
    ty = mix(ty, field[cam.exit * 6 + 1], 0.42 * emerge);
    zoom = mix(zoom, Math.min(zoom, 0.32), emerge);
  }
  cam.zoom += (zoom - cam.zoom) * h * 4;
  if (ship.event === 9 || ship.event === 11) {
    cam.x = ship.event === 11 ? tx : x;
    cam.y = ship.event === 11 ? ty : y;
    cam.vx = cam.vy = 0;
    cam.warp = 1;
    cam.tunnel = ship.event === 11;
    cam.win = 0;
    trail.length = 0;
  }
  cam.vx += ((tx - cam.x) * 64 - cam.vx * 15) * h;
  cam.vy += ((ty - cam.y) * 64 - cam.vy * 15) * h;
  cam.x += cam.vx * h;
  cam.y += cam.vy * h;
  cam.warp = Math.max(0, cam.warp - 2.7 * h);
  cam.win = Math.max(0, cam.win - h);
  if (speed > 25 && (!trail.length || ship.time - trail[trail.length - 1].t >= 0.016)) {
    trail.push({
      x,
      y,
      a: Math.atan2(vy, vx),
      facing: cam.facing,
      frame: Math.floor(trip.localTime * 16) % 48,
      shift:
        trip.strength > 0.25 && Math.abs(trip.closing) > 190 ? (trip.ratio > 1 ? shiftBlue : shiftRed) : null,
      t: ship.time,
      boost: dash > 0,
      hot: trip.aurora > 0,
      well: inWell,
      sling: trip.sling > 0,
      gold: cam.ready,
    });
  }
  while (trail.length && ship.time - trail[0].t > trailLife(trail[0])) trail.shift();
}
function setDashName(ready) {
  const label = ready ? 'Slingshot' : 'Star dash';
  $('thrust').classList.toggle('ready', ready);
  $('dashName').textContent = label;
  $('thrust').ariaLabel = label;
}
function orbitFeedback() {
  const { x, y, time } = ship;
  if (cam.ready !== slingReady()) {
    cam.ready = slingReady();
    setDashName(cam.ready);
    if (cam.ready && time > cam.hintTime) {
      fx(350, 1230, 0.39, 0.28);
      cam.hintTime = time + 2;
    }
  }
  if (trip.launches !== cam.launches) {
    cam.launches = trip.launches;
    cam.fireTime = time;
    cam.fireX = x;
    cam.fireY = y;
    burst(x, y, '#ffdc72', 45, 7, 384);
    fx(1500, 90, 1.16, 1.15, 'noise');
    fx(126, 28, 0.85, 0.52, 'triangle');
  }
  if (trip.loops !== cam.loops) {
    cam.loops = trip.loops;
    cam.lapTime = time;
    cam.lapBonus = trip.bonus;
    cam.lap = trip.lap;
    burst(x, y, '#ffeb97', 22, 6, 200);
    fx(432, 880 + 130 * Math.min(trip.lap, 3), 0.4, 0.3, 'triangle');
  }
}
function exploreTick(seals, aurora, seen) {
  orbitFeedback();
  signalTick();
  const { event, x, y, source } = ship;
  const award = ship.award - trip.bonus - job.pay;
  if (!event) return;
  if (event >= 14) return encounterFeedback();
  const px = field[source * 6],
    py = field[source * 6 + 1];
  if (event <= 5) onTick();
  if (event === 6 || event === 7 || event === 8 || event === 13) {
    if (event === 7) {
      shake = 6;
      fx(3620, 85, 0.52, 1.3, 'noise');
      fx(120, 45, 0.4, 0.5);
    } else {
      fx(420, 1700, 0.45, 0.34, 'triangle');
      fx(2080, 2040, 0.46, 0.13, 'sine', 0.08);
    }
    burst(px, py, event === 13 ? '#affbff' : tones[event - 6], 28, 8, 232);
    notices.push({ x: px, y: py - 46, life: 0.94, text: '+' + award });
  }
  if (event === 9) {
    particles.length = notices.length = 0;
    burst(x, y, '#ebb5ff', 70, 7, 520);
    fx(87, 2450, 0.82, 0.8, 'triangle');
    fx(3300, 180, 0.85, 1.6, 'noise');
    message('Warp to ' + regions[ship.sector], 1.2);
  }
  if (event === 11) {
    particles.length = notices.length = 0;
    burst(x, y, bodyTint(source), 96, 8, 710);
    fx(2150, 34, 1.3, 1.35, 'noise');
    fx(52, 870, 0.98, 0.85, 'triangle');
    cam.newSystem = seen !== trip.seen;
    cam.found = cam.lapTime = -5;
    changeSky();
    message(localPerk() || 'Back in Sol', 2.4);
  }
  if (event === 10) {
    chime();
    shake = 3;
    message('The whale saved you!', 2);
    burst(x, y, '#ffa9e7', 46, 9, 260);
  }
  if (event === 2 && source >= 8 && source <= 10)
    message(coarse ? 'Tap Star dash to smash a core!' : 'Dash through a core with Space!', 1.65);
  if (trip.aurora > aurora) {
    chime();
    whoosh();
    burst(x, y, '#ffc6f9', 30, 6, 244);
    message('Aurora!   Invincible for ' + Math.round(trip.aurora) + ' seconds', 1.8);
  }
  if (seals !== trip.seals) {
    const i = Math.log2(seals ^ trip.seals);
    got[i] = true;
    if (tracked === destinations[i]) tracked = -1;
    chime();
    cam.win = 1.4;
    cam.stamp = i;
    if (ship.stamps === 3 && !job.type) message('Three stamps!   Fly home or keep exploring.', 3.1);
    else if (perks[i]) message(perks[i], 2.65);
    for (const color of tones) burst(x, y, color, 16, 6, 270);
  }
}
function galaxyHUD() {
  orbitHUD();
  storyHud();
  $('jobs').classList.toggle('live', job.type > 0);
  const { stamps, time, sector, stars, x, y } = ship;
  const { aurora } = trip;
  const nearby = sector >= 0 && (sector !== 3 || stamps >= 3 || isFirefly(sector));
  const target = nearby
    ? sector
    : tracked >= 0
      ? tracked
      : !trip.system && stamps >= 3 && !trip.delivered
        ? 3
        : -1;
  let title = trip.system
    ? systemName(trip.system) + '   •   ' + bits(notesFor(trip.system)) + ' / 3 discoveries'
    : 'Sol   •   ' + stamps + (trip.delivered ? ' / ' + stampCount() + ' stamps' : ' / 3 stamps');
  let goal = coarse ? 'Tap the planet to open the map' : 'J for jobs   •   G for galaxy   •   C for chart';
  if (trip.system && stamps >= 3 && !trip.delivered)
    goal = coarse ? 'Plot a route to Sol to deliver' : 'G to plot a route home to Sol';
  if (target >= 0) {
    title = bodyName(target);
    if (nearby) goal = objective(target);
    else {
      goal =
        (isHole(target)
          ? 'To ' + systemName(gateTarget(target))
          : target === 3 && !trip.system && stamps >= 3
            ? 'Fly home'
            : 'Tracking') +
        '   •   ' +
        Math.round(distanceTo(target) / 10) * 10 +
        ' m';
    }
  }
  if (addressing()) {
    title = 'For ' + recipientName(postal.focus) + '   •   ' + systemName(postal.system);
    goal = mailGoal();
  } else if (job.type) {
    title = jobTitle();
    goal = jobGoal();
  } else if (guidingMail() && !nearby) {
    title = 'Dot found a letter';
    goal = 'Follow the gold signal   •   ' + Math.round(mailDistance() / 10) * 10 + ' m';
  } else if (!trip.system && trip.delivered && target === 3) {
    title = 'Home';
    goal = coarse ? 'Tap the envelope for jobs' : 'Press J for the job board';
  }
  const key = title + goal;
  if (key !== voyageHud) {
    voyageHud = key;
    $('sector').textContent = title;
    $('sector').style.color = addressing() ? '#ffda80' : job.type ? jobColors[job.type] : bodyTint(target);
    $('mission').textContent = goal;
  }
  let hint = coarse ? 'Drag to fly   •   Tap Star dash' : 'WASD or arrows to fly   •   Space to dash';
  if (time > 7) hint = 12 - (stars % 12) + (stars % 12 === 11 ? ' star' : ' stars') + ' to Aurora';
  if (route >= 0) hint = [bodyName(tracked), ...jumpPath(route).map(systemName)].join('   →   ');
  else if (guidingMail() && !nearby && time > 4) hint = 'Fly through the winged envelope';
  else if (trip.system && !nearby && time % 10 < 6) hint = localPerk();
  if (aurora > 0) hint = '✦   Aurora   •   ' + aurora.toFixed(1) + ' s   ✦';
  const nearPortal =
    !trip.system && sector >= 0 && sector < 3 && distanceTo(12 + sector) < 265 && trip.warp <= 0;
  if (nearPortal) hint = 'Purple portal to ' + regions[(sector + 1) % 3];
  const approach = sector >= 0 && sector !== 2 && sector !== 3;
  if (approach && !nearPortal) {
    hint =
      trip.pull > 0.03
        ? coarse
          ? 'Lift your finger to orbit'
          : 'Release the controls to orbit'
        : 'Fly inside the dotted ring, then let go';
    if (rear.enabled) hint = coarse ? 'Tap Orbit near a planet' : 'Press Shift near a planet to orbit';
    else if (trip.trim > 0.4) hint = 'Keep coasting to build speed';
    if (cam.ready)
      hint = coarse ? 'Tap Slingshot to launch along the arrow' : 'Space to slingshot   •   Steer to aim';
  }
  if (trip.tuned >= 0 && cam.ready)
    hint = coarse ? 'Tap Slingshot to pull away for 2× stars' : 'Space to slingshot out for 2× star points';
  if (trip.sling) hint = 'Slingshot!   •   Steer to bend your path';
  if (trip.sling && trip.echo > 0) hint = 'Doppler pass   •   Double star points';
  if (job.type && !cam.ready && !trip.sling && !isHole(trip.well)) hint = jobBrief();
  if (!nearPortal && (trip.ride >= 0 || !job.type || job.type === 4)) hint = orbitHint() || hint;
  if (addressing()) hint = mailHint();
  if (Math.hypot(x, y) > 5580) hint = 'Outer rim   •   Turn back toward the sun';
  if (time < msgTime) hint = msg;
  if (trip.echo > 0 && time - cam.echoTime < 1.17 && !cam.ready && !nearPortal && !ship.shield)
    hint = 'Doppler pass   •   Double star points';
  if (time - cam.lapTime < 1.05 && !trip.sling) {
    hint = 'Loop ' + cam.lap + (cam.lapBonus ? '   ✦   +' + cam.lapBonus : '   ✦   Keep flying!');
    if (isMoon(sector) && cam.lap === 1 && cam.lapBonus) hint = 'Moon loop   ✦   Aurora   +500';
  }
  if (isHole(trip.well) && !trip.sling) {
    hint = cam.ready
      ? coarse
        ? 'Time dilation   •   Tap Slingshot to escape!'
        : 'Time dilation   •   Space to escape!'
      : 'Cross the horizon to reach ' + systemName(gateTarget(trip.well));
  }
  if (cam.mail && time - cam.found < 4.4 && !cam.ready && !trip.sling)
    hint = coarse ? 'New postcard in the galaxy map!' : 'New postcard!   •   Press G to read';
  if (time - cam.found < 2.4) hint = cam.discovery;
  if (
    time >= msgTime &&
    !addressing() &&
    !job.type &&
    trip.ride < 0 &&
    !trip.sling &&
    !isHole(trip.well) &&
    rockWarning()
  )
    hint = rockHint();
  if (hint !== $('hint').textContent) $('hint').textContent = hint;
  $('hint').style.color = cam.ready || trip.sling ? '#ffe49a' : aurora > 0 ? '#ffc9fd' : '';
  const showSpeed =
    (addressing() && postal.focus === 4) ||
    trip.ride >= 0 ||
    job.type === 1 ||
    (planting() && trip.system === 5) ||
    approach ||
    trip.sling > 0 ||
    rear.enabled ||
    ship.speed > 550;
  $('telemetry').hidden = !showSpeed;
  if (showSpeed) {
    const speed = String(Math.round(ship.speed));
    if ($('velocity').textContent !== speed) $('velocity').textContent = speed;
    const label = trip.sling
      ? 'Slingshot'
      : trip.ride >= 0
        ? 'Orbit assist'
        : trip.lap > 0
          ? 'Loops ×' + trip.lap
          : trip.pull > 0
            ? 'Gravity'
            : '';
    if ($('orbitLabel').textContent !== label) $('orbitLabel').textContent = label;
  }
}
function galaxySky(scale) {
  const t = ship.time;
  if (trip.system) drawDeepSky(c, trip.system, W, H, t, cam.x, cam.y);
  else {
    const w = Math.max(W, H * 2) * 1.19,
      h = w / 2;
    const rx = clamp(0.5 + cam.x / 12300),
      ry = clamp(0.5 + cam.y / 12300);
    c.drawImage(art.sky, (W - w) * rx, (H - h) * ry, w, h);
    // Colored gas clouds are anchored to their respective destinations.
    for (let i = 0; i < 3; i++) {
      const x = (field[6 * i] - cam.x) * 0.39 * U,
        y = (field[6 * i + 1] - cam.y) * 0.39 * U;
      halo(W * 0.5 + x, H * 0.5 + y, 865 * U, ['#018db4', '#dc4121', '#aa4ac2'][i], 0.32);
    }
  }
  // Stretch the distant sky around the well while the cabin clock slows.
  // Collectible stars keep their true positions and their gold silhouettes.
  const bend = !lowMotion && isHole(trip.radio) ? ease((1 - trip.rate) * trip.strength * 1.35) : 0;
  const cx = bend ? W * 0.5 + (field[6 * trip.radio] - cam.x) * scale : 0,
    cy = bend ? H * 0.5 + (field[6 * trip.radio + 1] - cam.y) * scale : 0;
  for (let i = 0; i < dust.length; i++) {
    const [a, b, z, f] = dust[i],
      u = U * (0.7 + z);
    const x = ((((a - (cam.x * z * 0.44 * u) / W) % 1) + 1) % 1) * W,
      y = ((((b - (cam.y * z * 0.44 * u) / H) % 1) + 1) % 1) * H;
    c.globalAlpha = 0.55 + 0.35 * Math.sin(t * (2 + 3 * f) + 20 * a);
    const col = i % 3 ? '#d7faff' : '#ffdd8e';
    if (bend > 0.01 && !trip.sling) {
      const r = Math.hypot(x - cx, y - cy);
      const arc = bend * (0.045 + 0.25 * z * z) * ease(1 - r / (W + 0.28 * H));
      const start = Math.atan2(y - cy, x - cx);
      c.globalAlpha *= 0.78;
      c.lineWidth = u * (0.55 + f * 0.75);
      c.strokeStyle = i % 3 ? '#a1dfff' : bodyTint(trip.radio);
      c.beginPath();
      c.arc(cx, cy, r, start - arc, start + arc * 0.52);
      c.stroke();
    } else if (ship.dash > 0 || trip.sling)
      streak(
        x,
        y,
        u * (trip.sling ? ship.speed * 0.075 : 43) * z,
        Math.atan2(ship.vy, ship.vx),
        col,
        1.2 * u,
      );
    else if (i % 11 === 0) gleam(x, y, (5 + f * 7) * U, col);
    else {
      c.fillStyle = col;
      c.beginPath();
      c.arc(x, y, (0.4 + f * 1.14) * u, 0, tau);
      c.fill();
    }
  }
  c.globalAlpha = 1;
}
const trailLife = (pt) => (pt.well ? 2.85 : pt.sling ? 0.9 : 0.56);
function drawTrail() {
  if (trail.length < 2) return;
  c.save();
  c.globalCompositeOperation = 'lighter';
  const rank = grade();
  for (let i = 1; i < trail.length; i++) {
    const a = trail[i - 1],
      b = trail[i];
    const u = clamp(1 - (ship.time - b.t) / trailLife(b));
    if (!u || b.t - a.t > 0.04) continue;
    const comet = b.well || b.sling,
      hot = b.boost || b.hot || b.sling;
    const gold = b.sling || b.gold;
    c.globalAlpha = (hot ? 0.52 : 0.34) * u * u;
    c.lineWidth = (hot ? 33 : comet ? 17 : 13) * u;
    c.strokeStyle =
      b.shift ||
      (b.hot && !b.sling
        ? 'hsl(' + Math.floor((a.t * 510) % 360) + ' 95% 67%)'
        : gold
          ? '#ff8b29'
          : !rank && (b.boost || comet)
            ? '#54deff'
            : trailColors[rank]);
    c.beginPath();
    c.moveTo(a.x, a.y);
    c.lineTo(b.x, b.y);
    c.stroke();
    if (comet) {
      c.globalAlpha = u * 0.93;
      c.lineWidth = (b.sling ? 10 : 5) * u;
      c.strokeStyle = b.shift || (gold ? '#ffe585' : '#caffff');
      c.stroke();
      if (i % 7 === 0) {
        const wobble = 24 * Math.sin(b.t * 120);
        gleam(a.x + wobble * (1 - u), a.y - 0.6 * wobble, u * 8, gold ? '#ffcc51' : '#9afbff');
      }
    }
  }
  c.restore();
}
// Short arcs and drifting flecks outline the part of the sky where a
// released ship will bank. The launch guide follows the current burn vector.
function gravityField(i) {
  const x = field[i * 6],
    y = field[i * 6 + 1];
  const distance = Math.hypot(x - ship.x, y - ship.y);
  if (distance > 950) return;
  fronts(i);
  const near = ease((950 - distance) / 535);
  const tint = bodyTint(i);
  const spin = trip.well === i && trip.arc < 0 ? -1 : 1;
  c.save();
  c.translate(x, y);
  const ratio = field[i * 6 + 2] / 480;
  c.scale(ratio, ratio);
  c.globalAlpha = near * 0.54;
  c.setLineDash([2, 14]);
  c.lineDashOffset = -ship.time * 18 * spin;
  strokeCircle(0, 0, 435, tint, 2.4);
  c.setLineDash([]);
  for (let k = 0; k < 23; k++) {
    const r = 220 + ((k * 103) % 202);
    const a = k * 2.4 + spin * ship.time * 0.72 * Math.pow(290 / r, 1.5);
    const b = a - spin * (0.05 + (k % 5) * 0.064);
    c.globalAlpha = near * (0.12 + 0.12 * Math.cos(2.4 * ship.time + k));
    strokeCircle(0, 0, r, tint, 1.7, Math.min(a, b), Math.max(a, b));
    c.globalAlpha *= 2.9;
    gleam(r * Math.cos(a), r * Math.sin(a), 4 + (k % 6), tint);
  }
  c.restore();
}
function launchGuide(s) {
  const t = ship.time - cam.fireTime;
  if (t < 0.6) {
    c.save();
    c.globalAlpha = 0.85 * (1 - t / 0.6);
    strokeCircle(cam.fireX, cam.fireY, 65 + 430 * t, '#ffe4a0', 3);
    strokeCircle(cam.fireX, cam.fireY, 60 + 350 * t, '#fff3d4', 9 - 14 * t);
    c.restore();
  }
  drawForecast(s);
}
function drawCourier() {
  const { speed, shield, dash } = ship;
  const { x, y, scale } = shipProjection(ship.x, ship.y);
  const t = trip.localTime;
  const power = clamp(Math.max(dash * 6, trip.sling * 2.7)),
    throttle = 0.16 + 0.96 * clamp(speed / 510);
  const yaw = Math.round(cam.yaw);
  const size = (163 + 10 * power + 23 * (1 - ease(t))) * scale;
  const hover = (1 - clamp(speed / 455)) * 5 * Math.sin(t * 3);
  if (shield > 0 || trip.aurora > 0) {
    const glow = trip.aurora > 0;
    c.save();
    c.globalAlpha = glow ? 0.85 : 0.6 + 0.2 * Math.cos(t * 23);
    const color = glow ? '#ffe9a6' : '#8de9ff';
    halo(x, y, 115, color, 0.5);
    c.strokeStyle = color;
    c.lineWidth = 2;
    c.beginPath();
    c.arc(x, y, 87, 0, tau);
    c.stroke();
    if (glow)
      for (let k = 0; k < 8; k++)
        gleam(
          x + Math.cos(3 * t + (k * tau) / 8) * 88,
          y + Math.sin(3 * t + (k * tau) / 8) * 88,
          8,
          tones[k % 4],
        );
    c.restore();
  }
  c.save();
  c.translate(x, y + hover);
  if (yaw === 0 || yaw === 16) {
    if (yaw === 16) c.scale(-1, 1);
    if (!drawBank(size, cam.pitch, power, throttle))
      pippa(0, 0, size, 0.327 + cam.pitch + 0.027 * Math.sin(t * 2.7), power, t, throttle);
  } else {
    const pose = bundle.anchors[yaw];
    if (pose.mirror) c.scale(-1, 1);
    const k = Math.abs(yaw - 8) / 8;
    c.rotate(pose.roll + (cam.pitch - 0.07) * k);
    c.scale(size / 1000, size / 1000);
    c.translate(-493, -520);
    if (k > 0.3) {
      const dir = Math.atan2(pose.nose[1] - pose.engine[1], pose.nose[0] - pose.engine[0]);
      jet(...pose.engine, 144, 560 * k * throttle, dir, power);
      jet(...pose.near, 70, 480 * k * throttle, dir, power);
    }
    c.drawImage(turnArt[Math.min(yaw, 16 - yaw)], 0, 0, 1000, 1000);
    gleam(...pose.nose, 23, '#8effff');
  }
  c.restore();
}
function strokeCircle(x, y, r, color, width = 2, start = 0, end = tau) {
  c.beginPath();
  c.arc(x, y, r, start, end);
  c.strokeStyle = color;
  c.lineWidth = width;
  c.stroke();
}
function drawPool(x, y, t, k) {
  c.save();
  c.translate(x, y);
  if (trip.warp > 0) c.globalAlpha = 0.47;
  halo(0, 0, 132, '#b655ff', 0.68);
  c.fillStyle = '#160c42';
  c.beginPath();
  c.arc(0, 0, 66, 0, tau);
  c.fill();
  for (let i = 0; i < 10; i++) {
    const a = t * (1 + i * 0.11) + i * 2.44;
    const r = 73 - i * 6;
    strokeCircle(0, 0, r, i % 2 ? '#dd9bff' : '#937bff', 5, a, a + 3.1);
    gleam(Math.cos(a) * r, Math.sin(a) * r, 6, '#efccff');
  }
  strokeCircle(0, 0, 72, '#fedbff', 2);
  const dest = (k - 12 + 1) % 3;
  sprite([art.saturn, art.ember, art.whale][dest], 0, 0, [100, 54, 70][dest]);
  c.restore();
}
function drawWhale(x, y, t) {
  const a = t * 0.71,
    dx = Math.cos(a),
    dy = Math.cos(2 * a);
  c.save();
  c.translate(x, y);
  const col = got[2] ? '#ffeb9e' : '#ffbcfc';
  halo(0, 0, 185, '#d260f2', 0.52);
  c.setLineDash([6, 9]);
  c.lineDashOffset = -24 * t;
  strokeCircle(0, 0, 175, col, 1.8);
  c.setLineDash([]);
  if (trip.song > 0) strokeCircle(0, 0, 175, col, 7, -Math.PI / 2, -Math.PI / 2 + (tau * trip.song) / 3);
  for (let i = 0; i < 25; i++) {
    const u = (i * 0.217 + t * 0.62) % 1;
    c.globalAlpha = 1 - u;
    const r = 57 + 105 * u,
      ang = i * 1.8 + t;
    strokeCircle(Math.cos(ang) * r, Math.sin(ang) * r, 2 + u * 5, col, 1.4);
  }
  c.globalAlpha = 1;
  c.scale(dx < 0 ? -1 : 1, 1);
  c.rotate(0.31 * dy + 0.09 * Math.sin(t * 4));
  sprite(art.whale, 0, 0, 221);
  c.restore();
}
function drawToken(k, t, x, y) {
  const type = kind[k * 6 + 5],
    r = field[k * 6 + 2];
  if (type === 1) {
    const a = t * 3 + k;
    if (trip.echo > 0) {
      c.save();
      c.globalAlpha = ease(trip.echo * 4) * 0.85;
      strokeCircle(x, y, 31, '#ff8366', 3, a, a + 2.42);
      strokeCircle(x, y, 31, '#79efff', 3, a + Math.PI, a + Math.PI + 2.42);
      c.restore();
    }
    halo(x, y, 43, '#ffb62b', 0.5 + 0.15 * Math.sin(a));
    c.save();
    c.translate(x, y);
    c.rotate(0.19 * Math.sin(a));
    sprite(art.star, 0, 0, 50 + 5 * Math.sin(a));
    c.restore();
    if (Math.cos(a) > 0.6) gleam(x + 11, y - 11, 6);
  }
  if (type === 6) {
    halo(x, y, 106, '#43ebff', 0.62);
    strokeCircle(x, y, 66, '#056b9d', 13);
    strokeCircle(x, y, 66, '#40e6ff', 7);
    strokeCircle(x, y, 65, '#edffff', 2.6);
    for (let h = 0; h < 4; h++) {
      const a = t * 1.67 + (h * tau) / 4;
      gleam(x + Math.cos(a) * 66, y + Math.sin(a) * 66, 13, '#fff4be');
    }
  }
  if (type === 2 || type === 7) {
    c.save();
    c.translate(x, y);
    if (type === 7) {
      halo(0, 0, 115, '#ff5922', 0.92);
      c.setLineDash([15, 10]);
      c.lineDashOffset = -45 * t;
      strokeCircle(0, 0, 79 + 3 * Math.sin(5 * t), '#ffb053', 3);
      c.setLineDash([]);
      for (let j = 0; j < 12; j++) {
        const a = t + (j * tau) / 12;
        streak(Math.cos(a) * 65, Math.sin(a) * 65, 40, a + Math.PI, '#ff8841', 3);
      }
    }
    c.rotate(k * 3.1 + t * (k % 2 ? 0.39 : -0.46));
    sprite(art['rock' + (k % 3)], 0, 0, 2.38 * r);
    c.restore();
    if (type === 7) {
      c.save();
      c.translate(x, y);
      c.scale(1.3, 1.3);
      c.lineJoin = 'round';
      const bolt = new Path2D('M5 -20 L-13 3 H-2 L-5 20 L14 -5 H3 Z');
      c.strokeStyle = '#6b1a14';
      c.lineWidth = 6;
      c.stroke(bolt);
      c.fillStyle = '#fff5a9';
      c.fill(bolt);
      c.restore();
    }
  }
  if (type === 21) drawPollen(x, y, t);
  if (type === 16) drawCrystal(x, y, t, k);
  if (type === 9) drawPool(x, y, t, k);
  if (type === 8) drawWhale(x, y, t);
  if (type === 14) {
    const u = cam.stamp === 2 ? ease((cam.win - 0.75) / 0.65) : 0;
    c.save();
    c.translate(x, y);
    c.scale(ship.x < x ? -1 : 1, 1);
    c.rotate(0.17 * Math.sin(5 * t) + 0.18 * clamp((ship.y - y) / 150, -1, 1));
    halo(0, 0, 85, '#d58dff', 0.54);
    sprite(art.whale, 0, 0, 112 + u * 109);
    for (let z = 0; z < 4; z++) {
      const v = (t + z * 0.25) % 1;
      c.globalAlpha = 1 - v;
      gleam(-42 - v * 65, Math.cos(v * 10 + t * 3) * 13, 7, '#ffb4ed');
    }
    c.restore();
  }
}

// Compass markers track the nearest unfinished activity once you arrive.
function bearings(s) {
  const t = ship.time;
  const u = Math.max(U, Math.min(W / 770, H / 515)),
    tiny = portrait || W / H < 1.38;
  const top = portrait ? Math.max(0.26 * H, 166 * U) : 137 * U;
  const bottom = portrait
    ? Math.min((trip.ride >= 0 ? 0.69 : 0.74) * H, H - Math.max(175, 207 * U))
    : H - (coarse ? 200 : 180) * U;
  const marks = [];
  const choices = addressing()
    ? [postal.system === trip.system ? -4 : nextGate(postal.system)]
    : localTargets();
  if (guidingMail()) {
    choices.length = Math.min(choices.length, 2);
    choices.unshift(-3);
  }
  if (!addressing() && job.type && job.system === trip.system && tracked < 0) choices.unshift(-2);
  for (const i of choices) {
    const near = ship.sector === i;
    const letter = i === -3;
    const delivery = i === -4;
    const meeting = delivery && located(postal.focus);
    const task = i === -2;
    const id = delivery || letter || task ? -1 : waypoint(i);
    const dx = ((delivery ? postal.x : letter ? story.x : task ? markX() : field[id * 6]) - cam.x) * s,
      dy = ((delivery ? postal.y : letter ? story.y : task ? markY() : field[id * 6 + 1]) - cam.y) * s;
    // Keep an open corridor around the rocket on the short side of a phone.
    const banking = trip.well >= 0 || trip.sling > 0;
    const rim = tiny && banking ? 39 : tiny ? 65 : 85;
    const reach = Math.min(
      (W * 0.5 - rim * u) / Math.max(1, Math.abs(dx)),
      (dy < 0 ? H * 0.5 - top : bottom - H * 0.5) / Math.max(1, Math.abs(dy)),
    );
    // Never place a compass disc on top of a ring, cinder or whale.
    if (Math.abs(dx) < W / 2 - 12 * u && Math.abs(dy) < H / 2 - 12 * u) continue;
    const k = Math.min(1, reach);
    let x = W / 2 + k * dx,
      y = H / 2 + k * dy;
    for (const p of marks) {
      if (Math.abs(x - p.x) < 95 * u && Math.abs(y - p.y) < 75 * u) {
        if (Math.abs(dx) > Math.abs(dy)) y += (p.y > H / 2 ? -1 : 1) * 86 * u;
        else x += (p.x > W / 2 ? -1 : 1) * 100 * u;
      }
    }
    if (reach > 1) continue;
    x = clamp(x, Math.min(65, rim) * u, W - Math.min(65, rim) * u);
    y = clamp(y, top, bottom);
    if (
      banking &&
      Math.hypot(x - W / 2 - (ship.x - cam.x) * s, y - H / 2 - (ship.y - cam.y) * s) < 80 * s + 20 * u
    )
      continue;
    if (t - cam.exitTime < 2.6 && Math.abs(x - W / 2) < 185 * U && y < (portrait ? 0.35 : 0.32) * H) continue;
    if (trip.system === 3 && notesFor(3) & 4 && x < 205 * U && y > H - (portrait ? 317 : 255) * U) continue;
    if (marks.some((p) => Math.abs(p.x - x) < 88 * u && Math.abs(p.y - y) < 65 * u)) continue;
    marks.push({ x, y });
    const color = letter || addressing() ? '#ffde70' : task ? jobColors[job.type] : bodyTint(i),
      angle = Math.atan2(dy, dx);
    c.save();
    c.translate(x, y);
    c.scale(u, u);
    const compact =
      near || (tiny && banking) || (tracked < 0 && ship.sector >= 0 && ship.sector !== 3 && i !== 3);
    const r = compact ? 18 : 25;
    c.rotate(angle);
    const tip = r + 13 + Math.sin(4 * t) * 2;
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(tip + 6, 0);
    c.lineTo(tip - 4, -6);
    c.lineTo(tip - 4, 6);
    c.fill();
    c.rotate(-angle);
    c.fillStyle = '#061730f0';
    c.beginPath();
    c.arc(0, 0, r, 0, tau);
    c.fill();
    strokeCircle(0, 0, r, color, 1.7);
    if (meeting) drawRecipient(c, postal.focus, 0, 0, r * 0.86, t);
    else if (delivery) drawBodyIcon(c, postal.world, 0, 0, r * 0.83);
    else if (letter) drawDispatchArt(c, 6, 0, 0, r * 0.85, t);
    else if (task) jobBadge(c, 0, 0, r * 0.78);
    else drawBodyIcon(c, i, 0, 0, r * 0.8);
    if (!compact) {
      c.font = 'bold 14px Space';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.lineWidth = 4;
      c.strokeStyle = '#04142d';
      c.lineJoin = 'round';
      c.fillStyle = color;
      const by = dy > 0 ? -r - 14 : r + 15;
      const name = delivery
        ? meeting
          ? recipientName(postal.focus)
          : bodyName(postal.world)
        : letter
          ? 'Lost letter'
          : task
            ? jobLabel()
            : isHole(i) || isFirefly(i)
              ? 'To ' + systemName(gateTarget(i))
              : bodyName(i);
      c.strokeText(name, 0, by);
      c.fillText(name, 0, by);
    }
    c.restore();
  }
}
function drawGalaxy() {
  const scale = Math.min(H / 720, W / (portrait ? 825 : 1060)) * cam.zoom;
  galaxySky(scale);
  glimpses.weather();
  const t = ship.time;
  c.save();
  c.translate(W / 2, H / 2);
  c.scale(scale, scale);
  c.translate(-cam.x, -cam.y);
  if (shake > 0.12) c.translate(shake * Math.cos(t * 108), shake * Math.sin(t * 138));
  const bounds = Math.hypot(cam.x, cam.y);
  if (bounds > 2800 || cam.wide) {
    c.save();
    c.globalAlpha = clamp((bounds - 2900) / 2100);
    c.setLineDash([5, 12]);
    strokeCircle(0, 0, 5630, '#ffb16d', 2);
    strokeCircle(0, 0, 5650, '#ffbe7277', 6);
    c.restore();
  }
  solarScene(scale);
  drawLiftWake();
  if (t - cam.exitTime < 1) {
    const u = t - cam.exitTime;
    c.save();
    c.translate(field[cam.exit * 6], field[cam.exit * 6 + 1]);
    c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 60; i++) {
      const a = i * 2.4;
      const r = 105 + u * (780 + 1800 * dust[i][2]);
      c.globalAlpha = (1 - u) * (1 - u) * 0.82;
      streak(Math.cos(a) * r, Math.sin(a) * r, 320 * u + 82, a, i % 2 ? '#89ffff' : '#ffd590', 4);
    }
    c.globalAlpha = 0.66 * (1 - u) * (1 - u);
    strokeCircle(0, 0, 108 + u * 790, bodyTint(cam.exit), 8 - 6 * u);
    c.restore();
  }
  // The high and low belts (448+) only occupy chase space.
  for (let k = Math.min(chaseStart, trip.count) - 1; k >= 4; k--) {
    if (kind[k * 6 + 5] <= 0 || (k >= 15 && k <= 25)) continue;
    if (
      kind[k * 6 + 5] === 2 &&
      trip.well >= 0 &&
      distanceTo(k) < field[trip.well * 6 + 2] &&
      Math.hypot(field[k * 6] - field[trip.well * 6], field[k * 6 + 1] - field[trip.well * 6 + 1]) <
        field[trip.well * 6 + 2]
    )
      continue;
    const x = field[k * 6],
      y = field[k * 6 + 1];
    if (Math.abs(x - cam.x) > W / scale / 2 + 205 || Math.abs(y - cam.y) > H / scale / 2 + 205) continue;
    drawToken(k, t, x, y);
  }
  glimpses.paint();
  drawTrail();
  drawPuffs();
  drawTimeTrail();
  drawEffects();
  if (job.type) drawJob(scale);
  drawMailRoute(scale);
  launchGuide(scale);
  if (trip.system === 3 && notesFor(3) & 4) {
    c.save();
    c.rotate(Math.PI);
    halo(ship.x, ship.y, 138, '#c781ff', 0.74);
    c.globalAlpha = 0.66;
    drawCourier();
    c.restore();
  }
  drawDot(scale);
  drawCargo();
  if (scene === 'paid' && planting()) sendLetters();
  drawCourier();
  drawOverpass();
  if (cam.win > 0 && !(scene === 'paid' && planting())) {
    c.save();
    c.globalAlpha = clamp(cam.win * 3);
    c.translate(ship.x, ship.y - 105 - (1.4 - cam.win) * 41);
    c.rotate(-0.16);
    sprite(stampArt[cam.stamp], 0, 0, 74);
    c.restore();
  }
  c.restore();
  const shade = c.createLinearGradient(0, 0, 0, H);
  shade.addColorStop(0, '#030e27b3');
  shade.addColorStop(0.14, '#030e2700');
  shade.addColorStop(0.86, '#030e2700');
  shade.addColorStop(1, '#030e277d');
  c.fillStyle = shade;
  c.fillRect(0, 0, W, H);
  nearStars();
  systemLabels(scale);
  if (t - cam.exitTime > 1.45) bearings(scale);
  drawArrival();
  drawReceiver();
  if (scene === 'paid') paymentOverlay();
  if (trip.system === 3 && notesFor(3) & 4) drawEchoWindow();
  drawStick();
  drawFlightFlash();
}
function drawStick() {
  if (drag) {
    const r = stickRadius();
    c.save();
    c.globalAlpha = 0.6;
    strokeCircle(drag.x, drag.y, r, '#c9f8ff', 2);
    c.fillStyle = '#95ebff';
    c.beginPath();
    c.arc(drag.x + drag.dx * r, drag.y + drag.dy * r, r * 0.37, 0, tau);
    c.fill();
    c.restore();
  }
}
function drawFlightFlash() {
  if (free && cam.warp > 0) halo(W / 2, H / 2, W, cam.tunnel ? '#ffb96e' : '#efcfff', cam.warp);
  if (flash > 0.004) {
    c.fillStyle = 'rgba(255,77,39,' + flash + ')';
    c.fillRect(0, 0, W, H);
  }
}

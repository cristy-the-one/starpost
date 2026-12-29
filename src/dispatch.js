// The flight state and mission rules live in Blood. The board saves only
// completed jobs and career milestones.
const jobNames = [
  '',
  'Little Lost Drone',
  'Starlight Slalom',
  'Comet Catch',
  'Light the Beacon',
  'Glass Garden',
];
const jobColors = ['', '#6efcfa', '#ffde75', '#b9ceff', '#80ffbf', '#ffbef4'];
const career = {
  count: clamp(parseInt(storage('jobs')) || 0, 0, 999999),
  passed: Number(storage('patches')) & 31,
};
const grades = [
  [0, 'Trainee'],
  [1, 'Courier'],
  [3, 'Pathfinder'],
  [6, 'Star pilot'],
  [10, 'Postmaster'],
];
function grade() {
  let n = 0;
  while (n + 1 < grades.length && career.count >= grades[n + 1][0]) n++;
  return n;
}
const trailColors = ['#378dd7', '#23baed', '#a979ff', '#ff609c', '#ffbe3c'];
function destinationName(sys, id) {
  return sys ? exoNames[sys][otherBodies.indexOf(id)] : names[solBodies.indexOf(id)];
}
function offer(type) {
  const active = job.type === type && ship.state !== 2;
  const v = active ? job.variant : trip.seed + career.count + type * 3;
  const finale = type === 5 && story.step === 4;
  const sys = active
    ? job.system
    : finale
      ? 5
      : type === 5
        ? trip.system === 5
          ? 1
          : (trip.system + (v % 2 === 0 ? 1 : 4)) % 5
        : trip.system;
  const world = active
    ? job.world
    : finale
      ? 2
      : type === 5
        ? 18 + (v % 3)
        : [0, 1, 15][(v + (type === 4 ? 1 : 0)) % 3];
  const dest = destinationName(sys, world),
    sky = systemName(sys);
  const where = type === 1 || type === 4 || type === 5 ? sky + '   /   ' + dest : sky;
  const detail =
    type === story.step + 1
      ? chapterTask(type, dest)
      : [
          '',
          'A mail drone lost its way. Slow down in its circle until it follows you, then bring it to ' +
            dest +
            '.',
          'Fly through five hoops in order. The first starts the clock. Finish in under 10 seconds for 1,000 extra points.',
          'Dash through the ice comet to crack it open. Then scoop up all three drifting shards for the ice lab.',
          'Slingshot from ' +
            dest +
            ' to charge the lamp. Reach the beacon within 3.8 ship seconds. Another launch gives you a fresh charge.',
          'Carry a seedling through a black hole to ' +
            dest +
            '. Fly close to the moon to deliver. Avoid damage for 900 extra points.',
        ][type];
  return {
    type,
    title: finale ? 'The Letter Tree' : jobNames[type],
    location: where,
    world,
    sys,
    variant: v,
    detail,
    reward: engine.post_pay(type),
  };
}

function openJobs(keepFlying = false, beginChapter = false) {
  if (!free || !['win', 'play', 'paid'].includes(scene)) return;
  const finished = ship.state === 2 ? job.type : 0;
  const landing = ship.state === 1;
  resetInput();
  dialog = 'jobs';
  audioState();
  $('title').inert = $('tools').inert = $('hud').inert = true;
  const offers = [1, 2, 3, 4, 5].map(offer);
  const n = grade();
  const next = grades[n + 1];
  const accept = (type) => {
    if (dialog !== 'jobs') return;
    if (landing || finished || type !== job.type) {
      const o = offers[type - 1];
      engine.post_dispatch(pilot, chart, journey, type, o?.sys || 0, o?.world || 0, o?.variant || 0);
      sync();
      if (landing) {
        resetFlightCamera();
        cam.zoom = 0.61;
        cam.loops = trip.loops;
        cam.launches = trip.launches;
        cam.passes = trip.passes;
      }
      if (type) stopAddress();
      plotRoute(-1);
      if (rear.enabled && (landing || ship.speed < 40)) resetRear();
      ending = acc = msgTime = flash = shake = 0;
      particles.length = notices.length = 0;
      cam.found = cam.lapTime = cam.echoTime = -5;
      voyageHud = '';
      if (type) message(jobBrief(), 2.5);
      else if (landing) message('Home at last!   •   New jobs available', 3);
    }
    closeCard();
    applyScene('play');
    updateHUD();
    document.activeElement?.blur();
  };
  if (beginChapter && story.step < 5) {
    accept(story.step + 1);
    return;
  }
  if (keepFlying === true) {
    accept(0);
    return;
  }
  renderDispatchBoard({
    offers,
    finished,
    active: job.type,
    reward: job.pay,
    count: career.count,
    passed: career.passed,
    rank: grades[n][1],
    nextRank: next
      ? next[0] - career.count + ' more for ' + next[1] + '  •  New trail'
      : 'Golden trail unlocked',
    accept,
    resume: () => accept(finished || landing ? 0 : job.type),
  });
  $('shade').hidden = false;
  $('primary').focus({ preventScroll: true });
  if (!$('primary').matches(':focus-visible')) $('primary').blur();
}
function finishJob() {
  career.count++;
  career.passed |= 1 << (job.type - 1);
  storage('jobs', career.count);
  storage('patches', career.passed);
  record();
  resetInput();
  chime();
  fx(320, 1300, 0.9, 0.27, 'triangle');
  for (const color of ['#ffda67', '#fffeea', jobColors[job.type]]) burst(ship.x, ship.y, color, 25, 7, 360);
  ending = 0;
  applyScene('paid');
}
function jobProgress(previous) {
  if (!job.type || ship.state !== 0 || previous === job.stage) return;
  if (job.type === 5) {
    message('Glass cracked   •   Delivery still possible', 2);
    return;
  }
  if (job.type === 4 && !job.stage) {
    message('Charge faded   •   Slingshot again', 2);
    return;
  }
  burst(ship.x, ship.y, jobColors[job.type], 28, 6, 206);
  const dotRace = story.step === 1 && job.type === 2;
  if (dotRace) {
    const freq = 460 + job.stage * 146;
    fx(freq * 1.12, freq, 0.39, 0.27, 'triangle');
    fx(freq * 2, freq * 2.03, 0.22, 0.11);
  } else fx(520, 1150 + job.stage * 165, 0.3, 0.28);
  message(
    [
      '',
      'Drone in tow!',
      dotRace ? 'Dot   •   ' + job.stage + ' of 5 notes' : 'Gate ' + job.stage + '   •   Dash refilled',
      story.step >= 2
        ? job.stage === 1
          ? 'Dot   •   I see the pieces!'
          : 'Dot   •   Got one!'
        : job.stage === 1
          ? 'Collect the ice shards'
          : 'Shard collected',
      'Lamp charged!',
    ][job.type],
    1.15,
  );
}
const jobGate = () => nextGate(job.system);
const planting = () => job.type === 5 && job.system === 5 && job.world === 2;
const jobTitle = () => (planting() ? 'The Letter Tree' : jobNames[job.type]);
const markX = (i = job.target) => marks[2 * i],
  markY = (i = job.target) => marks[2 * i + 1];
const jobDistance = () => Math.hypot(markX() - ship.x, markY() - ship.y);
const jobWorld = () => destinationName(job.system, job.world);
function jobGoal() {
  if (planting()) {
    if (trip.system === 5)
      return jobDistance() < job.size
        ? 'Below 170 m/s   •   ' + Math.floor((100 * trip.progress) / 1.2) + '%'
        : 'Reach Lantern Post   •   ' + Math.round(jobDistance()) + ' m';
    if (trip.system === 1) return 'Follow Dot through the Firefly Gate';
  }
  if (trip.system !== job.system)
    return 'Dive into ' + bodyName(jobGate()) + ' for ' + systemName(gateTarget(jobGate()));
  const metres = '   •   ' + Math.round(jobDistance() / 10) * 10 + ' m';
  switch (job.type) {
    case 1:
      return job.stage
        ? 'Tow to ' + jobWorld() + metres
        : jobDistance() < job.size
          ? 'Stay below 170 m/s   •   ' + Math.floor((100 * job.timer) / 0.9) + '%'
          : 'Reach the drone' + metres;
    case 2:
      return job.stage
        ? 'Gate ' + (job.stage + 1) + ' / 5   •   ' + job.timer.toFixed(1) + ' s'
        : 'Cross gate 1 to start' + metres;
    case 3:
      return job.stage
        ? 'Ice shards   ' + bits(job.pieces) + ' / 3' + metres
        : 'Dash into the comet' + metres;
    case 4:
      if (!job.stage && trip.ride === job.world) return 'Launch toward the lighthouse';
      return job.stage
        ? 'Reach the beacon   •   ' + job.timer.toFixed(1) + ' s'
        : 'Slingshot from ' + jobWorld() + metres;
    case 5:
      return 'Deliver to ' + jobWorld() + metres;
  }
}
function jobBrief() {
  if (planting()) {
    if (trip.system === 5) return 'Slow beside the post to plant the seed';
    if (trip.system === 1) return 'Dot   •   I know this way!';
    return 'Carry the seedling to Lumen';
  }
  if (job.system !== trip.system)
    return job.type === 5 && !job.stage
      ? 'Keep the glass intact for +900'
      : 'Follow the gate marker to ' + systemName(job.system);
  return [
    '',
    job.stage ? 'Bring the drone inside the gold ring' : 'Coast beside the drone to link up',
    job.stage ? 'Follow the numbered hoops' : 'Under 10 s earns 1,000 extra points',
    job.stage
      ? 'Fly through each shard'
      : coarse
        ? 'Tap Star dash near the comet'
        : 'Press Space near the comet',
    job.stage
      ? 'Steer toward the beacon'
      : cam.ready
        ? 'Launch when the beacon glows'
        : coarse
          ? 'Tap Orbit near ' + jobWorld()
          : 'Press Shift near ' + jobWorld(),
    job.stage ? 'The seedling survived!' : 'No damage earns 900 extra points',
  ][job.type];
}
function markList() {
  switch (job.type) {
    case 2:
      return [0, 1, 2, 3, 4].slice(job.stage);
    case 3:
      if (job.stage) return [0, 1, 2].filter((i) => !(job.pieces & (1 << i)));
      break;
    case 4:
      return job.stage ? [1] : [0, 1];
  }
  return [job.target];
}
const jobLabel = () =>
  [
    '',
    job.stage ? jobWorld() : 'Drone',
    'Gate ' + (1 + job.stage),
    job.stage ? 'Shard' : 'Comet',
    job.stage ? 'Beacon' : jobWorld(),
    jobWorld(),
  ][job.type];
function jobBadge(g, x, y, r) {
  if ((job.type === 4 && !job.stage) || (job.type === 1 && job.stage) || job.type === 5)
    drawBodyIcon(g, job.world, x, y, r);
  else drawDispatchArt(g, job.type, x, y, r, ship.time, job.stage);
}
function dispatchChart(g, point) {
  const tone = jobColors[job.type];
  const points = markList().map((i) => ({ i, ...point(markX(i), markY(i)) }));
  g.save();
  g.strokeStyle = tone;
  g.lineWidth = 2;
  g.setLineDash([4, 4]);
  g.beginPath();
  const start = point(ship.x, ship.y);
  g.moveTo(start.x, start.y);
  for (const p of points) if (job.type === 2 || job.target === p.i) g.lineTo(p.x, p.y);
  g.stroke();
  g.setLineDash([]);
  for (const p of points) {
    const focus = p.i === job.target;
    g.beginPath();
    g.arc(p.x, p.y, focus ? 22 : 14, 0, tau);
    g.stroke();
    if (focus && job.type !== 2) jobBadge(g, p.x, p.y, 15);
    else drawDispatchArt(g, job.type, p.x, p.y, 11, ship.time, job.stage);
  }
  g.restore();
}
function drawJob(scale) {
  const t = ship.time;
  const type = job.type;
  const tint = jobColors[type];
  c.save();
  if (ship.state !== 2 && (type === 5 || (type === 1 && job.stage))) {
    const x = ship.x - 132 * trip.dx - 84 * trip.dy,
      y = ship.y - 132 * trip.dy + 84 * trip.dx + Math.sin(t * 5) * 8;
    c.lineWidth = 3;
    c.strokeStyle = tint + 'ac';
    c.setLineDash([6, 7]);
    c.beginPath();
    c.moveTo(ship.x, ship.y);
    c.lineTo(x, y);
    c.stroke();
    c.setLineDash([]);
    drawDispatchArt(c, type, x, y, 55, t, type === 1 ? 1 : 0);
  }
  if (trip.system !== job.system) {
    c.restore();
    return;
  }
  const points = markList();
  c.strokeStyle = tint;
  c.lineWidth = 2.3 / scale;
  c.lineCap = 'round';
  if (tracked < 0 && !addressing()) {
    c.setLineDash([2 / scale, 16 / scale]);
    c.lineDashOffset = (-t * 33) / scale;
    c.globalAlpha = 0.68;
    c.beginPath();
    c.moveTo(ship.x, ship.y);
    c.lineTo(markX(), markY());
    c.stroke();
    if (type === 2) {
      c.globalAlpha = 0.35;
      for (const i of points.slice(1)) {
        c.beginPath();
        c.moveTo(markX(i - 1), markY(i - 1));
        c.lineTo(markX(i), markY(i));
        c.stroke();
      }
    }
    c.globalAlpha = 1;
    c.setLineDash([]);
  }
  for (const i of points) {
    const x = markX(i),
      y = markY(i);
    if (Math.abs(cam.x - x) > W / scale / 2 + 310 || Math.abs(cam.y - y) > H / scale / 2 + 310) continue;
    c.save();
    c.translate(x, y);
    drawJobMark(i, scale);
    c.restore();
  }
  c.restore();
}
function drawJobMark(i, scale) {
  const t = ship.time,
    type = job.type,
    tint = jobColors[type],
    x = markX(i),
    y = markY(i),
    active = i === job.target;
  if (active && !planting() && !(type === 4 && !job.stage && trip.ride === job.world)) {
    const r = job.size;
    c.setLineDash([9, 12]);
    c.lineDashOffset = -t * 23;
    strokeCircle(0, 0, r, '#ffde72cc', 2.4 / scale);
    c.setLineDash([]);
    const progress =
      type === 1 && !job.stage ? job.timer / 0.9 : type === 4 && job.stage ? job.timer / 3.8 : 0;
    if (progress) strokeCircle(0, 0, r, tint, 6 / scale, -tau / 4, -tau / 4 + tau * progress);
  }
  if (type === 1 && !job.stage) drawDispatchArt(c, 1, 0, 0, 83, t);
  if (type === 2) {
    c.globalAlpha *= active ? 1 : 0.53;
    drawDispatchArt(c, 2, 0, 0, 163, t);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = 'bold 59px Space';
    c.fillStyle = '#ffecac';
    c.strokeStyle = '#061331';
    c.lineWidth = 9;
    c.strokeText(i + 1, 0, 0);
    c.fillText(i + 1, 0, 0);
  }
  if (type === 3) {
    if (!job.stage) c.rotate(Math.atan2(x, -y));
    drawDispatchArt(c, 3, 0, 0, job.stage ? 65 : 94, t, job.stage);
  }
  if (type === 4 && i === 1) {
    if (!job.stage && trip.well === job.world) {
      strokeCircle(0, 0, 166, '#8af9cf9c', (1.8 * U) / scale);
    }
    drawDispatchArt(c, 4, 0, 0, 114, t, job.stage);
  }
}
function paymentOverlay() {
  c.save();
  c.translate(W / 2, H * (planting() ? 0.19 : 0.31));
  c.scale(U, U);
  c.textAlign = 'center';
  c.font = 'bold 38px Space';
  c.lineJoin = 'round';
  c.strokeStyle = '#041430';
  c.lineWidth = 7;
  c.fillStyle = '#fff2ac';
  const text =
    (planting()
      ? 'Lantern Post is awake!'
      : job.type === 1 && logbook.newPage
        ? 'Dot joined the crew!'
        : 'Job complete!') +
    '   +' +
    job.pay;
  c.strokeText(text, 0, 0, (0.9 * W) / U);
  c.fillText(text, 0, 0, (0.9 * W) / U);
  c.restore();
}

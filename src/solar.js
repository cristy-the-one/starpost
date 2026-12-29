// The same indices identify gravity wells in Blood, the chart, and flight.
const solBodies = [0, 1, 2, 3, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25];
let systemIds = solBodies;
const destinations = [0, 1, 2, 15, 16, 17];
const names = [
  'Sapphire Rings',
  'Ember Drift',
  'Whale Song',
  'Home',
  'Verdant',
  'Glacier',
  'Marigold',
  'Pearl',
  'Cinder',
  'Clover',
  'Rime',
  'Plum',
  'Midnight',
  'Eclipse',
  'Sol',
];
const colors = [
  '#86f9ff',
  '#ff9965',
  '#ffbef7',
  '#ffe99b',
  '#8bffbd',
  '#b8ecff',
  '#ffce74',
  '#ffd4aa',
  '#ff9d86',
  '#b0ffcf',
  '#c2d7ff',
  '#f2aaff',
  '#b99bff',
  '#ffad69',
  '#ffde75',
];
const isFirefly = (id) => trip.system === 1 && id === 3 && story.step >= 4;
function bodyName(id) {
  if (isFirefly(id)) return 'Firefly Gate';
  if (trip.system && !isHole(id))
    return id === 25
      ? systemName(trip.system)
      : exoNames[trip.system][otherBodies.indexOf(id)] || 'Open space';
  return names[solBodies.indexOf(id)] || 'Open space';
}
function bodyTint(id) {
  if (isFirefly(id)) return '#ffdf75';
  if (trip.system && !isHole(id)) return systemColor(trip.system);
  return colors[solBodies.indexOf(id)] || '#ffefce';
}
const isMoon = (id) => id >= 18 && id <= 22;
const isHole = (id) => id === 23 || id === 24;
// Whale Song has a moving rendezvous inside its wider orbital path.
const waypoint = (id) => (!trip.system && id === 2 && kind[11 * 6 + 5] === 8 ? 11 : id);
const distanceTo = (id) => {
  const k = waypoint(id) * 6;
  return Math.hypot(ship.x - field[k], ship.y - field[k + 1]);
};
const surveyed = (id) => {
  if (isFirefly(id)) return !!(trip.seen & 32);
  if (trip.system && !isHole(id)) {
    if (id === 2) return !!(notesFor(trip.system) & 4);
    return !!(trip.once & (1 << id));
  }
  const spot = destinations.indexOf(id);
  if (spot >= 0) return !!(trip.seals & (1 << spot));
  if (isHole(id)) return !!(trip.visits & (1 << id));
  if (id === 3) return trip.delivered === 1;
  return !!(trip.once & (1 << id));
};
let tracked = -1;
function objective(id) {
  if (isFirefly(id)) return 'Follow Dot through the gate to Nightjar';
  if (isHole(id)) return 'Dive into the centre for ' + systemName(gateTarget(id));
  if (trip.system) return remoteObjective(id);
  if (surveyed(id) && destinations.includes(id)) return 'Stamp earned  ✓';
  if (id === 0) return 'Fly through the rings   ' + trip.rings + ' / 4';
  if (id === 1) return 'Smash the cores   ' + trip.cores + ' / 3';
  if (id === 2) return 'Stay in the glow   ' + trip.song.toFixed(1) + ' / 3 s';
  if (id === 3 && trip.delivered) return 'Letter delivered  ✓';
  if (id === 3 && job.type) return 'Finish your job before delivering';
  if (id === 3) return ship.stamps >= 3 ? 'Deliver the letter' : 'Find any three stamps';
  if (id === 15) return 'Complete one full orbit';
  if (id === 16) return 'Collect ice crystals   ' + trip.crystals + ' / 3';
  if (id === 17) return 'Launch a slingshot';
  if (isMoon(id)) return surveyed(id) ? 'Moon explored  ✓' : 'Loop the moon for Aurora';
  return surveyed(id) ? 'Solar orbit complete  ✓' : 'Loop the sun for bonus points';
}
function drawBodyIcon(g, id, x, y, r) {
  const t = ship.time || 0;
  if (isFirefly(id)) return drawFireflyGate(g, x, y, r * 0.82, t);
  if (trip.system && !isHole(id)) {
    if (id === 2) return drawEncounter(g, trip.system, x, y, r, t, surveyed(2));
    if (id === 25) return drawSystemIcon(g, trip.system, x, y, r);
    return drawExoplanet(g, trip.system, id, x, y, r, t);
  }
  if (id >= 23) return drawCosmos(g, id, x, y, id === 25 ? r * 0.83 : r * 0.49, t);
  if (id >= 15) return drawWorld(g, id, x, y, r, t);
  const a = [art.saturn, art.ember, art.whale, art.home][id];
  const w = r * [2.95, 2.1, 2.25, 2.2][id],
    h = (w * a.height) / a.width;
  g.drawImage(a, x - w / 2, y - h / 2, w, h);
}
function setView(wide) {
  cam.wide = wide;
  $('lens').setAttribute('aria-pressed', String(wide));
  $('lens').title = wide ? 'Close view (Z)' : 'Wide view (Z)';
  $('lens').ariaLabel = $('lens').title;
  $('lens')
    .querySelector('path')
    .setAttribute('d', wide ? 'M6 10h8m-4-4v8m5 1 6 6' : 'M6 10h8m1 5 6 6');
}
function drawCrystal(x, y, t, k) {
  c.save();
  c.translate(x, y);
  c.rotate(0.35 * Math.cos(2 * t + k));
  halo(0, 0, 96, '#69dbff', 0.79);
  strokeCircle(0, 0, 53, '#affaff90', 2);
  const pts = [
    [0, -40],
    [26, -4],
    [0, 41],
    [-26, -4],
  ];
  for (let i = 0; i < 4; i++) {
    c.fillStyle = ['#ffffff', '#a0f4ff', '#3da5ff', '#b3dcff'][i];
    c.beginPath();
    c.moveTo(...pts[i]);
    c.lineTo(...pts[(i + 1) % 4]);
    c.lineTo(6, 0);
    c.fill();
  }
  gleam(-3, -34, 13 + 6 * Math.cos(4 * t + k), '#faffff');
  c.restore();
}
function solarScene(s) {
  const t = ship.time;
  const wide = ease((0.66 - cam.zoom) / 0.38);
  const visible = (id, r = 500) =>
    Math.abs(field[id * 6] - cam.x) < W / s / 2 + r && Math.abs(field[id * 6 + 1] - cam.y) < H / s / 2 + r;
  // Paths show the moving planet and moon centres. Rings with drifting
  // lights are local gravity fields instead.
  c.save();
  c.lineWidth = 1 / s;
  for (const id of trip.system ? [0, 1, 15, 23, 18, 19, 20] : [3, 0, 15, 23, 18, 19, 20, 21, 22]) {
    const moon = isMoon(id);
    const parent = moon ? [0, 1, 15, 16, 17][id - 18] : 25;
    if (moon && !visible(parent, 810)) continue;
    const px = field[parent * 6],
      py = field[parent * 6 + 1];
    let radius = Math.hypot(field[id * 6] - px, field[id * 6 + 1] - py);
    c.globalAlpha = moon ? 0.18 + 0.23 * wide : 0.065 + 0.15 * wide;
    strokeCircle(px, py, radius, bodyTint(id), 1.1 / s);
  }
  c.restore();
  const to = addressing() ? postalTarget() : null;
  if (to ? Math.hypot(to.x - ship.x, to.y - ship.y) > 490 : tracked >= 0 && distanceTo(tracked) > 490) {
    const tx = to ? to.x : field[6 * waypoint(tracked)],
      ty = to ? to.y : field[6 * waypoint(tracked) + 1];
    c.save();
    c.globalAlpha = 0.55;
    c.lineCap = 'round';
    c.setLineDash([1 / s, 20 / s]);
    c.lineDashOffset = (-t * 35) / s;
    c.strokeStyle = to ? '#ffdd83' : bodyTint(tracked);
    c.lineWidth = 3.1 / s;
    c.beginPath();
    c.moveTo(ship.x, ship.y);
    c.lineTo(tx, ty);
    c.stroke();
    c.restore();
  }
  for (const id of systemIds) {
    if (!visible(id, 655)) continue;
    const x = field[6 * id],
      y = field[6 * id + 1];
    if (id !== 2 && id !== 3) gravityField(id);
    drawCelestial(id, x, y, t);
  }
  drawNeighbours(s);
}
function drawCelestial(id, x, y, t) {
  if (id === 2) {
    if (trip.system) drawVisitor(x, y, t);
    return;
  }
  if (isFirefly(id)) {
    drawFireflyGate(c, x, y, field[20], t);
    return;
  }
  if (id === 3) {
    // Home moves away as Pippa leaves the porch.
    c.save();
    c.globalAlpha *= ship.stamps >= 3 ? 1 : 0.62 * ease((distanceTo(3) - 70) / 320);
    halo(x, y, 300, '#ffd978', 0.35);
    sprite(art.home, x, y, ship.stamps >= 3 ? 314 : 210);
    gleam(x + 47, y - 26, 15 + 4 * Math.sin(t * 3));
    c.restore();
    return;
  }
  if (trip.system && !isHole(id)) {
    if (id === 25) drawStarCore(c, trip.system, x, y, 185, t);
    else drawExoplanet(c, trip.system, id, x, y, isMoon(id) ? 64 : 165, t);
    return;
  }
  if (id === 0) globe(art.saturn, x, y, 690, -0.14, '#5ff5ff', 0.84);
  if (id === 1) globe(art.ember, x, y, 392, 0.35, '#ff7352', 0.87);
  if (id >= 15 && id <= 22) drawWorld(c, id, x, y, [165, 155, 182, 62, 70, 65, 58, 66][id - 15], t);
  if (id >= 23) drawCosmos(c, id, x, y, id === 25 ? 185 : 96, t);
}
function systemLabels(s) {
  const wide = cam.zoom < 0.44;
  const used = [];
  for (const id of systemIds) {
    if (!wide && tracked !== id) continue;
    if (!trip.system && id === 2 && surveyed(id)) continue;
    if (id === 3 && ship.time < 3 && distanceTo(3) < 290) continue;
    const k = waypoint(id) * 6;
    const x = W / 2 + (field[k] - cam.x) * s;
    const y = H / 2 + (field[k + 1] - cam.y) * s + (isMoon(id) ? 95 : id === 2 ? 180 : 232) * s + U * 13;
    if (x < 62 * U || x > W - 62 * U || y < 103 * U || y > H - (portrait ? H * 0.24 : 113 * U)) continue;
    if (!wide && distanceTo(id) < 580) continue;
    if (used.some((p) => Math.abs(p.x - x) < 124 * U && Math.abs(p.y - y) < 27 * U)) continue;
    if (Math.hypot(x - W / 2 - (ship.x - cam.x) * s, y - H / 2 - (ship.y - cam.y) * s) < 69 * U) continue;
    used.push({ x, y });
    c.save();
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = 'bold ' + U * (isMoon(id) ? 13 : 16) + 'px Space';
    const name = bodyName(id) + (surveyed(id) ? ' ✓' : '');
    c.lineJoin = 'round';
    c.strokeStyle = '#04142df0';
    c.lineWidth = 5 * U;
    c.fillStyle = bodyTint(id);
    c.strokeText(name, x, y);
    c.fillText(name, x, y);
    c.restore();
  }
}

// The gate ring and the map use the same increasing order as Blood.
const systemName = (i) => ['Sol', 'Lumen', 'Cinderwake', 'Mirrorglass', 'Wildbloom', 'Nightjar'][i];
const systemColor = (i) => ['#ffda82', '#6fffee', '#ff9965', '#d6aeff', '#ffaad6', '#d6ff9a'][i];
const exoNames = [
  null,
  ['Tidegarden', 'Opaline', 'Coral Crown', 'Ripple', 'Foam', 'Barnacle', 'Sky manta'],
  ['Rift', 'Clockwork', 'Brimstone', 'Ash', 'Ratchet', 'Smoulder', 'Forge bell'],
  ['Prism', 'Gemini', 'Amethyst', 'Glint', 'Parallax', 'Facet', 'Looking glass'],
  ['Rosette', 'Canopy', 'Sunorchid', 'Petal', 'Acorn', 'Pip', 'Star cocoon'],
  ['Vesper', 'Bluebell', 'Honeycomb', 'Dusk', 'Chime', 'Nectar', 'Lantern Post'],
];
const discoveries = ['', 'Manta rider', 'Bell striker', 'Mirror pilot', 'Butterfly keeper', 'Letter tree'];
const systemPerks = [
  '',
  'Stars drift into reach',
  'Longer dashes',
  'Wake the mirror ship',
  '12 stars restore a heart',
  'Both black holes lead to Lumen',
];
const localPerk = () =>
  trip.system === 3 && notesFor(3) & 4 ? 'Mirror ship collecting stars' : systemPerks[trip.system];
const otherBodies = [0, 1, 15, 18, 19, 20, 2, 23, 24, 25];
const bits = (n) => n.toString(2).replaceAll('0', '').length;
const notesFor = (s) => (s ? (trip.finds >> (3 * (s - 1))) & 7 : 0);
// Nightjar is a spur off Lumen. The ordinary pair of black holes on
// the five-system ring keep their original destinations after discovery.
function gateTarget(id, from = trip.system) {
  if (id === 3 && from === 1 && story.step >= 4) return 5;
  if (!isHole(id)) return -1;
  if (from === 5) return 1;
  return (from + (id === 23 ? 1 : 4)) % 5;
}
function nextGate(target, from = trip.system) {
  if (
    !Number.isInteger(target) ||
    target < 0 ||
    target > 5 ||
    target === from ||
    (target === 5 && story.step < 4)
  )
    return -1;
  if (from === 5) return 23;
  if (target === 5 && from === 1) return 3;
  const ringTarget = target === 5 ? 1 : target;
  return (ringTarget - from + 5) % 5 <= 2 ? 23 : 24;
}
function jumpPath(target) {
  const hops = [];
  let from = trip.system;
  while (from !== target) {
    const gate = nextGate(target, from);
    if (gate < 0) return [];
    from = gateTarget(gate, from);
    hops.push(from);
  }
  return hops;
}
function drawSystemIcon(g, sys, x, y, r) {
  if (!sys) drawCosmos(g, 25, x, y, r * 0.84, ship.time);
  else drawStarCore(g, sys, x, y, r * 0.8, ship.time);
}
let route = -1;
function plotRoute(target) {
  tracked = nextGate(target);
  route = tracked < 0 ? -1 : target;
}
function changeSky() {
  systemIds = !trip.system ? solBodies : isFirefly(3) ? [...otherBodies, 3] : otherBodies;
  // Recalculate the shortest remaining route after every transit, even
  // when the pilot passed through the other gate.
  plotRoute(route);
}
function remoteObjective(id) {
  if (id === 2) {
    if (notesFor(trip.system) & 4) return discoveries[trip.system] + '  ✓';
    if (trip.system === 5 && story.step < 5 && !planting()) return 'Pick The Letter Tree on the job board';
    return [
      '',
      'Fly alongside   ' + trip.progress.toFixed(1) + ' / 2 s',
      'Dash through the bell',
      'Hover inside   ' + trip.progress.toFixed(1) + ' / 0.8 s',
      'Gather pollen   ' + trip.progress + ' / 3',
      'Under 170 m/s   •   ' + trip.progress.toFixed(1) + ' / 1.2 s',
    ][trip.system];
  }
  if (id === 25) return surveyed(id) ? 'Star loop complete  ✓' : localPerk();
  if (isMoon(id)) return surveyed(id) ? 'Moon explored  ✓' : 'Loop or slingshot off this moon';
  return surveyed(id) ? 'Orbit complete  ✓' : 'Loop this planet';
}
function localTargets() {
  if (tracked >= 0) return [tracked];
  if (job.type) return job.system !== trip.system ? [jobGate()] : [];
  if (!trip.system && ship.stamps >= 3 && !trip.delivered) return [3];
  const closest = (list) => list.slice().sort((a, b) => distanceTo(a) - distanceTo(b));
  if (!trip.system) {
    const stops = closest(destinations.filter((i) => !surveyed(i)));
    const gates = closest([23, 24]);
    return [...stops.slice(0, 2), ...gates.slice(0, portrait ? 1 : 2)];
  }
  const found = notesFor(trip.system);
  const choices = [];
  if (!(found & 4)) choices.push(2);
  if (!(found & 1)) choices.push(closest([0, 1, 15])[0]);
  if (!(found & 2)) choices.push(closest([18, 19, 20])[0]);
  const home = trip.system <= 2 ? 24 : 23;
  if ((ship.stamps >= 3 && !trip.delivered) || found === 7) choices.unshift(home);
  else choices.push(home);
  if (isFirefly(3)) choices.unshift(3);
  if (choices.length < 4) choices.push(47 - home);
  return choices;
}
function encounterFeedback() {
  const { event, x, y, source } = ship;
  const sys = trip.system;
  const tint = systemColor(sys);
  if (event === 17) {
    burst(field[6 * source], field[6 * source + 1], '#ffdc62', 25, 6, 185);
    chime();
    return;
  }
  if (event < 14 || event > 16) return;
  const first = bits(notesFor(sys)) === 1;
  if (first) {
    got[sys + 5] = true;
    cam.win = 1.5;
    cam.stamp = sys + 5;
  }
  if (tracked === source) tracked = -1;
  const title = event === 14 ? 'Planet loop' : event === 15 ? 'Moon flight' : discoveries[sys];
  cam.discovery = title + (first ? '   •   ' + systemName(sys) + ' stamp!' : '   ✦   +750');
  cam.mail = event === 16 && keepCard(sys);
  cam.found = ship.time;
  chime();
  fx(270, 1150, 0.8, 0.25, 'triangle');
  if (event === 16 && sys === 2) {
    for (const partial of [251, 503, 755, 1310]) fx(partial, partial * 0.995, 2.1, 62 / partial);
  }
  burst(x, y, tint, 42, 8, 325);
  burst(x, y, '#fff6b8', 26, 5, 170);
}
function drawArrival() {
  const age = ship.time - cam.exitTime;
  if (age >= 2.65 || age < 0) return;
  const sys = trip.system;
  c.save();
  c.translate(W / 2, H * (portrait ? 0.27 : 0.23));
  c.scale(U, U);
  c.globalAlpha = ease(age / 0.36) * ease((2.65 - age) / 0.7);
  const tint = systemColor(sys);
  const name = systemName(sys).toUpperCase();
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.shadowColor = '#02071f';
  c.shadowBlur = 9;
  c.fillStyle = tint;
  c.font = 'bold 14px Space';
  c.fillText('✧   ' + (cam.newSystem ? 'NEW SYSTEM' : 'RETURNING TO') + '   ✧', 0, -30);
  c.fillStyle = '#fffbdd';
  c.font = 'bold 42px Space';
  c.lineWidth = 5;
  c.strokeStyle = '#020b27a0';
  c.strokeText(name, 0, 6);
  c.fillText(name, 0, 6);
  c.restore();
}

// Pause freezes the physics, so the route, distances and orbits all refer
// to the same instant. The flight HUD follows the selected body on resume.
function paintChart(galaxy = false) {
  const copy = $('copy');
  copy.innerHTML = `
    <div id="chartScale" role="group" aria-label="Chart view">
      <button id="chartSystem"><svg><use href="#orbitIcon"/></svg><span></span></button>
      <button id="chartGalaxy"><svg viewBox="0 0 24 24"><path d="M4 13c-2-7 11-13 16-6 4 6-5 12-10 9-5-3 1-10 5-6 3 3-2 5-3 3M5 18c5 4 12 3 16-2"/></svg>Galaxy</button>
    </div>
    <canvas id="chart" width="1200" height="1200" role="img"
      aria-label="Orbital map. Select a destination on the map or in the list."></canvas>
    <section id="album" aria-label="Pippa’s postcards" hidden>
      <canvas id="mailArt" width="1120" height="540" role="img"></canvas>
      <div id="mailNote" aria-live="polite">
        <div id="mailText"></div>
        <span id="mailSign"></span>
      </div>
      <div id="mailPages">
        <button id="mailPrev" aria-label="Previous postcard">←</button>
        <span id="mailIndex"></span>
        <button id="mailNext" aria-label="Next postcard">→</button>
        <button id="mailBack">Back to map</button>
      </div>
    </section>
    <div id="chartList">
      <div id="chartGroups" role="group" aria-label="Destinations"></div>
      <div id="chartSummary" hidden><span id="visitedCount"></span><button id="openMail" aria-pressed="false"></button></div>
      <div id="chartStops"></div>
      <div id="chartSystems" hidden></div>
      <div id="chartRoute" aria-live="polite">
        <strong id="chartTarget"></strong>
        <button id="chartClear" type="button">Clear</button>
        <div id="chartTask"></div>
      </div>
    </div>`;
  const map = $('chart');
  const g = artContext(map);
  const here = trip.system;
  const systems = [0, 1, 2, 3, 4];
  if (story.step >= 4) systems.push(5);
  const visited = (id) => (trip.seen & (1 << id)) !== 0;
  const foundLetter = (id) => story.step >= 1 && (story.letters & (1 << id)) !== 0;
  const deliveredLetter = (id) => (postal.delivered & (1 << id)) !== 0;
  const findCount = (id) => bits(id === 0 ? trip.seals & 63 : notesFor(id));
  const stampText = job.type
    ? jobTitle()
    : trip.delivered
      ? ship.stamps + ' / ' + (systems.length + 5) + ' stamps'
      : ship.stamps >= 3
        ? ship.stamps + ' stamps  •  ' + (here ? 'To Sol' : 'Fly home')
        : ship.stamps + ' / 3 stamps';
  const groups = [
    { name: 'Worlds', ids: here ? [0, 1, 15, 2] : [0, 1, 2, 15, 16, 17] },
    { name: 'Moons', ids: here ? [18, 19, 20] : [18, 19, 20, 21, 22] },
    { name: 'Beyond', ids: here && !isFirefly(3) ? [25, 23, 24] : [3, 25, 23, 24] },
  ];
  const groupOf = (id) => groups.find((group) => group.ids.includes(id));
  // Mail guidance follows the current leg without setting a manual waypoint.
  // Once the clue is solved, the moving recipient replaces the landmark.
  function localStop() {
    if (!addressing()) return tracked;
    if (here !== postal.system) return nextGate(postal.system);
    return located(postal.focus) ? -1 : postal.world;
  }
  let shown = groupOf(localStop()) || groups[0];
  const stops = new Map();
  const systemStops = new Map();
  const distance = (id) => Math.round(distanceTo(id)).toLocaleString('en-US') + ' m';
  $('chartSystem').querySelector('span').textContent = systemName(here);
  $('chartSystem').onclick = () => switchView(false);
  $('chartGalaxy').onclick = () => switchView(true);
  const closeAlbum = album();
  function switchView(wide) {
    closeAlbum();
    galaxy = wide;
    $('chartGalaxy').setAttribute('aria-pressed', String(wide));
    $('chartSystem').setAttribute('aria-pressed', String(!wide));
    $('chartGroups').hidden = $('chartStops').hidden = wide;
    $('chartSystems').hidden = $('chartSummary').hidden = !wide;
    map.ariaLabel = wide
      ? 'Galaxy map. Select a system to plot a route.'
      : 'Orbital map. Select a destination to track in flight.';
    refresh();
  }
  function row(parent, id, interstellar) {
    const stop = document.createElement('button');
    stop.style.setProperty('--tint', (interstellar ? systemColor : bodyTint)(id));
    const icon = document.createElement('canvas');
    icon.width = icon.height = 96;
    (interstellar ? drawSystemIcon : drawBodyIcon)(artContext(icon), id, 48, 48, 32);
    const name = document.createElement('span');
    const info = document.createElement('span');
    if (interstellar) {
      name.textContent = systemName(id) + (here === id ? ' • Here' : visited(id) ? ' ✓' : '');
      info.textContent = findCount(id) + (id === 0 ? ' / 6 stamps' : ' / 3 finds');
      if (foundLetter(id)) {
        stop.title = 'Letter for ' + recipientName(id) + (deliveredLetter(id) ? ' delivered' : ' in bag');
        stop.setAttribute('aria-label', name.textContent + ', ' + info.textContent + ', ' + stop.title);
      }
      systemStops.set(id, stop);
    } else {
      name.textContent = bodyName(id) + (surveyed(id) ? ' ✓' : '');
      info.textContent = distance(id);
      stops.set(id, stop);
    }
    stop.append(icon, name, info);
    stop.onclick = () => select(id);
    parent.append(stop);
  }
  $('visitedCount').textContent = systems.filter(visited).length + ' / ' + systems.length + ' visited';
  for (const id of systems) row($('chartSystems'), id, true);
  for (const group of groups) {
    const tab = document.createElement('button');
    tab.textContent = group.name;
    group.tab = tab;
    tab.onclick = () => {
      shown = group;
      refresh();
    };
    $('chartGroups').append(tab);
    for (const id of group.ids) row($('chartStops'), id, false);
  }
  function select(id) {
    closeAlbum();
    if (galaxy && id === here) return switchView(false);
    if (addressing()) {
      // Following the highlighted path keeps the letter active. Clear or
      // a different destination frees the compass without losing the letter.
      if (id >= 0 && (galaxy ? jumpPath(postal.system).includes(id) : id === localStop())) {
        shown = groupOf(localStop()) || shown;
        return switchView(false);
      }
      stopAddress();
    }
    if (galaxy || id === -1) {
      plotRoute(id === route ? -1 : id);
    } else {
      route = -1;
      tracked = id === tracked ? -1 : id;
    }
    if (tracked !== -1) shown = groupOf(tracked);
    refresh();
    chime();
  }
  $('chartClear').onclick = () => select(-1);
  function refresh() {
    const mailing = addressing();
    const destination = mailing ? postal.system : route;
    const focus = localStop();
    for (const [id, stop] of systemStops) stop.setAttribute('aria-pressed', String(id === destination));
    for (const group of groups) {
      group.tab.setAttribute('aria-pressed', String(group === shown));
      for (const id of group.ids) {
        const stop = stops.get(id);
        stop.hidden = group !== shown;
        stop.setAttribute('aria-pressed', String(focus === id));
      }
    }
    let title, hint;
    if (mailing) {
      title = mailGoal();
      hint = mailHint();
    } else if (route >= 0) {
      const hops = jumpPath(route);
      title = systemName(route) + '  ·  ' + hops.length + (hops.length === 1 ? ' jump' : ' jumps');
      hint = isFirefly(tracked)
        ? 'Fly through the Firefly Gate in Lumen.'
        : 'Dive into ' + bodyName(tracked) + ' to reach ' + systemName(hops[0]) + '.';
    } else if (galaxy) {
      const signal = story.step === 4 && !visited(5);
      title = signal ? 'Dot found a signal!' : 'Choose a system';
      hint = signal ? 'Plot a route to Nightjar through Lumen.' : 'Select a star to plot a route.';
    } else if (tracked !== -1) {
      title = bodyName(tracked) + '  ·  ' + distance(tracked);
      hint = objective(tracked);
    } else {
      title = 'Choose a destination';
      hint = 'Select a stop or open Galaxy to plan a jump.';
      if (here) {
        const log = notesFor(here);
        title =
          log === 7
            ? 'System explored  ✓'
            : log === 0
              ? 'First discovery earns a stamp'
              : 'Explore ' + systemName(here);
        hint =
          log === 7
            ? 'Open Galaxy to choose your next system.'
            : [!(log & 1) && 'Planet loop', !(log & 2) && 'Moon flight', !(log & 4) && bodyName(2)]
                .filter(Boolean)
                .join('  ·  ');
      }
    }
    if (!mailing && job.type && !galaxy && tracked < 0) {
      title = jobTitle();
      hint = jobGoal();
    }
    $('chartClear').hidden = !mailing && (galaxy ? route === -1 : tracked === -1);
    $('chartClear').title = mailing ? 'Stop tracking and keep the letter' : 'Clear waypoint';
    $('chartTarget').textContent = title;
    $('chartTask').textContent = hint;
    labels.length = 0;
    if (galaxy) drawGalaxyMap(destination, mailing);
    else drawMap(focus, mailing);
  }

  // Use one logical coordinate system at any screen size. The canvas
  // and its hit regions scale together, even across device rotation.
  const scale = 271 / 5600;
  const point = (x, y) => ({ x: 300 + x * scale, y: 300 + y * scale });
  const pilot = point(ship.x, ship.y);
  const locations = systemIds.map((id) => ({
    id,
    ...point(field[waypoint(id) * 6], field[waypoint(id) * 6 + 1]),
    r: id >= 18 && id <= 22 ? 8 : id === 25 ? 19 : 15,
  }));
  const labels = [];
  const stars = systems.map((id) => {
    if (id === 5) return { id, x: 300, y: 272 };
    const a = (id * tau) / 5 - tau / 4;
    return { id, x: 300 + 218 * Math.cos(a), y: 280 + 205 * Math.sin(a) };
  });
  function hit(event) {
    const box = map.getBoundingClientRect();
    const x = ((event.clientX - box.left) * 600) / box.width;
    const y = ((event.clientY - box.top) * 600) / box.height;
    const label = labels.find((b) => x >= b.left && x <= b.right && y >= b.top && y <= b.bottom);
    if (label) return label.id;
    let best = -1,
      nearest = galaxy ? 51 : 27;
    for (const node of galaxy ? stars : locations) {
      const d = Math.hypot(node.x - x, node.y - y);
      if (d < nearest) {
        best = node.id;
        nearest = d;
      }
    }
    return best;
  }
  map.onclick = (event) => {
    const id = hit(event);
    if (id !== -1) select(id);
  };
  map.onpointermove = (event) => {
    const id = hit(event);
    map.style.cursor = id !== -1 ? 'pointer' : '';
    map.title =
      id === -1
        ? ''
        : galaxy
          ? [systemName(id), systemStops.get(id).title].filter(Boolean).join(' · ')
          : bodyName(id);
  };
  function circle(x, y, r, stroke, width = 1, fill = '') {
    g.beginPath();
    g.arc(x, y, r, 0, tau);
    if (fill) {
      g.fillStyle = fill;
      g.fill();
    }
    g.lineWidth = width;
    g.strokeStyle = stroke;
    g.stroke();
  }
  function drawGalaxyMap(destination, mailing) {
    g.setTransform(2, 0, 0, 2, 0, 0);
    g.drawImage(chartSky(), 0, 0, 600, 600);
    // Draw each lane once. A route can change direction or gate type
    // at Lumen, so the arrows follow individual legs of the trip.
    const path = [here, ...jumpPath(destination)];
    for (const a of stars) {
      const secret = a.id === 5;
      const b = stars[secret ? 1 : (a.id + 1) % 5];
      const direction = path.indexOf(b.id) - path.indexOf(a.id);
      const lit = path.includes(a.id) && path.includes(b.id) && Math.abs(direction) === 1;
      const mx = (a.x + b.x) / 2,
        my = (a.y + b.y) / 2;
      const bendX = secret ? 8 : (mx - 300) * 0.22,
        bendY = secret ? 30 : (my - 280) * 0.22;
      g.beginPath();
      g.moveTo(a.x, a.y);
      g.quadraticCurveTo(mx + bendX, my + bendY, b.x, b.y);
      g.lineWidth = lit ? 9 : 6;
      g.strokeStyle = '#010b25bb';
      g.stroke();
      g.lineWidth = lit ? 3.8 : 2;
      g.strokeStyle = lit ? '#ffd56c' : secret ? systemColor(5) : '#bad8f5cc';
      if (!lit) g.setLineDash([6, 6]);
      g.stroke();
      g.setLineDash([]);
      if (secret) drawFireflyGate(g, mx + bendX / 2, my + bendY / 2, 17, ship.time);
      if (lit) {
        g.save();
        const t = secret ? 0.5 + 0.18 * direction : 0.5;
        g.translate(mix(a.x, b.x, t) + 2 * t * (1 - t) * bendX, mix(a.y, b.y, t) + 2 * t * (1 - t) * bendY);
        g.rotate(
          Math.atan2(b.y - a.y + 2 * (1 - 2 * t) * bendY, b.x - a.x + 2 * (1 - 2 * t) * bendX) +
            (direction < 0 ? Math.PI : 0),
        );
        g.beginPath();
        g.moveTo(12, 0);
        g.lineTo(-8, -9);
        g.lineTo(-5, 0);
        g.lineTo(-8, 9);
        g.closePath();
        g.lineWidth = 2.2;
        g.strokeStyle = '#25192c';
        g.stroke();
        g.fillStyle = '#ffe08b';
        g.fill();
        g.restore();
      }
    }
    g.textBaseline = 'middle';
    g.textAlign = 'center';
    g.lineJoin = 'round';
    for (const { id, x, y } of stars) {
      const local = id === here,
        selected = id === destination;
      const tint = systemColor(id);
      const outline = selected ? '#ffdd83' : local ? '#fff4d2' : tint;
      if (!visited(id) && !selected) g.setLineDash([3, 5]);
      circle(x, y, 36, outline, selected || local ? 3 : 1.8, '#02122af0');
      g.setLineDash([]);
      if (selected) circle(x, y, 42, '#ffdd83', 1.8);
      g.save();
      drawSystemIcon(g, id, x, y, 27);
      g.restore();
      if (foundLetter(id)) {
        drawDispatchArt(g, 6, x + 31, y + 24, 23, ship.time);
        if (deliveredLetter(id)) {
          circle(x + 46, y + 31, 11, '#081b33', 2, '#71ffdc');
          g.beginPath();
          g.moveTo(x + 40, y + 31);
          g.lineTo(x + 44, y + 35);
          g.lineTo(x + 52, y + 27);
          g.lineWidth = 3;
          g.stroke();
        }
      }
      const addressed = mailing && selected;
      if (local || addressed) {
        const label = addressed ? (local ? 'YOU  ·  ' : 'To ') + recipientName(postal.focus) : 'YOU';
        g.font = 'bold 16px Space';
        const width = Math.max(68, g.measureText(label).width + 20);
        g.beginPath();
        g.roundRect(x - width / 2, y - 58, width, 24, 12);
        g.fillStyle = addressed ? '#ffdd83' : '#fff4d2';
        g.fill();
        g.fillStyle = '#061939';
        g.fillText(label, x, y - 45);
        labels.push({ id, left: x - width / 2, right: x + width / 2, top: y - 58, bottom: y - 34 });
      }
      const name = systemName(id);
      g.font = 'bold 23px Space';
      const width = g.measureText(name).width / 2 + 8;
      const labelX = clamp(x, width + 5, 595 - width);
      g.lineWidth = 8;
      g.strokeStyle = '#031329';
      g.strokeText(name, labelX, y + 59);
      g.fillStyle = selected ? '#ffdf91' : tint;
      g.fillText(name, labelX, y + 59);
      labels.push({ id, left: labelX - width, right: labelX + width, top: y + 37, bottom: y + 81 });
    }
    g.font = 'bold 18px Space';
    g.textAlign = 'left';
    g.fillStyle = '#ffefbd';
    g.fillText(stampText, 22, 568, story.step >= 1 ? 204 : 335);
    if (story.step >= 1) {
      g.textAlign = 'center';
      drawDispatchArt(g, 6, 257, 568, 20, ship.time);
      const found = systems.filter(foundLetter).length;
      const delivered = systems.filter(deliveredLetter).length;
      const count = delivered
        ? delivered + ' / ' + systems.length + ' delivered'
        : found + ' / ' + systems.length + ' letters';
      g.fillText(count, 336, 568, 112);
    }
    g.textAlign = 'right';
    g.fillText(bits(trip.finds) + ' / ' + 3 * (systems.length - 1) + ' discoveries', 578, 568);
  }
  function drawMap(focus, mailing) {
    g.setTransform(2, 0, 0, 2, 0, 0);
    const side = Math.min(art.sky.width, art.sky.height);
    g.drawImage(art.sky, (art.sky.width - side) / 2, 0, side, side, 0, 0, 600, 600);
    g.fillStyle = '#010d27a6';
    g.fillRect(0, 0, 600, 600);
    circle(300, 300, 271, '#ffdb896e', 1.5);
    for (let k = 0; k < 120; k++) {
      const a = (k * tau) / 120;
      const length = k % 10 === 0 ? 10 : k % 5 === 0 ? 6 : 3;
      g.beginPath();
      g.moveTo(300 + 277 * Math.cos(a), 300 + 277 * Math.sin(a));
      g.lineTo(300 + (277 + length) * Math.cos(a), 300 + (277 + length) * Math.sin(a));
      g.strokeStyle = k % 5 ? '#ffdb895e' : '#ffdb89ce';
      g.stroke();
    }
    const parents = [0, 1, 15, 16, 17];
    const obstacles = [...locations, { ...pilot, r: 11 }];
    const visible = new Set([focus, ...shown.ids]);
    for (const { id, x, y, r } of locations) {
      if (id === 25 || (here && id === 2)) continue;
      const pivot = locations.find((n) => n.id === (parents[id - 18] ?? 25));
      const dx = x - pivot.x,
        dy = y - pivot.y;
      const radius = Math.hypot(dx, dy);
      if (pivot.id !== 25) g.setLineDash([2, 4]);
      circle(pivot.x, pivot.y, radius, id === focus ? '#ffe28e99' : '#98cbfc51', 1.3);
      g.setLineDash([]);

      // The moons travel in both directions. Use velocity relative to the
      // parent so its own motion around the sun cannot reverse a chevron.
      if (!visible.has(id)) continue;
      const vx = field[6 * id + 3] - field[6 * pivot.id + 3];
      const vy = field[6 * id + 4] - field[6 * pivot.id + 4];
      const spin = Math.sign(dx * vy - dy * vx);
      const a = Math.atan2(dy, dx) + (spin * (r + 18)) / radius;
      const tip = { x: pivot.x + radius * Math.cos(a), y: pivot.y + radius * Math.sin(a), r: 5 };
      obstacles.push(tip);
      g.save();
      g.translate(tip.x, tip.y);
      g.rotate(a + (spin * tau) / 4);
      g.beginPath();
      g.moveTo(-5, -4);
      g.lineTo(1, 0);
      g.lineTo(-5, 4);
      g.lineWidth = 2.4;
      g.strokeStyle = id === focus ? '#ffe28e' : bodyTint(id);
      g.stroke();
      g.restore();
    }
    for (let id = 12; here === 0 && id <= 14; id++) {
      const gate = point(field[id * 6], field[id * 6 + 1]);
      obstacles.push({ ...gate, r: 6 });
      circle(gate.x, gate.y, 5, '#df9aff', 2.4, '#200c40');
    }
    const meeting = mailing && here === postal.system && located(postal.focus);
    const target = meeting
      ? { ...point(postal.x, postal.y), r: 18 }
      : locations.find((node) => node.id === focus);
    if (target) {
      g.beginPath();
      g.moveTo(pilot.x, pilot.y);
      g.lineTo(target.x, target.y);
      g.setLineDash([5, 6]);
      g.strokeStyle = '#ffdb79';
      g.lineWidth = 2.8;
      g.stroke();
      g.setLineDash([]);
      circle(target.x, target.y, target.r + 7, '#ffdf82', 2.8, '#ffc25238');
      obstacles.push({ ...target, r: target.r + 7 });
    }
    for (const { id, x, y, r } of locations) {
      g.save();
      g.globalAlpha = shown.ids.includes(id) || id === focus || id === 25 ? 1 : 0.72;
      drawBodyIcon(g, id, x, y, r);
      g.restore();
    }
    const pin = (x, y) => {
      circle(x, y, 10, '#05162e', 2.5, '#fff7e2');
      circle(x, y, 5.7, '#cf3210', 1, '#ff572a');
    };
    if (here === 3 && notesFor(3) & 4) {
      const echo = point(-ship.x, -ship.y);
      circle(echo.x, echo.y, 9, '#dbbbff', 2.4, '#7929bd');
      circle(echo.x, echo.y, 3, '#ffffff', 1, '#ffffff');
    }
    if (meeting) {
      g.save();
      drawRecipient(g, postal.focus, target.x, target.y, target.r, ship.time);
      g.restore();
      labels.push({
        id: -1,
        left: target.x - target.r,
        right: target.x + target.r,
        top: target.y - target.r,
        bottom: target.y + target.r,
      });
    }
    if (!mailing && job.type && job.system === here) dispatchChart(g, point);
    pin(pilot.x, pilot.y);
    pin(30, 31);
    g.textBaseline = 'middle';
    g.textAlign = 'left';
    g.font = 'bold 18px Space';
    g.fillStyle = '#fff2cd';
    g.fillText('You', 48, 32);
    g.fillText(stampText, 22, 568);
    g.textAlign = 'right';
    if (ship.time - trip.localTime > 0.05) {
      g.fillStyle = '#a5efff';
      g.font = 'bold 16px Space';
      g.fillText(
        'Ship ' + trip.localTime.toFixed(1) + ' s   •   Sol ' + ship.time.toFixed(1) + ' s',
        578,
        568,
      );
      g.font = 'bold 18px Space';
      g.fillStyle = '#fff2cd';
    }
    if (here === 0) {
      circle(570, 31, 6, '#df9aff', 2.8, '#200c40');
      g.fillStyle = '#fff2cd';
      g.fillText('Portal', 555, 32);
    } else g.fillText(findCount(here) + ' / 3 finds', 578, 32);

    // Keep place names outside other icons, including the moving pilot.
    // In a tight conjunction the roster remains available for every body.
    g.textAlign = 'center';
    g.lineJoin = 'round';
    for (const id of visible) {
      if (id === -1 && !meeting) continue;
      const { x, y, r } = id === -1 ? target : locations.find((n) => n.id === id);
      const name = id === -1 ? recipientName(postal.focus) : bodyName(id);
      const w = g.measureText(name).width / 2 + 5;
      const gap = r + (id === focus ? 22 : 15);
      for (const [dx, dy] of [
        [0, gap],
        [0, -gap],
        [w + r + 8, 0],
        [-w - r - 8, 0],
        [w * 0.7, gap],
        [-w * 0.7, gap],
      ]) {
        const cx = clamp(x + dx, w + 5, 595 - w),
          cy = y + dy;
        const left = cx - w,
          right = cx + w,
          top = cy - 13,
          bottom = cy + 13;
        if (
          top < 4 ||
          bottom > 596 ||
          (top < 50 && (left < 90 || right > 480)) ||
          (bottom > 550 && left < 35 + g.measureText(stampText).width)
        )
          continue;
        if (labels.some((b) => right > b.left && left < b.right && bottom > b.top && top < b.bottom))
          continue;
        if (
          obstacles.some(
            (n) => Math.hypot(n.x - clamp(n.x, left, right), n.y - clamp(n.y, top, bottom)) < n.r,
          )
        )
          continue;
        labels.push({ id, left, right, top, bottom });
        g.strokeStyle = '#04152c';
        g.lineWidth = 5;
        g.strokeText(name, cx, cy);
        g.fillStyle = id === focus ? '#ffe49a' : bodyTint(id);
        g.fillText(name, cx, cy);
        break;
      }
    }
  }
  switchView(galaxy);
}

// Draw a deep field once, independently of chart selection and game RNG.
// The luminous arms and their dust lanes share the same warped spiral.
let chartBackground;
function chartSky() {
  if (chartBackground) return chartBackground;
  const size = 800;
  const layer = document.createElement('canvas');
  layer.width = layer.height = size;
  const g = artContext(layer);
  let state = 536273;
  const randomUnit = () => (state = (state * 16807) % 2147483647) / 2147483647;
  const values = Float32Array.from({ length: 65536 }, randomUnit);
  const noise = (x, y) => {
    const i = Math.floor(x),
      j = Math.floor(y);
    const u = x - i,
      v = y - j;
    const p = (i + 256 * j) & 65535;
    return (
      (values[p] * (1 - u) + values[(p + 1) & 65535] * u) * (1 - v) +
      (values[(p + 256) & 65535] * (1 - u) + values[(p + 257) & 65535] * u) * v
    );
  };
  const pixels = g.createImageData(size, size);
  const rgba = pixels.data;
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      const i = (row * size + col) * 4;
      const u = (col - size / 2) / size,
        v = (row - size * 0.473) / size;
      const x = 1.72 * u - 1.02 * v,
        y = 1.5 * u + 2.48 * v;
      const r = Math.sqrt(x * x + y * y);
      const haze = noise(x * 6, y * 6) + 0.5 * noise(x * 15, y * 15) - 0.75;
      const dust = noise(x * 34, y * 34) + 0.65 * noise(x * 82, y * 82) + 0.45 * noise(x * 160, y * 160) - 1;
      const a = Math.atan2(y, x) - 2.1 * Math.log(1 + r * 6) + haze * 0.55 + dust * 0.19;
      const band = 0.5 + 0.5 * Math.cos(a * 2);
      const core = 410 * Math.exp(-r * 15) + 105 * Math.exp(-r * 5);
      const arm =
        (12 + 160 * band * band * band + 55 * Math.pow(0.5 + 0.5 * Math.cos(a * 4 + 1.5), 4)) *
        Math.exp(-1.85 * r * r) *
        Math.max(0, 0.85 + 0.8 * haze + dust);
      const scatter = randomUnit();
      const light = arm * (0.8 + 0.5 * scatter) + (scatter > 0.964 ? scatter * arm : 0);
      rgba[i] = 4 + core + light * (0.37 - haze * 0.3);
      rgba[i + 1] = 14 + core * 0.83 + light * (0.6 + haze * 0.42);
      rgba[i + 2] = 38 + core * 0.53 + light * 1.15;
      rgba[i + 3] = 255;
    }
  }
  g.putImageData(pixels, 0, 0);
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 2700; i++) {
    const x = randomUnit() * size,
      y = randomUnit() * size;
    const d = Math.pow(randomUnit(), 5);
    g.globalAlpha = 0.2 + d * 0.75;
    g.fillStyle = i % 4 ? '#bde7ff' : '#ffd19e';
    g.fillRect(x, y, 0.6 + 1.3 * d, 0.6 + 1.3 * d);
    if (d > 0.94) {
      g.globalAlpha = 0.45;
      g.fillRect(x + 0.6, y - 4, 1, 10);
      g.fillRect(x - 3, y + 0.5, 8, 1);
    }
  }
  chartBackground = layer;
  return layer;
}

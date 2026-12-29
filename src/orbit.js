// Shift and the touch control share one input. An early second tap queues
// a tangent launch. Space still allows a deliberately aimed burn.
function orbitCommand() {
  if (!free || dialog || scene !== 'play') return;
  engine.post_orbit(pilot, chart, journey);
  sync();
  if (trip.ride < 0) {
    cam.request = ship.time + 0.85;
    message('Move closer to a planet or moon', 1.2);
  } else {
    cam.request = 0;
    msgTime = 0;
    if (!trip.release) fx(360, 750, 0.24, 0.21);
  }
  orbitHUD();
}
function orbitHUD() {
  const on = trip.ride >= 0;
  const show = free && (on || (trip.rider >= 0 && (!trip.sling || trip.sling < 1.6)));
  const btn = $('rideAction');
  btn.hidden = !show;
  const name = on ? (trip.release ? 'Queued' : cam.ready ? 'Launch' : 'Queue launch') : 'Orbit';
  const alt = on ? 'Aim + fire' : cam.ready ? 'Slingshot' : 'Star dash';
  if ($('dashName').textContent !== alt) {
    $('dashName').textContent = alt;
    $('thrust').ariaLabel = alt;
  }
  if (show && $('rideName').textContent !== name) $('rideName').textContent = name;
  if (!show) return;
  btn.classList.toggle('caught', on);
  btn.classList.toggle('gold', on && cam.ready);
  const pct = on ? clamp(Math.abs(trip.arc) / (tau / 4)) : 0;
  btn.style.setProperty('--turn', 100 * pct + '%');
  btn.ariaLabel = on ? name + ' from ' + bodyName(trip.ride) : 'Ride orbit of ' + bodyName(trip.rider);
}
function orbitHint() {
  if (trip.ride >= 0) {
    if (trip.release) return 'Launch queued   •   Charging the turn';
    if (!cam.ready)
      return (
        'Riding ' +
        bodyName(trip.ride) +
        '   •   ' +
        Math.floor(100 * clamp(Math.abs(trip.arc) / (tau / 4))) +
        '%'
      );
    if (job.type === 4 && trip.system === job.system && trip.ride === job.world && !job.stage)
      return coarse ? 'Launch when the beacon glows' : 'Shift when the beacon glows';
    return coarse ? 'Tap Launch to follow the gold path' : 'Shift to launch   •   Steer + Space to aim';
  }
  if (trip.rider >= 0 && !cam.ready && !trip.sling && !isHole(trip.well))
    return (coarse ? 'Tap Orbit' : 'Shift') + ' to ride ' + bodyName(trip.rider);
  return '';
}
// Blood simulates 112 future ticks without affecting the actual course.
// Blue is an assisted capture. Gold is the natural release at this instant.
function plotForecast() {
  const ready = cam.ready;
  const riding = trip.ride >= 0;
  if (!ready && !riding && (trip.rider < 0 || trip.sling > 0 || isHole(trip.well))) return;
  const aligned = engine.post_forecast(pilot, chart, journey, forecast, ready);
  if (aligned) {
    if (ship.time - cam.signalTime > 0.45) fx(1060, 1450, 0.11, 0.14);
    cam.signalTime = ship.time;
  }
  return { aligned, tint: aligned ? '#ffffc2' : ready ? '#ffde69' : '#72faff' };
}
function drawForecast(s) {
  const path = plotForecast();
  if (!path) return;
  const { aligned, tint } = path;
  const ready = cam.ready,
    riding = trip.ride >= 0;
  if (aligned) {
    const x = markX(1),
      y = markY(1);
    halo(x, y, 295, '#ffe466', 0.67);
    strokeCircle(x, y, 166, '#fff6b8', (3 * U) / s);
    for (let i = 0; i < 4; i++) {
      const a = (i * tau) / 4 + ship.time;
      gleam(x + 166 * Math.cos(a), y + 166 * Math.sin(a), (12 * U) / s, '#fff9c1');
    }
  }
  c.save();
  c.lineCap = 'round';
  c.lineJoin = 'round';
  const u = clamp(U / s, 1, 3);
  let x = ship.x,
    y = ship.y;
  for (let i = 0; i < 16; i++) {
    const nx = predicted[2 * i],
      ny = predicted[2 * i + 1];
    const dist = Math.hypot(nx - ship.x, ny - ship.y);
    if (dist > 100) {
      c.globalAlpha = (ready || riding ? 1 : 0.72) * (1 - i * 0.035);
      c.beginPath();
      c.arc(nx, ny, 3.4 * u, 0, tau);
      c.strokeStyle = '#051c42a8';
      c.lineWidth = 2 * u;
      c.stroke();
      c.fillStyle = tint;
      c.fill();
      if (i === 4 || i === 10) {
        c.save();
        c.translate(nx, ny);
        c.rotate(Math.atan2(ny - y, nx - x));
        c.scale(u, u);
        c.beginPath();
        c.moveTo(-9, -7);
        c.lineTo(1, 0);
        c.lineTo(-9, 7);
        c.strokeStyle = '#08132bbc';
        c.lineWidth = 7;
        c.stroke();
        c.strokeStyle = tint;
        c.lineWidth = 3.8;
        c.stroke();
        c.restore();
      }
    }
    x = nx;
    y = ny;
  }
  if (riding && !ready) {
    const percent = clamp(Math.abs(trip.arc) / (tau / 4));
    c.globalAlpha = 0.85;
    strokeCircle(ship.x, ship.y, 102, '#061b36', 6 * u);
    if (percent > 0) strokeCircle(ship.x, ship.y, 102, tint, 3.3 * u, -tau / 4, -tau / 4 + tau * percent);
  }
  c.restore();
}

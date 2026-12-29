// Chase flight uses the same fixed-step simulation. In open space yaw
// steers the thrust vector. The scrolling course has a fixed forward axis.
const rearArt = [];
const rear = {
  enabled: storage('view') === 'chase',
  brakePointer: null,
  heading: 0,
  speed: 0,
  yaw: 0,
  turn: 0,
  bank: 0,
  pitch: 0,
  z: 0,
  wide: 0,
  from: 0,
  side: 0,
};
const angleDelta = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const braking = () => free && (keys.has('KeyB') || rear.brakePointer !== null);

function cameraLabel() {
  const button = $('camera');
  button.setAttribute('aria-pressed', String(rear.enabled));
  button.title = rear.enabled ? 'Switch to side view (V)' : 'Switch to chase view (V)';
  button.querySelector('span').textContent = rear.enabled ? 'Side view' : 'Chase view';
  document.body.classList.toggle('chase', rear.enabled);
  $('brake').hidden = !rear.enabled || !free;
  $('swoop').title = rear.enabled ? 'Swoop up (E) or down (Q)' : 'Swoop towards you (E) or away (Q)';
  $('launch').lastChild.textContent = rear.enabled ? 'Chase flight' : 'Free flight';
}
function resetRear() {
  let heading = 0;
  if (free) {
    if (ship.speed > 40) heading = Math.atan2(ship.vy, ship.vx);
    else {
      const follow = chaseDestination();
      const id = follow?.id ?? 0;
      const k = waypoint(id) * 6;
      const lead = !isHole(id) && id !== 2 && id !== 3 ? 2 : 0;
      const x = follow && follow.id == null ? follow.x : field[k] + lead * field[k + 3];
      const y = follow && follow.id == null ? follow.y : field[k + 1] + lead * field[k + 4];
      heading = Math.atan2(y - ship.y, x - ship.x);
    }
  }
  Object.assign(rear, {
    heading,
    yaw: heading,
    turn: 0,
    bank: 0,
    pitch: 0,
    speed: ship.speed,
    side: 0,
    z: ship.z,
    from: ship.time,
    wide: +(free && cam.wide),
    brakePointer: null,
  });
  cameraLabel();
}
const sideHint = () => (coarse ? 'Side view   •   Drag to steer' : 'Side view   •   WASD or arrows to steer');
function switchCamera() {
  if (dialog || !['title', 'play'].includes(scene)) return;
  rear.enabled = !rear.enabled;
  storage('view', rear.enabled ? 'chase' : 'side');
  if (scene === 'play') {
    drag = null;
    cam.held = null;
    keys.delete('KeyB');
    if (rear.enabled) {
      if (msg === sideHint()) msgTime = 0;
      resetRear();
    } else {
      rear.brakePointer = null;
      message(sideHint(), 2);
    }
  }
  cameraLabel();
  repaint = true;
  unlock();
  fx(440, rear.enabled ? 920 : 290, 0.19, 0.16);
}
function bindCamera() {
  cameraLabel();
  $('camera').onclick = () => {
    switchCamera();
    $('camera').blur();
  };
  const brake = $('brake');
  brake.addEventListener('pointerdown', (e) => {
    if (dialog || !rear.enabled || !free) return;
    e.preventDefault();
    brake.setPointerCapture(e.pointerId);
    rear.brakePointer = e.pointerId;
  });
  const release = (e) => {
    if (e.pointerId === rear.brakePointer) rear.brakePointer = null;
  };
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture'])
    brake.addEventListener(name, release);
}
function rearInput(horizontal) {
  const turn = clamp(horizontal, -1, 1);
  rear.turn = mix(rear.turn, turn, turn === 0 ? 0.146 : 0.087);
  if (!free) return [0, turn * 0.79];
  const orbiting = trip.ride >= 0 || (trip.sling > 0 && Math.abs(turn) < 0.03);
  if (orbiting && ship.speed > 40) rear.heading = Math.atan2(ship.vy, ship.vx);
  if (trip.ride >= 0) {
    // Shift launches on the tangent. An aimed burn can fan out from it.
    if (!queued && trip.release !== 2) return [0, 0];
    const aim = rear.heading + turn * 1.12;
    return [Math.cos(aim), Math.sin(aim)];
  }
  const rate = ship.speed > 650 ? 1.57 : braking() ? 2.45 : 1.88;
  rear.heading += (rear.turn * rate) / 120;
  if (braking() && !queued) {
    engine.post_brake(pilot, journey);
    return [0, 0];
  }
  const cruise = 0.84;
  return [Math.cos(rear.heading) * cruise, Math.sin(rear.heading) * cruise];
}
function rearStep() {
  const jump = free && (ship.event === 9 || ship.event === 11);
  const orbiting = free && trip.ride >= 0;
  const course = free ? Math.atan2(ship.vy, ship.vx) : 0;
  if (jump) {
    rear.heading = rear.yaw = ship.speed > 15 ? course : Math.atan2(-ship.y, -ship.x);
    rear.bank = rear.turn = 0;
  }
  // Follow the physical deflection off an atmosphere, including on an
  // unassisted pass. Otherwise the nose can end up pointing into a planet.
  if (free && !braking() && ship.speed > 85 && (trip.well >= 0 || Math.hypot(ship.x, ship.y) > 5540)) {
    rear.heading +=
      angleDelta(course, rear.heading) * (orbiting ? 1 : 0.065 * (1 - 0.82 * Math.abs(rear.turn)));
  }
  const bank = free ? clamp(angleDelta(rear.heading, course) * 1.8, -1, 1) : clamp(ship.vy / 340, -1, 1);
  rear.bank = mix(rear.bank, clamp(0.65 * rear.turn + 0.35 * bank, -1, 1), 0.093);
  const glance = orbiting ? clamp(trip.arc, -1, 1) * 0.43 : 0;
  rear.yaw += angleDelta(rear.heading + glance, rear.yaw) * 0.106;
  rear.side = mix(rear.side, free ? 0 : ship.vy / 350, 0.045);
  rear.z = mix(rear.z, ship.z, 0.046);
  rear.pitch = mix(rear.pitch, clamp(ship.climb / 540, -1, 1), 0.053);
  rear.speed = mix(rear.speed, ship.speed, 0.043);
  rear.wide = mix(rear.wide, +(free && cam.wide), 0.051);
}
function rearHud() {
  $('brake').hidden = !free || trip.ride >= 0;
  $('brake').classList.toggle('active', braking());
  let hint = null;
  const early = ship.time - rear.from < 5.7;
  if (early)
    hint = coarse
      ? 'Drag to turn, climb or dive   •   Hold Heart pop'
      : 'A/D turn   •   W/S climb or dive   •   X shoot';
  if (free && (job.type || addressing() || trip.ride >= 0 || trip.sling > 0 || trip.rider >= 0)) hint = null;
  if (
    free &&
    trip.ride < 0 &&
    ((job.type === 1 && !job.stage && jobDistance() < 325 && trip.system === job.system) ||
      (trip.system === 3 && distanceTo(2) < 515) ||
      (planting() && trip.system === 5 && jobDistance() < 530))
  ) {
    hint = coarse ? 'Hold Brake to hover' : 'Hold B to brake and hover';
  }
  if (free && braking() && trip.ride < 0) hint = coarse ? 'Release Brake to cruise' : 'Release B to cruise';
  if (
    free &&
    !braking() &&
    !trip.sling &&
    !isHole(trip.well) &&
    trip.ride < 0 &&
    trip.rider < 0 &&
    !job.type &&
    !addressing() &&
    !early &&
    ship.time % 16 < 4
  )
    hint = coarse ? 'Hold Brake to slow down' : 'Hold B to brake   •   V for side view';
  if (
    rockWarning() &&
    !braking() &&
    (!free || (!isHole(trip.well) && trip.ride < 0 && !trip.sling && !cam.ready))
  )
    hint = coarse ? 'Climb, dive or hold Heart pop' : 'W/S to weave   •   Hold X for hearts';
  if ((ship.time >= msgTime || braking()) && hint !== null) $('hint').textContent = hint;
}

function chaseCamera() {
  const boost = clamp(Math.max(ship.dash * 3, free ? trip.sling * 2 : 0));
  const move = lowMotion ? 0 : 1;
  const yaw = rear.yaw;
  const pitch = -0.145 + rear.pitch * 0.105 * move - rear.wide * 0.055;
  const roll = -0.074 * rear.bank * move;
  const scale = 1 - rear.wide * 0.22;
  const f = Math.min(H * 1.14, W * (portrait ? 0.93 : 0.83)) * (1 - 0.085 * boost * move) * scale;
  const distance = (portrait ? 414 : 463) + rear.wide * 192 + Math.abs(rear.z) * 0.46;
  const high = distance * (portrait ? 0.46 : 0.34) + rear.wide * 54;
  const x = ship.x + ship.scroll,
    y = ship.y;
  const cs = Math.cos(yaw),
    sn = Math.sin(yaw),
    cp = Math.cos(pitch),
    sp = Math.sin(pitch);
  const cr = Math.cos(roll),
    sr = Math.sin(roll);
  const side = rear.bank * 34 - rear.side * 39;
  const cx = W * 0.5,
    cy = H * (portrait ? 0.526 : 0.485);
  const view = {
    x: x - cs * distance - sn * side,
    y: y - sn * distance + cs * side,
    z: high + rear.z * 0.84,
    cx,
    cy,
    yaw,
    pitch,
    roll,
    focal: f,
    cs,
    sn,
    sys: free ? trip.system : 0,
    t: ship.time,
    speed: ship.speed,
    boost,
  };
  // World axes are the same as the map. Project points in camera space,
  // then roll the image plane. The painter uses view-space depth for occlusion.
  view.point = (wx, wy, wz = 0) => {
    const dx = wx - view.x,
      dy = wy - view.y,
      dz = wz - view.z;
    const ahead = dx * cs + dy * sn,
      right = dy * cs - dx * sn;
    const depth = ahead * cp + dz * sp;
    const down = ahead * sp - dz * cp;
    const s = f / Math.max(1, depth);
    return { x: cx + s * (right * cr - down * sr), y: view.cy + s * (right * sr + down * cr), s, depth };
  };
  // Keep the ears and the engines in frame through a full dive, including
  // a manual descent combined with a swoop. Shift the whole frustum.
  view.ship = view.point(x, y, ship.z);
  // On squarer tablets the two rows of touch actions reach higher.
  const tablet = portrait ? clamp((W / H - 0.5) / 0.17) : 0;
  const ideal = H * ((portrait ? 0.64 : 0.68) - 0.064 * rear.wide - 0.087 * tablet);
  const slack = H * (view.ship.y > ideal ? 0.064 : 0.115);
  const anchor = ideal + slack * Math.tanh((view.ship.y - ideal) / slack);
  view.cy += anchor - view.ship.y;
  view.ship.y = anchor;
  return view;
}

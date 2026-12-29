const coarse = matchMedia('(pointer:coarse)').matches;
const got = Array(11).fill(false);
let active = false,
  acc = 0,
  last = 0,
  repaint = true;
function applyScene(next) {
  scene = next;
  document.body.dataset.scene = scene;
  $('title').hidden = $('record').hidden = scene !== 'title';
  $('hud').hidden = $('stop').hidden = scene !== 'play';
  $('tools').hidden = scene !== 'title' && scene !== 'play';
  audioState();
}
function resetInput() {
  drag = null;
  keys.clear();
  resetActionInput();
  rear.brakePointer = null;
  queued = false;
}
function closeCard() {
  dialog = '';
  $('shade').hidden = true;
  $('title').inert = $('tools').inert = $('hud').inert = false;
  resetInput();
  last = performance.now();
  audioState();
}
function home() {
  closeCard();
  applyScene('title');
  free = true;
  best = Number(storage(recordKey())) || 0;
  music.currentTime = 0;
  winkAt = -10;
  $('best').textContent = digits(best);
  paintStoryButton();
}
function launch(open = true) {
  free = open;
  best = Number(storage(recordKey())) || 0;
  document.body.dataset.mode = free ? 'open' : 'classic';
  music.loop = free;
  unlock();
  closeCard();
  whoosh();
  if (free) {
    const seed = storage('launched') ? 1 + Math.floor(Math.random() * 945) : 0;
    storage('launched', 'yes');
    engine.post_explore(pilot, chart, journey, seed);
    engine.post_story(pilot, journey, logbook.earned, logbook.found);
    restoreMail();
  } else engine.post_reset(pilot, chart);
  sync();
  resetFlightCamera();
  touchSide = 1;
  clearPuffs();
  glimpses.reset();
  resetDot();
  logbook.newPage = false;
  logbook.newMail = -1;
  hudState = '';
  msgTime = flash = shake = ending = acc = offset = 0;
  particles.length = notices.length = 0;
  got.fill(false);
  stampArt[2] = makeStamp(2, free);
  layoutStamps();
  music.currentTime = 0;
  applyScene('play');
  resetRear();
  updateHUD();
  document.activeElement?.blur();
}
function record() {
  if (ship.score > best) {
    best = ship.score;
    storage(recordKey(), best);
    return true;
  }
  return false;
}
function showCard(type, isBest = false, galaxy = false) {
  resetInput();
  dialog = type;
  audioState();
  $('title').inert = $('tools').inert = $('hud').inert = true;
  const help = type === 'help',
    pause = type === 'pause',
    win = type === 'win';
  $('heading').textContent = help
    ? 'How to play'
    : pause
      ? 'Flight paused'
      : win
        ? 'Letter delivered!'
        : 'Try another flight?';
  const copy = $('copy');
  const controls = rear.enabled
    ? coarse
      ? 'Drag to turn, climb or dive.'
      : 'A/D turn. W/S climb or dive.'
    : coarse
      ? 'Drag anywhere to steer.'
      : 'Steer with the arrow keys, WASD, or drag.';
  const dash = coarse ? 'Tap Star dash' : 'Press Space';
  const stats =
    '<div class="summary">' +
    digits(ship.score) +
    '</div><div class="subtitle">' +
    (isBest ? 'New best score' : 'Flight score') +
    '</div><div class="stats"><span>' +
    ship.stars +
    ' stars</span><span>' +
    ship.stamps +
    (free ? ' / ' + stampCount() + ' stamps</span><span>' : ' / 3 stamps</span><span>') +
    ship.smashed +
    ' smashed</span></div>';
  if (help || (free && pause)) {
    $('heading').textContent = help ? (rear.enabled ? 'Chase flight' : 'Free flight') : 'Star chart';
    if (help) {
      const navigate = coarse
        ? 'Tap the planet, then Galaxy to plot a route. Tap the lens to zoom.'
        : 'Press G for the galaxy map, C for local stops and Z to zoom out.';
      copy.innerHTML =
        '<p>' +
        controls +
        ' ' +
        dash +
        ' for speed. Collect three stamps for Home or ' +
        (coarse ? 'tap the envelope' : 'press J') +
        ' for jobs.</p>';
      for (const [id, title, description] of [
        [15, 'Five star systems', navigate],
        [
          20,
          'Moons & planets',
          (coarse ? 'Tap Orbit to catch a world. Tap Launch' : 'Shift catches a world. Press Shift again') +
            ' to launch along the gold path. Tap early to queue it.',
        ],
        [23, 'Twin black holes', 'Time slows near the rim. Dive through to a new system and earn a stamp.'],
      ]) {
        const row = document.createElement('div'),
          icon = token(130);
        row.className = 'row objective';
        drawBodyIcon(artContext(icon), id, 65, 65, 46);
        row.innerHTML = '<span><b>' + title + '</b>' + description + '</span>';
        row.prepend(icon);
        copy.append(row);
      }
      copy.insertAdjacentHTML(
        'beforeend',
        '<small>' +
          (coarse
            ? 'Tap the camera to switch views. In chase view, hold Brake to slow down. Hold Heart pop to clear rocks.'
            : 'V switches views. In chase view, B brakes. Hold X for hearts. E or Q to swoop.') +
          '</small>',
      );
    } else paintChart(galaxy);
  } else if (pause) {
    copy.innerHTML =
      '<p>' +
      scenes[ship.sector] +
      ' &nbsp; • &nbsp; ' +
      Math.floor((100 * ship.scroll) / trackLength) +
      '% of the way home</p><div>' +
      controls +
      '<br>' +
      dash +
      ' to dash through asteroids.<br>' +
      (coarse
        ? 'Hold Heart pop to clear rocks or tap Swoop to dodge.'
        : 'Hold X to shoot hearts. E or Q to swoop.') +
      '</div>';
  } else {
    copy.innerHTML =
      (win
        ? '<div class="letter">Dear Mum,<br>All those stars, and I could still pick out our porch light.<br>See you soon! &nbsp; ♥ Pippa</div>'
        : '<p>' +
          (free
            ? 'Pippa picked up ' + ship.stamps + ' of ' + stampCount() + ' stamps.'
            : 'Pippa made it ' + Math.floor((100 * ship.scroll) / trackLength) + '% of the way home.') +
          '<br>' +
          dash +
          ' to dash through asteroids.</p>') +
      stats +
      (free
        ? '<small>' +
          elapsed(trip.localTime) +
          ' aboard' +
          ' &nbsp; • &nbsp; ' +
          shipInfo() +
          '<br>' +
          bits(trip.seen) +
          ' / ' +
          skyCount() +
          ' systems   •   ' +
          bits(trip.finds) +
          ' / ' +
          (skyCount() - 1) * 3 +
          ' discoveries' +
          (trip.passes || ship.time - trip.localTime > 0.1
            ? '<br>' +
              trip.passes +
              ' Doppler ' +
              (trip.passes === 1 ? 'pass' : 'passes') +
              '   •   ' +
              Math.max(0, ship.time - trip.localTime).toFixed(1) +
              ' s saved'
            : '') +
          '</small>'
        : '');
  }
  $('primary').textContent = help
    ? rear.enabled
      ? 'Chase flight'
      : 'Free flight'
    : pause
      ? 'Resume'
      : 'Fly again';
  $('secondary').textContent = help ? 'Back' : 'Main menu';
  $('primary').onclick = pause ? closeCard : () => launch(free);
  $('exit').onclick = $('secondary').onclick = help ? closeCard : home;
  $('exit').hidden = !(pause || help);
  if (pause) $('exit').onclick = closeCard;
  if (win && free) {
    $('primary').textContent = 'Choose next job';
    $('primary').onclick = openJobs;
    $('secondary').textContent = 'Keep flying';
    $('secondary').onclick = () => openJobs(true);
  }
  $('shade').hidden = false;
  $('primary').focus({ preventScroll: true });
  if (document.activeElement.matches(':focus-visible') === false) $('primary').blur();
}

function pause() {
  if (dialog === 'pause') closeCard();
  else if (scene === 'play' && !dialog) showCard('pause');
}
function fullscreen() {
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  else document.documentElement.requestFullscreen?.().catch(() => {});
}
function controls() {
  $('launch').onclick = () => launch(true);
  $('classic').onclick = () => launch(false);
  $('storyLaunch').onclick = () => {
    launch(true);
    openStory();
  };
  $('diary').onclick = () => openStory();
  $('atlas').onclick = pause;
  $('jobs').onclick = openJobs;
  $('rideAction').onclick = orbitCommand;
  bindActions();
  bindCamera();
  $('lens').onclick = () => setView(!cam.wide);
  canvas.addEventListener(
    'wheel',
    (e) => {
      if (free && scene === 'play' && !dialog && !e.ctrlKey && e.deltaY) {
        e.preventDefault();
        setView(e.deltaY > 0);
      }
    },
    { passive: false },
  );
  const showRecord = (classic) => {
    $('best').textContent = digits(Number(storage(classic ? 'best' : 'galaxy-best')) || 0);
  };
  $('classic').onpointerenter = $('classic').onfocus = () => showRecord(true);
  $('classic').onpointerleave = $('classic').onblur = () => showRecord(false);
  $('how').onclick = () => {
    unlock();
    chime();
    showCard('help');
  };
  $('stop').onclick = pause;
  $('sound').onclick = toggleAudio;
  $('full').onclick = fullscreen;
  $('full').hidden = !document.fullscreenEnabled;
  document.addEventListener('fullscreenchange', () => {
    $('full')
      .querySelector('use')
      .setAttribute('href', document.fullscreenElement ? '#contract' : '#screen');
    $('full').ariaLabel = document.fullscreenElement ? 'Exit fullscreen' : 'Fullscreen';
  });
  $('thrust').addEventListener('pointerdown', (e) => {
    e.preventDefault();
    queued = true;
  });
  $('thrust').addEventListener('click', (e) => {
    if (e.detail === 0) queued = true;
  });
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    if (scene === 'play' && !dialog) {
      e.preventDefault();
      canvas.setPointerCapture(e.pointerId);
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, px: ship.x, py: ship.y, dx: 0, dy: 0 };
    } else if (scene === 'title' && !dialog) {
      const x = portrait ? W * 0.52 : W / 2 + 302 * U;
      if (Math.hypot(e.clientX - x, e.clientY - H * 0.5) < (portrait ? 154 : 234) * U) {
        winkAt = clock;
        unlock();
        chime();
      }
    }
  });
  canvas.addEventListener('pointermove', (e) => {
    if (drag?.id === e.pointerId) {
      if (free || rear.enabled) {
        const range = stickRadius();
        let x = e.clientX - drag.x,
          y = e.clientY - drag.y;
        const d = Math.hypot(x, y);
        if (d > range) {
          x *= range / d;
          y *= range / d;
          drag.x = e.clientX - x;
          drag.y = e.clientY - y;
        }
        drag.dx = d < 4 ? 0 : x / range;
        drag.dy = d < 4 ? 0 : y / range;
        return;
      }
      const s = scaleFlight();
      drag.tx = clamp(drag.px + ((e.clientX - drag.x) / s) * 1.28, 99, 610);
      drag.ty = clamp(drag.py + ((e.clientY - drag.y) / s) * 1.36, 122, 613);
    }
  });
  canvas.addEventListener('lostpointercapture', (e) => {
    if (e.pointerId === drag?.id) drag = null;
  });
  document.addEventListener('keydown', (e) => {
    if (!active || e.ctrlKey || e.altKey || e.metaKey) return;
    const k = e.code;
    if (!dialog && k === 'KeyV' && (scene === 'play' || scene === 'title')) {
      e.preventDefault();
      if (!e.repeat) switchCamera();
      return;
    }
    if (dialog === 'story' && ['ArrowRight', 'ArrowLeft'].includes(k)) {
      e.preventDefault();
      $(k === 'ArrowRight' ? 'storyForward' : 'storyBack').click();
      return;
    }
    if (!dialog && scene === 'play' && ['KeyX', 'KeyE', 'KeyQ'].includes(k)) {
      e.preventDefault();
      if (!e.repeat) {
        if (k === 'KeyX') {
          keys.add(k);
          triggerHeart();
        } else trySwoop(k === 'KeyE' ? 1 : -1);
      }
      return;
    }
    if (k === 'KeyL' && free) {
      if (!e.repeat) {
        if (dialog === 'story') $('exit').click();
        else if (scene === 'title' && !dialog) $('storyLaunch').click();
        else if (scene === 'play' && !dialog) openStory();
      }
      return;
    }
    if (dialog === 'jobs' && !e.defaultPrevented && k.startsWith('Arrow')) {
      e.preventDefault();
      const selected = $('dispatchJobs').querySelector('[aria-pressed=true]');
      const step = k === 'ArrowUp' || k === 'ArrowLeft' ? -1 : 1;
      const rows = Array.from($('dispatchJobs').children);
      rows[(rows.indexOf(selected) + step + rows.length) % rows.length].click();
      $('primary').focus({ preventScroll: true });
      return;
    }
    if (
      k === 'KeyJ' &&
      free &&
      (scene === 'play' || scene === 'win' || dialog === 'jobs' || dialog === 'story')
    ) {
      if (!e.repeat) {
        if (dialog === 'jobs') $('exit').click();
        else if (!dialog || dialog === 'win' || dialog === 'story') openJobs();
      }
      return;
    }
    if ((k === 'ShiftLeft' || k === 'ShiftRight') && free && scene === 'play' && !dialog) {
      if (!e.repeat) orbitCommand();
      return;
    }
    if (k === 'KeyG' && free && scene === 'play') {
      if (!e.repeat) {
        if (!dialog) showCard('pause', false, true);
        else if (dialog === 'pause' && $('chartGalaxy').getAttribute('aria-pressed') === 'false')
          $('chartGalaxy').click();
        else if (dialog === 'pause') closeCard();
      }
      return;
    }
    if (k === 'KeyZ' && free && scene === 'play' && !dialog) {
      if (!e.repeat) setView(!cam.wide);
      return;
    }
    if (k === 'KeyM' || k === 'KeyF') {
      if (!e.repeat) (k === 'KeyM' ? toggleAudio : fullscreen)();
      return;
    }
    if (k === 'Escape' || k === 'KeyP' || (k === 'KeyC' && free && scene === 'play')) {
      if (!e.repeat) {
        if (dialog === 'jobs' || dialog === 'story') $('exit').click();
        else if (dialog === 'win' && free) openJobs(true);
        else if (dialog === 'help') closeCard();
        else if (dialog === 'lose' || dialog === 'win') home();
        else pause();
      }
      return;
    }
    if (k === 'Enter' || k === 'Space') {
      if (e.repeat) {
        e.preventDefault();
        return;
      }
      if (
        e.target instanceof HTMLButtonElement &&
        e.target.matches(':focus-visible') &&
        (scene !== 'play' || dialog || k === 'Enter')
      )
        return;
      e.preventDefault();
      if (dialog) $('primary').click();
      else if (scene === 'title') launch(true);
      else if (scene === 'play' && k === 'Space') queued = true;
      return;
    }
    if (
      !dialog &&
      scene === 'play' &&
      ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyS', 'KeyA', 'KeyD', 'KeyB'].includes(k)
    ) {
      e.preventDefault();
      keys.add(k);
    }
  });
  document.addEventListener('keyup', (e) => keys.delete(e.code));
  const leave = () => {
    resetInput();
    if (scene === 'play' && !dialog) pause();
  };
  window.addEventListener('pagehide', () => {
    if (free && scene !== 'title') saveMail();
  });
  window.addEventListener('blur', leave);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) leave();
    else last = performance.now();
    audioState();
  });
  canvas.addEventListener('contextrestored', resize);
  window.addEventListener('resize', resize);
}
function step() {
  const held = (a, b) => Number(keys.has(a) || keys.has(b));
  let dx =
    (free || rear.enabled) && drag
      ? drag.dx
      : drag?.tx != null
        ? clamp((drag.tx - ship.x - ship.vx * 0.05) / 32, -1, 1)
        : held('ArrowRight', 'KeyD') - held('ArrowLeft', 'KeyA');
  let dy =
    (free || rear.enabled) && drag
      ? drag.dy
      : drag?.ty != null
        ? clamp((drag.ty - ship.y - ship.vy * 0.05) / 43, -1, 1)
        : held('ArrowDown', 'KeyS') - held('ArrowUp', 'KeyW');
  engine.post_altitude(pilot, rear.enabled, rear.enabled ? -dy : 0);
  if (rear.enabled) [dx, dy] = rearInput(dx);
  if (free && cam.request > ship.time && trip.rider >= 0) orbitCommand();
  const previousStage = job.stage;
  // A held approach direction must not brake a tangent launch. New
  // steering input takes effect immediately, even during the first burn.
  if (!rear.enabled && free && cam.held) {
    if (trip.sling && Math.hypot(dx - cam.held.x, dy - cam.held.y) < 0.22) dx = dy = 0;
    else cam.held = null;
  }
  const launching = free && trip.release === 1 && !queued && (dx || dy);
  const dash = ship.dash,
    seen = trip.seen,
    seals = trip.seals,
    aurora = trip.aurora;
  fireStep(dx, dy);
  if (free) engine.post_roam(pilot, chart, journey, dx, dy, queued);
  else engine.post_step(pilot, chart, dx, dy, queued);
  queued = false;
  sync();
  if (!rear.enabled && launching && trip.ride < 0 && trip.sling) cam.held = { x: dx, y: dy };
  if (ship.dash > dash) whoosh();
  if (free) {
    exploreTick(seals, aurora, seen);
    jobProgress(previousStage);
    storyTick();
    postalTick();
    dotTick();
  } else {
    if (ship.event === 3) got[Math.floor(ship.source / 216)] = true;
    onTick();
  }
  moveCamera();
  flightDepthStep();
  if (rear.enabled) rearStep();
  glimpses.tick();
  if (ship.state !== 0) {
    if (free && ship.state === 2) finishJob();
    else if (ship.state < 0) {
      applyScene('lose');
      showCard('lose', record());
    } else {
      resetInput();
      applyScene('arrival');
    }
  }
}
function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.1);
  last = now;
  if (dialog && !repaint) {
    requestAnimationFrame(frame);
    return;
  }
  repaint = false;
  if (!dialog && !document.hidden) {
    // Ease playback through a close escape so the pilot has time to aim.
    // Blood still advances in exact 120 Hz steps in system time.
    const delta = free && scene === 'play' ? dt * (0.28 + 0.72 * trip.rate) : dt;
    clock += delta;
    if (scene === 'play') {
      acc += delta;
      while (acc >= 1 / 120 && scene === 'play' && !dialog) {
        acc -= 1 / 120;
        step();
      }
      updateEffects(delta);
      updateHUD();
      updateBeacon();
    } else if (scene === 'paid') {
      ending += dt;
      updateEffects(dt);
      if (ending > (logbook.newPage && story.step === 5 ? 2.45 : 0.95)) {
        if (logbook.newPage) openStory();
        else openJobs();
      }
    } else if (scene === 'arrival') {
      if (ending < 2.55 && ending + dt >= 2.55) chime();
      ending += dt;
      updateEffects(dt);
      if (ending > 4.1) {
        applyScene('win');
        showCard('win', record());
      }
    }
  }
  c.setTransform(D, 0, 0, D, 0, 0);
  if (scene === 'title') titleArt();
  else if (rear.enabled && scene !== 'arrival' && scene !== 'win') drawChase();
  else if (free && scene !== 'arrival' && scene !== 'win') drawGalaxy();
  else flyArt();
  requestAnimationFrame(frame);
}
async function boot() {
  resize();
  initEngine();
  const assets = Object.entries(bundle.pictures).map(async ([name, url]) => (art[name] = await decode(url)));
  await Promise.all([
    ...assets,
    document.fonts.load('bold 16px Space'),
    decode(bundle.frames[0]).then((im) => (frames[0] = im)),
  ]);
  await Promise.all(bundle.turns.map(async (url, i) => (turnArt[i] = await decode(url))));
  await Promise.all(bundle.banks.map(async (url, i) => (bankArt[i] = await decode(url))));
  await Promise.all(bundle.rear.map(async (url, i) => (rearArt[i] = await decode(url))));
  art.star = makeStar();
  art.plume = makePlume();
  for (let i = 0; i < got.length; i++) stampArt.push(makeStamp(i));
  paintStoryButton();
  controls();
  audioState();
  $('loading').hidden = true;
  active = true;
  last = performance.now();
  requestAnimationFrame(frame);
  // Start with the first pose. Decode in small groups to avoid blocking takeoff.
  for (let f = 1; f < bundle.frames.length; f += 3)
    await Promise.all(
      bundle.frames.slice(f, f + 3).map(async (url, j) => (frames[f + j] = await decode(url))),
    );
}
boot().catch((error) => {
  console.error(error);
  $('loading').hidden = false;
  $('loading').textContent = 'Unable to start. Open Starpost.html in a current web browser.';
});

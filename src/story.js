// A chapter is saved only when its job pays. Flight state remains local
// to the current run. Veteran pilots who already rescued Dot keep her.
const logbook = {
  earned: clamp(parseInt(storage('chapter')) || 0, career.passed & 1, 5),
  found: Number(storage('letters')) & 63,
  newPage: false,
  newMail: -1,
  lastLetter: -1,
};
const skyCount = () => (story.step >= 4 ? 6 : 5);
const stampCount = () => skyCount() + 5;
function layoutStamps() {
  $('stamps').replaceChildren(...Array.from({ length: free ? stampCount() : 3 }, (_, i) => stampIcon(i)));
  $('stamps').classList.toggle('extra', free && story.step >= 4);
  hudState = '';
}

const scenesDot = [
  [
    'A very small SOS',
    ['SOS', 'Battery at two percent. If found, please return me to… Oh. That part’s gone.'],
    ['Pippa', 'Hang on, little one. I’ve got a tow line and I know where to get a charge.'],
  ],
  [
    'Five little notes',
    ['Dot', 'My name’s Dot! Look, I saved one seed. I wish I could remember where to plant it.'],
    ['Pippa', 'Your flight recorder drew five hoops. Let’s fly your route together.'],
    ['Dot', 'I’ll listen. Each hoop sings a different note.'],
  ],
  [
    'A tune in the ice',
    ['Dot', 'That last note! It’s still ringing. It’s coming from the ice comet.'],
    ['Pippa', 'There’s a broken lighthouse lens inside. I’ll crack the ice. Can you spot the pieces?'],
    ['Dot', 'I see three! Get me close and I’ll pull them in.'],
  ],
  [
    'The view through the lens',
    [
      'Dot',
      'I can see the post office! Our tree grew letters on its branches. When it went dark, the mail stopped.',
    ],
    [
      'Pippa',
      'Let’s put the lens back in the lighthouse. A slingshot should give it enough power to send a signal.',
    ],
  ],
  [
    'A light answers',
    [
      'Dot',
      'Those wings! The Firefly Gate in Lumen. There’s a whole sky behind it called Nightjar. That’s home!',
    ],
    ['Pippa', 'And that seed in your satchel?'],
    ['Dot', 'The last seed of the letter tree. Take me to Lantern Post. I’ll do the planting.'],
  ],
  [
    'A letter for Dot',
    ['Pippa', 'The branches are full of letters. Dot, the very first one has your name on it.'],
    ['Mum', 'My dear Dot, your branch is always here. Go see the stars. Write often.'],
    ['Dot', 'Pippa, scoot over. We’ve got a whole galaxy of mail to deliver.'],
  ],
];

function chapterTask(type, dest) {
  return [
    '',
    'Stay below 170 m/s inside the drone’s circle. Tow your new friend to ' + dest + '.',
    'Retrace Dot’s flight through five hoops in order. Each one refills your dash.',
    'Dash into the ice comet. Follow Dot to collect all three pieces of the lens.',
    'Slingshot from ' + dest + ' when the beacon glows. Reach it within 3.8 ship seconds.',
    trip.system === 5
      ? 'Hover at Lantern Post below 170 m/s for 1.2 seconds to plant the seed.'
      : 'Follow Dot through Lumen’s Firefly Gate. Hover at Lantern Post below 170 m/s to plant the seed.',
  ][type];
}
function paintStoryButton() {
  const step = logbook.earned;
  $('storyLaunch').querySelector('span').textContent =
    step === 5 ? 'Dot’s storybook' : step ? 'Continue Dot’s story' : 'Dot’s story';
  for (const id of ['storyLaunch', 'diary']) {
    const g = artContext($(id).querySelector('canvas'));
    g.clearRect(0, 0, 112, 112);
    drawDispatchArt(g, 1, 56, 56, 51, 2, step ? 2 : 0);
  }
}
function storyHud() {
  const text = unread()
    ? 'New reply'
    : logbook.newMail >= 0
      ? 'New letter'
      : postal.delivered & ~postal.answered
        ? 'Say hello'
        : addressing()
          ? 'Lost mail'
          : story.step === 5
            ? 'Storybook'
            : story.step
              ? 'Dot  ·  ' + story.step + ' / 5'
              : 'Dot’s story';
  const label = $('diary').querySelector('span');
  if (label.textContent !== text) label.textContent = text;
  $('diary').classList.toggle(
    'mail',
    !!unread() || logbook.newMail >= 0 || !!(postal.delivered & ~postal.answered),
  );
}

const mailWaiting = () => story.step > 0 && !(story.letters & (1 << trip.system));
const guidingMail = () => mailWaiting() && !addressing() && !job.type && tracked < 0;
const mailDistance = () => Math.hypot(story.x - ship.x, story.y - ship.y);
function dotTarget() {
  if (!story.step) return null;
  if (addressing()) return postalTarget();
  if (guidingMail()) return { x: story.x, y: story.y, secret: true, letter: true };
  if (job.type && job.system === trip.system && tracked < 0) {
    const i = job.type === 4 && trip.ride === job.world ? 1 : job.target;
    return { x: markX(i), y: markY(i), secret: planting() };
  }
  let id = tracked;
  if (id < 0 && job.type) id = jobGate();
  if (id < 0 && trip.system === 1 && story.step === 4) id = 3;
  if (id < 0 && trip.system === 5 && story.step === 4) id = 2;
  if (id < 0) return null;
  const k = waypoint(id) * 6;
  return { x: field[k], y: field[k + 1], secret: isFirefly(id) || planting() };
}
function dotChirp() {
  fx(880, 1360, 0.12, 0.19, 'sine');
  fx(1570, 1290, 0.14, 0.18, 'sine', 0.09);
}
function storyTick() {
  if (ship.state === 2) logbook.newPage = story.step > logbook.earned;
  if (story.step > logbook.earned) {
    logbook.earned = story.step;
    storage('chapter', story.step);
    paintStoryButton();
    if (story.step === 4) {
      changeSky();
      layoutStamps();
    }
    if (story.step === 5) {
      const x = field[12],
        y = field[13];
      for (const color of ['#ffda78', '#8affca', '#ffb8d5']) burst(x, y, color, 40, 9, 465);
    }
    dotChirp();
  }
  if (story.letters !== logbook.found) {
    logbook.found = story.letters;
    storage('letters', story.letters);
    logbook.newMail = trip.system;
    message(
      'Letter for ' + recipientName(trip.system) + '   +750   •   ' + (coarse ? 'Tap Dot' : 'L to read'),
      3.5,
    );
    dotChirp();
    burst(story.x, story.y, '#ffde7b', 34, 7, 310);
  }
  if (ship.event === 11 && trip.system === 1 && planting()) {
    message('Dot   •   Follow my gold beam!', 2.3);
    dotChirp();
  }
  if (ship.event === 11 && trip.system === 5 && story.step === 4) {
    message(
      planting() ? 'Dot   •   There’s the post office!' : 'Dot   •   We need the seedling from Jobs',
      3,
    );
    dotChirp();
  }
}

// Each unlocked page gets an illustration made with the actual flight art.
// It stays still while the reader is paused, including the picture of Dot.
function drawChapterScene(canvas, chapter, board = false, mail = -1) {
  const wide = !board && !portrait;
  const h = wide ? ($('bookNav').hidden ? 415 : 317) : 255;
  canvas.height = h * 2;
  const g = artContext(canvas);
  g.save();
  g.scale(2, 2);
  const part = mail >= 0 ? $('bookPage').dataset.part : '';
  const sys =
    mail >= 0 ? (part === 'Letter' ? mail : engine.post_destination(mail)) : [0, 0, 3, 2, 1, 5][chapter];
  const t = chapter + 1.23;
  if (sys === 0) g.drawImage(art.sky, 0, 0, Math.max(600, 2 * h), Math.max(300, h));
  else drawDeepSky(g, sys, 600, h, t, 0, 600);
  g.translate(0, (h - 255) / 2);
  if (sys) {
    drawExoplanet(g, sys, chapter === 4 ? 0 : 15, 0, -12, 136, t);
    drawStarCore(g, sys, 340, 36, 17, t);
  } else {
    const w = 437;
    g.drawImage(
      art.saturn,
      -184,
      ((-w * art.saturn.height) / art.saturn.width) * 0.48,
      w,
      (w * art.saturn.height) / art.saturn.width,
    );
  }
  const rand = (i) => Math.abs(Math.sin(i * 12.915 + 3.4) * 919.42) % 1;
  for (let i = 0; i < 97; i++) {
    const x = 600 * rand(i),
      y = h * rand(i + 99) - (h - 255) / 2,
      r = 0.35 + 1.25 * rand(i + 51);
    g.fillStyle = i % 4 ? '#d8fcfff0' : '#ffe6ad';
    g.beginPath();
    g.arc(x, y, r, 0, tau);
    g.fill();
    if (i % 11 === 0) {
      g.fillRect(x - 4, y - 0.6, 8, 1.2);
      g.fillRect(x - 0.65, y - 4, 0.13 * 10, 8);
    }
  }
  const stamp = [0, 6, 7, 8, 9, 10][mail];
  if (mail >= 0) {
    const happy = part === 'Reply';
    const radius = Math.min(140, h * 0.42);
    if (part === 'Letter') drawRecipient(g, mail, 435, 118, radius, t);
    else drawPortrait(g, mail, 435, 125, radius, t, happy);
    drawDispatchArt(g, 6, 251, 67, 49, 1.3);
    g.save();
    g.translate(556, 49);
    g.rotate(0.15);
    g.drawImage(stampArt[stamp], -30, -35, 60, 70);
    g.restore();
  } else if (chapter === 0) {
    // Distress signal
    for (let i = 0; i < 3; i++) {
      g.beginPath();
      g.arc(449, 131, 84 + i * 14, -0.96, -0.24);
      g.lineWidth = 4;
      g.strokeStyle = ['#ffd596', '#ff9b69', '#ec795d'][i];
      g.stroke();
    }
    drawDispatchArt(g, 1, 449, 136, 82, 2.1, 0, -1);
  } else if (chapter === 1) {
    for (let i = 0; i < 4; i++) drawDispatchArt(g, 2, 549 - i * 33, 148 - i * 13, 17 + i * 8, t);
    drawDispatchArt(g, 2, 395, 118, 86, t);
  } else if (chapter === 2) {
    drawDispatchArt(g, 3, 463, 111, 90, t);
    for (let i = 0; i < 3; i++) drawDispatchArt(g, 3, 466 - 66 * i, 204 - 9 * i * i, 17 + 4 * i, i + 0.5, 1);
  } else if (chapter === 3) drawDispatchArt(g, 4, 451, 129, 111, t, 1);
  else if (chapter === 4) drawFireflyGate(g, 438, 125, 94, t);
  else drawEncounter(g, 5, 446, 130, 131, t, true);
  const size = chapter === 0 ? 253 : 214;
  g.save();
  g.translate(chapter === 0 ? 209 : 135, 151);
  g.rotate(0.08);
  g.save();
  g.globalCompositeOperation = 'lighter';
  g.translate(-54, 48);
  g.rotate(-0.43);
  g.drawImage(art.plume, -210, -40, 219, 80);
  g.restore();
  g.drawImage(frames[(chapter * 7 + 6) % 48] || frames[0], -size / 2, -size / 2, size, size);
  g.restore();
  if (chapter > 0 || mail >= 0) {
    drawDispatchArt(g, 1, mail >= 0 ? 259 : 268, mail >= 0 ? 162 : 131, board ? 46 : 57, 2, 2, 0.8);
    if (chapter === 4 && mail < 0) drawDispatchArt(g, 5, 211, 200, 38, t);
  }
  g.restore();
}

function openStory(requested = -1) {
  if (!free || !['play', 'paid'].includes(scene)) return;
  const earned = story.step;
  const justPaid = ship.state === 2;
  const sealed = Array.from({ length: skyCount() }, (_, i) => i).filter((i) => story.letters & (1 << i));
  const nextMail = () =>
    [
      firstLetter(unread()),
      logbook.newMail,
      firstLetter(postal.delivered & ~postal.answered),
      postal.focus,
      firstLetter(postal.answered & ~postal.replies),
    ].find((id) => sealed.includes(id)) ?? -1;
  let mail = justPaid ? -1 : sealed.includes(requested) ? requested : nextMail();
  let chapter = earned;
  const close = () => (justPaid ? openJobs(true) : closeCard());
  resetInput();
  dialog = 'story';
  audioState();
  $('title').inert = $('tools').inert = $('hud').inert = true;
  $('copy').innerHTML = `
 <div id="storybook">
    <div id="bookTabs">
     <button id="chapters"><svg><use href="#book"/></svg>Story</button>
     <button id="letters"><img alt="">Lost mail <span></span></button>
    </div>
    <div id="bookImage">
     <canvas id="bookArt" width="1200" height="510"></canvas>
     <div id="bookNav">
       <button id="storyBack" aria-label="Previous page">‹</button>
       <span></span>
       <button id="storyForward" aria-label="Next page">›</button>
     </div>
    </div>
    <div id="bookPage" aria-live="polite">
      <div id="postTabs" hidden></div>
      <small></small>
      <h3></h3>
      <div id="dialogue"></div>
      <div id="clue"></div>
    </div>
 </div>`;
  $('letters').querySelector('img').src = $('jobs').querySelector('img').src;
  $('letters').querySelector('span').textContent = sealed.length + ' / ' + skyCount();
  $('letters').hidden = !earned;
  $('exit').hidden = false;
  $('exit').onclick = close;
  const turn = (dir) => {
    if (mail === -2) return;
    if (mail >= 0) mail = sealed[(sealed.indexOf(mail) + dir + sealed.length) % sealed.length];
    else chapter = (chapter + dir + earned + 1) % (earned + 1);
    show();
  };
  $('storyBack').onclick = () => turn(-1);
  $('storyForward').onclick = () => turn(1);
  $('chapters').onclick = () => {
    chapter = earned;
    mail = -1;
    show();
  };
  $('letters').onclick = () => {
    mail = nextMail();
    if (mail === -1) mail = sealed.includes(logbook.lastLetter) ? logbook.lastLetter : (sealed.at(-1) ?? -2);
    show();
  };
  function show(part) {
    const reading = mail !== -1;
    const previous = chapter < earned;
    const upcoming = earned < 5 ? offer(earned + 1) : null;
    const active = !!job.type && !justPaid;
    const nav = $('bookNav');
    const page = $('bookPage');
    const lines = $('dialogue');
    const action = $('primary');
    const count = reading ? sealed.length : earned + 1;
    const position = reading ? sealed.indexOf(mail) : chapter;
    nav.hidden = count < 2;
    nav.querySelector('span').textContent = position + 1 + ' / ' + count;
    $('chapters').setAttribute('aria-pressed', String(!reading));
    $('letters').setAttribute('aria-pressed', String(reading));
    lines.replaceChildren();
    let title, body, lead, clue;
    $('storybook').classList.remove('answering');
    $('postTabs').hidden = true;
    delete page.dataset.part;
    $('heading').textContent = reading ? 'Lost mail' : 'Dot’s story';
    $('secondary').textContent = 'Job board';
    $('secondary').onclick = () => openJobs();
    if (mail >= 0) {
      ({ title, body, lead, clue } = letterPage(mail, part, show, close));
    } else if (reading) {
      title = 'An empty mailbag';
      body = [
        [
          'Dot',
          'Somewhere in each system there’s a letter that never got delivered. Bring one here and I’ll help you find who it belongs to.',
        ],
      ];
      lead = 'Lost mail';
      clue = active
        ? 'Finish your job, then follow my gold beam to find mail.'
        : 'Follow my gold beam to the winged envelope in ' + systemName(trip.system) + '.';
      action.textContent = active ? 'Resume job' : 'Keep flying';
      action.onclick = close;
    } else {
      [title, ...body] = scenesDot[chapter];
      lead =
        (chapter === 5 ? 'Journey complete' : 'Chapter ' + (chapter + 1) + ' of 5') +
        (justPaid && !previous ? '   •   +' + job.pay.toLocaleString('en-US') + ' points' : '');
      clue = previous
        ? 'Complete  ✓   ' + (chapter === 4 ? 'The Letter Tree' : jobNames[chapter + 1])
        : upcoming
          ? upcoming.detail
          : 'You can visit Nightjar again through Lumen. Dot stays with you on every flight.';
      if (previous) {
        action.textContent = 'Latest page';
        action.onclick = () => {
          chapter = earned;
          show();
        };
      } else if (!upcoming || active) {
        action.textContent = active ? 'Resume job' : 'Keep flying';
        action.onclick = close;
        if (active && upcoming && job.type !== upcoming.type)
          clue =
            'Flying ' +
            jobTitle() +
            '. To switch to the next chapter, choose ' +
            (upcoming?.title || 'a new job') +
            ' on the job board.';
      } else {
        action.textContent = [
          'Rescue Dot',
          'Fly the slalom',
          'Catch the comet',
          'Light the beacon',
          'Plant the seed',
        ][earned];
        action.onclick = () => openJobs(false, true);
      }
    }
    page.querySelector('h3').textContent = title;
    page.querySelector('small').textContent = lead;
    $('clue').textContent = clue;
    for (const [speaker, text] of body) {
      const p = document.createElement('p'),
        b = document.createElement('b');
      b.textContent = speaker + '  ';
      if (speaker) p.append(b);
      p.append(text);
      lines.append(p);
    }
    if (page.dataset.part === 'Photo') crewPhoto($('bookArt'));
    else drawChapterScene($('bookArt'), chapter, false, mail);
  }
  show();
  $('shade').hidden = false;
  $('primary').focus({ preventScroll: true });
  if (!$('primary').matches(':focus-visible')) $('primary').blur();
}
// The things Dot carries from one job to the next are visible in flight.
// The five lights become a tracker, then three chips form the beacon lens.
function drawCargo() {
  if (!wingmate || !story.step || !job.type) return;
  const t = trip.localTime;
  const count =
    job.type === 2 && story.step === 1 ? job.stage : job.type === 3 && story.step >= 2 ? bits(job.pieces) : 0;
  if (count) {
    c.save();
    c.translate(wingmate.x, wingmate.y);
    for (let i = 0; i < count; i++) {
      const a = (i * tau) / count + t * 1.6;
      const x = Math.cos(a) * 76,
        y = Math.sin(a) * 61;
      if (job.type === 2) {
        halo(x, y, 24, '#ffb317', 0.6);
        gleam(x, y, 12, '#fff4bf');
      } else drawDispatchArt(c, 3, x, y, 17, t + i, 1);
    }
    c.restore();
  }
  if (job.type === 4 && story.step === 3 && !job.stage) {
    const x = wingmate.x,
      y = wingmate.y - 75;
    halo(x, y, 47, '#5de9ff', 0.6);
    strokeCircle(x, y, 21, '#ffd165', 3);
    drawDispatchArt(c, 3, x, y, 19, t, 1);
  }
}
// When the seed opens, the first flight of long-overdue letters leaves
// the branches. This runs on the short celebration clock, with flight paused.
function sendLetters() {
  const x = field[12] + 66,
    y = field[13] - 45;
  for (let i = 0; i < 16; i++) {
    const k = clamp((ending - i * 0.071) / 1.34);
    if (k <= 0 || k >= 1) continue;
    const a = tau * (0.15 + i * 0.382);
    const length = (lowMotion ? 126 : 690 + 29 * (i % 6)) * k * k;
    const dx = Math.cos(a) * length,
      dy = Math.sin(a) * length * 0.72 - 122 * k;
    c.save();
    c.globalAlpha = ease(k * 6) * ease((1 - k) * 4);
    c.translate(x + dx, y + dy);
    c.rotate(0.28 * Math.sin(i + 7 * k));
    drawDispatchArt(c, 6, 0, 0, 22 + 26 * k, ending * 2);
    c.restore();
  }
}

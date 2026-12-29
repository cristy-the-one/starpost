// The index is the postmark (the system in which Dot found the envelope).
// Keep the two replies alongside the question that changes their story.
const correspondence = [
  {
    name: 'Nori',
    title: 'The porch light',
    from: 'Mum',
    note: 'Nori, the porch light still flickers twice when the kettle boils. If you see it from your lighthouse, that’s me making tea for two.',
    clue: 'Look for two flashes near Tidegarden.',
    meeting:
      'I thought those flashes were a loose wire. All these years I’ve been asking the repair boat to fix Mum’s kettle! How do I say I’m here?',
    options: ['Flash twice', 'Go home for tea'],
    replies: [
      'Pippa, I blinked twice. Mum blinked twice. Now every tug in the harbour does it when they come home. One of them brought biscuits.',
      'Pippa, I let the apprentice mind the lamp and went home. My cup was still warm. Mum says I’m on washing-up duty for the next nine years.',
    ],
  },
  {
    name: 'Tavi',
    title: 'The quiet route',
    from: 'A tide pilot',
    note: 'Tavi, on your first night shift, ease off beside the sky manta. She’ll match your speed until dawn. I left my old goggles in your locker.',
    clue: 'Dash through the Forge bell. Tavi listens for it in the dark.',
    meeting:
      'I made it to the bell and hid behind it. My big sister flew this route a hundred times. What if the manta knows I’m the wrong pilot?',
    options: ['Wear her goggles', 'Fly as yourself'],
    replies: [
      'Pippa, the left lens fogged up. My sister had written “I hid behind the bell too” on the inside. I laughed so hard the manta came to see.',
      'Pippa, I went out with my wings wide open. The manta was waiting with a tiny one under her fin. Two first shifts on the same night!',
    ],
  },
  {
    name: 'Bram',
    title: 'Still ringing',
    from: 'The bell keeper',
    note: 'Dear Bram, you asked how we tell time. We ring the forge bell at noon. By the time the echo stops, it’s noon again. Can you mend that?',
    clue: 'Ride a quarter orbit around Rosette to wind Bram’s clock.',
    meeting:
      'My watch lost a whole afternoon near a black hole. Now the bell has a spare one. Where shall we put it?',
    options: ['Save it in a watch', 'Give it to the town'],
    replies: [
      'Pippa, I put the afternoon in my smallest watch. When I open it, the sun comes through the kitchen window and Dad’s still peeling an apple.',
      'Pippa, the whole town got an extra afternoon off. Nobody knew what to do. Then the keeper kicked a ball into the square. We’re still playing.',
    ],
  },
  {
    name: 'Kit',
    title: 'Other paw',
    from: 'A mirror pilot',
    note: 'Dear Kit, I tried writing backwards so you could read this. Wave with the other paw if it worked. I miss our races. Love, Kit.',
    clue: 'Slingshot off Glacier. The second set of tracks belongs to Kit.',
    meeting:
      'Yesterday my reflection stayed behind to finish a race. Now she’s sent me a letter. If I wave and she waves back, how can I tell who started it?',
    options: ['Wave with both', 'Let her win'],
    replies: [
      'Pippa, I waved both paws. She stuck her tongue out! We spent the rest of the shift making faces. I’ve never seen myself laugh like that.',
      'Pippa, I stopped at the finish line. So did she. We tied our scarves together and crossed side by side. They had to cut the medal in half.',
    ],
  },
  {
    name: 'Iris',
    title: 'A travelling garden',
    from: 'Petal Nursery',
    note: 'Iris, we counted the pollen on your wings. You planted seventeen flowers on your way to work. One is growing on the wrong side of a mirror.',
    clue: 'Hover by the Looking glass below 170 m/s to see Iris in the mist.',
    meeting:
      'That last flower has no bees on its side. Every morning I press my nose to the glass and pretend to land. I think it knows I’m there.',
    options: ['Send a seed', 'Polish the glass'],
    replies: [
      'Pippa, I sent a seed through the mail slot. It came back as a bud! We take turns looking after it. Today it smells of rain on her side.',
      'Pippa, I polished a little window. There’s a bee on the other side, pressing her nose to mine. She thought MY flowers were lonely.',
    ],
  },
  {
    name: 'Rue',
    title: 'The first round',
    from: 'Lantern Post',
    note: 'Postmaster Rue, we found the mailbag you packed the night the tree went dark. You left one envelope open. Who was it for?',
    clue: 'Fly close to Verdant. Rue still calls at the old sorting shed.',
    meeting:
      'It was for Dot. She was so small, she slept in a stamp drawer. I never finished the address. What do I put for “home” now?',
    options: ['Pippa’s rocket', 'The letter tree'],
    replies: [
      'Dear Dot, I wrote “Second seat, red rocket”. Your pilot tells me there’s only one seat. I’ve sent a cushion. Love, Rue.',
      'Dear Dot, your branch has a brass number now. I’ve moved your stamp drawer up there in case you stay the night. Love, Rue.',
    ],
  },
];
const recipientName = (id) => correspondence[id].name;
const located = (id) => Boolean(postal.located & (1 << id));
const addressing = () => postal.focus >= 0 && tracked < 0;
const unread = () => postal.replies & ~savedLetters.read;
const firstLetter = (mask) => correspondence.findIndex((_, id) => mask & (1 << id));
function mailGoal() {
  const name = recipientName(postal.focus);
  if (trip.system !== postal.system) return 'Gate to ' + systemName(gateTarget(nextGate(postal.system)));
  if (located(postal.focus))
    return (
      'Meet ' + name + '  ·  ' + Math.round(Math.hypot(postal.x - ship.x, postal.y - ship.y) / 10) * 10 + ' m'
    );
  return [
    'Visit Tidegarden',
    'Ring the Forge bell',
    'Orbit Rosette',
    'Launch from Glacier',
    'Study Looking glass',
    'Visit Verdant',
  ][postal.focus];
}
function mailHint() {
  if (postal.system !== trip.system) return 'Follow Dot through the marked gate';
  if (located(postal.focus) && trip.ride >= 0)
    return (coarse ? 'Tap Launch' : 'Shift to launch') + ' toward ' + recipientName(postal.focus);
  if (located(postal.focus)) return 'Fly up to ' + recipientName(postal.focus) + ' to deliver the letter';
  const riding = trip.ride === postal.world;
  return [
    'Fly close to the planet to spot a lamp',
    coarse ? 'Tap Star dash through the bell' : 'Space to dash through the bell',
    riding
      ? 'Ride a quarter turn  ·  ' + Math.floor(100 * postal.progress) + '%'
      : coarse
        ? 'Tap Orbit near Rosette'
        : 'Shift near Rosette to ride the orbit',
    riding
      ? coarse
        ? 'Tap Launch to follow the tracks'
        : 'Press Shift again to slingshot'
      : coarse
        ? 'Tap Orbit near Glacier'
        : 'Shift near Glacier to catch an orbit',
    'Coast below 170 m/s  ·  ' + Math.floor(100 * postal.progress) + '%',
    'Fly close to Verdant to find Rue',
  ][postal.focus];
}
function postalTarget() {
  if (trip.system === postal.system) return { x: postal.x, y: postal.y, secret: true };
  const k = 6 * nextGate(postal.system);
  return { x: field[k], y: field[k + 1], secret: true };
}

// Continue a correspondence even when a new flight starts on another seed.
// Blood checks the saved masks against the letters actually recovered.
function readMail() {
  try {
    return JSON.parse(storage('postal')) || {};
  } catch {
    return {};
  }
}
let savedLetters = readMail(),
  mailSavedAt = 0,
  farewell = null;
function restoreMail() {
  const m = savedLetters;
  engine.post_mail_restore(
    pilot,
    chart,
    journey,
    m.located,
    m.delivered,
    m.answered,
    m.replies,
    m.choices,
    Number.isInteger(m.focus) ? m.focus : -1,
  );
  for (let id = 0; id < 6; id++) if (m.wait?.[id]) engine.post_mail_wait(pilot, journey, id, m.wait[id]);
  sync();
  farewell = null;
  saveMail();
}
function saveMail(read = savedLetters.read) {
  const { focus, located, delivered, answered, replies, choices } = postal;
  savedLetters = {
    focus,
    located,
    delivered,
    answered,
    replies,
    choices,
    read: read & replies,
    wait: [...postWait],
  };
  mailSavedAt = ship.time;
  storage('postal', JSON.stringify(savedLetters));
}
function stopAddress() {
  if (postal.focus < 0) return;
  engine.post_track(pilot, chart, journey, -1);
  sync();
  saveMail();
}
function trackLetter(id) {
  plotRoute(-1);
  engine.post_track(pilot, chart, journey, id);
  sync();
  saveMail();
  dotChirp();
  message(mailHint(), 2);
}
function postalTick() {
  const arrivals = postal.replies & ~savedLetters.replies;
  const found = postal.located & ~savedLetters.located;
  if (found) {
    message(
      trip.ride >= 0
        ? mailHint()
        : 'Dot   •   I see ' + recipientName(postal.focus) + '! Fly over to deliver.',
      2.6,
    );
    dotChirp();
    burst(field[6 * postal.world], field[6 * postal.world + 1], '#ffdd77', 26, 5, 275);
  }
  if (arrivals) {
    const who =
      bits(arrivals) > 1
        ? bits(arrivals) + ' new replies'
        : recipientName(firstLetter(arrivals)) + ' wrote back!';
    message(who + (coarse ? '   •   Tap Dot' : '   •   L to read'), 4);
    chime();
    fx(1380, 960, 0.3, 0.2, 'sine', 0.26);
  }
  if (ship.event === 19) {
    farewell = { id: ship.source, t: ship.time, system: trip.system, x: postal.x, y: postal.y };
    record();
    burst(postal.x, postal.y, '#ffe381', 45, 6, 340);
    chime();
    acc = 0;
    openStory(ship.source);
  }
  if (
    found ||
    arrivals ||
    ship.event === 19 ||
    (postal.answered !== postal.replies && ship.time - mailSavedAt >= 1)
  )
    saveMail();
}
function answerLetter(id, choice) {
  engine.post_answer(pilot, journey, id, choice);
  sync();
  saveMail();
  dotChirp();
  message(recipientName(id) + ' is writing back   •   Fly 12s or jump', 3.2);
}

function drawMailRoute(scale) {
  const t = ship.time;
  if (farewell) {
    const { x, y, id, system } = farewell;
    const age = t - farewell.t;
    if (system !== trip.system || age > 2.6) farewell = null;
    else {
      c.save();
      c.globalAlpha = clamp(2.6 - age);
      drawRecipient(c, id, x, y - age * 42, 97, t, true);
      c.restore();
    }
  }
  if (!addressing() || trip.system !== postal.system) return;
  const { x, y, focus: id, progress, size } = postal;
  if (Math.abs(x - cam.x) > W / scale / 2 + size || Math.abs(y - cam.y) > H / scale / 2 + size) return;
  const meet = located(id);
  const r = meet ? size * 0.86 : id === 2 || id === 3 ? field[6 * postal.world + 2] : size;
  c.save();
  c.translate(x, y);
  c.save();
  c.setLineDash([11, 14]);
  c.lineDashOffset = -t * 33;
  strokeCircle(0, 0, r, meet ? '#ffde87df' : '#ffdf827a', 3.2);
  c.restore();
  if (!meet && progress > 0) strokeCircle(0, 0, r, '#82ffe4', 9, -tau / 4, -tau / 4 + tau * progress);
  if (!meet && id === 0) {
    // Mum's signal repeats in pairs.
    const phase = t % 2;
    const flash = lowMotion
      ? 0.6
      : Math.max(0, 1 - 7 * Math.min(Math.abs(phase - 0.22), Math.abs(phase - 0.56)));
    halo(-80, -137, 104, '#ffd965', flash);
    gleam(-80, -137, 10 + 39 * flash, '#fff7b6');
  }
  if (meet) {
    halo(0, 0, 190, '#ffb835', 0.47);
    drawRecipient(c, id, 0, 0, 98, t);
  }
  const u = clamp(U / scale, 1, 1.9);
  c.translate(0, -Math.min(r, meet ? 120 : 240) - 15 * u);
  c.scale(u, u);
  const label = meet ? recipientName(id) : bodyName(postal.world);
  c.font = 'bold 18px Space';
  const w = c.measureText(label).width + 61;
  c.fillStyle = '#061730eb';
  c.strokeStyle = '#ffde89';
  c.lineWidth = 1.6;
  c.beginPath();
  c.roundRect(-w / 2, -19, w, 38, 19);
  c.fill();
  c.stroke();
  drawDispatchArt(c, 6, -w / 2 + 22, 0, 16, t);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = '#ffe2a0';
  c.fillText(label, 13, 1);
  c.restore();
}

function letterPage(id, tab, show, close) {
  const bit = 1 << id,
    name = recipientName(id),
    m = correspondence[id];
  const destination = systemName(engine.post_destination(id));
  const delivered = postal.delivered & bit,
    answered = postal.answered & bit,
    received = postal.replies & bit;
  const index = Number(!!(postal.choices & bit));
  const primary = $('primary'),
    secondary = $('secondary'),
    tabs = $('postTabs');
  const current = tab ?? (received ? 'Reply' : delivered ? 'Meeting' : 'Letter');
  if (tab === 'Photo' && savedLetters.read === 63) {
    $('bookNav').hidden = true;
    $('bookPage').dataset.part = 'Photo';
    primary.textContent = 'Keep flying';
    primary.onclick = close;
    secondary.textContent = 'Back to mail';
    secondary.onclick = () => show('Reply');
    return {
      lead: 'Six letters   ·   Six replies',
      title: 'One last envelope',
      body: [
        ['Dot', 'Pippa, this one’s for us. There’s a photo inside!'],
        [
          'Rue',
          'We each held on to this picture for a day, drew ourselves in and sent it along. Now we’re all in one place.',
        ],
      ],
      clue: 'Come say hello next time you pass our stops. Love, Nori, Tavi, Bram, Kit, Iris and Rue.',
    };
  }
  const status = bits(postal.delivered) + ' / ' + skyCount() + ' delivered';
  $('heading').textContent = 'Lost mail';
  if (logbook.newMail === id) logbook.newMail = -1;
  logbook.lastLetter = id;
  tabs.hidden = !delivered;
  tabs.replaceChildren();
  if (delivered) {
    for (const part of ['Letter', 'Meeting', 'Reply']) {
      const button = document.createElement('button');
      button.textContent = part + (part === 'Reply' && current !== 'Reply' && unread() & bit ? ' •' : '');
      button.disabled = part === 'Reply' && !received;
      button.setAttribute('aria-pressed', String(part === current));
      button.onclick = () => show(part);
      tabs.append(button);
    }
  }
  primary.textContent = 'Keep flying';
  primary.onclick = close;
  secondary.textContent = 'Job board';
  secondary.onclick = () => openJobs();
  let title = m.title,
    lead = systemName(id) + '   →   ' + destination + '   ·   ' + status;
  let body = [[m.from, m.note]],
    clue = 'For ' + name + '   •   ' + m.clue;
  if (!delivered) {
    const active = postal.focus === id;
    if (located(id))
      clue =
        'Dot spotted ' + name + '! Follow the gold signal in ' + destination + ' and fly up to the ship.';
    primary.textContent = active ? 'Resume route' : 'Find ' + name;
    primary.onclick = () => {
      close();
      trackLetter(id);
    };
    secondary.textContent = active ? 'Stop tracking' : 'Keep flying';
    secondary.onclick = () => {
      close();
      if (active) stopAddress();
    };
  } else if (current === 'Letter') {
    clue = 'Delivered to ' + name + ' in ' + destination + '   ✓';
    primary.textContent = received ? 'Read reply' : 'See meeting';
    primary.onclick = () => show(received ? 'Reply' : 'Meeting');
  } else if (current === 'Meeting') {
    lead = destination + '   ·   Delivered   +1,800';
    title = 'Meeting ' + name;
    body = [[name, m.meeting]];
    if (!answered) {
      clue = 'What should Pippa say?';
      $('storybook').classList.add('answering');
      [primary, secondary].forEach((button, choice) => {
        button.textContent = m.options[choice];
        button.onclick = () => {
          close();
          answerLetter(id, choice);
        };
      });
    } else {
      clue = 'Pippa   •   “' + m.options[index] + '.”';
      if (!received) clue += '   ' + name + ' is writing back. Fly ' + Math.ceil(postWait[id]) + 's or jump.';
      else {
        primary.textContent = 'Read reply';
        primary.onclick = () => show('Reply');
      }
    }
  } else {
    if (unread() & bit) saveMail(savedLetters.read | bit);
    lead = destination + '   ·   ' + bits(postal.replies) + ' / ' + skyCount() + ' replies';
    title = 'From ' + name;
    body = [['', m.replies[index]]];
    clue = 'You told ' + name + '   “' + m.options[index] + '.”';
    if (unread()) {
      primary.textContent = 'Next reply';
      primary.onclick = () => openStory(firstLetter(unread()));
    }
  }
  if (savedLetters.read === 63) {
    secondary.textContent = 'Crew photo';
    secondary.onclick = () => show('Photo');
  }
  $('bookPage').dataset.part = current;
  return { title, body, lead, clue };
}
// Pen pals return to their landmarks on later visits, carrying on the
// conversation the player chose. Only a close flyby gets a greeting.
const greetings = [
  ['Two for home!', 'Tea at mine?'],
  ['The goggles fit!', 'Two night pilots!'],
  ['Still afternoon!', 'Fancy a game?'],
  ['Both paws!', 'Race you!'],
  ['It’s in bloom!', 'Two bees now!'],
  ['Nice cushion!', 'Dot’s room is ready!'],
];
function drawNeighbours(scale) {
  if (!postal.replies) return;
  const t = trip.localTime;
  for (let id = 0; id < 6; id++) {
    if (!(postal.replies & (1 << id)) || engine.post_destination(id) !== trip.system) continue;
    const k = 6 * engine.post_landmark(id),
      angle = t * 0.17 + id * 2.7;
    const x = field[k] + 246 * Math.cos(angle),
      y = field[k + 1] + 246 * Math.sin(angle);
    if (Math.abs(x - cam.x) > W / scale / 2 + 140 || Math.abs(y - cam.y) > H / scale / 2 + 140) continue;
    const near = Math.hypot(ship.x - x, ship.y - y);
    c.save();
    c.translate(x, y);
    drawRecipient(c, id, 0, 0, 55, t, true);
    if (near < 650 && near > 114 && !addressing() && !job.type && !cam.wide) {
      const choice = Number(!!(postal.choices & (1 << id)));
      const words = greetings[id][choice];
      const u = clamp(U / scale, 1, 1.8);
      c.translate(0, -62 - 21 * u);
      c.scale(u, u);
      c.font = 'bold 16px Space';
      c.textBaseline = 'middle';
      c.textAlign = 'center';
      c.fillStyle = '#ffefc9';
      const w = c.measureText(words).width + 29;
      c.beginPath();
      c.roundRect(-w / 2, -17, w, 34, 17);
      c.moveTo(-7, 16);
      c.lineTo(0, 24);
      c.lineTo(7, 16);
      c.fill();
      c.fillStyle = '#14274d';
      c.fillText(words, 0, 1);
    }
    c.restore();
  }
}

function crewPhoto(canvas) {
  const h = portrait ? 255 : 415;
  canvas.height = h * 2;
  const g = artContext(canvas);
  g.save();
  g.scale(2, 2);
  drawDeepSky(g, 5, 600, h, 1, 0, 600);
  g.translate(300, h / 2);
  const r = portrait ? 60 : 76;
  for (let i = 0; i < 6; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const k = Math.floor(i / 2);
    const x = side * [135, 224, 132][k],
      y = (k - 1) * (portrait ? 59 : 99);
    drawPortrait(g, [1, 4, 0, 5, 2, 3][i], x, y, r, i * 2, true);
  }
  g.drawImage(frames[0], -111, -103, 222, 222);
  drawDispatchArt(g, 1, 10, 87, portrait ? 39 : 57, 2, 2, 0);
  g.restore();
}

// A passing bit of scenery, never a modal or a mission. Blood samples on
// flight ticks. All cameras paint the same performance on the same clock.
const glimpses = (() => {
  const rain = 1,
    towel = 2,
    stars = 3,
    phone = 4,
    pass = 5,
    orion = 6,
    flowers = 7;
  const seconds = [0, 4.65, 4.1, 4.5, 4.6, 3.8, 5.1, 4.5];
  const { sin, cos, PI } = Math;
  let reel, cue;
  function reset() {
    reel ??= engine.blood_alloc(engine.post_reel_bytes(), 16);
    engine.post_reel_reset(reel);
    cue = null;
  }
  function tick() {
    const id = engine.post_glimpse(reel, pilot, chart, journey, free, puffEvents[3]);
    if (id) {
      let gate = -1;
      if (id === towel && free) {
        const g = distanceTo(23) < distanceTo(24) ? 23 : 24;
        if (distanceTo(g) < 2660) gate = g;
      }
      cue = { id, gate, system: trip.system, start: ship.time, life: seconds[id], side: 0 };
      if (id === stars) cue.hit = popClouds.at(-1);
      if (id === rain) fx(2900, 780, 1, 0.092, 'noise');
      if (id === phone) {
        for (const delay of [0, 0.15]) {
          fx(843, 831, 0.31, 0.095, 'sine', delay);
          fx(1070, 1068, 0.32, 0.067, 'sine', delay);
        }
      }
      if (id === pass) fx(750, 2330, 0.21, 0.115, 'triangle');
    }
    if (!cue) return;
    const age = ship.time - cue.start;
    if (cue.id === phone && cue.reply == null && age > 0.46 && age < 3.12 && puffEvents[0] >= 0) {
      cue.reply = age;
      fx(863, 1015, 0.23, 0.102, 'sine', 0.73);
      fx(1114, 1520, 0.17, 0.08, 'sine', 0.81);
    }
    if (free && ship.event === 11) {
      // A towel close enough to the rim disappears down the tunnel.
      // Keep a late warning readable if the courier overtakes it.
      if (cue.id === towel && age < 1.38) cue.gate = -1;
      else cue.life = Math.min(cue.life, age + 0.23);
    }
    if (age >= cue.life || ship.state !== 0) cue = null;
  }

  // Seed the shower and the pocket galaxy once. An extra frame or a new
  // camera never consumes a random number from the flight itself.
  const scatter = Array.from({ length: 260 }, (_, i) => [
    (i * 0.61803398875) % 1,
    (i * 0.7548776662) % 1,
    (i * 0.351729) % 1,
  ]);
  function weather() {
    if (!cue || cue.id !== rain || scene !== 'play') return;
    const t = ship.time - cue.start;
    const light = ease(t / 0.79) * ease((cue.life - t) / 1.1);
    const s = lowMotion ? 0 : t;
    c.save();
    c.globalAlpha = light;
    const fog = c.createLinearGradient(0, 0, W, H * 0.16);
    fog.addColorStop(0, '#e347dc33');
    fog.addColorStop(0.28, '#538dff2d');
    fog.addColorStop(0.59, '#2836841a');
    fog.addColorStop(1, '#23d6ff41');
    c.fillStyle = fog;
    c.fillRect(0, 0, W, H);
    c.lineCap = 'round';
    const wind = clamp(ship.vx / 1200, -0.8, 0.8) * 0.16 + 0.19;
    const count = portrait ? 82 : 158;
    for (let i = 0; i < count; i++) {
      const [u, h, a] = scatter[i];
      const y = ((h + s * (0.43 + 0.75 * a)) % 1) * (H + 86 * U);
      const x = ((u + 1 - (y * wind) / W) % 1) * W;
      const len = (8 + 44 * a * a) * U;
      c.globalAlpha = light * (0.06 + a * a * 0.28);
      c.strokeStyle = i % 4 ? '#84f4ff' : '#ffbdfb';
      c.lineWidth = (0.65 + 1.17 * a) * U;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + len * wind, y - len);
      c.stroke();
      if (i % 11 === 2) gleam(x, y, 5 * U, '#b1fdff');
    }
    c.restore();
  }

  // Project the location of a heart impact or gate from the active camera.
  function project(v, x, y, z = 0) {
    if (v) {
      const p = v.point(x, y, z);
      return p.depth > 140 ? p : null;
    }
    const p = projectDepth(x - ship.scroll, y, z);
    const m = c.getTransform();
    return { x: (m.a * p.x + m.e) / D, y: (m.d * p.y + m.f) / D };
  }
  // Lettering lives in the glint or wake of its sender. A little dark ink
  // beneath the glow keeps it legible across a bright planetary limb.
  function writing(line, x, y, color, angle, progress, size = 23) {
    if (progress <= 0) return;
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    c.globalAlpha *= ease(progress);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = 'italic bold ' + size + 'px Georgia, serif';
    if (rear.enabled) {
      const m = c.getTransform();
      cue.ink = {
        x: m.e / D,
        y: m.f / D,
        half: (c.measureText(line).width * m.a) / (2 * D),
        alpha: c.globalAlpha,
      };
    }
    c.lineJoin = 'round';
    c.lineWidth = 4;
    c.shadowColor = '#03081f';
    c.shadowBlur = 8;
    c.strokeStyle = '#07132cdb';
    c.strokeText(line, 0, 0);
    c.shadowColor = color;
    c.shadowBlur = 10;
    c.fillStyle = color;
    c.fillText(line, 0, 0);
    c.shadowBlur = 0;
    c.fillStyle = '#fffcf0';
    c.fillText(line, 0, 0);
    c.restore();
  }

  function drizzle(t, u) {
    const flight = lowMotion ? 0.49 : u;
    const compact = portrait;
    const lead = compact ? 62 : 103;
    const x = lead + (flight - 0.5) * (compact ? 116 : 377);
    const y = -15 * sin(PI * flight) - 19 * flight;
    // Tiny rain beads hanging on the envelope's curved flight path.
    for (let i = 0; i < 31; i++) {
      const f = (i + 1) / 31,
        lag = f * (compact ? 169 : 275);
      const drop = lowMotion ? 0.45 : (f * 13 + t * 0.83) % 1;
      const px = x - 37 - lag,
        py = y + 17 + f * 19 + sin(f * 5) * 11 + drop * drop * 30;
      c.save();
      c.globalAlpha *= (1 - f) * 0.94;
      if (i % 5 === 1) gleam(px, py, 4 + (1 - drop) * 5, '#c7ffff');
      else {
        const r = (1 - drop) * 2.8 + 0.6;
        c.fillStyle = i % 3 ? '#a1faff' : '#f9b9ff';
        c.beginPath();
        c.ellipse(px, py, r, r * 1.6, 0.24, 0, tau);
        c.fill();
      }
      c.restore();
    }
    c.save();
    c.translate(x, y);
    c.rotate(-0.08 + 0.07 * cos(flight * PI));
    halo(0, 0, 147, '#65dafb', 0.36);
    drawRainbird(c, t, lowMotion);
    c.restore();
    writing(
      '…like tears in rain.',
      x - (compact ? 87 : 155),
      y + (compact ? 67 : 54),
      '#7af7ff',
      -0.095,
      (t - 0.48) / 0.7,
    );
  }

  function horizon(t, u, target) {
    const spin = lowMotion ? 0 : t;
    const pull = target && !lowMotion ? ease(Math.max((u - 0.59) / 0.41, 1.18 - target.distance / 380)) : 0;
    const a = spin * 1.34;
    c.translate(mix(30 * cos(a), target?.x ?? 0, pull), mix(17 * sin(a), target?.y ?? 0, pull));
    c.rotate(-0.19 + 0.23 * sin(a) + pull * 3.4);
    const size = 1 - 0.86 * pull;
    c.scale(size, size);
    halo(0, 0, 145, '#ffb153', 0.32);
    for (let i = 0; i < 13; i++) {
      const [f, h] = scatter[i];
      const phase = tau * h + spin * (0.38 + f);
      const x = cos(phase) * (122 + 24 * f),
        y = sin(phase) * (64 + 28 * f);
      gleam(x, y, 3.2 + 3 * f, i % 3 ? '#ffc271' : '#8deeff');
    }
    drawTowel(c, t, lowMotion);
  }
  // A real Heart pop answers the phone. Send a little echo back along the
  // line without redirecting the shot or changing its asteroid target.
  function answer(t, dx, dy) {
    if (cue.reply == null || lowMotion) return;
    const age = t - cue.reply;
    if (age < 0 || age > 1.8) return;
    const strength = ease(age / 0.18) * ease((1.8 - age) / 0.48);
    c.save();
    c.globalAlpha *= strength;
    for (let i = 0; i < 6; i++) {
      const progress = ease((age - i * 0.063) / 0.87);
      if (progress <= 0 || progress >= 1) continue;
      const x = mix(dx, 8, progress) - sin(progress * PI) * 64;
      const y = mix(dy, -6, progress) - sin(progress * PI) * 107;
      gleam(x, y, 10 - i, '#ffb9dc');
    }
    c.restore();
  }

  function ring(t) {
    const wave = lowMotion ? 0 : sin(t * 2.6);
    c.translate(0, -9 * wave);
    halo(0, 0, 144, '#ffb900', 0.3);
    drawMoonphone(c, t, lowMotion);
    if (cue.reply != null && t - cue.reply > 0.74) {
      const f = clamp((t - cue.reply - 0.74) / 1.06);
      c.save();
      c.globalAlpha *= ease(f * 6) * ease((1 - f) * 3);
      c.translate(55, lowMotion ? -51 : -34 - 54 * f);
      halo(0, 0, 41, '#fe6ebd');
      c.lineWidth = 3.5;
      c.strokeStyle = '#fff0bb';
      c.stroke(puffHeart);
      c.fillStyle = '#ff4380';
      c.fill(puffHeart);
      gleam(-9, -12, 6);
      c.restore();
    }
    writing('Phone home.', 0, 86, '#ffd891', -0.04, (t - 0.4) / 0.55);
  }
  function boarding(t, u) {
    const tilt = lowMotion ? 0 : 0.14 * cos(u * PI);
    c.translate(lowMotion ? 0 : 87 * (0.5 - u), lowMotion ? 0 : 15 * sin(u * tau));
    c.rotate(-0.115 + tilt);
    c.scale(1 - Math.abs(tilt) * 0.48, 1);
    // Red and blue traces catch up when the Doppler receiver locks.
    for (const dir of [-1, 1]) {
      const col = dir > 0 ? '#64f8ff' : '#ff8b67';
      halo(dir * 75, 0, 142, col, 0.34);
      c.save();
      c.strokeStyle = col;
      for (let j = 0; j < 3; j++) {
        const f = lowMotion ? 0.5 : (t * 1.15 + j / 3) % 1;
        c.lineWidth = 2.4 - 1.6 * f;
        c.globalAlpha *= 1 - 0.45 * f;
        c.beginPath();
        c.roundRect(-94 + dir * (13 + f * 46), -47, 188, 94, 12);
        c.stroke();
      }
      c.restore();
    }
    drawMultipass(c, t, lowMotion);
  }
  function tumble(t, u) {
    c.save();
    if (!lowMotion) {
      c.translate(14 * sin(4 * u), -67 + 126 * u);
      c.rotate(0.23 * sin(t * 2) - 0.14);
    }
    halo(0, 0, 135, '#ff7ac4', 0.28);
    drawPetunias(c, t, lowMotion);
    c.restore();
    writing('Oh no, not again.', 0, lowMotion ? 84 : 48 + 110 * u, '#f9acff', -0.055, (t - 0.37) / 0.6);
  }
  function geode(t, u) {
    const open = lowMotion ? 1 : ease((t - 0.18) / 0.96);
    const spin = lowMotion ? 0.7 : t;
    const glow = ease((t - 0.13) / 0.8);
    c.save();
    c.rotate(-0.27);
    halo(0, 0, 124, '#5914cc', 0.47);
    if (open > 0) {
      c.save();
      c.scale(open, open * 0.59);
      halo(0, 0, 159, '#6e75ff', 0.66);
      // A miniature spiral unwinds from inside the split stone.
      for (let i = 0; i < scatter.length; i++) {
        const [f, h, d] = scatter[i];
        const radius = 7 + 119 * f ** 1.25;
        const a =
          ((i % 3) * tau) / 3 + radius * 0.035 + spin * (0.38 + 26 / (radius + 18)) + (h - 0.5) * 1.03;
        const x = cos(a) * radius,
          y = sin(a) * radius + (d - 0.5) * 13;
        const color = i % 4 === 0 ? '#ffbccb' : i % 3 === 0 ? '#ffeca9' : '#8defff';
        const s = (1.8 + d * 1.6) * (1.12 - 0.5 * f);
        if (i % 13 === 0) gleam(x, y, 2.4 * s, color);
        else {
          c.fillStyle = color;
          c.beginPath();
          c.arc(x, y, s * 0.7, 0, tau);
          c.fill();
        }
      }
      halo(0, 0, 69, '#ffb8ed');
      halo(0, 0, 40, '#ffde81');
      gleam(0, 0, 26, '#fffada');
      c.restore();
    }
    for (const dir of [-1, 1]) {
      c.save();
      c.globalAlpha *= 1 - 0.84 * open;
      c.translate(dir * 112 * open, dir * 22 * open);
      c.rotate(dir * 0.7 * open);
      c.beginPath();
      c.moveTo(-2, -55);
      c.lineTo(13, -26);
      c.lineTo(-8, -5);
      c.lineTo(7, 8);
      c.lineTo(-6, 31);
      c.lineTo(4, 55);
      c.lineTo(dir * 61, 55);
      c.lineTo(dir * 61, -55);
      c.closePath();
      c.clip();
      sprite(art.rock2, 0, 0, 101);
      halo(0, 0, 49, '#ffb1d6', 0.79);
      c.restore();
    }
    c.restore();
    writing('It’s full of stars!', 0, 88, '#9bdeff', -0.075, glow);
  }

  function shoulder(t, u) {
    // Betelgeuse, Bellatrix, a three-star belt, Saiph and Rigel.
    const stars = [
      [-68, -52],
      [41, -66],
      [17, -10],
      [-3, 0],
      [-24, 11],
      [-48, 62],
      [68, 47],
    ];
    const lines = [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 4],
      [4, 0],
      [4, 5],
      [5, 6],
      [6, 2],
    ];
    const lit = lowMotion ? 1 : ease(t / 1.26);
    c.save();
    c.rotate(-0.14);
    c.lineCap = 'round';
    c.lineWidth = 1.5;
    c.strokeStyle = '#ffcb9289';
    for (let i = 0; i < lines.length; i++) {
      const [[x, y], [xx, yy]] = lines[i].map((index) => stars[index]);
      const p = clamp(lit * lines.length - i);
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(mix(x, xx, p), mix(y, yy, p));
      c.stroke();
    }
    stars.forEach(([x, y], i) => {
      const r = i === 0 ? 19 : i === 6 ? 15 : 9;
      const col = i === 0 ? '#ff6c48' : '#87eaff';
      halo(x, y, r * 3.3, col, 0.72);
      gleam(x, y, r, '#fffad9');
    });
    // The local couriers are folded paper planes with comet tails.
    if (!lowMotion) c.translate((u - 0.51) * 282, 9 * cos(t));
    for (let i = 0; i < 3; i++) {
      c.save();
      c.translate(-54 - i * 31, -55 + i * 20);
      c.rotate(-0.23);
      streak(0, 0, 98, 0, '#ff6a29', 8);
      streak(0, 0, 78, 0, '#fff1a7', 3.5);
      c.fillStyle = '#ffe897';
      c.beginPath();
      c.moveTo(-8, -9);
      c.lineTo(23, 0);
      c.lineTo(-6, 9);
      c.lineTo(0, 0);
      c.fill();
      c.fillStyle = '#ff7e55';
      c.beginPath();
      c.moveTo(-5, 5);
      c.lineTo(19, 0);
      c.lineTo(0, 0);
      c.fill();
      c.restore();
    }
    c.restore();
    writing('…off the shoulder of Orion.', 0, 90, '#ffaf70', -0.035, (t - 0.67) / 0.66, 21);
  }

  function paint(v) {
    if (!cue || scene !== 'play') return;
    cue.ink = null;
    const { id, life, gate, hit } = cue;
    const t = ship.time - cue.start,
      u = clamp(t / life);
    const fade = ease(t / (id === stars ? 0.15 : 0.52)) * ease((life - t) / 0.83);
    if (fade <= 0) return;
    const unit = portrait ? Math.min(W / 437, H / 801) : Math.min(W / 1220, H / 730);
    const sky = portrait ? H * 0.316 : H * 0.264;
    // Leave the flight line clear. Follow a hit from its real projected
    // position before it blossoms in the open sky off the pilot's wing.
    const p = v?.ship ?? project(null, ship.x + ship.scroll, ship.y, ship.z);
    const impact = hit ? project(v, hit.worldX, hit.y, hit.z) : null;
    let well = null;
    if (gate >= 0 && cue.system === trip.system) {
      well = project(v, field[gate * 6], field[gate * 6 + 1]);
      if (well) well.distance = distanceTo(gate);
    }
    if (!cue.side) {
      if (impact) cue.side = impact.x < W * 0.5 ? -1 : 1;
      else if (well) cue.side = well.x < W * 0.5 ? 1 : -1;
      else if (!free && !v) cue.side = 1;
      else cue.side = id === rain || id === orion ? -1 : 1;
    }
    const side = cue.side;
    let x = W * (0.5 + side * (portrait ? (id === rain ? 0 : 0.092) : 0.237));
    let y = sky;
    if (!v && Math.abs(p.x - x) < 178 * unit) {
      // Move across the sky when the pilot flies high on a narrow screen.
      const close = ease(1 - Math.abs(p.x - x) / (178 * unit));
      y += (p.y < sky ? 105 : -40) * unit * close * ease(1 - Math.abs(p.y - sky) / (188 * unit));
    }
    if (impact && t < 0.75 && !lowMotion) {
      const f = ease(t / 0.75);
      x = mix(clamp(impact.x, 0, W), x, f);
      y = mix(clamp(impact.y, 0, H), y, f);
    }
    const target = well ? { x: (well.x - x) / unit, y: (well.y - y) / unit, distance: well.distance } : null;
    c.save();
    c.setTransform(D, 0, 0, D, 0, 0);
    c.translate(x, y);
    c.scale(unit, unit);
    c.globalAlpha = fade;
    if (id === rain) drizzle(t, u);
    if (id === towel) horizon(t, u, target);
    if (id === phone) {
      answer(t, (p.x - x) / unit, (p.y - y) / unit);
      ring(t);
    }
    if (id === pass) boarding(t, u);
    if (id === flowers) tumble(t, u);
    if (id === stars) geode(t, u);
    if (id === orion) shoulder(t, u);
    c.restore();
  }
  // A waypoint can sweep over the writing during a tight orbit. Ease the
  // label clear, keeping the arrow on the correct side of the screen.
  function labelY(x, y, half, unit, side) {
    const ink = cue?.ink;
    if (!ink) return y;
    const dx = Math.abs(x - ink.x) - half - ink.half;
    // On a phone the sky is stacked vertically. Reserve the space below
    // the words for the destination and leave the instruments above free.
    if (portrait) {
      const room = Math.max(y, ink.y + 38 * unit);
      return mix(y, room, ink.alpha * ease(1 - dx / (65 * unit)));
    }
    const gap = (side ? 38 : 49) * unit;
    const weight = ease(1 - dx / (65 * unit)) * ease(2 - Math.abs(y - ink.y) / gap);
    const target = side ? Math.max(y, ink.y + gap) : Math.min(y, ink.y - gap);
    return mix(y, target, ink.alpha * weight);
  }
  return { reset, tick, weather, paint, labelY };
})();

const particles = [],
  notices = [],
  stampArt = [];
let flash = 0,
  shake = 0,
  hudState = '',
  msgTime = 0,
  msg = '';
function token(size) {
  const b = document.createElement('canvas');
  b.width = size;
  b.height = size;
  return b;
}
function makeStar() {
  const b = token(150),
    g = artContext(b);
  g.translate(75, 75);
  const gold = g.createLinearGradient(0, -50, 0, 50);
  gold.addColorStop(0, '#fffa8a');
  gold.addColorStop(0.54, '#ffc01b');
  gold.addColorStop(1, '#ff780c');
  const star = new Path2D();
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5 - Math.PI / 2,
      r = i % 2 ? 28 : 51;
    star.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  star.closePath();
  g.lineJoin = 'round';
  g.lineWidth = 15;
  g.fillStyle = gold;
  g.strokeStyle = '#a9520e';
  g.stroke(star);
  g.translate(0, -4);
  g.strokeStyle = '#fff9ab';
  g.lineWidth = 9;
  g.stroke(star);
  g.fill(star);
  g.fillStyle = '#ffefa3';
  g.beginPath();
  g.moveTo(0, -48);
  g.lineTo(-15, -21);
  g.lineTo(0, -5);
  g.lineTo(16, -22);
  g.lineTo(3, -18);
  g.fill();
  g.fillStyle = '#ff800c';
  g.beginPath();
  g.moveTo(0, 0);
  g.lineTo(28, 38);
  g.lineTo(0, 25);
  g.lineTo(-28, 38);
  g.fill();
  return b;
}
function makeStamp(index, whale = false) {
  const b = token(180);
  b.height = 208;
  const g = artContext(b);
  g.fillStyle = '#fff1ba';
  g.fillRect(0, 0, 180, 208);
  g.globalCompositeOperation = 'destination-out';
  for (let i = 9; i <= 210; i += 18)
    for (const [x, y] of [
      [i, 0],
      [i, 208],
      [0, i],
      [180, i],
    ]) {
      g.beginPath();
      g.arc(x, y, 5, 0, tau);
      g.fill();
    }
  g.globalCompositeOperation = 'source-over';
  const outer = [
    '#167c99',
    '#b73924',
    whale ? '#9b4788' : '#405289',
    '#167a55',
    '#256fb6',
    '#bc6323',
    '#167978',
    '#b44924',
    '#834bad',
    '#ac4667',
    '#116076',
  ][index];
  g.fillStyle = outer;
  g.fillRect(14, 14, 152, 180);
  g.drawImage(art.sky, 220, 210, 630, 550, 21, 21, 138, 126);
  g.save();
  g.beginPath();
  g.rect(21, 21, 138, 126);
  g.clip();
  const im = [art.saturn, art.ember, whale ? art.whale : art.home][index];
  const w = index === 0 ? 215 : whale ? 136 : 114,
    h = im ? (w * im.height) / im.width : 0;
  g.translate(90, 84);
  g.rotate(index === 0 ? -0.37 : 0);
  if (index < 3) g.drawImage(im, -w / 2, -h / 2, w, h);
  else if (index < 6) drawWorld(g, index + 12, 0, 0, 55, 0);
  else drawSystemIcon(g, index - 5, 0, 0, 57);
  g.restore();
  g.fillStyle = '#fff0bb';
  g.font = '700 31px Space, sans-serif';
  g.textAlign = 'center';
  g.fillText(String(index + 1).padStart(2, '0'), 90, 182);
  g.fillRect(31, 168, 24, 4);
  g.fillRect(125, 168, 24, 4);
  return b;
}
function stampIcon(i) {
  const b = token(100);
  b.height = 116;
  artContext(b).drawImage(stampArt[i], 0, 0, 100, 116);
  return b;
}
function burst(x, y, color, n, r, speed, z = 0) {
  for (let k = 0; k < n; k++) {
    const a = Math.random() * tau,
      v = speed * (0.3 + Math.random());
    const end = 0.32 + Math.random() * 0.4;
    particles.push({
      x,
      y,
      z,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      color,
      r: r * (0.4 + Math.random()),
      end,
      life: end,
    });
  }
}
function message(text, duration = 1.6) {
  msg = text;
  msgTime = ship.time + duration;
}
function onTick() {
  const { x, y, event, source, hearts, combo } = ship;
  const award = ship.award - (free ? trip.bonus + job.pay : 0);
  if (event === 0 || event === 20) return;
  const a = source * 6,
    px = field[a] - ship.scroll,
    py = field[a + 1];
  if (event === 5) {
    burst(x - 52 * (free ? trip.dx : 1), y - 52 * (free ? trip.dy : 0), '#85ffff', 19, 6, 137);
    return;
  }
  if (event === 1) {
    if (free && trip.echo > 0) {
      burst(px, py, '#ff746f', 10, 5, 129);
      if (notices.length < 4) notices.push({ x: px, y: py - 42, life: 0.63, text: '+' + award });
    }
    burst(px, py, '#ffe475', 8, 5, 109);
    fx(815 + combo * 120, 1420 + combo * 110, 0.145, 0.2);
  }
  if (event === 2) {
    shake = 12;
    flash = 0.4;
    fx(2500, 140, 0.67, 1.3, 'noise');
    fx(220, 43, 0.37, 0.76, 'triangle');
    burst(px, py, '#ff884a', 26, 9, 180);
    if (hearts > 0) message(hearts === 1 ? 'One heart left!' : 'Hull hit!   −1 heart', 1.25);
  }
  if (event === 3) {
    chime();
    fx(1690, 2770, 0.55, 0.18, 'triangle', 0.14);
    burst(px, py, '#fef4bd', 29, 7, 160);
    message(scenes[Math.floor(source / 216)] + ' stamp collected!');
  }
  if (event === 4) {
    shake = 4;
    fx(4000, 90, 0.5, 0.92, 'noise');
    fx(135, 47, 0.23, 0.49);
    burst(px, py, '#ff8947', 19, 10, 224);
    burst(px, py, '#8fffff', 12, 7, 174);
  }
  if (
    award &&
    !(free && event === 1 && trip.echo > 0) &&
    (event !== 1 || ship.chain === 7 || ship.chain === 13 || ship.chain === 19)
  ) {
    notices.push({ x: px, y: py - 42, life: 0.85, text: event === 1 ? '×' + combo : '+' + award });
  }
}
function updateEffects(dt) {
  for (const list of [particles, notices])
    for (let i = list.length - 1; i >= 0; i--) {
      const p = list[i];
      p.life -= dt;
      if (p.life <= 0) {
        list.splice(i, 1);
        continue;
      }
      p.x += dt * ((p.vx || 0) - (free ? 0 : ship.speed * 0.26));
      p.y += dt * (p.vy ?? -52);
    }
  shake *= Math.exp(-dt * 7);
  flash *= Math.exp(-dt * 6.5);
}
function drawEffects() {
  for (const p of particles) {
    c.globalAlpha = clamp(p.life * 4);
    c.fillStyle = p.color;
    const r = (p.r * p.life) / p.end;
    c.beginPath();
    c.arc(p.x, p.y, r, 0, tau);
    c.fill();
  }
  c.save();
  c.font = 'bold 25px Space';
  c.textAlign = 'center';
  c.lineWidth = 5;
  for (const n of notices) {
    c.globalAlpha = clamp(n.life * 4);
    c.strokeStyle = '#0a1a39';
    c.fillStyle = '#fff1a7';
    c.strokeText(n.text, n.x, n.y);
    c.fillText(n.text, n.x, n.y);
  }
  c.restore();
  c.globalAlpha = 1;
}
function classicRock(n, x, y, r, t) {
  c.save();
  c.translate(x, y);
  c.rotate(n * 3.19 + t * (n % 2 ? 0.37 : -0.46));
  sprite(art['rock' + ((n + Math.floor(n / 3)) % 3)], 0, 0, r * 2.39);
  c.restore();
}
function drawField() {
  const t = ship.time,
    width = viewWidth() + offset;
  for (let a = 0; a < field.length; a += 6) {
    const type = kind[a + 5];
    if (type < 1) continue;
    const x = field[a] - ship.scroll,
      y = field[a + 1],
      r = field[a + 2];
    if (x < -100 || x > width + 120) continue;
    if (type === 1) {
      const phase = t * 3 + a;
      halo(x, y, 41, '#ffc62b', 0.42 + 0.1 * Math.sin(phase));
      c.save();
      c.translate(x, y);
      c.rotate(0.14 * Math.sin(phase));
      sprite(art.star, 0, 0, 49 + 4 * Math.sin(phase));
      c.restore();
      if (Math.cos(phase) > 0.6) gleam(x + 12, y - 11, 6);
    } else if (type === 2) {
      halo(x, y, 1.45 * r, '#ff5e30', 0.38);
      if (a % 18 === 0) {
        c.save();
        c.translate(x, y);
        c.strokeStyle = '#ff8558';
        c.lineWidth = 2;
        c.setLineDash([6, 9]);
        c.lineDashOffset = -24 * t;
        c.beginPath();
        c.arc(0, 0, r + 16 + Math.sin(6 * t) * 2, 0, tau);
        c.stroke();
        c.restore();
      }
      classicRock(a / 6, x, y, r, t);
    } else if (type === 3) {
      halo(x, y, 89, '#ffdc68', 0.76);
      gleam(x - 35, y - 30, 15);
      c.save();
      c.translate(x, y);
      c.rotate(0.19 * Math.sin(t * 3));
      sprite(stampArt[Math.floor(a / (216 * 6))], 0, 0, 64);
      c.restore();
    }
  }
}
function updateHUD() {
  updateActions();
  const { score, combo, hearts, stamps, sector, scroll, charge, time } = ship;
  const now = [score, hearts, sector, combo, stamps].join();
  if (hudState !== now) {
    hudState = now;
    $('hearts').innerHTML = [0, 1, 2]
      .map((i) => '<svg class="' + (i < hearts ? '' : 'empty') + '"><use href="#heart"/></svg>')
      .join('');
    $('hearts').ariaLabel = hearts + ' hearts left';
    $('score').textContent = digits(score);
    $('combo').textContent = combo > 1 ? '×' + combo : '';
    if (!free) $('sector').textContent = '0' + (sector + 1) + '   /   ' + scenes[sector];
    for (let i = 0; i < (free ? stampCount() : 3); i++) {
      const secured = got[i];
      const b = $('stamps').children[i];
      b.style.opacity = secured ? 1 : 0.5;
      b.style.filter = secured ? 'none' : 'grayscale(1)';
    }
    $('stamps').ariaLabel = stamps + (free ? ' of ' + stampCount() + ' stamps' : ' of 3 stamps');
  }
  const pos = ((100 * scroll) / trackLength).toFixed(2) + '%';
  $('progress').style.width = pos;
  $('marker').style.left = pos;
  $('meter').firstElementChild.style.width = (100 * charge).toFixed(1) + '%';
  $('thrust').classList.toggle('charging', charge < 1);
  if (free) {
    galaxyHUD();
    if (rear.enabled) rearHud();
    return;
  }
  let caption = '';
  if (time < 5.5)
    caption = coarse
      ? 'Drag to steer  •  Tap Star dash to boost'
      : 'Arrow keys or WASD to steer  •  Space to dash';
  if (scroll > 2990 && scroll + ship.x < 3960 && kind[28 * 18 + 5] === 2 && ship.charge === 1)
    caption = coarse ? 'Hold Heart pop or tap Star dash' : 'X for hearts  •  Space to smash through';
  if (scroll > 6550 && scroll + ship.x < 7370) caption = 'Catch the stamp to refill a heart!';
  if (rockWarning()) caption = rockHint();
  if (time < msgTime) caption = msg;
  if ($('hint').textContent !== caption) $('hint').textContent = caption;
  if (rear.enabled) rearHud();
}
function flyArt() {
  sky(false);
  glimpses.weather();
  c.save();
  const s = scaleFlight();
  c.translate(0, H / 2);
  c.scale(s, s);
  c.translate(0, -360);
  if (shake > 0.12) c.translate(shake * Math.cos(ship.time * 108), shake * Math.sin(ship.time * 138));
  if (!free) worlds();
  const v = viewWidth(),
    t = ship.time;
  offset = free ? 0 : viewX();
  const arriving = scene === 'arrival' || scene === 'win';
  const w = arriving ? ease(ending / 1.6) : 0;
  let homeX = v * 0.78,
    homeY = 386;
  if (arriving || ship.scroll > trackLength - 1300) {
    if (!free) homeX += Math.max(0, trackLength - ship.scroll) * 0.77;
    homeY += Math.sin(t * 2 + ending * 2) * 7;
    halo(homeX, homeY, 346, '#ffdc76', 0.3);
    sprite(art.home, homeX, homeY, 405);
  }
  c.translate(-offset, 0);
  if (!free) {
    drawLiftWake();
    drawField();
    glimpses.paint();
    drawPuffs();
    drawEffects();
  }
  const boost = clamp(ship.dash * 6),
    spawn = ease((1.06 - t) / 1.06);
  const projection = free || arriving ? { x: ship.x, y: ship.y, scale: 1 } : shipProjection(ship.x, ship.y);
  const x = mix(free ? v * 0.5 : projection.x, offset + v * 0.324, w) - 210 * spawn + boost * 24;
  const y = mix(free ? 360 : projection.y, 352, w) + 4 * Math.sin((t + ending) * 3);
  const size = (164 + boost * 15 + 162 * w + spawn * 68) * projection.scale;
  if (ship.shield > 0 && !arriving) {
    c.save();
    c.strokeStyle = '#8de9ff';
    c.lineWidth = 2;
    c.globalAlpha = (0.46 + 0.33 * Math.sin(t * 28)) * clamp(ship.shield * 4);
    c.beginPath();
    c.arc(x, y, 85, 0, tau);
    c.stroke();
    halo(x, y, 99, '#44e9fe', 0.4);
    c.restore();
  }
  c.save();
  c.translate(x, y);
  if (free || arriving || !drawBank(size, cam.pitch - 0.057, boost, 1))
    pippa(0, 0, size, mix(0.27 + (free ? 0 : cam.pitch), 0.04, w) - 0.14 * spawn, boost, t + ending);
  c.restore();
  if (!free && !arriving) drawOverpass();
  if (free && ending < 0.5) {
    c.fillStyle = 'rgba(255,235,174,' + (1 - ending * 2) + ')';
    c.fillRect(0, -H / s, v, (2 * H) / s);
  }
  if (ending > 1 && arriving) {
    const a = ease((ending - 1) / 1.55),
      dest = homeX + offset + 61;
    const lx = mix(x + 43, dest, a),
      ly = mix(y + 30, homeY - 27, a) - 172 * Math.sin(a * Math.PI);
    if (a < 1) {
      for (let j = 1; j < 12; j++) {
        const s = Math.max(0, a - 0.013 * j);
        gleam(mix(x + 43, dest, s), mix(y + 30, homeY - 27, s) - 172 * Math.sin(s * Math.PI), 6 - 0.48 * j);
      }
      sprite(art.post, lx, ly, 134 - 80 * a);
    } else {
      const dt = ending - 2.55;
      if (dt < 0.9) {
        c.globalAlpha = clamp(1 - dt / 0.9);
        for (let i = 0; i < 14; i++) {
          gleam(dest + Math.sin(i * 2.4) * dt * 175, ly + Math.cos(i * 2.4) * dt * 175, 10);
        }
        c.globalAlpha = 1;
      }
    }
  }
  c.restore();
  if (!arriving) nearStars();
  if (flash > 0.004) {
    c.fillStyle = 'rgba(255,77,39,' + flash + ')';
    c.fillRect(0, 0, W, H);
  }
}

let seed = 918255;
function random() {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
}
const dust = Array.from({ length: 165 }, () => [random(), random(), random(), random()]);
const sparkles = [
  [0.08, 0.32, 9],
  [0.16, 0.19, 7],
  [0.052, 0.58, 10],
  [0.486, 0.25, 7],
  [0.552, 0.11, 10],
  [0.402, 0.81, 12],
  [0.324, 0.92, 6],
  [0.093, 0.762, 5],
  [0.908, 0.382, 11],
  [0.73, 0.19, 9],
  [0.971, 0.655, 7],
  [0.65, 0.892, 5],
  [0.86, 0.877, 12],
  [0.529, 0.587, 8],
  [0.239, 0.107, 4],
];
function sprite(im, x, y, w, h = (w * im.height) / im.width) {
  c.drawImage(im, x - w / 2, y - h / 2, w, h);
}
function halo(x, y, r, color, alpha = 1) {
  c.save();
  c.globalAlpha *= alpha;
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, color.slice(0, 7) + '00');
  c.fillStyle = g;
  c.fillRect(x - r, y - r, r * 2, r * 2);
  c.restore();
}
function gleam(x, y, r, col = '#fff0c1') {
  halo(x, y, r * 2, col, 0.27);
  c.save();
  c.translate(x, y);
  c.fillStyle = col;
  c.beginPath();
  c.moveTo(0, -r * 1.35);
  for (let i = 0; i < 4; i++) {
    c.quadraticCurveTo(r * 0.025, -r * 0.05, i % 2 ? r * 1.35 : r, 0);
    c.rotate(Math.PI / 2);
  }
  c.fill();
  c.restore();
}
function streak(x, y, len, angle, color, width) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  const g = c.createLinearGradient(-len, 0, 0, 0);
  g.addColorStop(0, color + '00');
  g.addColorStop(1, color);
  c.fillStyle = g;
  c.beginPath();
  c.moveTo(-len, 0);
  c.lineTo(0, -width);
  c.lineTo(0, width);
  c.fill();
  c.restore();
}
// Bake a broad blue ion trail and a hot central plume into one additive texture.
function makePlume() {
  const b = token(768);
  b.height = 300;
  const g = artContext(b),
    im = g.createImageData(b.width, b.height);
  for (let y = 0; y < b.height; y++)
    for (let x = 0; x < b.width; x++) {
      const u = x / b.width,
        v = (y / b.height - 0.5) * 2;
      const radius = 0.07 + 0.27 * u + 0.022 * Math.sin(u * 19);
      const d = (v * v) / (radius * radius);
      const gas = u ** 1.3 * (0.9 + 0.08 * Math.sin(u * 30 + v * 80)) * 0.71 * Math.exp(-d * 0.34);
      const core = 1.36 * u ** 1.55 * Math.exp(-d * 2.7);
      const at = (y * b.width + x) * 4;
      im.data[at] = 255 * core + 17 * gas;
      im.data[at + 1] = 273 * core + 225 * gas;
      im.data[at + 2] = 239 * core + 315 * gas;
      im.data[at + 3] = 255;
    }
  g.putImageData(im, 0, 0);
  return b;
}
function jet(x, y, width, length, angle, power) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  const flicker = 1 + 0.024 * Math.sin(clock * 31) + 0.02 * Math.sin(clock * 50);
  c.scale(length * flicker * (1 + power * 0.65), width * (1 + power * 0.12));
  c.globalCompositeOperation = 'lighter';
  c.drawImage(art.plume, -1.34, -1.27, 1.36, 2.54);
  c.restore();
}
let winkAt = -10;
function pippa(x, y, size, angle, power = 0, t = clock, throttle = 1) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.scale(size / 1000, size / 1000);
  c.translate(-493, -520);
  if (power) {
    halo(470, 520, 710, '#4efaff', 0.5 * power);
    c.globalAlpha *= power * 0.85;
    for (let i = 0; i < 12; i++)
      streak(375, 250 + i * 45, 950 + 0.46 * size + 210 * Math.cos(clock * 35 + i), -0.4, '#aafcff', 5);
    c.globalAlpha = 1;
  }
  jet(253, 717, 150, 630 * throttle, -0.396, power);
  jet(269, 850, 75, 570 * throttle, -0.39, power);
  for (let i = 0; i < 16; i++) {
    const u = (t * 1.4 + dust[i][1]) % 1,
      off = dust[i][2] * 175 - 68;
    c.globalAlpha = (1 - u) * 0.74 * throttle;
    streak(
      235 - u * 650 * throttle,
      720 + (u * 275 + off) * throttle,
      (45 + u * 145) * throttle,
      -0.399,
      i % 4 ? '#aafcff' : '#ffb25f',
      1.8,
    );
  }
  c.globalAlpha = 1;
  const wink = clock - winkAt;
  let f = Math.floor(t * 16) % 48;
  if (scene === 'title' && wink < 0.8) f = 48 + Math.floor(wink * 15);
  if (scene === 'play' && ship.dash > 0)
    f = 60 + Math.round(clamp(1 - ship.dash / (free ? 0.41 : 0.57)) * 11);
  if (scene === 'play' && ship.shield > 1.63) f = 33;
  if (scene === 'arrival' && ending > 2.6 && ending < 3.4) f = 48 + Math.floor((ending - 2.6) * 15);
  c.drawImage(frames[f] || frames[0], 0, 0, 1000, 1000);
  c.globalCompositeOperation = 'lighter';
  halo(218, 727, 95, '#52dfff', 0.36);
  halo(245, 853, 65, '#46daff', 0.36);
  gleam(927, 436, 24 + 6 * Math.sin(t * 5), '#84feff');
  halo(927, 436, 79, '#75eaff', 0.27);
  halo(187, 562, 25, '#84feff', 0.5);
  if (scene === 'title' && wink < 1.32) {
    c.globalCompositeOperation = 'source-over';
    for (let i = 0; i < 3; i++) {
      const u = clamp(wink * 1.14 - 0.21 * i);
      if (u <= 0 || u >= 1) continue;
      const sz = 42 * (1 + 0.18 * i) * Math.sin(Math.PI * u) ** 0.5;
      c.font = 'bold ' + sz + 'px Space, sans-serif';
      c.fillStyle = '#ff5949';
      c.strokeStyle = '#ffdc86';
      c.lineWidth = 3;
      c.globalAlpha = clamp((1 - u) * 5);
      const hx = 238 - 124 * u + 49 * Math.sin(6 * u + i),
        hy = 343 - 215 * u;
      c.strokeText('♥', hx, hy);
      c.fillText('♥', hx, hy);
    }
  }
  c.restore();
}
// The paper air mail formation trails the Skylark on the original one-sheet.
function paperPlane(x, y, size) {
  c.save();
  c.translate(x, y);
  c.rotate(-0.53);
  c.scale(size / 70, size / 70);
  streak(-17, 5, 222, 0, '#ffb044', 1.6);
  streak(-28, -7, 309, 0, '#fb643b', 1.1);
  c.fillStyle = '#ffecb6';
  c.beginPath();
  c.moveTo(-32, -13);
  c.lineTo(35, 0);
  c.lineTo(-32, 13);
  c.lineTo(-19, 0);
  c.fill();
  c.fillStyle = '#ec6926';
  c.beginPath();
  c.moveTo(-19, 0);
  c.lineTo(35, 0);
  c.lineTo(-32, 13);
  c.fill();
  c.fillStyle = '#b23123';
  c.beginPath();
  c.moveTo(-19, 0);
  c.lineTo(12, 0);
  c.lineTo(-14, 4);
  c.fill();
  c.restore();
}
function sky(menu) {
  const dist = menu ? 0 : ship.scroll / trackLength;
  const w = Math.max(W, H * 2) * 1.03,
    h = w / 2;
  const left = (W - w) * (menu ? 0.69 : 0.06 + 0.9 * dist);
  c.drawImage(art.sky, left, H - h, w, h);
  if (!menu) {
    const glow = Math.exp(-((dist - 0.51) ** 2) * 50);
    c.fillStyle = 'rgba(69,12,56,' + 0.45 * glow + ')';
    c.fillRect(0, 0, W, H);
    halo(W * 0.81, H * 0.95, H, '#ef411e', glow * 0.42);
    halo(W * 0.72, H * 0.5, H, '#9942ba', ease((dist - 0.63) * 4) * 0.26);
  }
  const time = menu ? clock : ship.time;
  const speed = menu ? time * 6 : ship.scroll * 0.4;
  for (let i = 0; i < dust.length; i++) {
    const [a, b, z, f] = dust[i],
      u = U * (0.7 + z);
    const x = ((((a - (speed * z * u) / W) % 1) + 1) % 1) * W,
      y = b * H;
    c.globalAlpha = 0.38 + 0.49 * (0.5 + 0.5 * Math.sin(time * (2 + 3 * f) + 20 * a));
    c.fillStyle = i % 3 ? '#e7faff' : '#ffda88';
    if (ship.dash > 0 && !menu) c.fillRect(x, y, 34 * z * u, 1.3 * u);
    else {
      c.beginPath();
      c.arc(x, y, (0.4 + f * 0.79) * u, 0, tau);
      c.fill();
    }
  }
  c.globalAlpha = 1;
  for (const [x, y, r] of sparkles) {
    gleam(W * ((x + 1 - dist * 0.17) % 1), y * H, U * r * (0.91 + 0.25 * Math.sin(time * 2.7 + 50 * x)));
  }
  for (let i = 0; i < 7; i++) {
    const phase = (time * 0.037 + 0.173 * i) % 1;
    const x = ((((0.19 * i - 0.56 + phase * 1.8) % 1) + 1) % 1) * W;
    const y = ((((i * 0.311 + 1 - phase * 1.24) % 1) + 1) % 1) * H;
    c.globalAlpha = 0.55 + 0.3 * Math.sin(phase * Math.PI);
    streak(x, y, (78 + 55 * dust[i][0]) * U, -0.575, '#ffd182', U * 0.77);
    gleam(x, y, 3.8 * U);
    c.globalAlpha = 1;
  }
}
function globe(img, x, y, size, angle, color, opacity = 1) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.globalAlpha *= opacity;
  const r = (img === art.saturn ? 0.25 : 0.46) * size;
  halo(-r * 0.21, -r * 0.27, r * 1.45, color, 0.34);
  sprite(img, 0, 0, size);
  c.restore();
}
function titleArt() {
  const t = clock;
  sky(true);
  if (portrait) {
    globe(art.saturn, 0.85 * W, 0.334 * H, 226 * U, -0.14, '#5cf5ff');
    globe(art.ember, 0.125 * W, 0.582 * H, 69 * U, 0, '#ff7958');
    pippa(
      W * 0.52,
      H * 0.526 + 4 * U * Math.sin(t * 2),
      Math.min(W * 0.97, H * 0.51),
      -0.03 + 0.022 * Math.sin(t * 1.9),
    );
    paperPlane(0.84 * W, H * 0.678, 38 * U);
    return;
  }
  const mid = W / 2,
    level = H * 0.5;
  globe(art.saturn, mid + 477 * U, level - 170 * U + U * 5 * Math.cos(t * 0.55), 420 * U, -0.14, '#5cefff');
  globe(art.ember, mid - 125 * U, level - 248 * U + U * 3 * Math.cos(t * 0.8), 82 * U, 0, '#ff794d');
  // A low fly-by, with the nose beacon just below the rings.
  const shift = Math.sin(t * 1.49);
  pippa(
    mid + 302 * U + shift * 7 * U,
    level + 22 * U + Math.sin(t * 1.97) * 8 * U,
    638 * U,
    -0.036 + 0.024 * Math.cos(t * 1.5),
  );
  const lead = 8 * Math.sin(t * 1.7);
  for (const [x, y, s] of [
    [535, 175, 46],
    [456, 214, 58],
    [469, 254, 31],
  ]) {
    paperPlane(mid + (x + lead) * U, level + (y - lead * 0.5) * U, s * U);
  }
}
function worlds() {
  let d = ship.scroll;
  const w = viewWidth();
  if (d < 11000) globe(art.saturn, w * 0.81 - d * 0.123, 251, 763, -0.19, '#75e4ff', 0.68);
  if (d < 8200) globe(art.ember, w * 0.42 - d * 0.089, 536, 139, 0.23, '#e47845', 0.64);
  if (d > 3650 && d < 20800) globe(art.ember, w * 0.79 - (d - 9640) * 0.155, 510, 640, -0.4, '#fe7035', 0.7);
  if (d > 12800) globe(art.saturn, w * 0.85 - (d - 18600) * 0.144, 453, 1024, 0.36, '#6be8ff', 0.54);
  if (d > 21100) globe(art.ember, w * 0.79 - (d - 23400) * 0.219, 183, 94, 0.12, '#ffc586', 0.48);
}

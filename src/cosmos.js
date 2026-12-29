// The big bodies have a unit radius of 100. Their slow-varying detail is
// baked once. Plasma, transient prominences and infalling dust move in real time.
const drawCosmos = (() => {
  const tau = 2 * Math.PI,
    { sin, cos, sqrt, exp } = Math;
  const cache = new Map();
  function prng(seed) {
    return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  }
  function texture(w, h, scale, paint) {
    const canvas = document.createElement('canvas');
    canvas.width = w * scale;
    canvas.height = h * scale;
    const c = artContext(canvas);
    c.scale(scale, scale);
    c.translate(w / 2, h / 2);
    paint(c);
    return canvas;
  }
  function halo(c, x, y, r, color) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, color.slice(0, 7) + '00');
    c.fillStyle = g;
    c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  function stroke(c, ink, width, opacity) {
    c.globalAlpha = opacity;
    c.strokeStyle = ink;
    c.lineWidth = width;
    c.stroke();
  }
  // Seamless scalar noise. Domain warping bends wisps along the solar surface.
  function photosphere(c) {
    const rnd = prng(393),
      data = Float32Array.from({ length: 65536 }, () => rnd() - 0.5);
    function noise(x, y) {
      const col = Math.floor(x),
        row = Math.floor(y);
      let u = x - col,
        v = y - row;
      u *= u * (3 - 2 * u);
      v *= v * (3 - 2 * v);
      const n = (col + row * 256) & 65535;
      return (
        (data[n] * (1 - u) + data[(n + 1) & 65535] * u) * (1 - v) +
        (data[(n + 256) & 65535] * (1 - u) + data[(n + 257) & 65535] * u) * v
      );
    }
    const size = c.canvas.width,
      image = c.createImageData(size, size);
    for (let j = 0; j < size; j++)
      for (let i = 0; i < size; i++) {
        const x = (2 * i) / size - 1,
          y = (2 * j) / size - 1;
        const d = x * x + y * y;
        if (d > 1) continue;
        const z = sqrt(1 - d),
          u = (4 * x) / (1 + z),
          v = (4 * y) / (1 + z);
        const swirl = noise(u * 2, v * 2) * 0.28 + noise(u * 6, v * 6) * 0.08;
        const a = u + swirl,
          b = v + noise(v, u) * 0.34 + swirl * 0.5;
        const patches = noise(a, b) * 0.7 + noise(4 * a, 4 * b) * 0.38;
        const cells = noise(12 * a, 12 * b) * 0.25 + noise(33 * u, 33 * v) * 0.23 + (rnd() - 0.5) * 0.11;
        const bright = 0.4 + z * 0.37 - 0.15 * x - 0.12 * y + patches + cells;
        const rim = exp(-z * 10),
          h = 4 * (i + j * size);
        image.data[h] = 220 + bright * 134 + rim * 180;
        image.data[h + 1] = 24 + bright * 205 + rim * 155;
        image.data[h + 2] = 9 + Math.max(0, bright - 0.61) * 154 + rim * 106;
        image.data[h + 3] = 255;
      }
    c.putImageData(image, 0, 0);
  }
  function corona(c) {
    const rnd = prng(2341);
    c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 1900; i++) {
      const a = rnd() * tau,
        h = 100 + rnd() ** 3 * (14 + 44 * (0.5 + 0.5 * sin(a * 8)));
      const b = a + 0.1 * sin(a * 18) + rnd() * 0.03;
      c.beginPath();
      c.moveTo(cos(a) * 96, sin(a) * 96);
      c.quadraticCurveTo(cos(a) * 108, sin(a) * 108, cos(b) * h, sin(b) * h);
      stroke(c, i % 5 ? '#ff7313' : '#fff79d', 0.2 + rnd() * 1.3, 1.9 / (h - 82));
    }
  }
  function bakeSun() {
    if (!cache.has(25))
      cache.set(25, {
        disc: texture(200, 200, 2, photosphere),
        rays: texture(328, 328, 1.5, corona),
      });
    return cache.get(25);
  }
  // Start warming this texture on the title scene when the browser is idle.
  if (typeof requestIdleCallback === 'function') requestIdleCallback(bakeSun);
  function sun(c, t, icon) {
    const a = bakeSun();
    c.save();
    c.globalCompositeOperation = 'lighter';
    halo(c, 0, 0, 215, '#ff630268');
    halo(c, 0, 0, 141, '#ff7901ac');
    halo(c, 0, 0, 119, '#ffc01af6');
    c.rotate(t * 0.016);
    c.drawImage(a.rays, -164, -164, 328, 328);
    c.rotate(t * -0.04);
    c.globalAlpha = 0.68;
    c.drawImage(a.rays, -164, -164, 328, 328);
    c.restore();
    c.save();
    c.rotate(-0.021 * t);
    c.drawImage(a.disc, -100, -100, 200, 200);
    c.restore();
    c.beginPath();
    c.arc(0, 0, 99.5, 0, tau);
    stroke(c, '#fffaaa', 1.25, 1);
    if (icon) return;
    c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4 - 0.021 * t,
        size = i % 4 === 0 ? 1 : 0.39 + 0.18 * sin(i + 1.9);
      const phase = t * (0.84 + 0.067 * i) + i * 8.9,
        h = (18 + 11 * cos(phase)) * size;
      c.save();
      c.rotate(a);
      c.translate(0, -100);
      halo(c, 0, 1, 29 * size, '#ff971587');
      halo(c, -7, 4, 10 * size, '#ffef76b0');
      for (let j = 0; j < 8; j++) {
        const w = (12 + j * 0.7) * size;
        c.beginPath();
        c.moveTo(-w * 0.8, 4);
        c.bezierCurveTo(
          -w + sin(i) * h * 0.5,
          -h * 0.93,
          w + 5 * sin(phase + j),
          -h * (1.22 - 0.1 * j),
          w,
          4,
        );
        stroke(c, '#ff510b', 5, 0.09);
        stroke(c, j % 3 === 0 ? '#fff39c' : '#ff8913', 0.48, 0.5);
      }
      for (let j = 0; j < 8; j++) {
        const f = (t * 0.35 + i * 0.311 + j * 0.317) % 1;
        c.fillStyle = '#ffae30';
        c.globalAlpha = 1 - f;
        c.beginPath();
        c.arc(11 * sin(j * 9 + i + f * 2), 3 - f * h * 1.65, 0.3 + 0.8 * (1 - f), 0, tau);
        c.fill();
      }
      c.restore();
    }
  }
  const ice = ['#3c42ee', '#b745ff', '#baa2ff', '#70ffff', '#249eff'];
  const flame = ['#de1a47', '#ff691e', '#ffca63', '#fff9ac', '#ff9e1a'];
  // The far side of the disk is lensed over the top of the shadow.
  // Its inverted, compressed reflection appears below.
  function bend(c, r, inverted) {
    const h = inverted ? -(104 + (r - 100) * 0.115) : 105 + (r - 100) * 0.36;
    const edge = inverted ? -0.04 * r : 0.08 * r;
    const w = 104 + (r - 100) * 0.15;
    c.beginPath();
    c.moveTo(-r, 0);
    c.bezierCurveTo(-r, -edge, -1.15 * w, -edge, -0.925 * w, -0.43 * h);
    c.bezierCurveTo(-0.71 * w, -0.9 * h, -0.46 * w, -h, 0, -h);
    c.bezierCurveTo(0.46 * w, -h, 0.71 * w, -0.9 * h, 0.925 * w, -0.43 * h);
    c.bezierCurveTo(1.15 * w, -edge, r, -edge, r, 0);
  }
  function hole(c, p) {
    const rnd = prng(737);
    const plasma = c.createLinearGradient(-230, 0, 230, 0);
    p.forEach((v, i) => plasma.addColorStop(i / 4, v));
    c.beginPath();
    c.arc(0, 0, 103, 0, tau);
    c.fillStyle = '#020012';
    c.fill();
    c.globalCompositeOperation = 'lighter';
    halo(c, 0, 0, 242, p[0] + '69');
    for (let i = 0; i < 270; i++) {
      const r = 109 + 173 * rnd();
      const f = 1 - (r - 109) / 173;
      bend(c, r, false);
      stroke(c, i % 3 ? p[0] : p[1], 11, 0.013 * f);
      stroke(c, i % 7 ? plasma : p[1], 0.48 + rnd() * 1.25, 0.25 * f * rnd());
      bend(c, r, true);
      stroke(c, i % 3 ? p[0] : p[1], 0.3 + rnd() * 0.8, 0.16 * f * rnd());
    }
    c.globalCompositeOperation = 'source-over';
    c.globalAlpha = 1;
    c.beginPath();
    c.arc(0, 0, 100, 0, tau);
    c.fillStyle = '#010008';
    c.fill();
    c.globalCompositeOperation = 'lighter';
    for (const [w, alpha] of [
      [41, 0.04],
      [21, 0.05],
      [11, 0.14],
      [6, 0.2],
      [2, 0.95],
    ])
      stroke(c, plasma, w, alpha);
    for (let i = 0; i < 190; i++) {
      const r = 109 + 168 * rnd();
      const f = 1 - (r - 109) / 168;
      c.beginPath();
      c.ellipse(0, 0, r, 0.176 * r, 0, 0, Math.PI);
      stroke(c, p[0], 14, 0.024 * f);
      stroke(c, i % 4 ? plasma : p[1], 0.3 + rnd() * 1.5, 0.33 * f * rnd());
    }
    c.globalAlpha = 1;
    c.save();
    c.translate(100, 22);
    c.rotate(-0.07);
    c.scale(1, 0.132);
    halo(c, 0, 0, 173, p[3] + '68');
    c.restore();
    halo(c, 130, 21, 59, p[3] + '6a');
    halo(c, 119, 19, 17, p[3]);
  }
  function singularity(c, id, t, icon) {
    const p = id === 23 ? ice : flame;
    if (!cache.has(id))
      cache.set(
        id,
        texture(600, 490, 1.5, (c) => hole(c, p)),
      );
    halo(c, 0, 0, 298, p[0] + '41');
    c.rotate(id === 23 ? -0.32 : 0.26);
    c.drawImage(cache.get(id), -300, -245, 600, 490);
    if (icon) return;
    c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 67; i++) {
      const r = 113 + ((i * 83) % 157);
      const a = ((t * 222) / r + i * 2.4) % tau;
      c.beginPath();
      if (a < Math.PI) {
        c.ellipse(0, 0, r, r * 0.176, 0, a, Math.min(Math.PI, a + 0.47));
      } else {
        const h = 105 + (r - 100) * 0.36;
        c.ellipse(0, 0, 100 + (r - 100) * 0.166, h, 0, a, Math.min(a + 0.34, tau));
      }
      stroke(c, p[i % 5], 0.7 + 0.66 * cos(i), Math.abs(sin(a)) * 0.52);
    }
    for (let i = 0; i < 84; i++) {
      const f = (t * (0.19 + 0.051 * sin(i * 7)) + i * 0.618) % 1,
        r = 285 - 183 * f;
      const a = i * 1.93 + (id - 23) * 2 + 0.14 * cos(i * 83) + f * (2 + 3 * f);
      const x = cos(a) * r,
        y = sin(a) * r;
      c.beginPath();
      c.arc(0, 0, r, a - 0.007 - f ** 3 * 0.36, a);
      const alpha = sin(Math.PI * f);
      stroke(c, p[i % 5], 1.12, alpha * 0.79);
      c.fillStyle = p[3];
      c.globalAlpha = alpha;
      c.beginPath();
      c.arc(x, y, 0.55 + (i % 7 === 0 ? 1.5 : 0.33), 0, tau);
      c.fill();
      if (i % 7 === 0) {
        halo(c, x, y, 15, p[1] + 'a8');
        c.beginPath();
        c.moveTo(x, y - 6);
        c.quadraticCurveTo(x, y, x + 5, y);
        c.quadraticCurveTo(x, y, x, y + 6);
        c.quadraticCurveTo(x, y, x - 5, y);
        c.quadraticCurveTo(x, y, x, y - 6);
        c.fillStyle = p[3];
        c.fill();
      }
    }
  }
  return function drawCosmos(ctx, id, x, y, r, t) {
    ctx.save();
    if (r < 40) ctx.imageSmoothingQuality = 'medium';
    ctx.translate(x, y);
    ctx.scale(r / 100, r / 100);
    if (id === 25) sun(ctx, t, r < 40);
    else singularity(ctx, id, t, r < 40);
    ctx.restore();
  };
})();

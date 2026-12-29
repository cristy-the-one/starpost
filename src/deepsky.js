// The outer skies share a seeded noise field, but each has its own cloud
// geometry and stellar wind. Only the lights and foreground wisps animate.
const { drawDeepSky, drawStarCore } = (() => {
  const tau = Math.PI * 2,
    { sin, cos, hypot, sqrt, exp, abs, max, min } = Math;
  const atlases = new Map(),
    cores = new Map();
  const colors = [
    null,
    ['#0158f6', '#18fff2', '#75ffbb', '#deffff'],
    ['#f2180a', '#ff5e0d', '#ffcd48', '#fff9c6'],
    ['#7800ff', '#765cff', '#e585ff', '#eaffff'],
    ['#ed0b72', '#ff569d', '#ffcc44', '#fff7a4'],
    ['#ff811c', '#ffc54c', '#fff49f', '#ffffed'],
  ];
  function random(seed) {
    return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  }
  function canvas(w, h) {
    const b = document.createElement('canvas');
    b.width = w;
    b.height = h;
    return artContext(b);
  }
  function glow(c, x, y, r, tint) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, tint);
    g.addColorStop(1, tint.slice(0, 7) + '00');
    c.fillStyle = g;
    c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  function stroke(c, tint, w, alpha) {
    c.globalAlpha = alpha;
    c.strokeStyle = tint;
    c.lineWidth = w;
    c.stroke();
  }
  const lattice = Float32Array.from({ length: 65536 }, random(7481));
  function noise(x, y) {
    const i = Math.floor(x),
      j = Math.floor(y),
      k = (i + j * 256) & 65535;
    let u = x - i,
      v = y - j;
    u *= u * (3 - 2 * u);
    v *= v * (3 - 2 * v);
    return (
      (lattice[k] * (1 - u) + lattice[(k + 1) & 65535] * u) * (1 - v) +
      (lattice[(k + 256) & 65535] * (1 - u) + lattice[(k + 257) & 65535] * u) * v -
      0.5
    );
  }
  function cloud(x, y) {
    return (
      noise(x, y) +
      0.52 * noise(2.1 * x, 2.1 * y) +
      0.27 * noise(x * 4.32, y * 4.32) +
      0.14 * noise(x * 8.74, y * 8.74)
    );
  }
  const gauss = (a) => 1 / (1 + a * a);
  function paintSkyBand(job, rows) {
    const { id, n, w, h, img, ctx } = job;
    const end = min(h, n + rows),
      arr = img.data;
    let k = 4 * w * n;
    for (let j = n; j < end; j++) {
      const y = (j / h - 0.5) * 1.25;
      for (let i = 0; i < w; i++) {
        const x = (i / w) * 2 - 1;
        const u = x * 2.7 + id * 16,
          v = y * 2.7 + id * 21;
        const a = cloud(u, v),
          b = cloud(v - 8, u + 7);
        const delta = 0.37 * b + 0.13 * a;
        const f = cloud(u * 3 + 1.85 * b, v * 3 - 1.6 * a);
        const thread = cloud(u * 14 + f * 2.3, v * 14 + b * 5);
        const light = max(0.08, 0.84 + 0.76 * a + 0.56 * f + 0.36 * thread);
        const dust = lattice[(k / 4) & 65535] * 2.8;
        let red, green, blue;
        if (id === 1) {
          const ridge = y + 0.29 + 0.12 * sin(5 * x) + 0.046 * sin(17 * x) + 0.24 * delta;
          const fold = light * gauss(ridge * 16);
          const sea = light * gauss(11 * (y - 0.52 + 0.39 * x + 0.48 * delta + 0.05 * f));
          const curtain = gauss((y + 0.34) * 6) * gauss((x + 0.38) * 2);
          red = 3 + 6 * sea + 8 * fold + 7 * light;
          green = 12 + 45 * sea + 62 * fold + 18 * light + 43 * curtain;
          blue = 29 + 123 * sea + 47 * fold + 21 * light + 33 * curtain;
        } else if (id === 2) {
          const r = sqrt((x + 0.64) ** 2 + (y - 0.32) ** 2);
          const arch = gauss((r - 0.61 + 0.25 * delta + 0.036 * f) * 24);
          const flare = gauss((y - 0.17 + 0.45 * x + 0.13 * sin(6 * x) + 0.4 * delta + 0.046 * f) * 10);
          const fire = (arch + 0.84 * flare) * light;
          red = 18 + 33 * light + 98 * fire;
          green = 5 + 9 * light + 27 * fire ** 1.5;
          blue = 19 + 13 * light + 6 * fire ** 2;
        } else if (id === 3) {
          const shard = abs(abs(2 * x + 0.6 * y) - abs(x - y * 1.5));
          const fan = gauss((y - 0.59 * x + 0.11 * sin(x * 5) + 0.19 * delta) * 14) * light;
          const arc = gauss((shard - 0.72 + 0.08 * a) * 6) * (0.65 + 0.4 * f);
          red = 14 + 20 * light + 76 * fan + 17 * arc;
          green = 7 + 10 * light + 15 * fan + 23 * arc;
          blue = 33 + 36 * light + 89 * fan + 82 * arc;
        } else if (id === 5) {
          // Violet dust underneath two curtains of polar light. Sampling
          // noise along the slope of each ray keeps the fine striations.
          const night = gauss(7 * (y - 0.48 + 0.25 * x + delta * 0.46 + f * 0.07)) * light;
          const ray = x - 0.26 * y;
          const edge =
            y +
            0.33 +
            0.15 * sin(4.6 * ray + 0.58) +
            0.038 * sin(16 * ray + 1.4) +
            0.026 * sin(27 * ray + 3.8) +
            0.015 * noise(20 * ray, 7);
          const shaft = 0.78 + 0.45 * noise(51 * ray, 4) + 0.35 * noise(324 * ray, 0) + 0.2 * f;
          const mint = gauss(edge * (edge > 0 ? 58 : 11)) * shaft;
          const lilac = gauss((edge + 0.115) * 13) * shaft;
          const wake = gauss(29 * (edge - 0.095 + 0.058 * cos(10 * ray))) * (0.41 + 0.38 * a);
          red = 6 + 8 * light + 37 * night + 76 * lilac + 15 * mint;
          green = 7 + 7 * light + 13 * night + 14 * lilac + 135 * mint + 82 * wake;
          blue = 32 + 20 * light + 71 * night + 78 * lilac + 73 * mint + 82 * wake;
        } else {
          const field = y + 0.11 - 0.24 * sin(4 * x) - 0.32 * x + 0.56 * delta + 0.04 * f;
          const mist = gauss(11 * field) * light;
          const leaf = gauss((y - 0.38 + 0.37 * sin(x * 3 + 1) - 0.37 * x + 0.46 * delta) * 9) * light;
          red = 18 + 24 * light + 120 * mist;
          green = 9 + 9 * light + 74 * leaf + 11 * mist;
          blue = 31 + 14 * light + 46 * leaf + 47 * mist;
        }
        arr[k++] = red + dust;
        arr[k++] = green + dust;
        arr[k++] = blue + dust;
        arr[k++] = 255;
      }
    }
    job.n = end;
    if (end === h) {
      ctx.putImageData(img, 0, 0);
      decor(ctx, id, w, h);
      atlases.set(id, ctx.canvas);
    }
  }
  function decor(c, id, w, h) {
    const rnd = random(7719 * id),
      p = colors[id];
    c.save();
    c.scale(w / 1280, h / 720);
    c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < w * 2.5; i++) {
      const x = rnd() * 1280,
        y = rnd() * 720,
        r = 0.3 + rnd() ** 8 * 1.23;
      c.globalAlpha = 0.16 + 0.72 * rnd();
      c.fillStyle = i % 4 ? '#aab5fc' : p[2];
      c.fillRect(x, y, r, r);
      if (r > 1.3) glow(c, x, y, 4.6, p[i % 3] + '88');
    }
    c.restore();
  }
  // Fill the large maps in short slices between frames. If a sky is needed
  // immediately, make a small preview while the detailed field finishes.
  function begin(id, w) {
    const h = (w * 9) / 16,
      ctx = canvas(w, h);
    return { id, n: 0, w, h, ctx, img: ctx.createImageData(w, h) };
  }
  let job, star;
  function warm(idle) {
    if (!job) {
      job = begin(1, 1280);
      star = beginStar(1);
    }
    const start = performance.now();
    let remaining = 5;
    do {
      if (cores.get(job.id)?.width !== 368) starDisc(star, 36);
      else paintSkyBand(job, 6);
      if (job.n === job.h) {
        const id = job.id;
        if (id === 5) {
          job = star = null;
          return;
        }
        star = beginStar(id + 1);
        job = begin(id + 1, 1280);
      }
    } while (--remaining && performance.now() - start < 4 && (!idle || idle.timeRemaining() > 1));
    schedule();
  }
  function schedule() {
    if (typeof requestIdleCallback === 'function') requestIdleCallback(warm, { timeout: 100 });
    else setTimeout(warm, 12);
  }
  schedule();

  function drawDeepSky(c, id, w, h, t, cameraX, cameraY) {
    if (!atlases.has(id)) {
      const preview = begin(id, id === 5 ? 320 : 160);
      paintSkyBand(preview, preview.h);
    }
    const map = atlases.get(id);
    const width = max(w, h * 1.48) * 1.17,
      height = max(h, w * 0.5) * 1.16;
    const x = (w - width) * (0.5 + min(0.48, max(-0.48, cameraX / 13500)));
    const y = (h - height) * (0.5 + min(0.48, max(-0.48, cameraY / 13500)));
    c.drawImage(map, x, y, width, height);
    c.save();
    c.translate(x, y);
    c.scale(width / 1280, height / 720);
    c.globalCompositeOperation = 'lighter';
    animateSky(c, id, t);
    c.restore();
  }

  // Fine, luminous shear lines move slowly behind the flight layer.
  function wind(c, id, t) {
    c.save();
    if (id === 1) {
      for (let j = 0; j < 20; j++) {
        c.beginPath();
        for (let x = 0; x <= 1290; x += 8) {
          const y =
            170 +
            56 * sin(0.005 * x + t * 0.15) +
            22 * sin(0.016 * x - t * 0.22) +
            11 * sin(0.03 * x + t * 0.28);
          c.lineTo(
            x + 0.9 * j * sin(x * 0.02 + t * 0.22),
            y - j * j * 0.62 + j * 0.44 * sin(0.015 * x + t * 0.23),
          );
        }
        stroke(c, j < 4 ? '#39ffb8' : '#1ef5cd', j < 2 ? 1.6 : j * 1.35, 0.074 - 0.0036 * j);
      }
    } else if (id === 2) {
      c.translate(223, 549);
      for (let i = 0; i < 5; i++) {
        const f = (t * 0.032 + i * 0.2) % 1;
        const r = f * 310 + 184;
        c.beginPath();
        c.arc(0, 0, r, -2.61, 0.3);
        stroke(c, '#ff4407', 10 + 20 * f, 0.042 * sin(f * Math.PI));
        stroke(c, '#ff8b25', 1, 0.19 * sin(f * Math.PI));
      }
      glow(c, 0, 0, 167, '#ff6c175a');
      glow(c, 0, 0, 49, '#ff732683');
      glow(c, 0, 0, 13, '#fff797ce');
      c.scale(1, 0.08);
      glow(c, 0, 0, 135, '#ff803586');
    } else if (id === 3) {
      const rnd = random(285);
      for (let i = 0; i < 52; i++) {
        c.save();
        const x = i % 2 ? 862 + rnd() * 521 : rnd() * 392 - 47;
        const y = i % 2 ? 41 + rnd() * 214 : 487 + rnd() * 212;
        c.translate(x, y + 9 * sin(i + t * 0.42));
        c.rotate(0.8 + 0.44 * rnd() + 0.059 * sin(i + t * 0.27));
        c.scale(0.16 + 0.27 * rnd(), 1);
        const r = 7 + rnd() ** 3 * 128;
        const a = 0.5 + 0.4 * sin(i * 7 + t * 0.47);
        c.beginPath();
        c.moveTo(-0.52 * r, 0);
        c.lineTo(0, -r);
        c.lineTo(0.52 * r, 0);
        c.lineTo(0, r);
        c.closePath();
        c.fillStyle = i % 2 ? '#8457df' : '#8de6ff';
        c.globalAlpha = 0.126 * a;
        c.fill();
        c.moveTo(0, -r);
        c.lineTo(0.19 * r, 0.11 * r);
        c.lineTo(0, r);
        c.moveTo(-0.52 * r, 0);
        c.lineTo(0.19 * r, 0.11 * r);
        c.lineTo(0.52 * r, 0);
        stroke(c, i % 2 ? '#d375ff' : '#8de6ff', 1, 0.55 * a);
        c.restore();
      }
    } else if (id === 5) {
      // Fireflies drift in loose, slowly breathing swarms.
      const rnd = random(837);
      for (let j = 0; j < 8; j++) {
        const x = rnd() * 1280 + 40 * sin(j + t * 0.24);
        const y = rnd() * 700 + 16 * cos(j + t * 0.37);
        for (let i = 0; i < 9; i++) {
          const a = i * 6.7 + j * 2.8 + t * (0.37 + rnd() * 0.28);
          const d = 13 + 82 * rnd();
          const u = x + d * cos(a),
            v = y + 0.53 * d * sin(a * 2);
          const pulse = 0.5 + 0.5 * sin(i * 3.78 + j * 4 + t * (1.3 + 0.8 * rnd()));
          const tint = i % 4 ? '#87ffce' : '#ffd76e';
          c.globalAlpha = 0.1 + 0.82 * pulse;
          glow(c, u, v, 10 + 5 * pulse, tint + '49');
          glow(c, u, v, 2.1 + 1.8 * pulse, tint);
          c.fillStyle = '#ffffb9';
          c.fillRect(u - 0.65, v - 0.65, 1.3, 1.3);
        }
      }
    } else {
      const rnd = random(349);
      for (let i = 0; i < 17; i++) {
        const x = 1280 * rnd(),
          y = 389 + 130 * sin(0.006 * x + 1.6) + (rnd() - 0.5) * 291;
        c.save();
        c.translate(x, y + 10 * sin(t * 0.36 + i));
        c.rotate(t * (0.036 + 0.02 * cos(i)) + i);
        const r = 10 + rnd() ** 4 * 55;
        const tint = i % 2 ? '#52ffa9' : '#ff768c';
        glow(c, 0, 0, r * 1.8, tint + '1a');
        for (let j = 0; j < 7; j++) {
          c.rotate(tau / 7);
          c.beginPath();
          c.ellipse(0, -r * 0.51, 0.17 * r, 0.49 * r, 0, 0, tau);
          c.fillStyle = tint;
          c.globalAlpha = 0.055;
          c.fill();
          stroke(c, tint, 1, 0.115);
        }
        c.globalAlpha = 0.7;
        glow(c, 0, 0, r * 0.31, '#ffdc7f');
        c.restore();
      }
    }
    c.restore();
  }
  function animateSky(c, id, t) {
    wind(c, id, t);
    const rnd = random(id * 783),
      p = colors[id];
    for (let i = 0; i < 65; i++) {
      const speed = 0.15 + 0.85 * rnd();
      const f = (t * speed * (id === 2 ? 0.16 : 0.054) + i * 0.176) % 1;
      const x = rnd() * 1280 + 24 * sin(f * tau + i),
        y = 720 * (1 - f);
      c.globalAlpha = (0.28 + 0.57 * rnd()) * sin(f * Math.PI);
      const r = 1 + 1.5 * rnd();
      const tint = id === 4 && i % 3 === 0 ? '#64ffa9' : p[i % 4];
      c.fillStyle = tint;
      c.beginPath();
      if (id === 1) {
        c.arc(x, y, r * 1.43, 0, tau);
        c.strokeStyle = tint;
        c.lineWidth = 0.9;
        c.stroke();
      } else if (id === 2) {
        c.moveTo(x, y);
        c.lineTo(x + 2 * r, y + 3 * r);
        c.lineTo(x + 1.6 * r, y + 7 * r);
        c.fill();
      } else {
        c.ellipse(x, y, r * (id === 3 ? 0.5 : 1), r * 2, id === 3 ? 0.89 : i + f * 6, 0, tau);
        c.fill();
      }
      glow(c, x, y, 6 * r, tint + '78');
    }
  }
  function beginStar(id, size = 368) {
    const ctx = canvas(size, size);
    return { id, n: 0, ctx, img: ctx.createImageData(size, size), rnd: random(1861 * id) };
  }
  function starDisc(task, rows) {
    const { id, n, ctx, img, rnd } = task,
      a = img.data;
    const size = img.width,
      radius = size / 2;
    const end = min(size, n + rows);
    for (let i = n * size; i < end * size; i++) {
      const x = ((i % size) - radius) / radius,
        y = (Math.floor(i / size) - radius) / radius;
      const d = x * x + y * y;
      if (d > 1) continue;
      const z = sqrt(1 - d),
        u = (x * 7) / (1 + z),
        v = (y * 7) / (1 + z);
      const n = cloud(u + id * 8, v),
        f = cloud(v * 3, u * 3 + n * 2.7),
        g = cloud(u * 11 + 2 * f, v * 11 + n);
      const rim = exp(-z * 10),
        light = 0.82 + 0.4 * z + 0.31 * n + 0.21 * f + 0.17 * g + 0.12 * (rnd() - 0.5);
      const k = i * 4;
      if (id === 1) {
        const foam = gauss((0.8 * f + 0.5 * n + 0.12 * g) * 9);
        const wave = 0.84 * light + 0.28 * foam - 0.12 * y;
        a[k] = 22 + 280 * max(0, wave - 0.83) + 150 * rim;
        a[k + 1] = 160 * wave + 90 * foam + 127 * rim;
        a[k + 2] = 230 + 32 * light;
      } else if (id === 2) {
        const seam = gauss((n + 0.23 * f + 0.11 * g) * 16);
        const hot = 0.72 * light + 0.64 * seam - 0.72 * abs(n) + 0.72 * rim;
        a[k] = 39 + 292 * hot;
        a[k + 1] = 14 + 243 * max(0, hot - 0.44);
        a[k + 2] = 22 + 174 * max(0, hot - 0.97);
      } else if (id === 3) {
        const ray = abs(u) - 0.6 * abs(v);
        const facet = 0.96 * light + 0.14 * abs(ray % 1) + 0.14 * rim;
        a[k] = 48 + 136 * facet;
        a[k + 1] = 24 + 131 * facet ** 2;
        a[k + 2] = 255;
      } else if (id === 5) {
        const lace = gauss(9 * (n + 0.35 * f + 0.17 * g));
        const amber = light - 0.12 * d + 0.21 * lace;
        a[k] = 255;
        a[k + 1] = 124 + 89 * amber + 73 * rim;
        a[k + 2] = 12 + 163 * max(0, amber - 0.42) + 60 * rim;
      } else {
        const petals = cos(9 * Math.atan2(x, y) + 2 * z + 0.29 * n);
        const gold = gauss(3.2 * d) * light,
          shade = light + 0.14 * petals;
        a[k] = 235 + 52 * light;
        a[k + 1] = 99 * shade + 173 * gold + 101 * rim;
        a[k + 2] = 148 * shade - 84 * gold + 74 * rim;
      }
      a[k + 3] = 255;
    }
    task.n = end;
    if (end === size) {
      ctx.putImageData(img, 0, 0);
      cores.set(id, ctx.canvas);
    }
  }
  function seaStar(c, t, p) {
    for (let i = 0; i < 5; i++) {
      c.rotate(tau / 5);
      const h = 159 + 14 * sin(t * 1.1 + i),
        drift = 12 * sin(0.97 * t + 3 * i);
      for (let j = 0; j < 12; j++) {
        const w = 60 - j * 2;
        c.beginPath();
        c.moveTo(-w, -65);
        c.bezierCurveTo(-w * 0.5, -98, w * 0.14 + drift, -132, 7 + drift, -h + j * 4);
        c.bezierCurveTo(11 + drift, -110, w * 0.76, -99, w, -65);
        stroke(c, j % 2 ? p[1] : p[2], 1.6, 0.19);
        c.fillStyle = p[0];
        c.globalAlpha = 0.045;
        c.fill();
      }
      c.globalAlpha = 0.65;
      glow(c, 7 + drift, -h, 9, p[1]);
      glow(c, 7 + drift, -h, 3, p[3]);
    }
  }
  function furnace(c, t, p) {
    for (let i = 0; i < 120; i++) {
      const f = (t * 0.19 + i * 0.618) % 1,
        r = 98 + f * (65 + 26 * sin(i * 0.74));
      const a = i * 1.93 + t * 0.6 + f * 1.9;
      c.beginPath();
      c.arc(0, 0, r, a - 0.56 * abs(cos(i)), a);
      stroke(c, p[0], 13, 0.14 * (1 - f));
      stroke(c, p[2], 1.2, 0.51 * (1 - f));
      c.fillStyle = p[2];
      c.beginPath();
      c.arc(r * cos(a), r * sin(a), 0.8 + (i % 5) * 0.49, 0, tau);
      c.fill();
    }
  }
  function jet(c, t, p) {
    const pulse = 0.79 + 0.16 * sin(4 * t);
    for (let i = 0; i < 2; i++) {
      c.rotate(Math.PI);
      const h = 224 + 12 * cos(3 * t);
      const g = c.createLinearGradient(0, -96, 0, -h);
      g.addColorStop(0, p[3]);
      g.addColorStop(0.31, p[2]);
      g.addColorStop(1, p[1] + '00');
      for (const width of [38, 20, 9, 3]) {
        c.fillStyle = g;
        c.globalAlpha = width > 14 ? 0.23 : pulse;
        c.beginPath();
        c.moveTo(-width, -89);
        c.quadraticCurveTo(-width * 0.22, -121, -width * 0.88, -h);
        c.lineTo(width * 0.88, -h);
        c.quadraticCurveTo(width * 0.22, -121, width, -89);
        c.fill();
      }
      for (let j = 0; j < 5; j++) {
        const u = (t * 0.68 + j * 0.2) % 1;
        c.beginPath();
        c.ellipse(0, -108 - 84 * u, 10 + u * 20, 3 + u * 7, 0, 0, tau);
        stroke(c, p[2], 0.91, 0.73 * (1 - u));
      }
      c.globalAlpha = pulse;
      glow(c, 0, -101, 57, p[2]);
    }
  }
  function bloom(c, t, p) {
    for (let i = 0; i < 24; i++) {
      const sepal = i < 12;
      c.rotate(tau / 12 + (i === 12 ? tau / 24 : 0));
      const length = (sepal ? 165 : 142) + 7 * cos(i * 2 + t * 1.48);
      const color = sepal ? '#23ee8d' : p[1];
      c.globalAlpha = 1;
      glow(c, 0, -length * 0.63, 49, color + '15');
      for (let j = 0; j < 10; j++) {
        const w = (sepal ? 37 : 49) - j * 2.5;
        c.beginPath();
        c.moveTo(0, -length + j * 3);
        c.bezierCurveTo(w, -length + 34, w, -71, 0, -48);
        c.bezierCurveTo(-w, -71, -w, -length + 34, 0, -length + j * 3);
        c.fillStyle = color;
        c.globalAlpha = sepal ? 0.028 : 0.049;
        c.fill();
        stroke(c, sepal ? '#8cff94' : p[2], j === 0 ? 1.4 : 0.75, j === 0 ? 0.62 : 0.124);
      }
    }
  }
  function compass(c, t, p) {
    // The points turn with the star. The little brass ticks turn against it.
    c.save();
    c.rotate(-0.27 * t);
    c.beginPath();
    c.arc(0, 0, 131, 0, tau);
    stroke(c, p[1], 1, 0.67);
    for (let i = 0; i < 60; i++) {
      c.rotate(tau / 60);
      c.beginPath();
      c.moveTo(0, -131);
      c.lineTo(0, i % 5 ? -127 : -119);
      stroke(c, p[2], i % 5 ? 1 : 2, 0.8);
    }
    c.restore();
    for (let i = 0; i < 8; i++) {
      c.rotate(tau / 8);
      const tip = (i % 2 ? 152 : 189) + 4 * sin(t * 1.6 + i);
      const grad = c.createLinearGradient(0, -93, 0, -tip);
      grad.addColorStop(0, '#ffb621bc');
      grad.addColorStop(1, '#ffdf6405');
      c.fillStyle = grad;
      c.globalAlpha = 1;
      c.beginPath();
      c.moveTo(-14, -95);
      c.lineTo(0, -tip);
      c.lineTo(14, -95);
      c.fill();
      c.beginPath();
      c.moveTo(-8, -98);
      c.lineTo(0, -tip);
      c.lineTo(8, -98);
      stroke(c, p[2], 1.2, 0.96);
      c.globalAlpha = 0.72;
      glow(c, 0, -tip, 11, p[1]);
      glow(c, 0, -tip, 3, p[3]);
    }
  }
  function drawStarCore(c, id, x, y, r, t) {
    if (!cores.has(id)) starDisc(beginStar(id, 96), 96);
    const p = colors[id],
      icon = r < 40;
    c.save();
    c.translate(x, y);
    c.scale(r * 0.01, r * 0.01);
    if (icon) c.imageSmoothingQuality = 'medium';
    c.save();
    c.globalCompositeOperation = 'lighter';
    glow(c, 0, 0, 235, p[0] + '69');
    glow(c, 0, 0, 144, p[1] + '90');
    c.rotate(id === 3 ? 0.51 + 0.14 * sin(t * 0.51) : t * 0.11);
    if (id === 1) seaStar(c, t, p);
    if (id === 2) furnace(c, t, p);
    if (id === 3) jet(c, t, p);
    if (id === 4) bloom(c, t, p);
    if (id === 5) compass(c, t, p);
    c.restore();
    c.rotate(t * (id === 2 ? 0.077 : 0.04));
    c.drawImage(cores.get(id), -100, -100, 200, 200);
    c.globalCompositeOperation = 'lighter';
    c.beginPath();
    c.arc(0, 0, 100, 0, tau);
    stroke(c, p[1], 11, 0.15);
    stroke(c, p[2], 5, 0.36);
    stroke(c, p[3], 1.55, 1);
    if (id === 3) {
      c.rotate(0.51 + 0.14 * sin(t * 0.51) - t * 0.04);
      for (let i = 0; i < 6; i++) {
        const f = (t * 0.31 + i / 6) % 1;
        c.beginPath();
        c.ellipse(0, 0, 111 + f * 38, 24 + f * 17, 0, 0, Math.PI);
        stroke(c, p[1], 10, 0.08 * (1 - f));
        stroke(c, p[3], 1.45, 0.82 * (1 - f));
        c.beginPath();
        c.ellipse(0, 0, 111 + f * 38, 24 + f * 17, 0, Math.PI, Math.PI + 0.54);
        stroke(c, p[2], 1.45, 0.68 * (1 - f));
        c.beginPath();
        c.ellipse(0, 0, 111 + f * 38, 24 + f * 17, 0, tau - 0.54, tau);
        stroke(c, p[2], 1.45, 0.68 * (1 - f));
      }
    }
    c.restore();
  }
  return { drawDeepSky, drawStarCore };
})();

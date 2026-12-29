// Worlds outside Sol. Each gets its own terrain, silhouette and moving details.
// A small map is available immediately. On approach, bake the large surface a
// few rows at a time. Only the light and moving foreground need to be redrawn.
const drawExoplanet = (() => {
  const tau = Math.PI * 2;
  const { sin, cos, abs, sqrt, floor, min, max } = Math;
  const clamp = (x) => max(0, min(1, x));
  const mix = (a, b, u) => a + (b - a) * u;
  const smooth = (t) => t * t * (3 - 2 * t);
  const ramp = (a, b, x) => smooth(clamp((x - a) / (b - a)));
  const palettes = [
    ['#081453', '#005896', '#00e6c6', '#a1ffc3', '#fffcdc'],
    ['#403b93', '#508fd4', '#90ebff', '#f4e3fd', '#fffde3'],
    ['#091e65', '#2072ab', '#ff5e78', '#ffac8f', '#ffedd3'],
    ['#141224', '#281c3b', '#54405a', '#ff5f15', '#ffeb7d'],
    ['#271120', '#70341f', '#c27031', '#ffc86a', '#fff2c1'],
    ['#4c103e', '#e0290b', '#ff8123', '#ffd434', '#fffacd'],
    ['#241862', '#743bbc', '#c88bf6', '#bdf4ff', '#fff3ff'],
    ['#050a42', '#2a23a2', '#5268fc', '#42f0ff', '#ffeafa'],
    ['#28073b', '#5b118c', '#c842ed', '#ffb9fb', '#fff4d9'],
    ['#470d5b', '#9c0860', '#ed256f', '#ffa286', '#ffeec8'],
    ['#062f38', '#057353', '#94c833', '#ffea6c', '#fff7a4'],
    ['#761941', '#e74144', '#ff9247', '#ffdb5b', '#fff7da'],
    ['#050e39', '#30206b', '#6639a5', '#ee809f', '#ffe6ad'],
    ['#14116a', '#1559d7', '#7cacff', '#72ffe9', '#ecfff7'],
    ['#762244', '#c94317', '#ff970b', '#ffd44f', '#fff8b6'],
  ];
  const colorTable = palettes.map((row) =>
    row.map((c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16))),
  );
  let seed = 36594;
  const noise = Float32Array.from({ length: 65536 }, () => (seed = (seed * 16807) % 2147483647) / 2147483647);
  const random = (i) => noise[(i * 7919) & 65535];
  function field(x, y) {
    const i = floor(x),
      j = floor(y);
    const fx = smooth(x - i),
      fy = smooth(y - j);
    const k = j * 256 + i;
    return mix(
      mix(noise[k & 65535], noise[(k + 1) & 65535], fx),
      mix(noise[(k + 256) & 65535], noise[(k + 257) & 65535], fx),
      fy,
    );
  }
  function terrain(x, y) {
    return (
      field(x, y) * 0.46 +
      field(x * 2, y * 2) * 0.27 +
      field(x * 4, y * 4) * 0.15 +
      field(x * 8, y * 8) * 0.08 +
      field(x * 16, y * 16) * 0.04
    );
  }

  // The two nearest crystal nuclei determine the width of the glowing
  // fault between them. The hot worlds share this geometry with the geodes.
  function facets(x, y, obsidian) {
    const u = floor(x),
      v = floor(y);
    let first = 8,
      second = 8,
      tint = 0;
    for (let i = u - 1; i <= u + 1; i++)
      for (let j = v - 1; j <= v + 1; j++) {
        const k = i + j * 256;
        const dx = x - i - noise[k & 65535],
          dy = y - j - noise[(k + 751) & 65535];
        const d = dx * dx + dy * dy;
        if (d < first) {
          second = first;
          first = d;
          tint = noise[(k + 2158) & 65535] * 0.43 + (dx + dy > 0 ? 0.27 : 0.09) + 0.26 * dx;
        } else if (d < second) second = d;
      }
    const edge = sqrt(second) - sqrt(first);
    if (obsidian) return 0.18 * tint + 0.3 * ramp(0.17, 0, edge) + 0.53 * ramp(0.042, 0, edge);
    return tint + 0.22 * ramp(0.055, 0, edge);
  }
  // Compare two staggered triangular lattices projected onto the sphere.
  // Distance to the nearest hexagon edge gives each cell a raised lip.
  function honey(u, v) {
    let x = u - Math.round(u),
      y = v - 1.73205 * Math.round(v / 1.73205);
    if (abs(x) + 1.73205 * abs(y) > 1) {
      x -= Math.sign(x) * 0.5;
      y -= Math.sign(y) * 0.866025;
    }
    const r = max(2 * abs(x), abs(x) + 1.73205 * abs(y));
    const sugar = field(4 * (u - x), 4 * (v - y));
    return (
      0.13 +
      0.45 * sugar -
      0.2 * (x + y) +
      0.36 * ramp(0.68, 0.81, r) +
      0.26 * ramp(0.14, 0, abs(r - 0.82)) -
      0.5 * ramp(0.94, 0.99, r)
    );
  }
  function rows(state, end) {
    const { index, moon, n, im } = state;
    const table = colorTable[index];
    const px = im.data;
    let offset = state.y * n * 4;
    for (; state.y < end; state.y++) {
      const y = ((state.y + 0.5) * 2) / n - 1;
      let last = 0;
      for (let j = 0; j < n; j++, offset += 4) {
        const x = ((j + 0.5) * 2) / n - 1;
        const rr = x * x + y * y;
        if (rr > 1.025) continue;
        const z = sqrt(max(0, 1 - rr));
        const u = (x * 14) / (1 + z) + (moon ? 2 : 9) + index * 17;
        const v = (y * 14) / (1 + z) + index * 31;
        const grit = field(u * 12, v * 12) - 0.5;
        let tone = 0;
        if (moon) {
          tone = 0.17 + 0.74 * terrain(u * 0.68, v * 0.68) + 0.12 * grit;
          if (index >= 6 && index < 9) tone = 0.23 + 0.59 * facets(u * 0.49, v * 0.49, false) + 0.07 * grit;
          if (index === 14) tone = honey(u * 0.34, v * 0.34) + 0.05 * grit;
        } else if (index >= 6 && index < 9) {
          const size = index === 6 ? 0.54 : index === 7 ? 0.17 : 0.36;
          tone = facets(u * size, v * size, false) + 0.09 * grit;
        } else {
          const flow = terrain(0.44 * u, 0.44 * v) - 0.5;
          const fold = terrain(u + 1.6 * flow, v - 1.6 * flow) - 0.5;
          const ridge = sin(9 * flow + 4 * fold + y * 17);
          const height = flow + 0.4 * fold;
          if (index === 0)
            tone = 0.27 + 0.68 * ramp(-0.02, 0.18, height) - 0.34 * ramp(0.17, 0.38, height) + grit * 0.13;
          if (index === 1) tone = 0.59 + height * 0.63 + 0.12 * ridge + grit * 0.04;
          if (index === 2) tone = 0.32 + 0.34 * ridge + height * 0.5 + 0.13 * grit;
          if (index === 3)
            tone = facets(u * 0.44 + flow * 0.35, v * 0.44 + fold * 0.38, true) * 1.24 + grit * 0.07;
          if (index === 4) tone = 0.31 + sin(28 * rr) * 0.17 + height * 0.45 + grit * 0.1;
          if (index === 5)
            tone =
              0.39 + height * 0.66 + ridge * 0.17 + 0.46 * ramp(0.03, 0, abs(height - 0.03)) + grit * 0.1;
          if (index === 12) {
            // Amber rivers of windows hug Vesper's twilight coastline.
            const coast = abs(height - 0.085);
            tone =
              0.2 +
              height * 0.78 +
              0.32 * ramp(0.028, 0, coast) +
              0.32 * ramp(0.2, 0.6, abs(y)) +
              0.14 * grit;
            if (coast < 0.06 && grit > 0.25) tone = 0.98;
          }
          if (index === 13) {
            const layers = y * 18 + 5 * x * x + 3 * height + 0.75 * sin(6 * x + 3 * y);
            tone = 0.47 + 0.21 * cos(layers) + 0.12 * sin(layers * 3) + 0.29 * height + 0.055 * grit;
          }
          if (index === 14) tone = honey(u * 0.72, v * 0.72) + 0.05 * grit;
          if (index >= 9 && index < 12) {
            const leaf = sin(1.7 * u + abs(fold) * 9 + cos(v) * 2);
            tone = 0.46 + 0.17 * leaf + height * 0.96 + grit * 0.16;
          }
        }
        const relief = 1 + max(-0.19, min(0.21, (tone - last) * (moon ? 0.42 : 0.76)));
        last = tone;
        const c = min(3.999, max(0, tone * 4)),
          level = floor(c),
          f = c - level;
        for (let i = 0; i < 3; i++) px[offset + i] = mix(table[level][i], table[level + 1][i], f) * relief;
        px[offset + 3] = 255;
      }
    }
  }
  const surfaces = new Map();
  function surface(index, moon, large) {
    const key = 2 * index + Number(moon);
    if (!surfaces.has(key)) {
      const n = moon ? 64 : 96;
      const canvas = document.createElement('canvas');
      const ctx = artContext(canvas);
      const entry = { canvas, ctx, index, moon, n, y: 0, im: ctx.createImageData(n, n) };
      rows(entry, n);
      canvas.width = canvas.height = n;
      ctx.putImageData(entry.im, 0, 0);
      entry.im = null;
      surfaces.set(key, entry);
    }
    const entry = surfaces.get(key);
    if (large && !entry.started) {
      entry.started = true;
      const n = moon ? 152 : 392;
      entry.y = 0;
      entry.n = n;
      entry.im = entry.ctx.createImageData(n, n);
      function bake() {
        rows(entry, min(entry.y + 12, n));
        if (entry.y < n) return setTimeout(bake, 0);
        entry.canvas.width = entry.canvas.height = n;
        entry.ctx.putImageData(entry.im, 0, 0);
        entry.im = null;
      }
      setTimeout(bake, 0);
    }
    return entry.canvas;
  }
  function disk(g, x, y, r, color) {
    g.beginPath();
    g.arc(x, y, r, 0, tau);
    g.fillStyle = color;
    g.fill();
  }
  function path(g, points, fill, stroke, width = 0.008) {
    g.beginPath();
    g.moveTo(points[0], points[1]);
    for (let j = 2; j < points.length; j += 2) g.lineTo(points[j], points[j + 1]);
    g.closePath();
    if (fill) {
      g.fillStyle = fill;
      g.fill();
    }
    if (stroke) {
      g.strokeStyle = stroke;
      g.lineWidth = width;
      g.stroke();
    }
  }
  function radial(g, x, y, size, colors) {
    const grad = g.createRadialGradient(x, y, 0, x, y, size);
    for (let i = 0; i < colors.length; i++) grad.addColorStop(i / (colors.length - 1), colors[i]);
    return grad;
  }
  function glow(g, x, y, r, color) {
    disk(g, x, y, r, radial(g, x, y, r, [color, color.slice(0, 7) + '00']));
  }
  function orb(g, x, y, r, tint) {
    const c = radial(g, x - r * 0.36, y - r * 0.4, r * 1.52, [
      '#fffef4',
      tint,
      tint + '41',
      '#142570ca',
      tint,
    ]);
    disk(g, x, y, r, c);
    g.strokeStyle = tint;
    g.lineWidth = 0.005;
    g.stroke();
    disk(g, x - r * 0.4, y - r * 0.42, 0.18 * r, '#fffef5');
  }
  function glint(g, x, y, r, tint = '#ffffdd') {
    glow(g, x, y, r * 1.8, tint + '66');
    path(
      g,
      [
        x,
        y - r,
        x + r * 0.12,
        y - r * 0.12,
        x + r * 0.87,
        y,
        x + r * 0.12,
        y + r * 0.12,
        x,
        y + r,
        x - r * 0.12,
        y + r * 0.12,
        x - r * 0.87,
        y,
        x - r * 0.12,
        y - r * 0.12,
      ],
      tint,
    );
  }
  function arc(g, x, y, r, width, color, start = 0, end = tau) {
    g.beginPath();
    g.arc(x, y, r, start, end);
    g.lineWidth = width;
    g.strokeStyle = color;
    g.stroke();
  }
  function turn(g, x, y, a, fn) {
    g.save();
    g.translate(x, y);
    g.rotate(a);
    fn();
    g.restore();
  }
  // Coral grows from paired forks. Lumen's bright water and opal moons
  // have smaller gas bubbles rising through the shallows.
  function sea(g, index, t) {
    if (index === 2) {
      function branch(size, buds, a) {
        turn(g, 0, 0, a, () => {
          path(g, [-size * 0.19, 0, -size * 0.09, -size, size * 0.09, -size, size * 0.19, 0], '#f97875');
          g.translate(0, -size);
          if (buds) {
            branch(size * 0.71, buds - 1, 0.44 + 0.12 * sin(2 * t + a));
            branch(size * 0.59, buds - 1, -0.51);
          } else disk(g, 0, 0, 0.016, '#ffe9c9');
        });
      }
      for (let i = 0; i < 13; i++)
        turn(g, 0, 0, (i * tau) / 13, () => {
          g.translate(0, -0.86);
          branch(0.074 + random(i) * 0.084, 3, 0.24 * sin(t + i * 4));
        });
    }
    const size = index === 1 ? 0.084 : 0.034;
    for (let i = 0; i < 18; i++) {
      const a = i * 2.39 + t * 0.13;
      const r = 0.93 + random(i + 3) * 0.24;
      const x = r * cos(a),
        y = r * sin(a);
      const tint = i % 2 ? '#a0fffb' : '#ffebfc';
      const s = size * (0.6 + 0.52 * sin(t * 1.6 + i) + random(i + 13));
      if (index === 1 || i % 3 === 0) orb(g, x, y, s, tint);
      else {
        glow(g, x, y, s * 3, '#16e9d3bb');
        disk(g, x, y, s * 0.34, '#c7ffff');
      }
    }
  }
  function gear(g, x, y, r, n, t) {
    turn(g, x, y, t, () => {
      g.scale(r, r);
      disk(g, 0.04, 0.05, 0.97, '#2e0c21d4');
      const teeth = [];
      for (let i = 0; i < n; i++)
        for (let j = 0; j < 4; j++) {
          const a = (tau * (i + j / 4)) / n;
          const radius = j === 0 || j === 3 ? 0.87 : 1;
          teeth.push(radius * cos(a), radius * sin(a));
        }
      const brass = radial(g, -0.35, -0.3, 1.3, ['#fff7b9', '#d69b41', '#8d421b', '#f2bf57']);
      path(g, teeth, brass, '#45132c', 0.029);
      disk(g, 0, 0, 0.69, radial(g, 0.04, 0.05, 0.77, ['#280c1b', '#682817', '#250813']));
      arc(g, 0, 0, 0.51, 0.012, '#fa9e29');
      arc(g, 0, 0, 0.61, 0.02, '#bc4e1b');
      arc(g, 0, 0, 0.72, 0.023, '#fff6b8');
      arc(g, 0, 0, 0.84, 0.018, '#692d17');
      for (let k = 0; k < 6; k++) {
        g.rotate(tau / 6);
        path(g, [-0.14, 0, -0.07, -0.72, 0.07, -0.72, 0.14, 0], brass);
        disk(g, 0, -0.79, 0.037, '#472226');
        disk(g, -0.01, -0.8, 0.014, '#ffe0ab');
      }
      disk(g, 0, 0, 0.39, brass);
      arc(g, 0, 0, 0.274, 0.016, '#75361a');
      orb(g, 0, 0, 0.23, '#2cdddd');
    });
  }
  function forge(g, index, t) {
    if (index === 4) {
      gear(g, 0, 0, 1.09, 36, t * 0.095);
      return;
    }
    for (let i = 0; i < 19; i++)
      turn(g, 0, 0, i * 2.421 + t * 0.09, () => {
        const s = 0.07 + 0.075 * random(i + 30);
        if (index === 3) {
          g.translate(0, -1.06 - 0.09 * sin(i * 7.9 + t));
          g.scale(s, s);
          path(
            g,
            [-0.9, 0.5, -1.3, -0.32, 0, -1, 0.83, -0.5, 0.86, 0.4, 0, 0.61],
            '#2f1e3c',
            '#ff723f',
            0.06,
          );
          path(g, [-0.9, 0.5, -1.3, -0.32, 0, -1, 0.33, -0.11], '#7a4d64');
          path(g, [-0.9, 0.5, 0.33, -0.11, 0.86, 0.4, 0, 0.61], '#f65921');
        } else {
          const rise = (t * 0.54 + random(i + 9)) % 1;
          g.translate(0, -0.91);
          const base = 0.13 + 0.12 * random(i + 44);
          g.beginPath();
          g.moveTo(-0.15, 0);
          g.quadraticCurveTo(0, -base * 1.8, 0.18, -0.036);
          g.lineWidth = 0.012 + 0.009 * sin(t + i);
          g.strokeStyle = '#ffbb33ac';
          g.stroke();
          disk(g, -0.14 + 0.31 * rise, -base * 3.6 * rise * (1 - rise), 0.018, '#fff993');
        }
      });
  }
  function prism(g, x, y, w, h, tint) {
    turn(g, x, y, 0, () => {
      g.scale(w, h);
      path(g, [0, -1, 1, -0.16, 0, 1, -1, 0.08], tint);
      path(g, [0, -1, -1, 0.08, -0.12, 0.22], '#f5faffc9');
      path(g, [0, -1, 1, -0.16, -0.12, 0.22], '#81deff82');
      path(g, [-1, 0.08, -0.12, 0.22, 0, 1], '#5119c0a6');
      path(g, [1, -0.16, -0.12, 0.22, 0, 1], '#211680a2');
    });
  }
  function crystals(g, index, t) {
    const n = index === 6 ? 26 : 10;
    for (let i = 0; i < n; i++)
      turn(g, 0, 0, (i * tau) / n + t * 0.084, () => {
        const h = 0.04 + random(i + 25) * 0.19;
        const y = index === 6 ? -0.95 : -1.08 + 0.072 * sin(t + i);
        prism(g, 0, y, 0.038 + h * 0.32, index === 6 ? h : h * 0.48, i % 2 ? '#83b1ff' : '#fa5aec');
      });
  }
  function petal(g, x, y, w, h, tilt, colors, leaf) {
    turn(g, x, y, tilt, () => {
      g.scale(w, h);
      const tint = g.createLinearGradient(-0.42, -0.1, 0.22, -0.86);
      colors.forEach((c, i) => tint.addColorStop(i / (colors.length - 1), c));
      g.fillStyle = tint;
      g.beginPath();
      g.moveTo(0, 0);
      if (leaf) {
        g.bezierCurveTo(-1.28, -0.23, -1.33, -0.51, 0, -1);
        g.bezierCurveTo(1, -0.46, 1.11, -0.33, 0, 0);
      } else {
        g.bezierCurveTo(-0.85, -0.35, -1.74, -0.95, 0, -1);
        g.bezierCurveTo(1.69, -1.02, 0.67, -0.35, 0, 0);
      }
      g.fill();
      path(g, [-0.046, 0, 0, -0.97, 0.054, 0], '#ffffaf67');
      path(g, [0, -0.05, 0.67, -0.73, 0.28, -0.63], '#ffe5ae36');
      path(g, [0, -0.05, -0.71, -0.72, -0.26, -0.58], '#7d0f421f');
    });
  }
  function bloom(g, index, t, front) {
    const leaf = index === 10;
    const colors =
      index === 9
        ? ['#610044', '#ff1c7d', '#ff8393', '#ffdea0']
        : leaf
          ? ['#0b3836', '#139c59', '#c4f657']
          : ['#910548', '#ff6446', '#ffd878', '#fffcdc'];
    const n = (index === 9 ? 15 : leaf ? 19 : 10) + (front ? 0 : 4);
    for (let i = 0; i < n; i++) {
      const a = (i * tau) / n + t * (front ? 0.064 : 0.084);
      const s = sin(1.7 * t + i);
      const spread = leaf ? 0.47 : 0.21;
      turn(g, 0, 0, a, () => {
        const base = front ? 0.52 : 0.65;
        const length = (front ? 0.45 : 0.61) + 0.062 * s;
        petal(g, 0, -base, (3.98 / n) * length, length, spread + 0.11 * s, colors, leaf);
      });
    }
    if (leaf && !front) {
      for (let i = 0; i < 4; i++)
        turn(g, 0, 0, i * 1.58 + t * 0.063, () => {
          g.beginPath();
          g.moveTo(0.06, -0.83);
          for (let k = 0; k < 90; k++) {
            const a = k * 0.0708;
            const x = 0.39 - (0.31 - 0.0031 * k) * cos(a);
            const y = -1.05 - (0.31 - 0.0031 * k) * sin(a);
            g.lineTo(x, y);
          }
          g.strokeStyle = '#94ed60';
          g.lineWidth = 0.012;
          g.stroke();
          orb(g, 0.36, -1.05, 0.044, '#ffb040');
        });
    }
  }
  function shade(g, tint, pearl) {
    const shadow = g.createRadialGradient(-0.49, -0.51, 0.04, -0.49, -0.51, 1.77);
    shadow.addColorStop(0, pearl ? '#fffef2ee' : '#fff0c860');
    shadow.addColorStop(0.25, '#ffffff00');
    shadow.addColorStop(0.56, '#09173438');
    shadow.addColorStop(0.89, '#0b0925c9');
    shadow.addColorStop(1, '#0f133eef');
    disk(g, 0, 0, 1, shadow);
    const rim = g.createRadialGradient(0, 0, 0.77, 0, 0, 1);
    rim.addColorStop(0, tint + '00');
    rim.addColorStop(0.78, tint + '20');
    rim.addColorStop(1, tint + '83');
    disk(g, 0, 0, 1, rim);
    arc(g, 0, 0, 0.995, 0.008, '#fffadaaf', 3.3, 4.76);
    if (pearl) {
      arc(g, 0, 0, 0.91, 0.023, '#fff9e4b7', 3.52, 4.09);
      orb(g, 0.18, -0.77, 0.086, '#f3edff');
      orb(g, 0.37, -0.62, 0.046, '#f3edff');
    }
  }
  function globe(g, index, moon, t, full, tint) {
    const tile = surface(index, moon, full);
    g.save();
    g.beginPath();
    g.arc(0, 0, 1, 0, tau);
    g.clip();
    turn(g, 0, 0, t * (moon ? -0.14 : 0.082), () => {
      g.drawImage(tile, -1, -1, 2, 2);
      if (!moon && index === 4) {
        arc(g, 0, 0, 0.93, 0.028, '#fac575');
        arc(g, 0, 0, 0.89, 0.008, '#fff6cc');
        for (let i = 0; i < 36; i++) {
          const a = (i / 36) * tau;
          disk(g, 0.946 * cos(a), 0.946 * sin(a), 0.012, '#6a2616');
        }
        gear(g, -0.38, -0.11, 0.54, 17, t * 0.16);
        gear(g, 0.48, -0.46, 0.46, 14, (-t * 0.16 * 17) / 14);
        gear(g, 0.28, 0.48, 0.4, 12, (-t * 0.16 * 17) / 12);
      }
    });
    if (!moon && index >= 9 && index < 12) bloom(g, index, t, true);
    if (moon && index === 4) gear(g, 0, 0, 0.91, 12, t * 0.12);
    if (moon && (index < 4 || index === 5 || index === 12 || index === 13)) {
      for (let i = 0; i < 15; i++) {
        const a = i * 2.39 - t * 0.14 + index;
        const r = sqrt(i + 1) * 0.235;
        const x = r * cos(a),
          y = r * sin(a),
          s = 0.04 + random(i + index * 14) * (i < 7 ? 0.18 : 0.082);
        disk(
          g,
          x,
          y,
          s,
          radial(g, x + s * 0.53, y + s * 0.48, s * 1.65, ['#ffedcd3a', '#10103a56', '#0f0825cd']),
        );
        arc(g, x, y, s, 0.022, '#fff9b993', -0.1, 2.4);
      }
    }
    if (moon && index >= 9 && index < 12) {
      for (let j = 0; j < 9; j++)
        turn(g, 0, 0, (j * tau) / 9 - t * 0.14, () => {
          petal(g, 0, 0, 0.22, 0.81, 0.29, [tint, '#ffe59f', '#ffeee4'], index === 10);
        });
      orb(g, 0, 0, 0.21, '#fff290');
    }
    shade(g, tint, index === 1);
    g.restore();
  }
  function vesper(g, t, front) {
    turn(g, 0, 0, -0.47, () => {
      const start = front ? 0 : Math.PI;
      for (const [radius, thickness, color] of [
        [1.31, 0.048, '#ffb54d81'],
        [1.37, 0.012, '#ffdd77'],
        [1.42, 0.008, '#fff7c0'],
      ]) {
        g.beginPath();
        g.ellipse(0, 0, radius, 0.34 * radius, 0, start, start + Math.PI);
        g.lineWidth = thickness;
        g.strokeStyle = color;
        g.stroke();
      }
      for (let i = 0; i < 14; i++) {
        const a = t * 0.3 + (i * tau) / 14;
        if (sin(a) >= 0 !== front) continue;
        const x = 1.37 * cos(a),
          y = 0.4658 * sin(a);
        glow(g, x, y, 0.113, '#ff853689');
        orb(g, x, y, 0.036, '#ffb344');
        if (i % 3 === 0) glint(g, x, y, 0.09);
      }
    });
  }
  function bluebell(g, t) {
    for (let i = 0; i < 7; i++) {
      turn(g, 0, 0, (i * tau) / 7 + 0.05 * t, () => {
        const bend = 0.34 + 0.19 * sin(i + t * 2);
        g.beginPath();
        g.moveTo(-0.17, -0.87);
        g.quadraticCurveTo(-0.08, -1.35, 0.067, -1.25);
        g.strokeStyle = '#59edcf';
        g.lineWidth = 0.024;
        g.stroke();
        turn(g, 0.067, -1.25, bend, () => {
          const shade = radial(g, 0.06, -0.06, 0.39, ['#e2ffff', '#819dff', '#3e50c0', '#a4ffef']);
          g.beginPath();
          g.moveTo(0, 0);
          g.bezierCurveTo(0.12, -0.14, 0.2, -0.028, 0.324, -0.11);
          g.quadraticCurveTo(0.29, -0.056, 0.34, -0.03);
          g.quadraticCurveTo(0.25, 0.03, 0.3, 0.1);
          g.bezierCurveTo(0.17, 0.034, 0.08, 0.094, 0, 0);
          g.fillStyle = shade;
          g.fill();
          g.strokeStyle = '#80ffff';
          g.lineWidth = 0.01;
          g.stroke();
          glow(g, 0.34, 0, 0.108, '#16fedec4');
          disk(g, 0.34, 0, 0.027, '#eeffb4');
        });
      });
    }
  }
  function lanterns(g, t) {
    for (let i = 0; i < 7; i++) {
      const a = (i * tau) / 7 + t * 0.18;
      const d = 1.05 + 0.12 * sin(2 * t + i);
      const x = d * cos(a),
        y = d * sin(a);
      glow(g, x, y, 0.23, '#ffaf339f');
      turn(g, x, y, t * 0.32 + i, () => {
        const h = [];
        for (let j = 0; j < 6; j++) h.push(0.081 * cos((j * tau) / 6), 0.081 * sin((j * tau) / 6));
        path(g, h, '#ff9424bd', '#ffc358', 0.011);
      });
      glint(g, x, y, 0.068, '#ffffb7');
    }
  }
  function portrait(g, index, moon, t, full) {
    const tint = index === 3 ? '#ff500e' : palettes[index][2];
    const radius = moon || index === 12 ? 1 : index >= 9 ? 0.934 : 0.977;
    const aura = g.createRadialGradient(0, 0, radius * 0.94, 0, 0, 1.42);
    aura.addColorStop(0, tint + '99');
    aura.addColorStop(0.42, tint + '2e');
    aura.addColorStop(1, tint + '00');
    disk(g, 0, 0, 1.42, aura);
    if (!moon) {
      if (index < 3) sea(g, index, t);
      else if (index < 6) forge(g, index, t);
      else if (index < 9) crystals(g, index, t);
      else if (index < 12) bloom(g, index, t, false);
      else if (index === 12) vesper(g, t, false);
      else if (index === 13) bluebell(g, t);
    }
    g.scale(radius, radius);
    if (!moon && index === 7) {
      turn(g, 0, 0, -0.39, () => {
        glow(g, 0, 0, 1.13, '#6adaff');
        for (const s of [-1, 1]) {
          g.save();
          g.translate(0, s * (0.092 + 0.026 * sin(1.7 * t)));
          g.beginPath();
          g.rect(-1.1, 0, 2.2, s * 1.1);
          g.clip();
          globe(g, index, moon, t, full, tint);
          path(g, [-1, 0, 1, 0, 0, s * 0.023], '#e9ffff');
          g.restore();
        }
        for (let i = 0; i < 7; i++) glow(g, (i - 3) * 0.29, 0, 0.28, '#429cff99');
        g.beginPath();
        for (let i = 0; i <= 70; i++) {
          const x = i / 35 - 1;
          g.lineTo(x, 0.026 * sin(x * 14 + t * 7) + 0.021 * sin(x * 54 - t * 6));
        }
        g.strokeStyle = '#e2ffffbd';
        g.lineWidth = 0.009;
        g.stroke();
        glint(g, sin(t) * 0.51, 0, 0.16);
      });
    } else globe(g, index, moon, t, full, tint);
    if (!moon && index === 8) {
      for (let j = 0; j < 2; j++) {
        const points = [];
        for (let i = 0; i < 6; i++) {
          const a = (tau * i) / 6 + t * (j ? 0.13 : -0.08);
          points.push(1.14 * cos(a), 1.14 * sin(a));
        }
        path(g, points, null, j ? '#bae9ffb7' : '#ffc4ffb7', 0.009);
      }
    }
    if (!moon && index === 12) vesper(g, t, true);
    if (!moon && index === 14) lanterns(g, t);
    if (!moon && index >= 9 && index < 12) {
      const petals = index === 10 ? 5 : 9;
      for (let i = 0; i < petals; i++)
        turn(g, 0, 0, (i * tau) / petals - t * 0.12, () => {
          const len = 0.45 + 0.065 * cos(i + t);
          petal(
            g,
            0,
            0,
            0.164,
            len,
            0.27,
            index === 10 ? ['#deffc0', '#6ddc37', '#00aa65'] : ['#ffa600', '#fff453', '#ffe5ac'],
            false,
          );
        });
      if (index === 11) {
        for (let i = 0; i < 11; i++)
          turn(g, 0, 0, (i * tau) / 11, () => {
            const h = 0.54 + 0.08 * sin(i + t);
            path(g, [0.012, 0, 0, -h, -0.012, 0], '#fff4ad');
            orb(g, 0, -h, 0.034, '#fff0a7');
          });
      }
      orb(g, 0, 0, 0.187, '#ffa942');
    }
    if (moon || index === 4) return;
    const count = index >= 6 && index < 9 ? 7 : 29;
    for (let i = 0; i < count; i++) {
      const a = i * 2.42 + t * 0.17 + index;
      let d = 0.1 + 0.91 * sqrt(random(i + 35));
      if (index >= 9 || (index >= 3 && index < 6)) d = 0.61 + random(i + 21) * 0.74;
      const x = d * cos(a),
        y = d * sin(a);
      const pulse = 0.5 + 0.47 * sin(t * 2.2 + i + index);
      if (i % 6 === 0 || count < 9) glint(g, x, y, pulse * 0.083);
      else {
        const c = index >= 3 ? '#ffe87d' : '#78ffe1';
        glow(g, x, y, 0.073 * pulse, c + '77');
        disk(g, x, y, 0.015 * pulse, c);
      }
    }
  }
  const icons = new Map();
  return function drawExoplanet(ctx, system, id, x, y, r, t = 0) {
    const moon = id >= 18;
    const index = (system - 1) * 3 + (moon ? id - 18 : id === 15 ? 2 : id);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(r, r);
    if (r <= 50) {
      const key = index * 2 + Number(moon);
      if (!icons.has(key)) {
        const icon = document.createElement('canvas');
        icon.width = icon.height = 144;
        const g = artContext(icon);
        g.translate(72, 72);
        g.scale(50, 50);
        portrait(g, index, moon, 0, false);
        icons.set(key, icon);
      }
      ctx.drawImage(icons.get(key), -1.44, -1.44, 2.88, 2.88);
    } else portrait(ctx, index, moon, t, true);
    ctx.restore();
  };
})();

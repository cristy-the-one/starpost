// The relief maps are periodic in longitude. Only the visible hemisphere
// is projected each frame, with lighting fixed in screen space as it spins.
const drawWorld = (() => {
  const circle = 2 * Math.PI;
  const clamp01 = (v) => Math.min(1, Math.max(0, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const smooth = (v) => v * v * (3 - 2 * v);
  const ramp = (a, b, v) => smooth(clamp01((v - a) / (b - a)));
  const colors = ['#42ffd2', '#84eaff', '#ffc746', '#ffd6ac', '#ff8599', '#92fbc6', '#abbaff', '#f4adff'];
  const tilts = [-0.29, 0.24, -0.22, -0.57, 0.3, -0.2, 0.63, -0.46];
  const moons = [
    [228, 180, 143],
    [241, 130, 120],
    [108, 202, 180],
    [165, 181, 232],
    [208, 137, 217],
  ];

  // Seed locally so the set of visited planets cannot affect the game.
  let seed = 12654;
  function random() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  const noise = Float32Array.from({ length: 256 * 256 }, () => random() - 0.5);
  function field(u, v, n) {
    const x = u * n,
      y = v * n;
    const i = Math.floor(x),
      j = Math.floor(y);
    const fx = smooth(x - i),
      fy = smooth(y - j);
    const a = i & (n - 1),
      b = (i + 1) & (n - 1);
    const h = (j & 255) * 256,
      k = ((j + 1) & 255) * 256;
    return mix(mix(noise[h + a], noise[h + b], fx), mix(noise[k + a], noise[k + b], fx), fy);
  }
  function terrain(u, v) {
    return (
      field(u, v, 8) +
      0.56 * field(u, v, 16) +
      0.31 * field(u, v, 32) +
      0.18 * field(u, v, 64) +
      0.09 * field(u, v, 128) +
      0.05 * field(u, v, 256)
    );
  }

  function paintRows(map, first, last) {
    const { w, id, data } = map;
    for (let y = first; y < last; y++) {
      const v = y / w + id * 2.7;
      const lat = (y / w) * 4 - 1;
      let prev = 0;
      for (let x = 0; x < w; x++) {
        const u = x / w;
        const grain = field(u, v, 256);
        const a = terrain(u, v),
          b = terrain(u + 0.071, v + 0.47);
        const p = u + a * 0.042,
          q = v + 0.038 * b;
        let r, g, blue;
        if (id === 15) {
          // A shallow turquoise shelf outlines the islands. A second,
          // stretched noise field adds long pennants of high cloud.
          const h = terrain(p, q) + grain * 0.14;
          const coast = ramp(-0.21, 0.02, h),
            land = ramp(0.015, 0.042, h);
          const hills = ramp(0.015, 0.25, h);
          const sun = Math.max(0.46, 1 + (h - prev) * 3.1);
          prev = h;
          r = mix(5 + 64 * coast, (185 - 162 * hills) * sun, land);
          g = mix(78 + 156 * coast + b * 39, (228 - 85 * hills) * sun, land);
          blue = mix(148 + 47 * coast, (70 + 13 * hills) * sun, land);
          const cloud = ramp(0.16, 0.51, terrain(u * 2, q * 6) + grain * 0.12);
          r = mix(r, 255, cloud * 0.94);
          g = mix(g, 255, cloud * 0.94);
          blue = mix(blue, 248, cloud * 0.94);
        } else if (id === 16) {
          // Fold the ridges into the ice sheet. Dark glacial ravines
          // have a narrow, bright seam on the floor.
          const ice = Math.abs(terrain(p, q) + 0.06 * grain);
          const snow = ramp(0.03, 0.3, ice),
            seam = ramp(0.024, 0, ice);
          const light = 1 + (ice - prev) * 3.4 + grain * 0.25;
          prev = ice;
          r = (36 + 182 * snow + b * 41) * light;
          g = (134 + 110 * snow + a * 48 + seam * 95) * light;
          blue = (192 + 61 * snow + seam * 90) * light;
        } else if (id === 17) {
          // Shear the latitude bands around the eyes of three vortices.
          const k = Math.round(u * 3 - 0.5);
          const dx = u * 3 - k - 0.5,
            dy = (lat - (k === 1 ? 0.19 : -0.26)) * 1.12;
          const d = Math.sqrt(dx * dx + dy * dy);
          const angle = 6.9 * ramp(0.37, 0, d);
          const curve = dx * Math.sin(angle) + dy * Math.cos(angle) - dy;
          const path = q * 4 + curve * 0.54 + a * 0.06;
          const bands =
            0.28 * Math.sin(path * 27) +
            0.16 * Math.sin(path * 74) +
            0.07 * Math.sin(path * 210) +
            terrain(p, path * 2) * 0.46 +
            grain * 0.17;
          const storm = ramp(0.23, 0.19, d + grain * 0.01);
          const heat = clamp01(0.54 + bands - storm * 0.23 - ramp(0.068, 0.03, d) * 0.5);
          r = 183 + 83 * ramp(0, 0.48, heat);
          g = 71 + 175 * heat;
          blue = 30 + 22 * heat + 121 * ramp(0.62, 1, heat);
        } else {
          const albedo = moons[id - 18];
          const relief = 0.97 + 0.47 * a + grain * 0.34 + 0.22 * b + (a - prev) * 0.69;
          prev = a;
          r = albedo[0] * relief;
          g = albedo[1] * relief;
          blue = albedo[2] * relief;
        }
        const h = (w * y + x) * 3;
        data[h] = r;
        data[h + 1] = g;
        data[h + 2] = blue;
      }
    }
  }

  function craters({ w, data, id }) {
    seed = 45629 * id;
    for (let i = 0; i < 94; i++) {
      const cx = Math.floor(random() * w);
      const cy = Math.floor((0.08 + 0.34 * random()) * w);
      const r = (0.004 + 0.05 * Math.pow(random(), 6)) * w;
      const spill = Math.ceil(r * 1.4);
      for (let y = -spill; y <= spill; y++) {
        for (let x = -spill; x <= spill; x++) {
          const d = Math.sqrt(x * x + y * y) / r + 0.07 * noise[(x + y * 256) & 65535];
          if (d >= 1.35) continue;
          const light = ((x + y) * 0.82) / r;
          const floor = 0.64 + light * 0.55;
          const edge = 1.12 - 0.32 * light;
          const gain = mix(mix(floor, edge, ramp(0.76, 1, d)), 1, ramp(1, 1.35, d));
          const h = ((cy + y) * w + ((cx + x) & (w - 1))) * 3;
          for (let k = 0; k < 3; k++) data[h + k] *= gain;
        }
      }
    }
  }

  function makeMap(id, w) {
    return { id, w, data: new Uint8ClampedArray(w * w * 1.5) };
  }
  // Bake terrain a few scanlines at a time between frames. If opened
  // immediately, the chart can use a small version while the map finishes.
  const maps = [],
    icons = [],
    frames = [];
  let id = 15,
    row = 0,
    map;
  function bake() {
    if (!map) map = makeMap(id, id < 18 ? 1024 : 512);
    const end = Math.min(row + 16, map.w / 2);
    paintRows(map, row, end);
    row = end;
    if (row === map.w / 2) {
      if (id >= 18) craters(map);
      maps[id++] = map;
      row = 0;
      map = null;
    }
    if (id <= 22) setTimeout(bake, 0);
  }
  setTimeout(bake, 0);

  function sphere(n, tilt) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = n;
    const ctx = artContext(canvas);
    const im = ctx.createImageData(n, n);
    const points = new Float32Array(6 * n * n);
    let k = 0;
    // The light comes from the same upper left as on Sapphire and Ember.
    const lx = -0.71 * Math.cos(tilt) - 0.58 * Math.sin(tilt);
    const ly = 0.71 * Math.sin(tilt) - 0.58 * Math.cos(tilt);
    for (let i = 0; i < n * n; i++) {
      const x = (((i % n) + 0.5) * 2) / n - 1,
        y = ((Math.floor(i / n) + 0.5) * 2) / n - 1;
      const h = 1 - x * x - y * y;
      if (h <= 0) continue;
      const z = Math.sqrt(h);
      const l = x * lx + y * ly + z * 0.4;
      const shade = ramp(-0.52, 0.91, l);
      const rim = Math.pow(1 - z, 3) * ramp(-0.52, 0.56, l);
      const gleam = ramp(0.82, 1, l);
      const glow = 1 - shade;
      points[k++] = i * 4;
      points[k++] = Math.atan2(x, z) / circle + 0.5;
      points[k++] = Math.asin(y) / circle + 0.25;
      points[k++] = shade;
      points[k++] = 220 * rim + 57 * gleam;
      points[k++] = glow * (12 + 18 * (1 - z));
      im.data[i * 4 + 3] = 255 * clamp01((h * n) / 4);
    }
    return { canvas, ctx, im, points: points.subarray(0, k) };
  }
  function light(frame, texture, angle) {
    const { w, data } = texture;
    const { ctx, im, points } = frame;
    const out = im.data;
    for (let k = 0; k < points.length; k += 6) {
      const i = points[k],
        u = (points[k + 1] + angle) * w,
        v = Math.floor(points[k + 2] * w) * w;
      const x = Math.floor(u),
        f = u - x;
      const a = 3 * (v + (x & (w - 1))),
        b = 3 * (v + ((x + 1) & (w - 1)));
      const s = points[k + 3],
        highlight = points[k + 4],
        glow = points[k + 5];
      out[i] = mix(data[a], data[b], f) * (0.08 + s * 1.02) + highlight + glow * 0.34;
      out[i + 1] = mix(data[a + 1], data[b + 1], f) * (0.11 + s * 0.93) + highlight * 0.86 + glow * 0.5;
      out[i + 2] = mix(data[a + 2], data[b + 2], f) * (0.25 + s * 0.66) + highlight * 0.61 + glow * 1.54;
    }
    ctx.putImageData(im, 0, 0);
  }

  // An auroral curtain flares above Glacier's north cap. The base follows
  // the polar oval, with fine rays streaming out along the field lines.
  function makeRay() {
    const ray = document.createElement('canvas');
    ray.width = 3;
    ray.height = 72;
    const ctx = artContext(ray);
    const glow = ctx.createLinearGradient(0, 72, 0, 0);
    glow.addColorStop(0, '#1affce00');
    glow.addColorStop(0.14, '#1affbb');
    glow.addColorStop(0.67, '#3f98ffad');
    glow.addColorStop(1, '#d946ff00');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 3, 72);
    return ray;
  }
  const ray = makeRay();
  function aurora(ctx, r, t) {
    ctx.scale(r, r);
    ctx.globalCompositeOperation = 'lighter';
    const opacity = ctx.globalAlpha;
    for (let i = 0; i < 175; i++) {
      const a = i / 175;
      const x = (a - 0.44) * 1.12;
      const y = -0.68 - x * x * 0.32 + 0.048 * Math.sin(10 * x + t) + 0.024 * Math.cos(21 * x - t * 2);
      ctx.globalAlpha =
        opacity * Math.sin(a * Math.PI) * clamp01(0.28 + 0.22 * Math.sin(43 * x + t) + 0.25 * noise[i]);
      ctx.drawImage(ray, x, -1.2, 0.008, y + 1.2);
    }
  }

  return function drawWorld(ctx, id, x, y, r, t = 0) {
    const icon = r < 40;
    const moon = id >= 18;
    const tilt = tilts[id - 15];
    const color = colors[id - 15];
    if (!maps[id]) {
      const small = makeMap(id, 128);
      paintRows(small, 0, small.w / 2);
      if (moon) craters(small);
      maps[id] = small;
    }
    const cache = icon ? icons : frames;
    const disk = (cache[id] ??= sphere(icon ? 60 : moon ? 166 : 392, tilt));
    const tick = icon ? 0 : Math.floor(t * 24);
    if (disk.tick !== tick || disk.map !== maps[id]) {
      light(disk, maps[id], (tick * (moon ? 0.0016 : 0.00072)) % 1);
      disk.tick = tick;
      disk.map = maps[id];
    }
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);
    const halo = ctx.createRadialGradient(0, 0, 0.95 * r, 0, 0, 1.31 * r);
    halo.addColorStop(0, color + (moon ? '58' : 'a0'));
    halo.addColorStop(0.21, color + (moon ? '16' : '3a'));
    halo.addColorStop(1, color + '00');
    ctx.fillStyle = halo;
    ctx.fillRect(-1.32 * r, -1.32 * r, 2.64 * r, 2.64 * r);
    ctx.drawImage(disk.canvas, -r, -r, r * 2, r * 2);
    if (!icon && id === 16) aurora(ctx, r, t);
    ctx.restore();
  };
})();

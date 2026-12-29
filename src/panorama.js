// The cloud bank is an equirectangular sky at infinity. A nearer volume
// of stars drifts against it as the pilot moves, turns and changes height.
const drawPanorama = (() => {
  const size = 2048,
    half = size / 2,
    angular = size / tau,
    tile = 16;
  const { cos, sin, atan2, sqrt, min, max, floor } = Math;
  const hues = ['#95ecff', '#a2ffde', '#ffb577', '#dccaff', '#ffb8d7', '#fcfda9'];
  function surface(w, h) {
    const b = document.createElement('canvas');
    b.width = w;
    b.height = h;
    return artContext(b);
  }
  // Cross-fade three overlapping views and wrap the last overlap past
  // longitude zero. Fade the poles so a seam never appears on steep turns.
  function panorama(sys) {
    const globe = surface(size, half);
    const step = size / 3,
      band = surface(880, 552);
    globe.fillStyle = '#010314';
    globe.fillRect(0, 0, size, half);
    for (let i = 0; i < 3; i++) {
      band.save();
      const w = band.canvas.width,
        h = band.canvas.height;
      band.clearRect(0, 0, w, h);
      if (i === 1 && sys) {
        band.translate(w, 0);
        band.scale(-1, 1);
      }
      if (!sys) {
        const src = art.sky;
        // Position the blue, gold and violet clouds above the travel lanes.
        band.drawImage(
          src,
          src.width * [0.18, 0.05, 0][i],
          0,
          src.width * [0.82, 0.94, 0.85][i],
          src.height * 0.9,
          0,
          0,
          w,
          h,
        );
        band.globalCompositeOperation = 'lighter';
        band.globalAlpha = [0.74, 0.22, 0.85][i];
        band.translate(w, h);
        band.scale(-1, -1);
        band.drawImage(src, src.width * 0.16, 0, src.width * 0.84, src.height * 0.895, 0, 0, w, h);
      } else drawDeepSky(band, sys, w, h, 7 * i, 5250 * (i - 1), 3130 * (1 - i));
      band.restore();
      band.save();
      band.globalCompositeOperation = 'destination-in';
      for (const [a, b] of [
        [w, 0],
        [0, h],
      ]) {
        const g = band.createLinearGradient(0, 0, a, b);
        g.addColorStop(0, '#0000');
        g.addColorStop(0.21, '#000');
        g.addColorStop(0.79, '#000');
        g.addColorStop(1, '#0000');
        band.fillStyle = g;
        band.fillRect(0, 0, w, h);
      }
      band.restore();
      const x = Math.round(i * step - (w - step) / 2),
        y = half / 2 - h / 2 + [30, -42, 54][i];
      globe.globalCompositeOperation = 'lighter';
      globe.globalAlpha = sys ? 0.81 : 0.8;
      globe.drawImage(band.canvas, x, y);
      if (x < 0) globe.drawImage(band.canvas, x + size, y);
      if (x + w > size) globe.drawImage(band.canvas, x - size, y);
    }
    if (!sys) {
      for (const [x, y, r, tint] of [
        [350, 412, 301, '#81439555'],
        [818, 518, 302, '#ed4d6c44'],
        [1405, 605, 286, '#4749b777'],
        [1666, 604, 320, '#13becc37'],
      ]) {
        const gradient = globe.createRadialGradient(x, y, 0, x, y, r);
        gradient.addColorStop(0, tint);
        gradient.addColorStop(1, tint.slice(0, 7) + '00');
        globe.fillStyle = gradient;
        globe.fillRect(x - r, y - r, r * 2, r * 2);
      }
    }
    return new Uint32Array(globe.getImageData(0, 0, size, half).data.buffer);
  }

  let source,
    system = -1,
    ctx,
    image,
    pixels,
    top,
    bottom,
    last;
  // Sample an opaque sky with 8-bit bilinear weights. A power-of-two mask
  // wraps longitude. Red and blue share an integer with space for carries.
  function sample(u, z) {
    const uu = floor(u),
      zz = floor(z),
      a = ((u - uu) * 256) | 0,
      b = ((z - zz) * 256) | 0;
    const p = (uu & (size - 1)) + zz * size,
      q = ((uu + 1) & (size - 1)) + zz * size;
    const i0 = source[p],
      i1 = source[q],
      i2 = source[p + size],
      i3 = source[q + size];
    const rb0 = (((i0 & 0xff00ff) * (256 - a) + (i1 & 0xff00ff) * a) >>> 8) & 0xff00ff;
    const rb1 = (((i2 & 0xff00ff) * (256 - a) + (i3 & 0xff00ff) * a) >>> 8) & 0xff00ff;
    const green0 = (i0 & 0xff00) * (256 - a) + (i1 & 0xff00) * a;
    const green1 = (i2 & 0xff00) * (256 - a) + (i3 & 0xff00) * a;
    return (
      0xff000000 |
      (((rb0 * (256 - b) + rb1 * b) >>> 8) & 0xff00ff) |
      (((green0 * (256 - b) + green1 * b) >>> 16) & 0xff00)
    );
  }
  // Interpolate the inverse projection across small blocks in a soft
  // background buffer. The lights and the gameplay layer stay full resolution.
  function clouds(v, sp, cp, sr, cr) {
    // A straight flight only needs to update the moving star field.
    const pose = [v.sys, W, H, v.cx, v.cy, v.focal, v.yaw, v.pitch, v.roll];
    if (last && pose.every((p, i) => Math.abs(p - last[i]) < 0.00024)) {
      c.drawImage(ctx.canvas, 0, 0, W, H);
      return;
    }
    last = pose;
    if (system !== v.sys) {
      source = panorama(v.sys);
      system = v.sys;
    }
    const density = min(1, sqrt(160000 / (W * H)));
    const w = tile * Math.ceil((W * density) / tile),
      h = tile * Math.ceil((H * density) / tile);
    if (!ctx || ctx.canvas.width !== w || ctx.canvas.height !== h) {
      ctx = surface(w, h);
      image = ctx.createImageData(w, h);
      pixels = new Uint32Array(image.data.buffer);
      top = new Float32Array(2 * (w / tile + 1));
      bottom = top.slice();
    }
    const center = half + (v.yaw % tau) * angular;
    for (let y = 0; y <= h; y += tile) {
      const dy = ((y * H) / h - v.cy) / v.focal;
      for (let x = 0, i = 0; x <= w; x += tile) {
        const dx = ((x * W) / w - v.cx) / v.focal;
        const right = dx * cr + dy * sr,
          up = dx * sr - dy * cr,
          forward = cp - up * sp;
        bottom[i++] = center + angular * atan2(right, forward);
        bottom[i++] = half / 2 - angular * atan2(sp + cp * up, sqrt(forward * forward + right * right));
      }
      if (y)
        for (let x = 0, i = 0; x < w; x += tile, i += 2) {
          for (let k = 0; k < tile; k++) {
            const a = k / tile,
              b = 1 - a;
            let u = b * top[i] + a * bottom[i],
              z = b * top[i + 1] + a * bottom[i + 1];
            const du = (b * top[i + 2] + a * bottom[i + 2] - u) / tile;
            const dz = (b * top[i + 3] + a * bottom[i + 3] - z) / tile;
            let n = (y - tile + k) * w + x;
            for (let j = 0; j < tile; j++, u += du, z += dz) pixels[n++] = sample(u, z);
          }
        }
      const swap = top;
      top = bottom;
      bottom = swap;
    }
    ctx.putImageData(image, 0, 0);
    c.drawImage(ctx.canvas, 0, 0, W, H);
  }

  let seed = 942714;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const stars = Array.from({ length: 4320 }, (_, i) => {
    const a = tau * rnd(),
      z = rnd() * 2 - 1,
      r = sqrt(1 - z * z);
    const near = i < 1540;
    return {
      x: near ? rnd() - 0.5 : cos(a) * r,
      y: near ? rnd() - 0.5 : sin(a) * r,
      z: near ? rnd() - 0.5 : z,
      near,
      light: rnd(),
      size: rnd() ** 4,
      phase: rnd() * tau,
    };
  });
  const drift = (u) => u - floor(0.5 + u);
  return function drawPanorama(v) {
    const yawS = sin(v.yaw),
      yawC = cos(v.yaw),
      sp = sin(v.pitch),
      cp = cos(v.pitch),
      sr = sin(v.roll),
      cr = cos(v.roll);
    c.save();
    clouds(v, sp, cp, sr, cr);
    const speed = lowMotion ? 0 : min(v.speed / 1300, 1.3);
    const unit = max(0.6, min(1.7, U));
    const stretch = lowMotion ? 0 : speed * 0.035 + v.boost * 0.24;
    const axisX = v.cx - (sr * v.focal * sp) / cp,
      axisY = v.cy + (cr * v.focal * sp) / cp;
    const px = v.x / 7400,
      py = v.y / 7400,
      pz = v.z / 7400;
    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      if (s.near && lowMotion) continue;
      let { x, y, z } = s;
      if (s.near) {
        x = drift(x - px);
        y = drift(y - py);
        z = drift(z - pz);
      }
      const d = x * yawC + y * yawS,
        depth = d * cp + z * sp;
      if (depth < 0.024) continue;
      const scale = v.focal / depth;
      const right = (y * yawC - x * yawS) * scale,
        down = (d * sp - z * cp) * scale;
      const sx = v.cx + right * cr - down * sr,
        sy = v.cy + right * sr + down * cr;
      if (sx < -12 || sx > W + 12 || sy < -12 || sy > H + 12) continue;
      const light = s.near ? min(1, (0.25 - x * x - y * y - z * z) * 10) : 1;
      if (light <= 0) continue;
      const pulse = lowMotion ? 0.77 : 0.8 + 0.2 * sin(s.phase + v.t * (1 + s.size));
      const radius = unit * (0.86 + s.size * 1.63) * (s.near ? min(2.4, 0.34 / depth) : 1);
      const color = i % 11 === 0 ? '#ffe0ab' : i % 3 ? hues[v.sys] : '#f5fcff';
      c.globalAlpha = light * pulse * (0.52 + s.light * 0.48);
      if (stretch > 0.02 && s.near) {
        const dx = sx - axisX,
          dy = sy - axisY;
        streak(
          sx,
          sy,
          stretch * sqrt(dx * dx + dy * dy) * min(1, 0.29 / depth),
          atan2(dy, dx),
          color,
          0.6 * radius,
        );
      }
      if (s.size > 0.87 && i % 4 === 0) gleam(sx, sy, 3.8 * radius, color);
      else {
        c.fillStyle = color;
        c.fillRect(sx, sy, radius, radius);
      }
    }
    c.restore();
  };
})();

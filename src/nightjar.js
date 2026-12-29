// Nightjar's door and its post office share the same winged brass crest.
// The door is drawn in units of its circular trigger, the post in the
// 228-unit coordinate space used by the encounter portraits.
const { drawFireflyGate, drawLanternPost } = (() => {
  const { sin, cos, PI } = Math;
  const tau = PI * 2,
    ink = '#171538',
    cream = '#fff3c3',
    gold = '#ffd76d',
    mint = '#88ffda';
  const paths = new Map();
  function shape(g, d, fill, edge, width = 2) {
    if (!paths.has(d)) paths.set(d, new Path2D(d));
    const p = paths.get(d);
    if (fill) {
      g.fillStyle = fill;
      g.fill(p);
    }
    if (edge) {
      g.strokeStyle = edge;
      g.lineWidth = width;
      g.stroke(p);
    }
  }
  function at(g, x, y, angle, fn) {
    g.save();
    g.translate(x, y);
    g.rotate(angle);
    fn();
    g.restore();
  }
  function grad(g, ...stops) {
    stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s));
    return g;
  }
  function sky(g, y1, y2, ...stops) {
    return grad(g.createLinearGradient(0, y1, 0, y2), ...stops);
  }
  function dot(g, x, y, r, tint) {
    g.beginPath();
    g.arc(x, y, r, 0, tau);
    g.fillStyle = tint;
    g.fill();
  }
  function ring(g, x, y, r, color, width = 2, a = 0, b = tau) {
    g.beginPath();
    g.arc(x, y, r, a, b);
    g.strokeStyle = color;
    g.lineWidth = width;
    g.stroke();
  }
  function halo(g, x, y, r, tint) {
    dot(g, x, y, r, grad(g.createRadialGradient(x, y, 0, x, y, r), tint, tint.slice(0, 7) + '00'));
  }
  function glint(g, x, y, r) {
    at(g, x, y, 0, () => {
      g.scale(r, r);
      shape(g, 'M0 -1Q.1 -.08 .8 0Q.1 .12 0 1Q-.1 .09 -.8 0Q-.12 -.1 0 -1', '#fffde8');
    });
  }
  function letter(g, x, y, w, a = 0) {
    at(g, x, y, a, () => {
      g.scale(w / 20, w / 20);
      shape(g, 'M-10 -7H10V7H-10Z', cream, ink, 1.3);
      shape(g, 'M-9 6L0 0L9 6M-9 -6L0 1L9 -6', '#fffbe7', '#cf7a3d', 1.25);
      dot(g, 0, 1.4, 2.4, '#e14532');
    });
  }
  function wings(g, t) {
    const brass = sky(g, -67, 22, '#fffada', '#ffbd4a', '#c26326', '#ffe578');
    for (const direction of [-1, 1]) {
      g.save();
      g.scale(direction, 1);
      at(g, 88, 0, -0.06 + 0.055 * sin(t * 2.7), () => {
        for (let i = 0; i < 3; i++) {
          g.save();
          g.translate(0, i * 26);
          g.scale(1 - 0.17 * i, 1);
          shape(g, 'M-15 -28Q23 -32 85 -65 Q69 -23 39 -10L-12 8Z', brass, ink, 5);
          shape(g, 'M-10 -22Q38 -33 75 -54Q43 -14 -12 -5Z', '#fdf29c');
          shape(g, 'M-10 -7Q40 -23 64 -33Q45 -10 -10 -3Z', '#88ffe4');
          g.restore();
        }
      });
      g.restore();
    }
  }
  function drawFireflyGate(g, x, y, r, t) {
    g.save();
    g.translate(x, y);
    g.scale(r / 100, r / 100);
    g.lineJoin = g.lineCap = 'round';
    halo(g, 0, 0, 190, '#74fada8a');
    wings(g, t);
    const brass = sky(g, -100, 100, cream, '#e77923', '#fff391', '#cb5023', gold);
    dot(g, 0, 0, 107, ink);
    dot(g, 0, 0, 103, brass);
    dot(g, 0, 0, 96, '#164966');
    ring(g, 0, 0, 88, mint, 3);
    dot(
      g,
      0,
      0,
      85,
      grad(g.createRadialGradient(0, 0, 0, 0, 0, 85), '#080e31', '#122955', '#147989', '#73ffe2'),
    );
    for (let i = 0; i < 20; i++) {
      const a = (i * tau) / 20 + t * 0.14;
      dot(g, 92 * cos(a), 92 * sin(a), 1.9, i % 2 ? mint : cream);
      const phase = (i * 0.397 + t * 0.33) % 1,
        d = phase * phase * 72;
      const b = a + phase;
      const u = d * cos(b),
        v = d * sin(b);
      ring(g, 0, 0, d, mint + '66', 0.5 + phase, b - 0.76, b);
      halo(g, u, v, 13 * phase, gold + 'c4');
      glint(g, u, v, 1 + phase * 6);
    }
    for (let i = 0; i < 5; i++) {
      const a = (i * tau) / 5 - t * 0.9;
      ring(g, 0, 0, 72 + 4 * sin(2 * t + i), cream, 2, a, a + 0.41);
    }
    dot(g, 0, -96, 25, ink);
    dot(g, 0, -96, 21, brass);
    dot(g, 0, -96, 18, '#145570');
    letter(g, 0, -96, 27);
    glint(g, 0, 0, 12 + 4 * sin(t * 3));
    halo(g, 0, 0, 25, '#fdac5b9c');
    for (const side of [-1, 1]) {
      for (let j = 0; j < 7; j++) {
        const phase = (t * 0.3 + 0.283 * j) % 1;
        const u = (102 + 22 * cos(phase * PI) + 8 * cos(t + j)) * side,
          v = 78 - 146 * phase;
        const brightness = sin(phase * PI);
        halo(g, u, v, 15 * brightness, '#ffb63496');
        dot(g, u, v, 3 * brightness, cream);
      }
    }
    g.restore();
  }

  function blossom(g, x, y, size, angle) {
    at(g, x, y, angle, () => {
      g.scale(size, size);
      for (let i = 0; i < 5; i++) {
        g.rotate(tau / 5);
        dot(g, 0, -0.63, 0.43, cream);
      }
      dot(g, 0, 0, 0.52, '#ff8042');
    });
  }
  function tree(g, t, growth) {
    at(g, 57, 33, 0.016 * sin(2 * t), () => {
      if (growth < 1) {
        shape(g, 'M-11 0Q4 -24 18 2Z', '#bd9250');
        shape(g, 'M-7 0L6 -6L13 1', '#774763');
        if (growth <= 0) return;
        g.scale(growth, growth);
      }
      halo(g, 1, -94, 106, '#89ffaeac');
      shape(
        g,
        'M-13 3Q7 -18 -3 -59L-19 -85L0 -66L8 -106L7 -52L36 -79Q8 -40 9 -26Q13 -2 23 0Z',
        sky(g, -117, 2, '#006361', '#915239', '#b37847'),
        ink,
        3,
      );
      shape(g, 'M3 -6Q9 -36 2 -57L15 -64L8 -52Q11 -34 9 -19Z', '#ffba58');
      for (const [x, y, r] of [
        [-25, -85, 29],
        [31, -82, 28],
        [10, -112, 26],
        [-3, -92, 33],
        [17, -78, 21],
      ]) {
        const leaf = grad(
          g.createRadialGradient(x - r * 0.36, y - r * 0.56, 1, x, y, r),
          '#ccff95',
          '#2cdf8a',
          '#0d8273',
        );
        dot(g, x, y, r, leaf);
        ring(g, x, y, r, '#dcffc6', 1.8, PI, PI * 1.52);
      }
      for (let i = 0; i < 28; i++) {
        const a = i * 2.41,
          rad = Math.sqrt(i / 28);
        const x = 1 + 51 * rad * cos(a),
          y = -93 + 36 * rad * sin(a);
        const pulse = sin(t * 2.2 + i);
        if (i % 3 === 0) blossom(g, x, y, 6 + pulse, a);
        else {
          halo(g, x, y, 14 + pulse * 5, '#dcff9bad');
          glint(g, x, y, 4.7 + 2.6 * pulse);
        }
      }
      for (let i = 0; i < 3; i++) {
        at(g, -36 + i * 39, -83, 0.18 * sin(t * 2.3 + i), () => {
          const length = i === 1 ? 52 : 42;
          g.translate(0, length);
          shape(g, 'M0 -39V-7', null, gold, 1.7);
          halo(g, 0, 0, 25, '#ff9137cc');
          shape(g, 'M-7 -4L0 -10L7 -4V6L0 10L-7 6Z', gold, ink, 2);
          shape(g, 'M-4 -5H4V6H-4Z', '#fffcd0');
        });
      }
    });
  }
  function office(g, t, lit) {
    const window = lit ? '#fff39c' : '#59afce';
    // Brick chimney, side wall and copper roof.
    shape(g, 'M-66 -41V-82H-50V-37M-69 -86H-47V-79H-69Z', '#a14c3a', ink, 3);
    shape(
      g,
      'M-72 -29L-29 -59L27 -35L34 31L-70 39Z',
      sky(g, -39, 33, '#80343c', '#c9552a', '#bc5545'),
      ink,
      3,
    );
    shape(
      g,
      'M-74 -39L-53 -71L-8 -73L37 -30L-52 -24Z',
      sky(g, -75, -27, '#f5893a', '#bd2f34', '#831e3a'),
      ink,
      3,
    );
    shape(g, 'M-72 -36L-40 -41M-62 -54L-28 -56M-52 -66L-22 -68', null, '#ffaf56', 2);
    // Warm ivory facade with masonry arches.
    shape(g, 'M-44 -37L-9 -70L27 -35V35H-44Z', sky(g, -40, 35, '#ffd57e', '#fff2c1', '#dc8f48'), ink, 3.8);
    shape(
      g,
      'M-48 -26H-78L-75 -34H-47L-9 -81L37 -34L34 -24L-9 -61L-43 -22Z',
      sky(g, -86, -20, '#ffdf78', '#b72d35', '#ec4e22'),
      ink,
      3.5,
    );
    shape(g, 'M-75 -28H-45L-9 -71L34 -29', null, cream, 2.8);
    shape(g, 'M-34 34V-2H16V34', null, '#e69442', 4);
    shape(g, 'M-26 35V13C-26 -8 8 -8 8 13V35Z', '#ac2937', ink, 3.1);
    shape(g, 'M-21 34V12C-21 -3 3 -3 3 12V34Z', '#df4229');
    shape(g, 'M-18 13Q-18 -4 0 4V13Z', window);
    shape(g, 'M-16 18H-2', null, ink, 2.7);
    dot(g, -2, 25, 2.5, gold);
    for (const x of [-59, 18]) {
      at(g, x, 4, 0, () => {
        if (lit) halo(g, 0, 0, 28, '#ffb33ab7');
        shape(g, 'M-6 10V-6Q-6 -19 6 -13V10Z', window, ink, 2.6);
        shape(g, 'M0 10V-12M-6 0H6', null, '#995439', 1.8);
        shape(g, 'M-9 11H9', null, cream, 2.5);
      });
    }
    // A winged sign under the clock, echoing the gateway.
    at(g, -9, -13, 0, () => {
      g.scale(0.2, 0.2);
      wings(g, t);
    });
    letter(g, -9, -13, 29);
    dot(g, -9, -43, 14, ink);
    dot(g, -9, -43, 11, gold);
    dot(g, -9, -43, 9, '#172047');
    at(g, -9, -43, lit ? t * 0.42 : 0, () => shape(g, 'M-5 -2L0 0V-7', null, cream, 2.3));
    dot(g, -9, -43, 1.7, cream);
    shape(g, 'M-9 -78V-104', null, ink, 4);
    shape(g, 'M-9 -102Q1 -108 17 -98L9 -94L17 -87Q1 -94 -9 -87Z', '#ea4538', '#ffca7c', 1.8);
    glint(g, -1, -97, 5);
    if (lit) {
      halo(g, -9, -14, 44, '#ffd95b66');
      for (let i = 0; i < 5; i++) {
        const f = (t * 0.39 + 0.2 * i) % 1;
        dot(g, -57 + 23 * f * f, -89 - f * 36, 3 + 6 * f, 'rgba(201,239,250,' + 0.35 * (1 - f) + ')');
      }
    }
  }
  function drawLanternPost(g, t, done) {
    const lit = done || story.step >= 5;
    g.translate(0, 4 * sin(1.7 * t) + 7);
    halo(g, 0, 2, 152, lit ? '#feb73e73' : '#6deaff4a');
    // A broken-off hillside with shafts of cooling rock and trailing vines.
    shape(
      g,
      'M-103 35L-81 19L-29 17L4 25L63 19L102 39L72 67L36 68L12 100L-4 82L-41 91L-55 67L-79 62Z',
      sky(g, 35, 102, '#6a3575', '#33226a', '#142154'),
      ink,
      4,
    );
    shape(
      g,
      'M-79 59L-96 39L-65 46L-64 61M-42 85L-53 54L-21 56ZM13 97L4 58L36 55ZM47 64L69 45L93 44L68 62Z',
      '#895378',
    );
    shape(
      g,
      'M-103 35L-73 15L-41 13L4 25L62 13L102 39L65 50L-4 59L-76 47Z',
      sky(g, 14, 55, '#1f685c', lit ? '#c2ff76' : '#72bb8c', '#0c7467'),
      ink,
      3,
    );
    shape(g, 'M-40 50L-19 27L-1 26L26 56L-5 60Z', '#efa25c');
    shape(g, 'M-29 47H13M-24 39H5', null, cream, 3);
    for (let i = 0; i < 9; i++) {
      const x = -83 + i * 20,
        y = 43 + 15 * cos(x * 0.021);
      at(g, x, y, 0.13 * sin(i + t), () => {
        const length = 11 + ((i * 23) % 27);
        g.scale(1, length / 23);
        shape(g, 'M0 0Q5 10 0 23', null, '#40b67e', 3);
        dot(g, 0, 22, 3.2, lit ? gold : '#8cdfb7');
        if (lit) halo(g, 0, 22, 11, '#ff971aab');
      });
    }
    // The branch unfolds while Dot holds the seed in place. The lit tree
    // remains on the hill in subsequent flights and in the postcard.
    const growth = lit ? 1 : trip.system === 5 ? Math.min(1, trip.progress / 1.2) : 0;
    tree(g, t, growth * growth * (3 - 2 * growth));
    office(g, t, lit);
    if (lit) {
      for (let i = 0; i < 5; i++) {
        const a = t * 0.6 + (i * tau) / 5;
        const x = 116 * cos(a),
          y = 82 * sin(a) - 6;
        if (i === 1 || i === 4) drawDispatchArt(g, 1, x, y, 22, t + i, 1);
        else letter(g, x, y, 19, 0.22 * sin(a * 7));
      }
    }
  }
  return { drawFireflyGate, drawLanternPost };
})();

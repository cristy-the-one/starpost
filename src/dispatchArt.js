// Illustrations for the dispatch desk and their in-flight counterparts.
// Work in a 200-unit square with a common clock, so pausing freezes the details.
const drawDispatchArt = (() => {
  const tau = Math.PI * 2;
  const { sin, cos } = Math;
  const paths = new Map();
  const ink = '#17213f',
    gold = '#ffbe37',
    cream = '#fff4bf',
    cyan = '#5bfaff';
  function paint(g, shape, fill, edge, width = 3) {
    if (fill) {
      g.fillStyle = fill;
      g.fill(shape);
    }
    if (edge) {
      g.strokeStyle = edge;
      g.lineWidth = width;
      g.stroke(shape);
    }
  }
  function path(g, d, ...style) {
    if (!paths.has(d)) paths.set(d, new Path2D(d));
    paint(g, paths.get(d), ...style);
  }
  function oval(g, x, y, w, h, ...style) {
    const p = new Path2D();
    p.ellipse(x, y, w, h, 0, 0, tau);
    paint(g, p, ...style);
  }
  function dot(g, x, y, r, ...style) {
    oval(g, x, y, r, r, ...style);
  }
  function at(g, x, y, a, fn) {
    g.save();
    g.translate(x, y);
    g.rotate(a);
    fn();
    g.restore();
  }
  function gradient(grad, colors) {
    colors.forEach((c, i) => grad.addColorStop(i / (colors.length - 1), c));
    return grad;
  }
  function vertical(g, y1, y2, ...colors) {
    return gradient(g.createLinearGradient(0, y1, 0, y2), colors);
  }
  function halo(g, x, y, r, c) {
    dot(g, x, y, r, gradient(g.createRadialGradient(x, y, 0, x, y, r), [c, c.slice(0, 7) + '00']));
  }
  function glint(g, x, y, r, c = cream) {
    at(g, x, y, 0, () => {
      g.scale(r, r);
      path(g, 'M0 -1Q.1 -.1 .85 0Q.1 .1 0 1Q-.1 .1 -.85 0Q-.1 -.1 0 -1', c);
    });
  }
  function metal(g, a, b) {
    return vertical(g, a, b, '#ffffff', '#fff0d4', '#ffcb7c', '#db6416', '#853234');
  }
  function drone(g, t, happy, look) {
    const dotMode = happy === 2;
    const light = dotMode ? '#ffcb41' : happy ? '#72ffd7' : '#ff6339';
    const beat = sin(t * 6) * 0.5 + 0.5;
    at(g, 0, 5 * sin(t * 3), 0.07 * sin(t * 2), () => {
      halo(g, 0, -12, 107, '#009bff83');
      path(g, 'M0 -46L0 -76', null, ink, 8);
      path(g, 'M0 -46L0 -76', null, cream, 3);
      halo(g, 0, -78, 18 + beat * 18, light);
      if (dotMode) {
        path(g, 'M0 -68C-24 -83 -6 -96 0 -85C6 -96 24 -83 0 -68Z', gold, cream, 3);
        glint(g, -6, -84, 5 + beat * 3);
      } else {
        dot(g, 0, -78, 9, light, cream, 2);
        dot(g, -2, -81, 3, 'white');
      }
      for (const side of [-1, 1]) {
        g.save();
        g.scale(side, 1);
        at(g, 46, -7, -0.16 + 0.17 * sin(10 * t), () => {
          path(g, 'M5 10Q19 37 31 51Q41 35 32 6', vertical(g, 10, 49, '#fff', '#7dfaff', '#03c2ff00'));
          path(g, 'M16 12L27 36L29 10', '#dbffff');
          path(g, 'M10 8L10 19L34 14L32 0Z', '#3b588f', ink, 3);
          path(
            g,
            'M-7 -16Q17 -17 32 -33L41 -35Q51 -10 32 -3L18 3L34 4Q29 19 2 17Z',
            metal(g, -36, 12),
            ink,
            4,
          );
          path(g, 'M0 -8Q26 -7 33 -19Q28 -5 0 1Z', '#ec422a');
        });
        g.restore();
      }
      at(g, 0, 13, 0.17 * sin(t * 3 - 0.8), () => {
        path(g, 'M-23 0L-17 30M23 0L17 30', null, '#ffd663', 4);
        path(g, 'M-33 24H33V66H-33Z', vertical(g, 24, 66, '#fffcea', '#ffda7c'), ink, 4);
        path(g, 'M-31 63L0 40L31 63M-31 26L0 50L31 26', '#fff5dc', '#c96b32', 3);
        dot(g, 0, 48, 8, '#ee382c', cream, 2);
        glint(g, 0, 48, 5);
      });
      oval(g, 0, -12, 61, 45, vertical(g, -58, 30, '#ffb83b', '#fb4936', '#9f1936'), ink, 5);
      path(g, 'M-57 -25Q-39 -58 8 -52Q41 -49 54 -31Q-17 -45 -57 -15Z', cream);
      path(g, 'M-9 -52L-5 -39L6 -39L12 -52Z', '#e3372b');
      oval(g, 0, -6, 51, 33, vertical(g, -40, 26, '#24708e', '#101737', '#153d62'), cream, 5);
      for (const s of [-1, 1]) {
        at(g, s * 22 + (dotMode ? 6 * look : 0), -6, 0, () => {
          halo(g, 0, 0, 20, '#49faff9f');
          if (dotMode && t % 4.9 < 4.48) {
            oval(g, 0, 0, 6.7, 11, cyan);
            dot(g, -1.6, -5, 3, 'white');
          } else if (happy) path(g, 'M-8 3Q0 -13 8 3', null, cyan, 6);
          else oval(g, 0, 1, 6, t % 3.8 > 3.64 ? 2 : 10, cyan);
        });
        oval(g, s * 32, 7, 6, 3, '#ff968d');
      }
      path(g, happy ? 'M-8 7Q0 20 8 7' : 'M-7 12Q0 4 7 12', null, cream, 3);
      if (!happy) path(g, 'M-31 -16L-17 -22M31 -16L17 -22', null, cyan, 3);
    });
  }
  function gate(g, t, active) {
    const tint = active ? '#fff5a2' : cyan;
    // Leave the central aperture open even on the smallest chart icon.
    const haze = gradient(g.createRadialGradient(0, 0, 43, 0, 0, 107), [
      '#00aaff00',
      '#00dafe8e',
      '#00aaff00',
    ]);
    dot(g, 0, 0, 107, haze);
    dot(g, 0, 0, 71, null, ink, 26);
    dot(g, 0, 0, 71, null, metal(g, -85, 86), 20);
    dot(g, 0, 0, 72, null, '#8e4225', 10);
    dot(g, 0, 0, 72, null, '#341d39', 6);
    dot(g, 0, 0, 58, null, tint, 4);
    for (let i = 0; i < 8; i++) {
      at(g, 0, 0, (i * tau) / 8 + t * 0.49, () => {
        path(g, 'M-16 -70Q0 -74 16 -70', null, tint, 4);
        if (i % 2 === 0) {
          const len = 31 + sin(25 * t + i) * 6;
          for (const s of [-1, 1]) {
            g.save();
            g.scale(s, 1);
            g.translate(13, -84);
            g.scale(len / 30, 1);
            path(
              g,
              'M-4 -5Q15 -7 33 0Q16 3 -3 5Z',
              gradient(g.createLinearGradient(0, 0, 32, 0), ['#fff', '#3ffaff', '#0388ff00']),
            );
            g.restore();
          }
          path(g, 'M-17 -89L0 -98L17 -89L12 -66L0 -54L-12 -66Z', metal(g, -96, -55), ink, 3);
          path(g, 'M-9 -83L0 -91L9 -83L0 -65Z', tint, '#375196', 3);
          glint(g, 0, -82, 8);
        }
      });
    }
    for (let i = 0; i < 12; i++) {
      const a = (i * tau) / 12 - t * 0.8;
      glint(g, cos(a) * 59, sin(a) * 59, 5 + 3 * sin(a * 3 + t), tint);
    }
  }
  function shard(g, t) {
    at(g, 0, 0, 0.27 * sin(t * 2.7), () => {
      halo(g, 0, 0, 100, '#4fc4ffbd');
      path(g, 'M-46 -17L11 -89L48 -28L36 29L-16 84L-39 33Z', '#476deb', '#cffefa', 5);
      path(g, 'M11 -89L-46 -17L-8 5L48 -28Z', '#9edaff');
      path(g, 'M11 -89L-8 5L-28 -29Z', 'white');
      path(g, 'M48 -28L-8 5L-16 84L36 29Z', '#66edff');
      path(g, 'M48 -28L12 10L-16 84L36 29Z', '#7588ff');
      path(g, 'M-46 -17L-8 5L-16 84Z', '#aaaaff');
      glint(g, -30, -41, 18 + 9 * sin(6 * t), 'white');
    });
  }
  function comet(g, t, chip) {
    if (chip) return shard(g, t);
    const streak = gradient(g.createLinearGradient(-24, 0, -265, 0), [
      '#f7ffff',
      '#5aefffca',
      '#7777ff87',
      '#2862ff00',
    ]);
    for (let i = 0; i < 7; i++)
      at(g, 0, 0, 0.2 * sin(2 * t + i), () => {
        g.scale(0.94 + 0.065 * cos(7 * t + i), 0.31 + 0.45 * cos(i));
        path(g, 'M9 -77Q-62 -72 -137 -44Q-201 -19 -269 0Q-167 6 -131 33Q-51 64 18 73Z', streak);
      });
    for (let i = 0; i < 19; i++) {
      const u = (i * 0.339 + t * 0.78) % 1;
      glint(g, -42 - 215 * u, 55 * sin(i * 7.82 + 2 * u), (1 - u) * 12, i % 3 ? '#aafcff' : 'white');
    }
    const plume = gradient(g.createLinearGradient(-34, 0, -253, 0), ['#ffffff', '#67ffffbf', '#30cfff00']);
    for (let i = 0; i < 8; i++)
      at(g, 0, 0, 0.15 * sin(i * 2.7 + t), () => {
        g.translate(0, 53 * sin(i * 1.94 + t));
        path(g, 'M-34 -8Q-89 -2 -245 0Q-112 1 -31 5Z', plume);
      });
    halo(g, 0, 0, 113, '#68f7ff');
    at(g, 0, 0, t * 0.61, () => {
      path(
        g,
        'M-78 -17L-49 -65L9 -78L62 -42L79 12L47 63L-13 78L-63 45Z',
        vertical(g, -80, 70, '#fff', '#5be5ff', '#5963e3'),
        '#c8ffff',
        5,
      );
      path(g, 'M-78 -17L-49 -65L-13 -21L-30 20Z', '#e7fcff');
      path(g, 'M-49 -65L9 -78L62 -42L-13 -21Z', '#9eb1fc');
      path(g, 'M-13 -21L62 -42L27 8L-30 20Z', '#d4fff8');
      path(g, 'M62 -42L79 12L47 63L27 8Z', '#557aec');
      path(g, 'M-30 20L27 8L47 63L-13 78Z', '#7dedff');
      path(g, 'M-30 20L27 8L-13 78Z', '#aabfff');
      path(g, 'M-49 -65L9 -78L-13 -21Z', '#ffffff80');
      path(g, 'M-63 45L-30 20L-13 78Z', '#6778ee');
      path(g, 'M79 12L27 8L47 63Z', '#a0edff');
      path(g, 'M-63 45L-30 20L-13 -21L62 -42M-13 78L27 8L79 12', null, '#ffffff95', 2);
      glint(g, 53, -33, 9, 'white');
      glint(g, -35, 31, 11, cyan);
      glint(g, -13, -21, 23 + 5 * sin(7 * t), 'white');
    });
    halo(g, -27, -38, 57, '#ffffffc0');
  }
  function beacon(g, t, lit) {
    const color = lit ? cyan : '#ff934e';
    const flash = lit ? 1 : 0.33 + 0.29 * sin(5 * t);
    const sweep = 0.25 * sin(2 * t);
    at(g, 0, -38, sweep, () => {
      g.globalAlpha *= flash;
      const beam = gradient(g.createLinearGradient(0, 0, 96, 0), [color, color + '69', color + '00']);
      path(g, 'M0 -10L98 -42V25L0 9Z', beam);
      path(g, 'M5 0L42 -7L34 2L83 -8L25 12L29 2Z', cream);
    });
    halo(g, 0, -34, 73, color + '92');
    path(
      g,
      'M-83 42L-59 27L-16 32L20 26L70 36L84 47L57 75L10 93L-43 81Z',
      vertical(g, 39, 91, '#b68678', '#686287', '#232345'),
      ink,
      4,
    );
    path(g, 'M-83 42L-35 45L-43 81L-66 59Z', '#ac817f');
    path(g, 'M-35 45L-5 60L10 93L-43 81Z', '#514879');
    path(g, 'M41 49L84 47L57 75L10 93Z', '#272047');
    path(
      g,
      'M-83 42L-57 26L43 26L84 47L42 52L-36 49Z',
      vertical(g, 26, 52, '#d7e46f', '#30936e'),
      '#9ddc69',
      3,
    );
    path(g, 'M-83 42L-36 49L-43 81M-36 49L-5 60L41 49M10 93L-5 60', null, '#ffb48666', 2);
    glint(g, -46, 54, 9, '#ffd680');
    glint(g, 29, 67, 6, '#61f6ff');
    for (const s of [-1, 1])
      at(g, 57 * s, 36, 0, () => {
        path(g, 'M-13 0L0 -29L14 0Z', '#1a5d68', '#19254c', 2);
        path(g, 'M-10 -10L0 -36L10 -10Z', '#86c953');
      });
    path(g, 'M-32 40L-19 -22H19L32 40Z', vertical(g, -23, 41, '#ffe9b9', '#ffffed', '#ebb575'), ink, 4);
    path(g, 'M-21 -10L22 1L25 18L-24 4ZM-27 21L31 34L32 40H-32Z', '#ef422e');
    path(g, 'M10 -21L19 -21L32 40L15 40Z', '#76546f55');
    path(g, 'M-9 42V27Q0 14 9 27V42Z', '#243252', '#ffc257', 3);
    dot(g, 4, 34, 2, cream);
    dot(g, 0, 2, 7, '#2d4567', cream, 3);
    dot(g, -2, 0, 2, cyan);
    path(g, 'M-19 -53H19V-21H-19Z', color, ink, 5);
    path(g, 'M-28 -22H28L20 -14H-20Z', gold, ink, 3);
    path(g, 'M-28 -52L0 -74L28 -52Z', '#ff5933', '#3a223a', 4);
    at(g, 0, -70, -0.19 + 0.24 * sin(2.3 * t), () => {
      path(g, 'M-26 -21Q-28 15 13 -8Z', metal(g, -20, 1), ink, 3);
      path(g, 'M-8 -10L-2 -25', null, cream, 4);
      dot(g, -2, -25, 4, color);
    });
    halo(g, 0, -37, 32, color);
    glint(g, 0, -37, 9 + 10 * flash);
    if (lit)
      for (let i = 0; i < 3; i++) {
        const u = (i / 3 + t * 0.84) % 1;
        g.save();
        g.globalAlpha *= 1 - u;
        const wave = new Path2D();
        wave.arc(-1, -96, 11 + u * 44, -0.38, 0.55);
        paint(g, wave, null, cyan, 3);
        g.restore();
      }
  }
  function parcel(g, t, opened) {
    const open = opened ? 1 : 0;
    halo(g, 0, -6, 111, '#5affacba');
    const rim = metal(g, 34, 81);
    const rib = vertical(g, -42, 81, '#ffb972', '#f7364d', '#b52036');
    const glass = 'M-50 47V-17C-50 -86 50 -86 50 -17V47Z';
    if (!opened) path(g, glass, vertical(g, -70, 48, '#bbffffac', '#3471e780', '#0f376dcd'), '#a3fdff', 4);
    oval(g, 0, 36, 51, 13, '#6d2b37', '#ecb336', 4);
    at(g, 0, 32 + open * 4, 0.1 * sin(t * 3), () => {
      g.scale(1 + 0.33 * open, 1 + 0.42 * open);
      path(g, 'M0 0Q-9 -21 3 -56', null, '#9bfc67', 5);
      path(g, 'M-2 -8Q-4 -38 -35 -33Q-29 -6 -2 -8Z', '#54e784', '#176962', 2);
      path(g, 'M-4 -21Q7 -52 34 -43Q27 -19 -4 -21Z', '#aeef5f', '#176962', 2);
      path(g, 'M-25 -27L-2 -9M-2 -20L23 -37', null, '#d7ff9f', 2);
      at(g, 4, -56, 0.21 * sin(t * 2), () => {
        halo(g, 0, 0, 46, '#ffb827de');
        for (let i = 0; i < 6; i++) {
          g.rotate(tau / 6);
          oval(g, 0, -14, 8, 11, vertical(g, -25, -2, '#ffefe1', '#ff6390', '#aa1646'));
        }
        dot(g, 0, 0, 10, gold, '#fff4c3', 2);
      });
    });
    if (!opened) {
      path(g, 'M-40 12V-15Q-40 -41 -23 -46', null, '#e1ffffd9', 5);
      path(g, 'M39 -19V-3', null, '#f3ffffbb', 3);
      glint(g, -37, -36, 14 + 4 * sin(5 * t), 'white');
    }
    path(g, 'M-63 30Q0 48 63 30L53 72Q0 91 -53 72Z', rim, ink, 5);
    path(g, 'M-67 29Q0 43 67 29L66 43Q0 62 -66 43Z', metal(g, 30, 54), ink, 3);
    path(g, 'M-10 38H10V80H-10Z', rib);
    for (const s of [-1, 1]) {
      g.save();
      g.scale(s, 1);
      path(g, 'M0 48Q40 13 40 39Q43 60 0 48Z', rib, '#ffbf6a', 2);
      path(g, 'M2 48Q17 45 39 67L25 65L21 78Z', rib);
      g.restore();
    }
    dot(g, 0, 50, 12, '#e8363b', cream, 3);
    glint(g, 0, 50, 8);
    for (let i = 0; i < 12; i++) {
      const u = (t * 0.39 + i * 0.17) % 1;
      glint(g, sin(i * 12.98 + u) * 70, 35 - 115 * u, sin(Math.PI * u) * (6 + 4 * open));
    }
  }
  function letter(g, t) {
    const paper = vertical(g, -31, 32, '#fffcea', '#ffe49a', '#ffbc51');
    const rim = metal(g, -34, 39);
    for (const side of [-1, 1]) {
      g.save();
      g.scale(side, 1);
      at(g, 34, -8, 0.17 * sin(t * 5), () => {
        path(g, 'M0 -12Q25 -8 63 -33Q58 -13 48 -8L55 -9Q50 6 36 11L43 11Q29 28 0 24Z', rim, ink, 5);
        path(g, 'M0 -7L43 -17Q24 -2 0 0ZM0 5L39 -3Q23 10 0 12Z', '#fffce7');
      });
      g.restore();
    }
    path(g, 'M-46 -30H46V34H-46Z', rim, ink, 6);
    path(g, 'M-42 -26H42V30H-42Z', paper, '#fffca5', 3);
    path(g, 'M-41 29L0 -2L41 29', '#fff8cd', '#d08027', 3);
    path(g, 'M-42 -25L0 8L42 -25Z', '#fffef0', '#db8c35', 3);
    dot(g, 0, 6, 15, '#cc3f2a', '#fff5a6', 3);
    dot(g, 0, 4, 12, '#ff563c');
    path(g, 'M0 13C-17 1 -4 -5 0 2C4 -5 17 1 0 13Z', '#fff1af');
    glint(g, -43, -30, 8 + 5 * sin(t * 4), 'white');
    glint(g, 42, 30, 7 - 5 * sin(t * 4), 'white');
  }
  const illustrations = [null, drone, gate, comet, beacon, parcel, letter];
  return function drawDispatchArt(g, type, x, y, r, t, stage = 0, look = 0) {
    g.save();
    g.translate(x, y);
    g.scale(r / 100, r / 100);
    g.lineJoin = g.lineCap = 'round';
    illustrations[type](g, t, stage, look);
    g.restore();
  };
})();

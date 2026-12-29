// A rotary line back to the porch. All motion is tied to the flight clock.
const drawMoonphone = (() => {
  const { sin, cos, PI } = Math;
  const ink = '#261a43',
    mist = '#b7f9ff',
    pearl = '#fff6c4';
  const shapes = new Map();
  function paint(g, shape, fill, edge, weight = 1.8) {
    if (typeof shape === 'string') {
      if (!shapes.has(shape)) shapes.set(shape, new Path2D(shape));
      shape = shapes.get(shape);
    }
    if (fill) {
      g.fillStyle = fill;
      g.fill(shape);
    }
    if (edge) {
      g.lineWidth = weight;
      g.strokeStyle = edge;
      g.stroke(shape);
    }
  }
  function oval(g, x, y, w, h, fill, edge, weight, angle = 0) {
    const form = new Path2D();
    form.ellipse(x, y, w, h, angle, 0, 2 * PI);
    paint(g, form, fill, edge, weight);
  }
  function glaze(g, y1, y2, ...colors) {
    const shade = g.createLinearGradient(0, y1, 0, y2);
    colors.forEach((c, i) => shade.addColorStop(i / (colors.length - 1), c));
    return shade;
  }
  function moon(g) {
    const phase = 'M-23 -60C-87 -43 -80 53 -11 61C25 66 54 41 63 12C14 52 -62 12 -23 -60Z';
    const gold = glaze(g, -56, 60, pearl, '#ffec8a', '#ffd251', '#f08726');
    paint(g, phase, gold, '#592444', 3);
    paint(
      g,
      'M-23 -60C-73 -36 -70 45 -9 54C19 58 47 41 63 12C54 41 25 66 -11 61C-80 53 -87 -43 -23 -60',
      '#da582c',
    );
    paint(g, phase, null, '#fff6b8', 1.8);
    paint(g, 'M-54 -19Q-49 -38 -30 -54M-55 -13L-55 -10', null, 'white', 2.8);
    for (const [x, y, r, a] of [
      [-48, 6, 9, 1.3],
      [-44, -9, 3, 1.7],
      [-32, 30, 4, 0.9],
      [-13, 43, 6, 0.35],
      [6, 49, 2, 0],
      [24, 43, 4, -0.45],
    ]) {
      oval(g, x, y + 1, r, r * 0.75, pearl, null, 0, a);
      oval(g, x, y - 1, r, r * 0.75, '#cd6426', null, 0, a);
      oval(g, x + 1, y, r * 0.8, r * 0.52, '#ffa237', null, 0, a);
    }
    paint(g, 'M-40 14Q-39 21 -34 22Q-39 23 -40 30Q-41 23 -46 22Q-41 21 -40 14', pearl);
    oval(g, 9, 30, 34, 6, '#a03d32a1');
  }
  function base(g) {
    const bell =
      'M-39 24Q-39 17 -32 11L-22 -15Q-22 -20 -17 -20H17Q22 -20 22 -15L32 11Q39 17 39 24V27Q39 32 32 32H-32Q-39 32 -39 27Z';
    paint(g, bell, glaze(g, -21, 32, '#ff9353', '#ff5039', '#eb2f41', '#920f37'), ink, 3.8);
    paint(g, 'M-37 18Q0 24 37 18L38 23Q0 29 -38 23Z', '#ff725a');
    paint(g, 'M-32 31Q-38 31 -38 25Q0 30 38 25Q38 31 32 31Z', '#51183c');
    paint(g, 'M-33 10L-24 -13Q-23 -20 -17 -20H16', null, pearl, 2.1);
    paint(g, 'M25 -7L31 8M35 14L37 19', null, mist, 2.2);
    for (const s of [-1, 1]) {
      g.save();
      g.scale(s, 1);
      paint(
        g,
        'M13 -14L13 -26Q15 -32 19 -28L21 -17',
        glaze(g, -28, -16, '#ffb96a', '#fb3746', '#8c1238'),
        ink,
        2.5,
      );
      g.restore();
    }
    // Ivory dial, finger stop and a wax-red postal seal in the hub.
    oval(g, 0, 5, 21, 19, '#9b163e', ink, 2.5);
    oval(g, 0, 3, 20, 18, glaze(g, -14, 22, '#fff', '#fff5c3', '#ffb54d'), pearl, 1.4);
    for (let i = 0; i < 10; i++) {
      const a = 0.13 - i * 0.55;
      oval(g, 14 * cos(a), 3 + 12.6 * sin(a), 3.1, 2.9, ink, '#cc782e', 0.75);
    }
    oval(g, 0, 3, 8.5, 7.7, '#ef3847', '#ad4828', 1.2);
    paint(g, 'M-5 0H5V6H-5Z', pearl);
    paint(g, 'M-5 0L0 4L5 0', null, '#d33e29', 1);
    paint(g, 'M21 12L9 10L13 16L22 15Z', mist, ink, 1.6);
  }
  function handset(g, pulse) {
    const receiver =
      'M-44 2Q-42 -12 -24 -15Q0 -20 24 -15Q42 -12 44 2L45 8Q46 12 41 13L27 14Q23 14 22 9L20 2Q20 -3 13 -3H-13Q-20 -3 -20 2L-22 9Q-23 14 -27 14L-41 13Q-46 12 -45 8Z';
    paint(g, receiver, glaze(g, -17, 13, '#ffaf70', '#ff5033', '#e72944', '#961239'), ink, 3.5);
    paint(g, 'M-39 -6Q-35 -13 -14 -14M-9 -14L6 -14', null, '#fffbd1', 2.4);
    paint(g, 'M-39 -4Q-4 -14 27 -9Q8 -6 -37 0Z', '#ffbf6f70');
    for (const s of [-1, 1]) {
      g.save();
      g.scale(s, 1);
      paint(
        g,
        'M21 5L44 0L46 8Q46 11 42 13L27 15Q22 15 21 5',
        glaze(g, 0, 15, '#ff9b60', '#eb2645', '#7a0d39'),
        ink,
        2.1,
      );
      paint(g, 'M23 7L42 3', null, pearl, 1.7);
      paint(g, 'M29 14L41 12', null, mist, 1.9);
      for (let i = 0; i < 2; i++) {
        g.save();
        g.globalAlpha *= 0.14 + 0.86 * pulse;
        const ring = new Path2D();
        ring.arc(28, 0, 18 + i * 6 + pulse * 2, -0.92, -0.22);
        paint(g, ring, null, '#0e80eb82', 6.5);
        paint(g, ring, null, mist, 2.5);
        g.restore();
      }
      g.restore();
    }
  }
  return function drawMoonphone(g, t, still = false) {
    g.save();
    g.lineCap = g.lineJoin = 'round';
    const light = g.createRadialGradient(0, 0, 0, 0, 0, 84);
    light.addColorStop(0, '#ffb3459a');
    light.addColorStop(1, '#ff903300');
    oval(g, 0, 0, 84, 84, light);
    moon(g);
    g.translate(7, 0);
    const beat = still ? 0.7 : Math.max(0, sin(5 * t)) ** 2;
    const y = -26 - 11 * beat;
    const angle = still ? -0.09 : 0.13 * beat * sin(34 * t);
    // The top end of the coiled cable follows the moving earpiece.
    const top = y + 5 + 38 * sin(angle);
    const coil = new Path2D();
    coil.moveTo(38, top);
    coil.quadraticCurveTo(57, top - 5, 56, top + 7);
    for (let n = 0; n <= 120; n++) {
      const u = n / 120;
      coil.lineTo(56 + 6 * sin(14 * PI * u), top + 7 + (9 - top) * u + 4 * (1 - cos(14 * PI * u)));
    }
    coil.quadraticCurveTo(55, 23, 35, 18);
    paint(g, coil, null, ink, 4.2);
    paint(g, coil, null, '#83deff', 1.55);
    base(g);
    g.translate(0, y);
    g.rotate(angle);
    handset(g, beat);
    g.restore();
  };
})();

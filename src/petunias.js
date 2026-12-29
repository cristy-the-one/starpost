// A glazed flowerpot with the courier's wings fired into the glaze.
function drawPetunias(g, t, still = false) {
  const { sin, cos, PI } = Math;
  const tau = 2 * PI;
  if (still) t = 0;
  const sway = sin(2.5 * t);
  const gold = '#ffe597',
    porcelain = '#e9ffff';
  const colors = [
    ['#390a66', '#8725d8', '#df99ff', '#ffefff'],
    ['#720743', '#ef2589', '#ff89cc', '#fff2f3'],
    ['#a01665', '#ff9abd', '#ffe1e3', '#fff9ec'],
  ];
  function shade(f, ...stops) {
    stops.forEach((s, i) => f.addColorStop(i / (stops.length - 1), s));
    return f;
  }
  function fill(shape, color, rim, width = 1) {
    g.fillStyle = color;
    g.fill(shape);
    if (rim) {
      g.lineWidth = width;
      g.strokeStyle = rim;
      g.stroke(shape);
    }
  }
  function path(d, ...style) {
    fill(new Path2D(d), ...style);
  }
  function oval(x, y, rx, ry, ...style) {
    const p = new Path2D();
    p.ellipse(x, y, rx, ry, 0, 0, tau);
    fill(p, ...style);
  }
  function star(x, y, r) {
    const p = new Path2D();
    for (let i = 0; i < 10; i++) {
      const a = (i * PI) / 5;
      const d = r * (i % 2 ? 0.54 : 1);
      p.lineTo(x + d * sin(a), y - d * cos(a));
    }
    return p;
  }
  function leaf(x, y, angle, length) {
    g.save();
    g.translate(x, y);
    g.rotate(angle + 0.12 * sin(2 * t + x * 0.73));
    g.scale(length / 30, length / 30);
    path(
      'M0 0Q-16 -23 4 -30Q15 -11 0 0',
      shade(g.createLinearGradient(-7, 0, 8, 1), '#03867a', '#4add94', '#cbff5b'),
      '#075674',
    );
    path('M0 0Q-3 -18 4 -30Q-16 -20 0 0', '#0075728a');
    path('M0 0Q-4 -14 3 -27Q-2 -10 0 0', '#e6ff85');
    g.restore();
  }
  function flower(x, y, r, angle, tilt, index) {
    const [throat, petal, light, trim] = colors[index];
    g.save();
    g.translate(x, y);
    g.rotate(angle + 0.09 * sin(t * 2.7 + x * 0.07));
    g.scale(r / 20, (r * tilt) / 20);
    // Five lobes share one trumpet. The veins gather at its dark centre.
    const edge = new Path2D();
    for (let i = 0; i < 5; i++) {
      const a = (i * tau) / 5;
      const p = (u, v) => [u * cos(a) - v * sin(a), u * sin(a) + v * cos(a)];
      if (!i) edge.moveTo(...p(-9.4, -12.94));
      edge.bezierCurveTo(...p(-9, -20), ...p(-5, -22), ...p(0, -20));
      edge.bezierCurveTo(...p(5, -22), ...p(9, -20), ...p(9.4, -12.94));
    }
    edge.closePath();
    const gradient = shade(g.createRadialGradient(0, 2, 2, 0, 0, 22), throat, petal, petal, light);
    fill(edge, gradient, '#481652', 3.3);
    fill(edge, gradient, trim, 1.35);
    g.translate(0, 1.7);
    for (let i = 0; i < 5; i++) {
      path('M0 0Q-3 -8 0 -18Q2 -9 0 0', light + '75');
      path('M-8 -14L-1 -2L-5 -14L0 -3L6 -16L1 -1L8 -13L2 0L-1 0Z', throat + '50');
      path('M-3 -3Q0 -7 0 -15Q0 -6 3 -3L0 -2Z', trim + 'e1');
      g.rotate(tau / 5);
    }
    oval(0, 0, 4.2, 4.2, throat);
    for (let i = 0; i < 5; i++) {
      oval(0, -2.7, 1.12, 1.64, i % 2 ? gold : '#fff5cc');
      g.rotate(tau / 5);
    }
    g.restore();
  }
  g.save();
  g.lineJoin = 'round';
  const glaze = shade(
    g.createLinearGradient(-36, 0, 36, 5),
    '#1c589f',
    '#69e2ff',
    '#bbfaff',
    '#69cdff',
    '#2282cd',
    '#304992',
    '#45bded',
  );
  path('M-22 49L22 49L21 57C18 62 -18 62 -21 57Z', glaze, porcelain, 1.25);
  path('M-36 12C-38 36 -29 56 0 56C29 56 38 36 36 12Z', glaze, porcelain, 1.6);
  path(
    'M-36 12C-38 36 -29 56 0 56C29 56 38 36 36 12Z',
    shade(g.createLinearGradient(0, 18, 0, 56), '#062f8cca', '#002dad00', '#2532c109', '#27105db5'),
  );
  path('M-23 49Q0 59 23 49Q4 62 -23 49', gold);
  for (const side of [-1, 1]) {
    g.save();
    g.scale(side, 1);
    path('M7 35Q20 36 29 28Q29 36 23 36Q24 40 19 40Q18 44 9 43Z', porcelain, '#18569a', 1.65);
    path('M12 38L24 35L13 39M13 40L20 39L14 41', '#71b9e8');
    fill(star(20, 27, 3), gold);
    fill(star(14, 47, 2), porcelain);
    g.restore();
  }
  fill(star(0, 38, 13), '#efa02a', '#18569a', 3);
  fill(
    star(0, 37, 12),
    shade(g.createLinearGradient(0, 28, 2, 45), '#fffbb0', '#ffc034', '#f69620'),
    '#fffdd7',
    1.35,
  );
  path('M-3 34L0 28L-1 35L-8 35', '#fffde8');
  path('M-32 19Q-34 34 -26 39Q-29 31 -27 20', '#ffffff95');
  path('M-40 8L40 8L39 16C38 24 -38 24 -39 16Z', glaze, porcelain, 1.3);
  oval(0, 9, 40, 7, '#153162', gold, 2.4);
  g.save();
  g.transform(1, 0, -0.078 * sway, 1, 0, 0);
  oval(0, -12, 43, 26, '#064557');
  for (let i = 0; i < 15; i++) {
    const a = (4.4 * i) / 14 - 2.2;
    leaf(28 * sin(a), -14 - 13 * cos(a), a, 28 + 7 * sin(i * 7));
  }
  flower(-26, -34, 17, -0.35, 0.9, 0);
  flower(17, -42, 17, 0.4, 0.86, 2);
  leaf(32, -9, 0.45, 29);
  flower(39, -13, 17, 1.12, 0.84, 0);
  flower(-42, -9, 16, -1.23, 0.82, 2);
  for (let i = 0; i < 7; i++) leaf(11 * i - 33, 1, i - 2, 21);
  leaf(-5, 0, -2.61, 18);
  leaf(-7, 1, 2.38, 22);
  flower(-4, -15, 21, 0.11, 0.95, 1);
  flower(-26, 5, 11, -0.5, 0.87, 0);
  flower(19, 3, 14, 1.4, 0.91, 2);
  g.restore();
  for (let i = 0; i < 2; i++) {
    const r = 2 + 5 * Math.max(0, cos(3 * t + i * 3)) ** 8;
    g.save();
    g.translate(i ? 27 : -31, i ? 29 : 19);
    g.scale(r, r);
    path('M0 -1Q.1 -.1 .85 0Q.1 .1 0 1Q-.1 .1 -.85 0Q-.1 -.1 0 -1', porcelain);
    g.restore();
  }
  for (let i = 0; i < 4; i++) {
    const u = (t * 0.41 + i * 0.25) % 1;
    const side = i % 2 ? 1 : -1;
    g.save();
    const size = sin(PI * u);
    g.translate(side * (39 + 24 * u + 4 * cos(8 * u + i)), 11 - u * 77);
    g.rotate(side * (u * 7 + i));
    g.scale(size, size * (1 + 0.35 * sin(16 * u)));
    path('M0 4C-9 -6 0 -7 0 -5C5 -9 6 -1 0 4', colors[(i + 1) % 3][2], '#fff4fc', 0.75);
    g.restore();
  }
  g.restore();
}

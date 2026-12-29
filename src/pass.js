// Starpost's perforated transit card. A tiny portrait in the foil catches the light.
const drawMultipass = (() => {
  const { PI, sin } = Math;
  const navy = '#102549',
    blue = '#1f5480',
    cream = '#fff5ca',
    gold = '#ffc547';
  const rim = new Path2D(
    'M-87 -51H84L94 -41V-7A7 7 0 0 0 94 7V41L84 51H-87Q-94 51 -94 44V8A8 8 0 0 0 -94 -8V-44Q-94 -51 -87 -51Z',
  );
  const files = new Map();
  function draw(g, d, fill, edge, width = 1.6) {
    if (typeof d === 'string') {
      if (!files.has(d)) files.set(d, new Path2D(d));
      d = files.get(d);
    }
    if (fill) {
      g.fillStyle = fill;
      g.fill(d);
    }
    if (edge) {
      g.strokeStyle = edge;
      g.lineWidth = width;
      g.stroke(d);
    }
  }
  function oval(g, x, y, w, h, fill, ...border) {
    const shape = new Path2D();
    shape.ellipse(x, y, w, h, 0, 0, 2 * PI);
    draw(g, shape, fill, ...border);
  }
  function vertical(g, y1, y2, ...colors) {
    const layer = g.createLinearGradient(0, y1, 0, y2);
    colors.forEach((c, i) => layer.addColorStop(i / (colors.length - 1), c));
    return layer;
  }
  function glint(g, x, y, size) {
    g.save();
    g.translate(x, y);
    g.scale(size, size);
    draw(g, 'M0 -1Q.1 -.12 .83 0Q.1 .12 0 1Q-.1 .12 -.83 0Q-.1 -.12 0 -1', '#fff');
    g.restore();
  }
  function portrait(g, wink) {
    g.save();
    g.translate(-56, -3);
    g.rotate(-0.16);
    oval(g, 0, 3, 28, 28, vertical(g, -23, 30, '#203861', '#17a5b8', '#77fff5'), navy, 3);
    oval(g, 0, 3, 27, 27, null, cream, 1);
    draw(g, 'M-27 21L-10 14L14 17L6 25L-15 24L-21 29Z', '#ec392e', navy, 2);
    for (const s of [-1, 1]) {
      g.save();
      g.scale(s, 1);
      draw(g, 'M7 -8C1 -38 12 -46 15 -30Q17 -20 11 -8Z', '#fffbe7', navy, 1.8);
      draw(g, 'M8 -12C5 -36 14 -42 12 -23L10 -12Z', '#ff938e');
      oval(g, 20, 6, 5.5, 9.5, '#ffb438', navy, 1.5);
      oval(g, 22, 6, 3, 6.6, '#ed3a2a');
      g.restore();
    }
    draw(g, 'M-23 3L-25 -18', null, navy, 2.4);
    draw(g, 'M-23 3L-25 -18', null, cream, 0.95);
    oval(g, -25, -18, 2.8, 2.8, '#ff4a38', navy, 1.5);
    oval(g, 0, 4, 22, 19, vertical(g, -16, 23, '#fff8c4', '#ef993c', '#ad5525', '#ffbb48'), navy, 1.6);
    oval(g, 1, 5, 19, 16.3, vertical(g, -11, 20, '#fff', '#fff6df', '#eed2bc'), '#06607d', 2.2);
    draw(g, 'M-5 -13L-2 -15L1 -14L3 -15L5 -13L0 -12Z', navy);
    for (const sign of [-1, 1]) {
      const x = sign * 9;
      if (sign === 1 && wink) draw(g, 'M5 5Q8 0 12 4', null, navy, 2.1);
      else {
        oval(g, x, 4, 2.6, 3.8, navy);
        oval(g, x - 0.8, 2.6, 0.93, 1.18, '#fff');
      }
      oval(g, sign * 13, 9, 3.1, 1.7, '#ff8982');
    }
    draw(g, 'M-4 9Q-2 12 0 8Q3 12 5 9', null, navy, 1.4);
    oval(g, 0, 7, 1.65, 1.27, '#913443');
    if (wink) glint(g, 17, -1, 5);
    g.restore();
  }
  const elements = [
    ['#e5352c', 'M0 -7C3 -2 6 0 5 3A5 5 0 0 1 -5 3Q-6 0 -3 -3L-2 -1Z'],
    ['#0973dd', 'M0 -7C-2 -4 -5 0 -5 2A5 5 0 0 0 5 2Q5 0 0 -7Z'],
    ['#14865c', 'M-7 5L-2 -5L1 0L3 -3L7 5Z'],
    ['#8755d7', 'M-6 -3H3Q4 -6 6 -4Q7 -1 4 -1H-6ZM-6 1H5V3H1Q1 7 -2 6Q-3 6 -3 4L-2 3H-6Z'],
  ];
  return function drawMultipass(g, t, still = false) {
    g.save();
    g.lineJoin = g.lineCap = 'round';
    const phase = still ? 0.4 : ((t + 1.35) % 3.1) / 3.1;
    draw(g, rim, vertical(g, -51, 51, '#ffd267', '#ff7b32', '#e84121', '#fa8733'), navy, 5);
    draw(g, rim, null, cream, 1.6);
    g.clip(rim);
    draw(g, 'M-87 -45H-23V45H-87V13Q-76 0 -87 -13Z', vertical(g, -45, 45, '#fff7dd', '#ffedb2', '#f9b34d'));
    draw(
      g,
      'M-17 -45H81L88 -38V-9L82 -2H-17Z',
      vertical(g, -45, -2, '#267287', '#112943', '#092049'),
      gold,
      1.4,
    );
    draw(g, 'M-17 1H82L88 9V39L81 45H-17Z', vertical(g, 1, 45, '#fff1c1', '#fffbeb', '#ffe5ae'));
    g.save();
    g.setLineDash([1, 4]);
    draw(g, 'M-20 -50V50', null, '#9b3124', 1.8);
    g.restore();
    portrait(g, still || (phase > 0.32 && phase < 0.67));
    draw(g, 'M-81 34H-64L-59 40H-75ZM-54 40L-49 34H-31L-38 40Z', '#cd4520');
    draw(g, 'M-56 42C-66 37 -60 30 -56 34C-52 30 -46 37 -56 42Z', '#fa3540', navy, 1);
    g.save();
    g.translate(34, -23);
    g.transform(1, -0.035, -0.12, 1, 0, 0);
    g.textBaseline = 'middle';
    g.textAlign = 'center';
    g.font = 'bold 22px Space, sans-serif';
    g.fillStyle = '#cc5023';
    g.fillText('MULTIPASS', 0, 1.6, 96);
    g.fillStyle = cream;
    g.fillText('MULTIPASS', 0, 0, 96);
    g.restore();
    draw(g, 'M-9 -39H67M-7 -9H78', null, '#7bf3ff', 1.1);
    for (const [i, [color, mark]] of elements.entries()) {
      g.save();
      g.translate(-2 + i * 24, 14);
      oval(g, 0, 0, 10.3, 10.3, color, navy, 1.1);
      oval(g, 0, 0, 8.35, 8.35, null, cream, 0.8);
      draw(g, mark, cream);
      g.restore();
    }
    g.fillStyle = navy;
    let bar = -10;
    for (const width of [2, 1, 3, 1, 1, 2, 4, 1, 3, 2, 1, 1, 3, 2, 4, 1, 1, 3, 1, 2]) {
      g.fillRect(bar, 29, width, 11);
      bar += width + 1.5;
    }
    draw(g, 'M73 25L75 31L81 33L75 35L73 41L71 35L65 33L71 31Z', '#f89621', '#ad5727', 1);
    // The thin film only reflects one narrow band at a time.
    const x = phase * 315 - 150;
    const foil = g.createLinearGradient(x - 29, -15, x + 29, 15);
    for (const [p, c] of [
      [0, '#52dfff00'],
      [0.25, '#4fedff40'],
      [0.43, '#ffb2ed4c'],
      [0.5, '#ffffff8c'],
      [0.65, '#feee7052'],
      [1, '#ffda8100'],
    ])
      foil.addColorStop(p, c);
    g.fillStyle = foil;
    g.fillRect(-95, -52, 190, 104);
    glint(g, 77, -38, 5 + 2 * sin(phase * 2 * PI));
    g.restore();
  };
})();

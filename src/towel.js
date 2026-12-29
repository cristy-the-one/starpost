// A little terrycloth stowaway. Each column of fabric carries its own
// embroidery, nap and hem, so the legend bends with the travelling fold.
const drawTowel = (() => {
  const { sin, cos } = Math;
  const ink = '#222447',
    cream = '#fff2ca';
  // Centreline patterns for DON’T PANIC, in units of thread.
  const letters = [
    [-65, 'M-4.4 9V-9H-1C7-9 7 9-1 9Z'],
    [-49, 'M0 -9C-6.3-9-6.3 9 0 9S6.3-9 0-9Z'],
    [-33, 'M-4.2 9V-9L4.2 9V-9'],
    [-22, 'M0-11L-.8-8'],
    [-12, 'M-4.7-9H4.7M0-9V9'],
    [10, 'M-4.4 9V-9H0.5C6.5-9 6.5 2 .5 2H-4.4'],
    [26, 'M-5 9L0-9L5 9M-3.5 4H3.5'],
    [42, 'M-4.2 9V-9L4.2 9V-9'],
    [53, 'M0-9V9'],
    [65, 'M4-6C3-11-4.8-11-4.8 0S3 11 4 6'],
  ].map(([x, path]) => [x, new Path2D(path)]);
  const tag = new Path2D();
  tag.roundRect(-16, -6, 32, 30, 3);
  const number = new Path2D('M-8 -5L-11 2H-3M-5 -3V5M1 -3C1-7 9-7 8-2Q8 0 1 5H8');
  const sun = new Path2D('M-8 0A8 8 0 0 1 8 0Z');
  const wave = new Path2D('M-12 3Q-9 1-6 3T0 3T6 3T12 3M-6 7Q-3 5 0 7T6 7');

  // A tiny seamless tile of interlocking loops, shared between frames.
  let nap;
  function weave(g) {
    if (nap) return nap;
    const tile = document.createElement('canvas');
    tile.width = tile.height = 64;
    const h = tile.getContext('2d', { willReadFrequently: true });
    for (let i = 0; i < 32; i++)
      for (let j = 0; j < 32; j++) {
        const drift = sin(31 * i + 113 * j);
        const x = 2 * i + (j % 2) * 0.75,
          y = 2 * j;
        h.fillStyle = 'rgba(86,12,24,' + (0.065 + 0.03 * drift) + ')';
        h.fillRect(x, y + 1, 1.3, 1);
        h.fillStyle = 'rgba(255,235,192,' + (0.132 + 0.08 * drift) + ')';
        h.fillRect(x + 0.4, y, 1, 1);
      }
    nap = g.createPattern(tile, 'repeat');
    return nap;
  }

  return function drawTowel(g, t, still = false) {
    if (still) t = 0.36;
    g.save();
    g.lineJoin = g.lineCap = 'round';
    g.setLineDash([]);
    const phase = t * 3.1;
    function frame(x) {
      const a = x * 0.039 - phase;
      const b = x * 0.067 - phase * 1.35;
      return [
        x + 1.5 * sin(a),
        7.3 * sin(a) + 1.6 * sin(b),
        0.085 * cos(a + 0.8),
        0.947 + 0.045 * cos(a - 0.3) + 0.025 * sin(b),
      ];
    }
    const point = (x, y) => {
      const [u, v, s, h] = frame(x);
      return [u + y * s, v + y * h];
    };
    function trace(y, x1 = -98, x2 = 98, line = new Path2D()) {
      const n = Math.ceil(Math.abs(x2 - x1) / 4);
      for (let i = 0; i <= n; i++) line.lineTo(...point(x1 + ((x2 - x1) * i) / n, y));
      return line;
    }
    function stroke(color, width, path) {
      g.strokeStyle = color;
      g.lineWidth = width;
      g.stroke(path);
    }
    // A sewn-in laundry tag swings from the right hem.
    g.save();
    g.translate(...point(65, 44));
    g.rotate((frame(70)[1] - frame(60)[1]) / 10 + 0.08 + 0.14 * sin(phase - 0.9));
    g.fillStyle = cream;
    g.fill(tag);
    stroke(ink, 2.4, tag);
    g.translate(1, 13);
    stroke('#23305b', 2.8, number);
    g.restore();

    for (const side of [-1, 1]) {
      g.save();
      const [x, y, s, h] = frame(side * 98);
      g.transform(side, 0, s, h, x, y);
      const loops = new Path2D();
      for (let i = -6; i <= 6; i++) {
        const a = i * 6.8;
        const w = 12 + 1.6 * cos(i * 2 + phase);
        const flap = 3.4 * sin(phase * 1.4 + side + i * 0.42) + 2 * cos(4 * i);
        loops.moveTo(-2, a - 2);
        loops.bezierCurveTo(w, a - 3 + flap, w, a + 3 + flap, -2, a + 2);
      }
      stroke(ink, 4.6, loops);
      stroke('#d8845d', 2.95, loops);
      g.translate(0, -0.8);
      stroke(cream, 2.2, loops);
      g.restore();
    }

    const cloth = trace(-46);
    trace(46, 98, -98, cloth);
    cloth.closePath();
    stroke(ink, 5.6, cloth);
    stroke('#ffc472', 2.4, cloth);
    g.save();
    g.clip(cloth);
    const base = g.createLinearGradient(0, -50, 0, 50);
    base.addColorStop(0, '#ff8154');
    base.addColorStop(0.32, '#f74b39');
    base.addColorStop(0.72, '#e5273a');
    base.addColorStop(1, '#ff7041');
    g.fillStyle = base;
    g.fillRect(-110, -62, 220, 124);
    for (const side of [-1, 1]) {
      for (const [x, width, color] of [
        [88, 21, cream],
        [89, 9, ink],
        [89, 5, '#31c8c0'],
        [80, 1.5, '#ed8758'],
        [96, 1.5, '#ed8758'],
      ]) {
        const stripe = new Path2D();
        stripe.moveTo(...point(side * x, -48));
        stripe.lineTo(...point(side * x, 48));
        stroke(color, width, stripe);
      }
      // Plush rolled edges above and below the stitching.
      stroke(side === -1 ? '#fff5b590' : '#93214475', 2, trace(side * 43));
      g.setLineDash([2.4, 2]);
      stroke('#fff2c0bd', 1.2, trace(side * 40));
      g.setLineDash([]);
      stroke(side === 1 ? '#7b274976' : '#ffec9c8c', 3.3, trace(side * 45));
    }
    g.save();
    g.translate(0, -6 * sin(phase));
    g.fillStyle = weave(g);
    g.fillRect(-110, -65, 220, 130);
    g.restore();

    // Tiny sunrise on the upper edge, mirrored in the little wave below.
    g.save();
    g.translate(...point(0, -25));
    g.rotate(0.28 * cos(phase));
    g.fillStyle = '#ffdc68';
    g.fill(sun);
    stroke(cream, 1.9, wave);
    g.restore();
    for (const [x, path] of letters) {
      g.save();
      const [u, v, s, h] = frame(x);
      const slope = (frame(x + 2)[1] - frame(x - 2)[1]) / 4;
      g.transform(1, slope, s, h, u, v + 2);
      g.translate(0, 2);
      stroke('#821638', 5.9, path);
      g.translate(0, -2);
      stroke('#ffe288', 4.8, path);
      stroke('#fffbd4', 3.3, path);
      g.restore();
    }
    // The pile catches light on one side of each fold and darkens in the trough.
    const light = g.createLinearGradient(-110, 0, 110, 0);
    for (let i = 0; i <= 44; i++) {
      const a = (i * 5 - 110) * 0.039 - phase;
      const f = cos(a - 0.7);
      light.addColorStop(
        i / 44,
        f > 0 ? 'rgba(255,244,179,' + f * 0.23 + ')' : 'rgba(33,17,68,' + -f * 0.175 + ')',
      );
    }
    g.fillStyle = light;
    g.fillRect(-110, -65, 220, 130);
    g.restore();
    g.restore();
  };
})();

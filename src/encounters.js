// The same little sculptures appear on the chart and in open flight.
const drawEncounter = (() => {
  function oval(g, x, y, w, h, fill, rot = 0) {
    g.beginPath();
    g.ellipse(x, y, w, h, rot, 0, tau);
    g.fillStyle = fill;
    g.fill();
  }
  function shape(g, d, fill, stroke, width = 2) {
    const path = new Path2D(d);
    if (fill) {
      g.fillStyle = fill;
      g.fill(path);
    }
    if (stroke) {
      g.strokeStyle = stroke;
      g.lineWidth = width;
      g.stroke(path);
    }
  }
  function gradient(g, x, y, a, b, colors) {
    const grad = g.createLinearGradient(x, y, a, b);
    colors.forEach((v, i) => grad.addColorStop(i / (colors.length - 1), v));
    return grad;
  }
  function manta(g, t) {
    // Flexible outer fins and three streamers trail the leading edge.
    g.rotate(-0.25 + 0.12 * Math.sin(t * 1.6));
    for (let j = -1; j <= 1; j++) {
      g.beginPath();
      for (let k = 0; k <= 36; k++) {
        const f = k / 36;
        g.lineTo(-25 - f * 145, j * (15 + f * 16) + f * 16 * Math.sin(f * 7 - 4 * t + j * 0.7));
      }
      g.strokeStyle = j ? '#58d3f0' : '#a2fff5';
      g.lineWidth = j ? 2 : 4;
      g.stroke();
    }
    for (let side of [-1, 1]) {
      g.save();
      g.scale(1, side);
      const flap = Math.sin(3 * t + 0.25 * side);
      const tip = -75 - 31 * flap;
      const fin = gradient(g, 15, 0, -18, tip, ['#3346bb', '#157dd6', '#53fff2', '#e1ffed']);
      shape(
        g,
        'M69 -10 C42 -48 -33 -43 ' + tip + ' -111 Q-64 -78 -64 -54 Q-71 -26 -44 -7 L-29 5 Z',
        fin,
        '#62edff',
        2.4,
      );
      for (let k = 0; k < 8; k++) {
        const f = k / 8;
        oval(g, 21 - 81 * f, -26 - 21 * f * f, 4.7 - f * 2, 2.4, '#b8ffff', f * 0.8);
        oval(g, 8 - 62 * f, -16 - 10 * f * f, 2.6, 1.9, '#70caff');
      }
      shape(g, 'M48 -18 Q74 -39 83 -24 Q94 -16 71 -16 Z', '#80ffe8', '#3bc4ef');
      g.restore();
    }
    shape(
      g,
      'M-79 0 Q38 -58 70 -14 Q80 0 70 14 Q38 58 -79 0',
      gradient(g, 0, -29, 0, 29, ['#c7ffff', '#24dbde', '#3f70df', '#322584']),
      '#8affec',
    );
    for (let side of [-1, 1]) {
      oval(g, 54, side * 16, 9, 7, '#102450');
      oval(g, 57, side * 16 - 1, 3, 3, '#fff9ce');
    }
    for (let i = 0; i < 5; i++) oval(g, 23 - 17 * i, 0, 6 - i * 0.65, 4 - i * 0.38, '#ffec80');
  }
  function bell(g, t, done) {
    g.save();
    g.rotate(t * 0.42);
    for (let i = 0; i < 16; i++) {
      g.rotate(tau / 16);
      shape(g, 'M-13 -76 L-9 -102 H9 L13 -76', '#aa4925', '#ffca72', 3);
    }
    oval(g, 0, 0, 89, 89, '#512622');
    oval(g, 0, 0, 84, 84, '#eb792c');
    oval(g, 0, 0, 76, 76, '#150f2d');
    for (let i = 0; i < 10; i++) {
      g.rotate(tau / 10);
      oval(g, 0, -68, 4, 4, done ? '#adfffc' : '#ffa83e');
    }
    g.restore();
    g.rotate((done ? 0.48 : 0.12) * Math.sin(t * 4));
    oval(g, 0, -41, 12, 16, '#ffda82');
    oval(g, 0, -43, 6, 9, '#461d24');
    oval(g, 0, 41, 12, 12, done ? '#68ffff' : '#e17a1b');
    const metal = gradient(g, -48, 0, 53, 0, ['#f17920', '#fffaaa', '#ffb438', '#af4217', '#ffe870']);
    shape(g, 'M-48 23 C-24 0 -41 -35 -6 -40 Q35 -43 34 -4 Q37 15 48 23 L48 33 H-48Z', metal, '#ffdb76', 3);
    shape(g, 'M-38 16H38 M-20 -26H20', null, '#b45424', 3);
    shape(g, 'M5 -23 L-13 -1H-2L-5 15L14 -7H4Z', done ? '#82fff5' : '#fffad1', '#a7420b');
  }
  function mirror(g, t) {
    for (let side of [-1, 1]) {
      g.save();
      g.rotate(side * 0.42 * Math.sin(t));
      g.scale(side, 1);
      for (let k = 0; k < 4; k++) {
        g.save();
        g.translate(71 + 9 * Math.sin(2 * t + k), -60 + k * 41);
        g.rotate(k * 0.87 + t * 0.7);
        shape(g, 'M0 -16L8 4L-2 16L-6 2Z', '#9789e7', '#f4e3ff');
        g.restore();
      }
      g.restore();
    }
    const glass = gradient(g, -36, -82, 28, 83, ['#fffef1', '#83cfff', '#5439c2', '#290854', '#fd78fd']);
    shape(g, 'M0 -100 L62 -33 L48 55L0 100L-48 55L-62 -33Z', glass, '#eadcff', 4);
    shape(g, 'M0 -100 L0 100L48 55L62 -33Z', '#33145f65', '#eccbff');
    shape(g, 'M-62 -33 L0 61 L62 -33L0 -66Z', '#ff9df14a', '#feffff', 1.8);
    shape(g, 'M-48 55L0 -66 L48 55 L0 38Z', '#55baff54', '#94efff');
    oval(g, 0, -6, 26, 26, '#321a7e');
    oval(g, 0, -6, 20, 20, '#96edff');
    shape(g, 'M0 -23Q3 -7 18 -6Q3 -4 0 12Q-3 -4 -18 -6Q-3 -7 0 -23Z', '#fffaf4');
  }
  function cocoon(g, t, done) {
    g.rotate(0.22 * Math.sin(t * 2.6));
    for (const side of [-1, 1]) {
      g.save();
      g.scale(side * (done ? 0.72 + 0.28 * Math.sin(t * 4) : 0.37 + 0.1 * Math.sin(t * 2)), 1);
      const petal = gradient(g, 0, 0, 100, -24, ['#5a215e', '#f54b80', '#ffa48c', '#fff0a3']);
      shape(g, 'M0 5C39 -77 148 -122 100 -29Q88 4 0 14', petal, '#fff1c8', 3);
      shape(g, 'M0 6C65 -10 107 33 65 64Q29 88 0 6', petal, '#ffe9b2', 3);
      shape(g, 'M9 4Q51 -22 102 -70M12 11Q46 25 60 58', null, '#fff6b8', 1.8);
      oval(g, 70, -32, 19, 23, '#512565', 0.8);
      oval(g, 71, -32, 11, 15, '#5bffda', 0.8);
      oval(g, 49, 32, 12, 11, '#ffeda1');
      shape(g, 'M0 -23 Q21 -66 37 -61', null, '#fff2bb', 3);
      oval(g, 37, -61, 5, 5, '#fff2bb');
      g.restore();
    }
    if (!done) {
      for (const side of [-1, 1]) {
        g.save();
        g.scale(side, 1);
        shape(g, 'M0 60 Q-4 -21 71 -36 Q57 32 0 60', '#169872', '#a4ffb7', 3);
        shape(g, 'M0 60 Q23 8 56 -15', null, '#a4ffb7', 2);
        g.restore();
      }
    }
    oval(g, 0, 10, done ? 10 : 21, 43, '#671748');
    for (let i = 0; i < 3; i++) oval(g, 0, i * 16, done ? 9 : 19, 6, '#ffb144');
    oval(g, 0, -23, 18, 16, '#ffe487');
    for (let i of [-1, 1]) oval(g, 8 * i, -24, 3.8, 5, '#411942');
  }
  return (g, sys, x, y, r, t, done) => {
    g.save();
    g.translate(x, y);
    g.scale(r / 114, r / 114);
    g.lineCap = 'round';
    g.lineJoin = 'round';
    [null, manta, bell, mirror, cocoon, drawLanternPost][sys](g, t, done);
    g.restore();
  };
})();
function drawVisitor(x, y, t) {
  const sys = trip.system,
    done = !!(notesFor(sys) & 4);
  const tint = done ? '#ffe987' : systemColor(sys);
  const radius = [0, 224, 151, 199, 181, 245][sys];
  c.save();
  c.translate(x, y);
  halo(0, 0, radius * 1.34, tint, 0.31);
  if (!done) {
    c.setLineDash([6, 9]);
    c.lineDashOffset = -24 * t;
    strokeCircle(0, 0, radius, tint, 2.4);
    c.setLineDash([]);
    if (trip.progress > 0)
      strokeCircle(
        0,
        0,
        radius,
        tint,
        7,
        -tau / 4,
        -tau / 4 + (tau * trip.progress) / [0, 2, 1, 0.8, 3, 1.2][sys],
      );
  }
  for (let i = 0; i < 23; i++) {
    const a = 2.4 * i + t * (0.4 + i * 0.017);
    const d = radius * (0.54 + 0.54 * ((i * 0.37 + t * 0.39) % 1));
    gleam(d * Math.cos(a), d * Math.sin(a), 3 + 3 * Math.sin(a * 6 + t), tint);
  }
  drawEncounter(c, sys, 0, 0, sys === 1 || sys === 5 ? 150 : 119, t, done);
  c.restore();
}
function drawPollen(x, y, t) {
  halo(x, y, 81, '#ffb235', 0.66);
  c.save();
  c.translate(x, y);
  c.rotate(t);
  for (let i = 0; i < 6; i++) {
    c.rotate(tau / 6);
    c.beginPath();
    c.ellipse(0, -18, 8, 15, 0, 0, tau);
    c.fillStyle = '#ffedad';
    c.fill();
  }
  strokeCircle(0, 0, 11, '#ff8b21', 10);
  gleam(0, 0, 16, '#fff9de');
  c.restore();
}
// A second camera keeps the reflection in view when the two ships
// are on opposite sides of the pulsar. Only stars react to the echo.
function drawEchoWindow() {
  const t = ship.time;
  const u = portrait ? U * 0.72 : U;
  const x = portrait ? 82 : 104;
  c.save();
  c.translate(x * U, H - (portrait ? 219 : 175) * U);
  c.scale(u, u);
  c.beginPath();
  c.roundRect(-83, -59, 166, 118, 22);
  c.fillStyle = '#140836ec';
  c.fill();
  c.lineWidth = 2;
  c.strokeStyle = '#c48eff';
  c.stroke();
  c.clip();
  c.save();
  c.translate(0, -8);
  c.scale(0.245, 0.245);
  c.translate(ship.x, ship.y);
  for (let i = 29; i < trip.count; i++) {
    const k = i * 6;
    if (kind[k + 5] !== 1 || Math.abs(field[k] + ship.x) > 410 || Math.abs(field[k + 1] + ship.y) > 325)
      continue;
    drawToken(i, t, field[k], field[k + 1]);
  }
  c.rotate(Math.PI);
  halo(ship.x, ship.y, 189, '#bc7cff', 0.75);
  drawCourier();
  c.restore();
  c.fillStyle = '#110929';
  c.fillRect(-83, 33, 166, 30);
  c.fillStyle = '#e2c6ff';
  c.textAlign = 'center';
  c.font = 'bold 14px Space';
  c.fillText('MIRROR SHIP', 0, 51);
  c.restore();
}

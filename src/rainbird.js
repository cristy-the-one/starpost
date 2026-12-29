// A dove folded from a cancelled airmail cover. The wings turn around
// their long root folds, with a second hinge along each outer pleat.
function drawRainbird(g, t, still = false) {
  const { cos, sin } = Math;
  const beat = still ? 0 : t * 5.3;
  const ice = '#e3ffff',
    pearl = '#fffefa',
    rim = '#b7fcff';
  function wash(a, b, ...stops) {
    const fill = g.createLinearGradient(...a, ...b);
    stops.forEach((s, i) => fill.addColorStop(i / (stops.length - 1), s));
    return fill;
  }
  function paper(points, fill, edge, weight = 0.7) {
    g.beginPath();
    points.forEach(([x, y]) => g.lineTo(x, y));
    g.closePath();
    g.fillStyle = fill;
    g.fill();
    if (edge) {
      g.lineWidth = weight;
      g.strokeStyle = edge;
      g.stroke();
    }
  }
  function glow(x, y, r, light) {
    const f = g.createRadialGradient(x, y, 0, x, y, r);
    f.addColorStop(0, light);
    f.addColorStop(1, light.slice(0, 7) + '00');
    g.fillStyle = f;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  function spark([x, y], r) {
    if (r <= 0) return;
    glow(x, y, 2 * r, '#77fdff66');
    g.fillStyle = '#fffee2';
    g.beginPath();
    g.moveTo(x, y - r);
    for (const [a, b] of [
      [0.72, 0],
      [0, 1],
      [-0.72, 0],
      [0, -1],
    ])
      g.quadraticCurveTo(x, y, x + r * a, y + r * b);
    g.fill();
  }
  function wing(side) {
    const near = side === 1;
    const root = near ? [21, 2] : [19, -3];
    const back = near ? [-27, 8] : [-23, 3];
    const lift = 0.55 + 0.89 * cos(beat) - side * 0.44;
    const tipLift = 0.55 + 0.89 * cos(beat - 0.38) - side * 0.44;
    const dx = near ? -0.47 - 0.27 * sin(lift) : -0.14 + 0.28 * cos(lift);
    const fold = [root[0] + dx * 32, root[1] - 32 * sin(lift)];
    const tip = [fold[0] + dx * 29 - 9, fold[1] - (near ? 29 : 19) * sin(tipLift)];
    const ridge = [fold[0] - 22, fold[1] - 9 * sin(tipLift) + 2];
    const crease = [fold[0] - 26, fold[1] + 11 * sin(lift) + 3];
    const end = [crease[0] - 14, crease[1] - 7 * sin(tipLift)];
    const seam = near ? pearl : '#c1efff';
    const color = near
      ? wash(root, tip, '#aedcff', pearl, '#ffecf6')
      : wash(root, tip, '#887bd6', '#9ae3ff', ice);
    paper([back, root, fold, tip, end], color, rim, 1);
    paper([root, fold, tip], near ? ice : '#80c8ff');
    paper([root, tip, ridge], near ? wash(root, tip, '#90adf5', pearl, '#fffada') : '#bcdfff', seam);
    paper([root, ridge, crease], near ? wash(root, ridge, '#ffe9fc', '#e4c4fa', '#b1aff6') : '#a79ce4', seam);
    paper([tip, ridge, end], wash(tip, end, '#f5fff6', '#9ae5ff', '#89bdf7'), seam);
    paper([root, crease, back], wash(crease, back, '#f6fcff', '#9be9ff', '#9393df'), seam);
    paper([end, crease, back], '#8785dc', seam);
    if (near) {
      // The alternating inks stay on the same panel throughout the fold.
      g.save();
      g.transform(
        (fold[0] - root[0]) / 32,
        (fold[1] - root[1]) / 32,
        (back[0] - root[0]) / 48,
        (back[1] - root[1]) / 48,
        ...root,
      );
      for (let k = 0; k < 4; k++) {
        const x = 6 + k * 6;
        paper(
          [
            [x, 2],
            [x + 3.4, 2],
            [x + 5, 6],
            [x + 1.6, 6],
          ],
          k % 2 ? '#e96187' : '#438be5',
        );
      }
      g.translate(17, 15);
      g.transform(1, -0.62, 0, 1, 0, 0);
      g.strokeStyle = '#65418fa8';
      g.lineWidth = 0.85;
      g.beginPath();
      g.arc(0, 0, 5.25, 0, Math.PI * 2);
      g.moveTo(3.65, 0);
      g.arc(0, 0, 3.65, 0, Math.PI * 2);
      for (let j = 0; j < 3; j++) {
        const x = 1 - j * 2;
        g.moveTo(x, 4);
        g.bezierCurveTo(x - 2, 6, x + 2, 10, x, 13);
      }
      g.stroke();
      g.restore();
      spark(tip, 8 * cos(beat - 0.14));
    }
  }
  g.save();
  g.lineJoin = 'round';
  g.rotate(-0.05 * sin(beat));
  glow(-2, 3, 83, '#3fb7ff67');
  glow(14, 3, 57, '#e7a5ff63');
  wing(-1);
  const tail = [-75, 10 + 6 * cos(beat - 0.45)],
    tip = [-66, 37 + 6 * cos(beat - 0.45)];
  const rump = [-19, 10],
    low = [-12, 16],
    pleat = [tail[0] + 9, tail[1] + 12];
  paper([tail, rump, low, tip, pleat], wash(tail, low, pearl, '#a4eaff', '#ce9bef'), rim, 1);
  paper([tail, pleat, low], wash(tail, low, '#f5fdff', '#9a9ceb'), ice);
  paper([pleat, tip, rump], wash(tip, rump, pearl, '#f5b2d8', '#9586e0'), pearl);
  paper([tip, low, rump], '#99eeff', ice);
  const back = [-43, 9],
    shoulder = [25, -8],
    keel = [5, 24],
    chest = [42, 13],
    throat = [50, -9];
  paper([back, shoulder, throat, chest, keel], wash(back, throat, '#adddff', pearl, '#ffeeec'), rim, 1);
  paper([back, keel, [16, 8]], wash(back, keel, '#91e5ff', '#8782d9', '#eebaff'), ice);
  paper([keel, [16, 8], chest], wash(keel, chest, '#89bced', '#cecdff', '#ffaaca'), pearl);
  paper([[16, 8], shoulder, chest], wash(shoulder, chest, '#c9e8ff', pearl, '#ffede5'), ice);
  const crown = [42, -23],
    brow = [55, -21],
    cheek = [44, -12],
    lip = [61, -14];
  paper([shoulder, crown, brow, lip, throat, chest], wash(crown, chest, pearl, '#f0fcff', '#ffc7ea'), rim, 1);
  paper([shoulder, cheek, crown], wash(shoulder, crown, '#939bdd', '#9eeaff', ice), ice);
  paper([cheek, throat, chest], wash(cheek, chest, '#b4d7ff', '#ecb7e9', '#fffeea'));
  paper([throat, lip, [74, -11]], '#ffd477', '#fff9bd');
  paper([throat, [64, -11], [55, -7]], '#f38c67');
  g.beginPath();
  g.arc(51, -16, 2.1, 0, Math.PI * 2);
  g.fillStyle = '#363461';
  g.fill();
  g.beginPath();
  g.arc(51.5, -16.8, 0.72, 0, Math.PI * 2);
  g.fillStyle = pearl;
  g.fill();
  wing(1);
  spark(tip, 5 * sin(beat + 0.14));
  spark(brow, 4 * cos(beat + 2));
  g.restore();
}

// The same six pilots pose for a portrait in the mailbag and fly their
// own little mailboats. Dimensions are local to a radius of 100.
const { drawRecipient, drawPortrait } = (() => {
  const { sin, cos, PI } = Math,
    paths = new Map();
  const ink = '#241c3d',
    cream = '#fff5cd',
    snow = '#fffcf0',
    honey = '#ffc53e',
    rust = '#af4825',
    blue = '#144a70';
  // The recurring colors run from the illuminated rim to the underside.
  const coats = [
    ['#60f5e3', '#11809a', '#17395f'],
    ['#e7d5ff', '#b44c91', '#592b6f'],
    ['#80dfc6', '#34846d', '#233c44'],
    ['#c5edff', '#6f87f0', '#462c8e'],
    ['#b2e95b', '#279d64', '#145850'],
    ['#8bbde7', '#265899', '#202047'],
  ];
  function path(d) {
    if (!paths.has(d)) paths.set(d, new Path2D(d));
    return paths.get(d);
  }
  function illustrate(g, id, x, y, r, t, happy, flight) {
    g.save();
    g.translate(x, y);
    g.scale(r / 100, r / 100);
    g.lineJoin = g.lineCap = 'round';
    const at = (x, y, a, f, scale = 1) => {
      g.save();
      g.translate(x, y);
      g.rotate(a);
      g.scale(scale, scale);
      f();
      g.restore();
    };
    const pair = (f) => {
      for (const side of [-1, 1]) {
        g.save();
        g.scale(side, 1);
        f(side);
        g.restore();
      }
    };
    const gradient = (grad, colors) => {
      colors.forEach((v, i) => grad.addColorStop(i / (colors.length - 1), v));
      return grad;
    };
    const v = (top, bottom, ...colors) => gradient(g.createLinearGradient(0, top, 0, bottom), colors);
    const rad = (cx, cy, r, ...colors) => gradient(g.createRadialGradient(cx, cy, 0, cx, cy, r), colors);
    const brass = (a, b) => v(a, b, '#fffbd7', '#ffd960', '#b6571b', '#ffca62');
    const shade = (p, fill, edge, width = 3) => {
      if (fill) {
        g.fillStyle = fill;
        g.fill(p);
      }
      if (edge) {
        g.strokeStyle = edge;
        g.lineWidth = width;
        g.stroke(p);
      }
    };
    const shape = (d, ...style) => shade(path(d), ...style);
    const line = (d, col = ink, w = 3) => shape(d, null, col, w);
    const oval = (x, y, rx, ry, ...style) => {
      g.beginPath();
      g.ellipse(x, y, rx, ry, 0, 0, PI * 2);
      const [fill, border, w = 3] = style;
      if (fill) {
        g.fillStyle = fill;
        g.fill();
      }
      if (border) {
        g.lineWidth = w;
        g.strokeStyle = border;
        g.stroke();
      }
    };
    const dot = (x, y, r, ...style) => oval(x, y, r, r, ...style);
    const halo = (x, y, r, col) => dot(x, y, r, rad(x, y, r, col, col.slice(0, 7) + '00'));
    const flash = (x, y, r) =>
      at(x, y, 0, () => shape('M0 -10Q1 -1 8 0Q1 1 0 10Q-1 1 -8 0Q-1 -1 0 -10', '#fffde8'), r / 10);
    const metal = brass(-50, 45);
    const phase = t + id * 1.76,
      float = sin(phase * 2.7),
      glow = sin(phase * 5);
    const pale = rad(-20, -26, 89, snow, '#ffecbd', '#d58356');
    const white = rad(-15, -27, 94, 'white', '#fcf4f9', '#81a9d9');
    const yellow = rad(-22, -29, 91, cream, honey, '#df6830');
    const suit = v(40, 98, ...coats[id]);
    const accent = [honey, '#ff6a6d', '#f1903b', '#51ffe7', '#ff94ae', '#f14349'][id];
    function blossom(cx, cy, k) {
      at(
        cx,
        cy,
        -0.3 + 0.06 * glow,
        () => {
          for (let n = 0; n < 6; n++) {
            g.rotate(PI / 3);
            oval(0, -12, 6.8, 9.5, v(-20, -3, '#fff6df', '#ff7b99', '#de2044'), '#982754', 1.8);
          }
          dot(0, 0, 7, brass(-7, 7), rust, 1.4);
          dot(-2, -2, 2, snow);
        },
        k,
      );
    }
    function watch(cx, cy, k) {
      at(
        cx,
        cy,
        0.16,
        () => {
          dot(0, -24, 5, null, honey, 3);
          dot(0, 0, 22, brass(-20, 22), ink);
          dot(0, 0, 16, cream, rust, 2);
          for (let n = 0; n < 12; n++) {
            g.rotate(PI / 6);
            line('M0 -11V-14', rust, 1.5);
          }
          line('M-8 -3L0 0L6 -11', ink, 2.4);
          at(0, 0, t * 0.53, () => line('M0 4V-13', '#cc3c2b', 1.4));
          dot(0, 0, 2, rust);
          flash(-13, -14, 5 + glow * 2);
        },
        k,
      );
    }
    function envelope(cx, cy, k) {
      at(
        cx,
        cy,
        -0.15,
        () => {
          shape('M-24 -15H24V16H-24Z', v(-15, 16, snow, '#f8cb7f'), ink, 2.4);
          shape('M-23 14L0 -3L23 14M-23 -14L0 4L23 -14', cream, rust, 1.7);
          dot(0, 4, 5, '#e7383c', '#932038', 1.5);
          flash(-1, 3, 2);
        },
        k,
      );
    }
    function lamp(cx, cy, k) {
      at(
        cx,
        cy,
        0.09 * sin(t * 3),
        () => {
          halo(0, 1, 49, '#ffba3bc9');
          dot(0, -24, 8, null, honey, 4);
          shape('M-13 -12L-11 20H11L13 -12Z', rad(0, 8, 19, 'white', cream, honey, '#e2652c'), ink, 3.8);
          shape('M-18 -9L-8 -19H8L18 -9L16 -6H-16Z', brass(-21, -6), ink, 2.5);
          shape('M-12 16H12L16 22V25H-16V22Z', brass(15, 26), ink, 2.5);
          halo(0, 4, 30, '#ffeb57bd');
          flash(0, 5, 11 + glow * 3);
        },
        k,
      );
    }
    function spines() {
      for (let i = 0; i < 17; i++) {
        const a = (i - 8) * 0.25;
        at(
          0,
          5,
          a,
          () => {
            shape(
              'M-21 -48Q-18 -77 -4 -94Q15 -75 20 -47Z',
              v(-93, -46, '#ffca73', '#bb5826', '#532441'),
              ink,
              3.3,
            );
            shape('M-15 -68L-5 -89L-10 -69Z', '#ffe3a2');
          },
          0.92 + 0.07 * cos(i * PI),
        );
      }
      dot(0, -4, 69, '#78363b');
    }
    function antennae() {
      pair(() => {
        at(25, -50, 0.15 + 0.04 * float, () => {
          line('M0 0Q-4 -36 24 -41', ink, 5);
          line('M-1 -5Q-4 -36 22 -41', '#cb83ad', 1.8);
          if (id === 1) {
            shape(
              'M7 -28Q3 -52 38 -50L30 -44L36 -42L26 -38L30 -34L23 -32L26 -29Q12 -24 7 -28Z',
              v(-52, -26, '#fff6cc', '#efad76', '#cc5763'),
              ink,
              3,
            );
            line('M4 -24L26 -43', '#7e3244', 2);
          } else {
            dot(23, -41, 8, rad(20, -43, 10, '#ffc4c7', '#a15593', '#221939'), ink, 3);
            dot(20, -44, 2, cream);
          }
        });
      });
    }
    function ears() {
      if (id === 2) spines();
      if (id === 1 || id === 4) return antennae();
      pair(() => {
        if (id === 3) {
          at(41, -30, 0.04 * float, () => {
            shape('M-27 -12Q-13 -44 19 -68Q37 -75 26 3Z', white, ink, 4);
            shape(
              'M-12 -17Q4 -42 17 -54L17 -10L8 -17L9 -7Z',
              v(-50, -6, '#ad5594', '#ffa3b2', '#ffe7e6'),
              '#735e95',
              2,
            );
          });
        } else {
          at(id === 2 ? 44 : id === 0 ? 62 : 54, id === 0 ? -7 : -40, 0, () => {
            const col = id === 5 ? '#374166' : id === 2 ? yellow : '#b76538';
            dot(0, 0, 18, col, ink, 4);
            dot(0, 0, 11, '#722f3a');
            oval(-3, 4, 8, 6, '#fa9b82');
          });
        }
      });
    }
    function wings() {
      pair(() => {
        at(42, flight ? -4 : 53, 0.1 * sin(t * 8), () => {
          shape(
            'M0 11C24 -58 66 -55 62 -20Q59 7 28 15Q61 10 54 34C41 54 16 31 0 28Z',
            id === 1
              ? v(-44, 40, '#fff4d8', '#ffafa3', '#9e4884')
              : v(-46, 38, '#f9ffff', '#74f5ffbd', '#6899ffb5'),
            '#365378',
            3,
          );
          line('M10 15Q40 3 55 -27M10 20L47 33', '#fffcdf', 2);
          if (id === 1) {
            dot(47, -19, 8, '#743e75', cream, 2);
            dot(45, -21, 3, honey);
          }
        });
      });
    }
    function face() {
      ears();
      const plume =
        'M-53 -28Q-40 -58 -15 -55L-21 -68L3 -59L-1 -73Q16 -67 24 -57Q54 -54 59 -25L71 -31L64 -10L78 -12L65 3L75 5Q64 17 58 18L66 25L54 26Q47 47 0 52Q-42 51 -54 29L-67 30L-60 21L-78 16L-67 4L-78 1L-65 -8L-73 -26L-57 -18Z';
      const round = 'M0 -59C43 -59 63 -38 65 -9Q81 47 0 53Q-76 49 -65 -9Q-57 -59 0 -59Z';
      const fur = [rad(-22, -20, 89, '#df9556', '#a7502f', '#54263a'), white, pale, white, yellow, white][id];
      const head = id === 1 || id === 3 || id === 5 ? plume : round;
      shape(head, fur, ink, 4);
      if (id === 2) {
        shape(
          'M-55 -10Q-53 -64 0 -30Q49 -63 56 -11L63 0Q73 -64 0 -63Q-62 -61 -63 2Z',
          v(-64, 0, '#aa4b22', '#873536', '#dc895e'),
        );
      }
      if (id === 4) {
        pair(() => {
          shape('M14 -55Q40 -51 53 -35L39 -36Q35 -45 15 -47Z M59 -23L65 -8L46 -12Q53 -15 59 -23', '#342448');
        });
      }
      if (id === 5) {
        pair(() => {
          shape(
            'M4 -48Q39 -48 60 -34L52 -32Q66 -8 54 23L45 18Q38 32 19 22Q20 10 11 0Q17 -19 4 -48Z',
            rad(32, -12, 41, '#464570', '#201732'),
          );
        });
      }
      if (id === 3 || id === 0) {
        shape(
          id === 3
            ? 'M-71 7Q-34 2 0 18Q37 1 70 4Q58 35 0 50Q-48 48 -71 7'
            : 'M-61 7Q-33 -3 0 17Q31 -2 62 8Q56 48 0 50Q-53 47 -61 7',
          id === 3 ? snow : '#ffdea2',
        );
      }
      const blink = phase % 3.81 > 3.67;
      pair((side) => {
        const dark = id === 5 || id === 0,
          ex = id === 2 ? 28 : 29;
        const cy = id === 5 ? -1 : 0;
        at(ex, cy, 0, () => {
          if (happy || blink) {
            line(happy ? 'M-9 2Q-1 -13 9 2' : 'M-8 1Q0 4 8 1', dark ? cream : ink, 4.6);
          } else {
            oval(0, 0, 10, 14, ink, dark ? cream : '#fff9e6', 2);
            oval(0, 5.5, 7, 6, v(1, 11, ink, id === 0 ? '#db9134' : '#3aa9ab'));
            dot(-side * 3, -5, 4, 'white');
            dot(3, 5, 1.7, '#c7ffff');
            if (id === 1 || id === 4) line('M8 -7L13 -12', ink, 3);
          }
          if (id !== 5 && id !== 1) line('M-6 -20Q2 -24 8 -20', id === 0 ? '#5c2941' : '#875361', 2.4);
        });
        oval(43, 15, 11, 5.5, '#ff74869b');
        oval(42, 14, 6, 2.2, '#ff9b958c');
      });
      const mammal = id !== 1 && id !== 4;
      if (mammal) {
        pair(() => {
          if (id === 0) line('M40 23L72 18M40 27L69 33', '#64313b', 1.9);
          oval(8, 21, 15, 11, id === 0 ? cream : snow);
          if (id === 0) {
            dot(12, 19, 1, '#97614a');
            dot(16, 23, 1, '#97614a');
          }
        });
        shape('M-9 12Q-9 6 0 7Q13 7 8 14Q0 26 -9 12Z', v(8, 17, '#5e3f56', '#231a38'), ink, 1.8);
        oval(-3, 10, 3, 1.4, '#fffbddc5');
      }
      at(0, mammal ? 23 : 12, 0, () => {
        if (happy) {
          shape('M-12 -1Q0 3 12 -1Q9 12 0 12Q-8 12 -12 -1Z', '#7e1d3d', ink, 2.4);
          shape('M-7 6Q0 1 7 6Q0 15 -7 6', '#ff898a');
        } else line(mammal ? 'M0 -5V0Q-7 7 -11 0M0 0Q7 7 11 0' : 'M-7 0Q0 9 7 0', ink, 2.6);
      });
    }
    function uniform() {
      if (id === 1 || id === 4) wings();
      if (id === 3) {
        at(-25, 58, float * 0.08, () => {
          shape('M0 0Q-40 -41 -76 -2L-64 4L-74 17Q-30 4 0 23Z', rainbow(-16), ink);
          line('M-58 -2Q-45 -10 -32 -6', '#f3d9ff', 2);
        });
      }
      shape('M-65 76Q-60 39 0 36Q59 37 65 76Q55 95 0 95Q-52 95 -65 76Z', suit, ink, 4);
      if (id === 0 || id === 5) {
        shape('M-40 45L-11 84L0 61L14 84L41 43Z', id === 0 ? '#29aead' : '#e53838', cream, 2);
        dot(0, 82, 4, metal, ink, 1.3);
      } else if (id === 2) {
        pair(() => shape('M0 58Q-26 35 -26 59Q-27 79 0 65Z', v(50, 72, '#ff6163', '#891639'), ink, 3));
        dot(0, 60, 8, '#d94c3e', ink, 2);
        dot(0, 83, 4, honey);
      } else if (id === 4) {
        pair(() => {
          line('M38 52L24 74', '#c0ee88', 11);
          dot(24, 74, 5, honey, ink, 1.6);
        });
      } else {
        shape(
          'M-49 37Q0 57 49 37L43 62Q-4 79 -43 61Z',
          id === 3 ? rainbow(37) : v(42, 72, '#ff923f', '#ec3a3b', '#891639'),
          ink,
        );
        line('M-22 60Q4 65 24 59', cream, 2.4);
      }
    }
    function rainbow(y) {
      return gradient(g.createLinearGradient(-40, y, 12, y + 36), [
        '#5d27ba',
        '#e286e6',
        '#ccfeff',
        '#40dbea',
        '#6a4ed1',
      ]);
    }
    function headgear() {
      if (id === 0) {
        shape('M-58 -34Q-56 -84 -17 -87L11 -87Q50 -84 58 -34Z', yellow, ink, 4);
        line('M-44 -60Q-35 -73 -20 -76', cream, 4.7);
        shape('M-56 -48Q0 -64 55 -48L59 -33H-55Z', blue, ink, 2);
        shape(
          'M-49 -38Q0 -48 60 -34Q88 -18 66 -21Q0 -35 -66 -21Q-88 -21 -49 -38Z',
          brass(-37, -24),
          ink,
          3.8,
        );
        at(4, -58, 0, () => {
          dot(0, 0, 15, blue, honey, 2.2);
          dot(0, -6, 3, null, cream, 2);
          line('M0 -3V9M-9 1Q0 17 9 1M-5 -2H5', cream, 2.4);
        });
      }
      if (id === 1) {
        line('M-65 -42Q0 -33 65 -42', '#673451', 13);
        pair(() => {
          at(23, -42, 0.12, () => {
            oval(0, 0, 24, 20, brass(-20, 19), ink);
            oval(0, 0, 18, 14, v(-12, 14, '#1c194d', '#2365a0', '#67ffff'), ink, 1.5);
            line('M-10 -4Q-4 -9 2 -9', snow, 2.6);
            dot(9, 7, 2, cream);
          });
        });
        shape('M-7 -45H7V-37H-7Z', honey, ink, 2);
      }
      if (id === 2) {
        line('M48 3Q52 42 23 72', '#6c331d', 4);
        line('M48 3Q52 42 23 72', honey, 2.3);
        dot(28, 0, 21, '#adffff3d', ink, 6);
        dot(28, 0, 21, null, honey, 3.8);
        line('M17 11L33 -13M26 13L38 -5', '#ffffff72', 2.4);
        flash(40, -17, 7 + glow * 2);
      }
      if (id === 3) {
        pair(() => {
          shape('M53 -29Q67 -34 70 -18L69 1L58 5Z', v(-29, 4, '#886eff', '#a7feff', '#5d27ba'), ink);
          line('M64 -19V-5', snow, 2);
        });
        line('M65 0Q63 30 25 30', '#33305d', 4);
        oval(23, 30, 7, 4, blue, ink, 2);
        dot(23, 30, 1.6, '#68eaff');
      }
      if (id === 4) blossom(48, -45, 1.2);
      if (id === 5) {
        shape(
          'M-55 -41Q-90 -62 -40 -80Q26 -101 64 -69Q79 -57 51 -39Z',
          v(-89, -42, '#6298dc', '#2a4175', '#172345'),
          ink,
          4,
        );
        line('M-51 -67Q-34 -78 -3 -79', '#c4e7ff', 3);
        shape('M-53 -55Q0 -63 53 -55V-37H-53Z', v(-58, -38, '#ff7151', '#a62036'), ink);
        shape(
          'M-60 -36Q0 -57 60 -36Q48 -20 -13 -27Q-53 -30 -60 -36Z',
          v(-43, -22, '#1c213b', '#59406b'),
          ink,
        );
        line('M-54 -34Q5 -24 51 -33', honey, 2.8);
        pair(() => shape('M4 -57L37 -63L29 -54L33 -53L19 -46L3 -47Z', brass(-64, -45), ink, 2));
        envelope(0, -55, 0.45);
      }
    }
    function paws() {
      if (flight) return;
      const paw = [v(-10, 16, '#d58857', '#78343b'), white, pale, white, yellow, '#453a5a'][id];
      pair((s) => {
        if (s < 0 || id === 3) {
          at(43, 54 - (happy ? 15 + 4 * float : 0), happy ? 0.42 + 0.23 * glow : 0, () => {
            oval(0, 3, 14, 18, paw, ink, 2.5);
            if (happy) {
              oval(0, 5, 7, 6, '#ff9392');
              dot(0, -7, 2.6, '#ff9392');
              dot(7, -4, 2.6, '#ff9392');
              dot(-7, -4, 2.6, '#ff9392');
            }
          });
        }
      });
      if (id === 3) return;
      at(61, 56 + float * 2, 0, () => {
        if (id === 0) lamp(5, -9, 1.07);
        if (id === 1) {
          halo(6, -1, 42, '#ffcd57b5');
          shape('M4 -24L12 -7L30 -5L17 7L20 26L4 16L-13 25L-9 7L-22 -6L-4 -7Z', brass(-20, 25), ink);
          flash(3, -3, 9);
        }
        if (id === 2) watch(1, -2, 1.08);
        if (id === 4) {
          line('M-5 18L5 -12', '#287c52', 5);
          blossom(7, -16, 1.09);
        }
        if (id === 5) envelope(1, 1, 1.1);
        oval(-16, 10, 12, 10, paw, ink, 2.8);
      });
    }
    function pilot() {
      uniform();
      at(0, 1.6 * float, 0.045 * float + (happy ? -0.095 : 0), () => {
        face();
        headgear();
      });
      paws();
    }

    function pods() {
      const hull = v(22, 87, ...coats[id]);
      const jet = sin(phase * 14) * 3;
      pair(() => {
        at(38, 60, -0.18, () => {
          oval(0, 1, 17, 11, ink);
          shape('M-13 4Q-10 23 0 45Q14 21 13 4Z', v(1, 45 + jet, '#fff', '#85ffff', '#2396ff00'));
          shape('M-6 7L0 27L6 7Z', snow);
          oval(0, 4, 13, 6, '#78ffff', ink, 2);
        });
        if (id === 1 || id === 4) return;
        shape(
          [
            'M53 32Q77 24 94 -20L98 -22L107 32Q91 47 54 46Z',
            '',
            'M43 40L68 -18L83 -22L103 27L97 53L64 57Z',
            'M46 49L110 -28L95 45L72 53Z',
            '',
            'M51 46L90 -27L100 -27L102 35L69 54Z',
          ][id],
          v(-25, 52, ...coats[id]),
          ink,
          4,
        );
        line(['M74 32L96 19', '', 'M72 2L83 23', 'M69 37L95 15', '', 'M75 26L95 14'][id], accent, 5);
      });
      if (id === 1 || id === 4) wings();
      if (id === 2) {
        pair(() => {
          dot(79, 24, 24, brass(-5, 50), ink);
          dot(79, 24, 13, blue, cream, 2);
          dot(79, 24, 8, '#9bffe5');
        });
      }
      const canopy = rad(-20, -26, 85, '#275884', '#10234b', '#4a97bd');
      dot(0, -17, 73, canopy, ink, 6);
      dot(0, -17, 73, null, '#c7fcff', 3.3);
      g.save();
      g.beginPath();
      g.arc(0, -17, 70, 0, 2 * PI);
      g.clip();
      at(0, -18, 0.03 * float, pilot, 0.655);
      dot(0, -17, 70, rad(-9, -12, 78, '#b3ffff00', '#9ddfff00', '#80dcf76a'));
      g.restore();
      line('M-63 -32Q-55 -60 -31 -73', '#f6ffffcd', 5);
      oval(-62, -20, 2.8, 5.6, snow);
      line('M64 -6Q61 10 54 14', '#9ffbff', 3);
      const keel = [
        'M-86 21Q-15 44 86 21Q64 85 0 85Q-59 83 -86 21Z',
        'M-80 25Q0 37 80 25Q71 77 0 86Q-72 77 -80 25Z',
        'M-76 25H76L64 61L31 79H-31L-64 61Z',
        'M-82 24L0 31L82 24Q51 72 0 93Q-51 72 -82 24Z',
        'M-68 25H68C68 102 -68 102 -68 25Z',
        'M-87 18Q0 45 87 18L68 62L44 77H-44L-68 62Z',
      ][id];
      shape(keel, hull, ink, 4);
      pair(() => {
        line('M20 49Q41 51 64 41', accent, 5);
        dot(42, 62, 3.5, cream, ink, 1.6);
      });
      shape('M-77 16Q0 39 77 16L78 28Q0 51 -78 28Z', brass(18, 39), ink, 3.2);
      dot(0, 53, 24, v(30, 75, '#336284', '#112241'), cream, 2.4);
      if (id === 0) lamp(0, 54, 0.78);
      if (id === 1) {
        dot(0, 53, 13, cream);
        dot(5, 49, 11, '#1d3255');
        flash(8, 51, 7);
      }
      if (id === 2) watch(0, 54, 0.81);
      if (id === 3) at(0, 53, 0.28, () => shape('M0 -21L13 16L0 7L-13 16Z', rainbow(0), cream, 2));
      if (id === 4) blossom(0, 53, 0.88);
      if (id === 5) envelope(0, 53, 0.79);
      flash(-54, -65, 8 + glow * 4);
    }
    at(0, flight ? float * 3 : 0, flight ? 0.048 * sin(t * 1.6 + id) : 0, flight ? pods : pilot);
    g.restore();
  }
  return {
    drawRecipient: (g, id, x, y, r, t = 0, happy = false) => illustrate(g, id, x, y, r, t, happy, true),
    drawPortrait: (g, id, x, y, r, t = 0, happy = false) => illustrate(g, id, x, y, r, t, happy, false),
  };
})();

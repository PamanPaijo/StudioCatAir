// Scripted paintings. Each lesson paints itself with the same engine and brushes the learner uses,
// as a generator: every `yield` lets the app show a frame, so a demo can be watched live, and the
// same script renders the reference picture offline. Coordinates are designed on a 1080 x 720 sheet.
(function () {
  const mix = (...a) => window.mixPigments(a.map(([id, amount]) => ({ id, amount })));

  function kit(E, seed) {
    const K = E.W / 1080;
    let st = (seed * 2654435761) >>> 0;
    const rnd = () => { st = (st + 0x6d2b79f5) >>> 0; let t = Math.imul(st ^ (st >>> 15), st | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const R = (a, b) => a + (b - a) * rnd();
    // Catmull-Rom through control points, sampled every ~6 px, with pressure taper.
    function curve(ctrl, { taper = 0, press = 1 } = {}) {
      const out = [];
      const pts = [ctrl[0], ...ctrl, ctrl[ctrl.length - 1]];
      let total = 0; for (let i = 1; i < ctrl.length; i++) total += Math.hypot(ctrl[i][0] - ctrl[i - 1][0], ctrl[i][1] - ctrl[i - 1][1]);
      const N = Math.max(2, Math.ceil(total / 6));
      for (let j = 0; j <= N; j++) {
        const u = j / N * (ctrl.length - 1); const i = Math.min(ctrl.length - 2, Math.floor(u)); const t = u - i;
        const [p0, p1, p2, p3] = [pts[i], pts[i + 1], pts[i + 2], pts[i + 3]];
        const c = (k) => .5 * ((2 * p1[k]) + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t * t + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t * t * t);
        const f = j / N;
        const pr = taper ? Math.min(1, Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0, f))), taper) + .15) : 1;
        out.push([c(0), c(1), pr * press]);
      }
      return out;
    }
    function* stroke(pts, brush, perYield = 10) {
      const b = { ...brush, size: brush.size * K };
      E.beginStroke(b, pts[0][0] * K, pts[0][1] * K, pts[0][2] ?? 1);
      for (let i = 1; i < pts.length; i++) {
        E.strokeTo(pts[i][0] * K, pts[i][1] * K, pts[i][2] ?? 1);
        if (i % perYield === 0) { E.step(1); yield; }
      }
      E.endStroke(); E.step(1); yield;
    }
    function* wait(n, chunk = 4) { for (let i = 0; i < n; i += chunk) { E.step(chunk); yield; } }
    function* dry(n = 150) { E.dryer = 1; yield* wait(n); E.dryer = 0; const e = E.evap; E.evap = 1 / 90; yield* wait(60); E.evap = e; }
    // Fill a polygon with horizontal strokes (a wash). Gaps follow the polygon edge.
    function* fill(poly, brush, { gap = brush.size * .55, jitter = 4, angle = 0 } = {}) {
      const ys = poly.map((p) => p[1]); const y0 = Math.min(...ys), y1 = Math.max(...ys);
      let dir = 1;
      for (let y = y0 + gap * .4; y <= y1; y += gap) {
        const xs = [];
        for (let i = 0; i < poly.length; i++) {
          const a = poly[i], b = poly[(i + 1) % poly.length];
          if ((a[1] <= y && b[1] > y) || (b[1] <= y && a[1] > y)) xs.push(a[0] + (y - a[1]) / (b[1] - a[1]) * (b[0] - a[0]));
        }
        xs.sort((a, b) => a - b);
        for (let i = 0; i + 1 < xs.length; i += 2) {
          let xa = xs[i] + brush.size * R(.25, .55), xb = xs[i + 1] - brush.size * R(.25, .55); if (xb - xa < 4) { xa = xb = (xs[i] + xs[i + 1]) / 2; xb += 3; }
          const J = () => y + R(-jitter, jitter) + R(-gap, gap) * .18;
          const seg = [[xa, J()], [xa + (xb - xa) * .33, J()], [xa + (xb - xa) * .66, J() + angle], [xb, J()]];
          if (dir < 0) seg.reverse();
          yield* stroke(curve(seg), brush, 14);
        }
        dir = -dir;
      }
    }
    function* dabs(cx, cy, n, spread, brush, colorFn) {
      for (let i = 0; i < n; i++) {
        const a = R(0, Math.PI * 2), d = Math.sqrt(rnd()) * spread;
        const x = cx + Math.cos(a) * d * 1.2, y = cy + Math.sin(a) * d * .85;
        const b = { ...brush, size: brush.size * R(.6, 1.15), pigment: colorFn ? colorFn(x, y, rnd) : brush.pigment };
        const ang = R(-.6, .6);
        yield* stroke(curve([[x, y], [x + Math.cos(ang) * brush.size * .45, y + Math.sin(ang) * brush.size * .3 + 2]], { taper: .6 }), b);
      }
    }
    const ellipsePoly = (cx, cy, rx, ry, rot = 0, n = 40) => Array.from({ length: n }, (_, i) => {
      const a = i / n * Math.PI * 2; const x = Math.cos(a) * rx, y = Math.sin(a) * ry;
      return [cx + x * Math.cos(rot) - y * Math.sin(rot), cy + x * Math.sin(rot) + y * Math.cos(rot)];
    });
    return { K, rnd, R, curve, stroke, wait, dry, fill, dabs, ellipsePoly };
  }

  const L = {};

  // ---------- 1. Teknik dasar ----------
  L.dasar = {
    steps: 6,
    sketch: (g) => { g.strokeRect(60, 60, 300, 260); g.strokeRect(390, 60, 300, 260); g.strokeRect(720, 60, 300, 260); g.strokeRect(60, 380, 300, 260); g.strokeRect(390, 380, 300, 260); g.strokeRect(720, 380, 300, 260); },
    *paint(E) {
      const k = kit(E, 11); const { stroke, curve, wait, dry, R } = k;
      yield { step: 0 };
      const ultra = mix(['ultra', 1], ['sienna', .12]);
      for (let y = 80; y <= 300; y += 34) yield* stroke(curve([[70, y], [210, y + R(-2, 2)], [350, y]]), { type: 'pipih', size: 46, water: .62, pigment: ultra }, 12);
      yield { step: 1 };
      let w = .42;
      for (let y = 80; y <= 300; y += 30) { yield* stroke(curve([[400, y], [540, y + R(-2, 2)], [680, y]]), { type: 'pipih', size: 42, water: w, pigment: mix(['sienna', 1]) }, 12); w = Math.min(.97, w + .085); }
      yield { step: 2 };
      for (let y = 80; y <= 300; y += 40) yield* stroke(curve([[730, y], [870, y], [1010, y]]), { type: 'mop', size: 60, water: 1, pigment: [0, 0, 0] }, 12);
      yield* stroke(curve([[750, 120], [830, 150], [900, 110]]), { type: 'bulat', size: 44, water: .5, pigment: mix(['rose', 1]) });
      yield* stroke(curve([[860, 230], [940, 190], [990, 250]]), { type: 'bulat', size: 44, water: .5, pigment: mix(['ultra', 1]) });
      yield* stroke(curve([[780, 260], [840, 280]]), { type: 'bulat', size: 36, water: .45, pigment: mix(['kuning', 1]) });
      yield* wait(60);
      yield { step: 3 };
      for (let i = 0; i < 5; i++) {
        const y = 410 + i * 48;
        yield* stroke(curve([[80, y + 10], [150, y - 12], [230, y + 12], [340, y - 6]], { taper: .5 }), { type: 'bulat', size: 22, water: .45, pigment: mix(['viridian', 1], ['ultra', .3]) });
      }
      yield { step: 4 };
      yield* dry(120);
      for (let y = 400; y <= 520; y += 26) yield* stroke(curve([[405, y], [545, y]]), { type: 'pipih', size: 34, water: .6, pigment: mix(['kuning', 1]) }, 12);
      yield* dry(140);
      for (let y = 450; y <= 570; y += 26) yield* stroke(curve([[465, y], [610, y]]), { type: 'pipih', size: 34, water: .62, pigment: mix(['rose', 1]) }, 12);
      yield* dry(140);
      for (let y = 500; y <= 620; y += 26) yield* stroke(curve([[530, y], [675, y]]), { type: 'pipih', size: 34, water: .62, pigment: mix(['ftalo', 1]) }, 12);
      yield { step: 5 };
      for (let i = 0; i < 4; i++) yield* stroke(curve([[735, 420 + i * 34], [1005, 410 + i * 34]]), { type: 'kering', size: 40, water: .18, pigment: mix(['sienna', 1], ['umber', .4]) }, 12);
      for (let i = 0; i < 26; i++) yield* stroke([[R(760, 990), R(560, 620), 1]], { type: 'percik', size: 24, water: .5, pigment: mix(['krimson', 1]) });
      yield* dry(200);
    },
  };

  // ---------- 2. Senja di danau ----------
  L.senja = {
    steps: 7,
    sketch: (g) => {
      g.beginPath(); g.moveTo(0, 472); g.lineTo(1080, 472); g.stroke();
      g.beginPath(); g.moveTo(600, 472); g.quadraticCurveTo(700, 446, 840, 444); g.quadraticCurveTo(960, 442, 1040, 472); g.stroke();
      g.beginPath(); g.moveTo(760, 470); g.lineTo(760, 190); g.moveTo(868, 466); g.lineTo(868, 120); g.stroke();
    },
    *paint(E) {
      const { stroke, curve, wait, dry, R, fill, rnd } = kit(E, 23);
      yield { step: 0 };
      yield* fill([[0, 0], [1080, 0], [1080, 462], [0, 462]], { type: 'mop', size: 100, water: 1, pigment: [0, 0, 0] }, { gap: 50, jitter: 3 });
      yield { step: 1 };
      yield* stroke(curve([[0, 436], [360, 440], [720, 434], [1080, 440]]), { type: 'mop', size: 90, water: .78, pigment: mix(['kuning', 1], ['jingga', .12]) }, 12);
      yield* stroke(curve([[0, 392], [540, 396], [1080, 388]]), { type: 'mop', size: 90, water: .8, pigment: mix(['jingga', .5], ['kuning', 1], ['rose', .25]) }, 12);
      yield { step: 2 };
      yield* stroke(curve([[0, 330], [360, 322], [720, 336], [1080, 326]]), { type: 'mop', size: 100, water: .76, pigment: mix(['rose', 1], ['krimson', .08]) }, 12);
      yield* stroke(curve([[0, 270], [360, 262], [720, 276], [1080, 266]]), { type: 'mop', size: 100, water: .76, pigment: mix(['rose', 1], ['ungu', .25]) }, 12);
      yield { step: 3 };
      yield* stroke(curve([[0, 200], [540, 196], [1080, 206]]), { type: 'mop', size: 100, water: .76, pigment: mix(['ungu', .6], ['rose', .6], ['ultra', .3]) }, 12);
      yield* stroke(curve([[0, 120], [540, 130], [1080, 116]]), { type: 'mop', size: 110, water: .74, pigment: mix(['ultra', 1], ['ungu', .7]) }, 12);
      yield* stroke(curve([[0, 40], [540, 50], [1080, 36]]), { type: 'mop', size: 110, water: .72, pigment: mix(['ultra', 1], ['ungu', .4]) }, 12);
      for (let i = 0; i < 7; i++) {
        const y = R(50, 250), x = R(-120, 860), len = R(260, 520);
        yield* stroke(curve([[x, y], [x + len * .3, y + R(-25, 25)], [x + len * .7, y + R(-30, 20)], [x + len, y + R(-15, 15)]], { taper: .5 }),
          { type: 'mop', size: R(50, 80), water: .6, pigment: rnd() < .5 ? mix(['ultra', 1], ['ungu', .8]) : mix(['ungu', 1], ['ultra', .4], ['rose', .3]) }, 12);
      }
      yield* wait(200);
      yield { step: 4 };
      yield* dry(260);
      yield* fill([[0, 480], [1080, 480], [1080, 720], [0, 720]], { type: 'mop', size: 100, water: 1, pigment: [0, 0, 0] }, { gap: 50, jitter: 2 });
      yield* stroke(curve([[0, 496], [540, 494], [1080, 498]]), { type: 'mop', size: 44, water: .74, pigment: mix(['rose', .5], ['kuning', 1]) }, 12);
      for (let y = 540; y <= 720; y += 56) yield* stroke(curve([[0, y], [540, y + R(-4, 4)], [1080, y]]), { type: 'mop', size: 80, water: .7, pigment: mix(['serulean', 1], ['ftalo', .1 + (y - 540) / 1200]) }, 12);
      yield* wait(120);
      yield { step: 5 };
      yield* dry(300);
      const dark = mix(['payne', 1], ['umber', .5], ['ungu', .35]);
      yield* fill([[610, 476], [660, 458], [740, 448], [840, 446], [940, 448], [1000, 458], [1045, 476]], { type: 'bulat', size: 16, water: .42, pigment: dark }, { gap: 8, jitter: 1 });
      const pines = [[760, 196, 460, 58], [868, 124, 452, 70]];
      const halfAt = (top, bottom, wmax, y) => 2 + wmax * Math.pow(Math.max(0, (y - top) / (bottom - top)), .8);
      for (const [x, top, bottom, wmax] of pines) {
        yield* stroke(curve([[x, bottom], [x + 1, (top + bottom) / 2], [x, top - 10]], { taper: .7 }), { type: 'liner', size: 3.5, water: .4, pigment: dark });
        // tiers of drooping, feathery boughs, denser near the trunk
        for (let y = top + 4; y < bottom - 8; y += R(5, 9)) {
          const half = halfAt(top, bottom, wmax, y);
          for (const side of [-1, 1]) {
            if (rnd() < .15) continue;
            const len = half * R(.55, 1.05); const sag = len * R(.12, .3);
            const pts = [[x + side * 1, y], [x + side * len * .5, y + sag * .5 + R(-1.5, 1.5)], [x + side * len, y + sag]];
            yield* stroke(curve(pts, { taper: .8 }), { type: 'kering', size: R(7, 12) * (.6 + .4 * half / wmax), water: .34, pigment: dark }, 30);
          }
          if (rnd() < .5) yield* stroke(curve([[x - half * .35, y + 2], [x + half * .35, y + 3]], { taper: .6 }), { type: 'bulat', size: R(4, 7), water: .4, pigment: dark }, 30);
        }
      }
      yield { step: 6 };
      for (let i = 0; i < 7; i++) {
        const y = R(488, 506);
        yield* stroke(curve([[R(620, 690), y], [R(980, 1040), y + R(-1, 1)]], { taper: .5 }), { type: 'kering', size: R(5, 9), water: .45, pigment: mix(['payne', 1], ['ungu', .4]) }, 30);
      }
      for (const [x, top, bottom, wmax] of pines) {
        for (let y = 494; y < 494 + (bottom - top) * .75; y += R(7, 13)) {
          const my = bottom - (y - 494) / .75; const half = halfAt(top, bottom, wmax, my) * .7;
          if (rnd() < .3) continue;
          yield* stroke(curve([[x - half * R(.4, 1), y], [x + half * R(.4, 1), y + R(-1, 1)]], { taper: .5 }), { type: 'kering', size: R(4, 7), water: .5, pigment: mix(['payne', 1], ['ungu', .3]) }, 30);
        }
      }
      yield* stroke(curve([[80, 610], [420, 612]]), { type: 'spons', size: 9 }, 12);
      yield* stroke(curve([[120, 650], [520, 652]]), { type: 'spons', size: 7 }, 12);
      yield* dry(320);
    },
  };

  // ---------- 3. Sungai dan pohon ----------
  L.sungai = {
    steps: 7,
    sketch: (g) => {
      g.beginPath(); g.moveTo(560, 410); g.bezierCurveTo(470, 470, 640, 520, 400, 640); g.moveTo(630, 410); g.bezierCurveTo(600, 470, 760, 520, 700, 640); g.stroke();
      g.beginPath(); g.ellipse(470, 230, 150, 120, 0, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.ellipse(880, 330, 80, 70, 0, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.moveTo(468, 476); g.lineTo(430, 270); g.moveTo(478, 476); g.lineTo(530, 280); g.stroke();
    },
    *paint(E) {
      const { stroke, curve, wait, dry, R, fill, dabs, rnd } = kit(E, 37);
      const sky = [[240, 160], [420, 130], [640, 118], [820, 110], [960, 150], [1000, 260], [990, 404], [250, 412], [205, 300]];
      yield { step: 0 };
      yield* fill(sky, { type: 'mop', size: 90, water: 1, pigment: [0, 0, 0] }, { gap: 46, jitter: 10 });
      yield* stroke(curve([[640, 150], [820, 140], [980, 190]]), { type: 'mop', size: 110, water: .74, pigment: mix(['serulean', 1], ['ultra', .2]) }, 12);
      yield* stroke(curve([[420, 260], [700, 250], [990, 280]]), { type: 'mop', size: 90, water: .8, pigment: mix(['rose', 1], ['ungu', .25]) }, 12);
      yield* stroke(curve([[230, 370], [600, 360], [990, 372]]), { type: 'mop', size: 80, water: .8, pigment: mix(['kuning', 1], ['jingga', .3]) }, 12);
      yield* wait(140);
      yield { step: 1 };
      for (let x = 560; x < 960; x += R(10, 18)) yield* stroke(curve([[x, 404], [x + R(-3, 3), 404 - R(14, 40)]], { taper: .5 }), { type: 'bulat', size: R(14, 24), water: .62, pigment: rnd() < .6 ? mix(['jingga', 1], ['oker', .5], ['rose', .2]) : mix(['oker', 1], ['rose', .3]) });
      yield* wait(80);
      yield* dry(240);
      yield { step: 2 };
      const left = [[220, 420], [565, 404], [530, 446], [478, 500], [464, 560], [392, 640], [262, 646], [212, 540]];
      const right = [[625, 404], [985, 396], [1000, 480], [980, 600], [720, 646], [668, 584], [706, 520], [616, 450]];
      yield* fill(left, { type: 'mop', size: 60, water: .74, pigment: mix(['sap', 1], ['kuning', .9]) }, { gap: 34, jitter: 6 });
      yield* fill(right, { type: 'mop', size: 60, water: .74, pigment: mix(['sap', 1], ['kuning', .35]) }, { gap: 34, jitter: 6 });
      yield* dabs(420, 470, 10, 60, { type: 'bulat', size: 40, water: .6, pigment: mix(['kuning', 1], ['oker', .3]) });
      yield* dabs(840, 540, 10, 80, { type: 'bulat', size: 44, water: .6, pigment: mix(['sap', 1], ['viridian', .4]) });
      for (const [x0, y0, x1, y1] of [[470, 500, 392, 630], [700, 520, 690, 640]]) yield* stroke(curve([[x0, y0], [(x0 + x1) / 2 + 10, (y0 + y1) / 2], [x1, y1]], { taper: .4 }), { type: 'bulat', size: 26, water: .55, pigment: mix(['sap', 1], ['viridian', .7]) });
      yield* wait(80);
      yield { step: 3 };
      yield* dry(160);
      const river = [[566, 410], [622, 410], [612, 452], [690, 520], [662, 586], [690, 644], [396, 646], [466, 562], [478, 502], [536, 452]];
      yield* fill(river, { type: 'mop', size: 50, water: .86, pigment: mix(['serulean', 1], ['ultra', .1]) }, { gap: 24, jitter: 3 });
      for (let i = 0; i < 4; i++) { const y = R(560, 630); yield* stroke(curve([[R(450, 520), y], [R(560, 640), y + R(-3, 3)]], { taper: .6 }), { type: 'liner', size: 5, water: .7, pigment: mix(['oker', 1], ['rose', .4]) }); }
      yield* dry(220);
      yield { step: 4 };
      const green = (x, y, r) => { const t = r(); const lit = (x - 380) / 260 - (y - 200) / 300;
        if (t < .22 && lit < .6) return mix(['viridian', 1], ['payne', .35]);
        if (lit > .55 && t < .8) return mix(['kuning', 1], ['sap', .4 + t * .4]);
        return mix(['sap', 1], ['viridian', .2 + t * .5]); };
      yield* dabs(470, 220, 80, 105, { type: 'bulat', size: 44, water: .58 }, green);
      yield* dabs(330, 310, 26, 50, { type: 'bulat', size: 34, water: .52 }, (x, y, r) => r() < .7 ? mix(['viridian', 1], ['payne', .5]) : mix(['sap', 1], ['viridian', .6]));
      yield* dabs(880, 330, 30, 52, { type: 'bulat', size: 32, water: .56 }, (x, y, r) => (x > 880 && r() < .7) ? mix(['jingga', 1], ['oker', .4]) : mix(['sap', 1], ['viridian', .4]));
      yield* wait(100);
      yield* dry(160);
      yield { step: 5 };
      const trunk = mix(['payne', 1], ['umber', .7]);
      yield* stroke(curve([[468, 478], [462, 400], [450, 330], [430, 270]], { taper: .5 }), { type: 'liner', size: 10, water: .4, pigment: trunk });
      yield* stroke(curve([[478, 478], [490, 400], [505, 330], [530, 285]], { taper: .5 }), { type: 'liner', size: 9, water: .4, pigment: trunk });
      yield* stroke(curve([[455, 360], [420, 330], [398, 318]], { taper: .8 }), { type: 'liner', size: 4, water: .4, pigment: trunk });
      yield* stroke(curve([[497, 350], [530, 320], [552, 312]], { taper: .8 }), { type: 'liner', size: 4, water: .4, pigment: trunk });
      yield* stroke(curve([[880, 400], [878, 350], [870, 322]], { taper: .6 }), { type: 'liner', size: 5, water: .4, pigment: trunk });
      yield { step: 6 };
      for (const [cx, cy] of [[400, 610], [880, 600]]) for (let i = 0; i < 16; i++) {
        const a = R(-1.1, 1.1);
        yield* stroke(curve([[cx + R(-16, 16), cy], [cx + Math.sin(a) * 32 + R(-6, 6), cy - R(30, 64)]], { taper: .9 }), { type: 'liner', size: 4, water: .35, pigment: mix(['viridian', 1], ['payne', .7]) }, 30);
      }
      for (const [x, y, k] of [[650, 230, 1], [705, 262, .8], [612, 296, .7], [680, 470, .6]]) {
        yield* stroke(curve([[x - 9 * k, y - 5 * k], [x, y], [x + 9 * k, y - 6 * k]]), { type: 'liner', size: 3, water: .35, pigment: mix(['payne', 1]) }, 30);
      }
      for (let i = 0; i < 14; i++) yield* stroke([[R(330, 620), R(120, 260), 1]], { type: 'percik', size: 14, water: .55, pigment: rnd() < .5 ? mix(['sap', 1], ['viridian', .5]) : mix(['kuning', 1]) });
      yield* dry(300);
    },
  };

  // ---------- 4. Semangka ----------
  L.semangka = {
    steps: 6,
    sketch: (g) => {
      g.beginPath(); g.ellipse(600, 300, 250, 200, -.15, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.moveTo(330, 420); g.lineTo(560, 230); g.lineTo(820, 470); g.closePath(); g.stroke();
      g.beginPath(); g.moveTo(250, 470); g.lineTo(380, 330); g.lineTo(560, 540); g.closePath(); g.stroke();
    },
    *paint(E) {
      const { stroke, curve, wait, dry, R, fill, ellipsePoly, rnd } = kit(E, 51);
      const big = [[340, 420], [560, 232], [820, 470]];
      const small = [[255, 472], [382, 336], [560, 540]];
      yield { step: 0 };
      for (const tri of [big, small]) {
        yield* fill(tri, { type: 'masking', size: 26 }, { gap: 12, jitter: 1 });
        for (let i = 0; i < 3; i++) yield* stroke(curve([tri[i], tri[(i + 1) % 3]]), { type: 'masking', size: 9 }, 30);
      }
      yield { step: 1 };
      const melon = ellipsePoly(600, 300, 250, 200, -.15);
      yield* fill(melon, { type: 'mop', size: 60, water: .64, pigment: mix(['sap', 1], ['kuning', .6]) }, { gap: 34, jitter: 4 });
      yield { step: 2 };
      for (let i = 0; i < 9; i++) {
        const a = -1.2 + i * .3; const x0 = 600 + Math.sin(a) * 210, x1 = 600 + Math.sin(a) * 120;
        yield* stroke(curve([[x0, 120 + Math.abs(a) * 40], [x0 + R(-25, 25), 240], [x1 + R(-30, 30), 330], [x1, 470 - Math.abs(a) * 50]], { taper: .5 }),
          { type: 'bulat', size: R(26, 40), water: .38, pigment: mix(['viridian', 1], ['sap', .4], ['payne', .25]) }, 12);
      }
      yield* stroke(curve([[380, 360], [430, 470], [600, 500]], { taper: .5 }), { type: 'bulat', size: 40, water: .38, pigment: mix(['viridian', 1], ['payne', .5]) });
      yield* wait(80);
      yield* dry(280);
      yield { step: 3 };
      E.clearMask();
      for (const tri of [big, small]) {
        const c = tri.reduce((a, p) => [a[0] + p[0] / 3, a[1] + p[1] / 3], [0, 0]);
        yield* fill(tri, { type: 'bulat', size: 30, water: .6, pigment: mix(['merah', 1], ['rose', .6]) }, { gap: 16, jitter: 3 });
        yield* stroke(curve([[c[0] - 50, c[1] - 6], [c[0], c[1] + 8], [c[0] + 50, c[1] - 4]], { taper: .5 }), { type: 'bulat', size: 34, water: .45, pigment: mix(['merah', 1], ['krimson', .5]) });
      }
      yield* wait(60);
      yield* dry(200);
      yield { step: 4 };
      for (const tri of [big, small]) {
        const [a, , c] = tri;
        yield* stroke(curve([[a[0] + 14, a[1] - 3], [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2 - 2], [c[0] - 14, c[1] - 4]], { taper: .3 }), { type: 'liner', size: 8, water: .55, pigment: mix(['kuning', 1], ['sap', .3]) }, 30);
        yield* stroke(curve([[a[0] + 6, a[1] + 4], [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2 + 7], [c[0] - 6, c[1] + 3]], { taper: .4 }), { type: 'liner', size: 8, water: .42, pigment: mix(['viridian', 1], ['payne', .3]) }, 30);
      }
      for (let i = 0; i < 26; i++) {
        const tri = i < 17 ? big : small; let u = rnd(), v = rnd(); if (u + v > 1) { u = 1 - u; v = 1 - v; }
        u = u * .8 + .05; v = v * .8 + .05;
        const x = tri[0][0] + (tri[1][0] - tri[0][0]) * u + (tri[2][0] - tri[0][0]) * v, y = tri[0][1] + (tri[1][1] - tri[0][1]) * u + (tri[2][1] - tri[0][1]) * v - 8;
        yield* stroke(curve([[x, y], [x + 2, y + 7]], { taper: .7 }), { type: 'liner', size: 6, water: .3, pigment: mix(['umber', 1], ['payne', .8]) }, 30);
      }
      yield { step: 5 };
      const puddle = [[230, 505], [420, 525], [600, 560], [860, 505], [900, 560], [800, 610], [700, 660], [520, 690], [430, 640], [300, 600], [210, 550]];
      yield* fill(puddle, { type: 'mop', size: 70, water: .92, pigment: mix(['rose', 1], ['merah', .3]) }, { gap: 38, jitter: 12 });
      yield* stroke(curve([[420, 565], [600, 585], [760, 565]]), { type: 'mop', size: 50, water: .6, pigment: mix(['krimson', 1], ['rose', .5]) }, 12);
      yield* wait(500);
      for (const [x, y] of [[520, 640], [760, 590], [350, 570]]) yield* stroke([[x, y, 1], [x + 4, y + 3, 1]], { type: 'air', size: 50, water: 1 });
      for (let i = 0; i < 16; i++) yield* stroke([[R(250, 880), R(520, 680), 1]], { type: 'percik', size: 22, water: .7, pigment: mix(['rose', 1]) });
      yield* dry(380);
    },
  };

  window.WC_REFERENCES = L;
})();

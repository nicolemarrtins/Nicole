/* Las Tres — ilustraciones animadas de cada ejercicio.
   Cada ejercicio tiene dos posturas (inicio y final) con puntos del cuerpo
   en una vista lateral (mirando a la derecha) o frontal; la app interpola entre ellas.
   Puntos: N hombros/cuello, E codo, W mano, P cadera, K rodilla, A tobillo, T punta del pie;
   E2/W2/K2/A2/T2 son el brazo y la pierna del otro lado. Suelo en y = 148. */
window.FIG = (function () {
  const SKIN = "#f2b89c", TOP = "#ff3d7f", LEG = "#3b1a2c", SHOE = "#ffffff", HAIR = "#4a2418";
  const MET = "#8d8792", DARK = "#2e2430", PAD = "#5b4a63";

  // utilidades de props
  const r = (x, y, w, h, c, rr) => ({ t: "rect", x, y, w, h, c: c || PAD, rr: rr == null ? 3 : rr });
  const l = (a, b, w, c) => ({ t: "line", a, b, w: w || 4, c: c || MET });
  const c = (at, rad, col, dx, dy) => ({ t: "circ", at, r: rad, c: col || DARK, dx: dx || 0, dy: dy || 0 });
  const db = (at, vert) => ({ t: "db", at, v: !!vert });
  const bench = (x, y, w) => [r(x, y, w, 8, PAD, 4), l([x + 6, y + 8], [x + 6, 148], 4, MET), l([x + w - 6, y + 8], [x + w - 6, 148], 4, MET)];
  const col = (x) => r(x, -12, 9, 160, "#4c4150", 3);

  const P = {
    leg_press: {
      props: [l([70, 136], [164, 58], 4, MET), l([38, 70], [66, 118], 9, PAD), l([60, 120], [92, 124], 8, PAD),
        { t: "seg", at: "A", a: [-8, -16], b: [12, 10], w: 6, c: DARK }],
      a: { N: [45, 78], P: [70, 110], E: [58, 97], W: [70, 106], K: [88, 82], A: [112, 100], T: [106, 91] },
      b: { N: [45, 78], P: [70, 110], E: [58, 97], W: [70, 106], K: [101, 93], A: [130, 75], T: [124, 66] }
    },
    lat_pulldown: {
      props: [col(150), l([104, 4], [154, 4], 4, MET), c([104, 4], 4, MET), { t: "cable", from: [104, 4], to: "W" }, c("W", 4, DARK), r(116, 100, 26, 7), r(80, 114, 40, 8)],
      a: { N: [95, 70], P: [96, 112], E: [100, 47], W: [104, 25], K: [128, 112], A: [129, 145] },
      b: { N: [91, 70], P: [96, 112], E: [83, 88], W: [99, 74], K: [128, 112], A: [129, 145] }
    },
    glute_bridge: {
      props: [r(22, 146, 132, 4, "#c9b6cf", 2)],
      a: { N: [55, 140], P: [92, 140], E: [76, 143], W: [98, 145], K: [114, 114], A: [126, 144] },
      b: { N: [55, 140], P: [94, 117], E: [76, 143], W: [98, 145], K: [121, 109], A: [126, 144] }
    },
    hip_thrust: {
      props: bench(14, 106, 42).concat([{ t: "plate", at: "P", dy: -12 }]),
      a: { N: [52, 102], P: [80, 136], E: [64, 120], W: [78, 124], K: [106, 114], A: [120, 146] },
      b: { N: [52, 102], P: [94, 102], E: [70, 96], W: [92, 92], K: [126, 110], A: [120, 146] }
    },
    chest_press: {
      props: [l([68, 58], [72, 118], 9, PAD), r(64, 114, 40, 8), l([72, 122], [72, 148], 4, MET), { t: "cable", from: [104, 18], to: "W", c: MET, w: 4 }, c("W", 5, DARK)],
      a: { N: [78, 70], P: [80, 112], E: [64, 84], W: [86, 77], K: [112, 112], A: [114, 145] },
      b: { N: [78, 70], P: [80, 112], E: [100, 74], W: [122, 74], K: [112, 112], A: [114, 145] }
    },
    leg_curl: {
      props: [l([66, 62], [70, 114], 9, PAD), r(62, 110, 56, 8), r(96, 97, 28, 7), l([90, 118], [90, 148], 4, MET), c("A", 6, PAD, 3, -6)],
      a: { N: [74, 66], P: [80, 106], E: [80, 86], W: [96, 98], K: [114, 106], A: [144, 112], T: [148, 102] },
      b: { N: [74, 66], P: [80, 106], E: [80, 86], W: [96, 98], K: [114, 106], A: [104, 136], T: [114, 140] }
    },
    leg_ext: {
      props: [l([66, 62], [70, 114], 9, PAD), r(62, 110, 56, 8), l([90, 118], [90, 148], 4, MET), c("A", 6, PAD, 5, 2)],
      a: { N: [76, 66], P: [80, 108], E: [84, 88], W: [98, 104], K: [114, 108], A: [112, 140], T: [122, 141] },
      b: { N: [76, 66], P: [80, 108], E: [84, 88], W: [98, 104], K: [114, 108], A: [146, 104], T: [149, 94] }
    },
    plank: {
      props: [r(14, 146, 160, 4, "#c9b6cf", 2)],
      a: { N: [130, 118], P: [88, 127], E: [130, 142], W: [151, 144], K: [56, 134], A: [25, 140], T: [30, 148] },
      b: { N: [130, 118], P: [88, 124], E: [130, 142], W: [151, 144], K: [56, 132], A: [25, 140], T: [30, 148] }
    },
    side_plank: {
      props: [r(14, 146, 160, 4, "#c9b6cf", 2)],
      a: { N: [132, 112], P: [88, 138], E: [134, 140], W: [152, 143], K: [56, 141], A: [26, 144], T: [20, 148] },
      b: { N: [132, 112], P: [88, 124], E: [134, 140], W: [152, 143], K: [56, 135], A: [26, 144], T: [20, 148] }
    },
    dead_bug: {
      props: [r(14, 146, 170, 4, "#c9b6cf", 2)],
      a: { N: [60, 140], P: [102, 140], E: [62, 117], W: [62, 95], K: [104, 108], A: [136, 108], T: [146, 104], E2: [62, 117], W2: [62, 95], K2: [104, 108], A2: [136, 108], T2: [146, 104] },
      b: { N: [60, 140], P: [102, 140], E: [42, 127], W: [22, 137], K: [133, 130], A: [165, 138], T: [173, 130], E2: [62, 117], W2: [62, 95], K2: [104, 108], A2: [136, 108], T2: [146, 104] }
    },
    goblet_box: {
      props: [r(46, 112, 32, 36, PAD, 4), db("W", true)],
      a: { N: [101, 40], P: [100, 82], E: [98, 62], W: [111, 52], K: [102, 115], A: [100, 146] },
      b: { N: [92, 70], P: [72, 108], E: [96, 92], W: [110, 82], K: [104, 114], A: [100, 146] }
    },
    goblet_squat: {
      props: [db("W", true)],
      a: { N: [101, 40], P: [100, 82], E: [98, 62], W: [111, 52], K: [102, 115], A: [100, 146] },
      b: { N: [96, 80], P: [80, 118], E: [100, 102], W: [114, 92], K: [110, 112], A: [100, 146] }
    },
    seated_row: {
      props: [r(56, 112, 44, 8), l([78, 120], [78, 148], 4, MET), r(136, 92, 7, 26, DARK, 2), c([164, 84], 5, MET), col(166), { t: "cable", from: [164, 84], to: "W" }, c("W", 4, DARK)],
      a: { N: [80, 66], P: [80, 108], E: [100, 73], W: [122, 77], K: [108, 92], A: [134, 108], T: [138, 98] },
      b: { N: [74, 67], P: [80, 108], E: [60, 82], W: [82, 87], K: [108, 92], A: [134, 108], T: [138, 98] }
    },
    db_rdl: {
      props: [db("W")],
      a: { N: [100, 40], P: [100, 82], E: [101, 64], W: [102, 86], K: [103, 115], A: [100, 146] },
      b: { N: [117, 60], P: [80, 84], E: [118, 84], W: [119, 106], K: [98, 114], A: [100, 146] }
    },
    shoulder_press: {
      props: [l([70, 58], [72, 118], 9, PAD), r(64, 114, 40, 8), l([72, 122], [72, 148], 4, MET), c("W", 5, DARK)],
      a: { N: [80, 70], P: [80, 112], E: [88, 90], W: [93, 68], K: [112, 112], A: [114, 145] },
      b: { N: [80, 70], P: [80, 112], E: [84, 48], W: [87, 26], K: [112, 112], A: [114, 145] }
    },
    abductor: {
      front: true,
      props: [r(70, 116, 60, 8), l([100, 124], [100, 148], 4, MET), l([84, 66], [84, 112], 6, PAD), l([116, 66], [116, 112], 6, PAD), c("K", 6, PAD, -6, 0), c("K2", 6, PAD, 6, 0)],
      a: { N: [100, 70], P: [100, 112], E: [86, 92], W: [82, 110], E2: [114, 92], W2: [118, 110], K: [90, 122], A: [90, 147], K2: [110, 122], A2: [110, 147] },
      b: { N: [100, 70], P: [100, 112], E: [86, 92], W: [82, 110], E2: [114, 92], W2: [118, 110], K: [68, 124], A: [74, 147], K2: [132, 124], A2: [126, 147] }
    },
    cable_kickback: {
      props: [col(152), c([150, 142], 4, MET), { t: "cable", from: [150, 142], to: "A" }],
      a: { N: [112, 46], P: [96, 84], E: [126, 64], W: [146, 70], K: [104, 116], A: [108, 144], K2: [98, 116], A2: [96, 146] },
      b: { N: [112, 46], P: [96, 84], E: [126, 64], W: [146, 70], K: [66, 100], A: [36, 112], T: [38, 122], K2: [98, 116], A2: [96, 146] }
    },
    step_up: {
      props: [r(108, 122, 50, 26, PAD, 4)],
      a: { N: [90, 46], P: [84, 88], E: [92, 70], W: [96, 92], K: [112, 92], A: [124, 120], K2: [86, 118], A2: [84, 146] },
      b: { N: [122, 12], P: [120, 54], E: [124, 36], W: [128, 58], K: [122, 88], A: [124, 120], K2: [114, 86], A2: [108, 114] }
    },
    bicep_curl: {
      props: [db("W")],
      a: { N: [100, 40], P: [100, 82], E: [102, 64], W: [104, 86], K: [101, 115], A: [100, 146] },
      b: { N: [100, 40], P: [100, 82], E: [102, 64], W: [117, 47], K: [101, 115], A: [100, 146] }
    },
    triceps: {
      props: [col(150), c([140, 0], 4, MET), l([140, 0], [154, 0], 4, MET), { t: "cable", from: [140, 0], to: "W" }, c("W", 4, DARK)],
      a: { N: [106, 42], P: [100, 84], E: [108, 66], W: [126, 54], K: [102, 116], A: [100, 146] },
      b: { N: [106, 42], P: [100, 84], E: [108, 66], W: [112, 88], K: [102, 116], A: [100, 146] }
    },
    lateral_raise: {
      front: true,
      props: [db("W", true), db("W2", true)],
      a: { N: [100, 40], P: [100, 84], E: [88, 62], W: [86, 84], E2: [112, 62], W2: [114, 84], K: [94, 116], A: [92, 146], K2: [106, 116], A2: [108, 146] },
      b: { N: [100, 40], P: [100, 84], E: [76, 44], W: [56, 46], E2: [124, 44], W2: [144, 46], K: [94, 116], A: [92, 146], K2: [106, 116], A2: [108, 146] }
    },
    split_squat: {
      props: [db("W")],
      a: { N: [100, 42], P: [98, 84], E: [101, 66], W: [102, 88], K: [118, 112], A: [130, 146], K2: [80, 114], A2: [62, 140], T2: [70, 148] },
      b: { N: [102, 64], P: [96, 106], E: [103, 88], W: [104, 110], K: [126, 112], A: [130, 146], K2: [92, 139], A2: [62, 140], T2: [70, 148] }
    },
    assisted_pullup: {
      props: [col(150), l([104, 10], [154, 10], 4, MET), c([106, 12], 4, DARK), { t: "seg", at: "K", a: [-38, 8], b: [8, 8], w: 7, c: PAD }, { t: "cable", from: [140, 140], to: "K", c: MET, w: 3 }],
      a: { N: [100, 62], P: [98, 104], E: [104, 38], W: [106, 14], K: [98, 136], A: [66, 138], T: [58, 142] },
      b: { N: [100, 30], P: [98, 72], E: [84, 25], W: [106, 14], K: [98, 104], A: [66, 106], T: [58, 110] }
    },
    db_bench: {
      props: bench(36, 112, 92).concat([db("W")]),
      a: { N: [56, 106], P: [98, 106], E: [62, 126], W: [66, 102], K: [124, 116], A: [130, 146] },
      b: { N: [56, 106], P: [98, 106], E: [58, 84], W: [60, 62], K: [124, 116], A: [130, 146] }
    },
    pallof: {
      props: [col(10), c([22, 52], 4, MET), { t: "cable", from: [22, 52], to: "W" }, c("W", 4, DARK)],
      a: { N: [100, 40], P: [100, 82], E: [96, 62], W: [113, 55], K: [104, 115], A: [106, 146], K2: [96, 115], A2: [92, 146] },
      b: { N: [100, 40], P: [100, 82], E: [122, 42], W: [144, 44], K: [104, 115], A: [106, 146], K2: [96, 115], A2: [92, 146] }
    },
    sit_stand: {
      props: bench(50, 112, 40),
      a: { N: [86, 66], P: [76, 106], E: [98, 82], W: [112, 72], K: [108, 108], A: [110, 146] },
      b: { N: [108, 38], P: [107, 80], E: [120, 54], W: [134, 44], K: [112, 114], A: [110, 146] }
    },
    recumbent_bike: {
      props: [l([36, 62], [62, 112], 9, PAD), r(56, 108, 36, 8), l([74, 116], [74, 148], 4, MET), l([74, 130], [118, 118], 5, MET), { t: "ring", x: 118, y: 118, r: 12 }, l([118, 118], [150, 148], 5, MET)],
      a: { N: [52, 68], P: [70, 106], E: [66, 90], W: [80, 100], K: [100, 98], A: [130, 118], K2: [90, 84], A2: [106, 118] },
      b: { N: [52, 68], P: [70, 106], E: [66, 90], W: [80, 100], K: [90, 84], A: [106, 118], K2: [100, 98], A2: [130, 118] }
    },
    wall_push: {
      props: [r(150, -12, 10, 160, "#c9b6cf", 2)],
      a: { N: [112, 50], P: [94, 90], E: [131, 54], W: [150, 58], K: [82, 118], A: [70, 146] },
      b: { N: [128, 62], P: [104, 97], E: [136, 82], W: [150, 62], K: [87, 122], A: [70, 146] }
    },
    carry: {
      props: [db("W"), db("W2")],
      a: { N: [100, 40], P: [100, 82], E: [101, 64], W: [102, 86], E2: [99, 64], W2: [98, 86], K: [108, 114], A: [114, 146], K2: [92, 116], A2: [86, 146] },
      b: { N: [100, 40], P: [100, 82], E: [101, 64], W: [102, 86], E2: [99, 64], W2: [98, 86], K: [92, 116], A: [86, 146], K2: [108, 114], A2: [114, 146] }
    },
    walk_rhythm: {
      props: [],
      a: { N: [100, 40], P: [100, 82], E: [106, 62], W: [114, 82], E2: [94, 62], W2: [88, 84], K: [108, 114], A: [114, 146], K2: [92, 116], A2: [86, 146] },
      b: { N: [100, 40], P: [100, 82], E: [94, 62], W: [88, 84], E2: [106, 62], W2: [114, 82], K: [92, 116], A: [86, 146], K2: [108, 114], A2: [114, 146] }
    },
    breath: {
      props: bench(70, 116, 40).concat([{ t: "air" }]),
      a: { N: [90, 72], P: [90, 112], E: [98, 92], W: [112, 106], K: [122, 112], A: [124, 146] },
      b: { N: [90, 67], P: [90, 112], E: [98, 89], W: [112, 106], K: [122, 112], A: [124, 146] }
    }
  };

  const lerp = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
  function pose(def, t) {
    const o = {};
    for (const k in def.a) o[k] = lerp(def.a[k], def.b[k] || def.a[k], t);
    const u = unit(o.N, o.P);
    o.H = [o.N[0] + u[0] * 15, o.N[1] + u[1] * 15];
    const ft = (A) => (def.front ? [A[0], A[1] + 2] : [A[0] + 11, A[1] + 1]);
    if (!o.T) o.T = ft(o.A);
    if (o.A2 && !o.T2) o.T2 = ft(o.A2);
    return o;
  }
  function unit(a, b) { const dx = a[0] - b[0], dy = a[1] - b[1], d = Math.hypot(dx, dy) || 1; return [dx / d, dy / d]; }
  const f = (n) => Math.round(n * 10) / 10;
  const ln = (a, b, w, col, op) => '<line x1="' + f(a[0]) + '" y1="' + f(a[1]) + '" x2="' + f(b[0]) + '" y2="' + f(b[1]) + '" stroke="' + col + '" stroke-width="' + w + '" stroke-linecap="round"' + (op ? ' opacity="' + op + '"' : "") + "/>";
  const pt = (o, ref) => (typeof ref === "string" ? o[ref] : ref);

  function propSvg(p, o) {
    if (p.t === "rect") return '<rect x="' + p.x + '" y="' + p.y + '" width="' + p.w + '" height="' + p.h + '" rx="' + p.rr + '" fill="' + p.c + '"/>';
    if (p.t === "line") return ln(pt(o, p.a), pt(o, p.b), p.w, p.c);
    if (p.t === "circ") { const q = pt(o, p.at); return '<circle cx="' + f(q[0] + p.dx) + '" cy="' + f(q[1] + p.dy) + '" r="' + p.r + '" fill="' + p.c + '"/>'; }
    if (p.t === "ring") return '<circle cx="' + p.x + '" cy="' + p.y + '" r="' + p.r + '" fill="none" stroke="' + MET + '" stroke-width="4"/>';
    if (p.t === "seg") { const q = o[p.at]; return ln([q[0] + p.a[0], q[1] + p.a[1]], [q[0] + p.b[0], q[1] + p.b[1]], p.w, p.c); }
    if (p.t === "cable") return ln(p.from, o[p.to], p.w || 2, p.c || "#b9b2bd");
    if (p.t === "db") {
      const q = o[p.at];
      return p.v
        ? ln([q[0], q[1] - 9], [q[0], q[1] + 9], 3, DARK) + ln([q[0], q[1] - 11], [q[0], q[1] - 5], 9, DARK) + ln([q[0], q[1] + 5], [q[0], q[1] + 11], 9, DARK)
        : ln([q[0] - 9, q[1]], [q[0] + 9, q[1]], 3, DARK) + ln([q[0] - 11, q[1]], [q[0] - 5, q[1]], 9, DARK) + ln([q[0] + 5, q[1]], [q[0] + 11, q[1]], 9, DARK);
    }
    if (p.t === "plate") { const q = o[p.at]; return '<circle cx="' + f(q[0]) + '" cy="' + f(q[1] + p.dy) + '" r="13" fill="' + DARK + '"/><circle cx="' + f(q[0]) + '" cy="' + f(q[1] + p.dy) + '" r="4" fill="' + MET + '"/>'; }
    if (p.t === "air") { const s = o.N[1] < 70 ? 1 : 0.6; return '<g opacity="' + (0.25 + 0.35 * s) + '"><circle cx="' + f(o.H[0] + 26) + '" cy="' + f(o.H[1] - 6) + '" r="' + f(5 + 6 * s) + '" fill="none" stroke="#7fd6ff" stroke-width="3"/></g>'; }
    return "";
  }

  function body(o, front) {
    let s = "";
    const back = 0.55;
    // lado de atrás
    if (o.K2) s += ln(o.P, o.K2, 15, LEG, back) + ln(o.K2, o.A2, 12, LEG, back) + ln(o.A2, o.T2, 8, SHOE, 0.8);
    if (o.E2 && !front) s += ln(o.N, o.E2, 10, SKIN, back) + ln(o.E2, o.W2, 9, SKIN, back);
    // tronco
    s += ln(o.N, o.P, 24, TOP);
    s += ln([o.P[0] + (o.N[0] - o.P[0]) * 0.12, o.P[1] + (o.N[1] - o.P[1]) * 0.12], o.P, 22, LEG);
    // pierna principal
    if (!o.K2 || front) {} // nada
    s += ln(o.P, o.K, 16, LEG) + ln(o.K, o.A, 13, LEG) + ln(o.A, o.T, 8, SHOE);
    if (front && o.K2) s += ln(o.P, o.K2, 16, LEG) + ln(o.K2, o.A2, 13, LEG) + ln(o.A2, o.T2, 8, SHOE);
    // cabeza
    const u = unit(o.N, o.P);
    const bun = front ? [o.H[0], o.H[1] - 12] : [o.H[0] + u[0] * 6 - u[1] * 8, o.H[1] + u[1] * 6 + u[0] * 8];
    const tail = front ? null : [o.H[0] - u[1] * 13 - u[0] * 2, o.H[1] + u[0] * 13 - u[1] * 2];
    s += '<circle cx="' + f(bun[0]) + '" cy="' + f(bun[1]) + '" r="6" fill="' + HAIR + '"/>';
    if (tail) s += ln(bun, tail, 5, HAIR);
    s += '<circle cx="' + f(o.H[0]) + '" cy="' + f(o.H[1]) + '" r="10.5" fill="' + SKIN + '"/>';
    // brazos
    if (front && o.E2) {
      const sl = [o.N[0] - 9, o.N[1] + 3], sr = [o.N[0] + 9, o.N[1] + 3];
      s += ln(sl, o.E, 10, SKIN) + ln(o.E, o.W, 9, SKIN) + ln(sr, o.E2, 10, SKIN) + ln(o.E2, o.W2, 9, SKIN);
    } else {
      s += ln(o.N, o.E, 10, SKIN) + ln(o.E, o.W, 9, SKIN);
    }
    return s;
  }

  function frame(id, t) {
    const def = P[id];
    if (!def) return "";
    const o = pose(def, t);
    const before = def.props.filter((p) => p.t === "rect" || p.t === "line" || p.t === "ring" || (p.t === "seg" && p.c !== DARK)).map((p) => propSvg(p, o)).join("");
    const after = def.props.filter((p) => !(p.t === "rect" || p.t === "line" || p.t === "ring" || (p.t === "seg" && p.c !== DARK))).map((p) => propSvg(p, o)).join("");
    return '<ellipse cx="100" cy="149" rx="84" ry="5" fill="currentColor" opacity=".08"/>' + before + body(o, def.front) + after;
  }

  function svg(id, cls) {
    if (!P[id]) return "";
    return '<svg class="' + (cls || "fig") + '" data-fig="' + id + '" viewBox="0 -24 200 178" role="img" aria-label="Ilustración del movimiento">' + frame(id, 0) + "</svg>";
  }

  // animación: solo las figuras visibles
  const live = new Set();
  const reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const io = "IntersectionObserver" in window ? new IntersectionObserver((es) => es.forEach((e) => (e.isIntersecting ? live.add(e.target) : live.delete(e.target)))) : null;
  function watch(root) {
    (root || document).querySelectorAll("svg[data-fig]").forEach((el) => {
      if (reduce) { el.innerHTML = frame(el.dataset.fig, 1); return; }
      if (io) io.observe(el); else live.add(el);
    });
  }
  function tick(ms) {
    const ph = (ms % 2800) / 2800;
    const t = 0.5 - 0.5 * Math.cos(ph * 2 * Math.PI);
    live.forEach((el) => { if (!el.isConnected) { live.delete(el); if (io) io.unobserve(el); return; } el.innerHTML = frame(el.dataset.fig, t); });
    requestAnimationFrame(tick);
  }
  if (!reduce) requestAnimationFrame(tick);

  return { svg: svg, frame: frame, watch: watch, has: (id) => !!P[id], ids: Object.keys(P) };
})();

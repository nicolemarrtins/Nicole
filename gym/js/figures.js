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

  /* músculo que trabaja (se ilumina) y pila de pesas de cada máquina (x de la columna) */
  const FOCUS = {
    leg_press: ["quad", "glute"], lat_pulldown: ["back", "bicep"], glute_bridge: ["glute"], hip_thrust: ["glute"], chest_press: ["chest", "tricep"],
    leg_curl: ["ham"], leg_ext: ["quad"], plank: ["core"], side_plank: ["core"], dead_bug: ["core"], goblet_box: ["glute", "quad"], goblet_squat: ["glute", "quad"],
    seated_row: ["back", "bicep"], db_rdl: ["ham", "glute"], shoulder_press: ["shoulder", "tricep"], abductor: ["gmed"], cable_kickback: ["glute"],
    step_up: ["glute", "quad"], bicep_curl: ["bicep"], triceps: ["tricep"], lateral_raise: ["shoulder"], split_squat: ["glute", "quad"],
    assisted_pullup: ["back", "bicep"], db_bench: ["chest", "tricep"], pallof: ["core"], sit_stand: ["quad", "glute"], recumbent_bike: ["quad"],
    wall_push: ["chest", "tricep"], carry: ["core"], walk_rhythm: [], breath: []
  };
  const STACK = { lat_pulldown: [150, 1], seated_row: [166, 1], triceps: [150, 1], pallof: [10, 1], cable_kickback: [152, 1], assisted_pullup: [150, 1],
    chest_press: [20, 0], shoulder_press: [20, 0], leg_curl: [22, 0], leg_ext: [22, 0], abductor: [170, 0] };

  const SKIN2 = "#d9967b", TOP2 = "#c92c62", LEG2 = "#26101c", SOLE = "#d8ff3e", GLOW = "#d8ff3e";
  const lerp = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
  const mid = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
  function unit(a, b) { const dx = a[0] - b[0], dy = a[1] - b[1], d = Math.hypot(dx, dy) || 1; return [dx / d, dy / d]; }
  const f = (n) => Math.round(n * 10) / 10;
  const add = (a, v, k) => [a[0] + v[0] * k, a[1] + v[1] * k];
  const ln = (a, b, w, col, op) => '<line x1="' + f(a[0]) + '" y1="' + f(a[1]) + '" x2="' + f(b[0]) + '" y2="' + f(b[1]) + '" stroke="' + col + '" stroke-width="' + w + '" stroke-linecap="round"' + (op ? ' opacity="' + op + '"' : "") + "/>";
  const pt = (o, ref) => (typeof ref === "string" ? o[ref] : ref);
  const circ = (c, r, col, op) => '<circle cx="' + f(c[0]) + '" cy="' + f(c[1]) + '" r="' + f(r) + '" fill="' + col + '"' + (op != null ? ' opacity="' + op + '"' : "") + "/>";
  // extremidad con forma: más gruesa en un extremo que en el otro
  function limb(a, b, r1, r2, col) {
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 0.01, nx = -(b[1] - a[1]) / d, ny = (b[0] - a[0]) / d;
    return '<path d="M' + f(a[0] + nx * r1) + " " + f(a[1] + ny * r1) + "L" + f(b[0] + nx * r2) + " " + f(b[1] + ny * r2) + "L" + f(b[0] - nx * r2) + " " + f(b[1] - ny * r2) + "L" + f(a[0] - nx * r1) + " " + f(a[1] - ny * r1) + 'Z" fill="' + col + '"/>' + circ(a, r1, col) + circ(b, r2, col);
  }

  function pose(def, t) {
    const o = {};
    for (const k in def.a) o[k] = lerp(def.a[k], def.b[k] || def.a[k], t);
    const u = unit(o.N, o.P);
    o.u = u; o.fw = def.front ? [0, 0] : [-u[1], u[0]];
    o.H = add(o.N, u, 15);
    const ft = (A) => (def.front ? [A[0], A[1] + 2] : [A[0] + 11, A[1] + 1]);
    if (!o.T) o.T = ft(o.A);
    if (o.A2 && !o.T2) o.T2 = ft(o.A2);
    return o;
  }

  function propSvg(p, o, lift) {
    if (p.t === "rect") return '<rect x="' + p.x + '" y="' + p.y + '" width="' + p.w + '" height="' + p.h + '" rx="' + p.rr + '" fill="' + p.c + '"/>';
    if (p.t === "line") return ln(pt(o, p.a), pt(o, p.b), p.w, p.c);
    if (p.t === "circ") { const q = pt(o, p.at); return circ([q[0] + p.dx, q[1] + p.dy], p.r, p.c); }
    if (p.t === "ring") return '<circle cx="' + p.x + '" cy="' + p.y + '" r="' + p.r + '" fill="none" stroke="' + MET + '" stroke-width="4"/>';
    if (p.t === "seg") { const q = o[p.at]; return ln([q[0] + p.a[0], q[1] + p.a[1]], [q[0] + p.b[0], q[1] + p.b[1]], p.w, p.c); }
    if (p.t === "cable") return ln(p.from, o[p.to], p.w || 2, p.c || "#b9b2bd");
    if (p.t === "db") {
      const q = o[p.at], v = p.v ? [0, 1] : [1, 0];
      return ln(add(q, v, -8), add(q, v, 8), 3, DARK) + ln(add(q, v, -12), add(q, v, -5), 10, DARK) + ln(add(q, v, 5), add(q, v, 12), 10, DARK) + ln(add(q, v, -12), add(q, v, -9), 10, "#5c4f61");
    }
    if (p.t === "plate") { const q = o[p.at]; return circ([q[0], q[1] + p.dy], 14, DARK) + circ([q[0], q[1] + p.dy], 10, "#3e3242") + circ([q[0], q[1] + p.dy], 4, MET); }
    if (p.t === "air") { const k = Math.max(0, Math.min(1, (78 - o.N[1]) / 10)); return '<circle cx="' + f(o.H[0] + 26) + '" cy="' + f(o.H[1] - 6) + '" r="' + f(5 + 7 * k) + '" fill="none" stroke="#7fd6ff" stroke-width="3" opacity="' + f(0.3 + 0.5 * k) + '"/>'; }
    return "";
  }

  function stack(x, own, lift) {
    let s = own ? '<rect x="' + (x - 3) + '" y="56" width="21" height="92" rx="4" fill="#4c4150"/>' : "";
    const px = x - 2, w = 19;
    for (let i = 0; i < 8; i++) {
      const y = 140 - i * 5.2, up = i >= 6 ? lift : 0;
      s += '<rect x="' + px + '" y="' + f(y - up) + '" width="' + w + '" height="4.2" rx="1.2" fill="' + (i >= 6 ? "#8d8792" : "#6a5f70") + '"/>';
    }
    s += ln([x + 7.5, 104 - lift], [x + 7.5, own ? 56 : -12], 2, "#b9b2bd");
    return s;
  }

  function glowAt(o, m, front) {
    const fw = o.fw, bk = [-fw[0], -fw[1]];
    switch (m) {
      case "glute": return [add(add(o.P, bk, 7), o.u, 3)];
      case "quad": return [add(mid(o.P, o.K, 0.5), fw, 4)];
      case "ham": return [add(mid(o.P, o.K, 0.5), bk, 4)];
      case "back": return [add(mid(o.N, o.P, 0.35), bk, 7)];
      case "chest": return [add(add(o.N, fw, 7), o.u, -7)];
      case "core": return [add(mid(o.N, o.P, 0.6), fw, front ? 0 : 6)];
      case "shoulder": return front ? [[o.N[0] - 12, o.N[1] + 3], [o.N[0] + 12, o.N[1] + 3]] : [o.N];
      case "bicep": return [add(mid(o.N, o.E, 0.55), fw, 2)];
      case "tricep": return [add(mid(o.N, o.E, 0.55), bk, 2)];
      case "gmed": return [[o.P[0] - 13, o.P[1] - 2], [o.P[0] + 13, o.P[1] - 2]];
    }
    return [];
  }

  function head(o, front, sway) {
    const u = o.u, fw = o.fw, bk = [-fw[0], -fw[1]], H = o.H;
    let s = limb(o.N, add(o.N, u, 8), 4.5, 4, SKIN);
    if (front) {
      s += circ([H[0], H[1] - 9], 7, HAIR) + circ(H, 10.5, SKIN) + '<path d="M' + f(H[0] - 10.5) + " " + f(H[1] - 1) + "Q" + f(H[0]) + " " + f(H[1] - 16) + " " + f(H[0] + 10.5) + " " + f(H[1] - 1) + 'Z" fill="' + HAIR + '"/>' +
        circ([H[0] - 3.8, H[1] + 2], 1.3, DARK) + circ([H[0] + 3.8, H[1] + 2], 1.3, DARK) + circ([H[0] - 6, H[1] + 5], 2.2, "#ff8fb0", 0.6) + circ([H[0] + 6, H[1] + 5], 2.2, "#ff8fb0", 0.6);
      return s;
    }
    // cola de caballo con un poco de balanceo
    const root = add(add(H, bk, 8), u, 5), g = [0.25 * bk[0], 1], gl = Math.hypot(g[0], g[1]);
    const tip = add(add(root, bk, 9 + sway * 2), [g[0] / gl, g[1] / gl], 9 + sway * 3);
    s += limb(root, mid(root, tip, 0.5), 4.2, 3.6, HAIR) + limb(mid(root, tip, 0.5), tip, 3.6, 1.8, HAIR);
    s += circ(H, 10.5, SKIN);
    // pelo: casquete en la parte de atrás y de arriba
    const a1 = add(add(H, fw, 4), u, 10), a2 = add(add(H, bk, 10.5), u, -1);
    s += '<path d="M' + f(a1[0]) + " " + f(a1[1]) + "A10.8 10.8 0 0 0 " + f(a2[0]) + " " + f(a2[1]) + "Q" + f(H[0] + u[0] * 2) + " " + f(H[1] + u[1] * 2) + " " + f(a1[0]) + " " + f(a1[1]) + 'Z" fill="' + HAIR + '"/>';
    const eye = add(add(H, fw, 6), u, 1.5), nose = add(add(H, fw, 10.3), u, -0.5);
    s += circ(eye, 1.3, DARK) + circ(nose, 1.6, SKIN) + circ(add(add(H, fw, 4), u, -3), 2.2, "#ff8fb0", 0.55);
    return s;
  }

  function body(o, front, sway) {
    let s = "";
    const shoe = (A, T, back) => limb(A, T, 4.6, 3.6, back ? "#e9e2ea" : SHOE) + ln(add(A, [0, 1], 4), add(T, [0, 1], 3.4), 2.2, SOLE);
    if (!front) {
      if (o.K2) s += limb(o.P, o.K2, 9, 6.2, LEG2) + limb(o.K2, mid(o.K2, o.A2, 0.45), 6.2, 6, LEG2) + limb(mid(o.K2, o.A2, 0.45), o.A2, 6, 4.2, LEG2) + shoe(o.A2, o.T2, true);
      if (o.E2) s += limb(o.N, o.E2, 5.2, 4, SKIN2) + limb(o.E2, o.W2, 4, 3.2, SKIN2) + circ(o.W2, 3.8, SKIN2);
    }
    // piernas
    const leg = (P, K, A, T) => limb(P, K, 9.5, 6.4, LEG) + limb(K, mid(K, A, 0.45), 6.4, 6.1, LEG) + limb(mid(K, A, 0.45), A, 6.1, 4.3, LEG) + shoe(A, T);
    if (front) {
      s += leg([o.P[0] - 6, o.P[1]], o.K, o.A, o.T) + leg([o.P[0] + 6, o.P[1]], o.K2, o.A2, o.T2);
      const N = o.N, P = o.P, w = mid(N, P, 0.62);
      s += '<path d="M' + f(N[0] - 14) + " " + f(N[1] - 2) + "Q" + f(N[0]) + " " + f(N[1] - 6) + " " + f(N[0] + 14) + " " + f(N[1] - 2) + "L" + f(w[0] + 9) + " " + f(w[1]) + "L" + f(w[0] - 9) + " " + f(w[1]) + 'Z" fill="' + TOP + '"/>';
      s += '<path d="M' + f(w[0] - 9.5) + " " + f(w[1] - 1) + "L" + f(w[0] + 9.5) + " " + f(w[1] - 1) + "L" + f(P[0] + 13) + " " + f(P[1] + 3) + "L" + f(P[0] - 13) + " " + f(P[1] + 3) + 'Z" fill="' + LEG + '"/>';
      s += ln([w[0] - 9, w[1]], [w[0] + 9, w[1]], 3, SKIN);
    } else {
      s += leg(o.P, o.K, o.A, o.T);
      const w = mid(o.N, o.P, 0.62);
      s += limb(w, o.P, 9.6, 11.2, LEG) + limb(o.N, mid(o.N, o.P, 0.66), 11.5, 9.2, TOP);
      s += ln(add(add(o.N, o.fw, 9), o.u, -2), add(add(w, o.fw, 7), o.u, 2), 2, "#ff7aa6", 0.9);
    }
    s += head(o, front, sway);
    // brazos
    const arm = (S, E, W) => limb(S, E, 5.4, 4.2, SKIN) + limb(E, W, 4.2, 3.3, SKIN) + circ(W, 4, SKIN);
    if (front) s += arm([o.N[0] - 12, o.N[1] + 2], o.E, o.W) + arm([o.N[0] + 12, o.N[1] + 2], o.E2, o.W2) + circ([o.N[0] - 12, o.N[1] + 2], 6, TOP) + circ([o.N[0] + 12, o.N[1] + 2], 6, TOP);
    else s += arm(o.N, o.E, o.W) + circ(o.N, 6.2, TOP);
    return s;
  }

  // la articulación que más se mueve guía la flecha
  const LEAD = {};
  function lead(id) {
    if (LEAD[id]) return LEAD[id];
    const d = P[id]; let best = "W", bd = 0;
    ["W", "A", "P", "K", "N"].forEach((k) => { if (!d.a[k] || !d.b[k]) return; const m = Math.hypot(d.b[k][0] - d.a[k][0], d.b[k][1] - d.a[k][1]); if (m > bd) { bd = m; best = k; } });
    return (LEAD[id] = bd > 12 ? best : null);
  }
  function arrow(id, dir) {
    const k = lead(id); if (!k) return "";
    const a = P[id].a[k], b = P[id].b[k], v = unit(b, a);
    let n = [-v[1], v[0]];
    const c = mid(P[id].a.N, P[id].a.P, 0.5), m = mid(a, b, 0.5);
    if (n[0] * (m[0] - c[0]) + n[1] * (m[1] - c[1]) < 0) n = [-n[0], -n[1]];
    const off = 16, s0 = add(add(a, n, off), v, 6), s1 = add(add(b, n, off), v, -6);
    const from = dir > 0 ? s0 : s1, to = dir > 0 ? s1 : s0, dv = dir > 0 ? v : [-v[0], -v[1]];
    const h1 = add(add(to, dv, -6), n, 4), h2 = add(add(to, dv, -6), n, -4);
    return '<g opacity=".55">' + ln(from, to, 2.5, "#ff3d7f") + '<path d="M' + f(to[0]) + " " + f(to[1]) + "L" + f(h1[0]) + " " + f(h1[1]) + "L" + f(h2[0]) + " " + f(h2[1]) + 'Z" fill="#ff3d7f"/></g>';
  }

  // ritmo de una repetición: sube (1 s), aguanta, baja despacio (2 s), pausa
  const PERIOD = 3600;
  const ease = (x) => 0.5 - 0.5 * Math.cos(Math.PI * x);
  function timing(ph) {
    if (ph < 0.3) return { t: ease(ph / 0.3), dir: 1, k: ph / 0.3 };
    if (ph < 0.42) return { t: 1, dir: 1, k: 1 };
    if (ph < 0.9) return { t: 1 - ease((ph - 0.42) / 0.48), dir: -1, k: 1 - (ph - 0.42) / 0.48 };
    return { t: 0, dir: 1, k: 0 };
  }

  function frame(id, t, dir, sway) {
    const def = P[id];
    if (!def) return "";
    const o = pose(def, t);
    const isBack = (p) => p.t === "rect" || p.t === "line" || p.t === "ring" || (p.t === "seg" && p.c !== DARK);
    const st = STACK[id], lift = t * 16;
    let s = '<rect x="-20" y="148" width="240" height="10" fill="currentColor" opacity=".05"/>';
    s += '<ellipse cx="' + f((o.P[0] + o.A[0]) / 2) + '" cy="149" rx="' + (def.front ? 40 : 52) + '" ry="5" fill="currentColor" opacity=".1"/>';
    if (st) s += stack(st[0], !st[1], lift);
    s += def.props.filter(isBack).map((p) => propSvg(p, o)).join("");
    if (st && st[1]) s += stack(st[0], false, lift);
    s += body(o, def.front, sway == null ? t : sway);
    s += def.props.filter((p) => !isBack(p)).map((p) => propSvg(p, o)).join("");
    const g = (FOCUS[id] || []).flatMap((m) => glowAt(o, m, def.front));
    s += g.map((c) => '<circle cx="' + f(c[0]) + '" cy="' + f(c[1]) + '" r="' + f(9 + 3 * t) + '" fill="url(#lt-glow)" opacity="' + f(0.45 + 0.55 * t) + '"/>').join("");
    if (dir) s += arrow(id, dir);
    return s;
  }

  function svg(id, cls) {
    if (!P[id]) return "";
    return '<svg class="' + (cls || "fig") + '" data-fig="' + id + '" viewBox="0 -24 200 178" role="img" aria-label="Ilustración del movimiento"><defs><radialGradient id="lt-glow"><stop offset="0" stop-color="#e6ff4a" stop-opacity=".95"/><stop offset=".45" stop-color="#d8ff3e" stop-opacity=".6"/><stop offset="1" stop-color="#d8ff3e" stop-opacity="0"/></radialGradient></defs><g class="fr">' + frame(id, 0.5, 0) + "</g></svg>";
  }

  // animación: solo las figuras visibles
  const live = new Set();
  const reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const io = "IntersectionObserver" in window ? new IntersectionObserver((es) => es.forEach((e) => (e.isIntersecting ? live.add(e.target) : live.delete(e.target)))) : null;
  function watch(root) {
    (root || document).querySelectorAll("svg[data-fig]").forEach((el) => {
      if (reduce) { el.querySelector(".fr").innerHTML = frame(el.dataset.fig, 1, 0); return; }
      if (io) io.observe(el); else live.add(el);
    });
  }
  let lastT = 0;
  function tick(ms) {
    if (ms - lastT > 30) {
      lastT = ms;
      const tm = timing((ms % PERIOD) / PERIOD);
      const sway = 0.5 + 0.5 * Math.sin((ms / PERIOD) * 2 * Math.PI - 0.9);
      live.forEach((el) => {
        if (!el.isConnected) { live.delete(el); if (io) io.unobserve(el); return; }
        const fr = el.querySelector(".fr"); if (fr) fr.innerHTML = frame(el.dataset.fig, tm.t, el.classList.contains("big") ? tm.dir : 0, sway);
      });
    }
    requestAnimationFrame(tick);
  }
  if (!reduce) requestAnimationFrame(tick);

  return { svg: svg, frame: frame, watch: watch, has: (id) => !!P[id], ids: Object.keys(P) };
})();

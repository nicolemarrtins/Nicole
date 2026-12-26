/* En casa — figuras animadas.
   Cada pose fija pelvis, inclinación y dónde van manos y pies; codos y rodillas se calculan
   con longitudes constantes, así el cuerpo nunca se estira. Ángulos: 0 abajo, 90 derecha, 180 arriba. */
window.FIG = (() => {
  const G = 176, LT = 50, UA = 25, FA = 24, TH = 36, SH = 36, D = Math.PI / 180;
  const dir = (a) => [Math.sin(a * D), Math.cos(a * D)];
  const add = (p, v, k = 1) => [p[0] + v[0] * k, p[1] + v[1] * k];
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const ang = (a, b) => Math.atan2(b[0] - a[0], b[1] - a[1]) / D;
  const n1 = (v) => Math.round(v * 10) / 10;
  const P = (p) => n1(p[0]) + " " + n1(p[1]);

  /* ---------- poses ----------
     p/n: pelvis o cuello · l: inclinación · c: curva de espalda · h: cabeza · a/b: brazos · u/v: piernas · t/w: puntas
     2 números = ángulos [segmento, flexión]; 3 = punto [x, y, hacia dónde dobla] */
  const quad = { p: [95, 135], l: 75.5, a: [0, 0], u: [0, 90], t: -90 };
  const plank = { p: [113.7, 137.3], l: 71, a: [158, 172, -1], u: [46, 161, .2], t: 22 };
  const stand = { p: [108, 100], l: 2, a: [6, 10], u: [110, 171, 1], t: 90 };
  const sup = { n: [70, 165], l: -90, a: [84, 4], u: [164, 171, 1], t: 90 };
  const side = { p: [128, 163], l: -90, a: [106, 171, -.5], b: [58, 169, .1] };
  const x = (o, e) => Object.assign({}, o, e);
  const HOLD = [[1, 2, .1], [0, 2, .1]];

  const E = {
    /* piernas y glúteos */
    sentadilla: { bl: .72, fo: ["gl", "qu"], k: [x(stand, { a: [20, 30] }), x(stand, { p: [85, 137], l: 40, a: [88, 8], u: [112, 171, 1] })] },
    sentadilla0: { fo: ["gl", "qu"], k: [x(stand, { a: [20, 30] }), x(stand, { p: [85, 137], l: 40, a: [88, 8], u: [112, 171, 1] })] },
    sumo: { F: 1, db1: 1, fo: ["qu", "ad"], k: [{ p: [120, 103], l: 0, a: [121, 108, .6], u: [147, 171, 1] }, { p: [120, 136], l: 0, a: [121, 141, .6], u: [151, 171, 1] }] },
    puente: { bl: .72, ar: 0, fo: ["gl", "ha"], k: [x(sup, { n: [66, 165], u: [158, 171, 1] }), x(sup, { n: [66, 165], l: -119, h: 29, u: [158, 171, 1] })], tl: [[1, 1, 1], [0, 1.7, .3]] },
    puente1: { ar: 0, fo: ["gl", "ha"], k: [x(sup, { n: [66, 165], u: [131, 0], v: [158, 171, 1], t: 175 }), x(sup, { n: [66, 165], l: -119, h: 29, u: [118, 0], v: [158, 171, 1], t: 165 })], tl: [[1, 1, .8], [0, 1.7, .3]] },
    rumano: { db: "e", fo: ["ha", "gl"], k: [x(stand, { a: [12, 2] }), x(stand, { p: [88, 106], l: 76, a: [-14, 2] })], tl: [[1, 1.9, .3], [0, 1.1, .3]] },
    rumano1: { db: "e", fo: ["ha", "gl"], k: [x(stand, { a: [8, 2], u: [-3, 6], v: [112, 171, 1], t: 80 }), x(stand, { p: [102, 104], l: 82, a: [-2, 0], u: [-86, 6], v: [112, 171, 1], t: -30 })], tl: [[1, 1.9, .3], [0, 1.2, .3]] },
    bisagra: { fo: ["ha", "gl"], k: [x(stand, { a: [116, 97, -1] }), x(stand, { p: [88, 106], l: 74, a: [102, 104, -1] })] },
    zancada: { db: "e", fo: ["gl", "qu"], k: [x(stand, { a: [2, 6] }), x(stand, { p: [112, 132], l: 6, a: [2, 6], u: [72, 163, 1], v: [138, 171, 1], t: 22 })] },
    split: { db: "e", tj: "P", fo: ["gl", "qu"], k: [x(stand, { p: [108, 109], l: 5, a: [2, 6], u: [74, 163, .6], v: [138, 171, 1], t: 22 }), x(stand, { p: [110, 133], l: 8, a: [2, 6], u: [74, 163, 1], v: [138, 171, 1], t: 22 })], tl: [[1, 1.8, .5], [0, 1, .2]] },
    lateral: { F: 1, fo: ["gl", "ad"], k: [{ p: [106, 102], l: 0, a: [112, 78, 1], u: [120, 171, .4] }, { p: [136, 133], l: 0, a: [142, 104, 1], b: [130, 104, -1], u: [154, 171, 1], v: [76, 171, -.1] }] },
    almeja: { F: 1, bl: .72, fo: ["gl"], k: [x(side, { u: [178, 163, -.3], v: [179, 171, -.05] }), x(side, { u: [178, 163, .95], v: [179, 171, -.05] })], tl: [[1, 1, .7], [0, 1.5, .3]] },
    abduccion: { F: 1, fo: ["gl"], k: [x(side, { u: [90, 0], v: [89, 0] }), x(side, { u: [126, 0], v: [89, 0] })], tl: [[1, 1, .6], [0, 1.7, .2]] },
    caminalateral: { F: 1, bl: .8, fo: ["gl"], k: [{ p: [104, 116], l: 0, a: [109, 90, 1], u: [120, 171, 1], v: [88, 171, -1] }, { p: [114, 117], l: 0, a: [119, 91, 1], b: [109, 91, -1], u: [150, 171, .9], v: [88, 171, -.9] }, { p: [134, 116], l: 0, a: [139, 90, 1], u: [150, 171, 1], v: [118, 171, -1] }], tl: [[1, .5, .15], [2, .5, .35], [1, .5, .15], [0, .5, .35]] },
    patada: { bl: .72, fo: ["gl"], k: [x(quad, {}), x(quad, { u: [-98, 82], t: -92, v: [0, 90], w: -90 })], tl: [[1, .9, .7], [0, 1.5, .2]] },
    pantorrilla: { db: "e", fo: ["ca"], k: [x(stand, { a: [2, 6] }), x(stand, { p: [109, 91], a: [2, 6], u: [111, 162, 1], t: 42 })], tl: [[1, .7, .7], [0, 1.6, .2]] },
    pared: { wl: [56, 1], fo: ["qu"], k: [{ p: [70, 136], l: 0, a: [92, 129, -1], u: [106, 171, 1], t: 90 }, { p: [70, 137], l: 0, a: [92, 130, -1], u: [106, 171, 1], t: 90 }], tl: HOLD },
    /* brazos, espalda, postura */
    flexionrod: { fo: ["ch", "tr"], k: [{ p: [99.6, 149.5], l: 55, a: [140, 172, -1], u: [-55, 60], t: -90 }, { p: [104.5, 163], l: 81, a: [140, 172, -1], u: [-80, 60], t: -110 }], tl: [[1, 1.7, .2], [0, 1, .3]] },
    flexion: { fo: ["ch", "tr"], k: [plank, x(plank, { p: [116, 157.5], l: 86, u: [44, 163, .2] })], tl: [[1, 1.7, .2], [0, 1, .3]] },
    pica: { fo: ["sh", "tr"], k: [{ p: [100, 106], l: 134, a: [169, 172, -1], u: [62, 167, .3], t: 40 }, { p: [104, 113], l: 128, a: [169, 172, -1], u: [62, 167, .3], t: 40 }], tl: [[1, 1.6, .2], [0, 1, .3]] },
    remo: { bf: 1, fo: ["la", "bi"], k: [{ p: [84, 166], l: 9, a: [136, 134, -.2], u: [150, 169, 1], t: 165 }, { p: [84, 166], l: -3, a: [97, 138, -1], u: [150, 169, 1], t: 165 }], tl: [[1, .9, .8], [0, 1.6, .2]] },
    remoinc: { db: "p", fo: ["la", "bi"], k: [x(stand, { p: [88, 108], l: 62, a: [4, 2] }), x(stand, { p: [88, 108], l: 62, a: [-72, 84] })], tl: [[1, .9, .7], [0, 1.6, .2]] },
    abrir: { F: 1, bh: 1, fo: ["re"], k: [{ p: [120, 101], l: 0, a: [133, 66, .55], u: [131, 171, .2] }, { p: [120, 101], l: 0, a: [180, 61, .2], u: [131, 171, .2] }], tl: [[1, .9, .8], [0, 1.6, .2]] },
    presshombro: { F: 1, db: "h", fo: ["sh", "tr"], k: [{ p: [120, 102], l: 0, a: [153, 42, -1], u: [131, 171, .3] }, { p: [120, 102], l: 0, a: [139, 12, -1], u: [131, 171, .3] }], tl: [[1, 1, .3], [0, 1.7, .2]] },
    elevacion: { F: 1, db: "e", fo: ["sh"], k: [{ p: [120, 101], l: 0, a: [10, 6], u: [131, 171, .2] }, { p: [120, 101], l: 0, a: [88, 8], u: [131, 171, .2] }], tl: [[1, .9, .4], [0, 1.9, .1]] },
    curl: { db: "e", fo: ["bi"], k: [x(stand, { a: [2, 8] }), x(stand, { a: [8, 132] })], tl: [[1, .9, .4], [0, 1.9, .1]] },
    patadatri: { db: "p", fo: ["tr"], k: [x(stand, { p: [88, 108], l: 62, a: [-68, 66] }), x(stand, { p: [88, 108], l: 62, a: [-72, 2] })], tl: [[1, .8, .7], [0, 1.6, .1]] },
    tricepsarriba: { db: "e", fo: ["tr"], k: [x(stand, { p: [108, 102], a: [172, 118] }), x(stand, { p: [108, 102], a: [176, 6] })], tl: [[1, .9, .3], [0, 1.8, .1]] },
    superman: { fo: ["la", "gl"], k: [{ p: [106, 165], l: 89, a: [88, 0], u: [-89, 0], t: -90 }, { p: [106, 165], l: 78, c: -9, a: [104, 0], u: [-99, 0], t: -96 }], tl: [[1, .9, 1], [0, 1.4, .3]] },
    angel: { F: 1, wb: 1, fo: ["re", "sh"], k: [{ p: [120, 101], l: 0, a: [70, 100], u: [131, 171, .2] }, { p: [120, 101], l: 0, a: [146, 28], u: [131, 171, .2] }], tl: [[1, 1.8, .3], [0, 1.8, .4]] },
    pajaroperro: { fo: ["ab", "gl", "la"], k: [x(quad, {}), x(quad, { a: [98, 0], b: [0, 0], u: [0, 90], v: [-92, 0], w: -80 })], tl: [[1, 1.1, 1.2], [0, 1.3, .3]] },
    menton: { vb: [72, 8, 92, 73], ar: 0, fo: ["ne"], k: [x(stand, { hx: 7, h: -6 }), x(stand, { hx: -1.5, h: 3 })], tl: [[1, .9, 1.4], [0, .9, .4]] },
    rotacion: { fo: ["re"], k: [x(quad, { a: [158, 111, -1], b: [0, 0] }), x(quad, { a: [158, 111, 1], b: [0, 0], l: 73 })], tl: [[1, 1.3, .7], [0, 1.3, .2]] },
    /* abdomen y cardio */
    bicho: { fo: ["ab"], k: [x(sup, { a: [180, 0], b: [180, 0], u: [180, 90], v: [180, 90], t: 175 }), x(sup, { a: [250, 0], b: [180, 0], u: [180, 90], v: [101, 0], t: 175, w: 160 }), x(sup, { a: [180, 0], b: [250, 0], u: [101, 0], v: [180, 90], t: 160, w: 175 })], tl: [[1, 1.4, .4], [0, 1.1, .1], [2, 1.4, .4], [0, 1.1, .1]] },
    plancha: { fo: ["ab"], k: [{ p: [117.6, 150.5], l: 81, a: [183, 171, -1], u: [46, 162, .2], t: 22 }, { p: [117.6, 149], l: 81.5, a: [183, 171, -1], u: [46, 162, .2], t: 22 }], tl: HOLD },
    planchalat: { F: 1, fo: ["ob"], k: [{ p: [128, 151], l: -72, a: [180, 0], b: [2, -88], u: [75, 0], v: [77, 0] }, { p: [128, 148.5], l: -70, a: [180, 0], b: [2, -88], u: [73, 0], v: [75, 0] }], tl: HOLD },
    bajarpiernas: { fo: ["ab"], k: [x(sup, { u: [174, 6], t: 200 }), x(sup, { u: [112, 4], t: 150 })], tl: [[1, 2.2, .3], [0, 1.2, .2]] },
    bicicleta: { fo: ["ab", "ob"], k: [{ p: [124, 165], l: -66, c: 5, a: [72, 128, 1], b: [66, 128, .4], u: [168, 112], v: [103, 4], t: 150 }, { p: [124, 165], l: -68, c: 5, a: [66, 130, .4], b: [72, 128, 1], u: [103, 4], v: [168, 112], t: 150 }], tl: [[1, .75, .15], [0, .75, .15]] },
    escalador: { fo: ["ab"], k: [x(plank, { u: [104, 158, 1], v: [50, 160, .2], w: 22 }), x(plank, { u: [46, 161, .2], v: [108, 157, 1], w: 22 })], tl: [[1, .34, .06], [0, .34, .06]] },
    hueco: { fo: ["ab"], k: [{ p: [120, 164], l: -76, c: 6, a: [259, 0], u: [100, 0], t: 110 }, { p: [120, 164], l: -73, c: 6, a: [257, 0], u: [102, 0], t: 112 }], tl: HOLD },
    toquehombro: { fo: ["ab", "sh"], k: [x(plank, { b: [163, 170, -1] }), x(plank, { a: [168, 134, -1], b: [163, 170, -1] }), x(plank, { b: [172, 132, -1] })], tl: [[1, .5, .35], [0, .5, .1], [2, .5, .35], [0, .5, .1]] },
    encoger: { fo: ["ab"], k: [x(sup, { n: [72, 165], u: [172, 96], t: 160 }), x(sup, { n: [72, 165], l: -109, c: 8, h: 34, u: [212, 100], t: 200 })], tl: [[1, .9, .3], [0, 1.7, .1]] },
    cuerda: { F: 1, rope: 1, nm: 1, sh: 1, ar: 0, fo: ["ca"], k: [{ p: [120, 103], l: 0, a: [152, 92, .8], u: [127, 171, .4] }, { p: [120, 94], l: 0, a: [152, 86, .8], u: [127, 162, .2], t: 8, w: -8 }], tl: [[1, .25, 0], [0, .25, 0]] },
    cuerdaalt: { F: 1, rope: 1, nm: 1, sh: 1, ar: 0, fo: ["ca"], k: [{ p: [120, 100], l: 0, a: [152, 90, .8], u: [127, 169, .3], v: [111, 156, -1] }, { p: [120, 100], l: 0, a: [152, 90, .8], u: [129, 156, 1], v: [113, 169, -.3] }], tl: [[1, .25, 0], [0, .25, 0]] },
    saltitos: { F: 1, nm: 1, sh: 1, fo: ["ca"], k: [{ p: [120, 103], l: 0, a: [139, 101, 1], u: [128, 171, .5] }, { p: [120, 94], l: 0, a: [139, 92, 1], u: [128, 162, .2], t: 8, w: -8 }], tl: [[1, .25, 0], [0, .25, .04]] },
    pasoabierto: { F: 1, nm: 1, sh: 1, fo: ["sh", "ca"], k: [{ p: [120, 102], l: 0, a: [12, 8], b: [-12, -8], u: [128, 171, .4], v: [112, 171, -.4] }, { p: [128, 106], l: 0, a: [150, 12], b: [-150, -12], u: [160, 171, .5], v: [112, 171, -.3] }, { p: [112, 106], l: 0, a: [150, 12], b: [-150, -12], u: [128, 171, .3], v: [80, 171, -.5] }], tl: [[1, .42, .06], [0, .42, .04], [2, .42, .06], [0, .42, .04]] },
    marcha: { nm: 1, sh: 1, fo: ["qu"], ar: 0, T: 1.1, fn: (t) => { const s = Math.sin(t * 2 * Math.PI), up = (z) => Math.max(0, z); return { p: [110, 100], l: 3, a: [-34 * s, 62], b: [34 * s, 62], u: [4 + 74 * up(s), 6 + 82 * up(s)], v: [4 + 74 * up(-s), 6 + 82 * up(-s)], fix: 1 }; } },
    /* cuerpo completo */
    thruster: { db: "e", fo: ["gl", "qu", "sh"], k: [x(stand, { p: [87, 136], l: 34, a: [52, 128] }), x(stand, { a: [172, 4] })], tl: [[1, 1, .3], [0, 1.6, .2]] },
    oruga: { fo: ["ab", "ha", "sh"], k: [{ p: [68, 100], l: 2, a: [78, 100, -1], u: [70, 171, .6], t: 90 }, { p: [62, 105], l: 140, a: [106, 172, -.6], u: [70, 171, .6], t: 90 }, { p: [135.7, 137.3], l: 71, a: [180, 172, -1], u: [68, 161, .2], t: 30 }], tl: [[1, 1.2, .1], [2, 1.4, .6], [1, 1.4, .1], [0, 1.2, .4]] },
    zancadagiro: { fo: ["re", "gl"], k: [{ p: [102, 139], l: 62, a: [6, 0], b: [150, 170, .1], u: [32, 160, .1], v: [140, 171, 1], t: 24 }, { p: [102, 139], l: 60, h: -14, a: [182, 0], b: [150, 170, .1], u: [32, 160, .1], v: [140, 171, 1], t: 24 }], tl: [[1, 1.4, .7], [0, 1.4, .2]] },
    circulos: { nm: 1, ar: 0, fo: ["sh"], T: 3, fn: (t) => ({ p: [110, 100], l: 1, a: [360 * t, 4], b: [360 * t + 14, 4], u: [2, 4], v: [2, 4], fix: 1 }) },
    tobillo: { wl: [176, -1], fo: ["ca"], k: [{ p: [98, 138], l: 4, a: [132, 122, -1], u: [130, 171, 1], v: [-10, 80], t: 90, w: -90 }, { p: [108, 141], l: 9, a: [142, 126, -1], u: [130, 171, 1], v: [-26, 64], t: 90, w: -90 }], tl: [[1, 1.3, .7], [0, 1.2, .2]] },
    escapula: { ar: 0, fo: ["re", "ab"], k: [x(plank, { c: -5, p: [113.7, 140] }), x(plank, { c: 7, p: [113.7, 137] })], tl: [[1, 1, .5], [0, 1.1, .4]] },
    /* flexibilidad */
    gatovaca: { fo: ["la"], ar: 0, k: [x(quad, { c: 15, h: 42, a: [140, 172, -.2] }), x(quad, { c: -11, h: -26, a: [140, 172, -.2], p: [95, 136] })], tl: [[1, 1.9, .5], [0, 1.9, .5]] },
    nino: { fo: ["la"], ar: 0, k: [{ p: [82, 152], l: 95, c: 8, h: 0, a: [76, 0], u: [77, 171, 1], t: -90 }, { p: [80, 153], l: 96, c: 9, h: 0, a: [77, 0], u: [76, 171, 1], t: -90 }], tl: HOLD },
    perroabajo: { fo: ["ha", "ca", "la"], ar: 0, k: [{ p: [100, 106], l: 134, a: [169, 172, -.2], u: [60, 171, .1], v: [66, 164, 1], t: 90, w: 45 }, { p: [100, 106], l: 134, a: [169, 172, -.2], u: [60, 164, 1], v: [66, 171, .1], t: 45, w: 90 }], tl: [[1, .9, .6], [0, .9, .6]] },
    zancadabaja: { bk: [122, 154, 14, 22], fo: ["ho"], ar: 0, k: [{ p: [104, 137], l: 20, a: [129, 151, -1], u: [-32, 58], v: [148, 171, 1], t: -90 }, { p: [114, 143], l: 12, a: [129, 151, -1], u: [-46, 44], v: [148, 171, 1], t: -90 }], tl: [[1, 2, 1.4], [0, 2, .3]] },
    mediosplit: { bk: [132, 154, 14, 22], fo: ["ha"], ar: 0, k: [{ p: [90, 137], l: 48, a: [139, 151, -1], u: [0, 90], v: [157, 169, .1], t: -90, w: 150 }, { p: [86, 137], l: 68, c: 4, a: [139, 151, -1], u: [4, 94], v: [157, 169, .1], t: -90, w: 150 }], tl: [[1, 2, 1.4], [0, 2, .3]] },
    figura4: { fo: ["gl"], ar: 0, k: [x(sup, { a: [114, 145, 1], v: [168, 86], u: [127, 137, -.75], t: 60 }), x(sup, { a: [110, 144, 1], v: [180, 92], u: [121, 136, -.75], t: 60 })], tl: [[1, 2, 1.4], [0, 2, .3]] },
    mariposa: { F: 1, fo: ["ad"], ar: 0, k: [{ p: [120, 158], l: 0, a: [123, 164, .9], u: [123, 170, .97] }, { p: [120, 159], l: 0, a: [123, 166, .9], u: [123, 172, 1] }], tl: HOLD },
    pinza: { bf: 1, fo: ["ha"], ar: 0, k: [{ p: [78, 166], l: 8, a: [118, 143, -.4], u: [149, 169, .1], t: 172 }, { p: [78, 166], l: 50, c: 7, a: [136, 152, -.6], u: [149, 169, .1], t: 172 }], tl: [[1, 2, 1.4], [0, 2, .3]] },
    cobra: { fo: ["ab", "ch"], ar: 0, k: [{ p: [102, 165], l: 83, a: [146, 172, -1], u: [-89, 0], t: -90 }, { p: [102, 165], l: 50, c: -12, h: -10, a: [146, 172, -1], u: [-89, 0], t: -90 }], tl: [[1, 1.8, 1.2], [0, 1.8, .3]] },
    pechobloque: { bk: [76, 163, 22, 12], fo: ["ch"], ar: 0, k: [{ n: [72, 156], l: -100, c: -8, h: 2, a: [236, 14], u: [160, 171, 1], t: 90 }, { n: [72, 155], l: -101, c: -10, h: 0, a: [242, 14], u: [160, 171, 1], t: 90 }], tl: HOLD },
    cuadriceps: { wl: [168, -1], fo: ["qu"], ar: 0, k: [x(stand, { a: [93, 101, -.8], b: [90, 14], u: [-2, 146], v: [111, 171, .3], t: -120 }), x(stand, { a: [90, 100, -.8], b: [90, 14], u: [-7, 146], v: [111, 171, .3], t: -120 })], tl: HOLD },
    isquio: { bf: 2, fo: ["ha"], ar: 0, k: [x(sup, { a: [112, 140, 1], u: [146, 2], v: [90, 0], t: 235, w: 165 }), x(sup, { a: [106, 132, 1], u: [170, 2], v: [90, 0], t: 260, w: 165 })], tl: [[1, 2, 1.4], [0, 2, .3]] },
    inclinacion: { F: 1, fo: ["ob"], ar: 0, k: [{ p: [120, 101], l: 0, a: [176, 4], b: [101, 99, -1], u: [131, 171, .2] }, { p: [122, 101], l: -23, a: [212, 16], b: [103, 99, -1], u: [131, 171, .2] }], tl: [[1, 1.8, 1.2], [0, 1.6, .3]] },
    rodillaspecho: { fo: ["la", "gl"], ar: 0, k: [x(sup, { p: [120, 164], n: undefined, a: [118, 134, 1], u: [205, 132], t: 160 }), x(sup, { p: [118, 162], n: undefined, l: -92, c: 4, a: [112, 134, 1], u: [214, 136], t: 170 })], tl: [[1, 1.6, .5], [0, 1.6, .2]] },
    respira: { fo: ["ab"], ar: 0, k: [x(sup, { a: [106, 150, 1], u: [162, 171, 1] }), x(sup, { a: [106, 147, 1], u: [162, 171, 1], bl: 1 })], tl: [[1, 4, .2], [0, 6, .2]] },
    /* con la perra */
    paseo: walk(1.15, 24, 34, 18, 4), paseorapido: walk(.82, 30, 48, 34, 7), trote: walk(.62, 38, 84, 40, 9, 1), olfatea: walk(1.9, 15, 24, 9, 2)
  };
  /* errores típicos: solo lo que cambia en la pose final (o en todas con k0) */
  const BAD = {
    sentadilla: { fo: ["la"], k1: { p: [96, 142], l: 56, c: 11, h: -16, a: [70, 8], u: [110, 164, 1], t: 48 } }, sumo: { fo: ["ad"], k1: { p: [120, 130], a: [121, 135, .6], u: [149, 171, .12] } },
    puente: { fo: ["la"], k1: { l: -127, c: -11, h: 37 } }, puente1: { fo: ["la"], k1: { l: -108, c: -9, h: 18, u: [98, 0] } }, rumano: { fo: ["la"], k1: { p: [96, 103], l: 84, c: 17, h: 34, a: [-4, 2] } }, rumano1: { fo: ["la"], k1: { l: 74, c: 16, h: 26, a: [4, 0], u: [-62, 40] } },
    zancada: { fo: ["qu"], k1: { p: [126, 136], l: 24, u: [96, 163, 1], v: [132, 169, 1] } }, split: { fo: ["qu"], k1: { p: [122, 136], l: 26 } }, plancha: { fo: ["la"], k0: { p: [118, 163], l: 67, c: -7, h: -18, u: [46, 163, -.12] }, k1: { p: [118, 164], l: 66, c: -7, h: -18, u: [46, 163, -.12] } },
    planchalat: { fo: ["ob"], k0: { p: [130, 163], l: -61, u: [85, 0], v: [84, 0] }, k1: { p: [130, 164], l: -60, u: [85, 0], v: [84, 0] } }, flexionrod: { fo: ["la"], k1: { p: [90, 141], l: 107, h: -14, u: [-35, 80] } }, flexion: { fo: ["la"], k1: { p: [115, 166], l: 78, c: -8, h: -16, u: [44, 163, -.1] } },
    remo: { fo: ["ne"], k1: { l: -26, c: 9, h: 20, a: [92, 126, -1] } }, remoinc: { fo: ["la"], k0: { c: 16, h: 24 }, k1: { c: 16, h: 24, l: 44 } }, curl: { fo: ["la"], k1: { p: [116, 100], l: -13, c: -6, a: [42, 104] } }, elevacion: { fo: ["ne"], k1: { a: [122, 10] } }, patadatri: { fo: ["sh"], k1: { a: [-28, 6], l: 48 } }, presshombro: { fo: ["ne"], k1: { a: [166, 22, -1] } },
    bajarpiernas: { fo: ["la"], k1: { c: -11, u: [102, 4] } }, bicho: { fo: ["la"], k1: { c: -10 } }, patada: { fo: ["la"], k1: { c: -13, h: -24, u: [-124, 62], t: -120 } }, superman: { fo: ["ne"], k1: { h: -40 } }, pajaroperro: { fo: ["la"], k1: { c: -12, h: -22, v: [-120, 0], w: -110 } }, hueco: { fo: ["la"], k0: { c: -9, l: -80 }, k1: { c: -10, l: -79 } }, escalador: { fo: ["sh"], k0: { p: [106, 112], l: 93 }, k1: { p: [106, 112], l: 93 } },
    cuerda: { fo: ["qu"], k0: { a: [168, 78, .5] }, k1: { p: [120, 88], a: [168, 74, .5], u: [130, 149, 1] } }, pinza: { fo: ["la"], k1: { l: 38, c: 20, h: 34, a: [130, 150, -.4] } }, perroabajo: { fo: ["la"], k0: { p: [102, 112], c: 13 }, k1: { p: [102, 112], c: 13 } }, menton: { fo: ["ne"], k1: { hx: 5, h: 30 } }, thruster: { fo: ["la"], k0: { p: [96, 141], l: 52, c: 11, u: [110, 164, 1], t: 48 } }, pared: { fo: ["qu"], k0: { p: [70, 122], u: [92, 171, 1] }, k1: { p: [70, 123], u: [92, 171, 1] } }
  };
  Object.keys(BAD).forEach((id) => { const b = BAD[id], e = E[id]; E[id + "!"] = Object.assign({}, e, { bad: 1, fo: b.fo, ar: 0, k: e.k.map((f, i) => (i ? Object.assign({}, f, b.k1) : Object.assign({}, f, b.k0))) }); });
  function walk(T, th, kn, arm, lean, run) {
    return { out: 1, dog: 1, sh: 1, nm: 1, ar: 0, T: T, fo: ["qu", "ca"], spd: 60 / T, fn: (t) => {
      const w = t * 2 * Math.PI, leg = (o) => { const s = Math.sin(w + o), c = Math.cos(w + o); return [th * s + 4, 6 + kn * Math.max(0, c) * (run ? 1 : .95)]; };
      const s = Math.sin(w);
      return { p: [92, 100 + (run ? 0 : 0)], l: lean, a: [-arm * s + 6, run ? 80 : 16 + arm * .5], b: [28 + arm * .15 * s, run ? 66 : 34], u: leg(0), v: leg(Math.PI), fix: 1, up: run ? 5 * Math.abs(Math.sin(w * 1 + .9)) : 0 };
    } };
  }

  /* ---------- pose completa: rellena lo que falta por simetría ---------- */
  function fill(f, F) {
    const o = Object.assign({ l: 0, c: 0, h: 0, hx: 0, bl: 0, up: 0 }, f);
    if (!o.p) { const q = [Math.sin(o.l * D), -Math.cos(o.l * D)]; o.p = add(o.n, q, -LT); }
    delete o.n;
    const mir = (q) => (q.length === 2 ? [-q[0], -q[1]] : [2 * o.p[0] - q[0], q[1], -q[2]]);
    const far = (q) => (q.length === 2 ? q.slice() : [q[0] + 5, q[1] - 2, q[2]]);
    if (!o.b) o.b = F ? mir(o.a) : far(o.a);
    if (!o.v) o.v = F ? mir(o.u) : far(o.u);
    if (F) { if (o.t == null) o.t = 28; if (o.w == null) o.w = -28; }
    else if (o.w == null && o.t != null) o.w = o.t;
    return o;
  }
  const lerp = (a, b, t) => {
    const o = {};
    for (const k in a) o[k] = Array.isArray(a[k]) ? a[k].map((z, i) => z + (b[k][i] - z) * t) : typeof a[k] === "number" && typeof b[k] === "number" ? a[k] + (b[k] - a[k]) * t : a[k];
    return o;
  };
  function ik(root, q, l1, l2) {
    let d = [q[0] - root[0], q[1] - root[1]], L = Math.hypot(d[0], d[1]) || .01;
    const max = l1 + l2 - .3;
    if (L > max) { d = [d[0] / L * max, d[1] / L * max]; L = max; }
    const end = add(root, d), m = (l1 * l1 - l2 * l2 + L * L) / (2 * L), off = Math.sqrt(Math.max(0, l1 * l1 - m * m)) * q[2];
    return [add(add(root, d, m / L), [d[1] / L, -d[0] / L], off), end];
  }
  function limb(root, q, l1, l2, s) {
    if (q.length === 3) return ik(root, q, l1, l2);
    const m = add(root, dir(q[0]), l1);
    return [m, add(m, dir(q[0] + s * q[1]), l2)];
  }
  function solve(f, F) {
    const u = [Math.sin(f.l * D), -Math.cos(f.l * D)], r = [-u[1], u[0]];
    const J = { u: u, r: r, F: F, bl: f.bl };
    J.P = f.p; J.N = add(f.p, u, LT); J.C = add(mix(J.P, J.N, .5), r, -f.c * 1.6);
    const sp = (t) => { const a = mix(J.P, J.C, t), b = mix(J.C, J.N, t); return { p: mix(a, b, t), d: ang(a, b) }; };
    J.sp = sp;
    const s = sp(.9).p;
    J.S1 = F ? add(s, r, 12.5) : s; J.S2 = F ? add(s, r, -12.5) : add(s, [3, -1]);
    J.H1 = F ? add(J.P, r, 7) : J.P; J.H2 = F ? add(J.P, r, -7) : add(J.P, [3, -1]);
    [J.E1, J.W1] = limb(J.S1, f.a, UA, FA, 1); [J.E2, J.W2] = limb(J.S2, f.b, UA, FA, 1);
    [J.K1, J.A1] = limb(J.H1, f.u, TH, SH, -1); [J.K2, J.A2] = limb(J.H2, f.v, TH, SH, -1);
    const tn = sp(1).d + (F ? 0 : -f.h); // cabeza: h > 0 = barbilla al pecho
    J.hu = dir(tn); J.hf = [-J.hu[1], J.hu[0]];
    J.HD = add(add(J.N, J.hu, 17), J.hf, f.hx);
    J.t1 = f.t == null ? ang(J.K1, J.A1) + 90 : f.t; J.t2 = f.w == null ? ang(J.K2, J.A2) + 90 : f.w;
    if (f.fix) { const dy = 171 - Math.max(J.A1[1], J.A2[1]) - f.up; for (const k of ["P", "N", "C", "S1", "S2", "H1", "H2", "E1", "E2", "W1", "W2", "K1", "K2", "A1", "A2", "HD"]) J[k] = add(J[k], [0, dy]); }
    return J;
  }

  /* ---------- tiempo ---------- */
  const ease = (t) => (1 - Math.cos(Math.PI * t)) / 2;
  const cache = {};
  function meta(id) {
    if (cache[id]) return cache[id];
    const e = E[id], m = { e: e };
    if (e.fn) { m.T = e.T; m.at = (t) => fill(e.fn((t / e.T) % 1), e.F); return cache[id] = m; }
    const k = e.k.map((f) => fill(f, e.F)), tl = e.tl || [[1, 1.5, .4], [0, 1.1, .35]];
    m.T = tl.reduce((s, z) => s + z[1] + z[2], 0);
    m.at = (t) => {
      t = ((t % m.T) + m.T) % m.T; let from = tl[tl.length - 1][0];
      for (const z of tl) { if (t < z[1]) return lerp(k[from], k[z[0]], ease(t / z[1])); t -= z[1]; if (t < z[2]) return k[z[0]]; t -= z[2]; from = z[0]; }
      return k[from];
    };
    m.k = k; m.tl = tl;
    return cache[id] = m;
  }

  /* variante con otro ritmo: ecc = segundos de la bajada, hold = pausa en el punto más duro; first = la bajada va primero */
  function tempo(id, ecc, hold, first) {
    const e = E[id]; if (!e || e.fn || !e.tl && !e.k || (!ecc && !hold)) return id;
    const key = id + "~" + (ecc || 0) + "-" + (hold || 0);
    if (!E[key]) E[key] = Object.assign({}, e, { tl: (e.tl || [[1, 1.5, .4], [0, 1.1, .35]]).map((z) => [z[0], ecc && (first === 2 || (z[0] !== 0) === !!first) ? ecc : z[1], hold && z[0] !== 0 ? hold : z[2]]) });
    return key;
  }
  function phase(id, t) { // en qué parte de la repetición va
    const m = meta(id); if (!m.tl) return null; t = ((t % m.T) + m.T) % m.T;
    for (const z of m.tl) { if (t < z[1]) return { out: z[0] !== 0, hold: 0, f: t / z[1], len: z[1], left: z[1] - t }; t -= z[1]; if (t < z[2]) return { out: z[0] !== 0, hold: 1, f: t / z[2], len: z[2], left: z[2] - t }; t -= z[2]; }
    return { out: false, hold: 1, f: 1, len: 0, left: 0 };
  }

  /* ---------- dibujo ---------- */
  function cap(a, b, ra, rb) { // cápsula cónica
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (d < .6) return `M${P([a[0] - ra, a[1]])}a${ra} ${ra} 0 1 0 ${2 * ra} 0a${ra} ${ra} 0 1 0 ${-2 * ra} 0Z`;
    const th = Math.atan2(b[1] - a[1], b[0] - a[0]), k = Math.acos(Math.max(-1, Math.min(1, (ra - rb) / d)));
    const q = (c, r, w) => [c[0] + r * Math.cos(w), c[1] + r * Math.sin(w)];
    return `M${P(q(a, ra, th + k))}L${P(q(b, rb, th + k))}A${rb} ${rb} 0 0 0 ${P(q(b, rb, th - k))}L${P(q(a, ra, th - k))}A${ra} ${ra} 0 ${ra >= rb ? 1 : 0} 0 ${P(q(a, ra, th + k))}Z`;
  }
  const path = (d, c, e = "") => `<path d="${d}" fill="${c}"${e}/>`;
  const line = (d, c, w, e = "") => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${e}/>`;
  const dot = (p, r, c, e = "") => `<circle cx="${n1(p[0])}" cy="${n1(p[1])}" r="${r}" fill="${c}"${e}/>`;
  const V = (n) => `var(--f-${n})`;
  function smooth(pts) {
    let d = "M" + P(mix(pts[0], pts[pts.length - 1], .5));
    pts.forEach((p, i) => { d += "Q" + P(p) + " " + P(mix(p, pts[(i + 1) % pts.length], .5)); });
    return d + "Z";
  }
  const ip = (tab, t) => { for (let i = 1; i < tab.length; i++) if (t <= tab[i][0]) { const a = tab[i - 1], b = tab[i], q = (t - a[0]) / (b[0] - a[0]); return a[1] + (b[1] - a[1]) * q; } return tab[tab.length - 1][1]; };
  const WF = [[-.12, 9], [0, 12.6], [.14, 12], [.36, 8.8], [.52, 8.8], [.74, 11.4], [.9, 12.2], [1, 7]];
  const WB = [[-.12, 7], [0, 10.6], [.16, 9.6], [.38, 6.3], [.6, 6.8], [.8, 7.6], [1, 4.6]];
  const WA = [[-.12, 6], [0, 7.6], [.2, 7.4], [.42, 6.2], [.6, 7.4], [.74, 9.4], [.88, 7.6], [1, 3.8]];
  function strip(J, a, b, grow = 0) {
    const L = [], R = [], n = 7;
    for (let i = 0; i <= n; i++) {
      const t = a + (b - a) * i / n, s = J.sp(Math.max(0, Math.min(1, t))), v = dir(s.d), c = t < 0 ? add(s.p, v, t * LT) : s.p, f = [-v[1], v[0]];
      const belly = J.bl && !J.F ? 3 * J.bl * Math.exp(-Math.pow((t - .35) / .18, 2)) : 0;
      R.push(add(c, f, (J.F ? ip(WF, t) : ip(WA, t)) + belly + grow)); L.push(add(c, f, -(J.F ? ip(WF, t) : ip(WB, t)) - grow));
    }
    const pts = L.concat(R.reverse());
    return "M" + pts.map(P).join("L") + "Z";
  }
  /* tubo de dos tramos con perfil propio: silueta continua, sin quiebres. w = [t, delante, detrás] */
  const LG = [-.55, -.83]; // hacia la luz de la ventana
  const nrm = (a, b) => { const v = dir(ang(a, b)); return [v[1], -v[0]]; };
  function tube(a, b, c, w1, w2, col, shade, rj) {
    const n1_ = nrm(a, b), n2_ = nrm(b, c), v1 = dir(ang(a, b)), v2 = dir(ang(b, c)), L = [], R = [];
    const run = (p, q, n, w) => w.forEach((z) => { const m = mix(p, q, z[0]); L.push(add(m, n, z[1])); R.push(add(m, n, -z[2])); });
    const out = v2[0] * n1_[0] + v2[1] * n1_[1], bis = [n1_[0] + n2_[0], n1_[1] + n2_[1]], bl = Math.hypot(bis[0], bis[1]) || 1, wj = rj + 1.1;
    run(a, b, n1_, w1);
    if (Math.abs(out) > .25 && bl > .2) (out < 0 ? L : R).push(add(add(b, n1_, (out < 0 ? 1 : -1) * wj), v1, 1), add(b, bis, (out < 0 ? 1 : -1) * wj * 1.12 / bl), add(add(b, n2_, (out < 0 ? 1 : -1) * wj), v2, -1));
    run(b, c, n2_, w2);
    const e = w2[w2.length - 1], pts = [add(a, v1, -w1[0][1] * .75)].concat(L, [add(c, v2, e[1] * .8)], R.reverse());
    let s = path(smooth(pts), col) + (rj ? dot(b, rj, col) : "");
    if (shade) [[a, b, n1_, w1], [b, c, n2_, w2]].forEach((g) => {
      const d = g[2][0] * LG[0] + g[2][1] * LG[1], k = d < 0 ? 1 : -1, q = Math.min(1, Math.abs(d) * 1.15), i = k > 0 ? 1 : 2;
      if (q < .12) return;
      const o = g[3].map((z) => add(mix(g[0], g[1], z[0]), g[2], k * z[i] * .9)), f = g[3].map((z) => add(mix(g[0], g[1], z[0]), g[2], k * z[i] * (.9 - .72 * q)));
      s += path(smooth(o.concat(f.reverse())), shade, ` opacity="${n1(q * 10) / 10 * .9}"`);
    });
    return s;
  }
  const TH1 = [[.02, 8.6, 9.2], [.3, 9.2, 8.6], [.62, 7.8, 7.2], [.92, 6.2, 5.7]], TH2 = [[.08, 5.9, 5.7], [.32, 4.9, 7], [.62, 4.2, 5.4], [.96, 3.3, 3.5]];
  const FT1 = [[.02, 8.2, 8.2], [.3, 8.7, 8.4], [.62, 7.5, 7.3], [.92, 6, 6]], FT2 = [[.08, 5.8, 5.8], [.32, 5.9, 5.9], [.62, 4.8, 4.8], [.96, 3.4, 3.4]];
  function leg(H, K, A, toe, far, sh, F) {
    const c = far ? V("leg2") : V("leg"), v = dir(toe), L = F ? 7.5 : 12, tip = add(A, v, L), side = F ? 0 : 1;
    let s = "";
    if (!sh) s += path(cap(mix(K, A, .8), A, 3.5, 3.3), far ? V("sk2") : V("sk"));
    const foot = sh ? path(cap(add(A, v, -1), tip, 5, 3.4), far ? V("sho2") : V("sho")) + (F ? "" : line("M" + P(add(add(A, v, -4), [v[1] * -4.6, v[0] * 4.6])) + "L" + P(add(tip, [v[1] * -3, v[0] * 3])), V("sole"), 1.6))
      : path(cap(A, tip, 3.9, 2.5), far ? V("sk2") : V("sk")) + (far || F ? "" : path(cap(add(A, v, 1), add(tip, v, -1), 1.6, 1), V("sk3"), ' opacity=".5"'));
    s += foot + tube(H, K, sh ? A : mix(K, A, .9), F ? FT1 : TH1, F ? FT2 : TH2, c, far ? "" : V("leg3"), 5.8);
    if (!far) { const o = side ? 1.2 : 0, a = add(mix(H, K, .12), nrm(H, K), -o), b = add(K, nrm(H, K), -o * .4), d = add(mix(K, A, .82), nrm(K, A), -o); if (side) s += `<path d="M${P(a)}Q${P(mix(a, b, .5))} ${P(mix(a, b, .8))}Q${P(b)} ${P(mix(b, d, .2))}L${P(d)}" fill="none" stroke="${V("leg4")}" stroke-width="1.5" stroke-linecap="round" opacity=".75"/>`; }
    return s;
  }
  const AR1 = [[.0, 5.6, 5.6], [.35, 5.3, 5.2], [.7, 4.5, 4.5], [.95, 4.1, 4]], AR2 = [[.08, 4.2, 4.2], [.3, 4.4, 4.3], [.65, 3.5, 3.5], [1, 2.6, 2.6]];
  function arm(S, El, W, far) {
    const c = far ? V("sk2") : V("sk"), v = dir(ang(El, W)), n = nrm(El, W);
    return dot(S, 5.7, c) + path(cap(W, add(W, v, 4.6), 3.3, 2.7), c) + path(cap(add(W, n, 1.6), add(add(W, v, 3), n, 4), 1.7, 1.3), c) + tube(S, El, W, AR1, AR2, c, far ? "" : V("sk3"), 4);
  }
  function head(J, vel) {
    const c = J.HD, u = J.hu, f = J.hf, at = (a, b) => add(add(c, f, a), u, b);
    if (J.F) {
      const tail = at(0, 10), sw = vel[0] * -1.4, back = path(`M${P(at(-4, 11))}Q${P(add(at(15, 13), [sw, 0]))} ${P(add(at(16, -8), [sw * 1.6, 4]))}Q${P(at(9, 2))} ${P(at(4, 9))}Z`, V("hair2"));
      return { back: back + dot(at(0, 1), 11.4, V("hair")), front: path(cap(J.N, at(0, -4), 4.6, 4.4), V("sk2")) + path(cap(at(0, 0), at(0, -2.5), 9.3, 7.6), V("sk")) + path(`M${P(at(-9.8, -1))}Q${P(at(-10, 11.5))} ${P(at(0, 11.6))}Q${P(at(10, 11.5))} ${P(at(9.8, -1))}Q${P(at(7, 6))} ${P(at(1, 6.4))}Q${P(at(-6, 6))} ${P(at(-9.8, -1))}Z`, V("hair")) + dot(tail, 3, V("band")) + dot(at(-3.6, -.6), 1.1, V("ink")) + dot(at(3.6, -.6), 1.1, V("ink")) + dot(at(-5.6, -3.6), 1.7, V("cheek")) + dot(at(5.6, -3.6), 1.7, V("cheek")) + line(`M${P(at(-2.4, -4.6))}Q${P(at(0, -6.8))} ${P(at(2.4, -4.6))}`, V("ink"), 1.2) };
    }
    const an = at(-8.6, 6.4), sw = [vel[0] * -1.7, vel[1] * -1.7], g = [0, 17], e = add(add(add(an, f, -7), g), sw), m = add(add(an, f, -11), sw, .4);
    e[1] = Math.min(e[1], 171); m[1] = Math.min(m[1], 171);
    const tail = path(`M${P(at(-6, 9))}Q${P(add(m, [-1, -3]))} ${P(e)}Q${P(add(m, f, 7))} ${P(at(-8, 3))}Z`, V("hair2"));
    return { back: tail, front: path(cap(J.N, at(-1, -5), 4.7, 4.3), V("sk")) + dot(at(-.6, .8), 11, V("hair")) + path(cap(at(2.2, -.4), at(3, -4), 8.2, 6), V("sk")) + dot(at(10.4, -1.6), 1.7, V("sk")) + path(`M${P(at(-9, 4))}Q${P(at(-3, 12.6))} ${P(at(6, 10))}Q${P(at(10.6, 7.6))} ${P(at(10.2, 2.6))}Q${P(at(5, 5.6))} ${P(at(-1.4, 3.6))}Q${P(at(-2.6, 0))} ${P(at(-4.6, -3))}Z`, V("hair")) + dot(at(-1.6, -1), 2.1, V("sk")) + dot(an, 2.9, V("band")) + dot(at(6.6, -.6), 1.15, V("ink")) + dot(at(4.6, -4), 1.8, V("cheek")) + line(`M${P(at(5.8, -6.2))}Q${P(at(7.8, -7.2))} ${P(at(8.6, -5.4))}`, V("ink"), 1.15) };
  }
  function bell(W, El, k) {
    const a = k === "e" ? null : k === "h" ? 90 : ang(El, W) + 90, c = add(W, dir(ang(El, W)), 2);
    if (a == null) return dot(c, 5.6, V("db")) + dot(c, 3.2, V("db2")) + dot(c, 1.3, V("db"));
    const v = dir(a), n = [-v[1], v[0]], b = (s) => { const q = add(c, v, s * 7.5), z = add(c, v, s * 11.5); return path(`M${P(add(q, n, 5))}L${P(add(z, n, 4.2))}L${P(add(z, n, -4.2))}L${P(add(q, n, -5))}Z`, V("db"), ` stroke="${V("db")}" stroke-width="1.4" stroke-linejoin="round"`); };
    return line(`M${P(add(c, v, -8))}L${P(add(c, v, 8))}`, V("db2"), 2.4) + b(1) + b(-1);
  }
  const band = (a, b, w = 3.4) => line(`M${P(a)}L${P(b)}`, V("band2"), w + 1.2) + line(`M${P(a)}L${P(b)}`, V("band"), w - .6);
  function legBand(J, f) {
    const c = (H, K) => mix(H, K, f), a = c(J.H1, J.K1), b = c(J.H2, J.K2), n = (H, K) => { const v = dir(ang(H, K)); return [-v[1], v[0]]; };
    if (J.F) {
      const va = n(J.H1, J.K1), vb = n(J.H2, J.K2), s = (a[0] - b[0]) * va[0] + (a[1] - b[1]) * va[1] > 0 ? 1 : -1, q = (b[0] - a[0]) * vb[0] + (b[1] - a[1]) * vb[1] > 0 ? 1 : -1;
      return band(add(a, va, 7 * s), add(b, vb, 7 * q), 5.4);
    }
    const va = n(J.H1, J.K1);
    return (Math.hypot(a[0] - b[0], a[1] - b[1]) > 9 ? band(a, b, 4.4) : "") + band(add(a, va, 7), add(a, va, -7), 5.4);
  }
  function rope(J, ph, back) {
    const c = Math.cos(ph), front = Math.sin(ph) > 0; // arriba, delante, abajo, detrás
    if (front === back) return "";
    const y = (J.W1[1] + J.W2[1]) / 2, k = c > 0 ? (y - 4) * 1.32 : (182 - y) * 1.33, h = -c * k, w = 26 - 10 * Math.abs(c);
    return line(`M${P(J.W2)}C${n1(J.W2[0] - w)} ${n1(y + h)} ${n1(J.W1[0] + w)} ${n1(y + h)} ${P(J.W1)}`, V("band"), 2.6);
  }
  function grips(J) { return [[J.E1, J.W1], [J.E2, J.W2]].map((z) => { const v = dir(ang(z[0], z[1])); return line(`M${P(add(z[1], v, -2))}L${P(add(z[1], v, 8))}`, V("db"), 4.4); }).join(""); }
  function dogDraw(x0, y, ph, amp, spd, mood) {
    const hip = [x0, y - 27], ch = [x0 + 31, y - 28], bob = Math.sin(ph * 2) * amp * .05, H = mood === "nose" ? [x0 + 49, y - 17 + bob * 2] : [x0 + 44, y - 45 + bob], c = V("dog"), c2 = V("dog2");
    const lg = (o, r, f, s) => { const a = Math.sin(ph + o) * amp, k = Math.max(0, Math.cos(ph + o)) * amp * (f ? 1.3 : 1); const kn = add(r, dir(a * (f ? 1 : .9) + (f ? 0 : 12)), 12), ft = add(kn, dir(a - k * (f ? 1 : -.2) - (f ? 0 : 14)), 11.5); return path(cap(r, kn, f ? 4.4 : 6, 3), s) + path(cap(kn, ft, 2.9, 2.2), s) + path(cap(ft, add(ft, [3.4, 0]), 2.4, 1.9), s); };
    const wag = Math.sin(ph * 2.3) * 16, tb = add(hip, [-7, -4]), te = add(tb, dir(-140 + wag), 17), tm = add(tb, dir(-105 + wag * .4), 11);
    const sn = mood === "nose" ? [6, 9] : [11, 3.4], tip = add(H, sn);
    return lg(2.2, add(hip, [3, 2]), 0, c2) + lg(3.9, add(ch, [1, 2]), 1, c2)
      + line(`M${P(tb)}Q${P(tm)} ${P(te)}`, c, 4.6) + path(cap(hip, ch, 8.6, 9.8), c) + path(cap(add(ch, [2, 4]), add(hip, [6, 5]), 5.4, 3), V("dog3"))
      + path(cap(add(ch, [2, -3]), add(H, [-3, 3]), 8, 6), c) + lg(-.6, add(hip, [-1, 2]), 0, c) + lg(.9, add(ch, [-3, 3]), 1, c)
      + dot(H, 7.6, c) + path(cap(add(H, [2, 1.6]), tip, 5, 3.2), c) + path(cap(add(H, [5, 4]), add(tip, [-1, 2]), 2.6, 1.6), V("dog3")) + dot(add(tip, [2.2, -1.4]), 1.9, V("ink"))
      + path(cap(add(H, [-3.6, -4]), add(H, [-7 - spd * 2, 6 - spd * 3]), 3.6, 4), c2) + dot(add(H, [2.8, -1.6]), 1.25, V("ink"))
      + line(`M${P(add(ch, [4.4, -13]))}L${P(add(ch, [11.6, -6]))}`, V("band"), 3.2) + dot(add(ch, [12, -5]), 1.9, "#ffd23e");
  }
  /* músculos: elipse alineada con el hueso [centro, largo, ancho, inicio, fin del hueso] */
  const bone = (a, b, t, off, l, w) => [add(mix(a, b, t), nrm(a, b), off), l, w, a, b];
  const tor = (J, t, off, l, w) => { const z = J.sp(t), v = dir(z.d), f = [-v[1], v[0]]; return [add(z.p, f, off), l, w, z.p, add(z.p, v, 5)]; };
  const FO = {
    gl: (J) => (J.F ? bone(J.H1, J.K1, .1, 3, 13, 8) : bone(J.H1, J.K1, .06, -4.5, 12.5, 9.5)), qu: (J) => bone(J.H1, J.K1, .5, J.F ? 0 : 3, 16, 7), ha: (J) => bone(J.H1, J.K1, .55, -3.6, 15, 6),
    ca: (J) => bone(J.K1, J.A1, .3, J.F ? 0 : -2.6, 11, 5), ad: (J) => bone(J.H1, J.K1, .38, -3.5, 14, 5.5), ho: (J) => bone(J.P, J.K1, .1, 5, 12, 6),
    ab: (J) => tor(J, .42, J.F ? 0 : 3.6, 13, J.F ? 7.5 : 5), ob: (J) => tor(J, .42, J.F ? 6 : 0, 13, 5), ch: (J) => tor(J, .76, 5, 9, 6.5), la: (J) => tor(J, .62, -4, 14, 5.5), re: (J) => (J.F ? [J.S1, 9, 7, J.N, J.S1] : tor(J, .84, -4.5, 9, 5.5)),
    sh: (J) => bone(J.S1, J.E1, .06, 0, 9, 7), bi: (J) => bone(J.S1, J.E1, .55, 1.8, 11, 4.6), tr: (J) => bone(J.S1, J.E1, .55, -1.8, 11, 4.6), ne: (J) => [add(J.N, J.hu, 4), 9, 6, J.N, J.HD]
  };

  function draw(id, t, o) {
    const m = meta(id), e = m.e, F = !!e.F, f = m.at(t), J = solve(f, F), K = solve(m.at(t - .11), F);
    const vel = [(J.HD[0] - K.HD[0]) * .9, (J.HD[1] - K.HD[1]) * .9].map((z) => Math.max(-9, Math.min(9, z)));
    const H = head(J, vel), sh = e.sh, xs = [J.A1, J.A2, J.W1, J.W2, J.P, J.K1, J.K2, J.HD].filter((p, i, l) => p[1] > 145 || !l.some((q) => q[1] > 145)).map((p) => p[0]), lo = Math.min(...xs) - 9, hi = Math.max(...xs) + 11;
    const lift = Math.max(0, 171 - Math.max(J.A1[1], J.A2[1])) * (e.nm ? 1 : 0);
    let s = `<ellipse cx="${n1((lo + hi) / 2)}" cy="177" rx="${n1(Math.max(12, (hi - lo) / 2 - lift))}" ry="${n1(Math.max(1, 3.6 - lift * .12))}" fill="${V("shade")}"/>`;
    const ph = t * 2 * Math.PI / (m.T || 1);
    if (e.dog) { const run = id === "trote", nose = id === "olfatea"; s += dogDraw(146, 175, ph * (run ? 1 : 1.5), run ? 40 : nose ? 13 : 24, run ? 1 : 0, nose ? "nose" : ""); }
    if (o.trail) s += trail(id, m, F);
    if (e.bk) s += `<rect x="${e.bk[0]}" y="${e.bk[1]}" width="${e.bk[2]}" height="${e.bk[3]}" rx="2.5" fill="${V("blk")}"/><rect x="${e.bk[0]}" y="${e.bk[1]}" width="${e.bk[2]}" height="3.6" rx="1.8" fill="${V("blk2")}"/>`;
    if (e.rope) s += rope(J, ph + Math.PI * .5 + (id === "cuerda" ? Math.PI / 2 : 0), true);
    s += H.back;
    if (F) {
      s += leg(J.H2, J.K2, J.A2, J.t2, 0, sh, 1) + leg(J.H1, J.K1, J.A1, J.t1, 0, sh, 1);
      if (e.bl) s += legBand(J, e.bl);
      s += torso(J) + glow(e, J, t, m);
      s += arm(J.S2, J.E2, J.W2, 0) + H.front + arm(J.S1, J.E1, J.W1, 0);
    } else {
      s += arm(J.S2, J.E2, J.W2, 1); if (e.db) s += bell(J.W2, J.E2, e.db);
      s += leg(J.H2, J.K2, J.A2, J.t2, 1, sh, 0);
      if (e.bf === 1) { const q = add(J.A2, dir(J.t2), 6); s += band(q, J.W2, 2.6); }
      s += torso(J) + leg(J.H1, J.K1, J.A1, J.t1, 0, sh, 0) + dot(add(J.P, J.r, -2.6), 9.2, V("leg"));
      if (e.bl) s += legBand(J, e.bl);
      s += glow(e, J, t, m) + H.front;
      if (e.bf) { const q = add(J.A1, dir(J.t1), 6); s += band(q, J.W1, 3); }
      s += arm(J.S1, J.E1, J.W1, 0);
    }
    s += glow(e, J, t, m, 1);
    if (e.db) s += bell(J.W1, J.E1, e.db) + (F ? bell(J.W2, J.E2, e.db) : "");
    if (e.db1) { const c = add(mix(J.W1, J.W2, .5), [0, 4]); s += `<rect x="${n1(c[0] - 6)}" y="${n1(c[1] - 6)}" width="12" height="5" rx="1.6" fill="${V("db")}"/><rect x="${n1(c[0] - 1.6)}" y="${n1(c[1] - 2)}" width="3.2" height="10" fill="${V("db2")}"/><rect x="${n1(c[0] - 6)}" y="${n1(c[1] + 7)}" width="12" height="5" rx="1.6" fill="${V("db")}"/>`; }
    if (e.bh) s += band(add(J.W1, [2, 0]), add(J.W2, [-2, 0]), 4);
    if (e.rope) s += grips(J) + rope(J, ph + Math.PI * .5 + (id === "cuerda" ? Math.PI / 2 : 0), false);
    if (e.dog) { const c = [146 + 31 + 11, 175 - 28 - 9], w = J.W2; s += line(`M${P(w)}Q${n1((w[0] + c[0]) / 2)} ${n1(Math.max(w[1], c[1]) + 8)} ${P(c)}`, V("band"), 1.9); }
    return s;
  }
  function torso(J) {
    const d = -(J.r[0] * LG[0] + J.r[1] * LG[1]), k = d > 0 ? 1 : -1, q = Math.min(1, Math.abs(d) * 1.1), E = [], I = [];
    for (let i = 0; i <= 8; i++) { const t = .02 + .9 * i / 8, z = J.sp(t), v = dir(z.d), f = [-v[1], v[0]], w = J.F ? ip(WF, t) : ip(k > 0 ? WA : WB, t); E.push(add(z.p, f, k * w * .94)); I.push(add(z.p, f, k * w * (.94 - .8 * q))); }
    return path(strip(J, -.08, 1), V("sk")) + path(strip(J, -.12, .33, .5), V("leg")) + path(strip(J, .27, .345, .9), V("leg4")) + path(strip(J, .54, J.F ? .86 : .95, .5), V("top")) + path(strip(J, .54, .6, .7), V("top2")) + (J.F ? straps(J) : "")
      + (q > .1 && !J.flat ? path("M" + E.concat(I.reverse()).map(P).join("L") + "Z", "#1c0420", ` opacity="${n1(q * 2) / 10}"`) : "");
  }
  const straps = (J) => { const q = (a, b) => add(J.sp(a).p, J.r, b); return line(`M${P(q(.84, 7))}L${P(q(.97, 6))}M${P(q(.84, -7))}L${P(q(.97, -6))}`, V("top"), 3.2); };
  const ARM = { sh: 1, bi: 1, tr: 1 };
  function glow(e, J, t, m, arms) {
    const k = .7 + .3 * Math.sin(t * 2 * Math.PI / Math.max(1.6, m.T)), up = J.F && Math.abs(J.r[0]) > .8, sym = up && e.k && !e.k[0].b && !e.k[0].v, J2 = up && !sym ? Object.assign({}, J, { S1: J.S2, E1: J.E2, W1: J.W2, H1: J.H2, K1: J.K2, A1: J.A2 }) : null;
    return (e.fo || []).filter((n) => !!ARM[n] === !!arms).map((n) => {
      const g = FO[n](J), one = (c, a) => `<ellipse cx="${n1(c[0])}" cy="${n1(c[1])}" rx="${g[1]}" ry="${g[2]}" transform="rotate(${n1(a)} ${n1(c[0])} ${n1(c[1])})" fill="url(#${e.bad ? "ec-bad" : "ec-hot"})" opacity="${n1(k * 10) / 10}"/>`;
      const a = Math.atan2(g[4][1] - g[3][1], g[4][0] - g[3][0]) / D, x = g[0][0] - J.P[0];
      const g2 = J2 && /^(sh|bi|tr|ca|qu|gl)$/.test(n) ? FO[n](J2) : null;
      return one(g[0], a) + (g2 ? one(g2[0], Math.atan2(g2[4][1] - g2[3][1], g2[4][0] - g2[3][0]) / D) : "") + (sym && n !== "ab" ? one([J.P[0] - x, g[0][1]], 180 - a) : "");
    }).join("");
  }
  /* estela: hacia dónde va el movimiento principal */
  const tc = {};
  function trail(id, m, F) {
    if (m.e.ar === 0 || !m.k || m.tl === HOLD) return "";
    if (tc[id] == null) {
      const a = solve(m.k[0], F), b = solve(m.k[1], F), js = ["W1", "A1", "A2", "K1", "P", "HD"], sc = (k) => Math.hypot(a[k][0] - b[k][0], a[k][1] - b[k][1]) * (k === "P" ? 1.15 : 1), k = m.e.tj || js.sort((p, q) => sc(q) - sc(p))[0];
      const pt = []; for (let i = 0; i <= 14; i++) pt.push(solve(lerp(m.k[0], m.k[1], i / 14), F)[k]);
      const z = pt[14], y = pt[12], v = dir(ang(y, z)), n = [-v[1], v[0]], tip = add(z, v, 9);
      tc[id] = line("M" + pt.map(P).join("L"), V("trail"), 5, ' opacity=".5"') + path(`M${P(add(add(z, n, 7), v, -1))}L${P(add(tip, v, 3))}L${P(add(add(z, n, -7), v, -1))}Z`, V("trail"));
    }
    return tc[id];
  }

  /* ---------- escena ---------- */
  function scene(id, rich) {
    const e = E[id];
    if (e.out) return `<rect class="s-sky" x="-400" y="-400" width="1040" height="700"/><circle class="s-sun" cx="196" cy="34" r="15"/><path class="s-hill" d="M-400 116Q-300 84 -200 112T0 120Q50 86 110 112T240 98T440 110T640 96V190H-400Z"/><g class="s-trees"><g class="mv">${[-480, -390, -300, -240, -150, -60, 0, 90, 180, 240, 330, 420, 480, 570, 660].map((v, i) => `<path class="s-tr${i % 3 === 1 ? 2 : 1}" d="M${v + 18} 156v-34" stroke-width="5" fill="none"/><ellipse class="s-lf${i % 3 === 1 ? 2 : 1}" cx="${v + 18}" cy="${i % 3 === 1 ? 100 : 106}" rx="${i % 3 === 1 ? 17 : 21}" ry="${i % 3 === 1 ? 26 : 20}"/>`).join("")}</g></g><rect class="s-grass" x="-400" y="152" width="1040" height="140"/><rect class="s-path" x="-400" y="166" width="1040" height="17"/>`;
    let s = `<rect class="s-wall" x="-400" y="-400" width="1040" height="700"/>`;
    if (rich) s += `<g class="s-win"><rect class="s-frame" x="14" y="14" width="58" height="72" rx="6"/><rect class="s-glass" x="19" y="19" width="48" height="62" rx="3"/><circle class="s-sun" cx="51" cy="37" r="9"/><circle class="s-moon" cx="47" cy="34" r="8.4"/><path class="s-roof" d="M19 81V64l12-9 11 9v-5h12v9l13-6v19Z"/><path class="s-frame2" d="M43 19v62M19 50h48"/></g><g><path class="s-pl1" d="M216 146C214 118 200 104 190 100C192 122 204 136 214 148Z"/><path class="s-pl2" d="M217 146C215 112 218 92 226 82C234 102 230 126 219 148Z"/><path class="s-pl1" d="M218 147C222 126 232 114 247 109C249 127 236 141 219 149Z"/><path class="s-pot" d="M205 144h27l-3 23h-21Z"/></g>`;
    s += `<rect class="s-floor" x="-400" y="161" width="1040" height="140"/>`;
    if (e.wb) s += `<path class="s-line" d="M-400 161h1040"/>`;
    if (e.wl) s += e.wl[1] > 0 ? `<rect class="s-post" x="-400" y="-400" width="${e.wl[0] + 400}" height="576"/>` : `<rect class="s-post" x="${e.wl[0]}" y="-400" width="${640 - e.wl[0]}" height="576"/>`;
    s += e.nm ? "" : `<rect class="s-mat2" x="18" y="172" width="204" height="12" rx="5"/><rect class="s-mat" x="18" y="169" width="204" height="12" rx="5"/>`;
    return s;
  }
  const DEFS = '<defs><radialGradient id="ec-hot"><stop offset="0" stop-color="#ffe04a" stop-opacity=".98"/><stop offset=".55" stop-color="#ff8420" stop-opacity=".82"/><stop offset="1" stop-color="#ff5a1f" stop-opacity="0"/></radialGradient><radialGradient id="ec-bad"><stop offset="0" stop-color="#ff2a2a" stop-opacity=".95"/><stop offset=".6" stop-color="#ff2a2a" stop-opacity=".6"/><stop offset="1" stop-color="#ff2a2a" stop-opacity="0"/></radialGradient></defs>';
  const fits = {};
  function fit(id) { // encuadre: acerca la figura sin cortar nada en todo el recorrido
    if (fits[id]) return fits[id];
    const m = meta(id), F = !!m.e.F; let a = 999, b = -99, c = 999;
    for (let i = 0; i <= 24; i++) { const J = solve(m.at(m.T * i / 24), F); for (const k of ["HD", "W1", "W2", "A1", "A2", "K1", "K2", "P"]) { const q = J[k], z = k === "HD" ? 19 : 14; a = Math.min(a, q[0] - z); b = Math.max(b, q[0] + z); c = Math.min(c, q[1] - z); } }
    if (m.e.rope) c = 0;
    const w = Math.min(240, Math.max(b - a + 8, (188 - Math.max(0, c - 5)) * 240 / 190, 150)), h = w * 190 / 240;
    return fits[id] = [n1(Math.max(0, Math.min(240 - w, (a + b) / 2 - w / 2))), n1(190 - h), n1(w), n1(h)];
  }
  function svg(id, o = {}) {
    const e = E[id]; if (!e) return "";
    const vb = o.vb || e.vb || (e.out || o.rich ? [0, 0, 240, 190] : fit(id)), t0 = e.fn ? .12 * e.T : meta(id).tl === HOLD ? 0 : meta(id).tl[0][1] * .92;
    return `<svg class="fig ${o.cls || ""}" data-fig="${id}" data-t="${t0}" ${o.trail ? 'data-tr="1"' : ""} viewBox="${vb.join(" ")}" preserveAspectRatio="xMidYMax meet" role="img" aria-label="${o.label || "Ilustración del movimiento"}">${DEFS}${scene(id, o.rich)}<g class="fr">${draw(id, t0, { trail: o.trail })}</g></svg>`;
  }

  /* mapa del cuerpo: frente y espalda, cada músculo con su nivel 0 a 4 */
  function body(lv, label) {
    const f = fill({ p: [42, 101], l: 0, a: [27, 7], u: [55, 171, .2], t: 34 }, 1), J = solve(f, 1), W = J.P[0]; J.flat = 1;
    const base = (back) => { const H = head(J, [0, 0]); return H.back + leg(J.H2, J.K2, J.A2, J.t2, 0, 0, 1) + leg(J.H1, J.K1, J.A1, J.t1, 0, 0, 1) + torso(J) + arm(J.S2, J.E2, J.W2, 0) + arm(J.S1, J.E1, J.W1, 0) + (back ? path(cap(J.N, add(J.N, [0, -8]), 4.6, 4.4), V("sk")) + dot(add(J.HD, [0, -.6]), 11.2, V("hair")) + path(`M${P(add(J.HD, [-3, -10]))}Q${P(add(J.HD, [-9, 8]))} ${P(add(J.HD, [-1, 21]))}Q${P(add(J.HD, [7, 8]))} ${P(add(J.HD, [3, -10]))}Z`, V("hair2")) + dot(add(J.HD, [0, -9]), 3, V("band")) : H.front); };
    const el = (z, c, a, l, w) => { const one = (x, g) => `<ellipse cx="${n1(x)}" cy="${n1(c[1])}" rx="${l}" ry="${w}" transform="rotate(${n1(g)} ${n1(x)} ${n1(c[1])})"/>`; return `<g class="mz m${lv[z] || 0}" data-z="${z}">${one(c[0], a)}${Math.abs(c[0] - W) > .5 ? one(2 * W - c[0], 180 - a) : ""}</g>`; };
    const on = (a, b, t, o) => add(mix(a, b, t), nrm(a, b), o || 0), an = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]) / D, S = J.S1, y = (t) => J.sp(t).p[1];
    const front = el("pe", [W + 5.6, y(.76)], 12, 5.6, 4.4) + el("ho", add(S, [.6, 1]), an(S, J.E1), 6.4, 4.8) + el("bi", on(S, J.E1, .62), an(S, J.E1), 7.4, 3.4) + el("ab", [W, y(.4)], 90, 12, 5.4) + el("qu", on(J.H1, J.K1, .5), an(J.H1, J.K1), 15, 5.8);
    const back = el("es", [W + 5, y(.66)], 74, 12, 4.8) + el("ho", add(S, [.6, 1]), an(S, J.E1), 6.4, 4.8) + el("tr", on(S, J.E1, .62), an(S, J.E1), 7.6, 3.4) + el("gl", [W + 6.4, J.P[1] + 4], 20, 7, 6.6) + el("ha", on(J.H1, J.K1, .62), an(J.H1, J.K1), 12, 5) + el("ca", on(J.K1, J.A1, .33), an(J.K1, J.A1), 10, 4.2);
    return `<svg class="bodymap" viewBox="-1 17 176 162" role="img" aria-label="${label || "Mapa del cuerpo"}">${base(0)}${front}<g transform="translate(88 0)">${base(1)}${back}</g></svg>`;
  }

  /* ---------- animación ---------- */
  const on = new Set(), still = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  let raf = 0, last = 0;
  const io = "IntersectionObserver" in window ? new IntersectionObserver((es) => { es.forEach((e) => { if (e.isIntersecting) on.add(e.target); else on.delete(e.target); }); if (on.size && !raf) raf = requestAnimationFrame(tick); }) : null;
  function tick(now) {
    raf = 0;
    const gap = on.size > 3 ? 48 : 24;
    if (now - last >= gap) {
      last = now;
      on.forEach((el) => {
        if (!el.isConnected) { on.delete(el); io.unobserve(el); return; }
        const id = el.dataset.fig, t = el._clock ? el._clock() : (now - (el._t0 || (el._t0 = now))) / 1000 + +el.dataset.t, e = E[id];
        el.querySelector(".fr").innerHTML = draw(id, t, { trail: el.dataset.tr });
        if (e.spd) { const mv = el.querySelector(".mv"); if (mv) mv.setAttribute("transform", `translate(${n1(-(t * e.spd * .55) % 240)} 0)`); }
      });
    }
    if (on.size) raf = requestAnimationFrame(tick);
  }
  function watch(root) { if (still || !io) return; root.querySelectorAll("svg.fig").forEach((s) => { if (!s._w) { s._w = 1; io.observe(s); } }); }
  return { svg: svg, draw: draw, watch: watch, has: (id) => !!E[id], tempo: tempo, phase: phase, body: body, still: still, ids: Object.keys(E).filter((k) => !/[!~]/.test(k)), bad: (id) => !!E[id + "!"], scene: scene, T: (id) => meta(id).T, dog: dogDraw };
})();

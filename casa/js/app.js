/* En casa — app de entrenamiento.
   Guarda siempre en este dispositivo y, dentro de Claude, también en el espacio privado de quien la usa. */
{
  const C = window.CASA, F = window.FIG, KEY = "encasa-v1";
  const $ = (s, r) => (r || document).querySelector(s), main = $("#main"), root = document.documentElement;
  const esc = (v) => String(v == null ? "" : v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const pad = (n) => String(n).padStart(2, "0");
  const ymd = (d) => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  const day0 = (off) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + (off || 0)); return d; };
  const today = () => ymd(new Date());
  const parseD = (s) => { const p = String(s).split("-").map(Number); return new Date(p[0], p[1] - 1, p[2], 12); };
  const monday = (d) => { const x = new Date(d); x.setHours(12, 0, 0, 0); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };
  const mmss = (s) => Math.floor(s / 60) + ":" + pad(Math.floor(s % 60));
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const num = (v) => { const n = parseFloat(String(v).replace(",", ".")); return isFinite(n) ? n : null; };
  const es = (n) => String(Math.round(n * 10) / 10).replace(".", ",");
  const ORDER = Object.keys(C.DAYS), DUR = { corto: "Corta", normal: "Normal", full: "Completa" };

  /* ---------- estado ---------- */
  const fresh = () => ({ v: 1, ses: [], steps: {}, lv: null, quiet: false, voice: true, sound: true, dur: "normal", dog: { name: "", color: "canela" }, tests: [], meas: [], upd: 0 });
  let S = fresh(), mom = null, filt = "todo", zone = "todo";
  try { const r = JSON.parse(localStorage.getItem(KEY) || "null"); if (r && Array.isArray(r.ses)) S = Object.assign(fresh(), r); } catch (e) {}
  const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };
  const save = () => { S.upd = Date.now(); keep(); pushCfg(); };

  /* ---------- nube privada ---------- */
  const cloud = { col: null, db: null, base: "", st: "local" };
  let cfgT;
  const cfgBody = () => clone({ steps: S.steps, lv: S.lv, quiet: S.quiet, voice: S.voice, sound: S.sound, dur: S.dur, dog: S.dog, tests: S.tests, meas: S.meas, upd: S.upd });
  function pushCfg() { if (!cloud.db) return; clearTimeout(cfgT); cfgT = setTimeout(() => cloud.db.doc(cloud.base + "/cfg").set(cfgBody()).catch(fail), 800); }
  function fail(e) { if (e && e.code === "quota_exceeded") toast("La nube está llena. Se sigue guardando en este dispositivo."); cloud.st = "local"; drawSync(); }
  async function putSes(x) {
    if (!cloud.db) return;
    const b = clone(x); delete b.up;
    try { await cloud.db.doc(cloud.base + "/s-" + x.id).set(b); x.up = 1; keep(); cloud.st = "nube"; drawSync(); } catch (e) { fail(e); }
  }
  async function startCloud() {
    if (!(window.claude && window.claude.use)) return;
    try {
      const [db, user] = await Promise.all([window.claude.use("db"), window.claude.use("user")]);
      const id = db && user ? await user.id() : null;
      if (!id) return;
      cloud.db = db; cloud.base = "data/users/" + id;
      db.collection(cloud.base).onSnapshot((snap) => {
        const seen = new Set(); let cfg = null;
        snap.docs.forEach((d) => {
          const v = clone(d.data());
          if (d.id === "cfg") { cfg = v; return; }
          if (d.id.indexOf("s-") !== 0 || !v.date) return;
          v.id = d.id.slice(2); v.up = 1; seen.add(v.id);
          const i = S.ses.findIndex((z) => z.id === v.id);
          if (i < 0) S.ses.push(v); else S.ses[i] = v;
        });
        const live = !(snap.metadata && snap.metadata.fromCache);
        if (live) S.ses = S.ses.filter((z) => !z.up || seen.has(z.id));
        if (cfg && (cfg.upd || 0) > S.upd) { ["steps", "lv", "quiet", "voice", "sound", "dur", "dog", "tests", "meas", "upd"].forEach((k) => { if (cfg[k] !== undefined) S[k] = cfg[k]; }); dogVars(); }
        else if (live && S.upd > ((cfg && cfg.upd) || 0)) pushCfg();
        S.ses.sort((a, b) => a.ts - b.ts); keep();
        if (live) { cloud.st = "nube"; drawSync(); S.ses.filter((z) => !z.up).forEach(putSes); }
        if (!pl && !/INPUT|TEXTAREA/.test((document.activeElement || {}).tagName)) render(true);
      }, fail);
    } catch (e) {}
  }
  function drawSync() { $("#sync").textContent = cloud.st === "nube" ? "Guardado en tu cuenta" : "Guardado aquí"; $("#sync").dataset.s = cloud.st; }

  /* ---------- sonido y voz ---------- */
  let ac, toastT;
  function toast(t) { const el = $("#toast"); el.textContent = t; el.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove("on"), 3000); }
  function audioOn() { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === "suspended") ac.resume(); } catch (e) {} }
  function tone(f, len, at) { if (!S.sound || !ac) return; try { const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + (at || 0); o.frequency.value = f; o.connect(g); g.connect(ac.destination); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.22, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.start(t); o.stop(t + len + .02); } catch (e) {} }
  const buzz = (p) => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) {} };
  function say(t) {
    if (!S.voice) return;
    try {
      const y = window.speechSynthesis; if (!y) return; y.cancel();
      const u = new SpeechSynthesisUtterance(t), vs = y.getVoices(), v = ["es-VE", "es-419", "es-MX", "es-US", "es-CO", "es-AR"].map((l) => vs.find((z) => z.lang.replace("_", "-") === l)).find(Boolean) || vs.find((z) => /^es/.test(z.lang));
      u.lang = v ? v.lang : "es-MX"; if (v) u.voice = v; u.rate = 1.02; y.speak(u);
    } catch (e) {}
  }
  let wl = null;
  async function wake(on) { try { if (on) wl = await navigator.wakeLock.request("screen"); else if (wl) { await wl.release(); wl = null; } } catch (e) {} }

  /* ---------- plan ---------- */
  const planned = () => S.ses.filter((s) => s.k === "plan");
  const level = () => (S.lv != null ? S.lv : Math.min(2, Math.floor(planned().length / 20)));
  const weekIn = () => Math.floor((planned().length % 20) / 5);
  function nextDay() { const n = {}; ORDER.forEach((d) => { n[d] = 0; }); planned().forEach((s) => { if (s.ref in n) n[s.ref]++; }); return ORDER.slice().sort((a, b) => n[a] - n[b] || ORDER.indexOf(a) - ORDER.indexOf(b))[0]; }
  const nowMom = () => { const h = new Date().getHours(); return h >= 4 && h < 12 ? "am" : h < 19 && h >= 12 ? "pm" : "noche"; };
  const dog = () => (S.dog.name ? esc(S.dog.name) : "tu perra");
  function get(id) {
    if (C.DAYS[id]) { const d = C.DAYS[id], lv = level(); return { id: id, k: "plan", t: d.t, d: C.LEVELS[lv].d, f: d.f, g: d.g, warm: d.warm, cool: d.cool, b: C.LEVELS[lv][id], kind: d.kind, quiet: id !== "C" && id !== "D" }; }
    const w = id.indexOf("p-") === 0 && C.WALKS.find((z) => "p-" + z.id === id);
    if (w) return Object.assign({ k: "paseo", f: w.steps[Math.min(1, w.steps.length - 1)][0] === "paseo" && w.steps[2] ? w.steps[2][0].replace(/sentadilla0|pantorrilla/, "paseorapido") : w.steps[0][0], g: "re", kind: "Paseo" }, w, { id: id });
    const s = C.SES.find((z) => z.id === id);
    return s ? Object.assign({ k: "ses", kind: C.MOM[s.m][0] }, s) : null;
  }
  const px = (s) => { const m = /^(\w+) (\d+)(s?)(\/l)?$/.exec(s); return { x: m[1], n: +m[2], sec: !!m[3], l: !!m[4] }; };
  const QUIET = { cuerda: "pasoabierto", cuerdaalt: "marcha", saltitos: "marcha", trote: "paseorapido" };
  const qx = (x) => (S.quiet && QUIET[x]) || x;
  const isFlex = (x) => C.EX[x].z[0] === "flex";
  function blocks(p, dur) {
    let b = clone(p.b).filter((z) => dur === "full" || !z.x);
    const wk = weekIn();
    b.forEach((z) => {
      const timedOnly = z.g && z.s === 1;
      if (p.k === "plan" && wk === 0 && z.s >= 3) z.s--;
      if (dur === "corto") { if (timedOnly) z.k = .6; else z.s = Math.max(1, Math.min(z.s - 1, z.i && z.i.length === 1 ? Math.ceil(z.s * .6) : 2)); }
      if (dur === "full" && p.k === "ses") { if (timedOnly) z.k = 1.3; else z.s++; }
    });
    if (dur === "corto" && b.length > 3 && !(b[0].s === 1)) b = b.slice(0, 3);
    return b;
  }
  /* convierte una sesión en una lista de pasos: t = por tiempo, r = repeticiones, d = descanso, w = cronómetro libre */
  function compile(p, dur, m) {
    const out = [];
    if (p.k === "paseo") {
      p.steps.forEach((s) => out.push(p.free ? { k: "w", x: s[0], ph: "main", lab: p.t, cue: s[1] } : { k: "t", x: qx(s[0]), sec: s[2], ph: "main", lab: p.t, cue: s[1], walk: 1 }));
      return out;
    }
    const rest = (sec, o) => { if (sec > 0 && out.length && out[out.length - 1].k !== "d") out.push(Object.assign({ k: "d", sec: sec }, o)); };
    const timed = (o, l, gap, ph, lab, ex) => { (l ? [1, 2] : [0]).forEach((sd) => { rest(gap, { soft: 1 }); out.push(Object.assign({ k: "t", side: sd, ph: ph, lab: lab }, o, ex)); }); };
    let warm = p.warm ? C.WARM[dur === "corto" && p.warm !== "mat" ? "corto" : p.warm] : [];
    if (warm.length && m === "am" && p.m !== "am" && dur !== "corto") warm = [C.CAMA].concat(warm);
    warm.forEach((w) => w[1].forEach((s) => { const q = px(s); timed({ x: qx(q.x), sec: q.n }, q.l, 6, "warm", w[0]); }));
    blocks(p, dur).forEach((b, bi) => {
      if (bi || warm.length) rest(b.g && b.s === 1 ? 8 : bi ? 60 : 30, { blk: b.t });
      for (let r = 1; r <= b.s; r++) {
        if (b.i) b.i.forEach((x, i) => {
          if (r > 1 || i) { const last = i === 0 && b.r; rest(last ? b.r : b.d, { }); }
          out.push({ k: "t", x: qx(x), sec: b.w, ph: "main", lab: b.t, set: r, of: b.s, int: b.w + b.d });
        });
        else {
          const its = b.g.map(px);
          its.forEach((q, i) => {
            if (r > 1 && i === 0) rest(b.r);
            const st = S.steps[q.x] || 0, up = C.EX[q.x].up, seg = up && /tiempo/.test(up[0]);
            const base = { x: q.x, set: b.s > 1 ? r : 0, of: b.s, last: r === b.s };
            if (q.sec) timed(Object.assign({}, base, { sec: Math.round((q.n * (b.k || 1) + (seg ? st * 5 : 0)) / 5) * 5, seg: seg }), q.l, i || r === 1 ? (b.s === 1 ? 7 : 8) : 0, "main", b.t);
            else { if (i) rest(8, { soft: 1 }); out.push(Object.assign({ k: "r", n: q.n, l: q.l, ph: "main", lab: b.t }, base)); }
          });
        }
      }
    });
    const cool = p.cool ? C.COOL[p.cool] : [];
    cool.forEach((s, i) => { const q = px(s); if (!i) rest(20, { blk: "Vuelta a la calma" }); timed({ x: q.x, sec: q.n }, q.l, 7, "cool", "Vuelta a la calma"); });
    return out;
  }
  const stepSec = (s) => (s.k === "r" ? s.n * 3.2 * (s.l ? 2 : 1) + 4 : s.sec || 0);
  const minutes = (st) => Math.max(1, Math.round(st.reduce((a, s) => a + stepSec(s), 0) / 60));
  const mins = (id, m) => { const p = get(id); return p.free ? "libre" : minutes(compile(p, S.dur, m || p.m || mom)) + " min"; };
  const least = (list) => list.map((s, i) => ({ s: s, i: i, t: Math.max(0, ...S.ses.filter((z) => z.ref === s.id).map((z) => z.ts)) })).sort((a, b) => a.t - b.t || a.i - b.i)[0].s;
  function rec(m) {
    const td = S.ses.filter((s) => s.date === today()), n = planned().length;
    if (m === "pm") {
      if (td.some((s) => s.k === "gym")) return { id: "E", why: "Hoy ya fuiste al gym. Toca soltar, no cargar lo mismo otra vez." };
      if (td.some((s) => s.k === "plan")) return { id: "postura", why: "Ya hiciste la del plan. Si quieres más, esto suma sin cansarte." };
      return { id: nextDay(), why: `Sesión ${n + 1} de tu plan. Nivel ${C.LEVELS[level()].n}.` };
    }
    const s = least(C.SES.filter((z) => z.m === m));
    return { id: s.id, why: s.d };
  }

  /* ---------- semana ---------- */
  const week = (off) => { const a = monday(day0((off || 0) * 7)), b = new Date(a); b.setDate(b.getDate() + 7); const x = ymd(a), y = ymd(b); return S.ses.filter((s) => s.date >= x && s.date < y); };
  function totals(list) {
    const t = { fza: 0, cardio: 0, flex: 0, z: {} };
    list.forEach((s) => { if (s.fza) t.fza++; t.cardio += s.cardio || 0; t.flex += s.flex || 0; Object.keys(s.ex || {}).forEach((x) => { const e = C.EX[x]; if (e) e.z.forEach((z, i) => { if (C.ZONES[z]) t.z[z] = (t.z[z] || 0) + s.ex[x].length * (i ? .5 : 1); }); }); });
    t.cardio = Math.round(t.cardio); t.flex = Math.round(t.flex); return t;
  }
  function streak() { let n = 0; for (let i = 0; i > -200; i--) { const c = week(i).length; if (c >= 2) n++; else if (i < 0) break; } return n; }

  /* ---------- piezas ---------- */
  const chips = (act, map, cur, label) => `<div class="chips" role="group" aria-label="${label}">${Object.keys(map).map((k) => `<button type="button" data-act="${act}" data-v="${k}" aria-pressed="${k === cur}">${Array.isArray(map[k]) ? map[k][0] : map[k]}</button>`).join("")}</div>`;
  const card = (id, m) => { const p = get(id); return `<a class="card" href="#ver-${id}"><span class="thumb">${F.svg(p.f)}</span><span class="ct"><b>${esc(p.t)}</b><small>${mins(id, m)}${p.quiet && p.m !== "noche" && p.k === "ses" ? ", sin ruido" : ""}</small></span></a>`; };
  const bar = (n, v, g, u) => `<div class="goal"><span>${n}</span><b>${v}<i> de ${g}${u}</i></b><div class="track"><i style="width:${Math.min(100, 100 * v / g)}%"></i></div></div>`;
  const VIEWS = {};

  VIEWS.hoy = () => {
    const r = rec(mom), p = get(r.id), hi = { am: "Buenos días", pm: "Buenas tardes", noche: "Buenas noches" }[nowMom()], w = week(), t = totals(w), m0 = monday(day0());
    const td = S.ses.filter((s) => s.date === today()), others = C.SES.filter((s) => s.m === mom && s.id !== r.id), nd = nextDay(), dr = S.draft && Date.now() - S.draft.at < 6 * 36e5 ? S.draft : null;
    const daysH = Array.from({ length: 7 }, (_, i) => { const d = new Date(m0); d.setDate(d.getDate() + i); const k = ymd(d), l = w.filter((s) => s.date === k); return `<li class="${k === today() ? "now " : ""}${l.length ? "ok" : ""}"><span>${"LMXJVSD"[i]}</span><i>${l.length ? CHECK : d.getDate()}</i></li>`; }).join("");
    const walks = C.WALKS.filter((z) => z.m === mom || !z.m).concat(C.WALKS.filter((z) => z.m && z.m !== mom));
    return `<section class="hero"><div class="ht"><p class="hi">${hi}. ¿Para cuándo es?</p>${chips("mom", C.MOM, mom, "Momento del día")}
      <h1>${esc(p.t)}</h1><p class="why">${esc(r.why)}</p>
      <div class="go"><button type="button" class="big" data-act="start" data-v="${r.id}">Empezar, ${mins(r.id, mom)}</button><a class="txt" href="#ver-${r.id}">Ver qué trae</a></div>
      ${chips("dur", DUR, S.dur, "Duración")}</div><div class="hs">${F.svg(p.f, { rich: 1, trail: 1, label: p.t })}</div></section>
      ${dr ? `<section class="band resume"><p><b>Dejaste a medias ${esc(get(dr.id) ? get(dr.id).t : "")}</b></p><button type="button" data-act="resume">Seguir</button><button type="button" class="txt" data-act="dropdraft">Descartar</button></section>` : ""}
      <section class="band week"><h2>Tu semana</h2><ol class="days">${daysH}</ol><div class="goals">${bar("Fuerza", t.fza, 3, " sesiones")}${bar("Cardio", t.cardio, 150, " min")}${bar("Flexibilidad", t.flex, 30, " min")}</div>
      <div class="quick"><button type="button" data-act="gym">${td.some((s) => s.k === "gym") ? "Gym de hoy, anotado" : "Fui al gym"}</button><button type="button" data-act="logwalk">Ya salí con ${dog()}</button></div></section>
      <section class="band"><h2>${{ am: "Más para la mañana", pm: "Más para la tarde", noche: "Más para la noche" }[mom]}</h2><div class="cards">${mom !== "pm" && nd !== r.id ? card(nd, mom).replace("<small>", "<small>La que sigue en tu plan, ") : ""}${others.map((s) => card(s.id, mom)).join("")}</div></section>
      <section class="dogs"><div class="ds">${F.svg(mom === "noche" ? "olfatea" : "paseorapido", { label: "Paseo con la perra" })}</div><div class="dt"><h2>Sal con ${dog()}</h2><p>También es entreno: cuenta como cardio y ella gasta energía contigo.</p><ul>${walks.map((z) => `<li><a href="#ver-p-${z.id}"><b>${z.t}</b><small>${mins("p-" + z.id)}</small></a></li>`).join("")}</ul></div></section>`;
  };
  const CHECK = '<svg viewBox="0 0 24 24" aria-label="Hecho"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  const itemRow = (x, txt, extra) => `<button type="button" class="row" data-act="ex" data-v="${x}"><span class="thumb">${F.svg(x)}</span><span class="ct"><b>${C.EX[x].n}</b><small>${txt}</small>${extra || ""}</span></button>`;
  const dose = (s, k) => { const q = px(s); return (q.sec ? Math.round(q.n * (k || 1) / 5) * 5 + " s" : q.n + " repeticiones") + (q.l ? " por lado" : ""); };
  const upTag = (x) => { const n = S.steps[x] || 0, u = C.EX[x].up; return n && u ? `<em>Hoy: ${u[n].charAt(0).toLowerCase() + u[n].slice(1)}</em>` : ""; };
  VIEWS.ver = (id) => {
    const p = get(id); if (!p) return VIEWS.hoy();
    const m = p.m || mom, st = compile(p, S.dur, m), kit = st.filter((s) => s.x).map((s) => C.EX[s.x].eq).join(" "), eq = [["liga", /liga/i], ["mancuernas", /mancuerna/i], ["cuerda", /cuerda/i], ["bloque", /bloque/i], ["una pared libre", /pared/i]].filter((q) => q[1].test(kit)).map((q) => q[0]);
    let body;
    if (p.k === "paseo") body = p.free ? "" : `<section class="band"><h2>Cómo va</h2><ol class="strip">${p.steps.map((s) => `<li class="w-${s[0] === "paseorapido" || s[0] === "trote" ? "hi" : s[0] === "paseo" || s[0] === "olfatea" ? "lo" : "ex"}" style="flex-grow:${s[2]}" title="${s[1]}, ${mmss(s[2])}"></li>`).join("")}</ol><p class="keyl"><span class="w-hi">Rápido</span><span class="w-lo">Suave</span>${p.id === "p-fuerza" ? '<span class="w-ex">Ejercicio</span>' : ""}</p><ol class="plain">${groupWalk(p.steps).map((g) => `<li><b>${g[0]}</b> ${g[1]}</li>`).join("")}</ol></section>`;
    else {
      const w = p.warm ? C.WARM[S.dur === "corto" && p.warm !== "mat" ? "corto" : p.warm] : [], W = w.length && m === "am" && p.m !== "am" && S.dur !== "corto" ? [C.CAMA].concat(w) : w;
      body = (W.length ? `<section class="band warm"><h2>Calentamiento, ${minutes(st.filter((s, i) => s.ph === "warm" || (s.k === "d" && st[i + 1] && st[i + 1].ph === "warm")))} min</h2>${W.map((q) => `<h3>${q[0]}</h3><div class="rows">${q[1].map((s) => itemRow(qx(px(s).x), dose(s))).join("")}</div>`).join("")}</section>` : "")
        + `<section class="band">${blocks(p, S.dur).map((b) => `<div class="blk"><h2>${b.t}</h2><p class="how">${b.i ? `${b.s} ${b.i.length > 1 ? "vueltas" : "veces"}: ${b.w} s de trabajo y ${b.d} s de descanso` : b.s > 1 ? `${b.s} ${b.g.length > 1 ? "rondas seguidas" : "series"}, ${b.r} s de descanso` : "Una vuelta, sin prisa"}</p><div class="rows">${b.i ? b.i.map((x) => itemRow(qx(x), b.w + " s")).join("") : b.g.map((s) => itemRow(px(s).x, dose(s, b.k), upTag(px(s).x))).join("")}</div></div>`).join("")}${p.k === "plan" && weekIn() === 3 && id !== "E" ? '<p class="note">Última semana del nivel: en la última serie de cada ejercicio, llega hasta donde la técnica aguante.</p>' : ""}</section>`
        + (p.cool ? `<section class="band cool"><h2>Vuelta a la calma</h2><div class="rows">${C.COOL[p.cool].map((s) => itemRow(px(s).x, dose(s))).join("")}</div></section>` : "");
    }
    return `<section class="hero ver"><div class="ht"><a class="back" href="#rutinas" data-act="back">Volver</a><h1>${esc(p.t)}</h1><p class="why">${esc(p.d)}</p>${p.free ? "" : `<p class="why"><b>${minutes(st)} min</b>${p.k === "paseo" ? ". Lleva agua, bolsas y correa" : ". Ten a mano: mat" + (eq.length ? ", " + eq.join(", ") : "")}.</p>`}
      <div class="go"><button type="button" class="big" data-act="start" data-v="${id}">Empezar</button></div>${p.k === "paseo" ? "" : chips("dur", DUR, S.dur, "Duración")}</div><div class="hs">${F.svg(p.f, { rich: 1, trail: 1, label: p.t })}</div></section>${body}`;
  };
  function groupWalk(st) { // junta los tramos repetidos en una línea
    const L = (s) => `${s[1].charAt(0).toLowerCase() + s[1].slice(1)}`, T = (n) => (n < 60 ? n + " s" : Math.floor(n / 60) + " min" + (n % 60 ? " " + (n % 60) + " s" : "")), out = []; let i = 0;
    while (i < st.length) { let best = 1, len = 1; for (let l = 1; l <= 8; l++) { let r = 1; while (i + (r + 1) * l <= st.length && st.slice(i, i + l).every((s, j) => s[1] === st[i + r * l + j][1] && s[2] === st[i + r * l + j][2])) r++; if (r > 1 && r * l > best * len) { best = r; len = l; } } const g = st.slice(i, i + len); out.push(best > 1 ? [best + " veces:", g.map((s) => T(s[2]) + " " + L(s)).join(", ")] : [T(g[0][2]), L(g[0])]); i += best * len; }
    return out;
  }

  VIEWS.rutinas = () => {
    const lv = level(), n = planned().length, inl = S.lv != null ? n % 20 : Math.min(20, n - lv * 20), nd = nextDay();
    const F1 = Object.assign({ todo: "Todas", am: "Mañana", pm: "Tarde", noche: "Noche", perra: "Con la perra" }, C.GOALS);
    const all = C.SES.map((s) => s.id).concat(C.WALKS.map((w) => "p-" + w.id)).filter((id) => { const p = get(id); return filt === "todo" || p.m === filt || (filt === "perra" ? p.k === "paseo" : p.g.split(" ").includes(filt)); });
    const Z = Object.assign({ todo: "Todos" }, C.ZONES, { cardio: "Cardio", flex: "Flexibilidad" });
    const exs = Object.values(C.EX).filter((e) => zone === "todo" || e.z.includes(zone));
    return `<section class="band lead"><h1>Tu plan de 12 semanas</h1><ol class="lv">${C.LEVELS.map((l, i) => `<li class="${i === lv ? "now" : i < lv ? "ok" : ""}"><b>${l.n}</b><small>${l.w}</small><div class="track"><i style="width:${i < lv ? 100 : i === lv ? Math.max(0, inl) * 5 : 0}%"></i></div></li>`).join("")}</ol><p>${C.LEVELS[lv].d}</p>
      <div class="cards">${ORDER.map((d) => card(d, "pm").replace("<small>", `<small>${d === nd ? "<mark>Sigue esta</mark> " : ""}${C.DAYS[d].kind}, `)).join("")}</div></section>
      <section class="band"><h2>Rutinas sueltas</h2><div class="scroll">${chips("filt", F1, filt, "Filtrar rutinas")}</div><div class="cards">${all.map((id) => card(id)).join("") || "<p>No hay rutinas con ese filtro.</p>"}</div></section>
      <section class="band"><h2>Todos los movimientos</h2><div class="scroll">${chips("zone", Z, zone, "Filtrar ejercicios")}</div><div class="lib">${exs.map((e) => `<button type="button" data-act="ex" data-v="${e.id}"><span class="thumb">${F.svg(e.id)}</span><b>${e.n}</b></button>`).join("")}</div></section>`;
  };

  const KN = { plan: "Plan", ses: "Rutina", paseo: "Paseo", gym: "Gym" };
  VIEWS.progreso = () => {
    const w = totals(week()), a = monday(day0(-28)), td = today(), st = streak(), all = S.ses.slice().reverse(), n = S.ses.length, min = S.ses.reduce((q, s) => q + (s.min || 0), 0);
    const cal = Array.from({ length: 35 }, (_, i) => { const d = new Date(a); d.setDate(d.getDate() + i); const k = ymd(d), l = S.ses.filter((s) => s.date === k), kind = l.some((s) => s.fza) ? "f" : l.some((s) => s.k === "paseo") ? "p" : l.length ? "x" : ""; return `<li class="${kind ? "k" + kind : ""}${k === td ? " now" : ""}${k > td ? " fut" : ""}" title="${k}${l.length ? ": " + esc(l.map((s) => s.t).join(", ")) : ""}">${d.getDate()}</li>`; }).join("");
    const mx = Math.max(10, ...Object.values(w.z));
    return `<section class="band lead prog"><h1>${n ? (st > 1 ? `${st} semanas seguidas moviéndote` : "Ya empezaste") : "Aquí vas a ver tu cambio"}</h1><div class="kpi"><p><b>${n}</b>sesiones</p><p><b>${Math.round(min / 6) / 10 >= 1 ? es(min / 60) + " h" : min + " min"}</b>en movimiento</p><p><b>${S.ses.filter((s) => s.k === "paseo").length}</b>paseos</p></div>
      <ol class="cal"><li class="h">L</li><li class="h">M</li><li class="h">X</li><li class="h">J</li><li class="h">V</li><li class="h">S</li><li class="h">D</li>${cal}</ol><p class="keyl"><span class="kf">Fuerza</span><span class="kp">Paseo</span><span class="kx">Otra rutina</span></p></section>
      <section class="band"><h2>Series por músculo esta semana</h2><p>Apunta a unas 10 por grupo. Los músculos que ayudan cuentan media serie.</p><div class="vol">${Object.keys(C.ZONES).map((z) => { const v = Math.round((w.z[z] || 0) * 2) / 2; return `<div><span>${C.ZONES[z]}</span><div class="track"><i style="width:${100 * v / mx}%"></i><u style="left:${1000 / mx}%"></u></div><b>${es(v)}</b></div>`; }).join("")}</div></section>
      <section class="band"><h2>Pruebas</h2><p>Hazlas hoy y repite cada 4 semanas. Es la forma más honesta de ver el cambio.</p><div class="tests">${C.TESTS.map((t) => { const h = S.tests.filter((q) => q.k === t.k), l = h[h.length - 1], f = h[0], df = l && h.length > 1 ? l.v - f.v : null; return `<article><span class="thumb">${F.svg(t.f)}</span><div><h3>${t.t}</h3><p class="val">${l ? `<b>${es(l.v)}</b> ${t.u}${df != null ? `<em>${df >= 0 ? "+" : "−"}${es(Math.abs(df))} desde el inicio</em>` : ""}` : "Sin marca todavía"}</p>${h.length > 1 ? spark(h) : ""}<button type="button" data-act="test" data-v="${t.k}">${l ? "Repetir" : "Hacer la prueba"}</button></div></article>`; }).join("")}</div></section>
      <section class="band"><h2>Medidas</h2><p>Opcional. Misma hora, misma cinta, cada 4 semanas. Quedan solo para ti.</p>${meas()}</section>
      <section class="band"><h2>Historial</h2>${all.length ? `<ul class="hist">${all.slice(0, 30).map((s) => `<li><div><b>${esc(s.t)}</b><small>${parseD(s.date).toLocaleDateString("es", { weekday: "short", day: "numeric", month: "short" })}, ${s.min} min. ${KN[s.k] || ""}${s.feel ? ". " + esc(s.feel) : ""}</small>${s.note ? `<small>${esc(s.note)}</small>` : ""}</div><button type="button" class="txt" data-act="del" data-v="${esc(s.id)}">Borrar</button></li>`).join("")}</ul>` : `<p>Tu primera sesión aparece aquí al terminarla.</p><a class="btn" href="#hoy">Ir a la de hoy</a>`}</section>`;
  };
  function spark(h) { const v = h.map((q) => q.v), a = Math.min(...v), b = Math.max(...v), r = b - a || 1, p = v.map((q, i) => [4 + i * 112 / (v.length - 1), 26 - 20 * (q - a) / r]); return `<svg class="spark" viewBox="0 0 120 30" aria-hidden="true"><path d="M${p.map((q) => q.map((z) => z.toFixed(1)).join(" ")).join("L")}" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round"/><circle cx="${p[p.length - 1][0]}" cy="${p[p.length - 1][1]}" r="3.6" fill="currentColor"/></svg>`; }
  const MS = { cintura: "Cintura", cadera: "Cadera", muslo: "Muslo", brazo: "Brazo" };
  function meas() {
    const f = S.meas[0], l = S.meas[S.meas.length - 1];
    return `<form id="fmeas" class="meas">${Object.keys(MS).map((k) => `<label>${MS[k]}, cm<input id="m-${k}" name="${k}" inputmode="decimal" autocomplete="off" placeholder="${l && l[k] ? es(l[k]) : ""}"></label>`).join("")}<button type="submit">Guardar medidas</button></form>${l ? `<table><thead><tr><th>Zona</th><th>Inicio</th><th>Última</th><th>Cambio</th></tr></thead><tbody>${Object.keys(MS).map((k) => { const a = S.meas.find((q) => q[k]), b = S.meas.slice().reverse().find((q) => q[k]); return a ? `<tr><td>${MS[k]}</td><td>${es(a[k])}</td><td>${es(b[k])}</td><td>${b[k] - a[k] > 0 ? "+" : b[k] < a[k] ? "−" : ""}${es(Math.abs(b[k] - a[k]))}</td></tr>` : ""; }).join("")}</tbody></table>` : ""}`;
  }

  VIEWS.guia = () => `<section class="band lead"><h1>Para que funcione de verdad</h1><p>Lo que hace falta saber, corto y con fuentes.</p></section><section class="band guide">${C.GUIDE.map((g, i) => `<details${i ? "" : " open"}><summary>${g[0]}</summary><div>${g[1]}</div></details>`).join("")}<details><summary>Fuentes</summary><div><ul>${C.SOURCES.map((s) => `<li><a href="${s[1]}" target="_blank" rel="noopener">${s[0]}</a></li>`).join("")}</ul></div></details></section>`;

  const DOGS = { canela: ["Canela", "#d99a4e", "#b0742f", "#fbe6c4"], negra: ["Negra", "#3a3038", "#231b22", "#8f7f88"], blanca: ["Blanca", "#fff6ea", "#dccbb8", "#ffffff"], cafe: ["Café", "#7d4a2a", "#5c331a", "#d9ab82"], gris: ["Gris", "#9aa0ab", "#737a87", "#e4e7ec"], negrofuego: ["Negra y fuego", "#33282c", "#1e1719", "#cf8440"] };
  function dogVars() { const d = DOGS[S.dog.color] || DOGS.canela; root.style.setProperty("--f-dog", d[1]); root.style.setProperty("--f-dog2", d[2]); root.style.setProperty("--f-dog3", d[3]); }
  VIEWS.ajustes = () => {
    const sw = (k, t, d) => `<label class="sw"><span><b>${t}</b><small>${d}</small></span><input type="checkbox" id="s-${k}" data-sw="${k}" ${S[k] ? "checked" : ""}></label>`;
    return `<section class="band lead"><h1>Ajustes</h1></section><section class="band set">
      ${sw("quiet", "Sin saltos", "Cambia la cuerda y los saltos por versiones que no suenan ni golpean.")}${sw("voice", "Voz", "Dice cada ejercicio y cuándo descansar.")}${sw("sound", "Sonidos", "Cuenta atrás de tres segundos y cambios.")}
      <h2>Tu perra</h2><label class="fld">Nombre<input id="dogname" maxlength="20" autocomplete="off" value="${esc(S.dog.name)}" placeholder="Como la llamas"></label>${chips("dogc", DOGS, S.dog.color, "Color")}<div class="dogprev">${F.svg("paseo")}</div>
      <h2>Nivel</h2><p>Sube solo cada 20 sesiones del plan. Cámbialo si te queda fácil o difícil.</p>${chips("lv", { auto: "Automático", n0: "Base", n1: "Fuerte", n2: "Definir" }, S.lv == null ? "auto" : "n" + S.lv, "Nivel")}
      <h2>Copia de seguridad</h2><p>Copia este texto y guárdalo donde quieras. Para recuperar tus datos en otro teléfono, pégalo aquí.</p><textarea id="bk" rows="3" spellcheck="false" aria-label="Texto de la copia"></textarea><div class="go"><button type="button" data-act="copy">Copiar mis datos</button><button type="button" class="txt" data-act="paste">Recuperar de lo pegado</button></div></section>`;
  };

  /* ---------- hoja ---------- */
  let sheetBack = null;
  function sheet(h) { const el = $("#sheet"); if (el.hidden) sheetBack = document.activeElement; el.innerHTML = `<div class="sb" role="dialog" aria-modal="true"><button type="button" class="x" data-act="close" aria-label="Cerrar">${X}</button>${h}</div>`; el.hidden = false; F.watch(el); $(".x", el).focus(); }
  function closeSheet() { clearInterval(tst.t); $("#sheet").hidden = true; $("#sheet").innerHTML = ""; if (sheetBack && sheetBack.isConnected) sheetBack.focus(); }
  const X = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>';
  function exSheet(x) {
    const e = C.EX[x], n = S.steps[x] || 0;
    sheet(`<div class="bigfig">${F.svg(x, { trail: 1, label: e.n })}</div><div class="sp"><h2>${e.n}</h2>${e.eq ? `<p class="how">${e.eq}</p>` : ""}<ol>${e.how.map((h) => `<li>${h}</li>`).join("")}</ol><p><b>Lo sientes en:</b> ${e.feel}</p><p><b>Evita:</b> ${e.avoid}</p>${e.up ? `<h3>Para hacerlo más difícil</h3><ol class="ups">${e.up.map((u, i) => `<li><button type="button" data-act="up" data-x="${x}" data-v="${i}" aria-pressed="${i === n}">${u}</button></li>`).join("")}</ol>` : ""}</div>`);
  }

  /* ---------- pruebas ---------- */
  const tst = { t: 0, a: 0 };
  function testSheet(k) {
    const t = C.TESTS.find((q) => q.k === k);
    sheet(`<div class="bigfig">${F.svg(t.f, { label: t.t })}</div><div class="sp"><h2>${t.t}</h2><p>${t.d}</p>${t.w || t.c ? `<p class="clock" id="tclock">${t.c ? mmss(t.c) : "0:00"}</p><button type="button" data-act="tgo" data-v="${k}" id="tgo">Empezar reloj</button>` : ""}<label class="fld">Tu marca, ${t.u}<input id="tval" inputmode="${t.neg ? "text" : "decimal"}" autocomplete="off"></label><button type="button" class="big" data-act="tsave" data-v="${k}">Guardar marca</button></div>`);
  }
  function testGo(k) {
    const t = C.TESTS.find((q) => q.k === k), b = $("#tgo"); audioOn();
    if (tst.a) { const s = Math.round((Date.now() - tst.a) / 1000); clearInterval(tst.t); tst.a = 0; b.textContent = "Empezar reloj"; if (t.w) $("#tval").value = s; return; }
    tst.a = Date.now(); b.textContent = "Parar"; tone(880, .3); clearInterval(tst.t);
    tst.t = setInterval(() => { const s = (Date.now() - tst.a) / 1000, c = $("#tclock"); if (!c) return clearInterval(tst.t); c.textContent = t.c ? mmss(Math.max(0, Math.ceil(t.c - s))) : mmss(s); if (t.c && s >= t.c) { clearInterval(tst.t); tst.a = 0; b.textContent = "Empezar reloj"; tone(1046, .5); buzz(300); $("#tval").focus(); } }, 200);
  }

  /* ---------- reproductor ---------- */
  let pl = null;
  const behind = (on) => { document.body.classList.toggle("playing", on); document.querySelectorAll(".top,main,.tabbar").forEach((z) => { z.inert = on; }); };
  const EN = { warm: "Calentamiento", main: "", cool: "Vuelta a la calma" };
  function begin(id, dr) {
    const p = get(id); if (!p) return;
    audioOn(); wake(true);
    const m = p.m || mom, dur = dr ? dr.dur : S.dur, st = compile(p, dur, m);
    pl = { p: p, m: m, dur: dur, st: st, i: -1, log: dr ? dr.log : {}, rir: dr ? dr.rir : {}, sec: dr ? dr.sec : { cardio: 0, flex: 0, all: 0 }, end: 0, left: 0, pause: false, t0: Date.now() };
    behind(true); $("#player").hidden = false; $("#player").innerHTML = "";
    to(dr ? Math.min(dr.i, st.length - 1) : 0); clearInterval(pl.iv); pl.iv = setInterval(tick, 200);
  }
  const cur = () => pl.st[pl.i];
  const work = (from) => { for (let i = from; i < pl.st.length; i++) if (pl.st[i].k !== "d") return pl.st[i]; return null; };
  const sideT = (s) => (s.side ? (s.side === 1 ? "Lado derecho" : "Lado izquierdo") : "");
  function credit(s, sec) { // cuenta el tiempo hecho
    pl.sec.all += sec; if (!s.x) return;
    if (s.ph !== "warm" && s.x !== "olfatea") { const z = C.EX[s.x].z; if (s.int || s.walk || s.k === "w" || z.includes("cardio")) pl.sec.cardio += s.int ? sec * s.int / s.sec : sec; }
    if (isFlex(s.x)) pl.sec.flex += sec;
  }
  function to(i, start) {
    if (i >= pl.st.length) return finish();
    pl.i = Math.max(0, i); const s = cur(), now = start || Date.now();
    pl.beep = -1; pl.at = now;
    if (s.k === "t" || s.k === "d") { pl.end = now + s.sec * 1000; pl.left = s.sec; }
    if (s.k === "r") pl.reps = s.n;
    S.draft = { id: pl.p.id, dur: pl.dur, i: pl.i, log: pl.log, rir: pl.rir, sec: pl.sec, at: Date.now() }; keep();
    if (!start || now + 1500 > Date.now()) speak(s);
    drawPlayer();
  }
  function speak(s) {
    if (s.k === "d") { const n = work(pl.i + 1); if (n) say((s.soft ? "" : s.blk ? s.blk + ". " : "Descansa. ") + (s.soft && !n.side ? "" : "Sigue ") + C.EX[n.x].n + (n.side ? ", " + sideT(n) : "")); }
    else if (s.k === "r") say(`${C.EX[s.x].n}, ${s.n} repeticiones${s.l ? " por lado" : ""}`);
    else if (s.walk || s.k === "w") say(s.cue); else { tone(1046, .35); if (!pl.st[pl.i - 1] || pl.st[pl.i - 1].k !== "d") say(C.EX[s.x].n); }
  }
  function doneStep(s) {
    if (s.k === "t") { credit(s, s.sec); if (s.ph === "main" && !isFlex(s.x) && s.side !== 1 && !s.walk) (pl.log[s.x] = pl.log[s.x] || []).push(s.sec); }
    if (s.k === "d") pl.sec.all += s.sec;
    if (s.k === "r") { credit(s, stepSec(s)); (pl.log[s.x] = pl.log[s.x] || []).push(pl.reps); }
  }
  function tick() {
    if (!pl || pl.pause) return; let s = cur(); if (!s) return;
    if (s.k === "w") { const c = $("#pt"); if (c) c.textContent = mmss((Date.now() - pl.at) / 1000); return; }
    if (s.k === "r") return;
    let left = (pl.end - Date.now()) / 1000, guard = 0;
    while (left <= 0 && guard++ < 400) { // si la pantalla se apagó, se pone al día
      const e = pl.end; doneStep(s); if (pl.i + 1 >= pl.st.length) { pl.i++; return finish(); }
      buzz(s.k === "d" ? 120 : [120, 80, 120]); to(pl.i + 1, e); s = cur(); if (s.k === "r" || s.k === "w") return; left = (pl.end - Date.now()) / 1000;
    }
    const n = Math.ceil(left); pl.left = left;
    if (n !== pl.beep) { pl.beep = n; const c = $("#pt"); if (c) c.textContent = n >= 60 ? mmss(n) : n; if (n <= 3 && n > 0) tone(660, .12); if (s.k === "t" && s.sec >= 40 && n === Math.round(s.sec / 2) && !s.walk) say("Mitad"); }
    const f = $("#pf"); if (f) f.style.width = 100 * (1 - left / s.sec) + "%";
  }
  function drawPlayer() {
    const s = cur(), rest = s.k === "d", n = rest ? work(pl.i + 1) : s, e = C.EX[n.x], total = pl.st.length, nx = !rest ? work(pl.i + 1) : null;
    const kind = rest && !s.soft ? "rest" : n.ph, tag = n.set ? `${n.lab}. ${n.int ? "Vuelta" : "Serie"} ${n.set} de ${n.of}` : n.lab || EN[n.ph];
    const big = s.k === "r" ? `<div class="reps"><button type="button" data-act="rep" data-v="-1" aria-label="Una menos">−</button><p class="num"><b id="pt">${pl.reps}</b><small>${s.l ? "por lado" : "repeticiones"}</small></p><button type="button" data-act="rep" data-v="1" aria-label="Una más">+</button></div>`
      : `<p class="num"><b id="pt">${s.k === "w" ? "0:00" : pl.left >= 60 ? mmss(pl.left) : Math.ceil(pl.left)}</b>${rest ? `<small>${s.soft ? "prepárate" : "descanso"}</small>` : ""}</p>`;
    const prev = pl.st[pl.i - 1], askSeg = rest && prev && prev.seg && prev.last && prev.side !== 1 && !pl.rir[prev.x];
    const acts = s.k === "r" ? (s.last && e.up ? `<p class="q">Al terminar, ¿cuántas más te salían?</p><div class="tri"><button type="button" data-act="rir" data-v="4">4 o más</button><button type="button" data-act="rir" data-v="2">2 o 3</button><button type="button" data-act="rir" data-v="0">0 o 1</button></div>` : `<button type="button" class="big" data-act="next">Hecho</button>`)
      : s.k === "w" ? `<button type="button" class="big" data-act="endfree">Ya llegamos</button>`
      : (askSeg ? `<p class="q">¿Aguantabas más en ${C.EX[prev.x].n.toLowerCase()}?</p><div class="tri"><button type="button" data-act="seg" data-x="${prev.x}" data-v="4">Bastante</button><button type="button" data-act="seg" data-x="${prev.x}" data-v="2">Un poco</button><button type="button" data-act="seg" data-x="${prev.x}" data-v="0">No</button></div>` : "")
      + `<div class="ctl"><button type="button" data-act="prev" aria-label="Anterior">${IC.prev}</button><button type="button" class="pp" data-act="pause" aria-label="${pl.pause ? "Seguir" : "Pausa"}">${pl.pause ? IC.play : IC.pause}</button><button type="button" data-act="skip" aria-label="Siguiente">${IC.next}</button>${rest && !s.soft ? '<button type="button" class="plus" data-act="plus">+15 s</button>' : ""}</div>`;
    const el = $("#player"), figKey = n.x + (n.side === 2 ? "-l" : "");
    if (!$(".pfig", el)) el.innerHTML = `<div class="ptop"><button type="button" data-act="quit" aria-label="Salir">${X}</button><div class="pbar"><i id="pg"></i></div><button type="button" data-act="voice" id="pv"></button></div><div class="pfig"></div><div class="ppanel"></div>`;
    el.dataset.k = kind; $("#pg").style.width = 100 * pl.i / total + "%"; $("#pv").innerHTML = S.voice ? IC.on : IC.off; $("#pv").setAttribute("aria-label", S.voice ? "Quitar voz" : "Poner voz");
    const fg = $(".pfig", el); if (fg.dataset.f !== figKey) { fg.dataset.f = figKey; fg.classList.toggle("flip", n.side === 2); fg.innerHTML = F.svg(n.x, { rich: !C.EX[n.x].z.includes("flex") && /^(cuerda|pasoabierto|marcha|saltitos)/.test(n.x), trail: 1, label: e.n }); F.watch(fg); }
    const up = n.ph === "main" ? upTag(n.x) : "", maxi = s.k === "r" && s.last && pl.p.k === "plan" && weekIn() === 3 ? "<em>Última serie: hasta donde la técnica aguante</em>" : "";
    $(".ppanel", el).innerHTML = `<div class="pf"><i id="pf"></i></div><p class="tag">${esc(rest ? (s.blk ? "Ahora: " + s.blk : "Sigue") : tag)}</p><h2>${esc(n.walk || n.k === "w" ? n.cue : e.n)}${n.side ? `<span>${sideT(n)}</span>` : ""}</h2>${big}${rest ? "" : `<p class="cue">${n.walk ? (nx ? "Después: " + esc(nx.cue.toLowerCase()) : "Es el último tramo") : e.how[1]}</p>`}${up || maxi ? `<p class="ups2">${up}${maxi}</p>` : ""}<div class="pact">${acts}</div>${rest || n.walk || n.k === "w" ? "" : `<button type="button" class="txt" data-act="ex" data-v="${n.x}">Ver la técnica</button>`}`;
  }
  const ic = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  const IC = { prev: ic('<path d="M18 5v14l-10-7zM5 5h2.6v14H5z"/>'), next: ic('<path d="M6 5v14l10-7zM16.4 5H19v14h-2.6z"/>'), pause: ic('<path d="M6 4h4.4v16H6zM13.6 4H18v16h-4.4z"/>'), play: ic('<path d="M7 4v16l13-8z"/>'), on: ic('<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 8.5a5 5 0 010 7M18.6 6a8.6 8.6 0 010 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'), off: ic('<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 9.5l5 5M21.5 9.5l-5 5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>') };
  function pause(v) { if (!pl || cur().k === "r") return; if (cur().k === "w") { if (v) { pl.pause = true; pl.hold = Date.now(); } else { pl.pause = false; pl.at += Date.now() - pl.hold; } } else if (v) { pl.left = Math.max(0, (pl.end - Date.now()) / 1000); pl.pause = true; } else { pl.pause = false; pl.end = Date.now() + pl.left * 1000; } drawPlayer(); }
  function stopPl() { if (pl) clearInterval(pl.iv); pl = null; wake(false); behind(false); $("#player").hidden = true; $("#player").innerHTML = ""; try { window.speechSynthesis && window.speechSynthesis.cancel(); } catch (e) {} }
  function finish(partial) {
    const q = pl; if (!q) return; const strength = /gl|pi|br|ab/.test(q.p.g) && q.p.k !== "paseo" && Object.keys(q.log).length > 0;
    const moves = [];
    Object.keys(q.rir).forEach((x) => { const u = C.EX[x].up, n = S.steps[x] || 0, r = q.rir[x]; if (!u) return; if (r === 4 && n < u.length - 1) { S.steps[x] = n + 1; moves.push(`<li><b>${C.EX[x].n}:</b> la próxima vez, ${u[n + 1].charAt(0).toLowerCase() + u[n + 1].slice(1)}</li>`); } else if (r === 4) moves.push(`<li><b>${C.EX[x].n}:</b> ya la dominas. Suma 3 repeticiones o cambia de liga</li>`); else if (r === -1 && n) S.steps[x] = n - 1; });
    const s = { id: uid(), ts: Date.now(), date: today(), k: q.p.k, ref: q.p.id, t: q.p.t, mom: q.m, lv: level(), min: Math.max(1, Math.round(q.sec.all / 60)), ex: q.log, cardio: Math.round(q.sec.cardio / 60), flex: Math.round(q.sec.flex / 60), fza: strength ? 1 : 0 };
    if (partial) s.part = 1;
    const lv0 = level(); S.ses.push(s); delete S.draft; save(); putSes(s); const lv1 = level();
    stopPl(); tone(784, .2); tone(988, .2, .18); tone(1318, .4, .36); buzz([100, 60, 100, 60, 260]);
    const sets = Object.values(q.log).reduce((a, b) => a + b.length, 0), w = totals(week());
    $("#player").hidden = false; behind(true); $("#player").dataset.k = "fin";
    $("#player").innerHTML = `<div class="pfig">${F.svg(q.p.k === "paseo" ? "paseo" : "pasoabierto", { rich: 1, label: "Terminaste" })}</div><div class="ppanel fin"><h2>${partial ? "Lo que hiciste cuenta" : lv1 > lv0 ? `Subiste a ${C.LEVELS[lv1].n}` : q.p.k === "paseo" ? `Buen paseo con ${dog()}` : "Terminaste"}</h2><div class="kpi"><p><b>${s.min}</b>min</p>${sets ? `<p><b>${sets}</b>series</p>` : ""}${s.cardio ? `<p><b>${s.cardio}</b>min de cardio</p>` : ""}${s.flex ? `<p><b>${s.flex}</b>min de estirar</p>` : ""}</div>${lv1 > lv0 ? '<p>Buen momento para repetir las pruebas en Progreso.</p>' : ""}${moves.length ? `<h3>Te quedó fácil</h3><ul>${moves.join("")}</ul>` : ""}<p class="q">¿Cómo quedaste?</p>${chips("feel", { "Con energía": "Con energía", "Bien": "Bien", "Agotada": "Agotada" }, "", "Cómo quedaste")}<label class="fld">Nota, si quieres<input id="fnote" maxlength="140" autocomplete="off"></label><p class="how">Esta semana llevas ${w.fza} de fuerza y ${w.cardio} min de cardio.</p><button type="button" class="big" data-act="endfin" data-v="${s.id}">Listo</button></div>`;
    F.watch($("#player"));
  }

  /* ---------- acciones ---------- */
  const add = (o) => { const s = Object.assign({ id: uid(), ts: Date.now(), date: today(), ex: {}, cardio: 0, flex: 0, fza: 0, mom: nowMom() }, o); S.ses.push(s); save(); putSes(s); render(true); };
  function setRir(v) { const s = cur(), t = s.n; pl.rir[s.x] = v === 0 && pl.reps < t ? -1 : v === 4 && pl.reps < t ? 2 : v; doneStep(s); to(pl.i + 1); }
  const ACT = {
    mom: (v) => { mom = v; root.dataset.m = v; render(true); }, dur: (v) => { S.dur = v; save(); render(true); }, filt: (v) => { filt = v; render(true); }, zone: (v) => { zone = v; render(true); },
    start: (v) => begin(v), resume: () => begin(S.draft.id, S.draft), dropdraft: () => { delete S.draft; save(); render(true); }, back: () => { if (history.length > 1) { history.back(); return true; } },
    ex: (v) => { if (pl && !pl.pause) pause(true); exSheet(v); }, close: () => closeSheet(), up: (v, b) => { S.steps[b.dataset.x] = +v; save(); exSheet(b.dataset.x); if (!pl) render(true); },
    gym: () => { if (S.ses.some((s) => s.date === today() && s.k === "gym")) { const s = S.ses.find((z) => z.date === today() && z.k === "gym"); remove(s.id); toast("Quité el gym de hoy"); } else { add({ k: "gym", ref: "gym", t: "Gym", min: 60, fza: 1 }); toast("Anotado. Hoy toca soltar o pasear."); } },
    logwalk: () => sheet(`<div class="bigfig">${F.svg("paseo")}</div><div class="sp"><h2>¿Cuánto caminaron?</h2>${chips("wmin", { 10: "10 min", 15: "15", 20: "20", 30: "30", 45: "45", 60: "60" }, "20", "Minutos")}${chips("wpace", { lento: "Tranquilo", rapido: "A buen paso" }, "rapido", "Ritmo")}<button type="button" class="big" data-act="wsave">Guardar paseo</button></div>`),
    wmin: (v, b) => press(b), wpace: (v, b) => press(b), feel: (v, b) => press(b),
    wsave: () => { const q = (a) => $(`[data-act="${a}"][aria-pressed="true"]`).dataset.v, m = +q("wmin"), r = q("wpace") === "rapido"; closeSheet(); add({ k: "paseo", ref: "p-libre", t: r ? "Paseo a buen paso" : "Paseo tranquilo", min: m, cardio: r ? m : Math.round(m / 2) }); toast("Paseo guardado"); },
    test: (v) => testSheet(v), tgo: (v) => testGo(v), tsave: (v) => { const n = num(($("#tval").value || "").replace("−", "-")); if (n == null) { toast("Escribe tu marca primero"); return; } S.tests.push({ k: v, v: n, d: today() }); save(); closeSheet(); render(true); toast("Marca guardada"); },
    del: (v, b) => { if (b.dataset.sure) { remove(v); toast("Sesión borrada"); } else { b.dataset.sure = 1; b.textContent = "¿Seguro? Borrar"; } },
    dogc: (v) => { S.dog.color = v; dogVars(); save(); render(true); }, lv: (v) => { S.lv = v === "auto" ? null : +v[1]; save(); render(true); },
    copy: () => { const t = $("#bk"); t.value = JSON.stringify(Object.assign({ app: "encasa" }, S)); t.select(); let ok = false; try { ok = document.execCommand("copy"); } catch (e) {} if (navigator.clipboard) navigator.clipboard.writeText(t.value).catch(() => {}); toast(ok ? "Copiado" : "Selecciona el texto y cópialo"); },
    paste: () => { try { const d = JSON.parse($("#bk").value); if (!Array.isArray(d.ses)) throw 0; const ids = new Set(S.ses.map((s) => s.id)); const nu = d.ses.filter((s) => s && s.id && s.date && !ids.has(s.id)).map((s) => { delete s.up; return s; }); const ses = S.ses.concat(nu).sort((a, b) => a.ts - b.ts); S = Object.assign(fresh(), d, { ses: ses }); delete S.app; dogVars(); save(); nu.forEach(putSes); render(true); toast(`Recuperé ${nu.length} sesiones`); } catch (e) { toast("Ese texto no es una copia de esta app"); } },
    // reproductor
    next: () => { doneStep(cur()); to(pl.i + 1); }, rir: (v) => setRir(+v), seg: (v, b) => { pl.rir[b.dataset.x] = +v; drawPlayer(); },
    rep: (v) => { pl.reps = Math.max(0, pl.reps + +v); $("#pt").textContent = pl.reps; }, pause: () => pause(!pl.pause), plus: () => { cur().sec += 15; pl.end += 15000; pl.left += 15; if (pl.pause) drawPlayer(); },
    skip: () => { pl.pause = false; const s = cur(), d = s.sec - Math.max(0, pl.left); if (s.k === "t" && d >= s.sec * .5) doneStep(s); else if (s.k !== "r") credit(s, d); to(pl.i + 1); }, prev: () => { pl.pause = false; let i = pl.i - 1; while (i > 0 && pl.st[i].k === "d") i--; to(Math.max(0, i)); },
    voice: () => { S.voice = !S.voice; save(); if (!S.voice) try { window.speechSynthesis.cancel(); } catch (e) {} drawPlayer(); },
    endfree: () => { const sec = (Date.now() - pl.at) / 1000; credit(cur(), sec); finish(); },
    quit: () => { if (cur().k !== "r" && !pl.pause) pause(true); const some = pl.sec.all > 90 || Object.keys(pl.log).length; sheet(`<div class="sp"><h2>¿Paras aquí?</h2><p>${some ? "Puedes guardar lo que hiciste, o seguir después desde este punto." : "Todavía no hay nada que guardar."}</p><div class="stack">${some ? '<button type="button" class="big" data-act="qsave">Guardar lo hecho</button>' : ""}<button type="button" data-act="qkeep">Continuar entrenando</button><button type="button" class="txt" data-act="qout">${some ? "Salir y seguir después" : "Salir"}</button></div></div>`); },
    qkeep: () => { closeSheet(); if (pl.pause) pause(false); }, qsave: () => { closeSheet(); if (cur().k === "w") credit(cur(), ((pl.hold || Date.now()) - pl.at) / 1000); finish(true); }, qout: () => { const some = pl.sec.all > 90 || Object.keys(pl.log).length; closeSheet(); stopPl(); if (!some) { delete S.draft; keep(); } render(true); },
    endfin: (v) => { const s = S.ses.find((z) => z.id === v), f = $('#player [data-act="feel"][aria-pressed="true"]'), n = $("#fnote").value.trim(); if (s && (f || n)) { if (f) s.feel = f.dataset.v; if (n) s.note = n; save(); putSes(s); } $("#player").hidden = true; $("#player").innerHTML = ""; behind(false); if (location.hash === "#progreso") render(); else location.hash = "#progreso"; }
  };
  function press(b) { b.parentNode.querySelectorAll("button").forEach((z) => z.setAttribute("aria-pressed", z === b)); }
  function remove(id) { const s = S.ses.find((z) => z.id === id); S.ses = S.ses.filter((z) => z.id !== id); save(); if (s && s.up && cloud.db) cloud.db.doc(cloud.base + "/s-" + id).delete().catch(fail); render(true); }
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-act]"); if (!b) { if (e.target.id === "sheet") closeSheet(); return; }
    const f = ACT[b.dataset.act]; if (!f) return; const r = f(b.dataset.v, b); if (r && b.tagName === "A") e.preventDefault();
  });
  document.addEventListener("change", (e) => { const t = e.target; if (t.dataset.sw) { S[t.dataset.sw] = t.checked; save(); } if (t.id === "dogname") { S.dog.name = t.value.trim(); save(); } });
  document.addEventListener("submit", (e) => { e.preventDefault(); if (e.target.id !== "fmeas") return; const m = { d: today() }; let any = 0; Object.keys(MS).forEach((k) => { const v = num($("#m-" + k).value); if (v > 0) { m[k] = v; any = 1; } }); if (!any) return toast("Escribe al menos una medida"); S.meas.push(m); save(); render(true); toast("Medidas guardadas"); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !$("#sheet").hidden) { if (pl && $('[data-act="qkeep"]')) ACT.qkeep(); else closeSheet(); } if (e.key === "Tab" && !$("#sheet").hidden) { const f = [...$("#sheet").querySelectorAll("button,input,a")]; if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); } } });
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && pl) { wake(true); tick(); } });

  /* ---------- rutas ---------- */
  function render(same) {
    const h = (location.hash || "#hoy").slice(1), v = h.indexOf("ver-") === 0 ? "ver" : VIEWS[h] ? h : "hoy", y = window.scrollY;
    const fx = same && document.activeElement && document.activeElement.dataset ? [document.activeElement.dataset.act, document.activeElement.dataset.v] : null;
    const sc = same ? [...main.querySelectorAll(".scroll")].map((z) => z.scrollLeft) : [];
    main.innerHTML = VIEWS[v](h.slice(4)); main.dataset.v = v;
    document.querySelectorAll("[data-nav]").forEach((a) => { const on = a.dataset.nav === v || (v === "ver" && a.dataset.nav === "rutinas"); if (on) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
    if (same) { window.scrollTo(0, y); main.querySelectorAll(".scroll").forEach((z, i) => { z.scrollLeft = sc[i] || 0; }); if (fx && fx[0]) { const b = [...main.querySelectorAll(`[data-act="${fx[0]}"]`)].find((z) => z.dataset.v === fx[1]); if (b) b.focus({ preventScroll: true }); } } else { window.scrollTo(0, 0); main.focus({ preventScroll: true }); }
    F.watch(main);
  }
  mom = nowMom(); root.dataset.m = mom; dogVars(); drawSync();
  window.addEventListener("hashchange", () => { if (!$("#sheet").hidden) closeSheet(); render(); });
  render(true); startCloud();
}

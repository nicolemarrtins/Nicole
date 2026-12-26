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
  const ORDER = Object.keys(C.DAYS), DUR = { mini: "Express", corto: "Corta", normal: "Normal", full: "Completa" }, DAYN = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];

  /* ---------- estado ---------- */
  const fresh = () => ({ v: 1, ses: [], steps: {}, lv: null, quiet: false, voice: true, sound: true, dur: "normal", pace: true, beat: false, prof: null, swap: {}, dog: { name: "", color: "canela" }, tests: [], meas: [], upd: 0 });
  let S = fresh(), mom = null, filt = "todo", zone = "todo";
  try { const r = JSON.parse(localStorage.getItem(KEY) || "null"); if (r && Array.isArray(r.ses)) S = Object.assign(fresh(), r); } catch (e) {}
  const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };
  const save = () => { S.upd = Date.now(); keep(); pushCfg(); };

  /* ---------- nube privada ---------- */
  const cloud = { col: null, db: null, base: "", st: "local" };
  let cfgT;
  const CFG = ["steps", "lv", "quiet", "voice", "sound", "dur", "pace", "beat", "prof", "swap", "dog", "tests", "meas", "upd"];
  const cfgBody = () => { const o = {}; CFG.forEach((k) => { o[k] = S[k] === undefined ? null : S[k]; }); return clone(o); };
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
        if (cfg && (cfg.upd || 0) > S.upd) { CFG.forEach((k) => { if (cfg[k] !== undefined) S[k] = cfg[k]; }); S.swap = S.swap || {}; S.steps = S.steps || {}; dogVars(); }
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
      const y = window.speechSynthesis; if (!y) return; y.cancel(); duck();
      const u = new SpeechSynthesisUtterance(t), vs = y.getVoices(), v = ["es-VE", "es-419", "es-MX", "es-US", "es-CO", "es-AR"].map((l) => vs.find((z) => z.lang.replace("_", "-") === l)).find(Boolean) || vs.find((z) => /^es/.test(z.lang));
      u.lang = v ? v.lang : "es-MX"; if (v) u.voice = v; u.rate = 1.02; y.speak(u);
    } catch (e) {}
  }
  /* ritmo de fondo hecho aquí mismo: 120 golpes por minuto, un salto de cuerda por golpe */
  const beat = { t: 0, n: 0, at: 0, k: "main", out: null, noise: null };
  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
  function duck() { if (!beat.out) return; const g = beat.out.gain, t = ac.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(.16, t, .05); g.setTargetAtTime(.5, t + 1.1, .3); }
  function blip(type, f0, f1, len, vol, at, cutoff) { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, at); if (f1) o.frequency.exponentialRampToValueAtTime(f1, at + len * .7); g.gain.setValueAtTime(.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + .008); g.gain.exponentialRampToValueAtTime(.0001, at + len); let z = o; if (cutoff) { const q = ac.createBiquadFilter(); q.type = "lowpass"; q.frequency.value = cutoff; o.connect(q); z = q; } z.connect(g); g.connect(beat.out); o.start(at); o.stop(at + len + .02); }
  function hiss(len, vol, at, f) { const b = ac.createBufferSource(), q = ac.createBiquadFilter(), g = ac.createGain(); b.buffer = beat.noise; q.type = f > 4000 ? "highpass" : "bandpass"; q.frequency.value = f; g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(.0001, at + len); b.connect(q); q.connect(g); g.connect(beat.out); b.start(at, Math.random() * .3, len + .02); }
  function beatNote(n, at) {
    const k = beat.k, st = n % 16, bar = (n >> 4) % 4, part = (n >> 6) % 4, rt = [45, 45, 41, 43][bar], on = (l) => l.indexOf(st) >= 0;
    if (k === "cool") { if (st === 0) [0, 7, 12, 16].forEach((i) => blip("sine", hz(rt + 12 + i - (i === 16 && bar < 2 ? 1 : 0)), 0, 2.1, .09, at)); return; }
    const full = k === "main";
    if (full ? st % 4 === 0 : on([0, 8])) blip("sine", 130, 44, .24, full ? .85 : .5, at);
    if (st % 4 === 2) hiss(.05, full ? .2 : .12, at, 8000); else if (full && part > 0 && st % 2) hiss(.025, .07, at, 9500);
    if (full && on([4, 12])) hiss(.14, .24, at, 1700);
    if (on(full ? [0, 3, 6, 10, 11, 14] : [0, 6, 10])) blip("sawtooth", hz(rt), 0, .2, .3, at, full ? 520 : 300);
    if (full && part % 2 && on([0, 3, 6, 9, 12, 14])) blip("triangle", hz(rt + 24 + [0, 7, 12, 10, 7, 3][[0, 3, 6, 9, 12, 14].indexOf(st)]), 0, .26, .13, at);
  }
  function beatFill() { if (!ac) return; if (beat.at < ac.currentTime) beat.at = ac.currentTime + .05; while (beat.at < ac.currentTime + .35) { beatNote(beat.n++, beat.at); beat.at += 60 / 120 / 4; } }
  function beatStop() { clearInterval(beat.t); beat.t = 0; if (beat.out) { const o = beat.out; beat.out = null; try { o.gain.setTargetAtTime(.0001, ac.currentTime, .06); setTimeout(() => o.disconnect(), 400); } catch (e) {} } }
  function beatSet() {
    if (!S.beat || !ac || !pl || pl.pause) return beatStop();
    const s = cur(), w = s && (s.k === "d" ? work(pl.i + 1) : s); beat.k = !w ? "warm" : isFlex(w.x) || w.ph === "cool" ? "cool" : s.k === "d" || w.ph === "warm" || w.x === "olfatea" ? "warm" : "main";
    if (beat.t) return;
    try {
      if (!beat.noise) { beat.noise = ac.createBuffer(1, ac.sampleRate / 2, ac.sampleRate); const d = beat.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
      beat.out = ac.createGain(); beat.out.gain.value = .5; beat.out.connect(ac.destination); beat.n = 0; beat.at = ac.currentTime + .1; beat.t = setInterval(beatFill, 90); beatFill();
    } catch (e) { beatStop(); }
  }
  let wl = null;
  async function wake(on) { try { if (on) wl = await navigator.wakeLock.request("screen"); else if (wl) { await wl.release(); wl = null; } } catch (e) {} }

  /* ---------- plan ---------- */
  const planned = () => S.ses.filter((s) => s.k === "plan");
  const inLv = () => { const n = planned().length; return n < 60 || S.lv != null ? n % 20 : (n - 60) % 20; };
  const level = () => { const n = planned().length; return S.lv != null ? S.lv : n < 60 ? Math.floor(n / 20) : 1 + Math.floor(((n - 60) % 40) / 20); };
  const weekIn = () => Math.floor(inLv() / 5);
  /* reparto: cada sesión tiene un peso según las metas y sale la que va más atrasada */
  const WGT = { gl: { A: 1, D: .3 }, pi: { A: .7, D: .6 }, ab: { C: 1 }, br: { B: 1, D: .2 }, re: { C: .6, D: .6 }, po: { B: .5, E: .6 }, fl: { E: 1 } }, LEGS = "AD";
  const DEFP = () => ({ goals: [], days: ["casa", "paseo", "casa", "paseo", "casa", "casa", "libre"], m: "pm", pain: [], short: false, ts: 0 });
  const prof = () => S.prof || DEFP();
  const setProf = (o) => { S.prof = Object.assign(DEFP(), S.prof || { ts: Date.now() }, o); if (o.goals) S.prof.ts = Date.now(); save(); };
  function queue() { const n = {}, p = prof(), l = planned(); ORDER.forEach((d) => { n[d] = 0; }); l.forEach((s) => { if (s.ref in n && s.ts >= p.ts) n[s.ref]++; }); const z = l[l.length - 1]; return { n: n, last: z ? z.ref : "", at: z ? z.date : "" }; }
  function pick(q, date, gymBefore) {
    const g = prof().goals, w = (d) => 1 + g.reduce((a, k) => a + ((WGT[k] && WGT[k][d]) || 0), 0), near = q.at && parseD(date) - parseD(q.at) < 1.5 * 864e5;
    const sc = (d) => (q.n[d] + .5) / w(d) + (d === q.last ? 9 : 0) + ((near && LEGS.includes(q.last) || gymBefore) && LEGS.includes(d) ? .45 : 0);
    return ORDER.slice().sort((a, b) => sc(a) - sc(b) || ORDER.indexOf(a) - ORDER.indexOf(b))[0];
  }
  const nextDay = () => { const y = ymd(day0(-1)); return pick(queue(), today(), S.ses.some((s) => s.k === "gym" && s.date === y)); };
  /* la semana con nombre y apellido. sim = semana ideal, sin mirar lo hecho */
  function agenda(sim) {
    const p = prof(), q = queue(), m0 = monday(day0()), td = today(), out = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(m0); d.setDate(d.getDate() + i); const k = ymd(d), done = sim ? [] : S.ses.filter((s) => s.date === k), o = { i: i, date: k, type: p.days[i], done: done, id: "" };
      if (o.type === "casa" && (sim || (k >= td && !done.some((s) => s.k === "plan")))) { const b = out[i - 1]; o.id = pick(q, k, b && (sim || b.date >= td ? b.type === "gym" : b.done.some((s) => s.k === "gym"))); q.n[o.id]++; q.last = o.id; q.at = k; }
      out.push(o);
    }
    return out;
  }
  const nowMom = () => { const h = new Date().getHours(); return h >= 4 && h < 12 ? "am" : h < 19 && h >= 12 ? "pm" : "noche"; };
  const dogT = () => S.dog.name || "tu perra", dog = () => esc(dogT());
  function get(id) {
    if (C.DAYS[id]) { const d = C.DAYS[id], lv = level(); return { id: id, k: "plan", t: d.t, d: C.LEVELS[lv].d, f: d.f, g: d.g, warm: d.warm, cool: d.cool, b: C.LEVELS[lv][id], kind: d.kind, quiet: id !== "C" && id !== "D" }; }
    const w = id.indexOf("p-") === 0 && C.WALKS.find((z) => "p-" + z.id === id);
    if (w) return Object.assign({ k: "paseo", f: w.steps[Math.min(1, w.steps.length - 1)][0] === "paseo" && w.steps[2] ? w.steps[2][0].replace(/sentadilla0|pantorrilla/, "paseorapido") : w.steps[0][0], g: "re", kind: "Paseo" }, w, { id: id });
    const s = C.SES.find((z) => z.id === id);
    return s ? Object.assign({ k: "ses", kind: C.MOM[s.m][0] }, s) : null;
  }
  const px = (s) => { const m = /^(\w+) (\d+)(s?)(\/l)?$/.exec(s); return { x: m[1], n: +m[2], sec: !!m[3], l: !!m[4] }; };
  const QUIET = { cuerda: "pasoabierto", cuerdaalt: "marcha", saltitos: "marcha", trote: "paseorapido" };
  const isFlex = (x) => C.EX[x].z[0] === "flex";
  const isSeg = (x) => { const u = C.EX[x].up; return !!u && /tiempo/.test(u[0]); };
  /* cambios: los tuyos, por molestias, por liga corta y sin saltos */
  function safe(y) {
    const p = S.prof;
    for (let k = 0; k < 2; k++) {
      if (p) { p.pain.forEach((z) => { const t = C.PAIN[z] && C.PAIN[z][1]; if (t && t[y]) y = t[y]; }); if (p.short && y === "remo") y = p.pain.includes("espalda") ? "abrir" : "remoinc"; }
      if (S.quiet && QUIET[y]) y = QUIET[y];
    }
    return y;
  }
  const qx = (x) => safe(C.EX[S.swap[x]] ? S.swap[x] : x);
  const r5 = (n) => Math.max(5, Math.round(n / 5) * 5), lastT = (k) => { const h = S.tests.filter((q) => q.k === k); return h.length ? h[h.length - 1].v : 0; };
  function fitEx(s, timed) { // aplica el cambio y ajusta la dosis si pasa de tiempo a repeticiones o de un lado a dos
    const q = px(s), y = qx(q.x); q.o = q.x;
    if (y !== q.x) {
      const l = C.UNI.includes(y);
      if (timed || !C.EX[y].up || (q.sec && isSeg(y))) { if (l !== q.l) q.n = r5(q.n * (l ? .7 : 1.4)); q.sec = q.sec || !C.EX[y].up; }
      else if (isSeg(y)) { q.sec = true; q.n = l ? 20 : 25; }
      else if (q.sec) { q.sec = false; q.n = C.TWO[y] ? 16 : l ? 10 : 12; }
      else { if (l !== q.l) q.n = Math.round(q.n * (l ? .7 : 1.3)); if (!/^(flexion|flexionrod|pica)$/.test(y)) q.n = Math.max(l ? 8 : 12, q.n); }
      q.x = y; q.l = l;
    }
    if (!timed) { // la prueba manda más que la tabla
      const t = q.x === "plancha" ? lastT("plancha") * .6 : q.x === "flexionrod" ? lastT("flex") * .65 : 0;
      if (t) { const n = Math.min(q.n * 1.8, Math.max(q.n * .5, t)); q.n = q.sec ? r5(n) : Math.max(3, Math.round(n)); q.mine = 1; }
    }
    return q;
  }
  const dd = (l) => { const h = {}; return l.filter((q) => (h[q.x] ? false : (h[q.x] = 1))); };
  /* ritmo de cada ejercicio según lo difícil que lo tienes */
  function figOf(x) {
    const u = C.EX[x].up, t = (u && u[S.steps[x] || 0]) || "", e = /aja en (\d)/.exec(t), h = /(?:guanta|pausa) (\d)/.exec(t), b = /(\d) segundos por lado/.exec(t);
    return b ? F.tempo(x, +b[1] * .7, +b[1] * .3, 2) : F.tempo(x, e ? +e[1] : 0, h ? +h[1] : 0, (C.PH[x] || [])[0] === "Baja");
  }
  const repT = (x) => F.T(figOf(x)) / (C.TWO[x] || 1);
  function blocks(p, dur) {
    let b = clone(p.b).filter((z) => dur === "full" || !z.x);
    const wk = weekIn(), few = dur === "corto" || dur === "mini";
    b.forEach((z) => {
      const timedOnly = z.g && z.s === 1;
      if (p.k === "plan" && wk === 0 && z.s >= 3) z.s--;
      if (few) { if (timedOnly) z.k = dur === "mini" ? .45 : .6; else z.s = Math.max(1, Math.min(z.s - 1, z.i && z.i.length === 1 ? Math.ceil(z.s * (dur === "mini" ? .5 : .6)) : dur === "mini" && z.i ? 1 : 2)); }
      if (dur === "full" && p.k === "ses") { if (timedOnly) z.k = 1.3; else z.s++; }
    });
    if (few && !(b[0].s === 1 && b[0].g)) b = b.slice(0, dur === "mini" ? (b[0].i && b[0].i.length > 1 ? 1 : 2) : 3);
    if (p.k === "plan" && S.prof && !few && p.id !== "E") { const l = S.prof.goals.filter((z) => C.EXTRA[z] && !p.g.split(" ").includes(z)), g = l[ORDER.indexOf(p.id) % (l.length || 1)]; if (g) b.push({ t: "Extra: " + C.EXTRA[g][0], s: 3, r: 30, g: C.EXTRA[g][1][level()].slice() }); }
    b.forEach((z) => { if (z.g) z.g = dd(z.g.map((s) => fitEx(s, z.s === 1))); if (z.i) z.i = dd(z.i.map((x) => ({ x: qx(x), o: x }))); });
    /* tope de tiempo: primero quita series, después bloques */
    const cap = { mini: 420, corto: 900, normal: 1800 }[dur], est = (z) => (z.i ? z.s * z.i.length * (z.w + z.d) + (z.s - 1) * z.r : z.s * z.g.reduce((a, q) => a + (q.sec ? q.n * (z.k || 1) + 7 : q.n * repT(q.x) + 9) * (q.l && !C.ALT[q.x] ? 2 : 1), 0) + (z.s - 1) * z.r);
    for (let g = 0; cap && g < 30; g++) {
      if (b.reduce((a, z) => a + est(z) + 30, 0) <= cap) break;
      const m = b.filter((z) => z.s > (dur === "mini" ? 1 : 2) && !(z.g && z.s === 1)).sort((x, y) => est(y) - est(x))[0];
      if (m) m.s--; else if (b.length > 1) b.pop(); else if (b[0].g && b[0].g.length > 2) b[0].g.pop(); else break;
    }
    return b;
  }
  const warmOf = (p, dur, m) => { let w = p.warm ? C.WARM[(dur === "corto" || dur === "mini") && p.warm !== "mat" ? "corto" : p.warm] : []; if (w.length && m === "am" && p.m !== "am" && (dur === "normal" || dur === "full")) w = [C.CAMA].concat(w); return w.map((z) => [z[0], dd(z[1].map((s) => fitEx(s, 1)))]); };
  const coolOf = (p, dur) => { const c = p.cool ? C.COOL[p.cool] : []; return dd((dur === "mini" ? c.slice(0, 1) : c).map((s) => fitEx(s, 1))); };
  /* convierte una sesión en una lista de pasos: t = por tiempo, r = repeticiones, d = descanso, w = cronómetro libre */
  function compile(p, dur, m) {
    const out = [];
    if (p.k === "paseo") {
      p.steps.forEach((s) => out.push(p.free ? { k: "w", x: s[0], ph: "main", lab: p.t, cue: s[1] } : { k: "t", x: S.quiet && QUIET[s[0]] ? QUIET[s[0]] : s[0], sec: s[2], ph: "main", lab: p.t, cue: s[1], walk: 1 }));
      return out;
    }
    const rest = (sec, o) => { if (sec > 0 && out.length && out[out.length - 1].k !== "d") out.push(Object.assign({ k: "d", sec: sec }, o)); };
    const timed = (o, l, gap, ph, lab, ex) => { (l ? [1, 2] : [0]).forEach((sd) => { rest(gap, { soft: 1 }); out.push(Object.assign({ k: "t", side: sd, ph: ph, lab: lab }, o, ex)); }); };
    const warm = warmOf(p, dur, m);
    warm.forEach((w) => w[1].forEach((q) => timed({ x: q.x, o: q.o, sec: q.n }, q.l, 6, "warm", w[0])));
    blocks(p, dur).forEach((b, bi) => {
      if (bi || warm.length) rest(b.g && b.s === 1 ? 8 : bi ? 60 : 30, { blk: b.t });
      for (let r = 1; r <= b.s; r++) {
        if (b.i) b.i.forEach((x, i) => {
          if (r > 1 || i) { const last = i === 0 && b.r; rest(last ? b.r : b.d, { }); }
          out.push({ k: "t", x: x.x, o: x.o, sec: b.w, ph: "main", lab: b.t, set: r, of: b.s, int: b.w + b.d, flip: C.UNI.includes(x.x) && !C.ALT[x.x] });
        });
        else {
          const its = b.g;
          its.forEach((q, i) => {
            if (r > 1 && i === 0) rest(b.r);
            const st = S.steps[q.x] || 0, seg = isSeg(q.x);
            const base = { x: q.x, o: q.o, set: b.s > 1 ? r : 0, of: b.s, last: r === b.s };
            if (q.sec) timed(Object.assign({}, base, { sec: Math.round((q.n * (b.k || 1) + (seg ? st * 5 : 0)) / 5) * 5, seg: seg }), q.l, i || r === 1 ? (b.s === 1 ? 7 : 8) : 0, "main", b.t);
            else (q.l && !C.ALT[q.x] ? [1, 2] : [0]).forEach((sd) => { if (i || sd === 2) rest(sd === 2 ? 6 : 8, { soft: 1 }); out.push(Object.assign({ k: "r", n: q.n, l: q.l, side: sd, ph: "main", lab: b.t }, base)); });
          });
        }
      }
    });
    coolOf(p, dur).forEach((q, i) => { if (!i) rest(20, { blk: "Vuelta a la calma" }); timed({ x: q.x, o: q.o, sec: q.n }, q.l, 7, "cool", "Vuelta a la calma"); });
    return out;
  }
  const stepSec = (s) => (s.k === "r" ? s.n * repT(s.x) + 3 : s.sec || 0);
  const exOf = (st) => { const o = {}; st.forEach((s) => { if (s.ph === "main" && s.x && s.k !== "d" && !s.walk && !isFlex(s.x) && s.side !== 1) (o[s.x] = o[s.x] || []).push(1); }); return o; };
  const minutes = (st) => Math.max(1, Math.round(st.reduce((a, s) => a + stepSec(s), 0) / 60));
  const mins = (id, m) => { const p = get(id); return p.free ? "libre" : minutes(compile(p, S.dur, m || p.m || mom)) + " min"; };
  const least = (list) => list.map((s, i) => ({ s: s, i: i, t: Math.max(0, ...S.ses.filter((z) => z.ref === s.id).map((z) => z.ts)) })).sort((a, b) => a.t - b.t || a.i - b.i)[0].s;
  function rec(m) {
    const td = S.ses.filter((s) => s.date === today()), n = planned().length, P = S.prof, ty = P ? P.days[(new Date().getDay() + 6) % 7] : "", mine = P ? m === P.m : m === "pm", did = td.some((s) => s.k === "plan"), gym = td.some((s) => s.k === "gym");
    if (mine && !did && !gym && ty !== "libre" && ty !== "paseo") return { id: nextDay(), why: ty === "gym" ? "Hoy es día de gym. Si al final no vas, haz esta en casa." : `${P ? "Te toca hoy. " : ""}Sesión ${n + 1} de tu plan. Nivel ${C.LEVELS[level()].n}.` };
    if (mine && !did && !gym && ty === "paseo") { const w = least(C.WALKS.filter((z) => z.m === (m === "noche" ? "noche" : m)).map((z) => ({ id: "p-" + z.id, d: z.d }))); return { id: w.id, why: "Hoy toca salir con " + dogT() + ". " + w.d }; }
    if (m === "pm") {
      if (gym) return { id: "E", why: "Hoy ya fuiste al gym. Toca soltar, no cargar lo mismo otra vez." };
      if (did) return { id: "postura", why: "Ya hiciste la del plan. Si quieres más, esto suma sin cansarte." };
      if (ty === "libre") return { id: "p-calma", why: "Hoy descansas. Moverte suave también ayuda a recuperar." };
      return { id: nextDay(), why: `Sesión ${n + 1} de tu plan. Nivel ${C.LEVELS[level()].n}.` };
    }
    const s = least(C.SES.filter((z) => z.m === m));
    return { id: s.id, why: s.d };
  }

  /* ---------- semana ---------- */
  const week = (off) => { const a = monday(day0((off || 0) * 7)), b = new Date(a); b.setDate(b.getDate() + 7); const x = ymd(a), y = ymd(b); return S.ses.filter((s) => s.date >= x && s.date < y); };
  const zsum = (z, ex) => { Object.keys(ex || {}).forEach((x) => { const e = C.EX[x]; if (e) e.z.forEach((k, i) => { if (C.ZONES[k]) z[k] = (z[k] || 0) + ex[x].length * (i && !(i === 1 && C.DUO.includes(x)) ? .5 : 1); }); }); return z; };
  const lvZ = (z, a) => { const o = {}; Object.keys(z).forEach((k) => { o[k] = z[k] <= 0 ? 0 : z[k] < a[0] ? 1 : z[k] < a[1] ? 2 : z[k] < a[2] ? 3 : 4; }); return o; };
  const WKZ = [4, 8, 12], SEZ = [2, 4, 6];
  function totals(list) {
    const t = { fza: 0, cardio: 0, flex: 0, z: {} };
    list.forEach((s) => { if (s.fza) t.fza++; t.cardio += s.cardio || 0; t.flex += s.flex || 0; zsum(t.z, s.ex); });
    t.cardio = Math.round(t.cardio); t.flex = Math.round(t.flex); return t;
  }
  function streak() { let n = 0; for (let i = 0; i > -200; i--) { const c = week(i).length; if (c >= 2) n++; else if (i < 0) break; } return n; }

  /* ---------- piezas ---------- */
  const chips = (act, map, cur, label) => `<div class="chips" role="group" aria-label="${label}">${Object.keys(map).map((k) => `<button type="button" data-act="${act}" data-v="${k}" aria-pressed="${k === cur}">${Array.isArray(map[k]) ? map[k][0] : map[k]}</button>`).join("")}</div>`;
  const card = (id, m) => { const p = get(id); return `<a class="card" href="#ver-${id}"><span class="thumb">${F.svg(p.f)}</span><span class="ct"><b>${esc(p.t)}</b><small>${mins(id, m)}${p.quiet && p.m !== "noche" && p.k === "ses" ? ", sin ruido" : ""}</small></span></a>`; };
  const bar = (n, v, g, u) => `<div class="goal"><span>${n}</span><b>${v}<i> de ${g}${u}</i></b><div class="track"><i style="width:${Math.min(100, 100 * v / g)}%"></i></div></div>`;
  const multi = (act, map, on, label) => `<div class="chips" role="group" aria-label="${label}">${Object.keys(map).map((k) => `<button type="button" data-act="${act}" data-v="${k}" aria-pressed="${on.includes(k)}">${map[k]}</button>`).join("")}</div>`;
  const durs = (id, m) => { const o = {}; Object.keys(DUR).forEach((k) => { o[k] = `${DUR[k]}, ${minutes(compile(get(id), k, m))} min`; }); return chips("dur", o, S.dur, "Duración"); };
  const DI = {
    casa: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11.500L12 4l9 7.500V20a1 1 0 01-1 1h-5v-6H9v6H4a1 1 0 01-1-1z"/></svg>',
    gym: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 10h3v4H2zM19 10h3v4h-3zM5.500 6.500H9v11H5.500zM15 6.500h3.500v11H15zM9 10.700h6v2.600H9z"/></svg>',
    paseo: '<svg viewBox="0 0 24 24" aria-hidden="true"><ellipse cx="5.500" cy="11" rx="2.200" ry="2.900"/><ellipse cx="9.700" cy="6.500" rx="2.200" ry="3"/><ellipse cx="14.300" cy="6.500" rx="2.200" ry="3"/><ellipse cx="18.500" cy="11" rx="2.200" ry="2.900"/><path d="M12 11.500c3 0 5.500 3.200 5.500 5.700 0 2-1.500 2.800-3 2.800-1 0-1.600-.5-2.500-.5s-1.500.5-2.500.5c-1.500 0-3-.8-3-2.800 0-2.500 2.500-5.700 5.500-5.700z"/></svg>',
    libre: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.500A8.500 8.500 0 119.500 4a7 7 0 0010.500 10.500z"/></svg>'
  };
  /* mapa del cuerpo con sus cifras: el color nunca va solo */
  function muscles(z, steps, unit, note) {
    const l = Object.keys(z).filter((k) => z[k] > 0).sort((a, b) => z[b] - z[a]), n = (v) => es(Math.round(v * 2) / 2);
    return `<div class="mus"><div class="mm">${F.body(lvZ(z, steps), "Mapa del cuerpo: " + (l.map((k) => C.ZONES[k] + " " + n(z[k])).join(", ") || "sin series todavía"))}</div><div><ul class="mlist">${l.map((k) => `<li><i class="k${lvZ(z, steps)[k]}"></i><span>${C.ZONES[k]}</span><b>${n(z[k])}</b></li>`).join("") || '<li class="none">Sin series todavía. Tu próxima sesión de fuerza pinta el mapa.</li>'}</ul><p class="scale">${[1, 2, 3, 4].map((k) => `<span><i class="k${k}"></i>${k === 1 ? "menos de " + steps[0] : k === 4 ? steps[2] + " o más" : "desde " + steps[k - 2]}</span>`).join("")}</p><p class="how">${unit}</p>${note || ""}</div></div>`;
  }
  const VIEWS = {};

  VIEWS.hoy = () => {
    const r = rec(mom), p = get(r.id), hi = { am: "Buenos días", pm: "Buenas tardes", noche: "Buenas noches" }[nowMom()], w = week(), t = totals(w), m0 = monday(day0());
    const td = S.ses.filter((s) => s.date === today()), others = C.SES.filter((s) => s.m === mom && s.id !== r.id), nd = nextDay(), dr = S.draft && S.draft.v === 2 && Date.now() - S.draft.at < 6 * 36e5 ? S.draft : null;
    const ag = agenda(), P = S.prof;
    const daysH = ag.map((o, i) => { const ok = o.done.length, ty = P ? (o.type) : ""; return `<li class="${o.date === today() ? "now " : ""}${ok ? "ok" : ""}"><span>${"LMXJVSD"[i]}</span><i title="${ok ? "Hecho" : P ? C.DAYT[ty] : ""}">${ok ? CHECK : P ? DI[ty] : parseD(o.date).getDate()}</i></li>`; }).join("");
    const soon = P ? ag.filter((o) => o.date > today() && o.type !== "libre").slice(0, 3) : [];
    const walks = C.WALKS.filter((z) => z.m === mom || !z.m).concat(C.WALKS.filter((z) => z.m && z.m !== mom));
    return `<section class="hero"><div class="ht"><p class="hi">${hi}. ¿Para cuándo es?</p>${chips("mom", C.MOM, mom, "Momento del día")}
      <h1>${esc(p.t)}</h1><p class="why">${esc(r.why)}</p>
      <div class="go"><button type="button" class="big" data-act="start" data-v="${r.id}">Empezar, ${mins(r.id, mom)}</button><a class="txt" href="#ver-${r.id}">Ver qué trae</a></div>
      ${p.k === "paseo" ? "" : durs(r.id, mom)}</div><div class="hs">${F.svg(p.f, { rich: 1, trail: 1, label: p.t })}</div></section>
      ${dr ? `<section class="band resume"><p><b>Dejaste a medias ${esc(get(dr.id) ? get(dr.id).t : "")}</b></p><button type="button" data-act="resume">Seguir</button><button type="button" class="txt" data-act="dropdraft">Descartar</button></section>` : ""}
      ${P ? "" : `<section class="band tune"><div><h2>Haz este plan tuyo</h2><p>Dime qué quieres notar primero, qué días vas al gym y si algo te molesta. La app arma tu semana.</p></div><a class="btn" href="#plan">Armar mi plan</a></section>`}
      <section class="band week"><h2>Tu semana</h2><ol class="days">${daysH}</ol>${soon.length ? `<ul class="soon">${soon.map((o) => { const id = o.type === "casa" ? o.id : ""; return `<li><b>${DAYN[o.i]}</b>${id ? `<a href="#ver-${id}">${C.DAYS[id].t}</a><small>${mins(id, P.m)}</small>` : `<span>${o.type === "gym" ? "Gym" : "Paseo con " + dog()}</span>`}</li>`; }).join("")}</ul>` : ""}<div class="goals">${bar("Fuerza", t.fza, 3, " sesiones")}${bar("Cardio", t.cardio, 150, " min")}${bar("Flexibilidad", t.flex, 30, " min")}</div>
      <div class="quick"><button type="button" data-act="gym">${td.some((s) => s.k === "gym") ? "Gym de hoy, anotado" : "Fui al gym"}</button><button type="button" data-act="logwalk">Ya salí con ${dog()}</button>${P ? '<a class="txt" href="#plan">Cambiar mi plan</a>' : ""}</div></section>
      <section class="band"><h2>${{ am: "Más para la mañana", pm: "Más para la tarde", noche: "Más para la noche" }[mom]}</h2><div class="cards">${(P ? r.id !== nd && !td.some((s) => s.k === "plan") : mom !== "pm" && nd !== r.id) ? card(nd, mom).replace("<small>", "<small>La que sigue en tu plan, ") : ""}${others.map((s) => card(s.id, mom)).join("")}</div></section>
      <section class="dogs"><div class="ds">${F.svg(mom === "noche" ? "olfatea" : "paseorapido", { label: "Paseo con la perra" })}</div><div class="dt"><h2>Sal con ${dog()}</h2><p>También es entreno: cuenta como cardio y ella gasta energía contigo.</p><ul>${walks.map((z) => `<li><a href="#ver-p-${z.id}"><b>${z.t}</b><small>${mins("p-" + z.id)}</small></a></li>`).join("")}</ul></div></section>`;
  };
  const CHECK = '<svg viewBox="0 0 24 24" aria-label="Hecho"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  const itemRow = (q, txt, extra) => `<button type="button" class="row" data-act="ex" data-v="${q.x}" data-o="${q.o || q.x}"><span class="thumb">${F.svg(q.x)}</span><span class="ct"><b>${C.EX[q.x].n}</b><small>${txt}</small>${extra || ""}${q.mine ? "<em>Ajustado a tu prueba</em>" : q.o && q.o !== q.x ? `<em>En vez de ${C.EX[q.o].n.toLowerCase()}</em>` : ""}</span></button>`;
  const dose = (q, k) => (q.sec ? Math.round(q.n * (k || 1) / 5) * 5 + " s" : q.n + " repeticiones") + (q.l ? " por lado" : "");
  const upTag = (x) => { const n = S.steps[x] || 0, u = C.EX[x].up; return n && u ? `<em>Hoy: ${u[n].charAt(0).toLowerCase() + u[n].slice(1)}</em>` : ""; };
  VIEWS.ver = (id) => {
    const p = get(id); if (!p) return VIEWS.hoy();
    const m = p.m || mom, st = compile(p, S.dur, m), kit = st.filter((s) => s.x).map((s) => C.EX[s.x].eq).join(" "), eq = [["liga", /liga/i], ["mancuernas", /mancuerna/i], ["cuerda", /cuerda/i], ["bloque", /bloque/i], ["una pared libre", /pared/i]].filter((q) => q[1].test(kit)).map((q) => q[0]);
    let body;
    if (p.k === "paseo") body = p.free ? "" : `<section class="band"><h2>Cómo va</h2><ol class="strip">${p.steps.map((s) => `<li class="w-${s[0] === "paseorapido" || s[0] === "trote" ? "hi" : s[0] === "paseo" || s[0] === "olfatea" ? "lo" : "ex"}" style="flex-grow:${s[2]}" title="${s[1]}, ${mmss(s[2])}"></li>`).join("")}</ol><p class="keyl"><span class="w-hi">Rápido</span><span class="w-lo">Suave</span>${p.id === "p-fuerza" ? '<span class="w-ex">Ejercicio</span>' : ""}</p><ol class="plain">${groupWalk(p.steps).map((g) => `<li><b>${g[0]}</b> ${g[1]}</li>`).join("")}</ol></section>`;
    else {
      const W = warmOf(p, S.dur, m), Z = zsum({}, exOf(st));
      body = (Object.keys(Z).length > 1 ? `<section class="band works"><h2>Qué trabaja</h2>${muscles(Z, SEZ, "Series de esta sesión. Un músculo que ayuda cuenta media.")}</section>` : "") + (W.length ? `<section class="band warm"><h2>Calentamiento, ${minutes(st.filter((s, i) => s.ph === "warm" || (s.k === "d" && st[i + 1] && st[i + 1].ph === "warm")))} min</h2>${W.map((q) => `<h3>${q[0]}</h3><div class="rows">${q[1].map((s) => itemRow(s, dose(s))).join("")}</div>`).join("")}</section>` : "")
        + `<section class="band">${blocks(p, S.dur).map((b) => `<div class="blk"><h2>${b.t}</h2><p class="how">${b.i ? `${b.s} ${b.i.length > 1 ? "vueltas" : "veces"}: ${b.w} s de trabajo y ${b.d} s de descanso` : b.s > 1 ? `${b.s} ${b.g.length > 1 ? "rondas seguidas" : "series"}, ${b.r} s de descanso` : "Una vuelta, sin prisa"}</p><div class="rows">${b.i ? b.i.map((x) => itemRow(x, b.w + " s")).join("") : b.g.map((s) => itemRow(s, dose(s, b.k), upTag(s.x))).join("")}</div></div>`).join("")}${p.k === "plan" && weekIn() === 3 && id !== "E" ? '<p class="note">Última semana del nivel: en la última serie de cada ejercicio, llega hasta donde la técnica aguante.</p>' : ""}</section>`
        + (p.cool ? `<section class="band cool"><h2>Vuelta a la calma</h2><div class="rows">${coolOf(p, S.dur).map((s) => itemRow(s, dose(s))).join("")}</div></section>` : "");
    }
    return `<section class="hero ver"><div class="ht"><a class="back" href="#rutinas" data-act="back">Volver</a><h1>${esc(p.t)}</h1><p class="why">${esc(p.d)}</p>${p.free ? "" : `<p class="why">${p.k === "paseo" ? `<b>${minutes(st)} min.</b> Lleva agua, bolsas y correa` : "Ten a mano: mat" + (eq.length ? ", " + eq.join(", ") : "")}.</p>`}
      <div class="go"><button type="button" class="big" data-act="start" data-v="${id}">Empezar</button></div>${p.k === "paseo" ? "" : durs(id, m)}</div><div class="hs">${F.svg(p.f, { rich: 1, trail: 1, label: p.t })}</div></section>${body}`;
  };
  function groupWalk(st) { // junta los tramos repetidos en una línea
    const L = (s) => `${s[1].charAt(0).toLowerCase() + s[1].slice(1)}`, T = (n) => (n < 60 ? n + " s" : Math.floor(n / 60) + " min" + (n % 60 ? " " + (n % 60) + " s" : "")), out = []; let i = 0;
    while (i < st.length) { let best = 1, len = 1; for (let l = 1; l <= 8; l++) { let r = 1; while (i + (r + 1) * l <= st.length && st.slice(i, i + l).every((s, j) => s[1] === st[i + r * l + j][1] && s[2] === st[i + r * l + j][2])) r++; if (r > 1 && r * l > best * len) { best = r; len = l; } } const g = st.slice(i, i + len); out.push(best > 1 ? [best + " veces:", g.map((s) => T(s[2]) + " " + L(s)).join(", ")] : [T(g[0][2]), L(g[0])]); i += best * len; }
    return out;
  }

  VIEWS.plan = () => {
    const p = prof(), ag = agenda(true), home = ag.filter((o) => o.type === "casa"), Z = {}; let min = 0;
    home.forEach((o) => { const st = compile(get(o.id), S.dur, p.m); zsum(Z, exOf(st)); min += minutes(st); });
    const top = p.goals.map((g) => C.GOALS[g].toLowerCase()), pain = {}; Object.keys(C.PAIN).forEach((k) => { pain[k] = C.PAIN[k][0]; }); pain.saltar = "Saltar";
    const swaps = Object.keys(S.swap).filter((k) => C.EX[k] && C.EX[S.swap[k]]);
    return `<section class="band lead"><h1>Tu plan a medida</h1><p>Toca lo que va contigo. Se guarda solo y puedes cambiarlo cuando quieras.</p></section>
      <section class="band make"><h2>¿Qué quieres notar primero?</h2><p>Elige hasta tres. Salen más veces en tu semana y suman un bloque extra los días que no tocan.</p>${multi("goal", C.GOALS, p.goals, "Metas")}</section>
      <section class="band make"><h2>Tu semana</h2><ol class="wkp">${ag.map((o) => `<li class="t-${o.type}"><label for="day${o.i}">${DAYN[o.i]}</label><select id="day${o.i}" data-day="${o.i}">${Object.keys(C.DAYT).map((k) => `<option value="${k}" ${k === o.type ? "selected" : ""}>${C.DAYT[k]}</option>`).join("")}</select><span class="ic">${DI[o.type]}</span><span class="w">${o.id ? C.DAYS[o.id].t : o.type === "gym" ? "Lo de tu gym" : o.type === "paseo" ? "Con " + dog() : "Recuperar"}</span></li>`).join("")}</ol></section>
      <section class="band make two"><div><h2>¿Cuándo entrenas en casa?</h2>${chips("pm", { am: "Mañana", pm: "Tarde", noche: "Noche" }, p.m, "Hora habitual")}</div><div><h2>¿Cuánto rato?</h2>${chips("dur", DUR, S.dur, "Duración")}</div>
      <div><h2>¿Algo te molesta?</h2><p>Cambio esos ejercicios por otros que lo cargan menos.</p>${multi("pain", pain, p.pain.concat(S.quiet ? ["saltar"] : []), "Molestias")}${p.pain.length ? '<p class="how">Esto no trata una lesión. Si duele al empezar o va a más, consulta con fisioterapia.</p>' : ""}</div><div><h2>¿Tus ligas son cortas?</h2><p>Las cortas llegan justo alrededor de los muslos. No alcanzan para remar con los pies.</p>${chips("short", { si: "Todas cortas", no: "Tengo una larga" }, p.short ? "si" : "no", "Largo de las ligas")}</div></section>
      <section class="band works"><h2>${home.length ? `Así queda: ${home.length} ${home.length === 1 ? "sesión" : "sesiones"} en casa, ${min >= 60 ? Math.floor(min / 60) + " h " + (min % 60 ? min % 60 + " min" : "") : min + " min"} en total` : "Sin días en casa por ahora"}</h2>${home.length ? muscles(Z, WKZ, `Series por semana en casa. La investigación apunta a unas 10 por músculo${top.length ? `. Tu prioridad: ${top.join(", ")}` : ""}.`) : "<p>Pon al menos un día “En casa” para ver tu semana.</p>"}
      ${swaps.length ? `<h3>Ejercicios que cambiaste</h3><ul class="hist">${swaps.map((k) => `<li><div><b>${C.EX[S.swap[k]].n}</b><small>en vez de ${C.EX[k].n.toLowerCase()}</small></div><button type="button" class="txt" data-act="unswap" data-v="${k}">Volver al original</button></li>`).join("")}</ul>` : ""}<div class="go"><button type="button" class="btn" data-act="planok">Ver mi sesión de hoy</button></div></section>`;
  };

  VIEWS.rutinas = () => {
    const lv = level(), inl = inLv(), nd = nextDay();
    const F1 = Object.assign({ todo: "Todas", am: "Mañana", pm: "Tarde", noche: "Noche", perra: "Con la perra" }, C.GOALS);
    const all = C.SES.map((s) => s.id).concat(C.WALKS.map((w) => "p-" + w.id)).filter((id) => { const p = get(id); return filt === "todo" || p.m === filt || (filt === "perra" ? p.k === "paseo" : p.g.split(" ").includes(filt)); });
    const Z = Object.assign({ todo: "Todos" }, C.ZONES, { cardio: "Cardio", flex: "Flexibilidad" });
    const exs = Object.values(C.EX).filter((e) => zone === "todo" || e.z.includes(zone));
    return `<section class="band lead"><h1>Tu plan de 12 semanas</h1><ol class="lv">${C.LEVELS.map((l, i) => `<li class="${i === lv ? "now" : i < lv ? "ok" : ""}"><b>${l.n}</b><small>${l.w}</small><div class="track"><i style="width:${i < lv ? 100 : i === lv ? Math.max(0, inl) * 5 : 0}%"></i></div></li>`).join("")}</ol><p>${C.LEVELS[lv].d}</p><a class="btn" href="#plan">${S.prof ? "Cambiar mi plan a medida" : "Armar mi plan a medida"}</a>
      <div class="cards">${ORDER.map((d) => card(d, "pm").replace("<small>", `<small>${d === nd ? "<mark>Sigue esta</mark> " : ""}${C.DAYS[d].kind}, `)).join("")}</div></section>
      <section class="band"><h2>Rutinas sueltas</h2><div class="scroll">${chips("filt", F1, filt, "Filtrar rutinas")}</div><div class="cards">${all.map((id) => card(id)).join("") || "<p>No hay rutinas con ese filtro.</p>"}</div></section>
      <section class="band"><h2>Todos los movimientos</h2><div class="scroll">${chips("zone", Z, zone, "Filtrar ejercicios")}</div><div class="lib">${exs.map((e) => `<button type="button" data-act="ex" data-v="${e.id}"><span class="thumb">${F.svg(e.id)}</span><b>${e.n}</b></button>`).join("")}</div></section>`;
  };

  const bestOf = (x) => S.ses.filter((s) => s.ex && s.ex[x] && s.ex[x].length).map((s) => ({ v: Math.max(...s.ex[x]), d: s.date }));
  let wkSel = -1;
  function weeks() { // hasta 12 semanas de minutos
    const f = S.ses.length ? monday(parseD(S.ses.reduce((a, s) => (s.date < a ? s.date : a), today()))) : monday(day0()), n = Math.min(12, Math.max(6, Math.round((monday(day0()) - f) / 6048e5) + 1));
    return Array.from({ length: n }, (_, i) => { const o = i - n + 1, l = week(o), z = zsum({}, {}); l.forEach((s) => zsum(z, s.ex)); return { off: o, d: monday(day0(o * 7)), n: l.length, min: l.reduce((a, s) => a + (s.min || 0), 0), set: l.reduce((a, s) => a + Object.values(s.ex || {}).reduce((q, e) => q + e.length, 0), 0) }; });
  }
  function weekChart() {
    const w = weeks(), top = Math.max(60, ...w.map((q) => q.min)), mx = Math.ceil(top / 60) * 60, i = wkSel < 0 || wkSel >= w.length ? w.length - 1 : wkSel, q = w[i], dm = (d) => d.toLocaleDateString("es", { day: "numeric", month: "short" });
    return `<p class="wkd" aria-live="polite"><b>${q.min} min</b> ${q.off === 0 ? "esta semana" : "la semana del " + dm(q.d)}: ${q.n} ${q.n === 1 ? "sesión" : "sesiones"}, ${q.set} series</p><div class="wk"><span class="gl" style="bottom:100%">${mx} min</span><span class="gl" style="bottom:50%">${mx / 2}</span><ol>${w.map((z, k) => `<li><button type="button" data-act="wk" data-v="${k}" aria-pressed="${k === i}" aria-label="Semana del ${dm(z.d)}: ${z.min} minutos, ${z.n} sesiones, ${z.set} series" title="${dm(z.d)}: ${z.min} min"><i style="height:${100 * z.min / mx}%"></i></button><small>${k === w.length - 1 ? "Hoy" : (w.length - 1 - k) % 2 ? "" : dm(z.d)}</small></li>`).join("")}</ol></div>`;
  }
  const KN = { plan: "Plan", ses: "Rutina", paseo: "Paseo", gym: "Gym" };
  VIEWS.progreso = () => {
    const w = totals(week()), a = monday(day0(-28)), td = today(), st = streak(), all = S.ses.slice().reverse(), n = S.ses.length, min = S.ses.reduce((q, s) => q + (s.min || 0), 0);
    const cal = Array.from({ length: 35 }, (_, i) => { const d = new Date(a); d.setDate(d.getDate() + i); const k = ymd(d), l = S.ses.filter((s) => s.date === k), kind = l.some((s) => s.fza) ? "f" : l.some((s) => s.k === "paseo") ? "p" : l.length ? "x" : ""; return `<li class="${kind ? "k" + kind : ""}${k === td ? " now" : ""}${k > td ? " fut" : ""}" title="${k}${l.length ? ": " + esc(l.map((s) => s.t).join(", ")) : ""}">${d.getDate()}</li>`; }).join("");
    const less = Object.keys(C.ZONES).sort((q, z) => (w.z[q] || 0) - (w.z[z] || 0))[0], ZG = { gl: "gluteos", qu: "piernas", ha: "piernas", ca: "piernas", ab: "abdomen", es: "postura", ho: "brazos", bi: "brazos", tr: "brazos", pe: "brazos" }, fix = get(ZG[less]);
    const gains = Object.keys(C.EX).map((x) => { const h = bestOf(x); return { x: x, h: h, d: h.length > 1 ? (Math.max(...h.map((q) => q.v)) - h[0].v) / Math.max(1, h[0].v) : 0 }; }).filter((q) => q.d > 0 || S.steps[q.x]).sort((q, z) => z.d - q.d).slice(0, 8);
    const am = S.ses.filter((s) => s.mom === "am" && s.feel), amE = am.filter((s) => s.feel === "Con energía").length;
    return `<section class="band lead prog"><h1>${n ? (st > 1 ? `${st} semanas seguidas moviéndote` : "Ya empezaste") : "Aquí vas a ver tu cambio"}</h1><div class="kpi"><p><b>${n}</b>sesiones</p><p><b>${Math.round(min / 6) / 10 >= 1 ? es(min / 60) + " h" : min + " min"}</b>en movimiento</p><p><b>${S.ses.filter((s) => s.k === "paseo").length}</b>paseos</p>${am.length > 2 ? `<p><b>${amE} de ${am.length}</b>mañanas con energía al terminar</p>` : ""}</div>
      <ol class="cal"><li class="h">L</li><li class="h">M</li><li class="h">X</li><li class="h">J</li><li class="h">V</li><li class="h">S</li><li class="h">D</li>${cal}</ol><p class="keyl"><span class="kf">Fuerza</span><span class="kp">Paseo</span><span class="kx">Otra rutina</span></p></section>
      <section class="band"><h2>Minutos por semana</h2>${weekChart()}</section>
      <section class="band works"><h2>Tu cuerpo esta semana</h2>${muscles(w.z, WKZ, "Series de los últimos días, de lunes a hoy. Apunta a unas 10 por músculo. El gym no suma aquí porque no sé qué hiciste.", w.fza ? `<p><b>Lo que menos llevas:</b> ${C.ZONES[less].toLowerCase()}. <a href="#ver-${fix.id}">Suma ${fix.t}</a></p>` : "")}</section>
      ${gains.length ? `<section class="band"><h2>Lo que ya puedes hacer</h2><ul class="gains">${gains.map((g) => { const a = g.h[0], b = Math.max(...g.h.map((q) => q.v)), u = isSeg(g.x) ? " s" : ""; return `<li><button type="button" class="row" data-act="ex" data-v="${g.x}"><span class="thumb">${F.svg(g.x)}</span><span class="ct"><b>${C.EX[g.x].n}</b><small>${g.d > 0 ? `De ${a.v}${u} a <strong>${b}${u}</strong>` : a ? `Mejor marca: <strong>${b}${u}</strong>` : "Lista para la próxima"}</small>${upTag(g.x).replace("Hoy: ", "Más difícil: ")}</span></button></li>`; }).join("")}</ul></section>` : ""}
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
      ${sw("quiet", "Sin saltos", "Cambia la cuerda y los saltos por versiones que no suenan ni golpean.")}${sw("pace", "Cuenta conmigo", "La figura marca cada repetición y la app cuenta en voz alta. Sin esto, tú vas a tu ritmo y tocas Hecho.")}${sw("beat", "Ritmo de fondo", "Música simple a 120 golpes por minuto. Quítala si ya pones la tuya.")}${sw("voice", "Voz", "Dice cada ejercicio, cuenta y avisa cuándo descansar.")}${sw("sound", "Sonidos", "Cuenta atrás de tres segundos y cambios.")}
      <h2>Tu plan</h2><p>Metas, días de gym, molestias y tipo de liga.</p><div class="go"><a class="btn" href="#plan">Abrir mi plan a medida</a></div><h2>Tu perra</h2><label class="fld">Nombre<input id="dogname" maxlength="20" autocomplete="off" value="${esc(S.dog.name)}" placeholder="Como la llamas"></label>${chips("dogc", DOGS, S.dog.color, "Color")}<div class="dogprev">${F.svg("paseo")}</div>
      <h2>Nivel</h2><p>Sube solo cada 20 sesiones del plan. Cámbialo si te queda fácil o difícil.</p>${chips("lv", { auto: "Automático", n0: "Base", n1: "Fuerte", n2: "Definir" }, S.lv == null ? "auto" : "n" + S.lv, "Nivel")}
      <h2>Copia de seguridad</h2><p>Copia este texto y guárdalo donde quieras. Para recuperar tus datos en otro teléfono, pégalo aquí.</p><textarea id="bk" rows="3" spellcheck="false" aria-label="Texto de la copia"></textarea><div class="go"><button type="button" data-act="copy">Copiar mis datos</button><button type="button" class="txt" data-act="paste">Recuperar de lo pegado</button></div></section>`;
  };

  /* ---------- hoja ---------- */
  let sheetBack = null;
  function sheet(h) { const el = $("#sheet"); if (el.hidden) sheetBack = document.activeElement; el.innerHTML = `<div class="sb" role="dialog" aria-modal="true"><button type="button" class="x" data-act="close" aria-label="Cerrar">${X}</button>${h}</div>`; el.hidden = false; F.watch(el); $(".x", el).focus(); }
  function closeSheet() { clearInterval(tst.t); $("#sheet").hidden = true; $("#sheet").innerHTML = ""; if (sheetBack && sheetBack.isConnected) sheetBack.focus(); }
  const X = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>';
  const OUT = ["paseo", "paseorapido", "trote", "olfatea"];
  function options(x, o) { // mismo músculo; con la sesión en marcha, solo los que encajan sin mover el orden
    const e = C.EX[x], used = pl ? pl.st.map((s) => s.x) : [];
    if (OUT.includes(x)) return [];
    return Object.values(C.EX).filter((z) => z.id !== x && z.id !== o && (z.z.includes(e.z[0]) || e.z.includes(z.z[0])) && !OUT.includes(z.id) && !!z.up === !!e.up && safe(z.id) === z.id && (!pl || (C.UNI.includes(z.id) === C.UNI.includes(x) && !C.ALT[z.id] === !C.ALT[x] && isSeg(z.id) === isSeg(x) && !used.includes(z.id)))).sort((a, b) => (b.z[0] === e.z[0]) - (a.z[0] === e.z[0])).slice(0, 8).map((z) => z.id);
  }
  function exSheet(x, o) {
    o = o || x;
    const e = C.EX[x], n = S.steps[x] || 0, op = options(x, o), h = bestOf(x), u = isSeg(x) ? " s" : "";
    sheet(`<div class="bigfig">${F.svg(figOf(x), { trail: 1, label: e.n })}</div><div class="sp"><h2>${e.n}</h2>${e.eq ? `<p class="how">${e.eq}</p>` : ""}<ol>${e.how.map((q) => `<li>${q}</li>`).join("")}</ol><p><b>Lo sientes en:</b> ${e.feel}</p>
      ${F.bad(x) ? `<div class="no"><div class="nf">${F.svg(x + "!", { label: "Error típico" })}</div><p><b>Así no</b>${e.avoid}</p></div>` : `<p><b>Evita:</b> ${e.avoid}</p>`}
      ${h.length ? `<h3>Tus marcas</h3><p class="val"><b>${Math.max(...h.map((q) => q.v))}${u}</b> mejor serie${h.length > 1 ? `, empezaste con ${h[0].v}${u}` : ""}</p>${h.length > 1 ? spark(h) : ""}` : ""}
      ${op.length || o !== x ? `<h3>Cambiar por otro</h3><div class="swaps">${o !== x && !pl ? `<button type="button" data-act="unswap" data-v="${o}"><span class="thumb">${F.svg(o)}</span><b>Volver a ${C.EX[o].n.toLowerCase()}</b></button>` : ""}${op.map((z) => `<button type="button" data-act="swap" data-v="${z}" data-o="${o}" data-x="${x}"><span class="thumb">${F.svg(z)}</span><b>${C.EX[z].n}</b></button>`).join("")}</div>` : ""}
      ${e.up ? `<h3>Qué tan difícil</h3><ol class="ups">${e.up.map((q, i) => `<li><button type="button" data-act="up" data-x="${x}" data-o="${o}" data-v="${i}" aria-pressed="${i === n}">${q}</button></li>`).join("")}</ol>` : ""}</div>`);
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
  let pl = null, fin = null;
  const behind = (on) => { document.body.classList.toggle("playing", on); document.querySelectorAll(".top,main,.tabbar").forEach((z) => { z.inert = on; }); };
  const EN = { warm: "Calentamiento", main: "", cool: "Vuelta a la calma" };
  function begin(id, dr) {
    const p = get(id); if (!p) return;
    audioOn(); wake(true);
    const m = p.m || mom, dur = dr ? dr.dur : S.dur, st = compile(p, dur, m);
    pl = { p: p, m: m, dur: dur, st: st, i: -1, log: dr ? dr.log : {}, ask: dr ? dr.ask || [] : [], mv: dr ? dr.mv || [] : [], sec: dr ? dr.sec : { cardio: 0, flex: 0, all: 0 }, end: 0, left: 0, pause: false, lt: Date.now() };
    behind(true); $("#player").hidden = false; $("#player").innerHTML = "";
    to(dr ? Math.min(dr.i, st.length - 1) : 0); clearInterval(pl.iv); pl.iv = setInterval(tick, 100);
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
    pl.fl = 0; pl.ph = ""; pl.maxi = s.k === "r" && s.last && pl.p.k === "plan" && weekIn() === 3;
    if (s.k === "r") { pl.reps = S.pace ? 0 : s.n; pl.rt = Date.now() + (pl.i && pl.st[pl.i - 1].k === "d" ? 3000 : 5000); }
    S.draft = { v: 2, id: pl.p.id, dur: pl.dur, i: pl.i, log: pl.log, ask: pl.ask, mv: pl.mv, sec: pl.sec, at: Date.now() }; keep();
    if (!start || now + 1500 > Date.now()) speak(s);
    drawPlayer(); beatSet();
  }
  const clk = () => ((pl.pause ? pl.hold : Date.now()) - pl.rt) / 1000;
  function speak(s) {
    if (s.k === "d") { const n = work(pl.i + 1); if (n) say((s.soft ? "" : s.blk ? s.blk + ". " : "Descansa. ") + (s.soft && !n.side ? "" : "Sigue ") + C.EX[n.x].n + (n.side ? ", " + sideT(n) : "")); }
    else if (s.k === "r") { const u = C.EX[s.x].up, n = S.steps[s.x] || 0; say(`${s.side ? sideT(s) : C.EX[s.x].n}, ${pl.maxi ? "todas las que salgan" : s.n + " repeticiones"}${u && n && s.side !== 2 ? ". " + u[n] : ""}`); }
    else if (s.walk || s.k === "w") say(s.cue); else { tone(1046, .35); if (!pl.st[pl.i - 1] || pl.st[pl.i - 1].k !== "d") say(C.EX[s.x].n); }
  }
  const push = (x, v) => { (pl.log[x] = pl.log[x] || []).push(v); };
  function doneStep(s) {
    if (s.k === "t") { credit(s, s.sec); if (s.ph === "main" && !isFlex(s.x) && s.side !== 1 && !s.walk) push(s.x, s.sec); }
    if (s.k === "d") pl.sec.all += s.sec;
    if (s.k === "r") { credit(s, stepSec(s) * Math.min(1.5, pl.reps / s.n)); if (pl.reps && s.side !== 1) push(s.x, pl.reps); }
    if (s.last && s.side !== 1 && s.ph === "main" && C.EX[s.x].up && !s.int && pl.log[s.x] && !pl.ask.some((q) => q.x === s.x)) pl.ask.push({ x: s.x, n: s.k === "r" ? s.n : s.sec, seg: s.k === "t" ? 1 : 0 });
  }
  /* lo que respondes mueve la dificultad de la próxima vez, en el momento */
  function answer(v) {
    const c = pl || fin, a = c.ask.shift(); if (!a) return;
    const l = c.log[a.x], got = l[l.length - 1], u = C.EX[a.x].up, n = S.steps[a.x] || 0, k = got < a.n ? (v === 0 ? -1 : Math.min(v, 2)) : v, low = (t) => t.charAt(0).toLowerCase() + t.slice(1), nm = C.EX[a.x].n;
    if (k === 4 && n < u.length - 1) { S.steps[a.x] = n + 1; c.mv.push([nm, "la próxima vez, " + low(u[n + 1])]); }
    else if (k === 4) c.mv.push([nm, "ya la dominas. Cámbiala por otra más difícil o usa una liga más fuerte"]);
    else if (k === -1 && n) { S.steps[a.x] = n - 1; c.mv.push([nm, "la próxima vez, un paso más fácil"]); }
    save();
  }
  function askHtml(c) {
    const a = c.ask[0]; if (!a) return "";
    const l = c.log[a.x], got = l[l.length - 1];
    return `<div class="ask"><p class="q">${C.EX[a.x].n}: hiciste ${a.seg ? got + " s" : `<span class="fixr"><button type="button" data-act="fix" data-x="${a.x}" data-v="-1" aria-label="Una menos">−</button><b>${got}</b><button type="button" data-act="fix" data-x="${a.x}" data-v="1" aria-label="Una más">+</button></span>`}. ${a.seg ? "¿Aguantabas más?" : "¿Cuántas más te salían?"}</p><div class="tri">${(a.seg ? [[4, "Bastante"], [2, "Un poco"], [0, "Nada"]] : [[4, "4 o más"], [2, "2 o 3"], [0, "0 o 1"]]).map((z) => `<button type="button" data-act="rir" data-v="${z[0]}">${z[1]}</button>`).join("")}</div></div>`;
  }
  function countRep(s) { // la figura y el contador van con el mismo reloj
    const t = clk(), c = $("#pt"), w = $("#phw"), f = $("#pf"); if (!c) return;
    if (t < 0) { const n = Math.ceil(-t); if (n !== pl.beep) { pl.beep = n; c.textContent = n; if (n <= 3) tone(660, .12); } return; }
    const fig = figOf(s.x), per = repT(s.x), done = Math.floor(t / per + .02);
    if (pl.beep !== "go") { pl.beep = "go"; c.textContent = 0; tone(1046, .3); buzz(80); drawKey(s); }
    if (done > pl.reps) {
      pl.reps = done; c.textContent = done;
      if (!pl.maxi && done >= s.n) { tone(1318, .25); buzz(140); doneStep(s); return to(pl.i + 1); }
      if (done >= 60) { doneStep(s); return to(pl.i + 1); }
      if (S.voice) say(!pl.maxi && done === s.n - 1 ? "La última" : String(done)); else tone(880, .07);
    }
    const p = F.phase(fig, t), ws = C.PH[s.x]; if (!p || !ws) return;
    const word = p.hold && p.len >= .9 ? "Aguanta" : ws[p.out ? 0 : 1], sec = p.len >= 2 ? Math.ceil(p.left) : 0, key = word + sec;
    if (key !== pl.ph) { pl.ph = key; if (w) w.innerHTML = word + (sec ? ` <b>${sec}</b>` : ""); if (sec && !p.hold) tone(440, .05); }
    if (f) f.style.width = 100 * (p.hold ? (p.out ? 1 : 0) : p.out ? p.f : 1 - p.f) + "%";
  }
  const drawKey = (s) => { const w = $("#phw"), u = $("#ptu"); if (w) w.textContent = (C.PH[s.x] || [""])[0]; if (u) u.textContent = pl.maxi ? "todas las que salgan" : `de ${s.n}${s.side ? ", " + sideT(s).toLowerCase() : ""}`; };
  function tick() {
    if (!pl || pl.pause) return; let s = cur(); if (!s) return;
    const now = Date.now(), gap = now - pl.lt; pl.lt = now;
    if (s.k === "w") { const c = $("#pt"); if (c) c.textContent = mmss((now - pl.at) / 1000); return; }
    if (s.k === "r") { if (!S.pace) return; if (gap > 4000) { pl.rt += gap; return pause(true); } return countRep(s); }
    let left = (pl.end - now) / 1000, guard = 0;
    while (left <= 0 && guard++ < 400) { // si la pantalla se apagó, se pone al día
      const e = pl.end; doneStep(s); if (pl.i + 1 >= pl.st.length) { pl.i++; return finish(); }
      buzz(s.k === "d" ? 120 : [120, 80, 120]); to(pl.i + 1, e); s = cur(); if (s.k === "r" || s.k === "w") return; left = (pl.end - Date.now()) / 1000;
    }
    const n = Math.ceil(left); pl.left = left;
    if (n !== pl.beep) { pl.beep = n; const c = $("#pt"); if (c) c.textContent = n >= 60 ? mmss(n) : n; if (n <= 3 && n > 0) tone(660, .12); if (s.k === "t" && s.sec >= 40 && n === Math.round(s.sec / 2) && !s.walk && !s.flip) say("Mitad"); }
    if (s.flip && !pl.fl && left <= s.sec / 2) { pl.fl = 1; $("#player .pfig").classList.add("flip"); say("Cambia de lado"); tone(880, .2); buzz(100); }
    const f = $("#pf"); if (f) f.style.width = 100 * (1 - left / s.sec) + "%";
  }
  function drawPlayer() {
    const s = cur(), rest = s.k === "d", n = rest ? work(pl.i + 1) : s, e = C.EX[n.x], total = pl.st.length, nx = !rest ? work(pl.i + 1) : null, live = s.k === "r" && S.pace, lead = live && clk() < 0;
    const kind = rest && !s.soft ? "rest" : n.ph, tag = n.set ? `${n.lab}. ${n.int ? "Vuelta" : "Serie"} ${n.set} de ${n.of}` : n.lab || EN[n.ph], long = rest && !s.soft && s.sec > 14;
    const big = live ? `<p class="num"><b id="pt">${lead ? Math.ceil(-clk()) : pl.reps}</b><small id="ptu"></small></p><p class="phw" id="phw">${lead ? "Prepárate" : ""}</p>`
      : s.k === "r" ? `<div class="reps"><button type="button" data-act="rep" data-v="-1" aria-label="Una menos">−</button><p class="num"><b id="pt">${pl.reps}</b><small>${s.side ? sideT(s).toLowerCase() : "repeticiones"}</small></p><button type="button" data-act="rep" data-v="1" aria-label="Una más">+</button></div>`
      : `<p class="num"><b id="pt">${s.k === "w" ? "0:00" : pl.left >= 60 ? mmss(pl.left) : Math.ceil(pl.left)}</b>${rest ? `<small>${s.soft ? "prepárate" : "descanso"}</small>` : ""}</p>`;
    const ctl = `<div class="ctl"><button type="button" data-act="prev" aria-label="Anterior">${IC.prev}</button><button type="button" class="pp" data-act="pause" aria-label="${pl.pause ? "Seguir" : "Pausa"}">${pl.pause ? IC.play : IC.pause}</button><button type="button" data-act="skip" aria-label="${live ? "Terminar la serie" : "Siguiente"}">${IC.next}</button>${rest && !s.soft ? '<button type="button" class="plus" data-act="plus">+15 s</button>' : ""}</div>`;
    const acts = s.k === "w" ? `<button type="button" class="big" data-act="endfree">Ya llegamos</button>` : s.k === "r" && !live ? `<button type="button" class="big" data-act="next">Hecho</button>` : (long ? askHtml(pl) : "") + (live && pl.maxi ? '<button type="button" class="big" data-act="skip">Hasta aquí llegué</button>' : "") + ctl;
    const el = $("#player"), fig = n.walk || n.k === "w" ? n.x : figOf(n.x), figKey = fig + (n.side === 2 ? "-l" : "");
    if (!$(".pfig", el)) el.innerHTML = `<div class="ptop"><button type="button" data-act="quit" aria-label="Salir">${X}</button><div class="pbar"><i id="pg"></i></div><button type="button" data-act="beat" id="pb"></button><button type="button" data-act="voice" id="pv"></button></div><div class="pfig"></div><div class="ppanel"></div>`;
    el.dataset.k = kind; $("#pg").style.width = 100 * pl.i / total + "%"; $("#pv").innerHTML = S.voice ? IC.on : IC.off; $("#pv").setAttribute("aria-label", S.voice ? "Quitar voz" : "Poner voz");
    $("#pb").innerHTML = S.beat ? IC.beat : IC.nobeat; $("#pb").setAttribute("aria-label", S.beat ? "Quitar ritmo de fondo" : "Poner ritmo de fondo");
    const fg = $(".pfig", el); fg.classList.toggle("flip", n.side === 2 || (!rest && !!s.flip && !!pl.fl));
    if (fg.dataset.f !== figKey) { fg.dataset.f = figKey; fg.innerHTML = F.svg(fig, { rich: !C.EX[n.x].z.includes("flex") && /^(cuerda|pasoabierto|marcha|saltitos)/.test(n.x), trail: 1, label: e.n }); F.watch(fg); }
    const sv = $("svg.fig", fg); if (sv) { if (live) sv._clock = () => (pl ? Math.max(0, clk()) : 0); else if (sv._clock) { delete sv._clock; sv._t0 = 0; } }
    const up = n.ph === "main" ? upTag(n.x) : "", cue = n.walk ? (nx ? "Después: " + esc(nx.cue.toLowerCase()) : "Es el último tramo") : n.flip ? "A la mitad cambias de lado. " + e.how[1] : e.how[1];
    $(".ppanel", el).innerHTML = `<div class="pf"><i id="pf"></i></div><p class="tag">${esc(rest ? (s.blk ? "Ahora: " + s.blk : "Sigue") : tag)}</p><h2>${esc(n.walk || n.k === "w" ? n.cue : e.n)}${n.side ? `<span>${sideT(n)}</span>` : ""}</h2>${big}${rest || live ? "" : `<p class="cue">${cue}</p>`}${up || (pl.maxi && !live) ? `<p class="ups2">${up}${pl.maxi && !live ? "<em>Última serie: hasta donde la técnica aguante</em>" : ""}</p>` : ""}<div class="pact">${acts}</div>${n.walk || n.k === "w" || (rest && pl.ask.length && long) ? "" : `<button type="button" class="txt" data-act="ex" data-v="${n.x}" data-o="${n.o || n.x}">Técnica o cambiar</button>`}`;
    if (live && !lead) drawKey(s); else if (live) $("#ptu").textContent = pl.maxi ? "y haces todas las que salgan" : `y vamos por ${s.n}${s.side ? " de este lado" : ""}`;
    pl.ph = "";
  }
  const ic = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  const IC = { prev: ic('<path d="M18 5v14l-10-7zM5 5h2.6v14H5z"/>'), next: ic('<path d="M6 5v14l10-7zM16.4 5H19v14h-2.6z"/>'), pause: ic('<path d="M6 4h4.4v16H6zM13.6 4H18v16h-4.4z"/>'), play: ic('<path d="M7 4v16l13-8z"/>'), on: ic('<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 8.5a5 5 0 010 7M18.6 6a8.6 8.6 0 010 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'), off: ic('<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 9.5l5 5M21.5 9.5l-5 5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'), beat: ic('<path d="M9 4v11.2A3.600 3.600 0 107 18.500V9l10-2v6.200a3.600 3.600 0 102 3.300V2z"/>'), nobeat: ic('<path d="M9 4v11.2A3.600 3.600 0 107 18.500V9l10-2v6.200a3.600 3.600 0 102 3.300V2z" opacity=".35"/><path d="M4 4l16 16" stroke="currentColor" stroke-width="2.400" stroke-linecap="round"/>') };
  function pause(v) {
    if (!pl || !!v === pl.pause) return; const s = cur(); if (s.k === "r" && !S.pace) return;
    if (v) { pl.hold = Date.now(); if (s.k === "t" || s.k === "d") pl.left = Math.max(0, (pl.end - Date.now()) / 1000); pl.pause = true; }
    else { const g = Date.now() - pl.hold; pl.pause = false; pl.lt = Date.now(); if (s.k === "w") pl.at += g; else if (s.k === "r") pl.rt = Math.max(pl.rt + g, 0); else pl.end = Date.now() + pl.left * 1000; }
    drawPlayer(); beatSet();
  }
  function stopPl() { if (pl) clearInterval(pl.iv); pl = null; beatStop(); wake(false); behind(false); $("#player").hidden = true; $("#player").innerHTML = ""; try { window.speechSynthesis && window.speechSynthesis.cancel(); } catch (e) {} }
  function finish(partial) {
    const q = pl; if (!q) return; const strength = /gl|pi|br|ab/.test(q.p.g) && q.p.k !== "paseo" && Object.keys(q.log).length > 0;
    const recs = Object.keys(q.log).map((x) => { const h = bestOf(x), b = h.length ? Math.max(...h.map((z) => z.v)) : 0, v = Math.max(...q.log[x]); return b && v > b ? `<li><b>${C.EX[x].n}:</b> ${v}${isSeg(x) ? " s" : ""}, antes ${b}</li>` : ""; }).filter(Boolean).slice(0, 4);
    const s = { id: uid(), ts: Date.now(), date: today(), k: q.p.k, ref: q.p.id, t: q.p.t, mom: q.m, lv: level(), min: Math.max(1, Math.round(q.sec.all / 60)), ex: q.log, cardio: Math.round(q.sec.cardio / 60), flex: Math.round(q.sec.flex / 60), fza: strength ? 1 : 0 };
    if (partial) s.part = 1;
    const lv0 = level(); S.ses.push(s); delete S.draft; save(); putSes(s); const lv1 = level();
    stopPl(); tone(784, .2); tone(988, .2, .18); tone(1318, .4, .36); buzz([100, 60, 100, 60, 260]);
    const sets = Object.values(q.log).reduce((a, b) => a + b.length, 0), w = totals(week());
    fin = { ask: q.ask, mv: q.mv, log: q.log, id: s.id };
    $("#player").hidden = false; behind(true); $("#player").dataset.k = "fin";
    $("#player").innerHTML = `<div class="pfig">${F.svg(q.p.k === "paseo" ? "paseo" : "pasoabierto", { rich: 1, label: "Terminaste" })}</div><div class="ppanel fin"><h2>${partial ? "Lo que hiciste cuenta" : lv1 > lv0 ? `Subiste a ${C.LEVELS[lv1].n}` : q.p.k === "paseo" ? `Buen paseo con ${dog()}` : "Terminaste"}</h2><div class="kpi"><p><b>${s.min}</b>min</p>${sets ? `<p><b>${sets}</b>series</p>` : ""}${s.cardio ? `<p><b>${s.cardio}</b>min de cardio</p>` : ""}${s.flex ? `<p><b>${s.flex}</b>min de estirar</p>` : ""}</div>${lv1 > lv0 ? '<p>Buen momento para repetir las pruebas en Progreso.</p>' : ""}${recs.length ? `<h3>Tu mejor marca</h3><ul class="recs">${recs.join("")}</ul>` : ""}<div id="fask">${finAsk()}</div><p class="q">¿Cómo quedaste?</p>${chips("feel", { "Con energía": "Con energía", "Bien": "Bien", "Agotada": "Agotada" }, "", "Cómo quedaste")}<label class="fld">Nota, si quieres<input id="fnote" maxlength="140" autocomplete="off"></label><p class="how">Esta semana llevas ${w.fza} ${w.fza === 1 ? "sesión" : "sesiones"} de fuerza y ${w.cardio} min de cardio.</p><button type="button" class="big" data-act="endfin" data-v="${s.id}">Listo</button></div>`;
    F.watch($("#player"));
  }
  const finAsk = () => askHtml(fin) + (fin.mv.length ? `<h3>Para la próxima</h3><ul>${fin.mv.map((m) => `<li><b>${m[0]}:</b> ${m[1]}</li>`).join("")}</ul>` : "");

  /* ---------- acciones ---------- */
  const add = (o) => { const s = Object.assign({ id: uid(), ts: Date.now(), date: today(), ex: {}, cardio: 0, flex: 0, fza: 0, mom: nowMom() }, o); S.ses.push(s); save(); putSes(s); render(true); };
  const ACT = {
    mom: (v) => { mom = v; root.dataset.m = v; render(true); }, dur: (v) => { S.dur = v; save(); render(true); }, filt: (v) => { filt = v; render(true); }, zone: (v) => { zone = v; render(true); },
    start: (v) => begin(v), resume: () => begin(S.draft.id, S.draft), dropdraft: () => { delete S.draft; save(); render(true); }, back: () => { if (history.length > 1) { history.back(); return true; } },
    ex: (v, b) => { if (pl && !pl.pause) pause(true); exSheet(v, b && b.dataset.o); }, close: () => closeSheet(), up: (v, b) => { S.steps[b.dataset.x] = +v; save(); exSheet(b.dataset.x, b.dataset.o); if (!pl) render(true); else if (cur().k === "r" && cur().x === b.dataset.x) { pl.reps = 0; pl.rt = pl.hold + 5000; pl.beep = -1; drawPlayer(); } },
    gym: () => { if (S.ses.some((s) => s.date === today() && s.k === "gym")) { const s = S.ses.find((z) => z.date === today() && z.k === "gym"); remove(s.id); toast("Quité el gym de hoy"); } else { add({ k: "gym", ref: "gym", t: "Gym", min: 60, fza: 1 }); toast("Anotado. Hoy toca soltar o pasear."); } },
    logwalk: () => sheet(`<div class="bigfig">${F.svg("paseo")}</div><div class="sp"><h2>¿Cuánto caminaron?</h2>${chips("wmin", { 10: "10 min", 15: "15", 20: "20", 30: "30", 45: "45", 60: "60" }, "20", "Minutos")}${chips("wpace", { lento: "Tranquilo", rapido: "A buen paso" }, "rapido", "Ritmo")}<button type="button" class="big" data-act="wsave">Guardar paseo</button></div>`),
    wmin: (v, b) => press(b), wpace: (v, b) => press(b), feel: (v, b) => press(b),
    wsave: () => { const q = (a) => $(`[data-act="${a}"][aria-pressed="true"]`).dataset.v, m = +q("wmin"), r = q("wpace") === "rapido"; closeSheet(); add({ k: "paseo", ref: "p-libre", t: r ? "Paseo a buen paso" : "Paseo tranquilo", min: m, cardio: r ? m : Math.round(m / 2) }); toast("Paseo guardado"); },
    test: (v) => testSheet(v), tgo: (v) => testGo(v), tsave: (v) => { const n = num(($("#tval").value || "").replace("−", "-")); if (n == null) { toast("Escribe tu marca primero"); return; } S.tests.push({ k: v, v: n, d: today() }); save(); closeSheet(); render(true); toast("Marca guardada"); },
    del: (v, b) => { if (b.dataset.sure) { remove(v); toast("Sesión borrada"); } else { b.dataset.sure = 1; b.textContent = "¿Seguro? Borrar"; } },
    dogc: (v) => { S.dog.color = v; dogVars(); save(); render(true); }, lv: (v) => { S.lv = v === "auto" ? null : +v[1]; save(); render(true); },
    copy: () => { const t = $("#bk"); t.value = JSON.stringify(Object.assign({ app: "encasa" }, S)); t.select(); let ok = false; try { ok = document.execCommand("copy"); } catch (e) {} if (navigator.clipboard) navigator.clipboard.writeText(t.value).catch(() => {}); toast(ok ? "Copiado" : "Selecciona el texto y cópialo"); },
    paste: () => { try { const d = JSON.parse($("#bk").value); if (!Array.isArray(d.ses)) throw 0; const ids = new Set(S.ses.map((s) => s.id)); const nu = d.ses.filter((s) => s && s.id && s.date && !ids.has(s.id)).map((s) => { delete s.up; return s; }); const ses = S.ses.concat(nu).sort((a, b) => a.ts - b.ts); S = Object.assign(fresh(), d, { ses: ses }); delete S.app; delete S.draft; dogVars(); save(); nu.forEach(putSes); render(true); toast(`Recuperé ${nu.length} sesiones`); } catch (e) { toast("Ese texto no es una copia de esta app"); } },
    // plan a medida
    goal: (v) => { const g = prof().goals.slice(), i = g.indexOf(v); if (i >= 0) g.splice(i, 1); else if (g.length > 2) { toast("Elige hasta tres. Quita una primero."); return; } else g.push(v); setProf({ goals: g }); render(true); },
    pm: (v) => { setProf({ m: v }); render(true); }, short: (v) => { setProf({ short: v === "si" }); render(true); },
    pain: (v) => { if (v === "saltar") { S.quiet = !S.quiet; setProf({}); } else { const g = prof().pain.slice(), i = g.indexOf(v); if (i >= 0) g.splice(i, 1); else g.push(v); setProf({ pain: g }); } render(true); },
    planok: () => { if (!S.prof) setProf({}); mom = prof().m; root.dataset.m = mom; location.hash = "#hoy"; },
    swap: (v, b) => { const o = b.dataset.o, x = b.dataset.x; S.swap[o] = v; save(); if (pl) { pl.st.forEach((s, i) => { if (i >= pl.i && s.x === x) s.x = v; }); closeSheet(); if (cur().k === "r") { pl.reps = S.pace ? 0 : cur().n; pl.rt = pl.hold + 5000; pl.beep = -1; } drawPlayer(); } else { closeSheet(); render(true); } toast(`Listo: ahora haces ${C.EX[v].n.toLowerCase()}`); },
    unswap: (v) => { delete S.swap[v]; save(); if (!$("#sheet").hidden) closeSheet(); render(true); toast(`Volviste a ${C.EX[v].n.toLowerCase()}`); },
    wk: (v) => { wkSel = +v; render(true); },
    beat: () => { S.beat = !S.beat; audioOn(); save(); drawPlayer(); beatSet(); toast(S.beat ? "Ritmo puesto" : "Ritmo quitado"); },
    // reproductor
    next: () => { doneStep(cur()); to(pl.i + 1); }, rir: (v) => { answer(+v); if (pl) drawPlayer(); else $("#fask").innerHTML = finAsk(); },
    fix: (v, b) => { const c = pl || fin, l = c.log[b.dataset.x]; l[l.length - 1] = Math.max(0, l[l.length - 1] + +v); if (pl) drawPlayer(); else { const s = S.ses.find((z) => z.id === fin.id); if (s) { s.ex = c.log; save(); } $("#fask").innerHTML = finAsk(); } },
    rep: (v) => { pl.reps = Math.max(0, pl.reps + +v); $("#pt").textContent = pl.reps; }, pause: () => pause(!pl.pause), plus: () => { cur().sec += 15; pl.end += 15000; pl.left += 15; if (pl.pause) drawPlayer(); },
    skip: () => { pl.pause = false; const s = cur(), d = s.sec - Math.max(0, pl.left); if (s.k === "r") { if (pl.reps) doneStep(s); } else if (s.k === "t" && d >= s.sec * .5) doneStep(s); else credit(s, d); to(pl.i + 1); }, prev: () => { pl.pause = false; let i = pl.i - 1; while (i > 0 && pl.st[i].k === "d") i--; to(Math.max(0, i)); },
    voice: () => { S.voice = !S.voice; save(); if (!S.voice) try { window.speechSynthesis.cancel(); } catch (e) {} drawPlayer(); },
    endfree: () => { const sec = (Date.now() - pl.at) / 1000; credit(cur(), sec); finish(); },
    quit: () => { if (!pl.pause) pause(true); const some = pl.sec.all > 90 || Object.keys(pl.log).length; sheet(`<div class="sp"><h2>¿Paras aquí?</h2><p>${some ? "Puedes guardar lo que hiciste, o seguir después desde este punto." : "Todavía no hay nada que guardar."}</p><div class="stack">${some ? '<button type="button" class="big" data-act="qsave">Guardar lo hecho</button>' : ""}<button type="button" data-act="qkeep">Continuar entrenando</button><button type="button" class="txt" data-act="qout">${some ? "Salir y seguir después" : "Salir"}</button></div></div>`); },
    qkeep: () => { closeSheet(); if (pl.pause) pause(false); }, qsave: () => { closeSheet(); if (cur().k === "w") credit(cur(), ((pl.hold || Date.now()) - pl.at) / 1000); finish(true); }, qout: () => { const some = pl.sec.all > 90 || Object.keys(pl.log).length; closeSheet(); stopPl(); if (!some) { delete S.draft; keep(); } render(true); },
    endfin: (v) => { const s = S.ses.find((z) => z.id === v), f = $('#player [data-act="feel"][aria-pressed="true"]'), n = $("#fnote").value.trim(); if (s && (f || n)) { if (f) s.feel = f.dataset.v; if (n) s.note = n; save(); putSes(s); } fin = null; $("#player").hidden = true; $("#player").innerHTML = ""; behind(false); if (location.hash === "#progreso") render(); else location.hash = "#progreso"; }
  };
  function press(b) { b.parentNode.querySelectorAll("button").forEach((z) => z.setAttribute("aria-pressed", z === b)); }
  function remove(id) { const s = S.ses.find((z) => z.id === id); S.ses = S.ses.filter((z) => z.id !== id); save(); if (s && s.up && cloud.db) cloud.db.doc(cloud.base + "/s-" + id).delete().catch(fail); render(true); }
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-act]"); if (!b) { if (e.target.id === "sheet") closeSheet(); return; }
    const f = ACT[b.dataset.act]; if (!f) return; const r = f(b.dataset.v, b); if (r && b.tagName === "A") e.preventDefault();
  });
  document.addEventListener("change", (e) => { const t = e.target; if (t.dataset.sw) { S[t.dataset.sw] = t.checked; save(); } if (t.dataset.day) { const d = prof().days.slice(); d[+t.dataset.day] = t.value; setProf({ days: d }); render(true); const z = $("#" + t.id); if (z) z.focus({ preventScroll: true }); } if (t.id === "dogname") { S.dog.name = t.value.trim(); save(); } });
  document.addEventListener("submit", (e) => { e.preventDefault(); if (e.target.id !== "fmeas") return; const m = { d: today() }; let any = 0; Object.keys(MS).forEach((k) => { const v = num($("#m-" + k).value); if (v > 0) { m[k] = v; any = 1; } }); if (!any) return toast("Escribe al menos una medida"); S.meas.push(m); save(); render(true); toast("Medidas guardadas"); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !$("#sheet").hidden) { if (pl && $('[data-act="qkeep"]')) ACT.qkeep(); else closeSheet(); } if (e.key === "Tab" && !$("#sheet").hidden) { const f = [...$("#sheet").querySelectorAll("button,input,a")]; if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); } } });
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && pl) { wake(true); tick(); } });

  /* ---------- rutas ---------- */
  function render(same) {
    const h = (location.hash || "#hoy").slice(1), v = h.indexOf("ver-") === 0 ? "ver" : VIEWS[h] ? h : "hoy", y = window.scrollY;
    const fx = same && document.activeElement && document.activeElement.dataset ? [document.activeElement.dataset.act, document.activeElement.dataset.v] : null;
    const sc = same ? [...main.querySelectorAll(".scroll")].map((z) => z.scrollLeft) : [];
    main.innerHTML = VIEWS[v](h.slice(4)); main.dataset.v = v;
    document.querySelectorAll("[data-nav]").forEach((a) => { const on = a.dataset.nav === v || ((v === "ver" || v === "plan") && a.dataset.nav === "rutinas"); if (on) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
    if (same) { window.scrollTo(0, y); main.querySelectorAll(".scroll").forEach((z, i) => { z.scrollLeft = sc[i] || 0; }); if (fx && fx[0]) { const b = [...main.querySelectorAll(`[data-act="${fx[0]}"]`)].find((z) => z.dataset.v === fx[1]); if (b) b.focus({ preventScroll: true }); } } else { window.scrollTo(0, 0); main.focus({ preventScroll: true }); }
    F.watch(main);
  }
  mom = nowMom(); root.dataset.m = mom; dogVars(); drawSync();
  window.addEventListener("hashchange", () => { if (!$("#sheet").hidden) closeSheet(); render(); });
  render(true); startCloud();
  const hot = window.claude && window.claude.hot, FLD = "main input:not([type=checkbox]),#player input,main textarea";
  if (hot && hot.snapshot) {
    hot.snapshot(() => ({ f: [...document.querySelectorAll(FLD)].filter((i) => i.id && i.value).map((i) => [i.id, i.value]) }));
    if (hot.ready) hot.ready((d) => { ((d && d.f) || []).forEach((q) => { const i = document.getElementById(q[0]); if (i && !i.value) i.value = q[1]; }); });
  }
}

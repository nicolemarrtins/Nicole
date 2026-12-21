/* Las Tres — app de gimnasio.
   Guarda en la nube (db del artefacto) cuando está disponible y siempre en este dispositivo como copia. */
{
  const G = window.GYM, F = window.FIG;
  const KEY = "lastres-v1", ME = "lastres-me";
  const COLORS = { n: "var(--n)", f: "var(--f)", g: "var(--g)" };
  const FEEL = [["facil", "Muy fácil"], ["bien", "Bien"], ["duro", "Duro"], ["demasiado", "Demasiado"]];
  const $ = (s) => document.querySelector(s);
  const main = $("#main");

  /* ---------- utilidades ---------- */
  const esc = (v) => String(v == null ? "" : v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const pad = (n) => String(n).padStart(2, "0");
  const ymd = (d) => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  const parse = (s) => { const p = String(s || "").split("-").map(Number); return p.length === 3 && p[0] ? new Date(p[0], p[1] - 1, p[2]) : new Date(); };
  const today = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
  const monday = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };
  const days = (a, b) => Math.round((b - a) / 864e5);
  const fmtDate = (s) => parse(s).toLocaleDateString("es", { weekday: "short", day: "numeric", month: "short" });
  const num = (v) => { const n = parseFloat(String(v).replace(",", ".")); return isFinite(n) ? n : 0; };
  const kg = (n) => (Math.round(n * 10) / 10).toString().replace(".", ",");
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const topRep = (reps) => { const m = String(reps).match(/\d+/g); return m ? +m[Math.min(m.length - 1, 1)] : 0; };
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';

  /* ---------- estado ---------- */
  function fresh() {
    return {
      v: 2, start: ymd(monday(today())),
      people: [
        { id: "p1", name: "Nicole", plan: "fuerza", color: "n" },
        { id: "p2", name: "Fabiola", plan: "fuerza", color: "f" },
        { id: "p3", name: "Grecia", plan: "suave", color: "g" }
      ],
      sessions: [], drafts: {}, measures: [], safety: { contact: "", doctor: "", plan: "" }
    };
  }
  let S = fresh(), cur = null;
  function load() {
    try {
      const raw = JSON.parse(localStorage.getItem(KEY) || "null");
      if (raw && raw.people) S = Object.assign(fresh(), raw);
      cur = localStorage.getItem(ME) || null;
    } catch (e) {}
    S.sessions.forEach((s) => { if (!("local" in s)) s.local = true; });
    S.measures.forEach((m) => { if (!m.id) m.id = uid(); if (!("local" in m)) m.local = true; });
  }
  function saveLocal() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
  function setMe(id) { cur = id; try { localStorage.setItem(ME, id); } catch (e) {} }

  /* ---------- nube ---------- */
  const cloud = { db: null, state: "local" };
  let cfgT = null, cfgBusy = Promise.resolve(), pushAfterJoin = false;
  function pushCfg() {
    if (!cloud.db || cloud.state === "readonly") return;
    clearTimeout(cfgT);
    cfgT = setTimeout(() => {
      const body = { people: S.people, start: S.start, safety: S.safety, v: 2 };
      cfgBusy = cfgBusy.then(() => cloud.db.doc("app/config").set(clone(body))).catch(cloudFail);
    }, 700);
  }
  function cloudFail(e) {
    if (e && (e.code === "invalid_argument" || e.code === "permission-denied")) { cloud.state = "readonly"; drawSync(); toast("Sin permiso para guardar en la nube: se guarda en este teléfono"); }
    else if (e && e.code === "quota_exceeded") toast("La nube está llena: borren sesiones antiguas");
  }
  async function putDoc(col, item) {
    if (!cloud.db || cloud.state === "readonly") { item.local = true; return; }
    const body = clone(item); delete body.local;
    const ref = cloud.db.doc(col + "/" + item.id);
    try { await ref.set(body); item.local = false; }
    catch (e) {
      item.local = true;
      if (e && e.code === "unavailable") { try { await new Promise((r) => setTimeout(r, 900)); await ref.set(body); item.local = false; } catch (e2) {} }
      else cloudFail(e);
    }
    saveLocal();
  }
  async function dropDoc(col, item) {
    if (cloud.db && !item.local) { try { await cloud.db.doc(col + "/" + item.id).delete(); } catch (e) { cloudFail(e); } }
  }
  function merge(snap, list) {
    const remote = snap.docs.map((d) => Object.assign(clone(d.data()), { id: d.id, local: false }));
    const ids = new Set(remote.map((s) => s.id));
    return remote.concat(list.filter((s) => s.local && !ids.has(s.id)));
  }
  function attach(db) {
    cloud.db = db; cloud.state = "loading"; drawSync();
    const timer = setTimeout(() => { if (cloud.state === "loading") { cloud.state = "slow"; drawSync(); } }, 10000);
    const err = (e) => { clearTimeout(timer); if (e && e.code === "permission-denied") { cloud.state = "readonly"; drawSync(); } else if (cloud.state === "loading" || cloud.state === "slow") { cloud.state = "local"; drawSync(); } };
    db.doc("app/config").onSnapshot((snap) => {
      if (snap.exists) { const d = snap.data(); if (d.people) S.people = clone(d.people); if (d.start) S.start = d.start; if (d.safety) S.safety = clone(d.safety); saveLocal(); refresh(); }
    }, err);
    db.collection("sessions").onSnapshot((snap) => {
      S.sessions = merge(snap, S.sessions);
      if (!snap.metadata.fromCache && (cloud.state === "loading" || cloud.state === "slow")) {
        clearTimeout(timer); cloud.state = "cloud"; drawSync();
        if (pushAfterJoin) { pushAfterJoin = false; pushCfg(); }
        if (S.sessions.some((x) => x.local) || S.measures.some((x) => x.local)) uploadLocal();
      }
      saveLocal(); refresh();
    }, err);
    db.collection("measures").onSnapshot((snap) => { S.measures = merge(snap, S.measures); saveLocal(); refresh(); }, err);
  }
  async function uploadLocal() {
    for (const s of S.sessions.filter((x) => x.local)) await putDoc("sessions", s);
    for (const m of S.measures.filter((x) => x.local)) await putDoc("measures", m);
    refresh();
  }

  /* Firebase (para el link normal): el grupo se guarda en este teléfono y viaja en el link de invitación (?g=...) */
  const GROUP = "lastres-group";
  const FB = "https://www.gstatic.com/firebasejs/10.12.2/";
  function group() { try { return localStorage.getItem(GROUP) || ""; } catch (e) { return ""; } }
  function setGroup(g) { try { if (g) localStorage.setItem(GROUP, g); else localStorage.removeItem(GROUP); } catch (e) {} }
  function readInvite() {
    try {
      const q = new URLSearchParams(location.search), g = (q.get("g") || "").replace(/[^a-z0-9]/gi, "");
      if (g.length >= 12) { setGroup(g); q.delete("g"); history.replaceState(null, "", location.pathname + (q.toString() ? "?" + q : "") + location.hash); }
    } catch (e) {}
  }
  const inviteLink = () => location.origin + location.pathname + "?g=" + group();
  function script(src) { return new Promise((ok, no) => { const el = document.createElement("script"); el.src = src; el.onload = ok; el.onerror = no; document.head.appendChild(el); }); }
  function fsWrap(fs, pre) {
    const col = (p) => {
      const c = fs.collection(pre + p);
      return { onSnapshot: (next, err) => c.onSnapshot({ includeMetadataChanges: true }, next, err) };
    };
    const doc = (p) => {
      const d = fs.doc(pre + p);
      return { set: (b) => d.set(b), update: (b) => d.update(b), delete: () => d.delete(), onSnapshot: (next, err) => d.onSnapshot({ includeMetadataChanges: true }, next, err) };
    };
    return { doc: doc, collection: col };
  }
  async function startFirebase() {
    const cfg = window.FIREBASE_CONFIG, g = group();
    if (!cfg || !cfg.apiKey || g.length < 12) return;
    cloud.state = "loading"; drawSync();
    try {
      if (!window.firebase) { await script(FB + "firebase-app-compat.js"); await Promise.all([script(FB + "firebase-auth-compat.js"), script(FB + "firebase-firestore-compat.js")]); }
      const app = firebase.apps.length ? firebase.app() : firebase.initializeApp(cfg);
      const fs = app.firestore();
      try { await fs.enablePersistence({ synchronizeTabs: true }); } catch (e) {}
      await app.auth().signInAnonymously();
      attach(fsWrap(fs, "grupos/" + g + "/"));
    } catch (e) { cloud.state = "local"; drawSync(); }
  }
  function startCloud() {
    if (window.claude && window.claude.use) {
      window.claude.use("db").then((db) => { if (db) attach(db); }).catch(() => {});
      return;
    }
    startFirebase();
  }
  function drawSync() {
    const el = $("#sync");
    el.textContent = { local: "En este teléfono", loading: "Conectando…", slow: "Sin conexión aún", cloud: "En la nube", readonly: "Solo lectura" }[cloud.state];
    el.dataset.s = cloud.state;
  }
  let pending = false;
  const typing = () => { const a = document.activeElement; return a && /INPUT|TEXTAREA|SELECT/.test(a.tagName) && main.contains(a); };
  function refresh() { if (typing()) { pending = true; return; } render(true); }
  document.addEventListener("focusout", () => setTimeout(() => { if (pending && !typing()) { pending = false; render(true); } }, 60));

  /* ---------- lógica del plan ---------- */
  const me = () => S.people.find((p) => p.id === cur) || S.people[0];
  const planOf = (p) => G.PLANS[p.plan] || G.PLANS.fuerza;
  function weekNow() {
    const d = days(parse(S.start), today());
    return { pre: d < 0, until: -d, done: d >= 84, w: Math.min(12, Math.max(1, Math.floor(d / 7) + 1)) };
  }
  const phaseOf = (w) => (w <= 4 ? 0 : w <= 8 ? 1 : 2);
  const mine = (pid) => S.sessions.filter((s) => s.person === pid).sort((a, b) => a.ts - b.ts);
  function nextKey(p, ph) {
    const keys = Object.keys(planOf(p).phases[ph].workouts);
    const n = mine(p.id).filter((s) => s.phase === ph && s.light !== "rojo").length;
    return keys[n % keys.length];
  }
  function setsFor(item, wk, light) { const n = Array.isArray(item.sets) ? item.sets[wk] : item.sets; return light === "amarillo" ? 1 : n; }
  const restFor = (item, light) => (light === "amarillo" ? item.rest * 2 : item.rest);
  const cardioMin = (p, ph) => (p.plan === "suave" ? 0 : [15, 22, 25][ph]);
  function estimate(p, ph, wk, key, light) {
    let s = 0;
    planOf(p).phases[ph].workouts[key].forEach((it) => {
      const n = setsFor(it, wk, light), m = it.time && it.nolog ? (parseInt(it.reps, 10) || 4) * 60 : 45;
      s += n * (m + restFor(it, light));
    });
    return Math.round(s / 60 + (p.plan === "suave" ? 3 : 8) + cardioMin(p, ph));
  }
  function lastSets(pid, exId) {
    const list = mine(pid);
    for (let i = list.length - 1; i >= 0; i--) {
      const e = (list[i].ex || []).find((x) => x.id === exId && x.sets && x.sets.length);
      if (e) return e.sets;
    }
    return null;
  }
  const weekTarget = (p, ph) => (p.plan === "suave" ? [2, 2, 3][ph] : 3);
  function weekCount(pid) { const m = ymd(monday(today())); return S.sessions.filter((s) => s.person === pid && s.date >= m).length; }
  const fig = (id, cls) => (F && F.has(id) ? F.svg(id, cls) : "");

  /* ---------- toast, sonido, descanso ---------- */
  let toastT;
  function toast(t) { const el = $("#toast"); el.textContent = t; el.classList.add("show"); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove("show"), 2600); }
  let ac;
  function audioOn() { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === "suspended") ac.resume(); } catch (e) {} }
  function beep() {
    try {
      if (!ac) return;
      [0, 0.22, 0.44].forEach((t, i) => {
        const o = ac.createOscillator(), g = ac.createGain();
        o.frequency.value = i === 2 ? 1046 : 784; o.connect(g); g.connect(ac.destination);
        g.gain.setValueAtTime(0.0001, ac.currentTime + t); g.gain.exponentialRampToValueAtTime(0.25, ac.currentTime + t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + t + 0.18); o.start(ac.currentTime + t); o.stop(ac.currentTime + t + 0.2);
      });
    } catch (e) {}
  }
  const rest = { end: 0, total: 0, t: null };
  function restStart(sec) {
    if (!sec) return;
    rest.total = sec; rest.end = Date.now() + sec * 1000;
    $("#rest").hidden = false; clearInterval(rest.t); restTick(); rest.t = setInterval(restTick, 250);
  }
  function restTick() {
    const left = Math.max(0, Math.ceil((rest.end - Date.now()) / 1000));
    $("#rest-time").textContent = Math.floor(left / 60) + ":" + pad(left % 60);
    $("#rest-fill").style.width = (100 * left / rest.total) + "%";
    if (left <= 0) { restStop(); beep(); try { navigator.vibrate && navigator.vibrate([200, 100, 200]); } catch (e) {} toast("¡Vamos con la siguiente serie!"); }
  }
  function restStop() { clearInterval(rest.t); $("#rest").hidden = true; }
  $("#rest-plus").addEventListener("click", () => { rest.end += 15000; rest.total += 15; restTick(); });
  $("#rest-skip").addEventListener("click", restStop);

  /* ---------- ficha de ejercicio ---------- */
  function howTo(e) {
    return '<div class="how"><h3>Prepara</h3><p>' + esc(e.setup) + "</p><h3>Paso a paso</h3><ol>" + e.steps.map((s) => "<li>" + esc(s) + "</li>").join("") + "</ol>" +
      (e.cues.length ? '<h3>Piensa en</h3><ul class="good">' + e.cues.map((c) => "<li>" + esc(c) + "</li>").join("") + "</ul>" : "") +
      (e.avoid.length ? '<h3>Evita</h3><ul class="bad">' + e.avoid.map((c) => "<li>" + esc(c) + "</li>").join("") + "</ul>" : "") + "</div>";
  }
  function openEx(id) {
    const e = G.EX[id]; if (!e) return;
    const s = $("#sheet");
    s.innerHTML = '<div class="sheet-card" role="dialog" aria-modal="true" aria-label="' + esc(e.name) + '"><button type="button" class="x" data-act="close" aria-label="Cerrar">×</button>' +
      '<div class="stage">' + fig(id, "fig big") + '</div><p class="cap"><i></i>Lo que brilla es el músculo que trabaja · sube en 1 s, aguanta, baja en 2 s</p><h2>' + esc(e.name) + '</h2><p class="soft">' + esc(e.pt) + " · " + esc(e.zone) + "</p>" + howTo(e) + "</div>";
    s.hidden = false; F.watch(s); s.querySelector(".x").focus();
  }
  function closeEx() { const s = $("#sheet"); s.hidden = true; s.innerHTML = ""; }

  /* ---------- quién eres ---------- */
  function drawWho() {
    const p = me();
    $("#who").innerHTML = cur ? '<button type="button" class="me" data-act="switch" aria-label="Cambiar de persona"><span class="dot" style="background:' + COLORS[p.color] + '">' + esc(p.name.charAt(0).toUpperCase()) + "</span>" + esc(p.name) + "</button>" : "";
  }
  function viewWho() {
    return '<section class="band hero"><div class="wrap"><h1>¿Quién va a entrenar?</h1><p>Elige tu nombre. Este teléfono lo recordará y tu progreso se guardará con tu nombre.</p>' +
      '<div class="pick">' + S.people.map((p) => '<button type="button" data-act="pick" data-id="' + p.id + '"><span class="dot xl" style="background:' + COLORS[p.color] + '">' + esc(p.name.charAt(0).toUpperCase()) + "</span><b>" + esc(p.name) + "</b><span>" + esc(planOf(p).title) + "</span></button>").join("") + "</div></div></section>";
  }

  /* ---------- Hoy ---------- */
  let pickLight = {};
  function viewHoy() {
    const p = me(), plan = planOf(p), wn = weekNow(), w = wn.w, ph = phaseOf(w), wk = (w - 1) % 4, phase = plan.phases[ph];
    const draft = S.drafts[p.id];
    const key = draft ? draft.key : nextKey(p, ph);
    const light = p.plan === "suave" ? (draft ? draft.light : pickLight[p.id] || "") : "";
    const items = phase.workouts[key];
    const status = wn.pre ? "Empiezan en " + wn.until + (wn.until === 1 ? " día" : " días") : wn.done ? "¡12 semanas completadas!" : "Semana " + w + " de 12";
    const tag = w === 8 ? " · semana suave" : w === 12 ? " · semana de logros" : "";
    const can = p.plan !== "suave" || light || draft;
    let h = '<section class="band hero"><div class="wrap">' +
      '<div class="kicker">' + status + " · Fase " + (ph + 1) + ": " + esc(phase.name) + tag + "</div>" +
      "<h1>Hola, " + esc(p.name) + ".<br>Hoy toca el entreno " + key + ".</h1>" +
      '<div class="weeks" aria-label="Semana ' + w + ' de 12">' + Array.from({ length: 12 }, (_, i) => '<i class="' + (i + 1 < w || wn.done ? "done" : i + 1 === w && !wn.pre ? "now" : "") + '"></i>').join("") + "</div>";
    if (p.plan === "suave" && !draft) {
      h += '<p class="q">¿Cómo te sientes hoy?</p><div class="lights">' +
        Object.keys(G.LIGHTS).map((k) => '<button type="button" class="light ' + k + '" data-act="light" data-l="' + k + '" aria-pressed="' + (light === k) + '"><b>' + G.LIGHTS[k].label + "</b><span>" + G.LIGHTS[k].text + "</span></button>").join("") + "</div>" +
        (light ? '<p class="note">' + G.LIGHTS[light].plan + "</p>" : "");
    }
    if (light === "rojo") {
      h += '<button type="button" class="btn big" data-act="rest-day">Hice mi descanso activo</button>';
    } else {
      h += '<div class="meta"><span>' + items.length + " ejercicios</span><span>≈ " + estimate(p, ph, wk, key, light) + " min</span><span>" + esc(phase.rir) + "</span></div>" +
        '<button type="button" class="btn big" data-act="start"' + (can ? "" : " disabled") + ">" + (draft ? "Seguir con la sesión" : "Empezar") + "</button>" +
        (can ? "" : '<p class="small hint-on-dark">Elige un color para empezar.</p>');
    }
    h += "</div></section>";

    h += '<section class="band"><div class="wrap"><div class="row spread"><h2>Tu entreno ' + key + '</h2><a class="link" href="#plan">Ver plan</a></div>' +
      '<div class="rail">' + items.map((it, i) => '<button type="button" class="excard" data-act="exinfo" data-id="' + it.id + '"><span class="n">' + (i + 1) + "</span>" + fig(it.id) + "<b>" + esc(G.EX[it.id].name) + "</b><span>" + setsFor(it, wk, light) + " × " + esc(it.reps) + "</span></button>").join("") + "</div>" +
      '<p class="small soft">Toca un ejercicio para ver cómo se hace.</p>';

    h += '<h2 class="sec">Las tres esta semana</h2><div class="trio">' + S.people.map((q) => {
      const t = weekTarget(q, ph), c = weekCount(q.id), pct = Math.min(100, Math.round(100 * c / t));
      return '<div class="card mate"><div class="ring" style="--p:' + pct + ";--c:" + COLORS[q.color] + '"><span>' + esc(q.name.charAt(0)) + '</span></div><div><b>' + esc(q.name) + '</b><div class="small soft">' + c + " de " + t + (c >= t ? " · ¡cumplida!" : "") + "</div></div></div>";
    }).join("") + "</div>";

    const last = mine(p.id).slice(-1)[0];
    h += '<div class="grid sec"><div class="card"><h3>Cardio</h3><p>' + esc(phase.cardio) + '</p><p class="small soft">Y fuera del gym, 7.000–10.000 pasos al día.</p></div>' +
      '<div class="card"><h3>Tu última sesión</h3>' + (last ? "<p>" + fmtDate(last.date) + " · " + (last.light === "rojo" ? "descanso activo" : "entreno " + esc(last.key)) + (last.feel ? " · " + esc((FEEL.find((f) => f[0] === last.feel) || [])[1] || "") : "") + "</p>" + (last.note ? '<p class="soft">«' + esc(last.note) + "»</p>" : "") : '<p class="soft">Todavía nada. ¡La primera es la más importante!</p>') + "</div>" +
      '<div class="card"><h3>Objetivo de la fase</h3><p>' + esc(phase.goal) + "</p></div></div></div></section>";
    return h;
  }

  /* ---------- Sesión guiada ---------- */
  function newDraft(p) {
    const wn = weekNow(), w = wn.w, ph = phaseOf(w), wk = (w - 1) % 4, key = nextKey(p, ph), light = p.plan === "suave" ? pickLight[p.id] || "verde" : "";
    return {
      person: p.id, week: w, phase: ph, wk: wk, key: key, light: light, started: Date.now(), step: 0,
      warm: G.WARM[p.plan].map(() => false), cardio: false, cmin: "", feel: "", note: "",
      ex: planOf(p).phases[ph].workouts[key].map((it) => {
        const last = lastSets(p.id, it.id) || [];
        return { id: it.id, sets: Array.from({ length: setsFor(it, wk, light) }, (_, i) => ({ w: last[i] ? last[i].w : "", r: "", done: false })) };
      })
    };
  }
  function hintFor(p, it, d) {
    if (it.nolog) return "";
    const last = lastSets(p.id, it.id);
    if (!last) return '<p class="hint">' + (G.EX[it.id].bw ? "Con tu propio peso. Cuando se haga fácil, sujeta una mancuerna (anótala en kg)." : p.plan === "suave" ? "Primera vez: empieza con el peso más ligero de la máquina." : "Primera vez: empieza ligero y busca un peso con el que te queden 2–3 reps en el tanque.") + "</p>";
    const txt = "Última vez: " + last.map((s) => (s.w ? kg(num(s.w)) + " kg × " : "") + (s.r || "–")).join(" · ");
    if (p.plan === "suave") {
      const prev = mine(p.id).filter((s) => s.light !== "rojo").slice(-2);
      if (prev.length && prev[prev.length - 1].flare) return '<p class="hint">' + txt + ". La última sesión tuvo bajón después: hoy usa lo mismo o menos.</p>";
      if (d.light === "verde" && prev.length === 2 && prev.every((s) => s.feel === "facil" || s.feel === "bien"))
        return '<p class="hint up">' + txt + ". Las 2 últimas fueron bien: puedes subir UNA cosa (+1 rep o el siguiente peso).</p>";
      return '<p class="hint">' + txt + ". Mantén lo mismo.</p>";
    }
    const top = topRep(it.reps), planned = setsFor(it, d.wk, "");
    if (top && last.length >= planned && last.every((s) => num(s.r) >= top)) return '<p class="hint up">' + txt + ". ¡Hiciste " + top + " en todas! Sube peso hoy.</p>";
    return '<p class="hint">' + txt + ". Intenta una rep más que la última vez.</p>";
  }
  function viewSesion() {
    const p = me(), d = S.drafts[p.id];
    if (!d) return '<section class="band"><div class="wrap"><h1>No hay sesión en curso</h1><p>Empieza el entreno de hoy desde la pantalla principal.</p><a class="btn" href="#hoy">Ir a Hoy</a></div></section>';
    const phase = planOf(p).phases[d.phase], items = phase.workouts[d.key], n = items.length, last = n + 1;
    const step = Math.min(Math.max(0, d.step || 0), last);
    const segs = Array.from({ length: n + 2 }, (_, i) => {
      const ok = i === 0 ? d.warm.every(Boolean) : i === last ? false : d.ex[i - 1] && d.ex[i - 1].sets.every((s) => s.done);
      return '<button type="button" data-act="go" data-s="' + i + '" class="' + (i === step ? "now" : ok ? "done" : "") + '" aria-label="' + (i === 0 ? "Calentamiento" : i === last ? "Final" : "Ejercicio " + i) + '"></button>';
    }).join("");
    let h = '<div class="sess-head"><div class="wrap"><div class="row spread"><a class="link" href="#hoy">← Salir</a><b>Entreno ' + d.key + (d.light ? " · " + G.LIGHTS[d.light].label.toLowerCase() : "") + '</b><span class="small soft">' + (step === 0 ? "Calentar" : step === last ? "Final" : step + " de " + n) + '</span></div><div class="segs">' + segs + "</div></div></div>";
    h += '<section class="band player"><div class="wrap">';
    if (step === 0) {
      h += '<div class="stage">' + fig("walk_rhythm", "fig big") + '</div><h1>Calentamiento</h1><p class="soft">5–8 minutos para preparar el cuerpo. Ve marcando.</p><ul class="checklist">' +
        G.WARM[p.plan].map((t, i) => '<li><input type="checkbox" id="w' + i + '" data-act="warm" data-i="' + i + '"' + (d.warm[i] ? " checked" : "") + '><label for="w' + i + '">' + esc(t) + "</label></li>").join("") + "</ul>" +
        '<div class="nav"><span></span><button type="button" class="btn big" data-act="go" data-s="1">Primer ejercicio →</button></div>';
    } else if (step <= n) {
      const i = step - 1, it = items[i], e = G.EX[it.id], st = d.ex[i];
      h += '<div class="stage">' + fig(it.id, "fig big") + "</div>" + '<p class="cap"><i></i>Lo que brilla es el músculo que trabaja · sube en 1 s, aguanta, baja en 2 s</p>' +
        '<div class="ex-head"><div><h1>' + esc(e.name) + '</h1><p class="soft">' + esc(e.pt) + '</p></div><div class="target"><b>' + st.sets.length + " × " + esc(it.reps) + "</b><span>descanso " + restFor(it, d.light) + " s</span></div></div>" +
        (it.id === "assisted_pullup" ? '<p class="hint">En esta máquina, más peso = más ayuda.</p>' : "") + hintFor(p, it, d);
      if (p.plan === "suave" && i === 3) h += '<div class="pause"><p><b>Pausa larga (opcional).</b> 3 minutos sentada, agua y una canción. Si hoy ya es suficiente, puedes terminar: también cuenta.</p><button type="button" class="btn small berry" data-act="pause">Pausa de 3 min</button></div>';
      h += '<div class="sets">' + st.sets.map((s, j) => {
        const id = "s" + i + "_" + j;
        if (it.nolog) return '<div class="set simple' + (s.done ? " ok" : "") + '"><span class="n">' + (j + 1) + "</span><span>" + esc(it.reps) + '</span><button type="button" class="chk" data-act="set" data-i="' + i + '" data-j="' + j + '" aria-pressed="' + s.done + '" aria-label="Serie ' + (j + 1) + ' hecha">' + CHECK + "</button></div>";
        return '<div class="set' + (s.done ? " ok" : "") + '"><span class="n">' + (j + 1) + "</span>" +
          '<label><input id="' + id + 'w" inputmode="decimal" data-act="val" data-k="w" data-i="' + i + '" data-j="' + j + '" value="' + esc(s.w) + '" placeholder="0" aria-label="Peso serie ' + (j + 1) + '"><span>kg</span></label>' +
          '<label><input id="' + id + 'r" inputmode="numeric" data-act="val" data-k="r" data-i="' + i + '" data-j="' + j + '" value="' + esc(s.r) + '" placeholder="' + esc(it.time ? "seg" : topRep(it.reps) || "") + '" aria-label="' + (it.time ? "Segundos" : "Repeticiones") + " serie " + (j + 1) + '"><span>' + (it.time ? "seg" : "reps") + "</span></label>" +
          '<button type="button" class="chk" data-act="set" data-i="' + i + '" data-j="' + j + '" aria-pressed="' + s.done + '" aria-label="Serie ' + (j + 1) + ' hecha">' + CHECK + "</button></div>";
      }).join("") + "</div>";
      h += "<details><summary>Cómo se hace</summary>" + howTo(e) + "</details>";
      h += '<div class="nav"><button type="button" class="btn ghost" data-act="go" data-s="' + (step - 1) + '">← Atrás</button><button type="button" class="btn big" data-act="go" data-s="' + (step + 1) + '">' + (step === n ? "Terminar →" : "Siguiente →") + "</button></div>";
    } else {
      const doneSets = d.ex.reduce((a, e) => a + e.sets.filter((s) => s.done).length, 0), all = d.ex.reduce((a, e) => a + e.sets.length, 0);
      h += '<div class="finish"><div class="big">' + doneSets + "<span>/" + all + '</span></div><p class="soft">series hechas en ' + Math.max(1, Math.round((Date.now() - d.started) / 60000)) + " min</p></div>";
      if (p.plan !== "suave") h += '<div class="card"><h3>Cardio</h3><p>' + esc(phase.cardio) + '</p><div class="row"><label class="tick"><input type="checkbox" id="cardio" data-act="cardio"' + (d.cardio ? " checked" : "") + '> Hecho</label><label class="field inline"><input id="cmin" inputmode="numeric" data-act="cmin" value="' + esc(d.cmin) + '" placeholder="min" aria-label="Minutos de cardio"></label></div></div>';
      h += '<div class="card sec"><h3>¿Cómo fue?</h3><div class="feel">' + FEEL.map((f) => '<button type="button" data-act="feel" data-f="' + f[0] + '" aria-pressed="' + (d.feel === f[0]) + '">' + f[1] + "</button>").join("") + "</div>" +
        '<label class="field" style="margin-top:12px"><span>Nota (opcional)</span><textarea id="note" data-act="note" rows="2" placeholder="Cómo me sentí, qué máquina me gustó…">' + esc(d.note) + "</textarea></label></div>" +
        '<div class="nav"><button type="button" class="del" data-act="discard">Descartar sesión</button><button type="button" class="btn big" data-act="finish">Guardar sesión</button></div>';
    }
    h += "</div></section>";
    return h;
  }

  /* ---------- Plan ---------- */
  let planTab = null;
  function viewPlan() {
    const p = me(), plan = planOf(p), w = weekNow().w, ph = planTab == null ? phaseOf(w) : planTab, f = plan.phases[ph];
    let h = '<section class="band hero slim"><div class="wrap"><div class="kicker">' + esc(p.name) + "</div><h1>" + esc(plan.title) + "</h1><p>" + esc(plan.who) + ". " + esc(plan.perWeek) + ".</p></div></section>";
    h += '<section class="band"><div class="wrap"><div class="tabs">' + plan.phases.map((x, i) => '<button type="button" data-act="ptab" data-i="' + i + '" aria-pressed="' + (i === ph) + '"><b>Fase ' + (i + 1) + "</b><span>" + esc(x.name) + " · sem. " + x.weeks[0] + "–" + x.weeks[1] + "</span></button>").join("") + "</div>";
    h += "<p>" + esc(f.goal) + '</p><p class="soft"><b>Esfuerzo:</b> ' + esc(f.rir) + ". <b>Cardio:</b> " + esc(f.cardio) + "</p>";
    Object.keys(f.workouts).forEach((k) => {
      h += '<h2 class="sec">Entreno ' + k + '</h2><div class="list">' + f.workouts[k].map((it) =>
        '<button type="button" class="exrow" data-act="exinfo" data-id="' + it.id + '">' + fig(it.id, "fig sm") + '<span class="t"><b>' + esc(G.EX[it.id].name) + '</b><span class="small soft">' + esc(G.EX[it.id].pt) + '</span></span><span class="num"><b>' + (Array.isArray(it.sets) ? it.sets.join("/") : it.sets) + " × " + esc(it.reps) + '</b><span class="small soft">' + it.rest + " s</span></span></button>").join("") + "</div>";
    });
    h += '<p class="small soft">«2/2/3/3» = series en cada semana de la fase.</p>';
    h += '<div class="grid sec"><div class="card"><h3>Semana tipo</h3>' + (p.plan === "suave"
      ? "<p>Fases 1–2: <b>martes y jueves</b> (o 2 de los días en que van sus hermanas, nunca dos seguidos). Fase 3: añade el <b>sábado</b> solo si la fase 2 fue estable.</p>"
      : "<p><b>Lunes, miércoles y viernes</b> (o martes, jueves y sábado). Un día de descanso entre sesiones. Los entrenos se alternan solos.</p>") +
      '</div><div class="card"><h3>Calentamiento</h3><ol>' + G.WARM[p.plan].map((t) => "<li>" + esc(t) + "</li>").join("") + "</ol></div>";
    if (p.plan === "suave") h += '<div class="card"><h3>El semáforo</h3>' + Object.keys(G.LIGHTS).map((k) => '<p><span class="lgt ' + k + '"></span> <b>' + G.LIGHTS[k].label + ":</b> " + esc(G.LIGHTS[k].plan) + "</p>").join("") + "</div>";
    else h += '<div class="card"><h3>Cómo progresar</h3><p>Usa un rango de reps (p. ej. 8–12). Cuando hagas el número de arriba en todas las series con buena técnica, sube al siguiente peso y vuelve a empezar desde abajo. La app te avisa.</p></div>';
    h += "</div></div></section>";
    return h;
  }

  /* ---------- Progreso ---------- */
  let confirmDel = null, progWho = null;
  function viewProgreso() {
    const p = S.people.find((x) => x.id === progWho) || me(), own = p.id === me().id, list = mine(p.id), real = list.filter((s) => s.light !== "rojo");
    const target = p.plan === "suave" ? 28 : 36;
    const vol = real.reduce((a, s) => a + (s.ex || []).reduce((b, e) => b + e.sets.reduce((c, x) => c + num(x.w) * num(x.r), 0), 0), 0);
    const weeks = new Set(list.map((s) => ymd(monday(parse(s.date))))).size;
    let h = '<section class="band hero slim"><div class="wrap"><div class="seg-pick">' + S.people.map((q) => '<button type="button" data-act="progwho" data-id="' + q.id + '" aria-pressed="' + (q.id === p.id) + '">' + esc(q.name) + "</button>").join("") + "</div>" +
      '<div class="stats"><div><div class="big">' + list.length + "<span>/" + target + "</span></div><div>sesiones</div></div><div><div class=\"big\">" + weeks + "</div><div>semanas</div></div>" +
      (p.plan === "suave" ? '<div><div class="big">' + list.filter((s) => s.light === "verde").length + "</div><div>días verdes</div></div>" : '<div><div class="big">' + (vol < 1000 ? kg(vol) + "<span>kg</span>" : kg(Math.round(vol / 100) / 10) + "<span>t</span>") + "</div><div>levantados</div></div>") +
      '</div><div class="hero-bar"><i style="width:' + Math.min(100, Math.round(100 * list.length / target)) + '%"></i></div></div></section>';
    h += '<section class="band"><div class="wrap"><div class="grid">';
    const by = {};
    real.forEach((s) => (s.ex || []).forEach((e) => {
      const m = Math.max(0, ...e.sets.map((x) => num(x.w)));
      if (!m) return;
      by[e.id] = by[e.id] || { first: m, last: m, best: 0 };
      by[e.id].last = m; by[e.id].best = Math.max(by[e.id].best, m);
    }));
    const ids = Object.keys(by), max = Math.max(1, ...ids.map((i) => by[i].best));
    h += '<div class="card"><h3>Pesos</h3>' + (ids.length ? '<div class="bars">' + ids.map((i) => {
      const b = by[i], pct = b.first ? Math.round(100 * (b.last - b.first) / b.first) : 0;
      return '<div class="pbar">' + fig(i, "fig xs") + '<div><div class="row spread small"><b>' + esc(G.EX[i].name) + "</b><span>" + kg(b.first) + " → " + kg(b.last) + " kg" + (pct > 0 ? ' <b class="up">+' + pct + "%</b>" : "") + '</span></div><div class="track"><i style="width:' + Math.max(4, 100 * b.last / max) + '%"></i></div></div></div>';
    }).join("") + "</div>" : '<p class="soft">Aquí verás cómo suben los pesos en cuanto se guarden sesiones.</p>') + "</div>";
    const ms = S.measures.filter((m) => m.person === p.id).sort((a, b) => (a.date < b.date ? 1 : -1));
    h += '<div class="card"><h3>Medidas (una vez al mes)</h3>' + (own ? '<div class="two">' +
      '<label class="field"><span>Fecha</span><input type="date" id="m-date" value="' + ymd(today()) + '"></label>' +
      '<label class="field"><span>Cintura (cm)</span><input id="m-waist" inputmode="decimal"></label>' +
      '<label class="field"><span>Cadera (cm)</span><input id="m-hip" inputmode="decimal"></label>' +
      '<label class="field"><span>Peso (kg, opcional)</span><input id="m-kg" inputmode="decimal"></label></div>' +
      '<button type="button" class="btn small berry" data-act="measure">Guardar medidas</button>' : '<p class="soft small">Solo ' + esc(p.name) + " puede añadir sus medidas.</p>") +
      (ms.length ? '<div class="scroll" style="margin-top:12px"><table><thead><tr><th>Fecha</th><th>Cintura</th><th>Cadera</th><th>Peso</th></tr></thead><tbody>' + ms.map((m) => "<tr><td>" + fmtDate(m.date) + "</td><td>" + esc(m.waist || "–") + "</td><td>" + esc(m.hip || "–") + "</td><td>" + esc(m.kg || "–") + "</td></tr>").join("") + "</tbody></table></div>" : "") + "</div>";
    h += '<div class="card"><h3>Historial</h3>' + (list.length ? '<ul class="hist">' + list.slice().reverse().map((s) => {
      const c = s.light === "rojo" ? "var(--red)" : s.light === "amarillo" ? "var(--amber)" : s.light === "verde" ? "var(--green)" : COLORS[p.color];
      return '<li><span class="lgt" style="background:' + c + '"></span><span class="grow"><b>' + fmtDate(s.date) + "</b> · " + (s.light === "rojo" ? "descanso activo" : "entreno " + esc(s.key)) +
        '<br><span class="small soft">' + (s.mins ? s.mins + " min" : "") + (s.feel ? " · " + esc((FEEL.find((f) => f[0] === s.feel) || [])[1] || "") : "") + (s.note ? " · " + esc(s.note) : "") + (s.local && cloud.db ? " · solo en este teléfono" : "") + "</span></span>" +
        (own ? (p.plan === "suave" && s.light !== "rojo" ? '<button type="button" class="del" data-act="flare" data-id="' + esc(s.id) + '">' + (s.flare ? "Bajón ✓" : "¿Bajón?") + "</button>" : "") +
        '<button type="button" class="del" data-act="del" data-id="' + esc(s.id) + '">' + (confirmDel === s.id ? "¿Seguro?" : "Borrar") + "</button>" : "") + "</li>";
    }).join("") + "</ul>" + (p.plan === "suave" ? '<p class="small soft">Marca «¿Bajón?» si en las 24–48 h siguientes hubo un empeoramiento claro: la app te dirá que la próxima vez no subas.</p>' : "") : '<p class="soft">Las sesiones guardadas aparecerán aquí.</p>') + "</div>";
    h += "</div></div></section>";
    return h;
  }

  /* ---------- Aprende ---------- */
  function viewAprende() {
    const g = S.people.filter((p) => p.plan === "suave").map((p) => p.name);
    const gname = g.length ? g.join(" y ") : "el plan suave";
    let h = '<section class="band hero slim"><div class="wrap"><h1>Aprende el gym</h1><p>Todo lo que nadie te explica el primer día, y por qué el plan es como es.</p>' +
      '<div class="chips"><button type="button" data-act="jump" data-to="maquinas">Los ejercicios</button>' + G.LEARN.map((s) => '<button type="button" data-act="jump" data-to="' + s.id + '">' + esc(s.title) + "</button>").join("") + '<button type="button" data-act="jump" data-to="tnf">Plan suave</button><button type="button" data-act="jump" data-to="ciencia">Ciencia</button></div></div></section>';
    h += '<section class="band"><div class="wrap"><h2 id="maquinas">Los ejercicios</h2><div class="lib">' + Object.keys(G.EX).filter((id) => F.has(id)).map((id) => '<button type="button" class="libcard" data-act="exinfo" data-id="' + id + '">' + fig(id) + "<b>" + esc(G.EX[id].name) + '</b><span class="small soft">' + esc(G.EX[id].zone) + "</span></button>").join("") + "</div>";
    h += '<div class="grid sec">' + G.LEARN.map((s) => '<div class="card" id="' + s.id + '"><h3>' + esc(s.title) + "</h3><dl>" + s.body.map((b) => "<dt>" + esc(b[0]) + "</dt><dd>" + esc(b[1]) + "</dd>").join("") + "</dl></div>").join("") + "</div>";
    h += '<h2 class="sec" id="tnf">El plan de ' + esc(gname) + ": por qué es así</h2>" +
      '<div class="grid">' + G.FND.map((b) => '<div class="card"><h3>' + esc(b[0]) + "</h3><p>" + esc(b[1]) + "</p></div>").join("") + "</div>";
    h += '<div class="grid sec"><div class="card"><h3>Si aparecen síntomas en el gimnasio</h3><ol>' +
      "<li>Paren el ejercicio y siéntense. Sin prisas ni alarma: la calma ayuda.</li>" +
      "<li>Respiración lenta: 4 tiempos dentro, 6 fuera.</li>" +
      "<li>Si hay una crisis: aparten lo que pueda golpear, pongan algo blando bajo la cabeza, no la sujeten ni le pongan nada en la boca, miren la hora y quédense a su lado. Después, de lado y tranquila hasta que se recupere.</li>" +
      "<li>Llamen al <b>112</b> si hay una herida, problemas para respirar, si dura más de lo habitual en ella (o de 5 minutos si no lo saben) o si es distinta a otras veces.</li>" +
      "<li>Sigan siempre el plan que le haya dado su neurólogo: manda sobre esta lista.</li></ol></div>" +
      '<div class="card"><h3>Datos para tener a mano</h3><p class="small soft">Rellénenlo juntas. Lo ven las tres.</p>' +
      '<label class="field"><span>Contacto de emergencia</span><input id="sf-contact" data-act="safety" data-k="contact" value="' + esc(S.safety.contact) + '" placeholder="Nombre y teléfono"></label>' +
      '<label class="field"><span>Neurólogo / fisio</span><input id="sf-doctor" data-act="safety" data-k="doctor" value="' + esc(S.safety.doctor) + '" placeholder="Nombre y teléfono"></label>' +
      '<label class="field"><span>Su plan si hay síntomas</span><textarea id="sf-plan" data-act="safety" data-k="plan" rows="3" placeholder="Lo que les indicó su médico">' + esc(S.safety.plan) + "</textarea></label></div></div>";
    h += '<h2 class="sec" id="ciencia">La ciencia detrás</h2><div class="card"><ol class="src">' + G.SOURCES.map((s) => "<li>" + esc(s[0]) + '<br><span class="soft small">' + esc(s[1]) + "</span></li>").join("") + "</ol>" +
      '<p class="small soft">Esta app es una guía para entrenar con cabeza, no consejo médico. Si alguna tiene una lesión, dolor que no se va o una condición de salud, consulten antes con su médico.</p></div>';
    h += "</div></section>";
    return h;
  }

  /* ---------- Ajustes ---------- */
  let confirmReset = false;
  function viewAjustes() {
    const localN = S.sessions.filter((s) => s.local).length + S.measures.filter((m) => m.local).length;
    let h = '<section class="band"><div class="wrap narrow"><h1>Ajustes</h1>';
    const fb = !(window.claude && window.claude.use) && window.FIREBASE_CONFIG && window.FIREBASE_CONFIG.apiKey;
    h += '<div class="card"><h3>Dónde se guarda</h3><p><span class="syncdot" data-s="' + cloud.state + '"></span> ' + ({ local: "Solo en este teléfono", loading: "Conectando con la nube…", slow: "La nube aún no responde", cloud: "En la nube: lo ven las tres", readonly: "Puedes ver, pero no guardar en la nube" }[cloud.state]) + ".</p>";
    if (fb && group()) {
      h += '<p class="small soft">Para que tus hermanas entren al mismo grupo, mándales este link. Ábranlo una vez en su teléfono y listo.</p><textarea id="inv" rows="2" readonly>' + esc(inviteLink()) + '</textarea><div class="row" style="margin-top:8px"><button type="button" class="btn small berry" data-act="copyinv">Copiar link de invitación</button><button type="button" class="btn small ghost" data-act="leave">Salir del grupo</button></div>';
    } else if (fb) {
      h += '<p class="small soft">Creen un grupo una sola vez (una de las tres) y compartan el link de invitación con las otras dos. Si ya les mandaron uno, ábranlo.</p><button type="button" class="btn small berry" data-act="newgroup">Crear grupo de las tres</button>' +
        '<label class="field" style="margin-top:12px"><span>…o pega aquí el link de invitación</span><input id="joinlink" placeholder="https://…?g=…"></label><button type="button" class="btn small ghost" data-act="join">Unirme</button>';
    } else if (cloud.db) h += '<p class="small soft">Cada una abre el mismo link con su cuenta de Claude y elige su nombre.</p>';
    if (cloud.db && localN && cloud.state === "cloud") h += '<button type="button" class="btn small berry" data-act="upload">Subir ' + localN + " registros de este teléfono</button>";
    h += "</div>";
    h += '<div class="card sec"><h3>Las tres</h3>' + S.people.map((p, i) =>
      '<div class="two"><label class="field"><span>Nombre ' + (i + 1) + '</span><input id="pn' + i + '" data-act="pname" data-i="' + i + '" value="' + esc(p.name) + '"></label>' +
      '<label class="field"><span>Plan</span><select id="pp' + i + '" data-act="pplan" data-i="' + i + '"><option value="fuerza"' + (p.plan === "fuerza" ? " selected" : "") + '>Fuerza</option><option value="suave"' + (p.plan === "suave" ? " selected" : "") + ">Suave (adaptado)</option></select></label></div>").join("") + "</div>";
    h += '<div class="card sec"><h3>Fecha de inicio</h3><p class="soft small">Con ella la app sabe en qué semana van.</p><label class="field"><span>Empezamos el</span><input type="date" id="start" data-act="start-date" value="' + esc(S.start) + '"></label></div>';
    h += '<div class="card sec"><h3>Copia de seguridad</h3><p class="soft small">Copia este texto y guárdalo en tus notas por si acaso.</p>' +
      '<textarea id="exp" rows="3" readonly>' + esc(JSON.stringify({ people: S.people, start: S.start, safety: S.safety, sessions: S.sessions, measures: S.measures })) + '</textarea><div class="row" style="margin-top:8px"><button type="button" class="btn small berry" data-act="copy">Copiar</button></div>' +
      '<label class="field" style="margin-top:14px"><span>Restaurar desde una copia</span><textarea id="imp" rows="2" placeholder="Pega aquí el texto copiado"></textarea></label><button type="button" class="btn small ghost" data-act="import">Restaurar</button></div>';
    h += '<div class="card sec"><h3>Este teléfono</h3><div class="row"><button type="button" class="btn small ghost" data-act="switch">Cambiar de persona</button><button type="button" class="btn small ghost danger" data-act="reset">' + (confirmReset ? "Toca otra vez para borrar" : "Borrar datos de este teléfono") + "</button></div></div>";
    h += '<p class="small soft sec">Las Tres · programa de 12 semanas basado en las guías del ACSM y la OMS y en la fisioterapia para el TNF. Ver «Aprende → Ciencia».</p></div></section>';
    return h;
  }

  /* ---------- router ---------- */
  const VIEWS = { hoy: viewHoy, sesion: viewSesion, plan: viewPlan, progreso: viewProgreso, aprende: viewAprende, ajustes: viewAjustes };
  let view = "hoy";
  function render(keepScroll) {
    const y = window.scrollY;
    drawWho();
    document.body.classList.toggle("in-session", view === "sesion" && !!cur);
    document.body.classList.toggle("no-user", !cur);
    main.innerHTML = cur ? VIEWS[view]() : viewWho();
    document.querySelectorAll(".tabbar a").forEach((a) => a.classList.toggle("on", a.dataset.nav === view));
    F.watch(main);
    if (keepScroll) window.scrollTo(0, y);
  }
  function route() {
    const h = (location.hash || "#hoy").slice(1);
    view = VIEWS[h] ? h : "hoy";
    closeEx(); render(); window.scrollTo(0, 0);
  }
  window.addEventListener("hashchange", route);

  /* ---------- acciones ---------- */
  const draftOf = () => S.drafts[me().id];
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !$("#sheet").hidden) closeEx(); });
  document.addEventListener("click", (ev) => {
    if (ev.target.id === "sheet") { closeEx(); return; }
    const b = ev.target.closest("[data-act]");
    if (!b) return;
    const a = b.dataset.act, p = me(), d = draftOf();
    if (a === "pick") { setMe(b.dataset.id); progWho = null; render(); window.scrollTo(0, 0); return; }
    if (a === "switch") { cur = null; try { localStorage.removeItem(ME); } catch (e) {} if (location.hash !== "#hoy") location.hash = "#hoy"; render(); return; }
    if (a === "close") { closeEx(); return; }
    if (a === "exinfo") { openEx(b.dataset.id); return; }
    if (a === "light") { pickLight[p.id] = b.dataset.l; render(true); return; }
    if (a === "start") { audioOn(); if (!d) { S.drafts[p.id] = newDraft(p); saveLocal(); } location.hash = "#sesion"; return; }
    if (a === "rest-day") {
      const w = weekNow().w, s = { id: uid(), person: p.id, date: ymd(today()), ts: Date.now(), week: w, phase: phaseOf(w), key: "-", light: "rojo", ex: [], mins: 0, feel: "", note: "Descanso activo", local: true };
      S.sessions.push(s); delete pickLight[p.id]; saveLocal(); putDoc("sessions", s); toast("Guardado. Cuidarte también es entrenar."); render(); return;
    }
    if (a === "go" && d) { d.step = +b.dataset.s; saveLocal(); render(); window.scrollTo(0, 0); return; }
    if (a === "set" && d) {
      audioOn();
      const i = +b.dataset.i, j = +b.dataset.j, s = d.ex[i].sets[j];
      s.done = !s.done;
      const it = planOf(p).phases[d.phase].workouts[d.key][i];
      if (s.done && !it.nolog && !s.r) s.r = String(topRep(it.reps) || "");
      if (s.done && d.ex[i].sets[j + 1] && !d.ex[i].sets[j + 1].w) d.ex[i].sets[j + 1].w = s.w;
      saveLocal(); render(true);
      if (s.done) { restStart(restFor(it, d.light)); if (j === d.ex[i].sets.length - 1) toast("¡" + G.EX[it.id].name + " hecho!"); }
      return;
    }
    if (a === "pause") { audioOn(); restStart(180); return; }
    if (a === "feel" && d) { d.feel = b.dataset.f; saveLocal(); render(true); return; }
    if (a === "finish" && d) {
      const mins = Math.max(1, Math.round((Date.now() - d.started) / 60000));
      const ex = d.ex.map((e) => ({ id: e.id, sets: e.sets.filter((s) => s.done).map((s) => ({ w: s.w, r: s.r })) })).filter((e) => e.sets.length);
      const n = d.ex.reduce((x, e) => x + e.sets.filter((s) => s.done).length, 0);
      if (!n && !d.cardio) { toast("Marca al menos una serie antes de guardar"); return; }
      const s = { id: uid(), person: p.id, date: ymd(today()), ts: Date.now(), week: d.week, phase: d.phase, key: d.key, light: d.light, ex: ex, cardio: d.cardio, cmin: d.cmin, mins: Math.min(mins, 240), feel: d.feel, note: d.note, local: true };
      S.sessions.push(s); delete S.drafts[p.id]; delete pickLight[p.id]; restStop(); saveLocal(); putDoc("sessions", s);
      toast("¡Sesión guardada, " + p.name + "!"); progWho = null; location.hash = "#progreso"; return;
    }
    if (a === "discard" && d) {
      if (b.dataset.sure) { delete S.drafts[p.id]; restStop(); saveLocal(); location.hash = "#hoy"; }
      else { b.dataset.sure = "1"; b.textContent = "Toca otra vez para descartar"; }
      return;
    }
    if (a === "ptab") { planTab = +b.dataset.i; render(true); return; }
    if (a === "progwho") { progWho = b.dataset.id; confirmDel = null; render(true); return; }
    if (a === "measure") {
      const v = (id) => $(id).value.trim();
      if (!v("#m-waist") && !v("#m-hip") && !v("#m-kg")) { toast("Escribe al menos una medida"); return; }
      const m = { id: uid(), person: p.id, date: v("#m-date") || ymd(today()), waist: v("#m-waist"), hip: v("#m-hip"), kg: v("#m-kg"), local: true };
      S.measures.push(m); saveLocal(); putDoc("measures", m); toast("Medidas guardadas"); render(true); return;
    }
    if (a === "flare") {
      const s = S.sessions.find((x) => x.id === b.dataset.id);
      if (s) { s.flare = !s.flare; saveLocal(); render(true); if (cloud.db && !s.local) cloud.db.doc("sessions/" + s.id).update({ flare: s.flare }).catch(cloudFail); }
      return;
    }
    if (a === "del") {
      if (confirmDel === b.dataset.id) {
        const s = S.sessions.find((x) => x.id === b.dataset.id);
        S.sessions = S.sessions.filter((x) => x.id !== b.dataset.id); confirmDel = null; saveLocal(); if (s) dropDoc("sessions", s); toast("Sesión borrada");
      } else confirmDel = b.dataset.id;
      render(true); return;
    }
    if (a === "jump") { const el = document.getElementById(b.dataset.to); if (el) el.scrollIntoView({ behavior: "smooth" }); return; }
    if (a === "copy") {
      const t = $("#exp"); t.select();
      try { navigator.clipboard.writeText(t.value).then(() => toast("Copiado"), () => toast("Selecciona el texto y cópialo")); } catch (e) { toast("Selecciona el texto y cópialo"); }
      return;
    }
    if (a === "import") {
      try {
        const data = JSON.parse($("#imp").value); if (!data.people || !data.sessions) throw 0;
        S.people = data.people; S.start = data.start || S.start; S.safety = data.safety || S.safety;
        const have = new Set(S.sessions.map((s) => s.id));
        data.sessions.forEach((s) => { if (s && s.id && !have.has(s.id)) { s.local = true; S.sessions.push(s); } });
        (data.measures || []).forEach((m) => { if (m && !S.measures.some((x) => x.id === m.id)) { m.local = true; m.id = m.id || uid(); S.measures.push(m); } });
        saveLocal(); pushCfg(); toast("Datos restaurados"); render();
      } catch (e) { toast("Ese texto no es una copia válida"); }
      return;
    }
    if (a === "newgroup") {
      const g = Array.from(crypto.getRandomValues(new Uint8Array(12)), (x) => "abcdefghijkmnpqrstuvwxyz23456789"[x % 32]).join("");
      setGroup(g); pushAfterJoin = true; startFirebase().then(() => render(true)); render(true); toast("Grupo creado. Copia el link de invitación."); return;
    }
    if (a === "join") {
      const m = ($("#joinlink").value.match(/[?&]g=([a-z0-9]{12,})/i) || [])[1];
      if (!m) { toast("Ese link no tiene código de grupo"); return; }
      setGroup(m); startFirebase().then(() => render(true)); render(true); toast("Conectando con el grupo…"); return;
    }
    if (a === "leave") {
      if (b.dataset.sure) { setGroup(""); location.reload(); }
      else { b.dataset.sure = "1"; b.textContent = "Toca otra vez para salir"; }
      return;
    }
    if (a === "copyinv") {
      const t = $("#inv"); t.select();
      try { navigator.clipboard.writeText(t.value).then(() => toast("Link copiado: mándalo por WhatsApp"), () => toast("Selecciona el link y cópialo")); } catch (e) { toast("Selecciona el link y cópialo"); }
      return;
    }
    if (a === "upload") {
      const ss = S.sessions.filter((s) => s.local), mm = S.measures.filter((m) => m.local);
      b.disabled = true; b.textContent = "Subiendo…";
      (async () => { for (const s of ss) await putDoc("sessions", s); for (const m of mm) await putDoc("measures", m); toast("Subido a la nube"); render(true); })();
      return;
    }
    if (a === "reset") {
      if (confirmReset) { try { localStorage.removeItem(KEY); localStorage.removeItem(ME); } catch (e) {} confirmReset = false; S = fresh(); cur = null; toast("Datos de este teléfono borrados"); location.hash = "#hoy"; render(); }
      else { confirmReset = true; render(true); }
      return;
    }
  });
  document.addEventListener("input", (ev) => {
    const t = ev.target, a = t.dataset && t.dataset.act;
    if (!a) return;
    const d = draftOf();
    if (a === "val" && d) { d.ex[+t.dataset.i].sets[+t.dataset.j][t.dataset.k] = t.value.trim(); saveLocal(); }
    else if (a === "note" && d) { d.note = t.value; saveLocal(); }
    else if (a === "cmin" && d) { d.cmin = t.value; saveLocal(); }
    else if (a === "safety") { S.safety[t.dataset.k] = t.value; saveLocal(); pushCfg(); }
    else if (a === "pname") { S.people[+t.dataset.i].name = t.value || "Sin nombre"; saveLocal(); pushCfg(); drawWho(); }
  });
  document.addEventListener("change", (ev) => {
    const t = ev.target, a = t.dataset && t.dataset.act;
    if (!a) return;
    const d = draftOf();
    if (a === "warm" && d) { d.warm[+t.dataset.i] = t.checked; saveLocal(); render(true); }
    else if (a === "cardio" && d) { d.cardio = t.checked; saveLocal(); }
    else if (a === "pplan") { S.people[+t.dataset.i].plan = t.value; delete S.drafts[S.people[+t.dataset.i].id]; saveLocal(); pushCfg(); toast("Plan cambiado"); }
    else if (a === "start-date" && t.value) { S.start = t.value; saveLocal(); pushCfg(); toast("Fecha guardada"); }
  });

  /* ---------- arranque ---------- */
  readInvite();
  load();
  drawSync();
  route();
  startCloud();
}

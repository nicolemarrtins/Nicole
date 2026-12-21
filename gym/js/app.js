/* Las Tres — app de gimnasio. Sin dependencias. Datos solo en este dispositivo. */
{
  const G = window.GYM;
  const KEY = "lastres-v1";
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
  const CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';

  /* ---------- estado ---------- */
  function fresh() {
    return {
      v: 1, start: ymd(monday(today())), cur: "p1",
      people: [
        { id: "p1", name: "Nicole", plan: "fuerza", color: "n" },
        { id: "p2", name: "Fabiola", plan: "fuerza", color: "f" },
        { id: "p3", name: "Grecia", plan: "suave", color: "g" }
      ],
      sessions: [], drafts: {}, measures: [], safety: { contact: "", doctor: "", plan: "" }
    };
  }
  let S = fresh();
  function load(data) {
    try {
      const raw = data && data.people ? data : JSON.parse(localStorage.getItem(KEY) || "null");
      if (raw && raw.people) S = Object.assign(fresh(), raw);
    } catch (e) { /* sin almacenamiento: seguimos en memoria */ }
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {}
  }

  const me = () => S.people.find((p) => p.id === S.cur) || S.people[0];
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
  function setsFor(item, wk, light) {
    const n = Array.isArray(item.sets) ? item.sets[wk] : item.sets;
    return light === "amarillo" ? 1 : n;
  }
  const restFor = (item, light) => (light === "amarillo" ? item.rest * 2 : item.rest);
  function cardioMin(p, ph) {
    if (p.plan === "suave") return 0;
    return [15, 22, 25][ph];
  }
  function estimate(p, ph, wk, key, light) {
    const items = planOf(p).phases[ph].workouts[key];
    let s = 0;
    items.forEach((it) => {
      const n = setsFor(it, wk, light);
      const m = it.time && it.nolog ? (parseInt(it.reps, 10) || 4) * 60 : 45;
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
  function weekTarget(p, ph) { return p.plan === "suave" ? [2, 2, 3][ph] : 3; }
  function weekCount(pid) {
    const m = ymd(monday(today()));
    return S.sessions.filter((s) => s.person === pid && s.date >= m).length;
  }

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

  /* ---------- dibujo: quién entrena ---------- */
  function drawWho() {
    $("#who").innerHTML = S.people.map((p) =>
      '<button type="button" role="tab" data-act="who" data-id="' + p.id + '" aria-selected="' + (p.id === S.cur) + '">' +
      '<span class="dot" style="background:' + COLORS[p.color] + '">' + esc(p.name.charAt(0).toUpperCase()) + "</span>" + esc(p.name) + "</button>").join("");
  }

  const ART = '<svg viewBox="0 0 320 220" role="img" aria-label="Mancuerna y pesa rusa">' +
    '<ellipse cx="160" cy="196" rx="140" ry="14" fill="rgba(0,0,0,.18)"/>' +
    '<path d="M196 92c0-24 17-42 40-42s40 18 40 42" fill="none" stroke="#1d2600" stroke-width="16" stroke-linecap="round"/>' +
    '<path d="M196 92c0-24 17-42 40-42s40 18 40 42" fill="none" stroke="#d8ff3e" stroke-width="9" stroke-linecap="round"/>' +
    '<path d="M236 82c38 0 64 30 64 66 0 22-9 38-22 48h-84c-13-10-22-26-22-48 0-36 26-66 64-66z" fill="#d8ff3e"/>' +
    '<path d="M278 196c13-10 22-26 22-48 0-36-26-66-64-66 20 10 38 36 38 66 0 20-6 36-14 48z" fill="#a8cc1f"/>' +
    '<path d="M196 118c8-14 22-24 38-26" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".7"/>' +
    '<text x="236" y="160" text-anchor="middle" font-family="Unbounded,sans-serif" font-weight="800" font-size="26" fill="#1d2600">8</text>' +
    '<rect x="40" y="160" width="140" height="12" rx="6" fill="#ffd7e3"/>' +
    '<rect x="40" y="160" width="140" height="5" rx="2.5" fill="#fff" opacity=".6"/>' +
    '<rect x="22" y="128" width="30" height="66" rx="10" fill="#2a0a18"/><rect x="26" y="132" width="8" height="58" rx="4" fill="#5c2a40"/>' +
    '<rect x="50" y="138" width="16" height="46" rx="6" fill="#ff3d7f"/>' +
    '<rect x="168" y="128" width="30" height="66" rx="10" fill="#2a0a18"/><rect x="172" y="132" width="8" height="58" rx="4" fill="#5c2a40"/>' +
    '<rect x="154" y="138" width="16" height="46" rx="6" fill="#ff3d7f"/>' +
    '<circle cx="86" cy="58" r="5" fill="#ffd7e3"/><circle cx="120" cy="34" r="3" fill="#ffd7e3" opacity=".7"/><circle cx="150" cy="64" r="4" fill="#d8ff3e"/>' +
    "</svg>";

  /* ---------- Hoy ---------- */
  let pickLight = {};
  function viewHoy() {
    const p = me(), plan = planOf(p), wn = weekNow(), w = wn.w, ph = phaseOf(w), wk = (w - 1) % 4, phase = plan.phases[ph];
    const draft = S.drafts[p.id];
    const key = draft ? draft.key : nextKey(p, ph);
    const light = p.plan === "suave" ? (draft ? draft.light : pickLight[p.id] || "") : "";
    const items = phase.workouts[key];
    const status = wn.pre ? "Empiezan en " + wn.until + (wn.until === 1 ? " día" : " días") + " · Semana 1 de 12"
      : wn.done ? "¡12 semanas completadas!" : "Semana " + w + " de 12";
    const deload = (w === 8) ? " · semana suave" : (w === 12 ? " · semana de logros" : "");
    let h = '<section class="band hero"><div class="wrap"><div>' +
      '<div class="kicker">' + status + " · Fase " + (ph + 1) + ": " + esc(phase.name) + deload + "</div>" +
      "<h1>" + esc(p.name) + ", hoy toca el entreno " + key + "</h1>" +
      "<p>" + esc(plan.title) + ". " + esc(phase.goal) + "</p>";
    if (p.plan === "suave" && !draft) {
      h += '<p style="margin-top:14px"><b>¿Cómo estás hoy?</b></p><div class="lights">' +
        Object.keys(G.LIGHTS).map((k) => '<button type="button" class="light ' + k + '" data-act="light" data-l="' + k + '" aria-pressed="' + (light === k) + '"><b>' + G.LIGHTS[k].label + '</b><span class="small">' + G.LIGHTS[k].text + "</span></button>").join("") +
        "</div>" + (light ? '<p class="hint" style="color:var(--ink)">' + G.LIGHTS[light].plan + "</p>" : "");
    }
    if (light !== "rojo") {
      h += '<div class="meta"><span class="pill">' + items.length + " ejercicios</span>" +
        '<span class="pill">≈ ' + estimate(p, ph, wk, key, light) + " min</span>" +
        '<span class="pill">' + esc(phase.rir) + "</span></div>";
      const can = p.plan !== "suave" || light || draft;
      h += '<button type="button" class="btn" data-act="start"' + (can ? "" : " disabled") + ">" + (draft ? "Seguir con la sesión" : "Empezar entreno " + key) + "</button>" +
        (can ? "" : '<p class="small" style="margin-top:8px;opacity:.85">Elige un color del semáforo para empezar.</p>');
    } else {
      h += '<div class="meta"></div><button type="button" class="btn" data-act="rest-day">Hice mi descanso activo</button>';
    }
    h += '</div><div class="art">' + ART + "</div></div>" +
      '<div class="wrap tl"><div class="weeks" aria-label="Las 12 semanas">' +
      Array.from({ length: 12 }, (_, i) => '<div class="' + (i + 1 < w || wn.done ? "done" : i + 1 === w && !wn.pre ? "now" : "") + '">' + (i + 1) + "</div>").join("") +
      '</div><div class="phases">' + plan.phases.map((f, i) => "<span>" + (i + 1) + ". " + esc(f.name) + "</span>").join("") + "</div></div></section>";

    // las tres esta semana
    h += '<section class="band"><div class="wrap"><h2>Las tres esta semana</h2><div class="trio">' +
      S.people.map((q) => {
        const t = weekTarget(q, ph), c = weekCount(q.id);
        return '<div class="card"><span class="dot" style="background:' + COLORS[q.color] + '">' + esc(q.name.charAt(0)) + '</span><div><b>' + esc(q.name) + '</b><div class="small muted">' + c + " de " + t + (c >= t ? " · ¡semana cumplida!" : "") +
          '</div><div class="pips">' + Array.from({ length: t }, (_, i) => '<i class="' + (i < c ? "on" : "") + '" style="' + (i < c ? "background:" + COLORS[q.color] : "") + '"></i>').join("") + "</div></div></div>";
      }).join("") + "</div>";

    // qué incluye hoy
    h += '<div class="grid sec"><div class="card"><h3>El entreno ' + key + " de hoy</h3><table><tbody>" +
      items.map((it) => "<tr><td>" + esc(G.EX[it.id].name) + '</td><td class="num">' + setsFor(it, wk, light) + " × " + esc(it.reps) + "</td></tr>").join("") +
      "</tbody></table></div>" +
      '<div class="card"><h3>Cardio y pasos</h3><p>' + esc(phase.cardio) + '</p><p class="muted small">Fuera del gym: intenten llegar a 7.000–10.000 pasos al día. Subir escaleras y caminar a todas partes suma.</p></div>';
    const last = mine(p.id).slice(-1)[0];
    h += '<div class="card"><h3>Tu última sesión</h3>' + (last ? "<p>" + fmtDate(last.date) + " · " + (last.light === "rojo" ? "descanso activo" : "entreno " + esc(last.key)) + (last.feel ? " · " + esc((FEEL.find((f) => f[0] === last.feel) || [])[1] || "") : "") + "</p>" + (last.note ? '<p class="muted">«' + esc(last.note) + "»</p>" : "") : '<p class="muted">Todavía nada. ¡La primera es la más importante!</p>') +
      '<a class="btn small ghost" href="#plan">Ver el plan completo</a></div></div></div></section>';
    return h;
  }

  /* ---------- Sesión ---------- */
  function newDraft(p) {
    const wn = weekNow(), w = wn.w, ph = phaseOf(w), wk = (w - 1) % 4, key = nextKey(p, ph), light = p.plan === "suave" ? pickLight[p.id] || "verde" : "";
    const items = planOf(p).phases[ph].workouts[key];
    return {
      person: p.id, week: w, phase: ph, wk: wk, key: key, light: light, started: Date.now(),
      warm: G.WARM[p.plan].map(() => false), cardio: false, cmin: "", feel: "", note: "",
      ex: items.map((it) => {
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
      if (d.light === "verde" && prev.length === 2 && prev.every((s) => s.feel === "facil" || s.feel === "bien") && !prev.some((s) => s.flare))
        return '<p class="hint up">' + txt + ". Las 2 últimas fueron bien: puedes subir UNA cosa (+1 rep o el siguiente peso).</p>";
      return '<p class="hint">' + txt + ". Mantén lo mismo.</p>";
    }
    const top = topRep(it.reps), planned = setsFor(it, d.wk, "");
    if (top && last.length >= planned && last.every((s) => num(s.r) >= top)) return '<p class="hint up">' + txt + ". ¡Hiciste " + top + " en todas! Sube peso hoy.</p>";
    return '<p class="hint">' + txt + ". Intenta una rep más que la última vez.</p>";
  }
  function viewSesion() {
    const p = me(), d = S.drafts[p.id];
    if (!d) return '<section class="band"><div class="wrap"><h1>No hay sesión en curso</h1><p>Empieza el entreno de hoy desde la pantalla principal.</p><a class="btn berry" href="#hoy">Ir a Hoy</a></div></section>';
    const plan = planOf(p), phase = plan.phases[d.phase], items = phase.workouts[d.key];
    const done = d.ex.reduce((a, e) => a + e.sets.filter((s) => s.done).length, 0), all = d.ex.reduce((a, e) => a + e.sets.length, 0);
    let h = '<div class="sess-head"><div class="wrap row spread"><div><b>' + esc(p.name) + " · Entreno " + d.key + "</b>" +
      '<div class="small muted">Semana ' + d.week + " · " + done + " de " + all + " series" + (d.light ? " · semáforo " + G.LIGHTS[d.light].label.toLowerCase() : "") + '</div></div><a class="btn small berry" href="#fin">Terminar</a></div></div>';
    h += '<section class="band" style="padding-top:18px"><div class="wrap" style="max-width:760px">';
    h += '<div class="ex"><h3>Calentamiento</h3><ul class="checklist" style="margin-top:8px">' +
      G.WARM[p.plan].map((t, i) => '<li><input type="checkbox" id="w' + i + '" data-act="warm" data-i="' + i + '"' + (d.warm[i] ? " checked" : "") + '><label for="w' + i + '">' + esc(t) + "</label></li>").join("") + "</ul></div>";
    items.forEach((it, i) => {
      const e = G.EX[it.id], st = d.ex[i];
      if (!st) return;
      if (p.plan === "suave" && i === 3) h += '<div class="pause"><h3>Pausa larga (opcional)</h3><p>3 minutos sentada. Agua, una canción, charla. Si hoy ya es suficiente, puedes terminar aquí: también cuenta.</p><button type="button" class="btn small berry" data-act="pause">Empezar pausa de 3 min</button></div>';
      const complete = st.sets.every((s) => s.done);
      h += '<article class="ex' + (complete ? " complete" : "") + '" id="ex' + i + '"><div class="row spread" style="align-items:flex-start"><div><h3>' + esc(e.name) + '</h3><div class="pt">' + esc(e.pt) + " · " + esc(e.zone) + '</div></div><div class="target">' + st.sets.length + " × " + esc(it.reps) + "</div></div>";
      h += '<div class="small muted" style="margin-top:4px">Descanso ' + restFor(it, d.light) + " s" + (it.id === "assisted_pullup" ? " · en esta máquina más peso = más ayuda" : "") + "</div>";
      h += hintFor(p, it, d);
      h += '<div class="sets">' + st.sets.map((s, j) => {
        const id = "s" + i + "_" + j;
        if (it.nolog) return '<div class="set simple"><span class="n">' + (j + 1) + '</span><span>' + esc(it.reps) + '</span><button type="button" class="chk" data-act="set" data-i="' + i + '" data-j="' + j + '" aria-pressed="' + s.done + '" aria-label="Serie ' + (j + 1) + ' hecha">' + CHECK + "</button></div>";
        return '<div class="set"><span class="n">' + (j + 1) + "</span>" +
          '<label><input id="' + id + 'w" inputmode="decimal" data-act="val" data-k="w" data-i="' + i + '" data-j="' + j + '" value="' + esc(s.w) + '" placeholder="0" aria-label="Peso serie ' + (j + 1) + '"><span>kg</span></label>' +
          '<label><input id="' + id + 'r" inputmode="numeric" data-act="val" data-k="r" data-i="' + i + '" data-j="' + j + '" value="' + esc(s.r) + '" placeholder="' + esc(it.time ? "seg" : topRep(it.reps) || "") + '" aria-label="' + (it.time ? "Segundos" : "Repeticiones") + " serie " + (j + 1) + '"><span>' + (it.time ? "seg" : "reps") + "</span></label>" +
          '<button type="button" class="chk" data-act="set" data-i="' + i + '" data-j="' + j + '" aria-pressed="' + s.done + '" aria-label="Serie ' + (j + 1) + ' hecha">' + CHECK + "</button></div>";
      }).join("") + "</div>";
      h += "<details><summary>Cómo se hace</summary><p><b>Prepara:</b> " + esc(e.setup) + "</p><ol>" + e.steps.map((s) => "<li>" + esc(s) + "</li>").join("") + "</ol>" +
        (e.cues.length ? "<p><b>Piensa en:</b> " + e.cues.map(esc).join(" ") + "</p>" : "") + (e.avoid.length ? "<p><b>Evita:</b> " + e.avoid.map(esc).join(" ") + "</p>" : "") + "</details></article>";
    });
    if (p.plan !== "suave") {
      h += '<div class="ex"><h3>Cardio</h3><p>' + esc(phase.cardio) + '</p><div class="row"><label class="row" style="gap:8px"><input type="checkbox" id="cardio" data-act="cardio"' + (d.cardio ? " checked" : "") + ' style="width:22px;height:22px;accent-color:var(--berry)"> Hecho</label>' +
        '<div class="field" style="margin:0;max-width:140px"><input id="cmin" inputmode="numeric" data-act="cmin" value="' + esc(d.cmin) + '" placeholder="minutos" aria-label="Minutos de cardio"></div></div></div>';
    }
    h += '<div class="ex" id="fin"><h3>¿Cómo fue?</h3><div class="feel">' + FEEL.map((f) => '<button type="button" data-act="feel" data-f="' + f[0] + '" aria-pressed="' + (d.feel === f[0]) + '">' + f[1] + "</button>").join("") + "</div>" +
      '<div class="field" style="margin-top:12px"><span>Nota (opcional)</span><textarea id="note" data-act="note" rows="2" placeholder="Cómo me sentí, qué máquina me gustó…">' + esc(d.note) + "</textarea></div>" +
      '<div class="row"><button type="button" class="btn" data-act="finish">Guardar sesión</button><button type="button" class="del" data-act="discard">Descartar</button></div></div>';
    h += "</div></section>";
    return h;
  }

  /* ---------- Plan ---------- */
  let planTab = null;
  function viewPlan() {
    const p = me(), plan = planOf(p), w = weekNow().w, ph = planTab == null ? phaseOf(w) : planTab, f = plan.phases[ph];
    let h = '<section class="band hero" style="padding-bottom:28px"><div class="wrap" style="display:block"><div class="kicker">' + esc(p.name) + "</div><h1>" + esc(plan.title) + "</h1><p>" + esc(plan.who) + ". " + esc(plan.perWeek) + ".</p></div></section>";
    h += '<section class="band"><div class="wrap"><div class="tabs">' + plan.phases.map((x, i) => '<button type="button" data-act="ptab" data-i="' + i + '" aria-pressed="' + (i === ph) + '">Fase ' + (i + 1) + " · sem. " + x.weeks[0] + "–" + x.weeks[1] + "</button>").join("") + "</div>";
    h += "<h2>" + esc(f.name) + "</h2><p>" + esc(f.goal) + '</p><p class="muted"><b>Esfuerzo:</b> ' + esc(f.rir) + ". <b>Cardio:</b> " + esc(f.cardio) + "</p>";
    h += '<div class="grid sec">' + Object.keys(f.workouts).map((k) => '<div class="card"><h3>Entreno ' + k + '</h3><div class="scroll"><table><thead><tr><th>Ejercicio</th><th>Series × reps</th><th>Desc.</th></tr></thead><tbody>' +
      f.workouts[k].map((it) => "<tr><td>" + esc(G.EX[it.id].name) + '<div class="small muted">' + esc(G.EX[it.id].pt) + '</div></td><td class="num">' + (Array.isArray(it.sets) ? it.sets.join("/") : it.sets) + " × " + esc(it.reps) + '</td><td class="num">' + it.rest + " s</td></tr>").join("") +
      "</tbody></table></div></div>").join("") + "</div>";
    h += '<p class="small muted" style="margin-top:10px">«2/2/3/3» = series en cada semana de la fase.</p>';
    h += '<div class="grid sec"><div class="card"><h3>Semana tipo</h3>' + (p.plan === "suave"
      ? "<p>Fase 1–2: <b>martes y jueves</b> (o 2 de los días en que van sus hermanas, nunca dos seguidos). Fase 3: añade el <b>sábado</b> solo si la fase 2 fue estable.</p><p class=\"muted small\">Los entrenos se alternan solos: A, B, A, B…</p>"
      : "<p><b>Lunes, miércoles y viernes</b> (o martes, jueves y sábado). Un día de descanso entre sesiones. Los entrenos se alternan solos: A, B, A… y en la fase 3, A, B, C.</p><p class=\"muted small\">Los días libres: caminar, bailar, nadar… todo suma.</p>") +
      '</div><div class="card"><h3>Calentamiento</h3><ol>' + G.WARM[p.plan].map((t) => "<li>" + esc(t) + "</li>").join("") + "</ol></div>";
    if (p.plan === "suave") h += '<div class="card"><h3>El semáforo</h3>' + Object.keys(G.LIGHTS).map((k) => '<p><span class="lgt" style="background:' + (k === "verde" ? "#36c46b" : k === "amarillo" ? "var(--amber)" : "var(--red)") + '"></span> <b>' + G.LIGHTS[k].label + ":</b> " + esc(G.LIGHTS[k].plan) + "</p>").join("") + "</div>";
    else h += '<div class="card"><h3>Cómo progresar</h3><p>Usa un rango de reps (p. ej. 8–12). Cuando hagas el número de arriba en todas las series con buena técnica, sube el peso al siguiente escalón y vuelve a empezar desde abajo. La app te avisa.</p></div>';
    h += "</div></div></section>";
    return h;
  }

  /* ---------- Progreso ---------- */
  let confirmDel = null;
  function viewProgreso() {
    const p = me(), list = mine(p.id), real = list.filter((s) => s.light !== "rojo");
    const target = p.plan === "suave" ? 28 : 36;
    const vol = real.reduce((a, s) => a + (s.ex || []).reduce((b, e) => b + e.sets.reduce((c, x) => c + num(x.w) * num(x.r), 0), 0), 0);
    const weeks = new Set(list.map((s) => ymd(monday(parse(s.date))))).size;
    let h = '<section class="band hero" style="padding-bottom:28px"><div class="wrap" style="display:block"><div class="kicker">Progreso de ' + esc(p.name) + "</div>" +
      '<div class="stats"><div><div class="big">' + list.length + '<span style="font-size:.45em"> / ' + target + '</span></div><div>sesiones</div></div><div><div class="big">' + weeks + '</div><div>semanas entrenando</div></div>' +
      (p.plan === "suave" ? '<div><div class="big">' + list.filter((s) => s.light === "verde").length + "</div><div>días verdes</div></div>" : '<div><div class="big">' + (vol < 1000 ? kg(vol) + '<span style="font-size:.45em"> kg</span>' : kg(Math.round(vol / 100) / 10) + '<span style="font-size:.45em"> t</span>') + '</div><div>levantados en total</div></div>') + "</div></div></section>";
    h += '<section class="band"><div class="wrap"><div class="grid">';
    // fuerza por ejercicio
    const by = {};
    real.forEach((s) => (s.ex || []).forEach((e) => {
      const m = Math.max(0, ...e.sets.map((x) => num(x.w)));
      if (!m) return;
      by[e.id] = by[e.id] || { first: m, last: m, best: 0 };
      by[e.id].last = m; by[e.id].best = Math.max(by[e.id].best, m);
    }));
    const ids = Object.keys(by), max = Math.max(1, ...ids.map((i) => by[i].best));
    h += '<div class="card"><h3>Tus pesos</h3>' + (ids.length ? '<div class="bars">' + ids.map((i) => {
      const b = by[i], pct = b.first ? Math.round(100 * (b.last - b.first) / b.first) : 0;
      return '<div class="bar"><div class="row spread small"><b>' + esc(G.EX[i].name) + "</b><span>" + kg(b.first) + " → " + kg(b.last) + " kg" + (pct > 0 ? ' <b style="color:var(--berry)">+' + pct + "%</b>" : "") + '</span></div><div class="track"><i style="width:' + Math.max(4, 100 * b.last / max) + '%"></i></div></div>';
    }).join("") + "</div>" : '<p class="muted">Aquí verás cómo suben tus pesos en cuanto guardes sesiones.</p>') + "</div>";
    // medidas
    const ms = S.measures.filter((m) => m.person === p.id).sort((a, b) => (a.date < b.date ? 1 : -1));
    h += '<div class="card"><h3>Medidas (una vez al mes)</h3><div class="grid" style="grid-template-columns:repeat(2,minmax(0,1fr));gap:8px">' +
      '<label class="field"><span>Fecha</span><input type="date" id="m-date" value="' + ymd(today()) + '"></label>' +
      '<label class="field"><span>Cintura (cm)</span><input id="m-waist" inputmode="decimal"></label>' +
      '<label class="field"><span>Cadera (cm)</span><input id="m-hip" inputmode="decimal"></label>' +
      '<label class="field"><span>Peso (kg, opcional)</span><input id="m-kg" inputmode="decimal"></label></div>' +
      '<button type="button" class="btn small berry" data-act="measure">Guardar medidas</button>' +
      (ms.length ? '<div class="scroll" style="margin-top:12px"><table><thead><tr><th>Fecha</th><th>Cintura</th><th>Cadera</th><th>Peso</th></tr></thead><tbody>' + ms.map((m) => "<tr><td>" + fmtDate(m.date) + "</td><td>" + esc(m.waist || "–") + "</td><td>" + esc(m.hip || "–") + "</td><td>" + esc(m.kg || "–") + "</td></tr>").join("") + "</tbody></table></div>" : "") + "</div>";
    // historial
    h += '<div class="card"><h3>Historial</h3>' + (list.length ? '<ul class="hist">' + list.slice().reverse().map((s) => {
      const c = s.light === "rojo" ? "var(--red)" : s.light === "amarillo" ? "var(--amber)" : s.light === "verde" ? "#36c46b" : COLORS[p.color];
      return '<li><span class="row" style="gap:8px"><span class="lgt" style="background:' + c + '"></span><span><b>' + fmtDate(s.date) + "</b> · " + (s.light === "rojo" ? "descanso activo" : "entreno " + esc(s.key)) +
        '<br><span class="small muted">' + (s.mins ? s.mins + " min" : "") + (s.feel ? " · " + esc((FEEL.find((f) => f[0] === s.feel) || [])[1] || "") : "") + (s.note ? " · " + esc(s.note) : "") + "</span></span></span>" +
        '<span class="row" style="gap:0">' + (p.plan === "suave" && s.light !== "rojo" ? '<button type="button" class="del" data-act="flare" data-id="' + s.id + '">' + (s.flare ? "Bajón después ✓" : "¿Bajón después?") + "</button>" : "") +
        '<button type="button" class="del" data-act="del" data-id="' + s.id + '">' + (confirmDel === s.id ? "¿Seguro?" : "Borrar") + "</button></span></li>";
    }).join("") + "</ul>" + (p.plan === "suave" ? '<p class="small muted">Marca «¿Bajón después?» si en las 24–48 h siguientes hubo un empeoramiento claro. La app te dirá que la próxima vez no subas.</p>' : "") : '<p class="muted">Las sesiones guardadas aparecerán aquí.</p>') + "</div>";
    h += "</div></div></section>";
    return h;
  }

  /* ---------- Aprende ---------- */
  function viewAprende() {
    const g = S.people.filter((p) => p.plan === "suave").map((p) => p.name);
    const gname = g.length ? g.join(" y ") : "el plan suave";
    let h = '<section class="band hero" style="padding-bottom:28px"><div class="wrap" style="display:block"><h1>Aprende el gym</h1><p>Todo lo que nadie te explica el primer día, y por qué el plan es como es.</p>' +
      '<div class="row" style="margin-top:12px">' + G.LEARN.map((s) => '<a class="pill" href="#aprende" data-act="jump" data-to="' + s.id + '">' + esc(s.title) + "</a>").join("") + '<a class="pill" href="#aprende" data-act="jump" data-to="tnf">Plan suave</a><a class="pill" href="#aprende" data-act="jump" data-to="ciencia">Ciencia</a></div></div></section>';
    h += '<section class="band"><div class="wrap"><div class="grid">' + G.LEARN.map((s) => '<div class="card" id="' + s.id + '"><h3>' + esc(s.title) + "</h3><dl>" + s.body.map((b) => "<dt>" + esc(b[0]) + "</dt><dd>" + esc(b[1]) + "</dd>").join("") + "</dl></div>").join("") + "</div>";
    h += '<h2 class="sec" id="tnf">El plan de ' + esc(gname) + ": por qué es así</h2>" +
      '<div class="grid">' + G.FND.map((b) => '<div class="card"><h3>' + esc(b[0]) + "</h3><p>" + esc(b[1]) + "</p></div>").join("") + "</div>";
    h += '<div class="grid sec"><div class="card"><h3>Si aparecen síntomas en el gimnasio</h3><ol>' +
      "<li>Paren el ejercicio y siéntense. Sin prisas ni alarma: la calma ayuda.</li>" +
      "<li>Respiración lenta: 4 tiempos dentro, 6 fuera.</li>" +
      "<li>Si hay una crisis: aparten lo que pueda golpear, pongan algo blando bajo la cabeza, no la sujeten ni le pongan nada en la boca, miren la hora y quédense a su lado. Después, de lado y tranquila hasta que se recupere.</li>" +
      "<li>Llamen al <b>112</b> si hay una herida, problemas para respirar, si dura más de lo habitual en ella (o de 5 minutos si no lo saben) o si es distinta a otras veces.</li>" +
      "<li>Sigan siempre el plan que le haya dado su neurólogo: manda sobre esta lista.</li></ol></div>" +
      '<div class="card"><h3>Datos para tener a mano</h3><p class="small muted">Rellénenlo juntas. Se guarda solo en este dispositivo.</p>' +
      '<label class="field"><span>Contacto de emergencia</span><input id="sf-contact" data-act="safety" data-k="contact" value="' + esc(S.safety.contact) + '" placeholder="Nombre y teléfono"></label>' +
      '<label class="field"><span>Neurólogo / fisio</span><input id="sf-doctor" data-act="safety" data-k="doctor" value="' + esc(S.safety.doctor) + '" placeholder="Nombre y teléfono"></label>' +
      '<label class="field"><span>Su plan si hay síntomas</span><textarea id="sf-plan" data-act="safety" data-k="plan" rows="3" placeholder="Lo que les indicó su médico">' + esc(S.safety.plan) + "</textarea></label></div></div>";
    h += '<h2 class="sec" id="ciencia">La ciencia detrás</h2><div class="card"><ol class="src">' + G.SOURCES.map((s) => "<li>" + esc(s[0]) + '<br><span class="muted small">' + esc(s[1]) + "</span></li>").join("") + "</ol>" +
      '<p class="small muted">Esta app es una guía para entrenar con cabeza, no consejo médico. Si alguna tiene una lesión, dolor que no se va o una condición de salud, consulten antes con su médico.</p></div>';
    h += "</div></section>";
    return h;
  }

  /* ---------- Ajustes ---------- */
  let confirmReset = false;
  function viewAjustes() {
    let h = '<section class="band"><div class="wrap" style="max-width:760px"><h1>Ajustes</h1>';
    h += '<div class="card"><h3>Las tres</h3>' + S.people.map((p, i) =>
      '<div class="row" style="align-items:flex-end;margin-bottom:6px"><label class="field" style="flex:1 1 160px"><span>Nombre ' + (i + 1) + '</span><input id="pn' + i + '" data-act="pname" data-i="' + i + '" value="' + esc(p.name) + '"></label>' +
      '<label class="field" style="flex:1 1 160px"><span>Plan</span><select id="pp' + i + '" data-act="pplan" data-i="' + i + '"><option value="fuerza"' + (p.plan === "fuerza" ? " selected" : "") + '>Fuerza</option><option value="suave"' + (p.plan === "suave" ? " selected" : "") + ">Suave (adaptado)</option></select></label></div>").join("") + "</div>";
    h += '<div class="card sec"><h3>Fecha de inicio</h3><p class="muted small">Con ella la app sabe en qué semana están.</p><label class="field"><span>Empezamos el</span><input type="date" id="start" data-act="start-date" value="' + esc(S.start) + '"></label></div>';
    h += '<div class="card sec"><h3>Copia de seguridad</h3><p class="muted small">Los datos viven solo en este dispositivo. Copia este texto y guárdalo en tus notas, o pásalo a otro teléfono.</p>' +
      '<textarea id="exp" rows="4" readonly>' + esc(JSON.stringify(S)) + '</textarea><div class="row" style="margin-top:8px"><button type="button" class="btn small berry" data-act="copy">Copiar</button></div>' +
      '<label class="field" style="margin-top:14px"><span>Restaurar desde una copia</span><textarea id="imp" rows="3" placeholder="Pega aquí el texto copiado"></textarea></label><button type="button" class="btn small ghost" data-act="import">Restaurar</button></div>';
    h += '<div class="card sec"><h3>Empezar de cero</h3><button type="button" class="btn small ghost" data-act="reset" style="color:var(--red)">' + (confirmReset ? "Toca otra vez para borrarlo todo" : "Borrar todos los datos") + "</button></div>";
    h += '<p class="small muted sec">Las Tres · programa de 12 semanas basado en las guías del ACSM y la OMS y en la fisioterapia para el TNF. Ver «Aprende → Ciencia».</p></div></section>';
    return h;
  }

  /* ---------- router ---------- */
  const VIEWS = { hoy: viewHoy, sesion: viewSesion, plan: viewPlan, progreso: viewProgreso, aprende: viewAprende, ajustes: viewAjustes };
  let view = "hoy";
  function render(keepScroll) {
    const y = window.scrollY;
    drawWho();
    main.innerHTML = VIEWS[view]();
    document.querySelectorAll(".tabbar a").forEach((a) => a.classList.toggle("on", a.dataset.nav === view || (view === "sesion" && a.dataset.nav === "hoy")));
    if (keepScroll) window.scrollTo(0, y);
  }
  function route() {
    let h = (location.hash || "#hoy").slice(1);
    if (h === "fin") { view = "sesion"; render(); const el = document.getElementById("fin"); if (el) el.scrollIntoView(); return; }
    view = VIEWS[h] ? h : "hoy";
    render(); window.scrollTo(0, 0);
  }
  window.addEventListener("hashchange", route);

  /* ---------- acciones ---------- */
  function draftOf() { return S.drafts[me().id]; }
  document.addEventListener("click", (ev) => {
    const b = ev.target.closest("[data-act]");
    if (!b) return;
    const a = b.dataset.act, p = me(), d = draftOf();
    if (a === "who") { S.cur = b.dataset.id; planTab = null; save(); render(); return; }
    if (a === "light") { pickLight[p.id] = b.dataset.l; render(true); return; }
    if (a === "start") { audioOn(); if (!d) { S.drafts[p.id] = newDraft(p); save(); } location.hash = "#sesion"; return; }
    if (a === "rest-day") {
      const w = weekNow().w;
      S.sessions.push({ id: uid(), person: p.id, date: ymd(today()), ts: Date.now(), week: w, phase: phaseOf(w), key: "-", light: "rojo", ex: [], mins: 0, feel: "", note: "Descanso activo" });
      delete pickLight[p.id]; save(); toast("Guardado. Cuidarte también es entrenar."); render(); return;
    }
    if (a === "set" && d) {
      audioOn();
      const i = +b.dataset.i, j = +b.dataset.j, s = d.ex[i].sets[j];
      s.done = !s.done;
      const it = planOf(p).phases[d.phase].workouts[d.key][i];
      if (s.done && !it.nolog && !s.r) s.r = String(topRep(it.reps) || "");
      if (s.done && d.ex[i].sets[j + 1] && !d.ex[i].sets[j + 1].w) d.ex[i].sets[j + 1].w = s.w;
      save(); render(true);
      if (s.done) {
        const last = j === d.ex[i].sets.length - 1;
        restStart(restFor(it, d.light));
        if (last) toast(G.EX[it.id].name + " hecho");
      }
      return;
    }
    if (a === "pause") { audioOn(); restStart(180); return; }
    if (a === "feel" && d) { d.feel = b.dataset.f; save(); render(true); return; }
    if (a === "finish" && d) {
      const mins = Math.max(1, Math.round((Date.now() - d.started) / 60000));
      const ex = d.ex.map((e) => ({ id: e.id, sets: e.sets.filter((s) => s.done).map((s) => ({ w: s.w, r: s.r })) })).filter((e) => e.sets.length);
      const n = d.ex.reduce((x, e) => x + e.sets.filter((s) => s.done).length, 0);
      if (!n && !d.cardio) { toast("Marca al menos una serie antes de guardar"); return; }
      S.sessions.push({ id: uid(), person: p.id, date: ymd(today()), ts: Date.now(), week: d.week, phase: d.phase, key: d.key, light: d.light, ex: ex, cardio: d.cardio, cmin: d.cmin, mins: Math.min(mins, 240), feel: d.feel, note: d.note });
      delete S.drafts[p.id]; delete pickLight[p.id]; restStop(); save();
      toast("¡Sesión guardada, " + p.name + "!"); location.hash = "#progreso"; return;
    }
    if (a === "discard" && d) {
      if (b.dataset.sure) { delete S.drafts[p.id]; restStop(); save(); location.hash = "#hoy"; }
      else { b.dataset.sure = "1"; b.textContent = "Toca otra vez para descartar"; }
      return;
    }
    if (a === "ptab") { planTab = +b.dataset.i; render(true); return; }
    if (a === "measure") {
      const v = (id) => $(id).value.trim();
      if (!v("#m-waist") && !v("#m-hip") && !v("#m-kg")) { toast("Escribe al menos una medida"); return; }
      S.measures.push({ person: p.id, date: v("#m-date") || ymd(today()), waist: v("#m-waist"), hip: v("#m-hip"), kg: v("#m-kg") });
      save(); toast("Medidas guardadas"); render(true); return;
    }
    if (a === "flare") { const s = S.sessions.find((x) => x.id === b.dataset.id); if (s) { s.flare = !s.flare; save(); render(true); } return; }
    if (a === "del") {
      if (confirmDel === b.dataset.id) { S.sessions = S.sessions.filter((x) => x.id !== b.dataset.id); confirmDel = null; save(); toast("Sesión borrada"); }
      else confirmDel = b.dataset.id;
      render(true); return;
    }
    if (a === "jump") { ev.preventDefault(); const el = document.getElementById(b.dataset.to); if (el) el.scrollIntoView({ behavior: "smooth" }); return; }
    if (a === "copy") {
      const t = $("#exp"); t.select();
      try { navigator.clipboard.writeText(t.value).then(() => toast("Copiado"), () => toast("Selecciona el texto y cópialo")); } catch (e) { toast("Selecciona el texto y cópialo"); }
      return;
    }
    if (a === "import") {
      try { const data = JSON.parse($("#imp").value); if (!data.people || !data.sessions) throw 0; S = Object.assign(fresh(), data); save(); toast("Datos restaurados"); render(); }
      catch (e) { toast("Ese texto no es una copia válida"); }
      return;
    }
    if (a === "reset") {
      if (confirmReset) { S = fresh(); confirmReset = false; save(); toast("Todo borrado"); location.hash = "#hoy"; render(); }
      else { confirmReset = true; render(true); }
      return;
    }
  });
  document.addEventListener("input", (ev) => {
    const t = ev.target, a = t.dataset && t.dataset.act;
    if (!a) return;
    const d = draftOf();
    if (a === "val" && d) { d.ex[+t.dataset.i].sets[+t.dataset.j][t.dataset.k] = t.value.trim(); save(); }
    else if (a === "note" && d) { d.note = t.value; save(); }
    else if (a === "cmin" && d) { d.cmin = t.value; save(); }
    else if (a === "safety") { S.safety[t.dataset.k] = t.value; save(); }
    else if (a === "pname") { S.people[+t.dataset.i].name = t.value || "Sin nombre"; save(); drawWho(); }
  });
  document.addEventListener("change", (ev) => {
    const t = ev.target, a = t.dataset && t.dataset.act;
    if (!a) return;
    const d = draftOf();
    if (a === "warm" && d) { d.warm[+t.dataset.i] = t.checked; save(); }
    else if (a === "cardio" && d) { d.cardio = t.checked; save(); }
    else if (a === "pplan") { S.people[+t.dataset.i].plan = t.value; delete S.drafts[S.people[+t.dataset.i].id]; save(); toast("Plan cambiado"); }
    else if (a === "start-date" && t.value) { S.start = t.value; save(); toast("Fecha guardada"); }
  });

  /* ---------- arranque ---------- */
  function start(data) {
    load(data && data.people ? data : null);
    try { window.claude && window.claude.hot && window.claude.hot.snapshot(() => S); } catch (e) {}
    route();
  }
  if (window.claude && window.claude.hot && window.claude.hot.ready) window.claude.hot.ready(start);
  else start();
}

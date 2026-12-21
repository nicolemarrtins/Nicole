# Las Tres · gym

> Nuestro programa de gimnasio de 12 semanas, para tres hermanas que empiezan desde cero.

An installable, offline-first web app (Spanish) with two research-based 12-week plans:

| | |
|---|---|
| **Plan Fuerza** | Full-body strength 3 days a week + zone-2 cardio, for beginners who want to build cardio, muscle and tone. Phase 1 *Aprender* (weeks 1–4, 2→3 sets of 10–12, 2–3 reps in reserve) · Phase 2 *Construir* (weeks 5–8, more volume, glute focus, deload in week 8) · Phase 3 *Brillar* (weeks 9–12, A/B/C split, heavier main lifts, one interval session, retest in week 12). Double progression: the app says "Sube peso" when you hit the top of the rep range on every set. |
| **Plan Suave** | Adapted for functional neurological disorder (FND): a traffic-light check-in before every session (green = normal, yellow = short seated version with double rest, red = active rest at home that still counts), supported/seated machines, 90 s timed rests, an optional 3-minute mid-session pause, external-focus cues, music and rhythm, one-change-at-a-time progression and the 24–48 h flare rule. |
| **Ilustraciones** | 31 animated figures (`js/figures.js`) showing each exercise's start and end positions on its machine, in the session, the exercise sheet and the library. |
| **Sesión** | Guided step by step, one exercise per screen. Warm-up checklist, every set logged (kg × reps), last time's numbers, automatic rest timer with sound and vibration, how-to for each machine (with its Portuguese gym name), cardio log, how it felt. |
| **Progreso** | Sessions vs. target, weeks trained, weight per exercise (first → latest), monthly waist/hip measurements, history and flare marking. |
| **Aprende** | Gym basics (reps, sets, RIR, zone 2), choosing weights, gym etiquette (in Portuguese phrases), protein/sleep, what to expect in 12 weeks, why the FND plan is built the way it is, what to do if symptoms appear (112), and the sources. |

## Evidence

ACSM 2009 progression models · WHO 2020 activity guidelines · Schoenfeld 2016 (frequency) and 2017 (volume) · Zourdos 2016 (RIR scale) · Schumann 2022 (concurrent training) · Fradkin 2010 (warm-up) · Morton 2018 (protein) · Paluch 2022 (steps) · Nielsen 2015 (FND physiotherapy consensus) · Nielsen 2024 (Physio4FMD trial) · Gilmour 2020 (FND management) · neurosymptoms.org. Full references are in the app under *Aprende → Ciencia*.

This is a training guide, not medical advice. The Suave plan should be reviewed with the person's neurologist or physiotherapist.

## Run it

```bash
python3 -m http.server 8000   # then open http://localhost:8000/gym/
```

Each person picks her name the first time she opens it. Opened as a Claude artifact, sessions, measures and settings are saved in the artifact's shared database, so the three see each other's progress; elsewhere they stay in the device (localStorage), with a copy-paste backup in *Ajustes*.

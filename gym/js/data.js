/* Las Tres — datos del programa de 12 semanas.
   Todo el texto está aquí; app.js solo lo dibuja. */
window.GYM = (function () {

  /* ---------- Biblioteca de ejercicios ----------
     pt = como suele llamarse en un gimnasio portugués. */
  const EX = {
    leg_press: {
      name: "Prensa de piernas", pt: "Prensa de pernas (leg press)", zone: "Glúteos, cuádriceps",
      setup: "Respaldo cómodo, pies en el centro de la plataforma, a la anchura de las caderas. Quita el seguro con las piernas extendidas (sin bloquear rodillas).",
      steps: ["Baja la plataforma doblando rodillas hasta unos 90° o hasta donde la zona lumbar siga pegada al respaldo.", "Empuja con todo el pie (talón incluido) hasta casi estirar.", "Baja en 2–3 segundos, sube en 1–2."],
      cues: ["Imagina que alejas la plataforma de ti.", "Pies más arriba = más glúteo."],
      avoid: ["Bloquear las rodillas arriba.", "Despegar la cola del asiento al bajar."]
    },
    lat_pulldown: {
      name: "Jalón al pecho", pt: "Puxada frontal (lat pulldown)", zone: "Espalda, brazos",
      setup: "Ajusta el rodillo para que los muslos queden fijos. Agarre un poco más ancho que los hombros.",
      steps: ["Saca pecho y lleva los hombros hacia atrás y abajo.", "Tira de la barra hasta la parte alta del pecho.", "Sube controlando hasta estirar los brazos."],
      cues: ["Piensa en llevar los codos a los bolsillos.", "Inclínate apenas un poco hacia atrás."],
      avoid: ["Tirar detrás de la nuca.", "Balancear el cuerpo para mover el peso."]
    },
    glute_bridge: {
      bw: true, name: "Puente de glúteo", pt: "Ponte de glúteos", zone: "Glúteos, femorales",
      setup: "Boca arriba en una colchoneta, rodillas dobladas, pies apoyados a un palmo de la cola.",
      steps: ["Aprieta glúteos y sube la cadera hasta formar una línea hombros–rodillas.", "Aguanta 1 segundo arriba.", "Baja despacio sin apoyar del todo."],
      cues: ["Empuja con los talones.", "Costillas abajo: no arquees la espalda."],
      avoid: ["Subir arqueando la zona lumbar en vez de apretar glúteo."]
    },
    hip_thrust: {
      name: "Hip thrust", pt: "Hip thrust (máquina ou barra)", zone: "Glúteos",
      setup: "En máquina: espalda en el respaldo, cinturón sobre la cadera. Con barra: espalda alta en un banco, barra sobre la cadera con almohadilla.",
      steps: ["Pies firmes, espinillas casi verticales arriba.", "Sube la cadera apretando glúteos, barbilla hacia el pecho.", "Pausa 1 segundo arriba, baja en 2–3 segundos."],
      cues: ["Mira al frente, no al techo.", "Arriba: glúteos apretados, costillas abajo."],
      avoid: ["Hiperextender la espalda arriba.", "Pies demasiado lejos (lo sientes en femorales)."]
    },
    chest_press: {
      name: "Press de pecho en máquina", pt: "Supino na máquina (chest press)", zone: "Pecho, hombros, tríceps",
      setup: "Asiento a una altura en la que las asas queden a la altura media del pecho.",
      steps: ["Espalda pegada, hombros atrás.", "Empuja hasta casi estirar los brazos.", "Vuelve despacio hasta notar un leve estiramiento en el pecho."],
      cues: ["Codos a unos 45° del cuerpo, no abiertos en cruz."],
      avoid: ["Encoger los hombros hacia las orejas."]
    },
    leg_curl: {
      name: "Curl femoral sentada", pt: "Cadeira flexora", zone: "Femorales (parte de atrás del muslo)",
      setup: "La rodilla alineada con el eje de la máquina. El rodillo justo encima del tobillo. Baja la almohadilla sobre los muslos.",
      steps: ["Dobla las rodillas llevando los talones bajo el asiento.", "Pausa breve.", "Vuelve despacio (3 segundos)."],
      cues: ["Inclina un poco el tronco hacia delante: lo sentirás más."],
      avoid: ["Soltar el peso de golpe."]
    },
    leg_ext: {
      name: "Extensión de cuádriceps", pt: "Cadeira extensora", zone: "Cuádriceps",
      setup: "Rodilla alineada con el eje, rodillo sobre el empeine.",
      steps: ["Estira las rodillas hasta arriba.", "Aprieta 1 segundo.", "Baja en 2–3 segundos."],
      cues: ["Agárrate a las asas laterales."],
      avoid: ["Patear con impulso."]
    },
    plank: {
      bw: true, name: "Plancha frontal", pt: "Prancha", zone: "Abdomen (core)",
      setup: "Antebrazos en la colchoneta, codos bajo los hombros. Puedes empezar con rodillas apoyadas.",
      steps: ["Línea recta de cabeza a rodillas (o pies).", "Aprieta glúteos y abdomen.", "Respira normal mientras aguantas."],
      cues: ["Imagina que llevas el ombligo hacia la columna."],
      avoid: ["Cadera caída o muy alta.", "Aguantar la respiración."]
    },
    side_plank: {
      bw: true, name: "Plancha lateral", pt: "Prancha lateral", zone: "Oblicuos, glúteo medio",
      setup: "De lado, codo bajo el hombro, rodillas dobladas al principio.",
      steps: ["Sube la cadera hasta formar una línea.", "Aguanta el tiempo indicado.", "Cambia de lado."],
      cues: ["Empuja el suelo con el antebrazo."],
      avoid: ["Dejar caer la cadera."]
    },
    dead_bug: {
      bw: true, name: "Dead bug", pt: "Dead bug", zone: "Abdomen profundo",
      setup: "Boca arriba, brazos al techo, rodillas a 90° en el aire.",
      steps: ["Baja despacio el brazo derecho y la pierna izquierda.", "Vuelve y cambia de lado.", "La zona lumbar siempre pegada al suelo."],
      cues: ["Exhala al estirar."],
      avoid: ["Arquear la espalda: si pasa, estira menos."]
    },
    goblet_box: {
      name: "Sentadilla goblet a banco", pt: "Agachamento goblet até ao banco", zone: "Glúteos, cuádriceps",
      setup: "Una mancuerna pegada al pecho. Un banco o cajón detrás de ti.",
      steps: ["Pies a la anchura de hombros, puntas un poco abiertas.", "Siéntate atrás hasta rozar el banco (sin dejarte caer).", "Sube empujando el suelo."],
      cues: ["Rodillas en la dirección de los pies.", "Pecho orgulloso."],
      avoid: ["Rodillas hacia dentro.", "Desplomarte sobre el banco."]
    },
    goblet_squat: {
      name: "Sentadilla goblet", pt: "Agachamento goblet", zone: "Glúteos, cuádriceps, core",
      setup: "Mancuerna o kettlebell pegada al pecho.",
      steps: ["Baja como si te sentaras entre tus talones, tan profundo como puedas con la espalda neutra.", "Sube empujando el suelo con todo el pie."],
      cues: ["Codos por dentro de las rodillas al bajar."],
      avoid: ["Levantar los talones.", "Redondear la espalda."]
    },
    seated_row: {
      name: "Remo sentado", pt: "Remada sentada (máquina ou cabo)", zone: "Espalda media, brazos",
      setup: "Pecho apoyado (si la máquina tiene) o pies en la plataforma con rodillas un poco dobladas.",
      steps: ["Tira de las asas hacia el ombligo.", "Junta las escápulas 1 segundo.", "Estira los brazos despacio."],
      cues: ["Codos pegados al cuerpo.", "Hombros lejos de las orejas."],
      avoid: ["Balancear el tronco hacia atrás."]
    },
    db_rdl: {
      name: "Peso muerto rumano", pt: "Peso morto romeno (halteres)", zone: "Glúteos, femorales, espalda",
      setup: "De pie, una mancuerna en cada mano delante de los muslos. Rodillas suaves.",
      steps: ["Lleva la cadera hacia atrás como para cerrar una puerta con la cola.", "Las mancuernas bajan rozando los muslos hasta media espinilla o hasta notar el estiramiento.", "Sube apretando glúteos."],
      cues: ["Espalda plana, mirada al suelo un metro delante.", "Es una bisagra de cadera, no una sentadilla."],
      avoid: ["Redondear la espalda.", "Doblar mucho las rodillas."]
    },
    shoulder_press: {
      name: "Press de hombro en máquina", pt: "Desenvolvimento na máquina", zone: "Hombros, tríceps",
      setup: "Asiento con las asas a la altura de los hombros.",
      steps: ["Empuja hacia arriba hasta casi estirar.", "Baja controlando hasta la altura de las orejas."],
      cues: ["Espalda pegada al respaldo."],
      avoid: ["Arquear la zona lumbar."]
    },
    abductor: {
      name: "Abductores en máquina", pt: "Cadeira abdutora", zone: "Glúteo medio (lateral)",
      setup: "Almohadillas por fuera de las rodillas.",
      steps: ["Abre las piernas hacia fuera.", "Pausa 1 segundo.", "Cierra despacio sin dejar que el peso choque."],
      cues: ["Inclinarte un poco hacia delante activa más el glúteo."],
      avoid: ["Ir rapidísimo con rebote."]
    },
    cable_kickback: {
      name: "Patada de glúteo en polea", pt: "Coice na polia (glúteo)", zone: "Glúteo mayor",
      setup: "Tobillera en la polea baja. Agárrate a la máquina, tronco un poco inclinado.",
      steps: ["Lleva la pierna hacia atrás con la rodilla casi estirada.", "Aprieta el glúteo arriba.", "Vuelve despacio."],
      cues: ["Mueve la pierna, no la espalda."],
      avoid: ["Arquear la espalda para subir más."]
    },
    step_up: {
      bw: true, name: "Subida al cajón", pt: "Step-up (subida ao banco)", zone: "Glúteos, cuádriceps, equilibrio",
      setup: "Un cajón o step a la altura de la rodilla o más bajo. Mancuernas opcionales.",
      steps: ["Pie entero arriba.", "Sube empujando con esa pierna (no con la de abajo).", "Baja despacio. Haz todas las reps de un lado y cambia."],
      cues: ["Tronco un poco inclinado hacia delante = más glúteo."],
      avoid: ["Impulsarte con el pie de abajo."]
    },
    bicep_curl: {
      name: "Curl de bíceps", pt: "Rosca bíceps (halteres)", zone: "Bíceps",
      setup: "De pie o sentada, mancuernas a los lados, palmas al frente.",
      steps: ["Dobla los codos subiendo las mancuernas.", "Baja en 2–3 segundos."],
      cues: ["Codos quietos, pegados al cuerpo."],
      avoid: ["Balancear el cuerpo."]
    },
    triceps: {
      name: "Extensión de tríceps en polea", pt: "Tríceps na polia (corda)", zone: "Tríceps (parte de atrás del brazo)",
      setup: "Cuerda o barra en la polea alta.",
      steps: ["Codos pegados a los costados.", "Empuja hacia abajo hasta estirar.", "Sube despacio hasta 90°."],
      cues: ["Abre la cuerda abajo."],
      avoid: ["Mover los codos hacia delante y atrás."]
    },
    lateral_raise: {
      name: "Elevaciones laterales", pt: "Elevação lateral", zone: "Hombros (lateral)",
      setup: "Mancuernas ligeras a los lados.",
      steps: ["Sube los brazos hacia los lados hasta la altura de los hombros.", "Baja en 3 segundos."],
      cues: ["Codos un pelín doblados, como si sirvieras dos jarras."],
      avoid: ["Encoger los hombros.", "Usar demasiado peso."]
    },
    split_squat: {
      name: "Sentadilla búlgara apoyada", pt: "Agachamento búlgaro / afundo", zone: "Glúteos, cuádriceps",
      setup: "Empieza con el pie de atrás en el suelo (zancada estática). Desde la semana 11 puedes apoyarlo en un banco. Agárrate a algo si lo necesitas.",
      steps: ["Baja la rodilla de atrás hacia el suelo.", "Sube empujando con la pierna de delante.", "Todas las reps de un lado y cambia."],
      cues: ["Tronco un poco inclinado = más glúteo."],
      avoid: ["Rodilla de delante hacia dentro."]
    },
    assisted_pullup: {
      name: "Dominadas asistidas", pt: "Elevações assistidas (máquina)", zone: "Espalda, brazos",
      setup: "Rodillas en la plataforma. Aquí MÁS peso = MÁS ayuda.",
      steps: ["Agarre un poco más ancho que los hombros.", "Sube hasta que la barbilla pase la barra.", "Baja despacio."],
      cues: ["Saca pecho hacia la barra."],
      avoid: ["Bajar de golpe."]
    },
    db_bench: {
      name: "Press de banca con mancuernas", pt: "Supino com halteres", zone: "Pecho, hombros, tríceps",
      setup: "Tumbada en un banco, mancuernas a la altura del pecho, pies en el suelo.",
      steps: ["Empuja las mancuernas hacia arriba.", "Baja en 2–3 segundos hasta la altura del pecho."],
      cues: ["Escápulas juntas y apoyadas en el banco."],
      avoid: ["Rebotar abajo."]
    },
    pallof: {
      name: "Pallof press", pt: "Pallof press (cabo)", zone: "Core antirrotación",
      setup: "De lado a una polea a la altura del pecho, el asa en las manos junto al esternón.",
      steps: ["Estira los brazos al frente sin dejar que la polea te gire.", "Aguanta 2 segundos y vuelve.", "Haz las reps y cambia de lado."],
      cues: ["Glúteos y abdomen apretados."],
      avoid: ["Girar el tronco."]
    },
    /* --- para el plan suave --- */
    sit_stand: {
      bw: true, name: "Sentarse y levantarse", pt: "Sentar e levantar do banco", zone: "Piernas, glúteos, autonomía",
      setup: "Un banco o silla firme de altura normal. Brazos cruzados o, si hace falta, ayúdate con las manos.",
      steps: ["Pies firmes a la anchura de las caderas.", "Inclínate un poco hacia delante y ponte de pie.", "Siéntate despacio, sin dejarte caer."],
      cues: ["Mira un punto en la pared y llévate hacia él.", "Cuenta en voz alta o al ritmo de la música."],
      avoid: ["Hacerlo con prisa."]
    },
    recumbent_bike: {
      name: "Bicicleta reclinada", pt: "Bicicleta reclinada", zone: "Cardio suave",
      setup: "La bici con respaldo. Asiento a una distancia en la que la rodilla quede casi estirada abajo.",
      steps: ["Pedalea a un ritmo cómodo.", "Resistencia baja.", "Debes poder hablar en frases completas."],
      cues: ["Pon una canción y sigue su ritmo.", "Charla con tus hermanas mientras pedaleas."],
      avoid: ["Subir la intensidad en un día bueno."]
    },
    wall_push: {
      bw: true, name: "Flexiones en la pared", pt: "Flexões na parede", zone: "Pecho, brazos",
      setup: "De pie frente a una pared, manos a la altura del pecho.",
      steps: ["Dobla los codos acercando el pecho a la pared.", "Empuja para volver."],
      cues: ["Cuerpo recto como una tabla."],
      avoid: ["Dejar caer la cadera."]
    },
    carry: {
      name: "Paseo del granjero", pt: "Caminhada do agricultor", zone: "Agarre, core, postura",
      setup: "Una mancuerna ligera en cada mano (o solo una). Siempre con una hermana caminando al lado.",
      steps: ["Camina erguida unos 15–20 metros.", "Deja las mancuernas, descansa y repite."],
      cues: ["Camina al ritmo de una canción.", "Mira lejos, no a tus pies."],
      avoid: ["Llevar más peso del necesario."]
    },
    walk_rhythm: {
      name: "Caminata con ritmo", pt: "Caminhada (passadeira lenta ou no ginásio)", zone: "Cardio, marcha automática",
      setup: "Cinta lenta sin inclinación y con las manos libres si es seguro, o caminando por la sala con una hermana.",
      steps: ["Camina siguiendo el ritmo de una canción.", "Balancea los brazos de forma natural."],
      cues: ["Concéntrate en la música o en la charla, no en tus piernas."],
      avoid: ["Velocidades altas en la cinta."]
    },
    breath: {
      name: "Respiración y estiramiento", pt: "Respiração e alongamentos", zone: "Calma",
      setup: "Sentada cómoda.",
      steps: ["Inspira por la nariz en 4 tiempos, espira por la boca en 6.", "Estira suave: cuello, hombros, gemelos, muslos (20–30 s cada uno).", "Termina con 5 respiraciones lentas."],
      cues: ["Sin dolor: solo tensión agradable."],
      avoid: []
    }
  };

  /* ---------- Calentamientos ---------- */
  const WARM = {
    fuerza: [
      "5 min de bici, elíptica o cinta inclinada a ritmo suave (puedes hablar sin problema).",
      "10 círculos de cadera y 10 de brazos hacia cada lado.",
      "10 puentes de glúteo y 10 sentadillas sin peso (a un banco si hace falta).",
      "10 «gato–vaca» o rotaciones de tronco.",
      "En el primer ejercicio: 1–2 series de calentamiento con la mitad del peso."
    ],
    suave: [
      "Semáforo elegido (en la pantalla Hoy).",
      "5 min de bicicleta reclinada muy suave, con una canción.",
      "Movilidad sentada: 8 círculos de hombros, 8 de tobillos, 8 marchas sentada.",
      "3 respiraciones lentas (4 tiempos dentro, 6 fuera)."
    ]
  };

  /* ---------- Programa ----------
     sets puede ser un número o una lista por semana dentro de la fase. */
  const PLANS = {
    fuerza: {
      title: "Plan Fuerza", who: "Para empezar a agarrar cardio, tonificar y ganar músculo",
      perWeek: "3 días de pesas + cardio + pasos",
      phases: [
        {
          name: "Aprender", weeks: [1, 4], rir: "2–3 en el tanque",
          goal: "Aprender las máquinas y la técnica. Encontrar tus pesos. Acabar con la sensación de que podrías haber hecho más.",
          cardio: "15 min en zona 2 al final: bici, elíptica o cinta inclinada a un ritmo en el que puedas hablar pero no cantar.",
          workouts: {
            A: [
              { id: "leg_press", sets: [2, 2, 3, 3], reps: "10–12", rest: 90 },
              { id: "lat_pulldown", sets: [2, 2, 3, 3], reps: "10–12", rest: 90 },
              { id: "glute_bridge", sets: [2, 2, 3, 3], reps: "12–15", rest: 60 },
              { id: "chest_press", sets: [2, 2, 3, 3], reps: "10–12", rest: 75 },
              { id: "leg_curl", sets: 2, reps: "10–12", rest: 60 },
              { id: "plank", sets: 2, reps: "20–30 s", rest: 45, time: true }
            ],
            B: [
              { id: "goblet_box", sets: [2, 2, 3, 3], reps: "10–12", rest: 90 },
              { id: "seated_row", sets: [2, 2, 3, 3], reps: "10–12", rest: 90 },
              { id: "db_rdl", sets: [2, 2, 3, 3], reps: "10–12", rest: 90 },
              { id: "shoulder_press", sets: [2, 2, 3, 3], reps: "10–12", rest: 75 },
              { id: "abductor", sets: 2, reps: "15–20", rest: 60 },
              { id: "dead_bug", sets: 2, reps: "6–8 por lado", rest: 45, nolog: true }
            ]
          }
        },
        {
          name: "Construir", weeks: [5, 8], rir: "1–2 en el tanque",
          goal: "Más series y más peso cada semana (sobrecarga progresiva). La semana 8 es de descarga: menos series para llegar frescas a la fase 3.",
          cardio: "20–25 min en zona 2 al final. Opcional: un 4.º día solo de cardio (30 min) o una caminata larga.",
          workouts: {
            A: [
              { id: "hip_thrust", sets: [3, 3, 3, 2], reps: "8–12", rest: 120 },
              { id: "leg_press", sets: [3, 3, 3, 2], reps: "8–12", rest: 90 },
              { id: "lat_pulldown", sets: [3, 3, 3, 2], reps: "8–12", rest: 90 },
              { id: "chest_press", sets: [3, 3, 3, 2], reps: "8–12", rest: 90 },
              { id: "leg_curl", sets: [3, 3, 3, 2], reps: "10–12", rest: 60 },
              { id: "bicep_curl", sets: 2, reps: "10–12", rest: 60 },
              { id: "side_plank", sets: 2, reps: "20–30 s por lado", rest: 45, time: true }
            ],
            B: [
              { id: "goblet_squat", sets: [3, 3, 3, 2], reps: "8–12", rest: 90 },
              { id: "db_rdl", sets: [3, 3, 3, 2], reps: "8–12", rest: 90 },
              { id: "seated_row", sets: [3, 3, 3, 2], reps: "8–12", rest: 90 },
              { id: "shoulder_press", sets: [3, 3, 3, 2], reps: "8–12", rest: 90 },
              { id: "step_up", sets: 2, reps: "8–10 por pierna", rest: 60 },
              { id: "abductor", sets: [3, 3, 3, 2], reps: "15–20", rest: 60 },
              { id: "triceps", sets: 2, reps: "10–12", rest: 60 },
              { id: "dead_bug", sets: 2, reps: "8 por lado", rest: 45, nolog: true }
            ]
          }
        },
        {
          name: "Brillar", weeks: [9, 12], rir: "1–2 en el tanque",
          goal: "Tres entrenos distintos, ejercicios principales más pesados (6–10 reps) y un día de intervalos. La semana 12 repites tus mejores marcas para ver todo lo que avanzaste.",
          cardio: "Días A y B: 20–30 min en zona 2. Día C: intervalos en bici, 8–10 rondas de 30 s fuerte + 90 s suave (unos 20 min).",
          workouts: {
            A: [
              { id: "hip_thrust", sets: 4, reps: "6–10", rest: 120 },
              { id: "leg_press", sets: 3, reps: "8–10", rest: 120 },
              { id: "db_bench", sets: 3, reps: "8–10", rest: 90 },
              { id: "leg_curl", sets: 3, reps: "10–12", rest: 60 },
              { id: "lateral_raise", sets: 3, reps: "12–15", rest: 60 },
              { id: "pallof", sets: 2, reps: "10 por lado", rest: 45 }
            ],
            B: [
              { id: "db_rdl", sets: 4, reps: "6–10", rest: 120 },
              { id: "lat_pulldown", sets: 3, reps: "8–10", rest: 90 },
              { id: "split_squat", sets: 3, reps: "8 por pierna", rest: 90 },
              { id: "seated_row", sets: 3, reps: "8–10", rest: 90 },
              { id: "bicep_curl", sets: 2, reps: "10–12", rest: 60 },
              { id: "triceps", sets: 2, reps: "10–12", rest: 60 }
            ],
            C: [
              { id: "goblet_squat", sets: 3, reps: "8–10", rest: 90 },
              { id: "hip_thrust", sets: 3, reps: "12–15", rest: 90 },
              { id: "assisted_pullup", sets: 3, reps: "6–10", rest: 90 },
              { id: "shoulder_press", sets: 3, reps: "8–10", rest: 90 },
              { id: "abductor", sets: 3, reps: "15–20", rest: 60 },
              { id: "cable_kickback", sets: 2, reps: "12–15 por pierna", rest: 45 },
              { id: "side_plank", sets: 2, reps: "30–40 s por lado", rest: 45, time: true }
            ]
          }
        }
      ]
    },

    suave: {
      title: "Plan Suave", who: "Adaptado al trastorno neurológico funcional: poco a poco, con descansos y sin castigo",
      perWeek: "2 días (fase 1) → 2–3 días (fase 2) → 3 días si va bien (fase 3)",
      phases: [
        {
          name: "Encontrar la base", weeks: [1, 4], rir: "Esfuerzo 3–4 de 10",
          goal: "Hacer menos de lo que podrías, incluso en un día bueno. Lo importante es que el cuerpo aprenda que el gimnasio es un sitio seguro. Unos 20–25 minutos con descansos.",
          cardio: "Bici reclinada: 5 min al empezar y 3–5 min al final.",
          workouts: {
            A: [
              { id: "recumbent_bike", sets: 1, reps: "5 min muy suave", rest: 60, time: true, nolog: true },
              { id: "sit_stand", sets: 2, reps: "5–8", rest: 90 },
              { id: "leg_press", sets: 2, reps: "10", rest: 90 },
              { id: "seated_row", sets: 2, reps: "10", rest: 90 },
              { id: "chest_press", sets: 2, reps: "10", rest: 90 },
              { id: "walk_rhythm", sets: 1, reps: "3 min con música", rest: 60, time: true, nolog: true },
              { id: "breath", sets: 1, reps: "3–5 min", rest: 0, time: true, nolog: true }
            ],
            B: [
              { id: "recumbent_bike", sets: 1, reps: "5 min muy suave", rest: 60, time: true, nolog: true },
              { id: "sit_stand", sets: 2, reps: "5–8", rest: 90 },
              { id: "leg_ext", sets: 2, reps: "10", rest: 90 },
              { id: "lat_pulldown", sets: 2, reps: "10", rest: 90 },
              { id: "abductor", sets: 2, reps: "12", rest: 90 },
              { id: "recumbent_bike", sets: 1, reps: "3 min suave", rest: 60, time: true, nolog: true },
              { id: "breath", sets: 1, reps: "3–5 min", rest: 0, time: true, nolog: true }
            ]
          }
        },
        {
          name: "Crecer despacio", weeks: [5, 8], rir: "Esfuerzo 4–5 de 10",
          goal: "Subir UNA cosa cada vez (reps, peso o minutos) solo si las 2 últimas sesiones fueron bien y no hubo bajón en las 24–48 h siguientes. Semana 8: semana tranquila.",
          cardio: "Bici reclinada 8–10 min en total, repartidos.",
          workouts: {
            A: [
              { id: "recumbent_bike", sets: 1, reps: "5 min suave", rest: 60, time: true, nolog: true },
              { id: "sit_stand", sets: [2, 3, 3, 2], reps: "8", rest: 90 },
              { id: "leg_press", sets: [2, 3, 3, 2], reps: "10", rest: 90 },
              { id: "seated_row", sets: [2, 3, 3, 2], reps: "10", rest: 90 },
              { id: "step_up", sets: 2, reps: "6 por pierna (step bajo, con barandilla o mano en la pared)", rest: 90 },
              { id: "wall_push", sets: 2, reps: "8", rest: 90 },
              { id: "breath", sets: 1, reps: "3–5 min", rest: 0, time: true, nolog: true }
            ],
            B: [
              { id: "recumbent_bike", sets: 1, reps: "5 min suave", rest: 60, time: true, nolog: true },
              { id: "leg_curl", sets: [2, 3, 3, 2], reps: "10", rest: 90 },
              { id: "lat_pulldown", sets: [2, 3, 3, 2], reps: "10", rest: 90 },
              { id: "chest_press", sets: [2, 3, 3, 2], reps: "10", rest: 90 },
              { id: "abductor", sets: 2, reps: "12", rest: 90 },
              { id: "walk_rhythm", sets: 1, reps: "4–5 min con música", rest: 60, time: true, nolog: true },
              { id: "breath", sets: 1, reps: "3–5 min", rest: 0, time: true, nolog: true }
            ]
          }
        },
        {
          name: "Fuerte y estable", weeks: [9, 12], rir: "Esfuerzo 5–6 de 10",
          goal: "Tres series de 10–12 en las máquinas y un poco más de cardio. Si la fase 2 fue estable, puedes pasar a 3 días por semana. Semana 12: repetir las pruebas del principio.",
          cardio: "12–15 min de bici o caminata con música, repartidos en 2 bloques.",
          workouts: {
            A: [
              { id: "recumbent_bike", sets: 1, reps: "6–8 min", rest: 60, time: true, nolog: true },
              { id: "sit_stand", sets: 3, reps: "10 (con mancuerna ligera si es fácil)", rest: 90 },
              { id: "leg_press", sets: 3, reps: "10–12", rest: 90 },
              { id: "seated_row", sets: 3, reps: "10–12", rest: 90 },
              { id: "carry", sets: 3, reps: "15–20 m", rest: 90, nolog: true },
              { id: "glute_bridge", sets: 2, reps: "10 (o abductora si bajar al suelo cuesta)", rest: 90 },
              { id: "breath", sets: 1, reps: "3–5 min", rest: 0, time: true, nolog: true }
            ],
            B: [
              { id: "walk_rhythm", sets: 1, reps: "6–8 min con música", rest: 60, time: true, nolog: true },
              { id: "step_up", sets: 3, reps: "8 por pierna", rest: 90 },
              { id: "lat_pulldown", sets: 3, reps: "10–12", rest: 90 },
              { id: "chest_press", sets: 3, reps: "10–12", rest: 90 },
              { id: "leg_curl", sets: 2, reps: "10–12", rest: 90 },
              { id: "abductor", sets: 2, reps: "12–15", rest: 90 },
              { id: "breath", sets: 1, reps: "3–5 min", rest: 0, time: true, nolog: true }
            ]
          }
        }
      ]
    }
  };

  /* ---------- Semáforo del plan suave ---------- */
  const LIGHTS = {
    verde: { label: "Verde", text: "Me siento como siempre o mejor.", plan: "Sesión normal, tal cual está escrita. Aunque te sientas genial, no hagas más: los días buenos se guardan, no se gastan." },
    amarillo: { label: "Amarillo", text: "Cansada, con más síntomas o dormí mal.", plan: "Versión corta: 1 serie de cada ejercicio, todo sentada, la mitad de bici y descanso doble. Puedes parar en cualquier momento." },
    rojo: { label: "Rojo", text: "Día de brote, mucho cansancio o mucho dolor.", plan: "Hoy no hay gimnasio, y está bien. 5–10 min de respiración 4–6 y estiramientos suaves en casa. Esto también cuenta como sesión cumplida." }
  };

  /* ---------- Contenido de «Aprende» ---------- */
  const LEARN = [
    {
      id: "basico", title: "Lo básico del gimnasio",
      body: [
        ["Repetición (rep)", "Una vez el movimiento completo. «10 reps» = hacerlo 10 veces seguidas."],
        ["Serie", "Un bloque de repeticiones. «3 × 10» = 3 series de 10 reps, con descanso entre ellas."],
        ["Descanso", "Lo que esperas entre series. La app pone el cronómetro sola al marcar una serie."],
        ["Repeticiones en el tanque (RIR)", "Cuántas reps más podrías haber hecho con buena técnica. «2 en el tanque» = terminas la serie sabiendo que podrías hacer 2 más. Así se entrena con esfuerzo real, sin llegar a reventarse."],
        ["Rango de reps", "«8–12» significa: elige un peso con el que llegues a 8 como mínimo. Cuando hagas 12 en todas las series, sube el peso."],
        ["Sobrecarga progresiva", "La clave de todo: hacer un poquito más que la vez anterior (una rep más, o un poco más de peso). Sin eso el cuerpo no tiene motivo para cambiar."],
        ["Zona 2", "Cardio a un ritmo en el que puedes hablar en frases pero no cantar. Es el que más mejora la resistencia sin agotar."]
      ]
    },
    {
      id: "peso", title: "Cómo elegir el peso",
      body: [
        ["Primera sesión", "Empieza muy ligero y haz 8–10 reps solo para aprender el movimiento. Sube un escalón y prueba otra vez. El peso correcto es el que te deja en 2–3 reps en el tanque al final del rango."],
        ["Cuándo subir", "Cuando hagas el número más alto del rango en todas las series. La app te lo avisa con «Sube peso»."],
        ["Cuánto subir", "El escalón más pequeño: 2,5–5 kg en máquinas de piernas, 1 placa en máquinas de brazos, 1–2 kg en mancuernas. Al subir, es normal bajar al principio del rango de reps."],
        ["Apúntalo todo", "La app guarda el peso de cada serie y te enseña el de la última vez. Así no tienes que acordarte."]
      ]
    },
    {
      id: "etiqueta", title: "Etiqueta y trucos en el gym",
      body: [
        ["Toalla y agua", "Lleva toalla para poner en los asientos y limpia la máquina al acabar (suele haber spray y papel)."],
        ["Comparte", "Si alguien usa una máquina, pregunta «Falta muito?» o «Posso alternar contigo?». Es lo más normal del mundo."],
        ["Pide ayuda", "Los monitores (entrenadores de sala) están para eso: «Pode mostrar-me como se ajusta esta máquina?». Pídanles que les enseñen las máquinas la primera semana."],
        ["Vuelve a dejar", "Mancuernas en su sitio y discos quitados de la máquina."],
        ["Las tres juntas", "Túrnense: mientras una hace la serie, otra descansa y apunta. Es entrenar con compañeras, que está demostrado que ayuda a no abandonar."]
      ]
    },
    {
      id: "comida", title: "Comer y dormir para que se note",
      body: [
        ["Proteína", "La que más ayuda a ganar músculo: alrededor de 1,6 g por kilo de peso al día (una mujer de 60 kg ≈ 95 g). Repartida en 3–4 comidas: huevos, yogur griego, pollo, pescado, legumbres, tofu, queso fresco."],
        ["El plato", "Mitad verduras, un cuarto proteína, un cuarto hidratos (arroz, papa, pan, avena). Los hidratos no son el enemigo: son la gasolina para entrenar."],
        ["Tonificar", "«Tonificada» es tener algo más de músculo y algo menos de grasa. En principiantes las dos cosas pasan a la vez si entrenan fuerza, comen suficiente proteína y no hacen dietas extremas."],
        ["Sueño", "7–9 horas. Es cuando se recupera y crece el músculo."],
        ["Agua", "Lleva botella. Un poco antes, durante y después."],
        ["Creatina (opcional)", "Es el suplemento más estudiado y seguro para la fuerza (3–5 g al día). No hace falta para empezar; si quieren tomarla, consúltenlo antes con su médico, sobre todo Grecia."]
      ]
    },
    {
      id: "esperar", title: "Qué esperar en 12 semanas",
      body: [
        ["Semanas 1–3", "Dolor muscular los primeros días (normal, se pasa en 2–3 días). La fuerza sube muy rápido porque el cerebro aprende a usar el músculo."],
        ["Semanas 4–8", "Las subidas de peso se vuelven constantes. Más energía, mejor postura y el cardio cuesta menos."],
        ["Semanas 9–12", "Los cambios empiezan a verse: glúteos más firmes, brazos y espalda más definidos. La ropa sienta distinta."],
        ["Sé realista", "En 3 meses se nota mucho por dentro y bastante por fuera. Lo que de verdad transforma es seguir: piensen en estos 3 meses como el comienzo, no el final."],
        ["Mide bien", "La báscula engaña (el músculo pesa). Mejor: la fuerza que anotan, la cintura y la cadera con cinta métrica una vez al mes y una foto el día 1 y el día 84."]
      ]
    }
  ];

  /* ---------- Plan para Grecia: por qué es así ---------- */
  const FND = [
    ["Primero, una base estable", "En el TNF es mejor una cantidad pequeña y constante que hacer mucho un día bueno y pagarlo después. Por eso empezamos por debajo de lo que puedes y subimos solo cuando dos sesiones seguidas salen bien."],
    ["Descansos dentro del plan", "Cada ejercicio tiene 90 s de descanso sentada y la app los cronometra. A mitad de sesión hay una pausa larga opcional de 3 minutos. Descansar es parte del entreno, no un fallo."],
    ["Atención fuera del cuerpo", "Los síntomas funcionales suelen empeorar cuando se vigila mucho el movimiento y mejorar cuando es automático. Por eso las indicaciones son externas («aleja la plataforma», «llévate hacia ese punto»), y se entrena con música, contando en voz alta o hablando con sus hermanas."],
    ["Máquinas con apoyo", "Casi todo es sentada y con respaldo: menos riesgo de caída y más confianza. Lo de pie siempre con una hermana al lado."],
    ["El semáforo", "Antes de cada sesión: verde, amarillo o rojo. Cada color tiene su versión. Un rojo convertido en respiración en casa cuenta como sesión cumplida."],
    ["La regla de las 24–48 h", "Si al día siguiente o al otro hay un bajón claro, la próxima sesión vuelve al nivel anterior. Sin culpa: se ajusta y se sigue."],
    ["Su equipo médico", "Este plan sigue las ideas de la fisioterapia para el TNF, pero no sustituye al neurólogo ni al fisio de Grecia. Lo ideal es enseñarles esta pantalla y ajustarlo con ellos."]
  ];

  const SOURCES = [
    ["American College of Sports Medicine (2009). Progression models in resistance training for healthy adults. Med Sci Sports Exerc 41(3):687–708.", "Principiantes: cuerpo entero 2–3 días/semana, 8–12 reps, subir peso poco a poco."],
    ["Bull FC et al. (2020). WHO guidelines on physical activity and sedentary behaviour. Br J Sports Med 54:1451–1462.", "150–300 min/semana de actividad moderada + fuerza 2 días o más."],
    ["Schoenfeld BJ, Ogborn D, Krieger JW (2016). Effects of resistance training frequency on muscle hypertrophy. Sports Med 46:1689–1697.", "Trabajar cada músculo 2 veces por semana es mejor que 1."],
    ["Schoenfeld BJ, Ogborn D, Krieger JW (2017). Dose-response relationship between weekly resistance training volume and increases in muscle mass. J Sports Sci 35(11):1073–1082.", "Más series semanales = más músculo, por eso el volumen sube por fases."],
    ["Zourdos MC et al. (2016). Novel resistance training-specific RPE scale measuring repetitions in reserve. J Strength Cond Res 30(1):267–275.", "La escala de «reps en el tanque» que usa la app."],
    ["Schumann M et al. (2022). Compatibility of concurrent aerobic and strength training for skeletal muscle size and function. Sports Med 52:601–612.", "Hacer cardio y pesas juntas no impide ganar músculo."],
    ["Fradkin AJ, Zazryn TR, Smoliga JM (2010). Effects of warming-up on physical performance. J Strength Cond Res 24(1):140–148.", "Calentar mejora el rendimiento."],
    ["Morton RW et al. (2018). A systematic review, meta-analysis and meta-regression of the effect of protein supplementation on resistance training-induced gains in muscle mass and strength. Br J Sports Med 52:376–384.", "≈1,6 g de proteína por kg al día."],
    ["Paluch AE et al. (2022). Daily steps and all-cause mortality. Lancet Public Health 7(3):e219–e228.", "Más pasos diarios, más salud; meta de 7.000–10.000."],
    ["Nielsen G et al. (2015). Physiotherapy for functional motor disorders: a consensus recommendation. J Neurol Neurosurg Psychiatry 86(10):1113–1119.", "Base del plan de Grecia: educación, atención fuera del cuerpo, movimiento automático, autogestión."],
    ["Nielsen G et al. (2024). Specialist physiotherapy for functional motor disorder in England and Scotland (Physio4FMD). Lancet Neurol 23(7):675–686.", "La fisioterapia para el TNF es segura y valorada por los pacientes; el ensayo no encontró diferencias en función física entre la especializada y la comunitaria."],
    ["Gilmour GS et al. (2020). Management of functional neurological disorder. J Neurol 267:2164–2172.", "Ejercicio gradual no específico, pacing y un plan para los brotes."],
    ["Stone J. Functional Neurological Disorder — guía para pacientes (neurosymptoms.org).", "Pacing: un nivel modesto y estable antes de aumentar."]
  ];

  return { EX: EX, WARM: WARM, PLANS: PLANS, LIGHTS: LIGHTS, LEARN: LEARN, FND: FND, SOURCES: SOURCES };
})();

/* En casa — ejercicios, calentamientos, programa y rutinas.
   Notación: "sentadilla 12" = 12 repeticiones · "plancha 30s" = 30 segundos · "/l" = por lado */
window.CASA = (() => {
  const U = { // escalera para hacerlo más difícil sin más peso
    liga: ["A ritmo normal", "Baja en 3 segundos", "Baja en 3 y aguanta 2 abajo", "Pasa a la liga más fuerte"],
    pesa: ["A ritmo normal", "Baja en 3 segundos", "Baja en 3 y aguanta 2 en el punto más duro", "Añade 8 medias repeticiones al final"],
    cuerpo: ["A ritmo normal", "Baja en 3 segundos", "Baja en 3 y aguanta 2", "Repite y media: baja, sube a la mitad, baja y sube"],
    arriba: ["A ritmo normal", "Aguanta 2 segundos arriba", "Aguanta 3 arriba y baja en 3", "Añade 10 pulsos cortos al final"],
    flex: ["A ritmo normal", "Baja en 3 segundos", "Baja en 4 y pausa 1 abajo", "Prueba las 2 primeras sin apoyar rodillas"],
    seg: ["El tiempo que toca", "Suma 5 segundos", "Suma 10 segundos", "Suma 15 segundos"]
  };
  // id: [nombre, zonas, material, [pasos], siente, evita, escalera]
  const EX = {
    sentadilla: ["Sentadilla con liga", "gl qu", "Liga sobre las rodillas", ["Pies al ancho de los hombros y la liga justo encima de las rodillas.", "Siéntate hacia atrás y abajo, empujando la liga hacia afuera todo el tiempo.", "Sube empujando el suelo con todo el pie y aprieta glúteos arriba."], "Glúteos y la parte de adelante del muslo.", "Que las rodillas se junten o se levanten los talones.", U.liga],
    sentadilla0: ["Sentadilla sin peso", "gl qu", "", ["Pies al ancho de los hombros, brazos al frente.", "Siéntate hacia atrás hasta donde llegues con la espalda larga.", "Sube y suelta el aire."], "Caderas y muslos que se despiertan.", "Bajar a rebotes.", U.cuerpo],
    sumo: ["Sentadilla sumo", "gl qu", "1 o 2 mancuernas", ["Pies bien abiertos, puntas hacia afuera, mancuernas colgando al centro.", "Baja recta como un ascensor, rodillas hacia las puntas.", "Sube apretando glúteos y la cara interna del muslo."], "Cara interna del muslo y glúteos.", "Inclinar el pecho hacia adelante.", U.pesa],
    puente: ["Puente de glúteos con liga", "gl ha", "Liga sobre las rodillas", ["Boca arriba, pies apoyados cerca de los glúteos.", "Empuja con los talones y sube la cadera hasta alinear hombros, cadera y rodillas.", "Aprieta un segundo arriba con la liga tensa y baja lento."], "Glúteos. Si lo notas atrás del muslo, acerca los pies.", "Arquear la espalda baja para subir más.", U.arriba],
    puente1: ["Puente a una pierna", "gl ha", "", ["Boca arriba, un pie apoyado y la otra pierna estirada.", "Sube la cadera sin que se incline hacia un lado.", "Baja lento sin apoyar del todo."], "El glúteo de la pierna apoyada.", "Que la cadera se caiga de un lado.", U.arriba],
    rumano: ["Peso muerto rumano", "ha gl", "2 mancuernas o liga", ["De pie, rodillas apenas flexionadas, peso pegado a los muslos.", "Lleva la cadera hacia atrás como si cerraras una puerta con los glúteos.", "Cuando notes el estiramiento atrás del muslo, vuelve arriba."], "Atrás del muslo y glúteos.", "Redondear la espalda o convertirlo en sentadilla.", U.pesa],
    rumano1: ["Peso muerto a una pierna", "ha gl", "2 mancuernas", ["Apoya el peso en una pierna, rodilla suave.", "Inclínate mientras la otra pierna sube atrás, cuerpo en una línea.", "Vuelve sin perder el equilibrio. Una mano en la pared está bien."], "Glúteo y atrás del muslo de la pierna de apoyo.", "Abrir la cadera hacia el techo.", U.pesa],
    bisagra: ["Bisagra de cadera", "ha gl", "", ["Manos en la cadera, rodillas suaves.", "Empuja los glúteos hacia atrás con la espalda larga.", "Vuelve apretando glúteos."], "Un estiramiento suave atrás del muslo.", "Mirar al frente y quebrar el cuello.", U.cuerpo],
    zancada: ["Zancada hacia atrás", "gl qu", "2 mancuernas", ["De pie, da un paso largo hacia atrás.", "Baja hasta que la rodilla de atrás casi toque el mat.", "Empuja con el talón de adelante para volver."], "Glúteo y muslo de la pierna de adelante.", "Un paso corto que cargue la rodilla.", U.pesa],
    split: ["Zancada fija", "gl qu", "2 mancuernas", ["Un pie adelante y otro atrás, sin moverlos.", "Baja recta, con el peso en el talón de adelante.", "Sube sin estirar del todo para no perder tensión."], "Quema en el glúteo y el muslo de adelante.", "Empujar con la pierna de atrás.", U.pesa],
    lateral: ["Zancada lateral", "gl qu", "", ["Abre un paso grande hacia un lado.", "Siéntate sobre esa pierna y deja la otra estirada.", "Empuja y vuelve al centro."], "Cara interna del muslo que se estira y glúteo que trabaja.", "Levantar el talón.", U.cuerpo],
    almeja: ["Almeja con liga", "gl", "Liga sobre las rodillas", ["De lado, rodillas dobladas y pies juntos.", "Abre la rodilla de arriba sin mover la cadera.", "Baja lento contra la liga."], "El costado del glúteo.", "Rodar la cadera hacia atrás.", U.arriba],
    abduccion: ["Elevación lateral de pierna", "gl", "Liga opcional en los tobillos", ["De lado, piernas estiradas y cuerpo en línea.", "Sube la pierna de arriba con el talón un poco hacia atrás.", "Baja lento sin apoyar."], "El costado del glúteo, arriba.", "Subirla hacia adelante.", U.arriba],
    caminalateral: ["Caminata lateral con liga", "gl", "Liga sobre las rodillas o tobillos", ["Media sentadilla, liga tensa.", "Da un paso al lado y trae el otro pie despacio.", "Haz todas a un lado y vuelve."], "El costado de los dos glúteos.", "Juntar los pies del todo y perder la tensión.", U.liga],
    patada: ["Patada de glúteo", "gl", "Liga sobre las rodillas", ["En cuatro apoyos, abdomen firme.", "Empuja la planta del pie hacia el techo con la rodilla doblada.", "Baja sin tocar el mat."], "El glúteo que empuja.", "Arquear la espalda para subir más.", U.arriba],
    pantorrilla: ["Elevación de talones", "ca", "2 mancuernas", ["De pie, peso repartido en los dos pies.", "Sube lo más alto que puedas.", "Baja en 3 segundos."], "Pantorrillas.", "Rebotar.", ["A ritmo normal", "Aguanta 2 arriba", "Baja en 4 segundos", "Hazlo a una pierna"]],
    pared: ["Silla en la pared", "qu", "Una pared", ["Espalda apoyada, rodillas a 90 grados.", "Pies debajo de las rodillas, peso en los talones.", "Respira y aguanta."], "Muslos que tiemblan. Es buena señal.", "Apoyar las manos en las piernas.", U.seg],
    flexionrod: ["Flexión con rodillas", "pe tr", "", ["Rodillas en el mat, cuerpo recto de la cabeza a las rodillas.", "Baja el pecho entre las manos, codos a 45 grados.", "Empuja el suelo hasta estirar."], "Pecho, tríceps y abdomen firme.", "Dejar la cadera atrás o hundida.", U.flex],
    flexion: ["Flexión completa", "pe tr", "", ["Manos bajo los hombros, cuerpo como una tabla.", "Baja todo el cuerpo a la vez.", "Empuja fuerte. Si no sale, termina con rodillas."], "Pecho, tríceps y abdomen.", "Que la cadera se hunda.", ["A ritmo normal", "Baja en 3 segundos", "Baja en 4 y pausa 1 abajo", "Suma 2 repeticiones"]],
    pica: ["Flexión en pica", "ho tr", "", ["Desde perro boca abajo, cadera alta.", "Dobla los codos y lleva la cabeza hacia el mat, delante de las manos.", "Empuja hasta estirar."], "Hombros.", "Bajar la cadera.", U.cuerpo],
    remo: ["Remo sentada con liga", "es bi", "Liga en los pies", ["Sentada, liga alrededor de los pies y espalda alta.", "Lleva los codos atrás rozando el cuerpo y junta los omóplatos.", "Vuelve lento."], "Entre los omóplatos y la espalda.", "Encoger los hombros. Si tu liga es corta, pásala por un solo pie.", U.liga],
    remoinc: ["Remo inclinado", "es bi", "2 mancuernas o liga bajo los pies", ["Cadera atrás y espalda larga, como en el rumano.", "Lleva los codos hacia la cadera.", "Aprieta la espalda un segundo y baja lento."], "Espalda media.", "Subir el tronco con cada repetición.", U.pesa],
    abrir: ["Abrir la liga", "es ho", "Liga en las manos", ["Brazos al frente a la altura del pecho, liga tomada con las dos manos.", "Ábrela juntando los omóplatos.", "Vuelve en 2 segundos."], "Atrás del hombro y entre los omóplatos.", "Levantar los hombros. Con liga corta, ponla en las muñecas y abre poco.", U.liga],
    presshombro: ["Press de hombros", "ho tr", "2 mancuernas", ["Mancuernas a la altura de las orejas.", "Empuja hacia arriba sin arquear la espalda.", "Baja en control hasta las orejas."], "Hombros.", "Empujar con la espalda baja.", U.pesa],
    elevacion: ["Elevación lateral", "ho", "2 mancuernas", ["Brazos a los lados, codos suaves.", "Sube hasta la altura de los hombros, como abriendo alas.", "Baja en 3 segundos."], "El costado del hombro. Es lo que da forma al brazo.", "Balancearte.", U.pesa],
    curl: ["Curl de bíceps", "bi", "2 mancuernas o liga bajo un pie", ["Codos pegados al cuerpo.", "Sube girando las palmas hacia ti.", "Baja en 3 segundos hasta estirar."], "Bíceps.", "Mover los codos hacia adelante.", U.pesa],
    patadatri: ["Patada de tríceps", "tr", "2 mancuernas", ["Tronco inclinado, codos altos y pegados.", "Estira los brazos hacia atrás y aprieta un segundo.", "Vuelve sin bajar el codo."], "Atrás del brazo.", "Balancear el peso.", U.pesa],
    tricepsarriba: ["Tríceps sobre la cabeza", "tr", "1 o 2 mancuernas", ["Brazos arriba, codos cerca de las orejas.", "Baja el peso detrás de la cabeza.", "Estira sin abrir los codos."], "Atrás del brazo, con estiramiento.", "Arquear la espalda.", U.pesa],
    superman: ["Superman", "es gl", "", ["Boca abajo, brazos al frente.", "Sube a la vez pecho, brazos y piernas, mirando al mat.", "Aguanta y baja lento."], "Toda la espalda y glúteos.", "Quebrar el cuello mirando al frente.", U.arriba],
    angel: ["Ángel en la pared", "es ho", "Una pared", ["Espalda, cabeza y brazos contra la pared, codos a 90 grados.", "Desliza los brazos hacia arriba sin despegarlos.", "Baja hasta juntar los omóplatos."], "Entre los omóplatos. Es más difícil de lo que parece.", "Separar la espalda baja de la pared.", U.arriba],
    pajaroperro: ["Pájaro-perro", "ab es", "", ["En cuatro apoyos, espalda plana.", "Estira un brazo y la pierna contraria.", "Aguanta 2 segundos sin que la cadera se mueva y cambia."], "Abdomen y espalda trabajando juntos.", "Levantar la pierna más alto que la cadera.", U.arriba],
    menton: ["Mentón atrás", "es", "", ["Mira al frente, cabeza alta.", "Lleva el mentón hacia atrás como haciendo papada.", "Aguanta 3 segundos y suelta."], "Atrás del cuello, suave.", "Bajar la cabeza.", U.arriba],
    rotacion: ["Rotación de espalda", "es", "", ["En cuatro apoyos, una mano detrás de la cabeza.", "Lleva el codo hacia el suelo y después ábrelo hacia el techo.", "Sigue el codo con la mirada."], "La espalda alta que se abre.", "Mover la cadera.", U.cuerpo],
    bicho: ["Bicho muerto", "ab", "", ["Boca arriba, brazos al techo y rodillas a 90 grados.", "Baja un brazo y la pierna contraria a la vez.", "Vuelve y cambia, con la espalda baja pegada al mat."], "Abdomen profundo.", "Que la espalda se despegue. Baja menos.", ["A ritmo normal", "Baja en 4 segundos", "Con una mancuerna en cada mano", "Aguanta 3 segundos abajo"]],
    plancha: ["Plancha", "ab", "", ["Antebrazos en el mat, codos bajo los hombros.", "Aprieta glúteos y mete las costillas.", "Respira corto sin perder la línea."], "Todo el abdomen.", "Hundir o levantar la cadera.", U.seg],
    planchalat: ["Plancha lateral", "ab", "", ["De lado, codo bajo el hombro.", "Sube la cadera hasta quedar en línea.", "Si es mucho, apoya la rodilla de abajo."], "El costado de la cintura.", "Que la cadera se caiga.", U.seg],
    bajarpiernas: ["Bajada de piernas", "ab", "", ["Boca arriba, piernas al techo.", "Bájalas lento hasta donde la espalda siga pegada al mat.", "Súbelas sin impulso."], "Abdomen bajo.", "Arquear la espalda. Dobla las rodillas si pasa.", U.cuerpo],
    bicicleta: ["Bicicleta", "ab", "", ["Manos detrás de la cabeza, hombros despegados.", "Lleva un codo hacia la rodilla contraria.", "Cambia lento, girando el pecho."], "Abdomen y costados.", "Tirar del cuello.", ["A ritmo normal", "2 segundos por lado", "3 segundos por lado", "Suma 6 repeticiones"]],
    escalador: ["Escaladores", "ab ho", "", ["En plancha alta, manos bajo los hombros.", "Lleva una rodilla al pecho y cambia rápido.", "Cadera baja y abdomen firme."], "Abdomen y el corazón a mil.", "Rebotar con la cadera.", U.cuerpo],
    hueco: ["Barca hueca", "ab", "", ["Boca arriba, espalda baja pegada al mat.", "Despega hombros y piernas, brazos hacia atrás.", "Aguanta. Con rodillas dobladas es más fácil."], "Todo el frente del abdomen.", "Que la espalda se arquee.", U.seg],
    toquehombro: ["Plancha con toque de hombro", "ab ho", "", ["Plancha alta, pies un poco abiertos.", "Toca el hombro contrario con una mano.", "Cambia sin que la cadera baile."], "Abdomen y hombros.", "Ir rápido.", U.cuerpo],
    encoger: ["Encogimiento inverso", "ab", "", ["Boca arriba, rodillas dobladas en el aire.", "Enrolla la cadera hacia el pecho.", "Baja vértebra por vértebra."], "Abdomen bajo.", "Tomar impulso con las piernas.", U.cuerpo],
    cuerda: ["Saltar la cuerda", "ca cardio", "Cuerda", ["Codos cerca del cuerpo, gira con las muñecas.", "Saltos bajitos, apenas para que pase la cuerda.", "Cae suave sobre la punta de los pies."], "Pantorrillas y respiración.", "Saltar alto o caer con los talones.", null],
    cuerdaalt: ["Cuerda alternando pies", "ca cardio", "Cuerda", ["Como trotando en el sitio.", "Un pie por vuelta.", "Relaja los hombros."], "Resistencia. Cansa menos las pantorrillas.", "Subir demasiado las rodillas.", null],
    saltitos: ["Saltitos sin cuerda", "ca cardio", "", ["Pies juntos, rodillas suaves.", "Rebota bajito, casi sin despegar.", "Aterriza sin ruido."], "Tobillos que se preparan.", "Rodillas rígidas.", null],
    pasoabierto: ["Paso abierto con brazos", "cardio", "", ["Abre un pie al lado y sube los brazos.", "Vuelve al centro y cambia.", "Sube el ritmo sin saltar."], "El pulso sube sin hacer ruido.", "Encorvarte.", null],
    marcha: ["Marcha con rodillas altas", "cardio", "", ["Camina en el sitio subiendo las rodillas.", "Mueve los brazos con ganas.", "Apoya suave."], "Calor en todo el cuerpo.", "Echarte hacia atrás.", null],
    thruster: ["Sentadilla con press", "gl qu ho", "2 mancuernas", ["Mancuernas en los hombros, baja en sentadilla.", "Sube con fuerza y aprovecha para empujar los brazos arriba.", "Baja las mancuernas y encadena."], "Piernas, hombros y pulmones.", "Que se despeguen los talones.", U.pesa],
    oruga: ["Oruga", "ab ho", "", ["De pie, baja las manos al suelo doblando un poco las rodillas.", "Camina con las manos hasta la plancha.", "Vuelve caminando y sube."], "Atrás de las piernas, abdomen y hombros.", "Hundir la cadera en la plancha.", null],
    zancadagiro: ["Zancada con giro", "gl es", "", ["Zancada larga, las manos a los lados del pie.", "Abre un brazo hacia el techo y síguelo con la mirada.", "Baja y repite."], "Cadera y espalda alta que se abren.", "Hundir la cadera de atrás.", null],
    circulos: ["Círculos de brazos", "ho", "", ["Brazos largos, haz círculos grandes.", "La mitad del tiempo hacia adelante y la otra hacia atrás.", "Crece el círculo poco a poco."], "Hombros sueltos.", "Subir los hombros a las orejas.", null],
    tobillo: ["Movilidad de tobillo", "ca", "Una pared", ["Una rodilla en el mat, el otro pie a un palmo de la pared.", "Lleva la rodilla hacia la pared sin levantar el talón.", "Vuelve y repite."], "Adelante del tobillo y pantorrilla.", "Levantar el talón.", null],
    escapula: ["Plancha de omóplatos", "es ho", "", ["En plancha alta, brazos estirados.", "Junta los omóplatos dejando bajar el pecho.", "Sepáralos empujando el suelo."], "Los músculos que sostienen el hombro.", "Doblar los codos.", null],
    gatovaca: ["Gato y vaca", "flex", "", ["En cuatro apoyos, redondea la espalda al soltar el aire.", "Al tomar aire, abre el pecho y mira al frente.", "Muévete con la respiración."], "Toda la columna.", "Ir rápido.", null],
    nino: ["Postura del niño", "flex", "", ["Siéntate sobre los talones, brazos al frente.", "Deja la frente en el mat o en el bloque.", "Respira hacia la espalda."], "Espalda y hombros.", "Forzar si molestan las rodillas: pon algo suave debajo.", null],
    perroabajo: ["Perro boca abajo", "flex", "", ["Manos y pies en el mat, cadera al techo.", "Dobla una rodilla y estira la otra, alternando.", "Empuja el suelo con las manos."], "Atrás de las piernas y hombros.", "Redondear la espalda: mejor rodillas dobladas.", null],
    zancadabaja: ["Zancada baja", "flex", "Bloque", ["Rodilla de atrás en el mat, manos en el bloque.", "Mete la cola y deja caer la cadera hacia adelante.", "Respira y baja un poco más con cada exhalación."], "Adelante de la cadera de atrás. Se acorta de estar sentada.", "Arquear la espalda baja.", null],
    mediosplit: ["Medio split", "flex", "Bloque", ["Desde la zancada, lleva la cadera atrás y estira la pierna de adelante.", "Manos en el bloque, espalda larga.", "Punta del pie hacia ti."], "Atrás del muslo de adelante.", "Bloquear la rodilla.", null],
    figura4: ["Figura 4", "flex", "", ["Boca arriba, cruza un tobillo sobre la otra rodilla.", "Abraza el muslo de abajo y acércalo.", "Relaja hombros y cuello."], "El glúteo de la pierna cruzada.", "Tirar de la rodilla.", null],
    mariposa: ["Mariposa", "flex", "", ["Sentada, plantas de los pies juntas.", "Alarga la espalda.", "Deja caer las rodillas por su peso."], "Cara interna de los muslos.", "Empujar las rodillas con fuerza.", null],
    pinza: ["Pinza con liga", "flex", "Liga en los pies", ["Sentada, piernas estiradas y la liga en los pies.", "Inclínate desde la cadera con el pecho abierto.", "Usa la liga para llegar sin encorvarte."], "Atrás de las piernas.", "Redondear la espalda para tocar los pies.", null],
    cobra: ["Cobra", "flex", "", ["Boca abajo, manos bajo los hombros.", "Sube el pecho con la espalda, casi sin empujar.", "Hombros lejos de las orejas."], "Abdomen y pecho que se abren.", "Subir tanto que moleste la espalda baja.", null],
    pechobloque: ["Pecho abierto en el bloque", "flex", "Bloque", ["Pon el bloque bajo, entre los omóplatos.", "Recuéstate y deja la cabeza en el suelo o sobre algo suave.", "Abre los brazos y respira."], "Pecho y hombros. Contrarresta el celular.", "Ponerlo en la espalda baja.", null],
    cuadriceps: ["Cuádriceps de pie", "flex", "Una pared", ["Una mano en la pared.", "Lleva el talón al glúteo, rodillas juntas.", "Empuja la cadera un poco adelante."], "Adelante del muslo.", "Abrir la rodilla hacia afuera.", null],
    isquio: ["Isquios con liga", "flex", "Liga en un pie", ["Boca arriba, liga en la planta de un pie.", "Sube la pierna estirada hasta notar tensión.", "Relaja y acércala un poco cada 3 respiraciones."], "Atrás del muslo.", "Rebotar.", null],
    inclinacion: ["Inclinación lateral", "flex", "", ["De pie, un brazo arriba.", "Inclínate hacia el lado contrario, largo y sin girar.", "Respira en el costado que se abre."], "El costado, de la cadera a la mano.", "Irte hacia adelante.", null],
    rodillaspecho: ["Rodillas al pecho", "flex", "", ["Boca arriba, abraza las rodillas.", "Balancéate suave de lado a lado.", "Suelta el aire largo."], "Espalda baja que se relaja.", "Levantar la cabeza.", null],
    respira: ["Respiración de barriga", "flex", "", ["Boca arriba, manos en la barriga.", "Toma aire 4 segundos y siente cómo suben las manos.", "Suelta en 6 segundos."], "El cuerpo que baja de revoluciones.", "Subir el pecho.", null],
    paseo: ["Caminar", "cardio", "", ["Paso cómodo, hombros sueltos.", "Puedes hablar sin problema.", "Correa floja, en la mano contraria a la calle."], "Calor suave.", "Mirar el celular.", null],
    paseorapido: ["Caminar rápido", "cardio", "", ["Paso largo y firme, como si llegaras tarde.", "Mueve los brazos.", "Puedes hablar, pero en frases cortas."], "Respiración alta, sin ahogarte.", "Dar pasos demasiado largos.", null],
    trote: ["Trote suave", "cardio", "", ["Pasos cortos y livianos.", "Codos doblados, hombros abajo.", "Si ella no quiere, camina rápido."], "Pulso alto, todavía en control.", "Tirar de la correa.", null],
    olfatea: ["Paseo de olfateo", "cardio", "", ["Déjala oler lo que quiera.", "Camina lento y respira.", "Para ella esto también es ejercicio."], "Las dos se relajan.", "Apurarla.", null]
  };
  Object.keys(EX).forEach((k) => { const e = EX[k]; EX[k] = { id: k, n: e[0], z: e[1].split(" "), eq: e[2], how: e[3], feel: e[4], avoid: e[5], up: e[6] }; });

  /* Palabras de cada mitad de la repetición. Si la primera es "Baja", la bajada lenta va primero */
  const PH = {};
  [["Baja", "Sube", "sentadilla sentadilla0 sumo rumano rumano1 bisagra zancada split lateral flexionrod flexion pica bajarpiernas"], ["Sube", "Baja", "puente puente1 abduccion patada pantorrilla presshombro elevacion curl superman angel thruster encoger"], ["Baja", "Vuelve", "bicho"], ["Estira", "Vuelve", "pajaroperro patadatri tricepsarriba"], ["Abre", "Cierra", "almeja"], ["Abre", "Vuelve", "abrir rotacion"], ["Abre", "Junta", "caminalateral"], ["Tira", "Suelta", "remo remoinc"], ["Atrás", "Suelta", "menton"], ["Gira", "Gira", "bicicleta"], ["Toca", "Toca", "toquehombro"]]
    .forEach((g) => g[2].split(" ").forEach((x) => { PH[x] = [g[0], g[1]]; }));
  const TWO = { bicicleta: 2, toquehombro: 2 }; // dos repeticiones por vuelta de la figura
  const DUO = "sentadilla sentadilla0 sumo zancada split lateral thruster rumano rumano1 flexion flexionrod".split(" "); // la segunda zona trabaja igual que la primera
  const ALT = { bicho: 1 };                     // alterna los lados dentro de la misma vuelta
  const UNI = "zancada split lateral almeja abduccion caminalateral patada puente1 rumano1 planchalat pajaroperro bicho tobillo rotacion zancadagiro zancadabaja mediosplit figura4 isquio inclinacion cuadriceps".split(" ");

  /* Molestias: qué se cambia por qué */
  const PAIN = {
    rodilla: ["Rodillas", { split: "puente1", zancada: "rumano1", lateral: "abduccion", pared: "puente", thruster: "presshombro", cuerda: "pasoabierto", cuerdaalt: "marcha", saltitos: "marcha", zancadagiro: "rotacion", nino: "rodillaspecho", trote: "paseorapido" }],
    espalda: ["Espalda baja", { rumano: "puente", rumano1: "puente1", remoinc: "abrir", bajarpiernas: "bicho", encoger: "bicho", hueco: "plancha", bicicleta: "bicho", superman: "pajaroperro", cobra: "nino", pinza: "isquio", thruster: "sentadilla" }],
    muneca: ["Muñecas", { flexion: "presshombro", flexionrod: "presshombro", pica: "elevacion", escalador: "bicicleta", toquehombro: "plancha", oruga: "bisagra", escapula: "angel", pajaroperro: "bicho", perroabajo: "isquio", cobra: "pechobloque" }],
    hombro: ["Hombros", { presshombro: "curl", elevacion: "abrir", pica: "remo", flexion: "flexionrod", tricepsarriba: "patadatri", thruster: "sentadilla", toquehombro: "plancha", escalador: "bicicleta", planchalat: "bicicleta" }]
  };

  /* Extra para la meta principal, en los días del plan que no la trabajan. [título, por nivel] */
  const EXTRA = {
    gl: ["glúteos", [["puente 15", "almeja 12/l"], ["puente1 10/l", "abduccion 15/l"], ["puente1 12/l", "patada 20/l"]]],
    pi: ["piernas", [["sentadilla 12", "pantorrilla 15"], ["sumo 15", "pantorrilla 20"], ["split 10/l", "pantorrilla 25"]]],
    ab: ["abdomen", [["bicho 8/l", "plancha 20s"], ["bajarpiernas 10", "plancha 40s"], ["bicicleta 24", "hueco 20s"]]],
    br: ["brazos", [["curl 12", "patadatri 12"], ["curl 15", "tricepsarriba 15"], ["curl 15", "elevacion 15"]]],
    po: ["postura", [["angel 8", "menton 8"], ["angel 10", "abrir 15"], ["angel 12", "abrir 20"]]]
  };
  const DAYT = { casa: "En casa", gym: "Gym", paseo: "Paseo", libre: "Descanso" };

  const ZONES = { gl: "Glúteos", qu: "Muslos", ha: "Atrás del muslo", ca: "Pantorrillas", ab: "Abdomen", es: "Espalda y postura", ho: "Hombros", bi: "Bíceps", tr: "Tríceps", pe: "Pecho" };

  /* Calentamientos: subir el pulso → movilizar → activar → ensayar */
  const WARM = {
    piernas: [["Sube el pulso", ["marcha 40s", "pasoabierto 40s"]], ["Moviliza", ["gatovaca 40s", "zancadagiro 30s/l", "tobillo 25s/l"]], ["Activa", ["puente 40s", "pajaroperro 40s"]], ["Ensaya", ["bisagra 30s", "sentadilla0 40s"]]],
    brazos: [["Sube el pulso", ["pasoabierto 40s", "marcha 40s"]], ["Moviliza", ["circulos 40s", "gatovaca 40s", "rotacion 30s/l"]], ["Activa", ["angel 40s", "escapula 30s", "abrir 30s"]], ["Ensaya", ["oruga 45s"]]],
    cuerda: [["Sube el pulso", ["marcha 40s", "pasoabierto 45s"]], ["Moviliza", ["tobillo 30s/l", "circulos 30s", "gatovaca 40s"]], ["Activa", ["pantorrilla 30s", "bicho 40s"]], ["Ensaya", ["sentadilla0 30s", "saltitos 30s"]]],
    completo: [["Sube el pulso", ["marcha 40s", "pasoabierto 40s"]], ["Moviliza", ["oruga 45s", "zancadagiro 30s/l", "circulos 30s"]], ["Activa", ["puente 40s", "escapula 30s"]], ["Ensaya", ["sentadilla0 40s", "bisagra 30s"]]],
    corto: [["Sube el pulso", ["marcha 40s", "pasoabierto 40s"]], ["Moviliza y activa", ["gatovaca 30s", "sentadilla0 30s", "oruga 40s"]]],
    saltar: [["Sube el pulso", ["marcha 40s"]], ["Moviliza", ["tobillo 20s/l"]], ["Activa y ensaya", ["pantorrilla 30s", "saltitos 30s"]]],
    mat: [["Despierta el centro", ["respira 30s", "gatovaca 40s", "rodillaspecho 30s"]], ["Activa", ["puente 40s", "pajaroperro 40s"]]]
  };
  const CAMA = ["Despega el cuerpo", ["respira 30s", "rodillaspecho 30s", "gatovaca 40s", "nino 30s"]]; // se suma por la mañana
  const COOL = {
    piernas: ["cuadriceps 35s/l", "zancadabaja 40s/l", "figura4 40s/l", "respira 40s"],
    brazos: ["pechobloque 60s", "nino 45s", "inclinacion 30s/l", "respira 40s"],
    centro: ["cobra 40s", "nino 40s", "rodillaspecho 30s", "respira 40s"],
    cuerda: ["perroabajo 45s", "cuadriceps 30s/l", "cobra 40s", "respira 40s"],
    completo: ["perroabajo 40s", "zancadabaja 35s/l", "pechobloque 45s", "respira 40s"],
    saltar: ["perroabajo 40s", "cuadriceps 25s/l", "respira 30s"],
    calma: ["rodillaspecho 40s", "respira 60s"]
  };

  /* Bloques: g = series (en ronda si hay varios) · i = intervalos por tiempo · x = solo en la versión completa */
  const B = (t, s, r, g, x) => ({ t: t, s: s, r: r, g: g, x: x });
  const I = (t, s, w, d, r, i, x) => ({ t: t, s: s, w: w, d: d, r: r, i: i, x: x });
  const LEVELS = [
    { n: "Base", w: "Semanas 1 a 4", d: "Aprendes la técnica y acostumbras músculos, tendones y pulmones. Terminas cada serie con 2 o 3 repeticiones guardadas.",
      A: [B("Fuerza principal", 3, 60, ["sentadilla 12", "puente 15"]), B("Atrás del muslo", 3, 45, ["rumano 12"]), B("Pierna a pierna", 2, 60, ["zancada 8/l"]), B("Costado del glúteo", 2, 30, ["almeja 15/l", "caminalateral 10/l"]), B("Remate", 2, 30, ["pared 30s", "pantorrilla 15"], 1)],
      B: [B("Empuja y tira", 3, 60, ["flexionrod 8", "remo 12"]), B("Hombros", 3, 45, ["presshombro 12", "abrir 12"]), B("Brazos", 3, 45, ["curl 12", "patadatri 12"]), B("Postura", 2, 30, ["angel 8", "superman 10", "menton 8"]), B("Remate de hombro", 2, 30, ["elevacion 10"], 1)],
      C: [I("Cuerda", 8, 20, 40, 0, ["cuerda"]), B("Abdomen profundo", 3, 40, ["bicho 8/l", "plancha 20s"]), B("Cintura", 2, 40, ["planchalat 15s/l", "bajarpiernas 8"]), I("Remate de cuerda", 4, 20, 40, 0, ["cuerdaalt"], 1)],
      D: [I("Circuito 1", 3, 30, 20, 50, ["thruster", "remoinc", "puente", "flexionrod"]), I("Circuito 2", 2, 30, 20, 50, ["zancada", "curl", "escalador", "pasoabierto"]), B("Remate de abdomen", 2, 30, ["bicicleta 16"], 1)],
      E: [B("Columna", 1, 0, ["gatovaca 60s", "nino 45s", "rotacion 40s/l"]), B("Cadera", 1, 0, ["zancadabaja 50s/l", "mediosplit 50s/l", "figura4 50s/l"]), B("Piernas", 1, 0, ["isquio 50s/l", "mariposa 60s"]), B("Pecho y hombros", 1, 0, ["pechobloque 90s", "inclinacion 35s/l"]), B("Postura activa", 2, 20, ["menton 8", "superman 8"], 1)] },
    { n: "Fuerte", w: "Semanas 5 a 8", d: "Más trabajo a una pierna y series más cerca del límite. Aquí se empieza a ver el cambio.",
      A: [B("Fuerza principal", 3, 60, ["sentadilla 15", "puente1 10/l"]), B("Pierna a pierna", 3, 60, ["zancada 10/l", "rumano1 10/l"]), B("Glúteo en el mat", 3, 30, ["patada 15/l", "abduccion 15/l"]), B("Muslo interno", 2, 45, ["sumo 15", "pantorrilla 20"]), B("Remate", 2, 40, ["pared 45s"], 1)],
      B: [B("Empuja y tira", 4, 60, ["flexionrod 12", "remo 15"]), B("Hombros", 3, 45, ["pica 6", "elevacion 12"]), B("Brazos", 3, 40, ["curl 15", "tricepsarriba 15", "patadatri 12"]), B("Postura", 3, 30, ["abrir 15", "angel 10", "superman 12"]), B("Prueba de fuerza", 2, 60, ["flexion 3"], 1)],
      C: [I("Cuerda", 6, 30, 30, 0, ["cuerda", "cuerdaalt"]), B("Abdomen bajo", 3, 40, ["bajarpiernas 10", "bicicleta 20"]), B("Resistir", 3, 40, ["plancha 40s", "planchalat 25s/l"]), I("Remate", 3, 30, 20, 0, ["escalador"], 1)],
      D: [I("Circuito 1", 3, 40, 20, 50, ["thruster", "remoinc", "zancada", "flexionrod"]), I("Circuito 2", 3, 40, 20, 50, ["sumo", "presshombro", "escalador", "cuerda"]), B("Remate de abdomen", 2, 30, ["hueco 15s", "bicicleta 20"], 1)],
      E: [B("Columna", 1, 0, ["gatovaca 60s", "perroabajo 60s", "rotacion 45s/l"]), B("Cadera", 1, 0, ["zancadabaja 70s/l", "mediosplit 60s/l", "figura4 60s/l"]), B("Piernas", 1, 0, ["isquio 60s/l", "pinza 75s", "mariposa 75s"]), B("Pecho y hombros", 1, 0, ["pechobloque 120s", "cobra 45s", "inclinacion 40s/l"]), B("Postura activa", 2, 20, ["menton 10", "superman 10"], 1)] },
    { n: "Definir", w: "Semanas 9 a 12", d: "Series al límite con buena técnica, menos descanso y más cuerda. Es la fase que marca.",
      A: [B("Pierna a pierna", 4, 60, ["split 12/l"]), B("Una sola pierna", 3, 60, ["rumano1 12/l", "puente1 15/l"]), B("Volumen", 3, 45, ["sumo 20", "sentadilla 15"]), B("Glúteo sin descanso", 3, 45, ["patada 20/l", "almeja 20/l", "caminalateral 12/l"]), B("Remate", 2, 30, ["pared 60s", "pantorrilla 25"], 1)],
      B: [B("Empuja y tira", 4, 60, ["flexion 6", "remo 20"]), B("Hombros", 3, 40, ["pica 10", "elevacion 15"]), B("Brazos sin descanso", 4, 40, ["curl 15", "tricepsarriba 15", "presshombro 12"]), B("Postura", 3, 25, ["abrir 20", "angel 12", "superman 15"]), B("Remate", 2, 30, ["flexionrod 12", "patadatri 20"], 1)],
      C: [I("Cuerda", 6, 40, 20, 0, ["cuerda", "cuerdaalt"]), B("Abdomen de frente", 3, 35, ["hueco 20s", "encoger 12", "bicicleta 24"]), B("Resistir", 3, 35, ["plancha 60s", "planchalat 35s/l", "toquehombro 16"]), I("Remate", 4, 40, 20, 0, ["cuerdaalt"], 1)],
      D: [I("Circuito 1", 4, 40, 15, 45, ["thruster", "remoinc", "split", "flexion"]), I("Circuito 2", 3, 40, 15, 45, ["cuerda", "sumo", "escalador", "presshombro"]), B("Remate de abdomen", 3, 25, ["bajarpiernas 12", "bicicleta 24"], 1)],
      E: [B("Columna", 1, 0, ["gatovaca 60s", "perroabajo 75s", "rotacion 45s/l"]), B("Cadera", 1, 0, ["zancadabaja 90s/l", "mediosplit 90s/l", "figura4 60s/l"]), B("Piernas", 1, 0, ["isquio 75s/l", "pinza 90s", "mariposa 90s"]), B("Pecho y hombros", 1, 0, ["pechobloque 150s", "cobra 60s", "inclinacion 45s/l"]), B("Postura activa", 2, 20, ["menton 10", "angel 10"], 1)] }
  ];
  const DAYS = { // orden de la rotación
    A: { t: "Glúteos y piernas", f: "puente", warm: "piernas", cool: "piernas", g: "gl pi", kind: "Fuerza" },
    C: { t: "Cuerda y abdomen", f: "cuerda", warm: "cuerda", cool: "centro", g: "ab re", kind: "Resistencia" },
    B: { t: "Brazos, espalda y postura", f: "presshombro", warm: "brazos", cool: "brazos", g: "br po", kind: "Fuerza" },
    E: { t: "Flexibilidad y postura", f: "mediosplit", warm: "", cool: "calma", g: "fl po", kind: "Flexibilidad" },
    D: { t: "Cuerpo completo", f: "thruster", warm: "completo", cool: "completo", g: "gl pi br re", kind: "Fuerza y resistencia" }
  };

  /* Rutinas sueltas por momento del día. s = silenciosa */
  const S = (id, m, t, d, f, g, warm, cool, b, q) => ({ id: id, m: m, t: t, d: d, f: f, g: g, warm: warm, cool: cool, b: b, quiet: q });
  const SES = [
    S("despierta", "am", "Despierta", "Movilidad de pies a cabeza para salir de la cama sin rigidez.", "zancadagiro", "fl po", "", "", [B("Aún en el mat", 1, 0, ["respira 30s", "rodillaspecho 40s", "gatovaca 45s", "nino 30s"]), B("Abre", 1, 0, ["perroabajo 45s", "zancadagiro 35s/l", "oruga 45s"]), B("De pie", 1, 0, ["inclinacion 25s/l", "circulos 35s", "sentadilla0 40s", "marcha 45s"])], 1),
    S("enciende", "am", "Enciende", "Circuito corto para llegar al día con el pulso arriba y la cabeza despierta.", "pasoabierto", "re pi", "corto", "calma", [I("Tres vueltas", 3, 30, 15, 45, ["pasoabierto", "sentadilla0", "escalador", "marcha", "flexionrod"])]),
    S("cuerdacafe", "am", "Cuerda antes del café", "Intervalos cortos de cuerda. Es la forma más rápida de despertar.", "cuerda", "re", "saltar", "saltar", [I("Fácil", 4, 20, 25, 0, ["cuerda"]), I("Con ritmo", 3, 30, 30, 0, ["cuerdaalt", "cuerda"])]),
    S("activa", "am", "Glúteos y centro", "Activas lo que se duerme de estar sentada, y te dura todo el día.", "puente", "gl ab", "corto", "calma", [B("Glúteos", 2, 25, ["puente 15", "patada 12/l"]), B("Centro", 2, 25, ["bicho 8/l", "plancha 25s"])], 1),
    S("postura", "am", "Postura para el día", "Abre el pecho y despierta la espalda antes del celular y la silla.", "angel", "po", "", "", [B("Suelta", 1, 0, ["gatovaca 45s", "rotacion 35s/l", "pechobloque 60s"]), B("Activa", 2, 20, ["menton 8", "angel 10", "abrir 12"]), B("Sostén", 2, 20, ["superman 10", "pajaroperro 8/l"])], 1),

    S("gluteos", "pm", "Glúteos a fondo", "Mucho volumen con liga para el día que quieres sentirlos.", "patada", "gl", "piernas", "piernas", [B("Carga", 3, 45, ["puente 15", "sentadilla 12"]), B("Una pierna", 3, 45, ["puente1 10/l", "rumano1 10/l"]), B("Quema", 3, 30, ["patada 15/l", "almeja 15/l", "caminalateral 10/l"])]),
    S("brazos", "pm", "Brazos y hombros definidos", "2 kg bastan si vas lento y llegas cerca del límite.", "elevacion", "br", "brazos", "brazos", [B("Hombros", 3, 40, ["presshombro 15", "elevacion 12"]), B("Brazos", 4, 40, ["curl 15", "tricepsarriba 15"]), B("Remate", 3, 30, ["flexionrod 8", "patadatri 15", "abrir 15"])]),
    S("abdomen", "pm", "Abdomen a fondo", "Frente, costados y profundo. Fuerza que también protege la espalda.", "bicicleta", "ab", "corto", "centro", [B("Profundo", 3, 30, ["bicho 8/l", "bajarpiernas 10"]), B("Costados", 3, 30, ["bicicleta 20", "planchalat 20s/l"]), B("Resistir", 3, 30, ["plancha 35s", "toquehombro 12"])], 1),
    S("hiit", "pm", "Resistencia sin salir", "Cuerda y fuerza mezcladas. Corta, intensa y con descansos marcados.", "cuerdaalt", "re pi", "cuerda", "cuerda", [I("Cuatro vueltas", 4, 40, 20, 60, ["cuerda", "thruster", "escalador", "zancada"])]),
    S("piernas", "pm", "Piernas fuertes", "Muslos, atrás del muslo y pantorrillas.", "zancada", "pi gl", "piernas", "piernas", [B("Base", 4, 60, ["sentadilla 15", "rumano 15"]), B("Una pierna", 3, 60, ["zancada 10/l", "lateral 8/l"]), B("Remate", 3, 40, ["sumo 15", "pantorrilla 20", "pared 30s"])]),

    S("ritmo", "noche", "Baja el ritmo", "Estiramientos en el mat para soltar el día y dormir mejor.", "figura4", "fl", "", "", [B("Suelta la espalda", 1, 0, ["gatovaca 60s", "nino 75s", "rodillaspecho 45s"]), B("Cadera y piernas", 1, 0, ["figura4 60s/l", "isquio 45s/l", "mariposa 75s"]), B("Apaga", 1, 0, ["pechobloque 90s", "respira 120s"])], 1),
    S("profunda", "noche", "Flexibilidad profunda", "Sostienes cada postura más de un minuto. Es la que más te suelta las piernas.", "mediosplit", "fl", "mat", "", [B("Cadera", 1, 0, ["zancadabaja 75s/l", "mediosplit 75s/l", "figura4 60s/l"]), B("Atrás de las piernas", 1, 0, ["perroabajo 60s", "isquio 75s/l", "pinza 90s"]), B("Cierre", 1, 0, ["mariposa 90s", "cobra 45s", "respira 90s"])], 1),
    S("cuello", "noche", "Cuello, hombros y espalda", "Para después de un día de pantalla.", "pechobloque", "po fl", "", "", [B("Afloja", 1, 0, ["respira 40s", "gatovaca 60s", "rotacion 45s/l"]), B("Abre", 1, 0, ["pechobloque 120s", "nino 60s", "inclinacion 35s/l"]), B("Coloca", 2, 15, ["menton 8", "angel 8"])], 1),
    S("coresil", "noche", "Abdomen silencioso", "Todo en el mat y sin saltos: nadie se entera.", "bicho", "ab", "mat", "centro", [B("Lento", 3, 30, ["bicho 8/l", "encoger 10"]), B("Aguanta", 3, 30, ["planchalat 20s/l", "hueco 15s"])], 1),
    S("glutsil", "noche", "Glúteos en el mat", "Con la liga y viendo una serie si quieres.", "almeja", "gl", "mat", "calma", [B("Puentes", 3, 30, ["puente 20", "puente1 10/l"]), B("De lado", 3, 25, ["almeja 15/l", "abduccion 12/l"]), B("En cuatro", 2, 25, ["patada 15/l"])], 1)
  ];

  /* Salidas con la perra: [figura, texto, segundos] */
  const rep = (n, a) => Array.from({ length: n }, () => a).flat(1);
  const WALKS = [
    { id: "manana", m: "am", t: "Paseo que despierta", d: "Arranca suave y mete cinco cambios de ritmo. Luz de la mañana y energía para las dos.", steps: [["olfatea", "Deja que huela y haga sus cosas", 180], ["paseo", "Paso cómodo", 240], ...rep(5, [["paseorapido", "Rápido, brazos con ganas", 60], ["paseo", "Suave", 60]]), ["paseorapido", "Último tramo rápido", 180], ["olfatea", "Vuelta a la calma", 180]] },
    { id: "intervalos", m: "pm", t: "Intervalos 3 y 3", d: "3 minutos rápido y 3 suave. Un método probado para mejorar la resistencia y la fuerza de piernas.", steps: [["olfatea", "Deja que huela y haga sus cosas", 180], ...rep(4, [["paseorapido", "Rápido: frases cortas", 180], ["paseo", "Suave: recupera", 180]]), ["olfatea", "Vuelta a la calma", 180]] },
    { id: "fuerza", m: "pm", t: "Paseo con fuerza", d: "Cada pocos minutos paras y haces un ejercicio mientras ella huele.", steps: [["olfatea", "Deja que huela y haga sus cosas", 180], ["paseo", "Paso cómodo", 180], ...rep(2, [["sentadilla0", "Sentadillas", 45], ["paseorapido", "Rápido", 120], ["zancada", "Zancadas, alternando", 45], ["paseorapido", "Rápido", 120], ["pantorrilla", "Talones en un escalón", 45], ["paseorapido", "Rápido", 120], ["pica", "Flexiones con las manos en un banco", 40], ["paseo", "Suave", 120]]), ["olfatea", "Vuelta a la calma", 150]] },
    { id: "cuestas", m: "pm", t: "Cuestas", d: "Seis subidas a buen paso. Glúteos y pulmones en 25 minutos.", steps: [["olfatea", "Deja que huela y haga sus cosas", 180], ["paseo", "Busca una cuesta", 240], ...rep(6, [["paseorapido", "Sube fuerte, empuja con el talón", 45], ["paseo", "Baja suave", 90]]), ["olfatea", "Vuelta a la calma", 240]] },
    { id: "trote", m: "am", t: "Caminar y trotar", d: "1 minuto de trote y 2 caminando. Para cuando ya aguantes bien los intervalos.", steps: [["olfatea", "Deja que huela y haga sus cosas", 180], ["paseorapido", "Rápido para calentar", 240], ...rep(6, [["trote", "Trote suave", 60], ["paseo", "Camina", 120]]), ["olfatea", "Vuelta a la calma", 180]] },
    { id: "calma", m: "noche", t: "Paseo tranquilo", d: "Sin prisa y a su nariz. Baja el estrés y ayuda a la digestión.", steps: [["olfatea", "Ella manda", 300], ["paseo", "Paso cómodo", 420], ["olfatea", "Respira y vuelve", 300]] },
    { id: "libre", m: "", t: "Paseo libre", d: "Solo cuenta el tiempo. Tú lo paras cuando lleguen.", free: 1, steps: [["paseo", "A su ritmo y al tuyo", 0]] }
  ];

  const GOALS = { gl: "Glúteos", pi: "Piernas", ab: "Abdomen", br: "Brazos", re: "Resistencia", po: "Postura", fl: "Flexibilidad" };
  const MOM = { am: ["Mañana", "Energía"], pm: ["Tarde", "Fuerza"], noche: ["Noche", "Calma y sin ruido"] };

  const TESTS = [
    { k: "plancha", f: "plancha", t: "Plancha", u: "s", w: 1, d: "Aguanta con buena línea. Para cuando la cadera baje." },
    { k: "flex", f: "flexionrod", t: "Flexiones con rodillas", u: "reps", d: "Todas las que salgan seguidas con el pecho cerca del mat." },
    { k: "sent", f: "sentadilla0", t: "Sentadillas en 1 minuto", u: "reps", c: 60, d: "Cuenta solo las que bajan bien." },
    { k: "cuerda", f: "cuerda", t: "Cuerda sin parar", u: "s", w: 1, d: "Hasta el primer tropiezo o hasta que necesites parar." },
    { k: "toque", f: "pinza", t: "Alcance hacia los pies", u: "cm", neg: 1, d: "Sentada, piernas estiradas. Mide de tus dedos a la punta del pie: negativo si no llegas, positivo si la pasas." }
  ];

  const GUIDE = [
    ["Cómo te entrena la app", "<ul><li><b>La figura marca el ritmo.</b> Haz la repetición a la vez que ella: la app cuenta sola y en voz alta. Si prefieres ir por tu cuenta, quita “Cuenta conmigo” en Ajustes.</li><li><b>Después de cada ejercicio</b> te pregunta cuántas más te salían. Responde sin pena: casi todo el mundo cree que le faltaban menos de las que podía, en promedio una.</li><li><b>Cambiar un ejercicio:</b> tócalo y elige otro del mismo músculo. Se queda guardado.</li><li><b>Así no:</b> cada ejercicio con un error típico te lo muestra en rojo.</li><li><b>Ritmo de fondo:</b> va a 120 golpes por minuto, un salto de cuerda por golpe. La música mejora un poco el rendimiento y baja la sensación de esfuerzo.</li></ul>"],
    ["Cómo funciona el plan", "<p>Son cinco sesiones que rotan: glúteos y piernas, cuerda y abdomen, brazos y postura, flexibilidad, y cuerpo completo. La app te da la que sigue. Si un día no puedes, no pierdes nada: continúas donde ibas.</p><p>En “Tu plan a medida” eliges qué quieres notar primero, qué días vas al gym y qué te molesta. Lo que elijas sale más veces y suma un bloque extra los demás días.</p><p>Cada 20 sesiones subes de nivel: Base, Fuerte y Definir. A cinco por semana son 12 semanas. Con tres por semana también cambias, solo que más lento.</p><p>Las rutinas de mañana, tarde y noche y las salidas con la perra se suman cuando quieras. No reemplazan al plan, salvo el día que solo tengas 10 minutos.</p>"],
    ["Mañana, tarde o noche", "<ul><li><b>Mañana:</b> una sola sesión de ejercicio ya sube la sensación de energía; la mayoría de los estudios usó de 20 a 40 minutos a ritmo moderado. Al levantarte estás más rígida, por eso, si haces una sesión fuerte a esa hora, la app suma dos minutos en el mat antes de calentar.</li><li><b>Tarde:</b> buen momento para el plan fuerte.</li><li><b>Noche:</b> entrenar no daña el sueño, salvo lo muy intenso en la última hora antes de acostarte. Por eso aquí todo es suave y sin saltos.</li></ul><p>El mejor horario es el que repites.</p>"],
    ["Por qué 2 kg sí sirven", "<p>El músculo crece parecido con poco o mucho peso si la serie termina cerca del límite. Con cargas ligeras ese esfuerzo final es lo que más importa. Las ligas dan ganancias de fuerza parecidas a las pesas.</p><p>Por eso la app te pregunta cuántas repeticiones más te salían. Si te sobraban cuatro o más, la próxima vez te lo pone más difícil: bajar lento, pausas, una sola pierna o una liga más fuerte.</p><p>Ir lento no hace crecer más por sí mismo: entre medio segundo y ocho por repetición, el resultado es parecido. Sirve para que 2 kg te cuesten y para cuidar la técnica.</p><p>Para fuerza máxima el peso alto gana. Ahí es donde el gimnasio complementa.</p>"],
    ["El calentamiento", "<p>Cada sesión fuerte abre con unos 6 minutos en cuatro pasos: subir el pulso, movilizar, activar y ensayar el movimiento. En una revisión de 32 estudios, calentar mejoró el rendimiento en el 79 % de las medidas.</p><p>Los estiramientos largos van al final o en su propia sesión.</p>"],
    ["Abdomen: lo que nadie te dice", "<p>Los abdominales te hacen más fuerte y firme, pero no queman la grasa de la barriga en concreto. Que se marque depende de la grasa corporal total: fuerza, caminar mucho, dormir y comer bien. Un estudio pequeño de 2023 apunta lo contrario, pero la mayoría de la evidencia va en esta dirección.</p>"],
    ["Con tu perra", "<ul><li>Los primeros minutos son de ella: que huela y haga sus cosas.</li><li>Pon el dorso de tu mano 7 segundos en el asfalto. Si te quema, a ella también: ve temprano o por el pasto.</li><li>Lleva agua. Si jadea muy fuerte, se queda atrás o se echa, se acabó el entreno.</li><li>El trote es para perras adultas y sanas. Con cachorras, mayores, de hocico corto o con algún problema, pregunta antes al veterinario.</li><li>En casa, la cuerda y las mancuernas lejos de ella.</li></ul><p>Caminar rápido cuenta para los 150 minutos semanales de actividad que recomienda la OMS. Los intervalos de 3 y 3 vienen de un ensayo con personas de unos 63 años, así que tómalo como punto de partida y sube el ritmo si te queda fácil.</p>"],
    ["Postura", "<p>No es sacar pecho todo el día. Es tener fuerza atrás, en la espalda y los glúteos, y soltura adelante, en el pecho y la cadera. El ejercicio puede mejorar la posición de la cabeza adelantada, según una revisión de siete ensayos. Repite poco y seguido: mentón atrás y ángeles, varios días por semana.</p>"],
    ["Flexibilidad", "<p>Lo que cuenta es el total semanal: al menos 5 minutos por músculo a la semana. Estira hasta notar tensión, nunca dolor, y respira largo.</p>"],
    ["Comida y descanso", "<ul><li>Proteína en cada comida. Para ganar músculo, el beneficio llega hasta 1,6 g por kilo de peso al día. Si tienes un problema de riñón, consulta antes.</li><li>Duerme de 7 a 9 horas.</li><li>Deja un día entre dos sesiones fuertes del mismo grupo. La flexibilidad y los paseos se pueden hacer a diario.</li></ul>"],
    ["Qué esperar", "<ul><li><b>Semanas 1 a 3:</b> más energía y mejor técnica. Agujetas normales.</li><li><b>Semanas 4 a 6:</b> más fuerza en las pruebas, sobre todo plancha y cuerda.</li><li><b>Semanas 8 a 12:</b> cambios que se ven si entrenas y comes con constancia.</li></ul><p>Son plazos orientativos; cada cuerpo va a su ritmo.</p>"],
    ["Si ese día vas al gym", "<p>Márcalo en Hoy con “Fui al gym”. La app cuenta la sesión y te propone algo que lo complementa: flexibilidad, postura o un paseo, en vez de cargar otra vez lo mismo.</p>"],
    ["Cuándo parar", "<p>Para si sientes dolor punzante, mareo, dolor en el pecho o falta de aire que no cede. Consulta antes de empezar si estás embarazada, en posparto reciente, con una lesión o con un problema del corazón. Si se te escapa orina al saltar, activa “Sin saltos” y consulta con fisioterapia de suelo pélvico: tiene solución.</p>"]
  ];
  const SOURCES = [
    ["Ligas y pesas dan fuerza parecida (Lopes 2019)", "https://pmc.ncbi.nlm.nih.gov/articles/PMC6383082"],
    ["Cargas ligeras y pesadas, músculo parecido (Schoenfeld 2017)", "https://pubmed.ncbi.nlm.nih.gov/28834797/"],
    ["Carga, músculo y fuerza (Lopez 2021)", "https://pubmed.ncbi.nlm.nih.gov/33433148/"],
    ["Con poco peso importa llegar cerca del límite (Lasevicius 2022)", "https://pubmed.ncbi.nlm.nih.gov/31895290/"],
    ["Cuánto fallamos al calcular las repeticiones que quedan (Halperin 2022)", "https://pubmed.ncbi.nlm.nih.gov/34542869/"],
    ["Velocidad de la repetición y músculo (Schoenfeld 2015)", "https://pubmed.ncbi.nlm.nih.gov/25601394/"],
    ["Música y ejercicio, 139 estudios (Terry 2020)", "https://bura.brunel.ac.uk/handle/2438/19875"],
    ["Calentar mejora el rendimiento (Fradkin 2010)", "https://pubmed.ncbi.nlm.nih.gov/19996770/"],
    ["Una sesión de ejercicio y la energía (Loy 2013)", "https://informahealthcare.com/doi/abs/10.1080/21641846.2013.843266"],
    ["Ejercicio de noche y sueño (Stutz 2019)", "https://pubmed.ncbi.nlm.nih.gov/30374942/"],
    ["Caminar por intervalos (Nemoto 2007)", "https://pubmed.ncbi.nlm.nih.gov/17605959/"],
    ["Tener perro y cumplir con la actividad semanal (Westgarth 2019)", "https://pubmed.ncbi.nlm.nih.gov/31000795/"],
    ["Cuerda y condición física en jóvenes (2022)", "https://pubmed.ncbi.nlm.nih.gov/36121177/"],
    ["Cuánto estirar por semana (2018)", "https://pubmed.ncbi.nlm.nih.gov/29506306/"],
    ["Ejercicio y cabeza adelantada (Sheikhhoseini 2018)", "https://pubmed.ncbi.nlm.nih.gov/30107937/"],
    ["Abdominales y grasa abdominal (2015)", "https://pubmed.ncbi.nlm.nih.gov/25766455/"],
    ["El estudio que opina lo contrario (2023)", "https://www.ncbi.nlm.nih.gov/pmc/articles/PMC10680576/"],
    ["Proteína y músculo (Morton 2018)", "https://pubmed.ncbi.nlm.nih.gov/28698222/"],
    ["Guías de actividad física de la OMS (2020)", "https://www.ncbi.nlm.nih.gov/books/NBK566048/"]
  ];
  return { PH, DUO, TWO, ALT, UNI, PAIN, EXTRA, DAYT, EX, ZONES, WARM, CAMA, COOL, LEVELS, DAYS, SES, WALKS, GOALS, MOM, TESTS, GUIDE, SOURCES };
})();

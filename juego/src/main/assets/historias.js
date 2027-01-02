/* Lo que pasa en el club: escenas con decisiones, lesiones, sanciones y el minuto a minuto. Textos propios. */
(function (root) {
  'use strict';
  const op = (t, respuesta, fx) => ({ t, respuesta, fx: fx || {} });
  const TIPOS_PRISMA = 1;

  /* de: 'a' y 'b' son jugadores de la escena, 'cap' el capitán; cualquier otra cosa es un personaje.
     luego: [escena siguiente, jornadas de espera]. */
  const ESCENAS = {
    debut: { de: 'cap', texto: () => 'Primera victoria, míster. El vestuario empieza a creérselo. Le traigo un regalo: un prisma. Quien lo use cambia de tipo, y solo hay uno.',
      opciones: [op('¡A por más!', 'Lo tiene guardado: úselo desde la ficha de un jugador.', { prisma: TIPOS_PRISMA })] },
    debutCampeones: { de: 'cap', texto: () => '¡Estamos en la Copa de Campeones, míster! Los mejores de Europa. ¿Qué le decimos al vestuario?',
      opciones: [op('A disfrutar', 'Salimos sin miedo.', { moralTodos: 6 }), op('A ganarla', 'La afición ya sueña.', { moralTodos: 3, aficion: 6 })] },
    final: { de: 'cap', texto: c => `Mañana es la final de la ${c.rival}. Los chicos están nerviosos.`,
      opciones: [op('Charla motivadora', '¡Han salido gritando del vestuario!', { moralTodos: 10 }), op('Día libre', 'Llegan frescos.', { energiaTodos: 20 }), op('Cena de equipo (€300K)', 'Nunca los vi tan unidos.', { dinero: -300, moralTodos: 8, energiaTodos: 8 })] },
    campeon: { de: 'cap', texto: c => `¡CAMPEONES de la ${c.rival}! ¿Cómo lo celebramos?`,
      opciones: [op('Autobús por la ciudad', 'La ciudad entera en la calle.', { aficion: 12 }), op('Fiesta privada', 'El vestuario no olvidará esta noche.', { moralTodos: 15 }), op('Mañana hay que entrenar', 'Murmullos… pero obedecen.', { moralTodos: -5, energiaTodos: 15 })] },
    prensa: { de: 'Periodista', texto: () => '¿Cree que este equipo puede ganarlo todo, míster?',
      opciones: [op('Sin duda', 'Titular en todas partes.', { aficion: 6, moralTodos: 3 }), op('Partido a partido', 'Prudente. El vestuario lo agradece.', { moralTodos: 4 }), op('No contesto', 'La prensa se enfada.', { aficion: -4 })] },
    seleccion: { de: 'a', texto: () => '¡Míster, me ha llamado la selección! ¿Puedo ir?',
      opciones: [op('Ve y disfruta', 'Vuelve mejor, pero se pierde un partido.', { baja: 1, mejora: 1, moral: 15 }), op('Te necesitamos aquí', 'Se queda, algo dolido.', { moral: -18 })] },
    lluvia: { de: 'Encargado del césped', texto: () => 'La tormenta ha destrozado el campo. ¿Lo arreglamos ya?',
      opciones: [op('Arreglarlo (€400K)', 'Como una alfombra.', { dinero: -400, aficion: 4 }), op('Que espere', 'La grada protesta por el barrizal.', { aficion: -6, energiaTodos: -6 })] },
    viral: { de: 'a', texto: () => 'Míster… me he hecho viral bailando en el vestuario.',
      opciones: [op('¡Que lo vea todo el mundo!', 'Se disparan las camisetas.', { dinero: 250, aficion: 5 }), op('Menos vídeos', 'Borra la aplicación.', { moral: -8, energia: 10 })] },
    benefico: { de: 'Ayuntamiento', texto: () => '¿Jugarían un partido benéfico esta semana?',
      opciones: [op('Por supuesto', 'El estadio se llena de aplausos.', { aficion: 10, energiaTodos: -12 }), op('Donamos €200K', 'Muy agradecidos.', { dinero: -200, aficion: 4 }), op('Imposible', 'Otra vez será.')] },
    gripe: { de: 'Servicio médico', texto: c => `${c.a} tiene fiebre. ¿Qué hacemos?`,
      opciones: [op('Reposo', 'Se pierde un partido y vuelve como nuevo.', { baja: 1, energia: 30 }), op('Que juegue', 'Aguanta, pero está fundido.', { energia: -40, moral: -5 })] },
    fichaje: { de: 'Ojeador', texto: () => 'Es el último día de mercado y tengo un soplo. Cuesta €600K averiguarlo.',
      opciones: [op('Adelante (€600K)', 'Me ha conseguido dos sobres de cartas.', { dinero: -600, sobres: 2 }), op('No, gracias', 'Usted manda.')] },

    pelea: { de: 'cap', texto: c => `${c.a} y ${c.b} casi llegan a las manos en el entrenamiento.`,
      opciones: [op('Reunión a puerta cerrada', 'Se han dado la mano.', { moral: 8, moral2: 8 }), op('Que lo arreglen solos', 'Siguen sin hablarse.', { moral: -8, moral2: -8 }), op('Sancionar a los dos (+€200K)', 'Silencio incómodo.', { dinero: 200, moral: -12, moral2: -12 })] },
    mentor: { de: 'a', texto: c => `Veo a ${c.b} con mucho potencial. ¿Le ayudo con horas extra?`,
      opciones: [op('Adelante', '¡Se nota el progreso!', { mejora2: 1, energia: -20, energia2: -20 }), op('Mejor descansad', 'Como quiera.', { energia: 10, energia2: 10 })] },
    dieta: { de: 'Nutricionista', texto: () => 'Propongo un menú nuevo para toda la plantilla. Cuesta €350K.',
      opciones: [op('Contratarlo (€350K)', 'Todos con las pilas cargadas.', { dinero: -350, energiaTodos: 18 }), op('Que coman como siempre', 'Pizza el viernes, entonces.', { moralTodos: 4, energiaTodos: -5 })] },
    mascota: { de: 'Utillero', texto: () => 'Se ha colado un cachorro en el campo y los chicos quieren adoptarlo como mascota.',
      opciones: [op('¡Bienvenido!', 'La grada ya canta su nombre.', { aficion: 6, moralTodos: 6, dinero: -80 }), op('Buscadle un hogar', 'Un socio se lo ha quedado.', { aficion: 2 })] },
    insomnio: { de: 'a', texto: () => 'Llevo tres noches sin dormir, míster. No paro de pensar en el partido.',
      opciones: [op('Charla tranquila', 'Se ha desahogado.', { moral: 12, energia: 10 }), op('Entrena más', 'Cae rendido… demasiado.', { energia: -25, mejora: 1 })] },
    reto: { de: 'a', texto: c => `He apostado con ${c.b} quién mete antes. ¿Nos deja?`,
      opciones: [op('Que gane el mejor', 'Los dos entrenan como fieras.', { moral: 10, moral2: 10, energia: -10, energia2: -10 }), op('Aquí se juega en equipo', 'Lo entienden.', { moralTodos: 3 })] },
    renovacion: { de: 'a', texto: () => 'Me gustaría hablar de mi contrato. Creo que merezco una mejora.',
      opciones: [op('Subirle la prima (€500K)', 'Firmado y feliz.', { dinero: -500, moral: 25 }), op('Al final de temporada', 'Se lo apunta.', { moral: -5 }), op('Ni hablar', 'Sale dando un portazo.', { moral: -25 })] },
    documental: { de: 'Productora', texto: () => 'Queremos grabar un documental del vestuario.',
      opciones: [op('Adelante (+€700K)', 'Cámaras por todas partes.', { dinero: 700, aficion: 8, moralTodos: -6 }), op('No, aquí se trabaja', 'El vestuario lo agradece.', { moralTodos: 6 })] },
    apagon: { de: 'Jefe de estadio', texto: () => 'Se han fundido dos focos del estadio.',
      opciones: [op('Cambiarlos (€250K)', 'Luz para todos.', { dinero: -250 }), op('Entrenar a oscuras', 'Alguno ha chocado contra el poste.', { energiaTodos: -10 })] },
    abuela: { de: 'a', texto: () => 'Mi abuela viene a verme por primera vez. ¿Puedo regalarle una entrada de palco?',
      opciones: [op('Dos, y con merienda (€100K)', 'Lloró de emoción. Y yo.', { dinero: -100, moral: 20, aficion: 2 }), op('Una normal', 'Le ha encantado igual.', { moral: 8 })] },
    ojeadores: { de: 'Secretaría técnica', texto: c => `Hay ojeadores de Europa siguiendo a ${c.a}. ¿Lo hacemos público?`,
      opciones: [op('Que se sepa', 'Se crece… y la afición presume.', { moral: 10, aficion: 4 }), op('Ni una palabra', 'Sigue centrado.', { mejora: 1 })] },
    caravana: { de: 'Delegado', texto: () => 'El autobús se ha averiado camino del entrenamiento.',
      opciones: [op('Pagar taxis (€150K)', 'Llegan a tiempo.', { dinero: -150 }), op('¡Trotando!', 'Calentamiento épico.', { energiaTodos: -12, moralTodos: 6 })] },
    consejo: { de: 'La presidencia', texto: () => 'La junta quiere saber sus prioridades para lo que queda de temporada.',
      opciones: [op('Ganar títulos', 'Aprueban una partida extra.', { dinero: 600, aficion: 4 }), op('Formar jóvenes', 'Le envían material de scouting.', { sobres: 1 })] },

    clasico: { de: 'cap', texto: c => `Semana de Clásico, míster. El ${c.rival} viene a por nosotros. ¿Cómo lo preparamos?`,
      opciones: [op('A morder desde el inicio', '¡El vestuario arde!', { moralTodos: 8, energiaTodos: -8 }), op('Descanso y cabeza fría', 'Llegaremos frescos.', { energiaTodos: 18 }), op('Concentración en un hotel (€500K)', 'Nadie piensa en otra cosa.', { dinero: -500, moralTodos: 8, energiaTodos: 10 })] },
    clasicoGanado: { de: 'cap', texto: c => `¡Hemos ganado el Clásico al ${c.rival}! La ciudad no duerme.`,
      opciones: [op('¡Celebradlo!', 'Fiesta hasta el amanecer.', { moralTodos: 12, aficion: 6, energiaTodos: -10 }), op('Vender camisetas conmemorativas', 'Se agotan en una hora.', { dinero: 1200 })] },
    clasicoPerdido: { de: 'cap', texto: c => `Duele perder contra el ${c.rival}. La afición está que trina.`,
      opciones: [op('Dar la cara en rueda de prensa', 'La grada valora el gesto.', { aficion: 5 }), op('Entrenamiento extra', 'Nadie protesta. Hoy no.', { energiaTodos: -15, moralTodos: 6 })] },
    clasicoEmpate: { de: 'Periodista', texto: c => `Tablas ante el ${c.rival}. ¿Punto ganado o perdido?`,
      opciones: [op('Ganado', 'El equipo se lo cree.', { moralTodos: 5 }), op('Perdido: queríamos más', 'La afición aplaude la ambición.', { aficion: 5 })] },

    clausulas: { de: 'cap', texto: () => 'Ya llevamos 5 jornadas. Recuerde que en Liga puede pagar la cláusula de un jugador rival, aunque su club no quiera venderlo.',
      opciones: [op('Entendido', 'Cuando quiera, míster.')] },

    flechazo: { de: 'a', texto: c => `¡Míster! Ayer le dije a ${c.b} que me gusta. ¡Y quiere quedar conmigo!`,
      opciones: [op('¡Enhorabuena! A por todas', '¡Gracias! No se me olvidará.', { moral: 8 }), op('Sin distraerte en el campo', 'Prometido…', { moral: -3 })], luego: ['cita', 1] },
    cita: { de: 'a', texto: c => `¿Dónde llevo a ${c.b} en la primera cita?`,
      opciones: [op('A una pizzería', 'Pedimos la de piña. Hubo debate.', { moral: 3 }), op('A los puestos de la feria', '¡Ganamos un peluche!', { moral: 6 }), op('A entrenar juntos', 'No era muy romántico, pero sudamos.', { energia: -10, mejora: 1 })], luego: ['novios', 2] },
    novios: { de: 'a', texto: c => `Míster… ¡${c.b} y yo ya somos pareja!`,
      opciones: [op('¡Felicidades a los dos!', 'Ahora jugamos con un entendimiento especial.', { pareja: true, moral: 10 })], luego: ['regalo', 3] },
    regalo: { de: 'a', texto: c => `Es el cumpleaños de ${c.b} y no sé qué regalarle.`,
      opciones: [op('Una camiseta firmada por todos', '¡Se emocionó muchísimo!', { moral: 8 }), op('Una cesta de fruta (€100K)', 'Se la comió entera.', { dinero: -100, moral: 6 }), op('Cántale algo', 'Canto fatal, pero lloramos los dos.', { moral: 12 })], luego: ['boda', 4] },
    boda: { de: 'a', texto: c => `¡Nos casamos, míster! Queremos celebrarlo en el estadio. ¿Viene?`,
      opciones: [op('Pago yo el banquete (€500K)', '¡Fue el día más bonito! La afición no habla de otra cosa.', { dinero: -500, moral: 15, aficion: 10 }), op('Voy como invitado', 'Gracias por venir.', { moral: 6 })] },

    visita: { de: 'El de la gabardina', texto: () => 'No me conoce. Paso mucho por aquí. Este vestuario era un desastre… pero le veo algo en los ojos.',
      opciones: [op('Ya verá de lo que somos capaces', 'Asiente y se va sin decir su nombre.'), op('¿Y usted quién es?', 'Sonríe y desaparece por el túnel.')], luego: ['vuelve', 7] },
    vuelve: { de: 'El de la gabardina', texto: () => 'He vuelto. He visto los entrenamientos: algo está cambiando aquí dentro.',
      opciones: [op('Esto solo es el principio', 'Deja un sobre encima de la mesa antes de irse.', { sobres: 1 })], luego: ['leyenda', 8] },
    leyenda: { de: 'El de la gabardina', texto: () => 'Yo entrené a este club hace treinta años. Quiero que tenga esto: se lo ha ganado.',
      opciones: [op('Gracias, maestro', 'Le estrecha la mano. En el sobre hay dinero y ganas de volver a creer.', { dinero: 1500, sobres: 1, aficion: 8 })] },

    nota: { de: 'cap', texto: () => 'Problema serio, míster: he encontrado una nota con nuestras estrategias. Alguien se las pasa a un rival.',
      opciones: [op('Investígalo con discreción', 'Tendré los ojos abiertos.'), op('Encuéntralo como sea', 'No pararé. Aunque el vestuario se ha puesto tenso.', { moralTodos: -4 })], luego: ['chivato', 3] },
    chivato: { de: 'cap', texto: c => `Ya sé quién era: ${c.a}. Dice que necesitaba el dinero.`,
      opciones: [op('Perdonarle', 'No volverá a fallarle, míster.', { moral: 10 }), op('Multarle (+€300K)', 'Lo ha aceptado de mala gana.', { dinero: 300, moral: -20 }), op('Sentarle en el banquillo', 'Se queda fuera para el próximo partido.', { baja: 1 })] },

    adios: { de: 'a', texto: () => 'Llevo mucho tiempo sin jugar. Creo que me marcho del club, míster.',
      opciones: [op('Quédate: te pago una prima (€400K)', 'Vale… me quedo.', { dinero: -400, moral: 35 }), op('Te prometo minutos', 'Le tomo la palabra.', { moral: 15 }), op('Suerte', 'Recoge sus cosas y se va.', { marcha: true })] },
    oferta: { de: 'Secretaría técnica', texto: c => `${c.rival} ofrece ${c.cantidad >= 1000 ? '€' + (c.cantidad / 1000).toFixed(1).replace('.', ',') + 'M' : '€' + c.cantidad + 'K'} por ${c.a}. ¿Qué respondemos?`,
      opciones: [op('Aceptar', 'Traspaso cerrado.', { vender: true }), op('Rechazar', `Le ha gustado que cuente con él.`, { moral: 8 })] },
    anuncio: { de: 'Patrocinador', texto: c => `Queremos a ${c.a} en nuestro anuncio de zumos. Pagamos bien.`,
      opciones: [op('Aceptar (+€400K)', 'Rodaje largo, pero la caja lo agradece.', { dinero: 400, energia: -30 }), op('Mejor que descanse', 'Otra vez será.', { energia: 10 })] },
    peque: { de: 'Peña infantil', texto: () => '¿Puede venir el equipo a un entrenamiento abierto con los peques?',
      opciones: [op('Claro que sí', 'Mil autógrafos y muchas sonrisas.', { aficion: 8, moralTodos: 3 }), op('No hay tiempo', 'Lo entienden… más o menos.', { aficion: -5 })] }
  };

  const DOS = ['pelea', 'mentor', 'reto'];
  const UNO = ['anuncio', 'seleccion', 'viral', 'gripe', 'insomnio', 'renovacion', 'abuela', 'ojeadores'];
  const SUELTOS = UNO.concat(DOS, ['peque', 'prensa', 'lluvia', 'benefico', 'fichaje', 'dieta', 'mascota', 'documental', 'apagon', 'caravana', 'consejo']);
  const vivo = (e, id) => e.plantilla.find(b => b.id === id);
  const capitan = e => vivo(e, e.capitan) || e.plantilla.reduce((a, b) => b.media > a.media ? b : a);

  /* Datos para pintar la escena pendiente. Descarta las de jugadores que ya no están. */
  function actual(e) {
    while (e.escenas && e.escenas.length) {
      const x = e.escenas[0], def = ESCENAS[x.id];
      const faltan = x.ids.some(id => !vivo(e, id));
      if (def && !faltan) {
        const a = vivo(e, x.ids[0]), b = vivo(e, x.ids[1]), cap = capitan(e);
        const quien = def.de === 'a' ? a : def.de === 'b' ? b : def.de === 'cap' ? cap : null;
        const c = { a: a && a.nombre, b: b && b.nombre, rival: x.rival, cantidad: x.cantidad };
        return { quien, sujeto: a, oferta: x.id === 'oferta' ? x.cantidad : 0, nombre: quien ? quien.nombre : def.de, texto: def.texto(c), opciones: def.opciones.map(o => o.t) };
      }
      e.escenas.shift();
    }
    return null;
  }

  /* Aplica la opción elegida y devuelve la respuesta. */
  function resolver(m, e, i) {
    if (!actual(e)) return '';
    const x = e.escenas.shift(), def = ESCENAS[x.id], o = def.opciones[i] || def.opciones[0], fx = o.fx;
    const a = vivo(e, x.ids[0]);
    const acotar = v => Math.max(0, Math.min(100, v));
    if (fx.dinero) e.dinero = Math.max(0, e.dinero + fx.dinero);
    if (fx.aficion) e.aficion = acotar(e.aficion + fx.aficion);
    if (fx.sobres) e.sobres += fx.sobres;
    if (fx.prisma) e.prismas = (e.prismas || 0) + fx.prisma;
    if (fx.moralTodos) e.plantilla.forEach(b => { b.moral = acotar(b.moral + fx.moralTodos); });
    if (fx.energiaTodos) e.plantilla.forEach(b => { b.energia = acotar(b.energia + fx.energiaTodos); });
    if (a) {
      if (fx.moral) a.moral = acotar(a.moral + fx.moral);
      if (fx.energia) a.energia = acotar(a.energia + fx.energia);
      if (fx.mejora) a.media = Math.min(125, a.media + fx.mejora);
      if (fx.baja && !a.baja && disponibles(e) > 11) a.baja = { motivo: 'castigo', n: fx.baja };
      const b2 = vivo(e, x.ids[1]);
      if (b2) {
        if (fx.moral2) b2.moral = acotar(b2.moral + fx.moral2);
        if (fx.energia2) b2.energia = acotar(b2.energia + fx.energia2);
        if (fx.mejora2) b2.media = Math.min(125, b2.media + fx.mejora2);
      }
      if (fx.pareja) (e.parejas = e.parejas || []).push(x.ids.slice(0, 2));
      if ((fx.marcha || fx.vender) && !a.cedido && (disponibles(e) > 11 || a.baja && e.plantilla.length > 11)) {
        if (fx.vender) e.dinero += x.cantidad;
        e.plantilla.splice(e.plantilla.indexOf(a), 1);
        e.titulares = e.titulares.map(id => id === a.id ? null : id);
      }
    }
    if (def.luego) e.agenda.push({ id: def.luego[0], ids: x.ids, jornada: m.reloj + def.luego[1] + (m.reloj * 7 + (e.id || 0) * 5) % 6 });
    return o.respuesta;
  }

  /* Después de cada jornada: lo programado, algo al azar, lesiones y sanciones. */
  /* En qué partido le llega a cada club cada suceso fijo: a cada uno en uno distinto. */
  const FIJOS = { flechazo: [2, 2, 12], visita: [3, 2, 16], clausulas: [5, 4, 18], nota: [9, 6, 22] };   // antes salía en, desde, hasta
  function planDe(m, e, azar) {
    if (e.plan) return e.plan;
    const hechos = e.partidos - 1;
    e.plan = {};
    Object.entries(FIJOS).forEach(([id, [antes, de, hasta]]) => {
      if (hechos >= antes) return;                          // ya le salió
      const ocupados = m.equipos.filter(q => q !== e && q.humano && q.plan).map(q => q.plan[id]);
      let libres = [];
      for (let k = Math.max(de, hechos + 1); k <= hasta + hechos; k++) libres.push(k);
      const sinRepetir = libres.filter(k => !ocupados.includes(k));
      if (sinRepetir.length) libres = sinRepetir;
      e.plan[id] = libres[Math.floor(azar() * Math.min(libres.length, hasta - de + 1))];
    });
    return e.plan;
  }

  function trasPartido(m, e, dif, azar, valor) {
    e.agenda = e.agenda || []; e.escenas = e.escenas || []; e.partidos = (e.partidos || 0) + 1;
    const elige = l => l[Math.floor(azar() * l.length)];
    const poner = (id, ids, extra) => e.escenas.push(Object.assign({ id, ids: ids || [] }, extra));
    e.agenda = e.agenda.filter(p => { if (p.jornada > m.reloj) return true; poner(p.id, p.ids); return false; });
    if (dif > 0 && !e.debutado) { e.debutado = true; poner('debut'); }
    const plan = planDe(m, e, azar);
    const toca = id => plan[id] === e.partidos;
    if (toca('flechazo')) poner('flechazo', e.plantilla.slice().sort(() => azar() - 0.5).slice(0, 2).map(b => b.id));
    if (toca('visita')) poner('visita');
    if (toca('clausulas')) poner('clausulas');
    if (toca('nota')) poner('nota', [elige(e.plantilla.filter(b => b.id !== capitan(e).id)).id]);
    // Un suceso cualquiera que no haya salido hace poco.
    const suelto = () => {
      e.vistas = e.vistas || [];
      const libres = SUELTOS.filter(x => !e.vistas.includes(x) && !e.escenas.some(y => y.id === x));
      // Lo que ya le ha tocado a otro club esta jornada, mejor no.
      if (!m.sucedidos || m.sucedidos.cuando !== m.reloj) m.sucedidos = { cuando: m.reloj, ids: [] };
      const nuevos = libres.filter(x => !m.sucedidos.ids.includes(x));
      const id = elige(nuevos.length ? nuevos : libres);
      if (e.humano) m.sucedidos.ids.push(id);
      e.vistas = e.vistas.concat(id).slice(-14);
      const n = DOS.includes(id) ? 2 : UNO.includes(id) ? 1 : 0;
      poner(id, e.plantilla.slice().sort(() => azar() - 0.5).slice(0, n).map(b => b.id));
    };
    const banquillo = e.plantilla.filter(b => !e.titulares.includes(b.id));
    const triste = banquillo.filter(b => b.moral < 35 && !b.cedido);
    if (e.escenas.length === 0) {
      if (triste.length && e.plantilla.length > 11 && azar() < 0.4) poner('adios', [elige(triste).id]);
      else if (e.plantilla.length > 12 && azar() < 0.15) {
        const b = elige(e.plantilla.filter(x => !x.cedido)), rival = elige(m.equipos.filter(x => !x.humano && !x.extranjero));
        if (rival) poner('oferta', [b.id], { rival: rival.nombre, cantidad: Math.round(valor(b) * (0.8 + azar() * 0.6)) });
      } else if (azar() < 0.65) suelto();
      if (azar() < 0.25) suelto();
    }
    // Cada partido del club descuenta uno a sus bajas, también a las de los guardados en el cofre.
    // Las nuevas se apuntan después (en el relato), así que el primero que se pierde ya cuenta.
    e.plantilla.concat(e.cofre || []).forEach(b => { if (b.baja && --b.baja.n <= 0) delete b.baja; });
  }

  /* Encola una escena fuera del guion normal. */
  const avisar = (e, id, extra) => { (e.escenas = e.escenas || []).push(Object.assign({ id, ids: [] }, extra)); e.agenda = e.agenda || []; };

  const disponibles = e => e.plantilla.filter(b => !b.baja).length;

  /* Minuto a minuto y estadísticas de un partido, coherentes con sus goles. */
  function relato(m, r, equipos, azar) {
    const tarjetas = [];
    const elige = l => l[Math.floor(azar() * l.length)];
    const lineas = r.cronica.map(g => ({ min: g.minuto, tipo: 'GOL', texto: `¡Gol de ${g.autor}!${g.nAsist ? ' Asistencia de ' + g.nAsist + '.' : ''} (${equipos[g.equipo === r.local ? 0 : 1].nombre})` }));
    const st = { tiros: [r.goles[0], r.goles[1]], puerta: [r.goles[0], r.goles[1]], corners: [0, 0], faltas: [0, 0], amarillas: [0, 0], rojas: [0, 0] };
    const jugador = l => { const t = equipos[l].plantilla.filter(b => equipos[l].titulares.includes(b.id)); return elige(t.length ? t : equipos[l].plantilla); };
    const n = 11 + Math.floor(azar() * 7);
    for (let k = 0; k < n; k++) {
      const min = 2 + Math.floor(azar() * 87), l = azar() < 0.5 ? 0 : 1, o = 1 - l, a = jugador(l), d = jugador(o), que = azar();
      const pon = (tipo, texto) => lineas.push({ min, tipo, texto });
      if (que < 0.22) { st.tiros[l]++; st.puerta[l]++; pon('PARADA', `¡Paradón ante el disparo de ${a.nombre}!`); }
      else if (que < 0.34) { st.tiros[l]++; pon('FUERA', `${a.nombre} la manda rozando el poste.`); }
      else if (que < 0.52) { st.corners[l]++; pon('CÓRNER', `Córner para ${equipos[l].nombre}. Lo saca ${a.nombre}.`); }
      else if (que < 0.75) pon('DUELO', elige([`${a.nombre} se marcha de ${d.nombre}.`, `${d.nombre} le roba la cartera a ${a.nombre}.`]));
      else if (que < 0.9) { st.faltas[o]++; pon('FALTA', `Falta de ${d.nombre} sobre ${a.nombre}.`); }
      else if (que < 0.985) { st.faltas[o]++; st.amarillas[o]++; tarjetas.push({ id: d.id }); pon('AMARILLA', `Tarjeta amarilla para ${d.nombre}.`); }
      else if (d.objeto !== 'tarjetaroja' && disponibles(equipos[o]) > 11 && !st.rojas[o]) { st.faltas[o]++; st.rojas[o]++; d.baja = { motivo: 'sanción', n: 1 }; tarjetas.push({ id: d.id, roja: true }); pon('ROJA', `¡Roja directa a ${d.nombre}! Se pierde el próximo partido.`); }
    }
    // Cada titular puede lesionarse: más si llega cansado o es veterano. Como mucho una por equipo y partido.
    equipos.forEach(e => {
      for (const b of e.plantilla.filter(x => e.titulares.includes(x.id))) {
        if (disponibles(e) <= 11) return;
        if (b.baja || b.objeto === 'espinilleras') continue;
        if (azar() >= 0.015 * (b.energia < 30 ? 3 : b.energia < 55 ? 1.8 : 1) * (b.edad >= 32 ? 1.6 : 1)) continue;
        b.baja = { motivo: 'lesión', n: 1 + Math.floor(azar() * (b.edad >= 32 ? 5 : 4)) };
        const texto = `${b.nombre} se retira lesionado. Baja de ${b.baja.n} jornada(s).`;
        lineas.push({ min: 10 + Math.floor(azar() * 75), tipo: 'LESIÓN', texto });
        if (e.humano) (e.avisos = e.avisos || []).push('🚑 ' + texto);
        if (e.humano && e.correo) e.correo.unshift({ de: 'El médico', asunto: 'Lesión de ' + b.nombre, texto: texto + ' Puedes curarlo antes con las medicinas de la tienda o dejar que descanse.', leido: false });
        return;
      }
    });
    const posesion = Math.round(50 + (azar() - 0.5) * 24);
    lineas.sort((a, b) => a.min - b.min);
    lineas.push({ min: 90, tipo: 'FINAL', texto: `¡Final del partido! ${r.goles[0]} - ${r.goles[1]}.` });
    return { lineas, tarjetas, stats: Object.assign({ posesion: [posesion, 100 - posesion] }, st) };
  }

  const api = { ESCENAS, avisar, actual, resolver, trasPartido, relato };
  if (typeof module !== 'undefined') module.exports = api; else root.Historias = api;
})(this);

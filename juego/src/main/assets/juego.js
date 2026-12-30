/* Partido jugable en tiempo real. Solo reglas (sin pantalla) para poder probarlo con Node.
   El equipo del usuario es el lado 0 y siempre ataca hacia arriba. */
(function (root) {
  'use strict';
  const M = typeof module !== 'undefined' ? require('./engine.js') : root.Motor;
  const W = 240, H = 380, DURACION = 210;          // segundos de juego (sin pausas) para los 90 minutos

  // Choques: cada acción gana a una y pierde con otra.
  const ATAQUE = { potencia: 'Potencia', quiebro: 'Quiebro', sprint: 'Sprint' };
  const DEFENSA = { carga: 'Carga', anticipo: 'Anticipo', aguantar: 'Aguantar' };
  const GANA = { potencia: 'anticipo', quiebro: 'carga', sprint: 'aguantar' };     // ataque -> defensa a la que gana
  const PIERDE = { potencia: 'aguantar', quiebro: 'anticipo', sprint: 'carga' };
  const TECNICAS = {
    fuego:  { tiro: 'Volea Volcán',     regate: 'Paso de Brasa',   bloqueo: 'Muro de Ascuas',  parada: 'Puño Ardiente' },
    hoja:   { tiro: 'Látigo Verde',     regate: 'Finta de Liana',  bloqueo: 'Raíces',          parada: 'Red de Hiedra' },
    agua:   { tiro: 'Cañón de Ola',     regate: 'Deslizada',       bloqueo: 'Marea Alta',      parada: 'Burbuja' },
    rayo:   { tiro: 'Chispazo',         regate: 'Regate Relámpago', bloqueo: 'Calambre',       parada: 'Guante Imán' },
    viento: { tiro: 'Tiro Ciclón',      regate: 'Remolino',        bloqueo: 'Ráfaga',          parada: 'Manos de Brisa' },
    roca:   { tiro: 'Meteorito',        regate: 'Avalancha',       bloqueo: 'Muralla',         parada: 'Fortaleza' },
    hielo: { tiro: 'Lanza de Escarcha', regate: 'Patinada', bloqueo: 'Glaciar', parada: 'Cerrojo Helado' },
    tierra: { tiro: 'Terremoto', regate: 'Túnel', bloqueo: 'Zanja', parada: 'Arenas Movedizas' },
    metal: { tiro: 'Martillazo', regate: 'Filo de Acero', bloqueo: 'Blindaje', parada: 'Imán Total' },
    veneno: { tiro: 'Dardo Tóxico', regate: 'Niebla Morada', bloqueo: 'Charco Pegajoso', parada: 'Saco Viscoso' },
    insecto: { tiro: 'Aguijón', regate: 'Enjambre', bloqueo: 'Telaraña', parada: 'Capullo' },
    fuerza: { tiro: 'Cañonazo', regate: 'Carga de Toro', bloqueo: 'Llave', parada: 'Puño de Hierro' },
    mente: { tiro: 'Tiro Curvo', regate: 'Espejismo', bloqueo: 'Lectura Mental', parada: 'Telequinesis' },
    espectro: { tiro: 'Balón Fantasma', regate: 'Atravesar', bloqueo: 'Aparición', parada: 'Manos Invisibles' },
    sombra: { tiro: 'Eclipse', regate: 'Paso en Sombra', bloqueo: 'Apagón', parada: 'Agujero Negro' },
    dragon: { tiro: 'Rugido Dragón', regate: 'Vuelo Rasante', bloqueo: 'Cola Látigo', parada: 'Garra Suprema' },
    luz: { tiro: 'Destello', regate: 'Reflejo', bloqueo: 'Prisma', parada: 'Aura' },
    sonido: { tiro: 'Trallazo', regate: 'Amago', bloqueo: 'Barrera', parada: 'Manoplas' }
  };
  const COSTE = { tiro: 34, regate: 22, bloqueo: 22, parada: 28 };
  const PODERES = {
    mega: { nombre: 'Megaforma', efecto: '+20 % ataque y defensa y más rápido' },
    gigante: { nombre: 'Gigante', efecto: '+40 % ataque y defensa, algo más lento' },
    cristal: { nombre: 'Cristalización', efecto: 'Energía llena y técnicas un 30 % más fuertes' }
  };

  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const acotar = (v, a, b) => Math.max(a, Math.min(b, v));
  const porteria = lado => ({ x: W / 2, y: lado ? H - 4 : 4 });   // la que ATACA ese lado
  const contra = (a, b) => M.TIPOS[a].gana.includes(b) ? 1.45 : M.TIPOS[a].nulo.includes(b) ? 0.45 : M.TIPOS[a].poco.includes(b) ? 0.72 : 1;
  // Contra un rival de dos tipos cuentan los dos.
  const eficacia = (a, rival) => M.tiposDe(rival).reduce((n, t) => n * contra(a, t), 1);

  function crear(mundo, miId, rivalId, azar, auto) {
    azar = azar || Math.random;
    const elegirDe = lista => lista[Math.floor(azar() * lista.length)];
    const jugadores = [];
    const capitanes = [];

    const extra = [miId, rivalId].map(id => M.extraQuimica(mundo.equipos[id]));
    function ficha(p, b) {
      const ganas = 0.93 + b.moral / 1000;       // contento rinde algo más; enfadado, menos
      const [atq, def, vel, reg] = M.atributos(b, p.puesto, p.et).map((x, i) => i !== 2 ? x * ganas + extra[p.lado] : x);
      Object.assign(p, { bicho: b, atq, def, reg, velB: vel, vel: 10 + vel * 0.14, pe: 100, fis: b.energia, mega: false, gigante: false, cristal: false,
        favAtq: elegirDe(Object.keys(ATAQUE)), favDef: elegirDe(Object.keys(DEFENSA)) });
      if (M.megaDe(b)) potenciar(p, 'mega');     // la megaevolución se activa sola
      return p;
    }
    [mundo.equipos[miId], mundo.equipos[rivalId]].forEach((e, lado) => {
      const hs = M.huecos(e);
      const onceE = M.once(e).map(x => x.b);
      capitanes[lado] = (onceE.find(b => b.id === e.capitan) || onceE.reduce((a, b) => b.media > a.media ? b : a)).id;
      M.once(e).forEach(x => {
        const px = hs[x.hueco].x / 100 * W, py = hs[x.hueco].y / 100 * H;
        // En el saque cada equipo está en su campo.
        const casa = lado ? { x: W - px, y: H - py } : { x: px, y: py };
        jugadores.push(ficha({ n: jugadores.length, lado, por: x.puesto === 'POR', puesto: x.puesto, et: x.et, casa, x: 0, y: 0,
          ruta: null, parado: 0, inmune: 0, presiona: null }, x.b));
      });
    });

    const s = { jugadores, balon: { x: W / 2, y: H / 2 }, dueno: null, vuelo: null, tiempo: 0, goles: [0, 0], cronica: [],
      estado: 'saque', panel: null, barra: null, texto: '', espera: 0, pensar: 1, libreDuelo: 1, rugido: [0, 0],
      cambios: 3, parte: 1, ladoSaque: 0, poderes: { mega: 1, gigante: 1, cristal: 1 } };

    const minuto = () => Math.min(90, Math.floor(s.tiempo / DURACION * 90));
    const del = lado => jugadores.filter(p => p.lado === lado);
    const cercanos = (punto, lado, n) => del(lado).filter(p => !p.por && !p.parado).sort((a, b) => dist(a, punto) - dist(b, punto)).slice(0, n);
    const manda = lado => lado === 0 && !auto;       // ¿lo decide la persona?
    const rugir = (lado, n) => { s.rugido[lado] = Math.min(100, s.rugido[lado] + n); };
    const decir = (t, seg) => { s.texto = t; s.espera = seg || 1.4; };
    const tieneFirma = p => p.bicho.id === capitanes[p.lado] && s.rugido[p.lado] >= 100;

    /* Opciones de técnica de un jugador en una situación. */
    function tecnicas(p, clase) {
      const res = [];
      const o = M.objetoDe(p.bicho), coste = Math.round(COSTE[clase] * (o.coste || 1));
      // Una técnica por cada tipo que tenga.
      if (p.pe >= coste) M.tiposDe(p.bicho).forEach((tipo, i) => res.push({ id: i ? 'tec2' : 'tec', nombre: TECNICAS[tipo][clase], coste, tipo,
        fuerza: (p.cristal ? 1.75 : 1.35) * (!o.tipo || o.tipo === tipo ? o.fuerza || 1 : 1) }));
      // Tiro en dúo: con un compañero cercano con química, más fuerte y pagando los dos.
      const socio = clase === 'tiro' && p.pe >= coste && del(p.lado).find(q => q !== p && !q.por && !q.parado && q.pe >= coste && dist(p, q) < 60 && M.seEntienden(mundo.equipos[p.lado ? rivalId : miId], p.bicho, q.bicho));
      if (socio) res.push({ id: 'duo', nombre: 'Dúo con ' + socio.bicho.nombre, coste, socio, tipo: p.bicho.tipo, fuerza: (p.cristal ? 2.1 : 1.65) * (o.fuerza || 1) });
      if (tieneFirma(p)) res.push({ id: 'firma', nombre: '★ ' + TECNICAS[p.bicho.tipo][clase] + ' de capitán', coste: 0, tipo: p.bicho.tipo, fuerza: 1.9 });
      return res;
    }
    function gastar(p, t) {
      if (t.id === 'firma') { s.rugido[p.lado] = 0; return; }
      p.pe -= t.coste;
      if (t.socio) t.socio.pe -= t.coste;
    }

    function coger(p) {
      // De quién viene el balón: si es de un compañero, es el posible asistente.
      if (s.ultimo !== p) { s.pasador = s.ultimo && s.ultimo.lado === p.lado ? s.ultimo : null; s.ultimo = p; }
      s.dueno = p; s.vuelo = null; p.ruta = null; s.balon.x = p.x; s.balon.y = p.y;
      s.pensar = p.por && manda(p.lado) ? 3 : 0.6 + azar() * 0.7;
      s.libreDuelo = Math.max(s.libreDuelo, 0.5);
      jugadores.forEach(q => { if (q.presiona && q.presiona !== p) q.presiona = null; });
    }

    /* Saque de centro: nadie se mueve hasta el primer pase. */
    function saque(lado) {
      jugadores.forEach(p => {
        p.x = p.casa.x; p.y = p.lado ? Math.min(p.casa.y * 0.62 + 4, H / 2 - 14) : Math.max(H / 2 + (p.casa.y - 0) * 0.5 - 4, H / 2 + 14);
        if (p.por) p.y = p.casa.y;
        p.ruta = null; p.parado = 0; p.presiona = null; p.inmune = 0;
      });
      const d = del(lado).filter(p => !p.por).sort((a, b) => (b.puesto === 'DEL') - (a.puesto === 'DEL'))[0];
      d.x = W / 2; d.y = H / 2;
      s.vuelo = null; s.panel = null; s.barra = null; s.ladoSaque = lado;
      s.ultimo = s.pasador = null;
      coger(d);
      s.estado = 'saque'; s.pensar = 1.2;
    }

    function pasar(destino, alto, receptor) {
      const p = s.dueno;
      if (!p || (s.estado !== 'juego' && s.estado !== 'saque')) return false;
      const fin = { x: acotar(destino.x, 6, W - 6), y: acotar(destino.y, 6, H - 6) };
      s.vuelo = { tipo: 'pase', origen: { x: p.x, y: p.y }, fin, alto: !!alto, receptor, lado: p.lado, de: p, v: alto ? 85 : 125,
        impulso: alto ? 0.35 : 0, largo: Math.max(1, dist(p, fin)), probados: new Set() };
      s.dueno = null; s.estado = 'juego';
      return true;
    }

    const distanciaTiro = p => dist(p, porteria(p.lado));

    /* ---- barra de puntería ---- */
    function abrirBarra(titulo, vel, seguir) {
      s.estado = 'barra';
      s.barra = { titulo, pos: 0, dir: 1, v: vel, seguir };
    }
    function detenerBarra() {
      if (s.estado !== 'barra') return;
      const b = s.barra;
      s.barra = null; s.estado = 'juego';
      b.seguir(1 - Math.abs(b.pos - 0.5) * 2);
    }
    function preguntar(panel) { s.estado = 'decision'; s.panel = panel; }
    function elegir(id) {
      if (s.estado !== 'decision') return false;
      const p = s.panel;
      if (!p.opciones.some(o => o.id === id)) return false;
      s.panel = null; s.estado = 'juego';
      p.seguir(id);
      return true;
    }

    /* ---- tiro ---- */
    function lanzar(p, q, t) {
      const meta = porteria(p.lado);
      let fuerza = p.atq * (0.72 + 0.55 * q) * (1 - distanciaTiro(p) / 620);
      if (t) { fuerza *= t.fuerza; gastar(p, t); }
      const fuera = q < 0.15;
      const x = meta.x + (fuera ? (azar() < 0.5 ? -46 : 46) : (azar() - 0.5) * 40);
      s.vuelo = { tipo: 'tiro', origen: { x: p.x, y: p.y }, fin: { x, y: meta.y }, v: 175, largo: 1, lado: p.lado, de: p,
        fuerza, tecnica: t || null, fuera, bloqueado: false, parado: false };
      s.dueno = null; s.estado = 'juego'; s.panel = null;
      decir(t ? `¡${p.bicho.nombre}: ${t.nombre}!` : `¡Tira ${p.bicho.nombre}!`, 1.2);
    }

    function disparar() {
      const p = s.dueno;
      if (s.estado !== 'juego' || !p || p.lado !== 0 || distanciaTiro(p) > 160) return false;
      const tirar = id => {
        const t = tecnicas(p, 'tiro').find(o => o.id === id);
        abrirBarra('¡Golpea en el momento justo!', 1 + distanciaTiro(p) / 170, q => lanzar(p, q, t));
      };
      const lista = tecnicas(p, 'tiro');
      if (!lista.length) { tirar('normal'); return true; }
      preguntar({ clase: 'tiro', titulo: '¡A PUERTA!', mio: p, rival: del(1).find(x => x.por),
        opciones: [{ id: 'normal', nombre: 'Tiro normal' }, ...lista], seguir: tirar });
      return true;
    }

    /* Un defensa se cruza con el tiro. */
    function bloquear(v, d) {
      v.bloqueado = true;
      const resolver = (id) => {
        const t = tecnicas(d, 'bloqueo').find(o => o.id === id);
        if (id === 'dejar') { decir('Se la deja al portero', 0.8); return; }
        let muro = d.def * 0.62;
        if (t) { muro *= t.fuerza * eficacia(t.tipo, v.de.bicho); gastar(d, t); }
        if (muro * (0.7 + azar() * 0.6) > v.fuerza * 0.75) {
          rugir(d.lado, 22); decir(`¡Bloqueo de ${d.bicho.nombre}!`);
          s.vuelo = null;
          s.balon.x = acotar(d.x + (azar() - 0.5) * 60, 8, W - 8); s.balon.y = acotar(d.y + (azar() - 0.5) * 50, 8, H - 8);
          d.parado = 0.8;
        } else { v.fuerza -= muro * 0.45; decir(`${d.bicho.nombre} lo frena`, 0.8); }
      };
      const opciones = [{ id: 'cuerpo', nombre: 'Meter el cuerpo' }, { id: 'dejar', nombre: 'Dejar al portero' }, ...tecnicas(d, 'bloqueo')];
      if (manda(d.lado)) preguntar({ clase: 'bloqueo', titulo: 'BLOQUEO', mio: d, rival: v.de,
        pista: `El tiro lleva ${Math.round(v.fuerza)} de potencia. Si no lo paras, al menos lo frenas.`, opciones, seguir: resolver });
      else resolver(azar() < 0.75 ? (opciones.length > 2 && azar() < 0.4 ? opciones[2].id : 'cuerpo') : 'dejar');
    }

    function parar(v, por) {
      v.parado = true;
      const resolver = (id, q) => {
        const t = tecnicas(por, 'parada').find(o => o.id === id);
        let mano = por.def * (0.78 + 0.5 * q) * 1.2 + 6;
        if (id === 'despejar') mano *= 1.18;
        if (t) { mano *= t.fuerza * eficacia(t.tipo, v.de.bicho); gastar(por, t); }
        const probGol = acotar(1 / (1 + Math.exp((mano - v.fuerza) / 9)), 0.04, 0.92);
        if (azar() < probGol) { v.gol = true; return; }
        rugir(por.lado, 28);
        if (id === 'despejar') {
          decir('¡Despeja ' + por.bicho.nombre + '!');
          s.vuelo = null;
          s.balon.x = acotar(por.x + (azar() - 0.5) * 150, 10, W - 10); s.balon.y = por.lado ? 45 + azar() * 40 : H - 45 - azar() * 40;
          s.libreDuelo = 0.8;
        } else {
          decir('¡Paradón de ' + por.bicho.nombre + '!');
          por.x = acotar(s.balon.x, W / 2 - 30, W / 2 + 30); por.y = por.casa.y; coger(por);
        }
      };
      const opciones = [{ id: 'blocar', nombre: 'Blocar' }, { id: 'despejar', nombre: 'Despejar' }, ...tecnicas(por, 'parada')];
      if (manda(por.lado)) preguntar({ clase: 'parada', titulo: '¡PARA!', mio: por, rival: v.de,
        pista: `Llega con ${Math.round(v.fuerza)} de potencia.`, opciones,
        seguir: id => abrirBarra('¡Lánzate en el momento justo!', 1.25, q => resolver(id, q)) });
      else resolver(opciones.length > 2 && azar() < 0.4 ? opciones[2].id : azar() < 0.7 ? 'blocar' : 'despejar', 0.35 + azar() * 0.6);
    }

    /* ---- choques ---- */
    function empezarDuelo(a, d) {
      const apoyo = (p, otro) => cercanos(p, p.lado, 4).filter(q => q !== p && q !== otro && dist(q, p) < 24).slice(0, 2);
      const conA = apoyo(a, d), conD = apoyo(d, a);
      const mio = manda(a.lado) ? a : manda(d.lado) ? d : null;
      const resolver = id => resolverDuelo(a, d, conA, conD, mio, id);
      if (!mio) return resolver(null);
      const rival = mio === a ? d : a;
      const base = mio === a ? ATAQUE : DEFENSA;
      preguntar({ clase: mio === a ? 'ataque' : 'defensa',
        titulo: conA.length || conD.length ? `${1 + (mio === a ? conA : conD).length} VS ${1 + (mio === a ? conD : conA).length}` : 'VS',
        mio, rival, contigo: mio === a ? conA : conD,
        favorita: mio === a ? rival.favDef : rival.favAtq,
        pista: `${rival.bicho.nombre} suele usar ${mio === a ? DEFENSA[rival.favDef] : ATAQUE[rival.favAtq]}.`,
        opciones: [...Object.entries(base).map(([k, nombre]) => ({ id: k, nombre })), ...tecnicas(mio, mio === a ? 'regate' : 'bloqueo')],
        seguir: resolver });
    }

    function resolverDuelo(a, d, conA, conD, mio, id) {
      const jugada = (p, clase, favorita, lista) => {
        if (mio === p) return tecnicas(p, clase).find(o => o.id === id) || { id };
        const t = tecnicas(p, clase);
        if (t.length && azar() < 0.3) return t[t.length - 1];
        return { id: azar() < 0.55 ? favorita : elegirDe(Object.keys(lista)) };
      };
      const atq = jugada(a, 'regate', a.favAtq, ATAQUE), def = jugada(d, 'bloqueo', d.favDef, DEFENSA);
      // Como en la referencia: quien regatea tira de regate y velocidad; quien defiende, de defensa y velocidad.
      let fa = (a.reg * 0.6 + a.velB * 0.4) * (1 + 0.22 * conA.length), fd = (d.def * 0.6 + d.velB * 0.4) * (1 + 0.22 * conD.length);
      if (atq.fuerza) { fa *= atq.fuerza * eficacia(atq.tipo, d.bicho); gastar(a, atq); }
      if (def.fuerza) { fd *= def.fuerza * eficacia(def.tipo, a.bicho); gastar(d, def); }
      if (GANA[atq.id] === def.id) fa *= 1.7;
      if (PIERDE[atq.id] === def.id) fd *= 1.7;
      const gana = azar() < Math.pow(fa, 4) / (Math.pow(fa, 4) + Math.pow(fd, 4)) ? a : d;
      const pierde = gana === a ? d : a;
      pierde.parado = 2.4; pierde.ruta = null; pierde.presiona = null;
      (gana === a ? conD : conA).forEach(q => { q.parado = 0.9; });
      gana.inmune = 3.2; rugir(gana.lado, 18);
      if (gana === d) coger(d);
      s.libreDuelo = 2.6; s.estado = 'juego';
      decir(gana === a ? `${a.bicho.nombre} se va de ${d.bicho.nombre}.` : `${d.bicho.nombre} se la roba a ${a.bicho.nombre}.`, 1.8);
      s.ultimoDuelo = { atq: atq.id, def: def.id, gana };
    }

    /* ---- órdenes ---- */
    const correr = (p, ruta) => { if (p.lado === 0) { p.ruta = ruta.slice(); p.presiona = null; } };
    const presionar = rival => cercanos(rival, 0, 2).forEach(p => { p.presiona = rival; p.ruta = null; });

    function cambiar(n, idBicho) {
      const p = jugadores[n], b = mundo.equipos[miId].plantilla.find(x => x.id === idBicho);
      if (!p || p.lado || !b || s.cambios < 1 || jugadores.some(q => !q.lado && q.bicho.id === idBicho)) return false;
      ficha(p, b); s.cambios--;
      decir(`Entra ${b.nombre}`);
      return true;
    }

    /* Poderes especiales: uno de cada por partido. */
    function potenciar(p, poder) {
      if (poder === 'mega') {
        const forma = M.megaDe(p.bicho);          // cambia solo en este partido: la plantilla no se toca
        p.mega = true;
        if (forma) p.bicho = Object.assign({}, p.bicho, { nombre: forma.nombre, tipo: forma.tipo, tipo2: forma.tipo2, imgMega: forma.img }, forma.valor ? { media: forma.valor } : {});
        if (forma && forma.valor) {
          const [atq, def, vel, reg] = M.atributos(p.bicho, p.puesto, p.et);
          p.atq = atq + extra[p.lado]; p.def = def + extra[p.lado]; p.reg = reg + extra[p.lado]; p.velB = vel; p.vel = 10 + vel * 0.14;
        } else { p.atq *= 1.2; p.def *= 1.2; p.reg *= 1.2; p.velB *= 1.12; p.vel *= 1.12; }
      }
      else if (poder === 'gigante') { p.atq *= 1.4; p.def *= 1.4; p.reg *= 1.4; p.vel *= 0.92; p.gigante = true; }
      else { p.pe = 100; p.cristal = true; }
    }
    /* Si hay megaevoluciones definidas, solo las criaturas que la tienen pueden usarla. */
    const puede = (p, cual) => !p.mega && !p.gigante && !p.cristal && (cual !== 'mega' || !M.hayMegas() || !!M.megaDe(p.bicho));
    function poder(n, cual) {
      const p = jugadores[n];
      if (!p || p.lado || !s.poderes[cual] || !puede(p, cual)) return false;
      s.poderes[cual]--;
      const antes = p.bicho.nombre;
      potenciar(p, cual);
      decir(cual === 'mega' && p.bicho.nombre !== antes ? `¡${antes} megaevoluciona en ${p.bicho.nombre}!` : `¡${PODERES[cual].nombre}! ${p.bicho.nombre}`, 1.8);
      return true;
    }

    function mover(p, x, y, dt, factor) {
      const cansancio = 0.72 + p.fis / 360;
      const d = Math.hypot(x - p.x, y - p.y), paso = p.vel * cansancio * (factor || 1) * dt;
      if (d <= paso) { p.x = x; p.y = y; return true; }
      p.x += (x - p.x) / d * paso; p.y += (y - p.y) / d * paso;
      return false;
    }

    function pensarRival(p) {
      const meta = porteria(p.lado), rivales = del(1 - p.lado);
      const agobio = rivales.some(q => !q.parado && dist(p, q) < 26);
      if (!p.por && distanciaTiro(p) < 78 && azar() < 0.5) {
        const t = tecnicas(p, 'tiro');
        return lanzar(p, 0.25 + azar() * 0.7, t.length && azar() < 0.45 ? t[t.length - 1] : null);
      }
      if (p.por || agobio || azar() < 0.4) {
        const libre = q => Math.min(...rivales.map(r => dist(q, r)));
        const nota = q => (dist(p, meta) - dist(q, meta)) * 0.55 + libre(q) - dist(p, q) * 0.16 + azar() * 30;
        const q = del(p.lado).filter(x => x !== p && !x.por).sort((a, b) => nota(b) - nota(a))[0];
        if (q) pasar({ x: q.x, y: q.y + (p.lado ? 10 : -10) }, dist(p, q) > 110, q);
      }
      s.pensar = 0.6 + azar() * 0.9;
    }

    function actualizar(dt) {
      if (s.estado === 'fin' || s.estado === 'decision' || s.estado === 'descanso') return;
      if (s.estado === 'barra') {
        const b = s.barra;
        b.pos += b.dir * b.v * dt;
        if (b.pos > 1) { b.pos = 1; b.dir = -1; }
        if (b.pos < 0) { b.pos = 0; b.dir = 1; }
        return;
      }
      if (s.espera > 0) { s.espera -= dt; if (s.espera <= 0) s.texto = ''; }
      if (s.estado === 'gol') {
        if (s.espera <= 0) saque(s.saca);
        return;
      }
      if (s.estado === 'saque') {                       // todos quietos hasta el primer pase
        if (!manda(s.ladoSaque)) {
          s.pensar -= dt;
          if (s.pensar <= 0) {
            const q = cercanos(s.dueno, s.ladoSaque, 4).filter(x => x !== s.dueno);
            const r = elegirDe(q);
            pasar(r, false, r);
          }
        }
        return;
      }
      s.tiempo += dt;
      s.libreDuelo -= dt;
      const tirando = s.vuelo && s.vuelo.tipo === 'tiro';
      if (s.parte === 1 && s.tiempo >= DURACION / 2 && !tirando) {
        s.parte = 2; s.estado = 'descanso'; s.texto = 'Descanso';
        if (!auto) {                                     // el capitán rival vuelve en megaforma
          const rivales = jugadores.filter(q => q.lado && puede(q, 'mega'));
          const jefe = rivales.find(q => q.bicho.id === capitanes[1]) || rivales[0];
          if (jefe) potenciar(jefe, 'mega');
        }
        jugadores.forEach(p => { const x = M.objetoDe(p.bicho).descanso || 1; p.pe = Math.min(100, p.pe + 40 * x); p.fis = Math.min(100, p.fis + 10 * x); });
        return;
      }
      if (s.tiempo >= DURACION && !tirando) { s.estado = 'fin'; s.texto = 'Final del partido'; return; }

      const due = s.dueno, vuelo = s.vuelo;
      const atacando = due ? due.lado : vuelo ? vuelo.lado : -1;
      const cazan = [new Set(), new Set()];             // quién va a por el balón
      [0, 1].forEach(l => {
        if (atacando !== l && !tirando) cercanos(s.balon, l, manda(l) && due ? 1 : 2).forEach(p => cazan[l].add(p));
      });

      jugadores.forEach(p => {
        p.parado = Math.max(0, p.parado - dt);
        p.inmune = Math.max(0, p.inmune - dt);
        p.pe = Math.min(100, p.pe + dt * 0.9);
        if (p.parado) return;
        const meta = porteria(p.lado);
        if (p.por) {
          if (p === due) return;
          if (!due && !tirando && dist(p, s.balon) < 40) mover(p, s.balon.x, s.balon.y, dt, 1.2);
          else mover(p, acotar(s.balon.x, W / 2 - 28, W / 2 + 28), p.casa.y, dt, 1.2);
          return;
        }
        let corre = 0.6;
        if (p.ruta) {
          const d = p.ruta[0];
          corre = p === due ? 0.9 : 1.15;
          if (mover(p, d.x, d.y, dt, corre)) p.ruta.shift();
          if (p.ruta && !p.ruta.length) p.ruta = null;
        } else if (p === due) {
          if (!manda(p.lado)) mover(p, p.x + Math.sin(s.tiempo * 1.5 + p.n) * 25, meta.y, dt, 0.8);
          else mover(p, p.x, meta.y, dt, 0.22);          // conduce despacio hasta que le digas qué hacer
        } else if (vuelo && vuelo.receptor === p) {
          corre = 1.2; mover(p, vuelo.fin.x, vuelo.fin.y, dt, corre);
        } else if (p.presiona) {
          corre = 1.2; mover(p, p.presiona.x, p.presiona.y, dt, corre);
        } else if (cazan[p.lado].has(p)) {
          corre = manda(p.lado) ? 0.95 : 1.05; mover(p, s.balon.x, s.balon.y, dt, corre);
        } else {
          const avance = atacando === p.lado ? 55 : -14;
          const y = p.casa.y + (p.lado ? avance : -avance) + (s.balon.y - H / 2) * 0.32;
          mover(p, p.casa.x + (s.balon.x - p.casa.x) * 0.2 + Math.sin(s.tiempo * 0.7 + p.n) * 9, acotar(y, 24, H - 24), dt, 0.75);
        }
        p.fis = Math.max(20, p.fis - dt * (corre > 1 ? 0.35 : 0.08) / (1 + p.bicho.mas.est / 40) / (1 / (M.objetoDe(p.bicho).gasto || 1)));
        p.x = acotar(p.x, 5, W - 5); p.y = acotar(p.y, 5, H - 5);
      });

      if (due) {
        s.balon.x = due.x; s.balon.y = due.y + (due.lado ? 6 : -6);
        if (s.libreDuelo <= 0 && !due.por && !due.inmune) {
          const d = del(1 - due.lado).find(q => !q.por && !q.parado && dist(q, due) < 10);
          if (d) return empezarDuelo(due, d);
        }
        if (!manda(due.lado) || due.por) { s.pensar -= dt; if (s.pensar <= 0) pensarRival(due); }   // tu portero saca solo si tardas
      } else if (vuelo) {
        if (vuelo.impulso > 0) { vuelo.impulso -= dt; return; }
        const d = dist(s.balon, vuelo.fin), paso = vuelo.v * dt;
        if (d > paso) { s.balon.x += (vuelo.fin.x - s.balon.x) / d * paso; s.balon.y += (vuelo.fin.y - s.balon.y) / d * paso; }
        else { s.balon.x = vuelo.fin.x; s.balon.y = vuelo.fin.y; }
        if (vuelo.tipo === 'tiro') {
          if (!vuelo.bloqueado && !vuelo.fuera) {
            const q = del(1 - vuelo.lado).find(q => !q.por && !q.parado && dist(q, s.balon) < 24 && dist(q, vuelo.origen) > 6);
            if (q) return bloquear(vuelo, q);
          }
          if (!vuelo.parado && !vuelo.fuera && dist(s.balon, vuelo.fin) < 45) return parar(vuelo, del(1 - vuelo.lado).find(q => q.por));
          if (d <= paso) finTiro(vuelo);
        } else {
          const hecho = 1 - dist(s.balon, vuelo.fin) / vuelo.largo;
          if (!vuelo.alto || hecho > 0.85) {
            for (const q of jugadores) {
              if (q === vuelo.de || q.parado || dist(q, s.balon) > 8) continue;
              if (q.lado === vuelo.lado) { if (hecho > 0.2) return coger(q); continue; }
              if (vuelo.alto || vuelo.probados.has(q)) continue;
              vuelo.probados.add(q);
              if (azar() < 0.18 + q.def / 260) { decir(q.bicho.nombre + ' corta el pase.'); rugir(q.lado, 14); return coger(q); }
            }
          }
          if (d <= paso) s.vuelo = null;                  // balón suelto
        }
      } else {
        const q = jugadores.find(p => !p.parado && dist(p, s.balon) < 8);
        if (q) coger(q);
      }
    }

    function finTiro(v) {
      if (v.gol) {
        s.goles[v.lado]++;
        const a = s.ultimo === v.de ? s.pasador : s.ultimo && s.ultimo.lado === v.lado ? s.ultimo : null;
        s.cronica.push({ minuto: Math.max(1, minuto()), lado: v.lado, id: v.de.bicho.id, autor: v.de.bicho.nombre,
          asist: a && a !== v.de ? a.bicho.id : 0, nAsist: a && a !== v.de ? a.bicho.nombre : '' });
        s.estado = 'gol'; decir('¡GOL! ' + v.de.bicho.nombre, 2.4); s.saca = 1 - v.lado; s.vuelo = null;
      } else {
        decir('¡Fuera!');
        const por = del(1 - v.lado).find(q => q.por);
        por.x = W / 2; por.y = por.casa.y; coger(por);
      }
    }

    const seguirTrasDescanso = () => { if (s.estado === 'descanso') { s.texto = ''; saque(1); } };

    saque(0);
    return Object.assign(s, { actualizar, pasar, disparar, detenerBarra, elegir, correr, presionar, cambiar, poder, puede, minuto, distanciaTiro,
      seguirTrasDescanso, capitanes, tieneFirma });
  }

  const api = { PODERES, W, H, DURACION, ATAQUE, DEFENSA, GANA, PIERDE, TECNICAS, porteria, crear };
  if (typeof module !== 'undefined') module.exports = api; else root.Juego = api;
})(this);

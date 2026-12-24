/* Reglas de FaunaGol. Sin nada de pantalla, para poder probarlas con Node. */
(function (root) {
  'use strict';

  const TIPOS = {
    fuego: { nombre: 'Fuego', color: '#e8603c', gana: 'hoja' },
    hoja:  { nombre: 'Hoja',  color: '#4caf50', gana: 'agua' },
    agua:  { nombre: 'Agua',  color: '#3b8ee0', gana: 'fuego' },
    rayo:  { nombre: 'Rayo',  color: '#e8b923', gana: 'viento' },
    viento:{ nombre: 'Viento',color: '#7fc7c4', gana: 'roca' },
    roca:  { nombre: 'Roca',  color: '#9c7b5b', gana: 'rayo' }
  };
  const PUESTOS = { POR: 'Portero', DEF: 'Defensa', MED: 'Medio', DEL: 'Delantero' };
  const ALINEACION = ['POR', 'DEF', 'DEF', 'MED', 'MED', 'DEL', 'DEL'];
  const TACTICAS = {
    defensiva:  { nombre: 'Defensiva',  ataque: 0.85, defensa: 1.15 },
    equilibrada:{ nombre: 'Equilibrada',ataque: 1,    defensa: 1 },
    ofensiva:   { nombre: 'Ofensiva',   ataque: 1.18, defensa: 0.85 }
  };
  const INICIOS = ['Bra', 'Chis', 'Tor', 'Mo', 'Pin', 'Zar', 'Lu', 'Gor', 'Fle', 'Ru', 'Ni', 'Car', 'Ves', 'Ola', 'Tru', 'Pa', 'Quim', 'Sil'];
  const FINALES = ['zón', 'pín', 'gor', 'lin', 'bu', 'cuerno', 'fante', 'rix', 'melo', 'ka', 'duno', 'pache', 'vol', 'tuga', 'nejo'];
  const CLUBES = ['Atlético Ribera', 'Deportivo Cumbre', 'Real Marisma', 'Unión Pinar', 'CF Volcán', 'Racing Niebla',
    'Sporting Dunas', 'CD Glaciar', 'Olímpico Sauce', 'Juventud Faro'];
  const MAX_PERFILES = CLUBES.length;
  const MAX_PLANTILLA = 14;

  // Aleatorio con semilla guardada en el mundo, para que las pruebas sean repetibles.
  function azar(m) {
    m.semilla = (m.semilla + 0x6D2B79F5) | 0;
    let t = Math.imul(m.semilla ^ (m.semilla >>> 15), 1 | m.semilla);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  const entero = (m, a, b) => a + Math.floor(azar(m) * (b - a + 1));
  const elegir = (m, lista) => lista[Math.floor(azar(m) * lista.length)];
  const acotar = (v, a, b) => Math.max(a, Math.min(b, v));

  function crearBicho(m, puesto, base) {
    const b = {
      id: ++m.ultimoId,
      nombre: elegir(m, INICIOS) + elegir(m, FINALES),
      tipo: elegir(m, Object.keys(TIPOS)),
      puesto,
      media: acotar(base + entero(m, -7, 7), 30, 99),
      edad: entero(m, 17, 32),
      energia: 100,
      moral: 70,
      aspecto: entero(m, 0, 99999),
      goles: 0
    };
    b.potencial = acotar(b.media + Math.max(0, entero(m, 0, 30) - (b.edad - 17)), b.media, 99);
    return b;
  }

  const valor = b => Math.round(Math.pow(b.media / 10, 3) * (b.edad < 23 ? 1.5 : b.edad > 30 ? 0.6 : 1)) * 10;
  const sueldo = b => Math.round(valor(b) / 100) * 2;

  function crearEquipo(m, nombre, base) {
    const e = { id: m.equipos.length, nombre, humano: false, color: '#888888', pin: '', dinero: 3000,
      tactica: 'equilibrada', plantilla: [], titulares: [], listo: false, avisos: [], evento: null, titulos: 0 };
    ALINEACION.concat(['POR', 'DEF', 'MED', 'DEL']).forEach(p => e.plantilla.push(crearBicho(m, p, base)));
    autoAlinear(e);
    return e;
  }

  function nuevoMundo(semilla) {
    const m = { version: 1, semilla: semilla | 0, ultimoId: 0, temporada: 1, jornada: 0, equipos: [],
      calendario: [], mercado: [], resultados: [], historial: [] };
    CLUBES.forEach(n => m.equipos.push(crearEquipo(m, n, entero(m, 50, 60))));
    m.calendario = crearCalendario(m.equipos.length);
    renovarMercado(m);
    return m;
  }

  /* Liga a ida y vuelta por el método del círculo. */
  function crearCalendario(n) {
    let ids = [...Array(n).keys()];
    const ida = [];
    for (let j = 0; j < n - 1; j++) {
      const partidos = [];
      for (let i = 0; i < n / 2; i++) {
        const par = [ids[i], ids[n - 1 - i]];
        partidos.push(j % 2 ? [par[1], par[0]] : par);
      }
      ida.push(partidos);
      ids = [ids[0], ids[n - 1]].concat(ids.slice(1, n - 1));
    }
    return ida.concat(ida.map(j => j.map(([a, b]) => [b, a])));
  }

  function renovarMercado(m) {
    m.mercado = [];
    for (let i = 0; i < 8; i++) m.mercado.push(crearBicho(m, elegir(m, Object.keys(PUESTOS)), entero(m, 48, 72)));
  }

  /* Crear una cuenta = quedarse con uno de los equipos de la máquina. */
  function crearPerfil(m, nombre, color, pin) {
    nombre = String(nombre || '').trim().slice(0, 24);
    if (!nombre) return { error: 'Ponle nombre al equipo.' };
    if (m.equipos.some(e => e.nombre.toLowerCase() === nombre.toLowerCase())) return { error: 'Ese nombre ya existe.' };
    if (pin && !/^\d{4}$/.test(pin)) return { error: 'El PIN son 4 cifras (o nada).' };
    const e = m.equipos.find(x => !x.humano);
    if (!e) return { error: 'No quedan plazas en la liga.' };
    Object.assign(e, { nombre, color, pin: pin || '', humano: true, listo: false, dinero: 3000, avisos: [], titulos: 0 });
    return { equipo: e };
  }

  function borrarPerfil(m, id) {
    const e = m.equipos[id];
    const libre = CLUBES.find(n => !m.equipos.some(x => x.nombre === n));
    Object.assign(e, { humano: false, pin: '', listo: false, avisos: [], evento: null, nombre: libre || 'Club ' + (id + 1) });
  }

  const rendimiento = (b, puesto) =>
    b.media * (b.puesto === puesto ? 1 : (b.puesto === 'POR' || puesto === 'POR') ? 0.4 : 0.85)
    * (0.6 + 0.4 * b.energia / 100) * (0.9 + b.moral / 700);

  function autoAlinear(e) {
    const libres = e.plantilla.slice();
    e.titulares = ALINEACION.map(puesto => {
      libres.sort((a, b) => rendimiento(b, puesto) - rendimiento(a, puesto));
      const b = libres.shift();
      return b ? b.id : null;
    });
  }

  function once(e) {
    return e.titulares.map((id, i) => ({ b: e.plantilla.find(x => x.id === id), puesto: ALINEACION[i] })).filter(x => x.b);
  }

  function ponerTitular(e, hueco, id) {
    const otro = e.titulares.indexOf(id);
    if (otro >= 0) e.titulares[otro] = e.titulares[hueco];
    e.titulares[hueco] = id;
  }

  function fuerza(e) {
    const t = TACTICAS[e.tactica];
    const suma = { POR: 0, DEF: 0, MED: 0, DEL: 0 };
    once(e).forEach(({ b, puesto }) => { suma[puesto] += rendimiento(b, puesto); });
    const por = suma.POR, def = suma.DEF / 2, med = suma.MED / 2, del = suma.DEL / 2;
    return {
      ataque: (del * 0.65 + med * 0.35) * t.ataque,
      defensa: (def * 0.45 + por * 0.35 + med * 0.2) * t.defensa,
      media: Math.round((por + suma.DEF + suma.MED + suma.DEL) / ALINEACION.length)
    };
  }

  function ventajaTipos(a, b) {
    const rivales = once(b).map(x => x.b.tipo);
    let v = 0;
    once(a).forEach(({ b: x }) => { v += rivales.filter(t => t === TIPOS[x.tipo].gana).length; });
    return 1 + Math.min(v, 20) * 0.006;
  }

  function simularPartido(m, local, visitante) {
    const f = [fuerza(local), fuerza(visitante)], eq = [local, visitante];
    const vt = [ventajaTipos(local, visitante), ventajaTipos(visitante, local)];
    const goles = [0, 0], cronica = [];
    for (let minuto = 5; minuto <= 90; minuto += 5) {
      for (let i = 0; i < 2; i++) {
        const o = 1 - i;
        const ataque = f[i].ataque * vt[i] * (i === 0 ? 1.05 : 1);
        const p = acotar(0.075 * Math.pow(ataque / Math.max(1, f[o].defensa), 2.5), 0.01, 0.3);
        if (azar(m) >= p) continue;
        const rematadores = once(eq[i]).filter(x => x.puesto === 'DEL' || (x.puesto === 'MED' && azar(m) < 0.4));
        const autor = rematadores.length ? elegir(m, rematadores).b : null;
        goles[i]++;
        if (autor) autor.goles++;
        cronica.push({ minuto: minuto - entero(m, 0, 4), equipo: eq[i].id, autor: autor ? autor.nombre : 'En propia' });
      }
    }
    cronica.sort((a, b) => a.minuto - b.minuto);
    return { local: local.id, visitante: visitante.id, goles, cronica };
  }

  const EVENTOS = [
    { texto: '{a} y {b} se han peleado en el vestuario.', opciones: [
      { texto: 'Multar a los dos (+200 €)', dinero: 200, moral: -12 },
      { texto: 'Cena de equipo (-200 €)', dinero: -200, moral: 8 } ] },
    { texto: '{a} dice que está enamorado y no rinde en los entrenamientos.', opciones: [
      { texto: 'Darle el día libre', energia: 15, moral: 8 },
      { texto: 'Que entrene el doble', media: 1, moral: -15, energia: -20 } ] },
    { texto: 'Un rival intenta convencer a {a} para que se vaya.', opciones: [
      { texto: 'Subirle la prima (-300 €)', dinero: -300, moral: 20 },
      { texto: 'Ignorarlo', moral: -20 } ] },
    { texto: 'Un patrocinador quiere a {a} en un anuncio.', opciones: [
      { texto: 'Aceptar (+400 €)', dinero: 400, energia: -30 },
      { texto: 'Rechazar y descansar', energia: 10 } ] }
  ];

  function resolverEvento(m, e, i) {
    const ev = e.evento;
    if (!ev) return;
    const op = EVENTOS[ev.tipo].opciones[i];
    e.dinero += op.dinero || 0;
    ev.ids.forEach(id => {
      const b = e.plantilla.find(x => x.id === id);
      if (!b) return;
      b.moral = acotar(b.moral + (op.moral || 0), 0, 100);
      b.energia = acotar(b.energia + (op.energia || 0), 0, 100);
      b.media = acotar(b.media + (op.media || 0), 30, 99);
    });
    e.evento = null;
  }

  const textoEvento = (e) => {
    const nombres = e.evento.ids.map(id => (e.plantilla.find(b => b.id === id) || { nombre: 'Alguien' }).nombre);
    return EVENTOS[e.evento.tipo].texto.replace('{a}', nombres[0]).replace('{b}', nombres[1]);
  };

  function fichar(m, e, id) {
    const i = m.mercado.findIndex(b => b.id === id);
    if (i < 0) return 'Ya no está disponible.';
    const b = m.mercado[i];
    if (e.plantilla.length >= MAX_PLANTILLA) return 'Plantilla llena: vende a alguien.';
    if (e.dinero < valor(b)) return 'No te llega el dinero.';
    e.dinero -= valor(b);
    e.plantilla.push(b);
    m.mercado.splice(i, 1);
    return '';
  }

  function vender(m, e, id) {
    const i = e.plantilla.findIndex(b => b.id === id);
    if (i < 0) return 'No está en tu plantilla.';
    if (e.plantilla.length <= ALINEACION.length) return 'Necesitas al menos 7.';
    const [b] = e.plantilla.splice(i, 1);
    e.dinero += Math.round(valor(b) * 0.8);
    autoAlinear(e);
    return '';
  }

  const costeEntreno = b => 80 + b.media * 3;

  function entrenar(m, e, id) {
    const b = e.plantilla.find(x => x.id === id);
    if (!b) return 'No está en tu plantilla.';
    if (b.media >= b.potencial) return b.nombre + ' ya ha llegado a su tope.';
    if (b.energia < 30) return b.nombre + ' está demasiado cansado.';
    if (e.dinero < costeEntreno(b)) return 'No te llega el dinero.';
    e.dinero -= costeEntreno(b);
    b.media++;
    b.energia -= 25;
    return '';
  }

  function clasificacion(m) {
    const t = m.equipos.map(e => ({ id: e.id, pj: 0, g: 0, emp: 0, p: 0, gf: 0, gc: 0, pts: 0 }));
    m.resultados.forEach(r => {
      [[r.local, 0], [r.visitante, 1]].forEach(([id, i]) => {
        const x = t[id], f = r.goles[i], c = r.goles[1 - i];
        x.pj++; x.gf += f; x.gc += c;
        if (f > c) { x.g++; x.pts += 3; } else if (f === c) { x.emp++; x.pts++; } else x.p++;
      });
    });
    return t.sort((a, b) => b.pts - a.pts || (b.gf - b.gc) - (a.gf - a.gc) || b.gf - a.gf || a.id - b.id);
  }

  const todosListos = m => m.equipos.filter(e => e.humano).every(e => e.listo);
  const rivalDe = (m, id) => {
    const p = m.calendario[m.jornada].find(x => x.includes(id));
    return { rival: p[0] === id ? p[1] : p[0], casa: p[0] === id };
  };

  function jugarJornada(m) {
    if (!todosListos(m)) return null;
    m.equipos.filter(e => !e.humano).forEach(e => {
      autoAlinear(e);
      e.tactica = 'equilibrada';
    });
    const partidos = m.calendario[m.jornada].map(([a, b]) => simularPartido(m, m.equipos[a], m.equipos[b]));
    partidos.forEach(r => {
      m.resultados.push(r);
      [r.local, r.visitante].forEach((id, i) => {
        const e = m.equipos[id], dif = r.goles[i] - r.goles[1 - i];
        const titulares = new Set(e.titulares);
        e.plantilla.forEach(b => {
          b.energia = acotar(b.energia + (titulares.has(b.id) ? -18 : 30) + 8, 0, 100);
          b.moral = acotar(b.moral + (dif > 0 ? 6 : dif < 0 ? -6 : 0) + (titulares.has(b.id) ? 1 : -3), 0, 100);
          if (titulares.has(b.id) && b.media < b.potencial && azar(m) < (b.edad < 24 ? 0.18 : 0.04)) b.media++;
        });
        if (!e.humano) return;
        const taquilla = i === 0 ? 350 : 100, prima = dif > 0 ? 400 : dif === 0 ? 150 : 0;
        const nomina = e.plantilla.reduce((s, b) => s + sueldo(b), 0);
        e.dinero = Math.max(0, e.dinero + taquilla + prima - nomina);
        e.avisos = [`Taquilla ${taquilla} € · Premio ${prima} € · Sueldos -${nomina} €`];
        e.evento = null;
        if (azar(m) < 0.35) {
          const a = elegir(m, e.plantilla);
          const b = elegir(m, e.plantilla.filter(x => x !== a));
          e.evento = { tipo: entero(m, 0, EVENTOS.length - 1), ids: [a.id, b.id] };
        }
      });
    });
    m.equipos.forEach(e => { e.listo = false; });
    m.jornada++;
    renovarMercado(m);
    if (m.jornada >= m.calendario.length) finTemporada(m);
    return partidos;
  }

  function finTemporada(m) {
    const tabla = clasificacion(m);
    const campeon = m.equipos[tabla[0].id];
    campeon.titulos++;
    m.historial.push({ temporada: m.temporada, campeon: campeon.nombre });
    tabla.forEach((fila, puesto) => {
      const e = m.equipos[fila.id];
      const premio = (m.equipos.length - puesto) * 250;
      if (e.humano) {
        e.dinero += premio;
        e.avisos.push(`Fin de temporada: ${puesto + 1}º puesto, ${premio} € de premio. Campeón: ${campeon.nombre}.`);
      }
      e.plantilla.forEach((b, i) => {
        b.edad++;
        b.goles = 0;
        b.energia = 100;
        if (b.edad > 31) b.media = Math.max(30, b.media - entero(m, 1, 4));
        if (b.edad > 36) e.plantilla[i] = crearBicho(m, b.puesto, 50);
      });
      autoAlinear(e);
    });
    m.temporada++;
    m.jornada = 0;
    m.resultados = [];
  }

  const api = { TIPOS, PUESTOS, ALINEACION, TACTICAS, EVENTOS, MAX_PERFILES, MAX_PLANTILLA, nuevoMundo, crearPerfil, borrarPerfil,
    autoAlinear, ponerTitular, once, fuerza, valor, sueldo, costeEntreno, fichar, vender, entrenar, clasificacion,
    todosListos, rivalDe, jugarJornada, resolverEvento, textoEvento };
  if (typeof module !== 'undefined') module.exports = api; else root.Motor = api;
})(this);

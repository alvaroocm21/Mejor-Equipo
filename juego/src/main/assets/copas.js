/* Competiciones que se juegan entre jornadas de liga: eliminatorias y, en Europa, fase de liga y eliminatorias. */
(function (root) {
  'use strict';
  // «fechas» y «largas» son las jornadas tras las que se juega cada ronda, en ligas de 10 y de 20 equipos.
  const COPAS = {
    rey: { nombre: 'Copa del Rey', fechas: [3, 6, 9, 12, 15], largas: [4, 8, 19, 26, 33], ronda: 500, titulo: 3000 },
    supercopa: { nombre: 'Supercopa', fechas: [5, 7], largas: [10, 14], ronda: 800, titulo: 2500 },
    champions: { nombre: 'Champions League', liga: 8, ronda: 500, titulo: 5000 },
    europa: { nombre: 'Europa League', liga: 8, ronda: 350, titulo: 2500 },
    conferencia: { nombre: 'Conference League', liga: 6, ronda: 200, titulo: 1500 }
  };
  /* Las tres europeas juegan el mismo día: ocho jornadas de liga (Conference, seis) y cinco eliminatorias. */
  const EUROPA = { fechas: [1, 2, 4, 5, 7, 8, 10, 11, 13, 14, 15, 16, 17], largas: [3, 5, 7, 9, 11, 13, 15, 17, 21, 24, 28, 31, 35] };
  const ELIMINATORIAS = ['Play-off', 'Octavos de final', 'Cuartos de final', 'Semifinal', 'Final'];
  const faseDe = n => ({ 32: 'Dieciseisavos', 16: 'Octavos de final', 8: 'Cuartos de final', 4: 'Semifinal', 2: 'Final' })[n];
  const EXTRANJEROS = ['Olympique Aurora', 'Inter Boreal', 'Bayern Alpino', 'Sporting Atlántico', 'Ajax Canal', 'Dinamo Estepa'];   // los que trae la liga de serie
  const nuevas = () => Object.keys(COPAS).map(id => ({ id, ronda: 0, vivos: null, campeon: null, partidos: [] }));
  const barajar = (l, azar) => { l = l.slice(); for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(azar() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };

  /* Cuántas plazas de Europa da la liga; cada competición se completa hasta 36 con clubes de fuera. */
  const PLAZAS = { champions: 5, europa: 2, conferencia: 1 };
  const EQUIPOS = 36;
  const PREFIJOS = ['Olympique', 'Inter', 'Sporting', 'Dinamo', 'Atlas', 'Estrella', 'Racing', 'Unión', 'Viktoria', 'Fortuna'];
  const LUGARES = ['Aurora', 'Boreal', 'Alpino', 'Tundra', 'Bruma', 'Páramo', 'Imperial', 'Cumbre', 'Sierra', 'Ladera', 'Fiordo', 'Volga', 'Danubio'];
  const DE_FUERA = (() => {
    const n = [];
    EXTRANJEROS.forEach(x => n.push(x));
    for (let i = 0; n.length < 3 * EQUIPOS - 8; i++) {
      const nombre = `${PREFIJOS[i % PREFIJOS.length]} ${LUGARES[i % LUGARES.length]}`;       // 10 y 13 no se repiten hasta 130
      if (!n.includes(nombre)) n.push(nombre);
    }
    const champions = n.slice(0, EQUIPOS - PLAZAS.champions), europa = n.slice(champions.length, champions.length + EQUIPOS - PLAZAS.europa);
    return { champions, europa, conferencia: n.slice(champions.length + europa.length) };
  })();
  const SEGUNDA = ['Balompié Molino', 'CD Barbecho', 'Peña El Charco', 'Atlético Chatarra', 'Real Pantano', 'Unión Secano', 'Sporting Gotera', 'CF Zarzal', 'Deportivo Cascajo', 'Racing Ventisca', 'Olímpico Lodazal', 'Juventud Perdida'];

  /* Quién de tu liga juega Europa: lo que hayas elegido esta temporada; si no, por la clasificación anterior
     (1.º–5.º, 6.º–7.º y 8.º). La primera vez, los dos clubes de la máquina que van a por el título y el 4.º
     entran en Champions y el resto de sitios son para tus cuentas. */
  function plazas(m, tabla) {
    if (m.plazas && m.plazas.temporada === m.temporada) return m.plazas;
    let orden = m.ultimaTabla;
    if (!orden) {
      const de = meta => m.equipos.filter(e => !e.humano && e.meta === meta).map(e => e.id);
      const fuertes = de('el título').concat(de('el 4.º puesto'));
      const cuentas = tabla.filter(i => m.equipos[i].humano), resto = tabla.filter(i => !m.equipos[i].humano && !fuertes.includes(i));
      orden = cuentas.slice(0, 3).concat(fuertes, cuentas.slice(3), resto);
    }
    return { champions: orden.slice(0, 5), europa: orden.slice(5, 7), conferencia: orden.slice(7, 8) };
  }
  /* La Supercopa: primero y segundo de liga y finalistas de la Copa del Rey; la primera vez, los que elijas. */
  function supercopa(m, tabla) {
    if (m.super && m.super.temporada === m.temporada) return m.super.ids;
    return [...new Set((m.ultimaTabla || tabla).slice(0, 2).concat(m.ultimaRey || [], m.ultimaTabla || tabla))].slice(0, 4);
  }

  /* Calendario de la fase de liga: rivales distintos, por el método del círculo. */
  function jornadasDeLiga(equipos, n) {
    let ids = equipos.slice();
    return Array.from({ length: n }, (_, j) => {
      const partidos = [];
      for (let i = 0; i < ids.length / 2; i++) partidos.push(j % 2 ? [ids[ids.length - 1 - i], ids[i]] : [ids[i], ids[ids.length - 1 - i]]);
      ids = [ids[0], ids[ids.length - 1]].concat(ids.slice(1, -1));
      return partidos;
    });
  }

  /* Prepara los participantes de una competición. */
  function sortear(m, c, tabla, azar) {
    delete c.equipos; delete c.liga; delete c.directos;
    if (PLAZAS[c.id]) {
      const fuera = DE_FUERA[c.id].map(n => m.equipos.find(e => e.extranjero && e.nombre === n)).filter(Boolean).map(e => e.id);
      c.equipos = barajar(plazas(m, tabla)[c.id].concat(fuera), azar);
      c.liga = jornadasDeLiga(c.equipos, COPAS[c.id].liga);
      c.vivos = null;
      return;
    }
    if (c.id === 'supercopa') { c.vivos = barajar(supercopa(m, tabla), azar); return; }
    // Copa del Rey: toda la liga y toda la segunda. Si no salen redondos, se quedan fuera los últimos de segunda.
    const todos = m.equipos.filter(e => !e.extranjero).concat(m.equipos.filter(e => e.segunda));
    let n = 2;
    while (n * 2 <= todos.length) n *= 2;
    c.vivos = barajar(todos.slice(0, n).map(e => e.id), azar);
  }

  /* La clasificación de la fase de liga. */
  function clasificacion(c) {
    const t = new Map((c.equipos || []).map(id => [id, { id, pj: 0, g: 0, emp: 0, p: 0, gf: 0, gc: 0, pts: 0 }]));
    c.partidos.filter(x => x.liga).forEach(r => [r.local, r.visitante].forEach((id, i) => {
      const x = t.get(id), f = r.goles[i], k = r.goles[1 - i];
      x.pj++; x.gf += f; x.gc += k;
      if (f > k) { x.g++; x.pts += 3; } else if (f === k) { x.emp++; x.pts++; } else x.p++;
    }));
    return [...t.values()].sort((a, b) => b.pts - a.pts || (b.gf - b.gc) - (a.gf - a.gc) || b.gf - a.gf || a.id - b.id);
  }

  /* La ronda que toca de una competición: su nombre y sus cruces. */
  function siguiente(c) {
    if (c.campeon !== null) return null;
    if (c.liga && c.ronda < c.liga.length) return { fase: `Jornada ${c.ronda + 1}`, cruces: c.liga[c.ronda] };
    if (!c.vivos) return null;
    const cruces = c.vivos.reduce((l, x, k) => k % 2 ? l : l.concat([[x, c.vivos[k + 1]]]), []);
    return { fase: c.directos ? 'Play-off' : faseDe(c.vivos.length), cruces };
  }

  /* Rondas que tocan después de la jornada de liga que acaba de jugarse. */
  function programar(m) {
    const larga = m.calendario.length > 18, turnos = [], europa = [];
    m.copas.forEach(c => {
      const r = siguiente(c);
      if (!r) return;
      if (PLAZAS[c.id]) {
        // Todas acaban el mismo día: la que tiene menos jornadas empieza más tarde.
        const dia = c.ronda + EUROPA.fechas.length - (COPAS[c.id].liga + ELIMINATORIAS.length);
        if ((larga ? EUROPA.largas : EUROPA.fechas)[dia] <= m.jornada) europa.push({ c, r, dia });
        return;
      }
      if (!((larga ? COPAS[c.id].largas : COPAS[c.id].fechas)[c.ronda] <= m.jornada)) return;   // si se quedó atrás, se juega ahora
      turnos.push({ copa: c.id, nombre: COPAS[c.id].nombre, fase: r.fase, cruces: r.cruces });
    });
    if (europa.length) {
      const fases = [...new Set(europa.map(x => x.r.fase))];
      turnos.unshift({ copa: 'uefa', nombre: 'Europa', fase: fases.join(' / '),
        cruces: [].concat(...europa.map(x => x.r.cruces)), comps: [].concat(...europa.map(x => x.r.cruces.map(() => x.c.id))),
        fases: Object.fromEntries(europa.map(x => [x.c.id, x.r.fase])) });
    }
    return turnos;
  }
  const compDe = (ronda, i) => ronda.comps ? ronda.comps[i] : ronda.copa;
  const juega = (ronda, id) => ronda.copa === id || !!(ronda.comps && ronda.comps.includes(id));

  /* Apunta los resultados, decide quién pasa (con penaltis si hace falta) y devuelve los campeones nuevos. */
  /* Lo que se sabe de un partido de copa en cuanto se juega: su ronda y, si es eliminatoria, quién pasa. `i` es su cruce. */
  function decidir(m, r, i, azar) {
    if (r.copa) return;
    const c = m.copas.find(x => x.id === compDe(m.ronda, i));
    const fase = m.ronda.fases ? m.ronda.fases[c.id] : m.ronda.fase;
    r.copa = c.id;
    r.comp = `${COPAS[c.id].nombre} · ${fase}`;
    if (c.liga && c.ronda < c.liga.length) { r.liga = true; return; }
    let [a, b] = r.goles;
    if (a === b) {
      a = 3 + Math.floor(azar() * 3);
      // Las Gafas Elección dan algo de ventaja en la tanda.
      const gafas = id => { const q = m.equipos[id]; return q.plantilla.filter(x => x.objeto === 'lente' && q.titulares.includes(x.id)).length; };
      b = a + (azar() < 0.5 + 0.05 * (gafas(r.local) - gafas(r.visitante)) ? -1 : 1);
      r.penaltis = [a, b];
    }
    r.pasa = a > b ? r.local : r.visitante;
  }
  function avanzar(m, partidos, azar) {
    const campeones = [];
    m.copas.filter(c => juega(m.ronda, c.id)).forEach(c => {
      const suyos = partidos.filter((r, i) => compDe(m.ronda, i) === c.id);
      const fase = m.ronda.fases ? m.ronda.fases[c.id] : m.ronda.fase, deLiga = !!(c.liga && c.ronda < c.liga.length);
      const pasan = suyos.map(r => { decidir(m, r, partidos.indexOf(r), azar); return deLiga ? null : r.pasa; });
      c.partidos.push(...suyos.map(r => Object.assign({ fase, local: r.local, visitante: r.visitante, goles: r.goles, penaltis: r.penaltis }, deLiga ? { liga: true } : {})));
      c.ronda++;
      if (deLiga) {
        if (c.ronda < c.liga.length) return;
        // Fin de la fase de liga: los 8 primeros esperan en octavos y del 9.º al 24.º se cruzan en el play-off.
        const t = clasificacion(c).map(x => x.id);
        c.directos = t.slice(0, 8);
        c.vivos = [].concat(...[0, 1, 2, 3, 4, 5, 6, 7].map(i => [t[8 + i], t[23 - i]]));
      } else if (c.directos) {
        // Octavos: el 1.º contra quien salga del último cruce, y el cuadro separa a los mejores.
        c.vivos = [].concat(...[0, 7, 3, 4, 1, 6, 2, 5].map(i => [c.directos[i], pasan[7 - i]]));
        delete c.directos;
      } else {
        c.vivos = pasan;
        if (c.vivos.length === 1) { c.campeon = c.vivos[0]; campeones.push({ id: c.id, equipo: c.campeon }); }
      }
    });
    return campeones;
  }

  const api = { COPAS, EUROPA, ELIMINATORIAS, EXTRANJEROS, SEGUNDA, PLAZAS, DE_FUERA, nuevas, programar, avanzar, decidir, sortear, plazas, supercopa, siguiente, clasificacion, faseDe, compDe, juega };
  if (typeof module !== 'undefined') module.exports = api; else root.Copas = api;
})(this);

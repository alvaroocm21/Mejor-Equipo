/* Competiciones por eliminatorias que se juegan entre jornadas de liga. */
(function (root) {
  'use strict';
  const COPAS = {
    rey: { nombre: 'Copa del Rey', fechas: [3, 9, 12], largas: [6, 18, 26], ronda: 500, titulo: 3000 },
    supercopa: { nombre: 'Supercopa', fechas: [5, 7], largas: [10, 14], ronda: 800, titulo: 2500, desde: 1 },
    champions: { nombre: 'Champions League', fechas: [4, 8, 14], largas: [8, 16, 30], ronda: 800, titulo: 5000 },
    europa: { nombre: 'Europa League', fechas: [6, 11, 15], largas: [9, 17, 31], ronda: 500, titulo: 2500 },
    conferencia: { nombre: 'Conference League', fechas: [2, 10, 16], largas: [11, 19, 33], ronda: 300, titulo: 1500 }
  };
  const FASES = ['Cuartos de final', 'Semifinal', 'Final'];
  const EXTRANJEROS = ['Olympique Aurora', 'Inter Boreal', 'Bayern Alpino', 'Sporting Atlántico', 'Ajax Canal', 'Dinamo Estepa'];   // los que trae la liga de serie
  /* Las tres europeas: cuántas plazas da la liga y qué clubes de fuera las completan hasta ocho. */
  const PLAZAS = { champions: 5, europa: 2, conferencia: 1 };
  const DE_FUERA = {
    champions: ['Olympique Aurora', 'Inter Boreal', 'Bayern Alpino'],
    europa: ['Sporting Atlántico', 'Ajax Canal', 'Dinamo Estepa', 'Porto Bruma', 'Celtic Páramo', 'Roma Imperial'],
    conferencia: ['Spartak Tundra', 'Viktoria Puente', 'Fiorentina Verde', 'Basilea Cumbre', 'Partizan Sierra', 'Legia Río', 'Sturm Ladera']
  };
  const nuevas = () => Object.keys(COPAS).map(id => ({ id, ronda: 0, vivos: null, campeon: null, partidos: [] }));
  const barajar = (l, azar) => { l = l.slice(); for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(azar() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };

  /* Quién de tu liga juega cada una: lo que hayas elegido esta temporada; si no, por la clasificación anterior
     (1.º–5.º, 6.º–7.º y 8.º). La primera vez, los dos clubes de la máquina que van a por el título y el 4.º
     entran en Champions y el resto de sitios son para tus cuentas. */
  function plazas(m, tabla) {
    if (m.plazas && m.plazas.temporada === m.temporada) return m.plazas;
    let orden = m.ultimaTabla;
    if (!orden) {
      const de = meta => m.equipos.filter(e => !e.humano && e.meta === meta).map(e => e.id);
      const fuertes = de('el título').concat(de('el 4.º puesto'));
      const cuentas = tabla.filter(i => m.equipos[i].humano), resto = tabla.filter(i => !m.equipos[i].humano && !fuertes.includes(i));
      const resto3 = cuentas.slice(0, 3);
      orden = resto3.concat(fuertes, cuentas.slice(3), resto);
    }
    return { champions: orden.slice(0, 5), europa: orden.slice(5, 7), conferencia: orden.slice(7, 8) };
  }

  /* Los ocho participantes: en Copa entran siempre las cuentas; en Campeones, los cuatro mejores y cuatro de fuera. */
  function inscritos(m, id, tabla, azar) {
    const locales = m.equipos.filter(e => !e.extranjero);
    // Supercopa: primero y segundo de liga y finalistas de la Copa del Rey; si se repiten, entran los siguientes.
    if (id === 'supercopa') return barajar([...new Set((m.ultimaTabla || tabla).slice(0, 2).concat(m.ultimaRey || [], m.ultimaTabla || tabla))].slice(0, 4), azar);
    if (!PLAZAS[id]) {                           // las dos copas nacionales
      const humanos = locales.filter(e => e.humano).map(e => e.id).slice(0, 8);
      return barajar(humanos.concat(barajar(locales.filter(e => !e.humano).map(e => e.id), azar).slice(0, 8 - humanos.length)), azar);
    }
    const fuera = DE_FUERA[id].map(n => m.equipos.find(e => e.extranjero && e.nombre === n)).filter(Boolean).map(e => e.id);
    return barajar(plazas(m, tabla)[id].concat(fuera), azar);
  }

  /* Rondas que tocan después de la jornada de liga que acaba de jugarse. */
  function programar(m, tabla, azar) {
    const turnos = [];
    m.copas.forEach(c => {
      const fechas = m.calendario.length > 18 ? COPAS[c.id].largas : COPAS[c.id].fechas;
      if (c.campeon !== null || !(fechas[c.ronda] <= m.jornada)) return;     // si se quedó atrás, se juega ahora
      if (!c.vivos) c.vivos = inscritos(m, c.id, tabla, azar);
      const cruces = [];
      for (let i = 0; i + 1 < c.vivos.length; i += 2) cruces.push([c.vivos[i], c.vivos[i + 1]]);
      turnos.push({ copa: c.id, nombre: COPAS[c.id].nombre, fase: FASES[c.ronda + (COPAS[c.id].desde || 0)], cruces });
    });
    return turnos;
  }

  /* Decide quién pasa (con penaltis si hace falta) y devuelve el campeón si era la final. */
  function avanzar(m, partidos, azar) {
    const c = m.copas.find(x => x.id === m.ronda.copa);
    c.vivos = partidos.map(r => {
      let [a, b] = r.goles;
      if (a === b) {
        a = 3 + Math.floor(azar() * 3);
        b = a + (azar() < 0.5 ? -1 : 1);
        r.penaltis = [a, b];
      }
      r.pasa = a > b ? r.local : r.visitante;
      r.comp = `${m.ronda.nombre} · ${m.ronda.fase}`;
      return r.pasa;
    });
    c.partidos.push(...partidos.map(r => ({ fase: m.ronda.fase, local: r.local, visitante: r.visitante, goles: r.goles, penaltis: r.penaltis })));
    c.ronda++;
    if (c.vivos.length === 1) c.campeon = c.vivos[0];
    return c.campeon;
  }

  const api = { COPAS, FASES, EXTRANJEROS, nuevas, programar, avanzar, inscritos, plazas, PLAZAS, DE_FUERA };
  if (typeof module !== 'undefined') module.exports = api; else root.Copas = api;
})(this);

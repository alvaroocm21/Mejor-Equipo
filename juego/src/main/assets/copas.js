/* Competiciones por eliminatorias que se juegan entre jornadas de liga. */
(function (root) {
  'use strict';
  const COPAS = {
    rey: { nombre: 'Copa del Rey', fechas: [3, 9, 12], largas: [6, 18, 26], ronda: 500, titulo: 3000 },
    supercopa: { nombre: 'Supercopa', fechas: [5, 7], largas: [10, 14], ronda: 800, titulo: 2500, desde: 1 },
    champions: { nombre: 'Copa de Campeones', fechas: [4, 8, 14], largas: [8, 16, 30], ronda: 800, titulo: 5000 }
  };
  const FASES = ['Cuartos de final', 'Semifinal', 'Final'];
  const EXTRANJEROS = ['Olympique Aurora', 'Inter Boreal', 'Bayern Alpino', 'Sporting Atlántico', 'Ajax Canal', 'Dinamo Estepa'];
  const nuevas = () => Object.keys(COPAS).map(id => ({ id, ronda: 0, vivos: null, campeon: null, partidos: [] }));
  const barajar = (l, azar) => { l = l.slice(); for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(azar() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };

  /* Los ocho participantes: en Copa entran siempre las cuentas; en Campeones, los cuatro mejores y cuatro de fuera. */
  function inscritos(m, id, tabla, azar) {
    const locales = m.equipos.filter(e => !e.extranjero);
    // Supercopa: primero y segundo de liga y finalistas de la Copa del Rey; si se repiten, entran los siguientes.
    if (id === 'supercopa') return barajar([...new Set((m.ultimaTabla || tabla).slice(0, 2).concat(m.ultimaRey || [], m.ultimaTabla || tabla))].slice(0, 4), azar);
    if (id !== 'champions') {                   // las dos copas nacionales
      const humanos = locales.filter(e => e.humano).map(e => e.id).slice(0, 8);
      return barajar(humanos.concat(barajar(locales.filter(e => !e.humano).map(e => e.id), azar).slice(0, 8 - humanos.length)), azar);
    }
    const mejores = (m.ultimaTabla || tabla).slice(0, 4);
    return barajar(mejores.concat(barajar(m.equipos.filter(e => e.extranjero).map(e => e.id), azar).slice(0, 4)), azar);
  }

  /* Rondas que tocan después de la jornada de liga que acaba de jugarse. */
  function programar(m, tabla, azar) {
    const turnos = [];
    m.copas.forEach(c => {
      const fechas = m.calendario.length > 18 ? COPAS[c.id].largas : COPAS[c.id].fechas;
      if (c.campeon !== null || fechas[c.ronda] !== m.jornada) return;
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

  const api = { COPAS, FASES, EXTRANJEROS, nuevas, programar, avanzar, inscritos };
  if (typeof module !== 'undefined') module.exports = api; else root.Copas = api;
})(this);

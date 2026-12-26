/* Mundial de selecciones: grupos y eliminatorias, aparte de la liga del club. */
(function (root) {
  'use strict';
  const M = typeof module !== 'undefined' ? require('./engine.js') : root.Motor;
  const PAISES = [['España', '#c8102e', 80], ['Argentina', '#6cace4', 82], ['Francia', '#1f3a93', 81], ['Brasil', '#f4c300', 81],
    ['Alemania', '#222222', 78], ['Portugal', '#0a6b3b', 78], ['Italia', '#1565c0', 76], ['Inglaterra', '#b0b8c8', 78],
    ['Países Bajos', '#f36c21', 74], ['Bélgica', '#d32f2f', 72], ['Uruguay', '#4aa3df', 72], ['México', '#006847', 68],
    ['Japón', '#1b2a6b', 68], ['Marruecos', '#8e1b1b', 70], ['Estados Unidos', '#3c3b6e', 64], ['Canadá', '#d80621', 62]];
  const FASES = ['Fase de grupos', 'Cuartos de final', 'Semifinal', 'Final'];
  const PREMIO = { dinero: 3000, sobres: 2 };

  const barajar = (l, azar) => { l = l.slice(); for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(azar() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };

  /* Empieza un torneo dirigiendo a la selección elegida. */
  function crear(m, e, pais, azar) {
    azar = azar || Math.random;
    const equipos = PAISES.map(([nombre, color, media], i) => Object.assign(M.crearSeleccion(m, nombre, media), { id: i, color }));
    const mio = PAISES.findIndex(p => p[0] === pais);
    if (mio < 0) return null;
    equipos[mio].humano = true;
    const orden = barajar(equipos.map(x => x.id), azar);
    const grupos = [0, 1, 2, 3].map(g => orden.slice(g * 4, g * 4 + 4));
    e.mundial = { equipos, mio, grupos, fase: 0, jornada: 0, resultados: [], llave: [], campeon: null, fuera: false, temporada: m.temporada };
    return e.mundial;
  }

  const CALENDARIO = [[[0, 1], [2, 3]], [[0, 2], [3, 1]], [[3, 0], [1, 2]]];
  const partidosDe = w => w.fase === 0 ? [].concat(...w.grupos.map(g => CALENDARIO[w.jornada].map(([a, b]) => [g[a], g[b]]))) : w.llave;
  const miPartido = w => w.campeon !== null || w.fuera ? null : partidosDe(w).find(p => p.includes(w.mio)) || null;

  function tabla(w, grupo) {
    const t = grupo.map(id => ({ id, pj: 0, gf: 0, gc: 0, pts: 0 }));
    w.resultados.filter(r => r.fase === 0).forEach(r => [[r.local, 0], [r.visitante, 1]].forEach(([id, i]) => {
      const x = t.find(y => y.id === id);
      if (!x) return;
      const f = r.goles[i], c = r.goles[1 - i];
      x.pj++; x.gf += f; x.gc += c; x.pts += f > c ? 3 : f === c ? 1 : 0;
    }));
    return t.sort((a, b) => b.pts - a.pts || (b.gf - b.gc) - (a.gf - a.gc) || b.gf - a.gf || a.id - b.id);
  }

  /* Juega el turno entero. «mio» son los goles [míos, rival] si el partido se ha jugado a mano. */
  function jugar(m, e, mio, azar) {
    azar = azar || Math.random;
    const w = e.mundial;
    if (!w || w.campeon !== null) return null;
    const propio = miPartido(w), ganadores = [], jugados = [];
    partidosDe(w).forEach(([a, b]) => {
      let goles;
      if (mio && propio && a === propio[0] && b === propio[1]) goles = a === w.mio ? mio.slice() : [mio[1], mio[0]];
      else goles = M.simularPartido(m, w.equipos[a], w.equipos[b]).goles;
      const r = { fase: w.fase, local: a, visitante: b, goles };
      if (w.fase > 0) {
        if (goles[0] === goles[1]) { const x = 3 + Math.floor(azar() * 3); r.penaltis = [x, x + (azar() < 0.5 ? -1 : 1)]; }
        const [p, q] = r.penaltis || goles;
        ganadores.push(r.pasa = p > q ? a : b);
      }
      w.resultados.push(r);
      jugados.push(r);
    });
    const mia = jugados.find(r => r.local === w.mio || r.visitante === w.mio);
    if (w.fase === 0) {
      if (++w.jornada === 3) {
        const [A, B, C, D] = w.grupos.map(g => tabla(w, g).slice(0, 2).map(x => x.id));
        w.llave = [[A[0], B[1]], [C[0], D[1]], [B[0], A[1]], [D[0], C[1]]];
        w.fase = 1;
        w.fuera = !w.llave.some(p => p.includes(w.mio));
      }
    } else {
      if (mia && mia.pasa !== w.mio) w.fuera = true;
      if (ganadores.length === 1) {
        w.campeon = ganadores[0];
        if (w.campeon === w.mio && e.mundialGanado !== m.temporada) {
          e.mundialGanado = m.temporada;                       // premio, una vez por temporada
          e.dinero += PREMIO.dinero;
          e.sobres += PREMIO.sobres;
          e.copas = (e.copas || []).concat({ temporada: m.temporada, nombre: 'Mundial con ' + w.equipos[w.mio].nombre });
        }
      } else {
        w.llave = [];
        for (let i = 0; i < ganadores.length; i += 2) w.llave.push([ganadores[i], ganadores[i + 1]]);
        w.fase++;
      }
    }
    return mia || null;
  }

  const api = { PAISES, FASES, PREMIO, crear, jugar, miPartido, partidosDe, tabla };
  if (typeof module !== 'undefined') module.exports = api; else root.Mundial = api;
})(this);

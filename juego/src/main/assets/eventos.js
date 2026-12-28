/* Eventos especiales: partidos sueltos con premio. Cada jornada salen unos distintos, además del clásico. */
(function (root) {
  'use strict';
  const M = typeof module !== 'undefined' ? require('./engine.js') : root.Motor;
  const D = typeof module !== 'undefined' ? require('./dex.js') : root.Dex;
  const ev = (id, nombre, texto, equipo, color, media, dinero, sobres, filtro) => ({ id, nombre, texto, equipo, color, media, dinero, sobres, filtro });
  const deTipo = t => x => x.tipo === t || x.tipo2 === t;
  const LISTA = [
    ev('leyendas', 'Noche de leyendas', 'Once criaturas legendarias. Si ganas, lo recordarán años.', 'Leyendas Eternas', '#b8860b', 92, 2500, 2, x => x.rareza === 3),
    ev('galacticos', 'Los galácticos', 'El equipo más caro que se ha visto.', 'Galácticos', '#ffffff', 88, 2000, 1),
    ev('fuego', 'Derbi del volcán', 'Todos sus jugadores son de fuego.', 'Atlético Caldera', '#ee8130', 72, 900, 0, deTipo('fuego')),
    ev('agua', 'Copa del puerto', 'Juegan bajo la lluvia, y son todos de agua.', 'Puerto Marea', '#6390f0', 72, 900, 0, deTipo('agua')),
    ev('planta', 'Festival de primavera', 'El césped juega con ellos.', 'Deportivo Brote', '#7ac74c', 72, 900, 0, deTipo('hoja')),
    ev('electrico', 'Partido bajo los focos', 'Rapidísimos y eléctricos.', 'Voltaje CF', '#f2c81e', 75, 1000, 0, deTipo('rayo')),
    ev('dragones', 'La guarida', 'Un equipo entero de dragones.', 'Real Guarida', '#6f35fc', 82, 1600, 1, deTipo('dragon')),
    ev('fantasmas', 'Noche de fantasmas', 'El estadio está vacío… o eso parece.', 'Ánimas FC', '#735797', 78, 1200, 0, deTipo('espectro')),
    ev('hielo', 'Partido en la nieve', 'Balón naranja y mucho frío.', 'Glaciares del Norte', '#96d9d6', 74, 1000, 0, deTipo('hielo')),
    ev('acero', 'El muro', 'Nadie les ha marcado este mes.', 'Fundición United', '#8f8fb0', 79, 1300, 0, deTipo('metal')),
    ev('canteranos', 'Torneo de la cantera', 'Chavales con ganas. Rival asequible.', 'Juveniles del Barrio', '#2e9e58', 56, 500, 0),
    ev('benefico', 'Partido benéfico', 'La recaudación es para el barrio y para ti.', 'Amigos de la Peña', '#d685ad', 62, 700, 0),
    ev('estrellas', 'Partido de las estrellas', 'Los mejores de la liga, juntos contra ti.', 'Estrellas de la Liga', '#2f7fe0', 85, 1800, 1),
    ev('gira', 'Gira de verano', 'Un grande extranjero te invita.', 'Sporting Océano', '#0f9aa8', 80, 1500, 0),
    ev('bestias', 'Choque de colosos', 'Fuerza bruta en cada puesto.', 'Titanes', '#c22e28', 84, 1700, 1, deTipo('fuerza')),
    ev('hadas', 'Gala benéfica de hadas', 'Juegan precioso y no perdonan.', 'Jardín Encantado', '#d685ad', 76, 1100, 0, deTipo('luz'))
  ];

  const clave = m => M.claveJornada(m) + (m.ronda ? '-' + m.ronda.copa : '');

  function elegirRival(m, e) {
    const x = m.equipos[e.rival];
    if (x && x !== e && !x.extranjero) return x;            // puede ser un club u otra cuenta tuya
    const libres = m.equipos.filter(q => !q.humano && !q.extranjero);
    const mejor = libres.slice().sort((a, b) => M.fuerza(b).media - M.fuerza(a).media)[0] || m.equipos.find(q => q !== e);
    e.rival = mejor.id;
    return mejor;
  }

  /* Los eventos de esta jornada: el clásico y cuatro más. */
  function disponibles(m, e) {
    const r = elegirRival(m, e);
    const clasico = ev('clasico', 'El Clásico', 'Contra tu gran rival. La ciudad se paraliza.', r.nombre, '#d9283f', 0, 1500, 1);
    let s = [...clave(m)].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 100003, 11);
    const bolsa = LISTA.slice(), hoy = [];
    while (hoy.length < 4) { s = (s * 48271) % 2147483647; hoy.push(bolsa.splice(s % bolsa.length, 1)[0]); }
    return [clasico].concat(hoy).map(x => Object.assign({ hecho: (e.eventos || {})[x.id] && e.eventos[x.id].clave === clave(m) ? e.eventos[x.id] : null }, x));
  }

  function rival(m, e, x) {
    if (x.id === 'clasico') {
      const r = elegirRival(m, e);
      // Contra otra cuenta tuya se juega con una copia: respeta su once y no le cambia nada.
      if (r.humano) return JSON.parse(JSON.stringify(r));
      M.autoAlinear(r);
      return r;
    }
    const r = M.crearEspecial(m, x.equipo, x.media, x.filtro);
    r.color = x.color;
    return r;
  }

  /* Anota el resultado y paga el premio: entero al ganar, medio dinero con empate. */
  function resolver(m, e, id, goles) {
    const x = disponibles(m, e).find(y => y.id === id);
    if (!x || x.hecho) return { error: 'Ese evento ya está jugado. Vuelve la próxima jornada.' };
    const dif = goles[0] - goles[1];
    const dinero = dif > 0 ? x.dinero : dif === 0 ? Math.round(x.dinero / 2) : 0, sobres = dif > 0 ? x.sobres : 0;
    e.dinero += dinero;
    e.sobres += sobres;
    if (id === 'clasico') e.aficion = Math.max(0, Math.min(100, e.aficion + (dif > 0 ? 8 : dif < 0 ? -6 : 0)));
    e.eventos = e.eventos || {};
    e.eventos[id] = { clave: clave(m), goles: goles.slice() };
    return { dinero, sobres, dif };
  }

  function simular(m, e, id) {
    const x = disponibles(m, e).find(y => y.id === id);
    if (!x || x.hecho) return { error: 'Ese evento ya está jugado. Vuelve la próxima jornada.' };
    const r = rival(m, e, x);
    const antes = e.plantilla.concat(r.plantilla).map(b => [b, b.goles]);      // no cuentan para la liga
    const goles = M.simularPartido(m, e, r).goles;
    antes.forEach(([b, g]) => { b.goles = g; });
    return Object.assign({ goles }, resolver(m, e, id, goles));
  }

  const api = { LISTA, disponibles, rival, resolver, simular, elegirRival };
  if (typeof module !== 'undefined') module.exports = api; else root.Eventos = api;
})(this);

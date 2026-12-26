/* Partido jugable en tiempo real. Solo reglas (sin pantalla) para poder probarlo con Node.
   El equipo del usuario es el lado 0 y siempre ataca hacia arriba. */
(function (root) {
  'use strict';
  const M = typeof module !== 'undefined' ? require('./engine.js') : root.Motor;
  const W = 180, H = 270, DURACION = 180;           // segundos de juego para los 90 minutos
  const DUELO = {
    ataque: { fuerza: 'Fuerza', amago: 'Amago', carrera: 'Carrera' },
    defensa: { cortar: 'Cortar', entrada: 'Entrada', aguante: 'Aguantar' },
    gana: { fuerza: 'cortar', amago: 'entrada', carrera: 'aguante' },      // ataque -> defensa a la que gana
    pierde: { fuerza: 'aguante', amago: 'cortar', carrera: 'entrada' }
  };
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const acotar = (v, a, b) => Math.max(a, Math.min(b, v));
  const porteria = lado => ({ x: W / 2, y: lado ? H - 3 : 3 });   // la que ATACA ese lado

  function crear(mundo, miId, rivalId, azar, auto) {
    azar = azar || Math.random;
    const jugadores = [];
    [mundo.equipos[miId], mundo.equipos[rivalId]].forEach((e, lado) => {
      const hs = M.huecos(e);
      M.once(e).forEach(x => {
        const px = hs[x.hueco].x / 100 * W, py = hs[x.hueco].y / 100 * H;
        const casa = lado ? { x: W - px, y: H - py } : { x: px, y: py };
        const [atq, def, vel] = M.atributos(x.b), cansancio = 0.75 + x.b.energia / 400;
        jugadores.push({ n: jugadores.length, lado, bicho: x.b, por: x.puesto === 'POR', casa, x: casa.x, y: casa.y,
          atq, def, vel: (13 + vel * 0.2) * cansancio, ruta: null, parado: 0, presiona: 0 });
      });
    });
    const s = { jugadores, balon: { x: W / 2, y: H / 2 }, dueno: null, vuelo: null, tiempo: 0, goles: [0, 0], cronica: [],
      estado: 'juego', duelo: null, barra: null, texto: '', espera: 0, pensar: 1, libreDuelo: 1 };

    const minuto = () => Math.min(90, Math.floor(s.tiempo / DURACION * 90));
    const del = lado => jugadores.filter(p => p.lado === lado);
    const cercanos = (punto, lado, n) => del(lado).filter(p => !p.por && !p.parado).sort((a, b) => dist(a, punto) - dist(b, punto)).slice(0, n);
    const manda = lado => lado === 0 && !auto;       // ¿lo decide la persona?

    function coger(p) {
      s.dueno = p; s.vuelo = null; p.ruta = null; s.pensar = p.por && manda(p.lado) ? 3 : 0.5 + azar() * 0.6;
      s.libreDuelo = Math.max(s.libreDuelo, 0.45);
    }

    function saque(lado) {
      jugadores.forEach(p => { p.x = p.casa.x; p.y = p.casa.y; p.ruta = null; p.parado = 0; p.presiona = 0; });
      const d = del(lado).filter(p => !p.por).sort((a, b) => dist(a, { x: W / 2, y: H / 2 }) - dist(b, { x: W / 2, y: H / 2 }))[0];
      d.x = W / 2; d.y = H / 2;
      coger(d);
      s.balon.x = d.x; s.balon.y = d.y;
      s.libreDuelo = 1.5;
    }

    function pasar(destino, alto, receptor) {
      const p = s.dueno;
      if (!p) return false;
      const fin = { x: acotar(destino.x, 4, W - 4), y: acotar(destino.y, 4, H - 4) };
      s.vuelo = { tipo: 'pase', origen: { x: p.x, y: p.y }, fin, alto: !!alto, receptor, lado: p.lado, de: p, v: alto ? 80 : 120,
        largo: Math.max(1, dist(p, fin)), probados: new Set() };
      s.dueno = null;
      return true;
    }

    const distanciaTiro = p => dist(p, porteria(p.lado));

    function lanzar(p, precision) {
      const meta = porteria(p.lado);
      const portero = del(1 - p.lado).find(q => q.por);
      const prob = acotar(0.05 + 0.45 * precision + (p.atq - (portero ? portero.def : 40)) / 200 - distanciaTiro(p) / 300, 0.03, 0.7);
      const fuera = precision < 0.2;
      const gol = !fuera && azar() < prob;
      const x = fuera ? meta.x + (azar() < 0.5 ? -34 : 34) : meta.x + (azar() - 0.5) * 32;
      s.vuelo = { tipo: 'tiro', origen: { x: p.x, y: p.y }, fin: { x, y: meta.y }, v: 190, largo: 1, lado: p.lado, de: p, gol, fuera, portero };
      s.dueno = null; s.estado = 'juego'; s.barra = null;
    }

    function disparar() {
      const p = s.dueno;
      if (s.estado !== 'juego' || !p || p.lado !== 0 || distanciaTiro(p) > 120) return false;
      s.estado = 'barra';
      s.barra = { quien: p, pos: 0, dir: 1, v: 1.1 + distanciaTiro(p) / 120 };
      return true;
    }
    const detenerBarra = () => {
      if (s.estado !== 'barra') return;
      lanzar(s.barra.quien, 1 - Math.abs(s.barra.pos - 0.5) * 2);
    };

    function empezarDuelo(a, d) {
      s.duelo = { atacante: a, defensor: d, mio: manda(a.lado) ? 'ataque' : manda(d.lado) ? 'defensa' : null };
      s.estado = 'duelo';
      if (!s.duelo.mio) elegir(null);
    }

    /* Resuelve el duelo. `opcion` es la elegida por la persona. */
    function elegir(opcion) {
      if (s.estado !== 'duelo') return null;
      const { atacante: a, defensor: d, mio } = s.duelo;
      const al = obj => { const k = Object.keys(obj); return k[Math.floor(azar() * k.length)]; };
      const atq = mio === 'ataque' ? opcion : al(DUELO.ataque);
      const def = mio === 'defensa' ? opcion : al(DUELO.defensa);
      let ganaAtaque;
      if (DUELO.gana[atq] === def) ganaAtaque = azar() < 0.9;
      else if (DUELO.pierde[atq] === def) ganaAtaque = azar() < 0.1;
      else ganaAtaque = azar() < acotar(0.5 + (a.atq - d.def) / 60, 0.15, 0.85);
      const gana = ganaAtaque ? a : d, pierde = ganaAtaque ? d : a;
      pierde.parado = 1.4; pierde.ruta = null; pierde.presiona = 0;
      s.duelo = null; s.estado = 'juego'; s.libreDuelo = 0.7;
      if (!ganaAtaque) coger(d);
      const res = { atq, def, gana };
      s.texto = `${DUELO.ataque[atq]} contra ${DUELO.defensa[def]}: ¡${gana.bicho.nombre}!`;
      s.espera = 1.2;
      return res;
    }

    /* Órdenes de la persona. */
    const correr = (p, ruta) => { if (p.lado === 0) p.ruta = ruta.slice(); };
    const presionar = rival => cercanos(rival, 0, 2).forEach(p => { p.presiona = 3; p.ruta = null; });

    function mover(p, x, y, dt, factor) {
      const d = Math.hypot(x - p.x, y - p.y), paso = p.vel * (factor || 1) * dt;
      if (d <= paso) { p.x = x; p.y = y; return true; }
      p.x += (x - p.x) / d * paso; p.y += (y - p.y) / d * paso;
      return false;
    }

    function pensarRival(p) {
      const meta = porteria(p.lado), rivales = del(1 - p.lado);
      const agobio = rivales.some(q => !q.parado && dist(p, q) < 22);
      if (distanciaTiro(p) < 55 && azar() < 0.6) return lanzar(p, 0.3 + azar() * 0.6);
      if (agobio || azar() < 0.4) {
        const libre = q => Math.min(...rivales.map(r => dist(q, r)));
        const nota = q => (dist(p, meta) - dist(q, meta)) * 0.6 + libre(q) - dist(p, q) * 0.15 + azar() * 25;
        const q = del(p.lado).filter(x => x !== p && !x.por).sort((a, b) => nota(b) - nota(a))[0];
        if (q) pasar({ x: q.x, y: q.y + (p.lado ? 8 : -8) }, dist(p, q) > 80, q);
      }
      s.pensar = 0.5 + azar() * 0.8;
    }

    function actualizar(dt) {
      if (s.estado === 'fin' || s.estado === 'duelo') return;
      if (s.estado === 'barra') {
        const b = s.barra;
        b.pos += b.dir * b.v * dt;
        if (b.pos > 1) { b.pos = 1; b.dir = -1; }
        if (b.pos < 0) { b.pos = 0; b.dir = 1; }
        return;
      }
      if (s.espera > 0) { s.espera -= dt; if (s.espera <= 0) s.texto = ''; }
      if (s.estado === 'gol') {
        if (s.espera <= 0) { s.estado = 'juego'; saque(s.saca); }
        return;
      }
      s.tiempo += dt;
      s.libreDuelo -= dt;
      if (s.tiempo >= DURACION && !(s.vuelo && s.vuelo.tipo === 'tiro')) { s.estado = 'fin'; s.texto = 'Final del partido'; return; }

      const due = s.dueno, vuelo = s.vuelo;
      const atacando = due ? due.lado : vuelo ? vuelo.lado : -1;
      // Quién va a por el balón en cada equipo.
      const cazan = [new Set(), new Set()];
      [0, 1].forEach(l => {
        if (atacando !== l && !(vuelo && vuelo.tipo === 'tiro')) cercanos(s.balon, l, 2).forEach(p => cazan[l].add(p));
      });

      jugadores.forEach(p => {
        p.parado = Math.max(0, p.parado - dt);
        p.presiona = Math.max(0, p.presiona - dt);
        if (p.parado) return;
        const meta = porteria(p.lado);
        if (p.por) {
          const linea = p.lado ? 12 : H - 12;
          if (p === due) return;
          if (!due && !(vuelo && vuelo.tipo === 'tiro') && dist(p, s.balon) < 30) mover(p, s.balon.x, s.balon.y, dt);
          else mover(p, acotar(s.balon.x, W / 2 - 22, W / 2 + 22), linea, dt);
          return;
        }
        if (p.ruta) {
          const d = p.ruta[0];
          if (mover(p, d.x, d.y, dt, p === due ? 0.85 : 1.1)) p.ruta.shift();
          if (!p.ruta.length) p.ruta = null;
        } else if (p === due) {
          if (!manda(p.lado)) mover(p, p.x + Math.sin(s.tiempo * 2 + p.n) * 20, meta.y, dt, 0.7);
          else mover(p, p.x, meta.y, dt, 0.18);          // conduce despacio hasta que le digas qué hacer
        } else if (vuelo && vuelo.receptor === p) {
          mover(p, vuelo.fin.x, vuelo.fin.y, dt, 1.15);
        } else if (p.presiona && due && due.lado !== p.lado) {
          mover(p, due.x, due.y, dt, 1.15);
        } else if (cazan[p.lado].has(p)) {
          mover(p, s.balon.x, s.balon.y, dt, manda(p.lado) ? 0.95 : 1.05);
        } else {
          const avance = atacando === p.lado ? 38 : -12;
          const y = p.casa.y + (p.lado ? avance : -avance) + (s.balon.y - H / 2) * 0.3;
          mover(p, p.casa.x + (s.balon.x - p.casa.x) * 0.2 + Math.sin(s.tiempo + p.n) * 6, acotar(y, 18, H - 18), dt, 0.75);
        }
        p.x = acotar(p.x, 4, W - 4); p.y = acotar(p.y, 4, H - 4);
      });

      if (due) {
        s.balon.x = due.x; s.balon.y = due.y + (due.lado ? 6 : -6);
        if (s.libreDuelo <= 0 && !due.por) {
          const d = del(1 - due.lado).find(q => !q.por && !q.parado && dist(q, due) < 11);
          if (d) return empezarDuelo(due, d);
        }
        if (!manda(due.lado) || due.por) { s.pensar -= dt; if (s.pensar <= 0) pensarRival(due); }   // tu portero saca solo si tardas
      } else if (vuelo) {
        const d = dist(s.balon, vuelo.fin), paso = vuelo.v * dt;
        if (d > paso) { s.balon.x += (vuelo.fin.x - s.balon.x) / d * paso; s.balon.y += (vuelo.fin.y - s.balon.y) / d * paso; }
        else { s.balon.x = vuelo.fin.x; s.balon.y = vuelo.fin.y; }
        if (vuelo.tipo === 'tiro') {
          if (d <= paso) finTiro(vuelo);
          else if (!vuelo.gol && !vuelo.fuera && vuelo.portero && d < 16) coger(vuelo.portero);
        } else {
          const hecho = 1 - dist(s.balon, vuelo.fin) / vuelo.largo;
          if (!vuelo.alto || hecho > 0.82) {
            for (const q of jugadores) {
              if (q === vuelo.de || q.parado || dist(q, s.balon) > 7) continue;
              if (q.lado === vuelo.lado) { if (hecho > 0.2) return coger(q); continue; }
              if (vuelo.probados.has(q)) continue;
              vuelo.probados.add(q);
              if (azar() < 0.2 + q.def / 250) return coger(q);
            }
          }
          if (d <= paso) s.vuelo = null;                  // balón suelto
        }
      } else {
        const q = jugadores.find(p => !p.parado && dist(p, s.balon) < 7);
        if (q) coger(q);
      }
    }

    function finTiro(v) {
      if (v.gol) {
        s.goles[v.lado]++;
        s.cronica.push({ minuto: Math.max(1, minuto()), lado: v.lado, id: v.de.bicho.id, autor: v.de.bicho.nombre });
        s.estado = 'gol'; s.texto = '¡GOL! ' + v.de.bicho.nombre; s.espera = 2.2; s.saca = 1 - v.lado; s.vuelo = null;
      } else {
        s.texto = v.fuera ? '¡Fuera!' : '¡Paradón!'; s.espera = 1.2;
        if (v.portero) { v.portero.x = W / 2; v.portero.y = v.portero.casa.y; coger(v.portero); s.pensar = 1; }
        else s.vuelo = null;
      }
    }

    saque(0);
    return Object.assign(s, { actualizar, pasar, disparar, detenerBarra, elegir, correr, presionar, minuto, distanciaTiro });
  }

  const api = { W, H, DURACION, DUELO, porteria, crear };
  if (typeof module !== 'undefined') module.exports = api; else root.Juego = api;
})(this);

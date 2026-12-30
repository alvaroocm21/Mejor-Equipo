/* Repetición animada de un partido ya simulado: los goles salen en su minuto. */
(function () {
  'use strict';
  const M = window.Motor, W = 180, H = 270;
  let activo = null;

  function parar() { if (activo) cancelAnimationFrame(activo.id); activo = null; }

  function ver(canvas, mundo, r, alCambiar) {
    parar();
    const g = canvas.getContext('2d');
    const equipos = [mundo.equipos[r.local], mundo.equipos[r.visitante]];
    const colores = equipos.map((e, i) => e.humano ? e.color : i ? '#f4f1e6' : '#d8434f');
    if (colores[0].toLowerCase() === colores[1].toLowerCase()) colores[1] = '#222244';
    const jugadores = [];
    equipos.forEach((e, i) => {
      const h = M.huecos(e);
      M.once(e).forEach(x => {
        const px = h[x.hueco].x / 100 * W, py = h[x.hueco].y / 100 * H;
        const casa = i ? { x: W - px, y: H - py } : { x: px, y: py };   // el local ataca hacia arriba
        jugadores.push({ i, casa, x: casa.x, y: casa.y, por: x.puesto === 'POR' });
      });
    });
    const balon = { x: W / 2, y: H / 2 };
    const est = { minuto: 0, goles: [0, 0], rapido: 1, dueno: jugadores[5], vuelo: null, pausa: 0, siguiente: 0, texto: '', id: 0, cambio: 0, aviso: '', avisoT: 0 };
    activo = est;
    let antes = null, espera = 0;
    const meta = i => ({ x: W / 2, y: i ? H - 4 : 4 });
    const hacia = (o, x, y, v) => {
      const d = Math.hypot(x - o.x, y - o.y);
      if (d <= v) { o.x = x; o.y = y; return true; }
      o.x += (x - o.x) / d * v; o.y += (y - o.y) / d * v;
      return false;
    };
    const pase = (destino, v) => { est.vuelo = { destino, v }; est.dueno = null; };

    function paso(dt) {
      if (est.pausa > 0) {
        est.pausa -= dt;
        jugadores.forEach(p => hacia(p, p.casa.x, p.casa.y, 60 * dt));
        if (est.pausa <= 0) { est.texto = ''; balon.x = W / 2; balon.y = H / 2; est.dueno = jugadores.find(p => p.i !== est.ultimo && !p.por); est.vuelo = null; }
        return;
      }
      est.minuto = Math.min(90, est.minuto + dt * 2.6);
      est.avisoT -= dt;
      const c = (r.cambios || [])[est.cambio];
      if (c && est.minuto >= c.minuto) { est.aviso = 'Entra ' + c.nEntra; est.avisoT = 1.5; est.cambio++; }
      const gol = r.cronica[est.siguiente];
      const toca = gol && est.minuto >= gol.minuto ? (gol.equipo === r.local ? 0 : 1) : null;
      if (toca !== null && !(est.vuelo && est.vuelo.gol)) {
        pase({ ...meta(toca), gol: true, i: toca, autor: gol.autor }, 150);
        est.vuelo.gol = true;
      }
      if (est.vuelo) {
        const d = est.vuelo.destino;
        if (hacia(balon, d.x, d.y, est.vuelo.v * dt)) {
          if (est.vuelo.gol) {
            est.goles[d.i]++; est.siguiente++; est.ultimo = d.i; est.pausa = 1.8;
            est.texto = '¡GOL! ' + d.autor;
          } else est.dueno = d;
          est.vuelo = null;
        }
      } else if (est.dueno) {
        const p = est.dueno, m = meta(p.i);
        hacia(p, m.x + Math.sin(est.minuto) * 40, m.y, (p.por ? 4 : 22) * dt);
        balon.x = p.x; balon.y = p.y + (p.i ? 5 : -5);
        espera -= dt;
        if (espera <= 0) {
          espera = 0.4 + Math.random() * 0.7;
          const mismo = Math.random() < 0.75 ? p.i : 1 - p.i;
          const cerca = jugadores.filter(q => q !== p && q.i === mismo)
            .sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y)).slice(0, 4);
          pase(cerca[Math.floor(Math.random() * cerca.length)], 110);
        }
      }
      jugadores.forEach((p, n) => {
        if (p === est.dueno) return;
        const tira = p.por ? 0.04 : 0.3;
        hacia(p, p.casa.x + (balon.x - p.casa.x) * tira + Math.sin(est.minuto * 2 + n) * 5,
          p.casa.y + (balon.y - p.casa.y) * tira + Math.cos(est.minuto * 1.7 + n) * 5, 30 * dt);
      });
    }

    function dibujar() {
      for (let y = 0, i = 0; y < H; y += 27, i++) { g.fillStyle = i % 2 ? '#4fae4f' : '#5cbf58'; g.fillRect(0, y, W, 27); }
      g.strokeStyle = '#e8f7e4'; g.lineWidth = 1;
      g.strokeRect(5.5, 5.5, W - 11, H - 11); g.strokeRect(5.5, H / 2, W - 11, 0.5);
      g.beginPath(); g.arc(W / 2, H / 2, 24, 0, 7); g.stroke();
      g.strokeRect(45.5, 5.5, 89, 36); g.strokeRect(45.5, H - 41.5, 89, 36);
      g.fillStyle = '#fff'; g.fillRect(70, 0, 40, 4); g.fillRect(70, H - 4, 40, 4);
      jugadores.slice().sort((a, b) => a.y - b.y).forEach(p => {
        const x = Math.round(p.x) - 4, y = Math.round(p.y) - 7;
        g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x, y + 12, 9, 2);
        g.fillStyle = '#2a1c3f'; g.fillRect(x + 1, y - 1, 7, 7); g.fillRect(x - 1, y + 5, 11, 6); g.fillRect(x + 1, y + 10, 3, 3); g.fillRect(x + 5, y + 10, 3, 3);
        g.fillStyle = '#f2c79b'; g.fillRect(x + 2, y, 5, 5);
        g.fillStyle = p.por ? '#ffd04a' : colores[p.i]; g.fillRect(x, y + 6, 9, 4);
      });
      g.fillStyle = '#2a1c3f'; g.fillRect(balon.x - 3, balon.y - 3, 6, 6);
      g.fillStyle = '#fff'; g.fillRect(balon.x - 2, balon.y - 2, 4, 4);
      if (!est.texto && est.avisoT > 0) {
        g.fillStyle = '#2a1c3f'; g.fillRect(0, H - 22, W, 18);
        g.fillStyle = '#fff'; g.font = 'bold 10px Pixel, monospace'; g.textAlign = 'center';
        g.fillText('🔁 ' + est.aviso, W / 2, H - 9);
      }
      if (est.texto) {
        g.fillStyle = '#2a1c3f'; g.fillRect(0, H / 2 - 18, W, 36);
        g.fillStyle = '#ffd04a'; g.font = 'bold 15px Pixel, monospace'; g.textAlign = 'center';
        g.fillText(est.texto, W / 2, H / 2 + 5);
      }
    }

    function cuadro(t) {
      if (activo !== est) return;
      const dt = antes === null ? 0 : Math.min(0.05, (t - antes) / 1000);
      antes = t;
      for (let k = 0; k < est.rapido; k++) paso(dt);
      dibujar();
      const fin = est.minuto >= 90 && est.siguiente >= r.cronica.length && est.pausa <= 0;
      alCambiar(Math.floor(est.minuto), est.goles, fin);
      if (!fin) est.id = requestAnimationFrame(cuadro);
    }
    est.id = requestAnimationFrame(cuadro);
    return {
      acelerar: () => (est.rapido = est.rapido === 1 ? 4 : 1),
      saltar: () => { est.minuto = 90; est.goles = r.goles.slice(); est.siguiente = r.cronica.length; est.pausa = 0; est.texto = ''; est.cambio = (r.cambios || []).length; est.avisoT = 0; }
    };
  }

  window.Partido = { ver, parar };
})();

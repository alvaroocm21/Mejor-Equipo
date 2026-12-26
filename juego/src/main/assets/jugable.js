/* Pantalla del partido jugable: dibujo y controles táctiles. */
(function () {
  'use strict';
  const J = window.Juego, A = window.Arte;
  const W = J.W, H = J.H;
  let actual = null;

  function parar() { if (actual) cancelAnimationFrame(actual.id); actual = null; }

  function jugar(caja, mundo, miId, rivalId, alAcabar) {
    parar();
    const s = J.crear(mundo, miId, rivalId);
    const nombres = [mundo.equipos[miId].nombre, mundo.equipos[rivalId].nombre];
    const canvas = caja.querySelector('canvas'), g = canvas.getContext('2d');
    const panel = caja.querySelector('#duelo'), marcador = caja.querySelector('#goles'), reloj = caja.querySelector('#minuto');
    const fotos = s.jugadores.map(p => Object.assign(new Image(), { src: A.criatura(p.bicho) }));
    const est = { id: 0, pausa: true, gesto: null, panel: '' };
    actual = est;
    let antes = null;

    const punto = ev => {
      const r = canvas.getBoundingClientRect();
      return { x: (ev.clientX - r.left) / r.width * W, y: (ev.clientY - r.top) / r.height * H };
    };
    const cerca = (pt, lado, radio) => s.jugadores.filter(p => p.lado === lado)
      .map(p => [Math.hypot(p.x - pt.x, p.y - pt.y), p]).filter(x => x[0] < radio).sort((a, b) => a[0] - b[0]).map(x => x[1])[0];

    canvas.onpointerdown = ev => {
      ev.preventDefault();
      if (est.pausa) { est.pausa = false; return; }
      if (s.estado === 'barra') { s.detenerBarra(); return; }
      if (s.estado !== 'juego') return;
      try { canvas.setPointerCapture(ev.pointerId); } catch (e) { /* sin captura */ }
      const pt = punto(ev);
      est.gesto = { t: performance.now(), inicio: pt, quien: cerca(pt, 0, 13), ruta: [pt], largo: 0 };
    };
    canvas.onpointermove = ev => {
      const o = est.gesto;
      if (!o) return;
      const pt = punto(ev), u = o.ruta[o.ruta.length - 1], d = Math.hypot(pt.x - u.x, pt.y - u.y);
      if (d > 5) { o.ruta.push(pt); o.largo += d; }
    };
    canvas.onpointercancel = () => { est.gesto = null; };
    canvas.onpointerup = ev => {
      const o = est.gesto;
      est.gesto = null;
      if (!o || s.estado !== 'juego') return;
      const pt = punto(ev), mio = s.dueno && s.dueno.lado === 0;
      if (o.largo > 10) {                                 // arrastrar: carrera
        if (o.quien) s.correr(o.quien, o.ruta.slice(1));
        return;
      }
      const alto = performance.now() - o.t > 350;
      const rival = cerca(pt, 1, 11), amigo = cerca(pt, 0, 12);
      if (mio && pt.y < 24 && Math.abs(pt.x - W / 2) < 40) { if (!s.disparar()) s.texto = 'Demasiado lejos', s.espera = 1; return; }
      if (mio) {
        if (amigo && amigo !== s.dueno) s.pasar({ x: amigo.x, y: amigo.y - 4 }, alto, amigo);
        else if (!amigo) s.pasar(pt, alto, s.jugadores.filter(p => p.lado === 0 && p !== s.dueno && !p.por)
          .sort((a, b) => Math.hypot(a.x - pt.x, a.y - pt.y) - Math.hypot(b.x - pt.x, b.y - pt.y))[0]);
      } else if (rival) s.presionar(rival);
      else {
        const p = s.jugadores.filter(x => x.lado === 0 && !x.por).sort((a, b) => Math.hypot(a.x - pt.x, a.y - pt.y) - Math.hypot(b.x - pt.x, b.y - pt.y))[0];
        s.correr(p, [pt]);
      }
    };

    panel.onclick = ev => {
      const b = ev.target.closest('button[data-duelo]');
      if (b) s.elegir(b.dataset.duelo);
    };

    function pintarPanel() {
      const tipo = s.estado === 'duelo' && s.duelo.mio ? s.duelo.mio : s.estado === 'barra' ? 'barra' : s.estado === 'fin' ? 'fin' : '';
      if (tipo === est.panel) return;
      est.panel = tipo;
      let h = '';
      if (tipo === 'ataque' || tipo === 'defensa') {
        const yo = tipo === 'ataque' ? s.duelo.atacante : s.duelo.defensor, otro = tipo === 'ataque' ? s.duelo.defensor : s.duelo.atacante;
        const pista = tipo === 'ataque' ? 'Fuerza gana a Cortar · Amago a Entrada · Carrera a Aguantar' : 'Aguantar gana a Fuerza · Cortar a Amago · Entrada a Carrera';
        h = `<div class="panel"><h2>¡Duelo! ${yo.bicho.nombre} contra ${otro.bicho.nombre}</h2><div class="fila">` +
          Object.entries(J.DUELO[tipo]).map(([k, t]) => `<button class="amarillo crece" data-duelo="${k}">${t}</button>`).join('') +
          `</div><div class="suave">${pista}</div></div>`;
      }
      if (tipo === 'barra') h = '<div class="panel"><h2>Toca el campo cuando la marca esté en el verde</h2></div>';
      if (tipo === 'fin') h = `<button class="verde ancho" data-a="acabar">Terminar partido (${s.goles[0]} - ${s.goles[1]})</button>`;
      panel.innerHTML = h;
      if (tipo === 'fin') alAcabar(s);
    }

    function dibujar() {
      g.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
      g.imageSmoothingEnabled = false;
      for (let y = 0, i = 0; y < H; y += 27, i++) { g.fillStyle = i % 2 ? '#4fae4f' : '#5cbf58'; g.fillRect(0, y, W, 27); }
      g.strokeStyle = '#e8f7e4'; g.lineWidth = 0.8;
      g.strokeRect(4, 4, W - 8, H - 8); g.strokeRect(4, H / 2, W - 8, 0.2);
      g.beginPath(); g.arc(W / 2, H / 2, 24, 0, 7); g.stroke();
      g.strokeRect(45, 4, 90, 36); g.strokeRect(45, H - 40, 90, 36);
      g.fillStyle = '#fff'; g.fillRect(70, 0, 40, 4); g.fillRect(70, H - 4, 40, 4);
      const linea = (pts, color) => {
        g.strokeStyle = color; g.lineWidth = 1.5; g.setLineDash([4, 3]);
        g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)); g.stroke(); g.setLineDash([]);
      };
      s.jugadores.forEach(p => { if (p.ruta && p.lado === 0) linea([p, ...p.ruta], '#fff'); });
      if (est.gesto && est.gesto.quien && est.gesto.largo > 10) linea(est.gesto.ruta, '#ffd04a');
      s.jugadores.slice().sort((a, b) => a.y - b.y).forEach(p => {
        g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(p.x, p.y + 6, 8, 3, 0, 0, 7); g.fill();
        g.strokeStyle = p.lado ? '#e0303f' : '#1f5fe0'; g.lineWidth = 2;
        g.beginPath(); g.ellipse(p.x, p.y + 5, 8, 4, 0, 0, 7); g.stroke();
        g.globalAlpha = p.parado ? 0.5 : 1;
        g.drawImage(fotos[p.n], p.x - 9, p.y - 12, 18, 18);
        g.globalAlpha = 1;
        if (p.por) { g.fillStyle = '#ffd04a'; g.fillRect(p.x - 5, p.y + 6, 10, 2); }
        if (p === s.dueno) { g.fillStyle = '#ffd04a'; g.beginPath(); g.moveTo(p.x - 4, p.y - 18); g.lineTo(p.x + 4, p.y - 18); g.lineTo(p.x, p.y - 13); g.fill(); }
      });
      const alto = s.vuelo && s.vuelo.alto ? Math.sin(Math.PI * Math.min(1, Math.hypot(s.balon.x - s.vuelo.origen.x, s.balon.y - s.vuelo.origen.y) / s.vuelo.largo)) : 0;
      const r = 3 + alto * 2;
      g.fillStyle = '#2a1c3f'; g.beginPath(); g.arc(s.balon.x, s.balon.y - alto * 14, r + 1, 0, 7); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.arc(s.balon.x, s.balon.y - alto * 14, r, 0, 7); g.fill();
      const cartel = (texto, y, tam) => {
        g.font = `${tam}px Pixel, monospace`; g.textAlign = 'center';
        g.fillStyle = 'rgba(42,28,63,.9)'; g.fillRect(0, y - tam - 3, W, tam + 10);
        g.fillStyle = '#ffd04a'; g.fillText(texto, W / 2, y, W - 6);
      };
      if (s.barra) {
        const y = H / 2 - 6;
        g.fillStyle = '#2a1c3f'; g.fillRect(18, y - 3, 144, 18);
        g.fillStyle = '#e0455a'; g.fillRect(20, y, 140, 12);
        g.fillStyle = '#ffd04a'; g.fillRect(55, y, 70, 12);
        g.fillStyle = '#55c75a'; g.fillRect(77, y, 26, 12);
        g.fillStyle = '#fff'; g.fillRect(19 + s.barra.pos * 140, y - 5, 3, 22);
      }
      if (est.pausa) {
        cartel(`Juegas con ${nombres[0]} (azul), hacia arriba`, 100, 11);
        ['Arrastra un jugador: carrera', 'Toca compañero o césped: pase', 'Mantén pulsado: pase alto', 'Toca la portería rival: tiro', 'Sin balón, toca un rival: presión']
          .forEach((t, i) => cartel(t, 122 + i * 18, 11));
        cartel('TOCA PARA EMPEZAR', 230, 14);
      } else if (s.texto) cartel(s.texto, H / 2 - 20, 12);
    }

    function cuadro(t) {
      if (actual !== est) return;
      const dt = antes === null ? 0 : Math.min(0.05, (t - antes) / 1000);
      antes = t;
      if (!est.pausa && !document.hidden) s.actualizar(dt);
      dibujar();
      marcador.textContent = s.goles[0] + ' - ' + s.goles[1];
      reloj.textContent = s.minuto() + "'";
      pintarPanel();
      if (s.estado !== 'fin') est.id = requestAnimationFrame(cuadro);
    }
    est.id = requestAnimationFrame(cuadro);
    return s;
  }

  window.Jugable = { jugar, parar };
})();

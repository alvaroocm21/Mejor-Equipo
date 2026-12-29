/* Pantalla del partido jugable: cámara que sigue al balón, marcador, paneles y controles táctiles. */
(function () {
  'use strict';
  const J = window.Juego, A = window.Arte, M = window.Motor;
  const W = J.W, H = J.H;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const SIGNO = { potencia: '✊', quiebro: '🌀', sprint: '⚡', carga: '🛡️', anticipo: '🎯', aguantar: '🧱' };
  let actual = null;

  function parar() { if (actual) { cancelAnimationFrame(actual.id); actual = null; } }
  function menu() { if (actual) actual.abrirMenu(); }

  function jugar(app, mundo, miId, rivalId, alAcabar, alSalir) {
    parar();
    const s = J.crear(mundo, miId, rivalId);
    const equipos = [mundo.equipos[miId], mundo.equipos[rivalId]];
    app.innerHTML = '<div class="partido"><canvas></canvas>' +
      '<div class="marco"><div class="lado azul"><b></b><i><u></u></i></div><div class="res"><strong>0 - 0</strong><small></small></div><div class="lado roja"><b></b><i><u></u></i></div></div>' +
      '<button class="menu">Menú</button><canvas class="mini" width="60" height="95"></canvas><button class="zoom">⤢</button>' +
      '<div class="noticia"></div><div class="portador"></div><div class="hoja"></div></div>';
    const $ = q => app.querySelector(q);
    const canvas = $('canvas'), g = canvas.getContext('2d'), mini = $('.mini'), gm = mini.getContext('2d');
    $('.azul b').textContent = equipos[0].nombre; $('.roja b').textContent = equipos[1].nombre;
    const fotos = {};
    const foto = b => { const k = b.id + (b.imgMega || ''); return fotos[k] || (fotos[k] = Object.assign(new Image(), { src: A.criatura(b) })); };
    const est = { id: 0, pausa: true, menu: false, gesto: null, hoja: null, portador: null, todo: false };
    actual = est;
    let antes = null;
    const cam = { x: W / 2, y: H / 2, k: 1 };

    const medir = () => {
      const d = Math.min(2, window.devicePixelRatio || 1), w = canvas.clientWidth, h = canvas.clientHeight;
      if (canvas.width !== Math.round(w * d)) canvas.width = Math.round(w * d);
      if (canvas.height !== Math.round(h * d)) canvas.height = Math.round(h * d);
    };
    /* Píxeles de pantalla <-> campo. */
    const punto = ev => {
      const r = canvas.getBoundingClientRect();
      return { x: cam.x + (ev.clientX - r.left - r.width / 2) / cam.k, y: cam.y + (ev.clientY - r.top - r.height / 2) / cam.k };
    };
    function encuadrar(dt) {
      const w = canvas.clientWidth, h = canvas.clientHeight;
      const k = est.todo ? Math.min(w / (W + 20), (h - 90) / (H + 30)) : w / 165;
      cam.k += (k - cam.k) * Math.min(1, dt * 8 || 1);
      const vw = w / cam.k / 2, vh = h / cam.k / 2;
      const meta = (v, medio, largo, margen) => medio * 2 >= largo + margen * 2 ? largo / 2 : Math.max(medio - margen, Math.min(largo + margen - medio, v));
      const tx = meta(s.balon.x, vw, W, 12);
      // Con un panel abierto, el balón se ve por encima de él.
      const ty = s.estado === 'decision' && !est.todo ? s.balon.y + vh * 0.6 : meta(s.balon.y, vh, H, 45);
      cam.x += (tx - cam.x) * Math.min(1, dt * 5 || 1);
      cam.y += (ty - cam.y) * Math.min(1, dt * 5 || 1);
    }

    const cerca = (pt, lado, radio) => s.jugadores.filter(p => p.lado === lado)
      .map(p => [Math.hypot(p.x - pt.x, p.y - pt.y), p]).filter(x => x[0] < radio).sort((a, b) => a[0] - b[0]).map(x => x[1])[0];
    const masCercano = (pt, lista) => lista.sort((a, b) => Math.hypot(a.x - pt.x, a.y - pt.y) - Math.hypot(b.x - pt.x, b.y - pt.y))[0];

    canvas.onpointerdown = ev => {
      ev.preventDefault();
      if (est.pausa) { est.pausa = false; return; }
      if (est.menu) return;
      if (s.estado === 'barra') { s.detenerBarra(); return; }
      if (s.estado !== 'juego' && s.estado !== 'saque') return;
      try { canvas.setPointerCapture(ev.pointerId); } catch (e) { /* sin captura */ }
      const pt = punto(ev);
      est.gesto = { t: performance.now(), sx: ev.clientX, sy: ev.clientY, quien: cerca(pt, 0, 13), ruta: [pt], largo: 0 };
    };
    canvas.onpointermove = ev => {
      const o = est.gesto;
      if (!o) return;
      o.largo = Math.max(o.largo, Math.hypot(ev.clientX - o.sx, ev.clientY - o.sy));
      const pt = punto(ev), u = o.ruta[o.ruta.length - 1];
      if (Math.hypot(pt.x - u.x, pt.y - u.y) > 6) o.ruta.push(pt);
    };
    canvas.onpointercancel = () => { est.gesto = null; };
    canvas.onpointerup = ev => {
      const o = est.gesto;
      est.gesto = null;
      if (!o || (s.estado !== 'juego' && s.estado !== 'saque')) return;
      const pt = punto(ev), mio = s.dueno && s.dueno.lado === 0;
      if (o.largo > 18) {                                 // arrastrar: carrera
        if (o.quien) s.correr(o.quien, o.ruta.slice(1).concat(pt));
        return;
      }
      const alto = performance.now() - o.t > 350;
      const rival = cerca(pt, 1, 13), amigo = cerca(pt, 0, 14);
      if (mio && s.estado === 'juego' && pt.y < 30 && Math.abs(pt.x - W / 2) < 45) {
        if (!s.disparar()) { s.texto = 'Demasiado lejos'; s.espera = 1; }
        return;
      }
      if (mio) {
        if (amigo && amigo !== s.dueno) s.pasar({ x: amigo.x, y: amigo.y - 4 }, alto, amigo);
        else if (!amigo) s.pasar(pt, alto, masCercano(pt, s.jugadores.filter(p => p.lado === 0 && p !== s.dueno && !p.por)));
      } else if (s.estado === 'saque') return;
      else if (rival) s.presionar(rival);
      else s.correr(masCercano(pt, s.jugadores.filter(x => x.lado === 0 && !x.por)), [pt]);
    };

    const etiquetas = (b, tag) => M.tiposDe(b).map(t => `<${tag} class="tipo" style="background:${M.TIPOS[t].color}">${A.iconosTipo()[t] ? A.tipo(t) : ''}${M.TIPOS[t].nombre}</${tag}>`).join('');

    /* ---- paneles ---- */
    const retrato = (p, clase) => `<div class="quien ${clase}"><img alt="" src="${A.criatura(p.bicho)}"><div class="crece"><b>${esc(p.bicho.nombre)}</b>` +
      etiquetas(p.bicho, 'span') + `<i class="pe"><u style="width:${p.pe}%"></u></i></div></div>`;

    function opcion(o, clase) {
      if (o.id === 'tec' || o.id === 'tec2' || o.id === 'duo' || o.id === 'firma') return `<button class="tecnica" style="background:${M.TIPOS[o.tipo].color}" data-op="${o.id}">${esc(o.nombre)}<small>${M.TIPOS[o.tipo].nombre}${o.coste ? ' · ' + o.coste + ' PE' : ' · gasta el Rugido'}</small></button>`;
      if (clase === 'ataque' || clase === 'defensa') {
        const gana = clase === 'ataque' ? J.GANA[o.id] : Object.keys(J.PIERDE).find(k => J.PIERDE[k] === o.id);
        const pierde = clase === 'ataque' ? J.PIERDE[o.id] : Object.keys(J.GANA).find(k => J.GANA[k] === o.id);
        return `<button class="choque" data-op="${o.id}"><em>${SIGNO[o.id]}</em>${o.nombre}<small>Gana a ${SIGNO[gana]}<br>Pierde con ${SIGNO[pierde]}</small></button>`;
      }
      return `<button class="grande" data-op="${o.id}">${o.nombre}</button>`;
    }

    function listaCambios(sel) {
      const e = equipos[0];
      const campo = s.jugadores.filter(p => !p.lado), dentro = new Set(campo.map(p => p.bicho.id));
      if (sel === undefined) return '<h2>¿Quién sale?</h2><div class="lista">' + campo.map(p => `<button data-sale="${p.n}">${esc(p.bicho.nombre)} <small>${p.puesto} ${p.bicho.media} · Fís ${Math.round(p.fis)}</small></button>`).join('') + '</div><button class="ancho" data-op2="menu">Atrás</button>';
      const sale = s.jugadores.find(p => p.n === Number(sel));
      return '<h2>¿Quién entra?</h2><div class="lista">' + M.paraPuesto(e.plantilla.filter(b => !dentro.has(b.id)), sale.puesto, sale.et).map(b => `<button data-entra="${sel}:${b.id}">${esc(b.nombre)} <small>${b.puesto} ${b.media}</small></button>`).join('') + '</div><button class="ancho" data-op2="menu">Atrás</button>';
    }

    const nombrePoder = k => J.PODERES[k].nombre;
    function listaPoderes(cual) {
      if (!cual) return '<h2>Poderes · uno de cada por partido</h2>' + Object.entries(J.PODERES).filter(([k]) => k !== 'mega' || !M.hayMegas()).map(([k, x]) => `<button class="ancho" data-poder="${k}" ${s.poderes[k] ? '' : 'disabled'}>${nombrePoder(k)}<br><small>${x.efecto}</small></button>`).join('') + '<button class="ancho" data-op2="menu">Atrás</button>';
      return `<h2>${nombrePoder(cual)}: ¿a quién?</h2><div class="lista">` + s.jugadores.filter(p => !p.lado && s.puede(p, cual)).map(p => `<button data-usar="${p.n}:${cual}">${esc(p.bicho.nombre)} <small>${p.puesto} ${p.bicho.media}${cual === 'mega' && M.megaDe(p.bicho) ? ' → ' + esc(M.megaDe(p.bicho).nombre) : ''}</small></button>`).join('') + (s.jugadores.some(p => !p.lado && s.puede(p, cual)) ? '' : '<p>Nadie en el campo puede.</p>') + '</div><button class="ancho" data-op2="menu">Atrás</button>';
    }

    function hoja(clave, html) {
      if (est.hoja === clave) return;
      est.hoja = clave;
      const h = $('.hoja');
      h.innerHTML = html;
      h.style.display = html ? 'block' : 'none';
    }
    const menuHtml = () => `<h2>Pausa</h2><button class="verde ancho" data-op2="seguir">Seguir</button><button class="ancho" data-op2="cambios" ${s.cambios ? '' : 'disabled'}>Cambios (${s.cambios})</button><button class="rosa ancho" data-op2="poderes" ${Object.values(s.poderes).some(Boolean) ? '' : 'disabled'}>✨ Poderes</button><button class="rojo ancho" data-op2="salir">Abandonar (no cuenta)</button>`;
    est.abrirMenu = () => { est.menu = true; est.gesto = null; hoja('menu', menuHtml()); };

    function pintarPanel() {
      if (est.menu) return;
      if (s.estado === 'decision') {
        const p = s.panel;
        if (est.hoja === p) return;
        const contigo = p.contigo && p.contigo.length ? `<div class="contigo">Contigo ${p.contigo.map(q => `<img alt="" src="${A.criatura(q.bicho)}">`).join('')} <small>cada uno suma un 22 %</small></div>` : '';
        hoja(p, retrato(p.rival, 'roja') + `<div class="vs">${p.titulo}</div>` + retrato(p.mio, 'azul') + contigo +
          (p.pista ? `<div class="pista">👁 ${esc(p.pista)}</div>` : '') +
          `<div class="opciones ${p.clase}">${p.opciones.map(o => opcion(o, p.clase)).join('')}</div>`);
      } else if (s.estado === 'descanso') {
        hoja('descanso', `<h2>Descanso · ${s.goles[0]} - ${s.goles[1]}</h2><button class="verde ancho" data-op2="segunda">Segunda parte</button><button class="ancho" data-op2="cambios" ${s.cambios ? '' : 'disabled'}>Cambios (${s.cambios})</button>`);
      } else if (s.estado === 'fin') {
        if (est.hoja !== 'fin') alAcabar(s);
        hoja('fin', `<h2>Final del partido</h2><button class="verde ancho" data-a="acabar">Terminar partido (${s.goles[0]} - ${s.goles[1]})</button>`);
      } else hoja('', '');
    }

    $('.hoja').onclick = ev => {
      const b = ev.target.closest('button');
      if (!b) return;
      if (b.dataset.op) { s.elegir(b.dataset.op); return; }
      if (b.dataset.poder) { est.hoja = null; hoja('quien', listaPoderes(b.dataset.poder)); return; }
      if (b.dataset.usar) { const [n, cual] = b.dataset.usar.split(':'); s.poder(Number(n), cual); est.portador = null; est.menu = false; est.hoja = null; return; }
      if (b.dataset.sale) { est.hoja = null; hoja('entra', listaCambios(Number(b.dataset.sale))); return; }
      if (b.dataset.entra) { const [n, id] = b.dataset.entra.split(':').map(Number); s.cambiar(n, id); est.menu = false; est.hoja = null; return; }
      switch (b.dataset.op2) {
        case 'seguir': est.menu = false; break;
        case 'cambios': est.menu = true; est.hoja = null; hoja('sale', listaCambios()); break;
        case 'poderes': est.menu = true; est.hoja = null; hoja('poderes', listaPoderes()); break;
        case 'menu': if (s.estado === 'descanso') { est.menu = false; est.hoja = null; } else { est.hoja = null; est.abrirMenu(); } break;
        case 'segunda': s.seguirTrasDescanso(); est.hoja = null; break;
        case 'salir': alSalir(); break;
      }
    };
    $('.menu').onclick = () => { if (s.estado !== 'fin') est.abrirMenu(); };
    $('.zoom').onclick = () => { est.todo = !est.todo; };

    /* ---- dibujo ---- */
    function campo() {
      g.fillStyle = '#2b2552'; g.fillRect(-200, -200, W + 400, H + 400);
      for (let y = -34, i = 0; y < H + 40; y += 6, i++) for (let x = -60 + (i % 2) * 3; x < W + 60; x += 7) {
        if (y > -12 && y < H + 8 && x > -16 && x < W + 12) continue;
        g.fillStyle = ['#d9556a', '#4a90d9', '#e2b443', '#5cae63', '#cfc8dd', '#7d5fc4'][Math.abs((x * 7 + i * 13) % 6)];
        g.fillRect(x, y, 3, 3);
      }
      g.fillStyle = '#4ea84d'; g.fillRect(-12, -10, W + 24, H + 20);
      for (let y = 0, i = 0; y < H; y += 38, i++) { g.fillStyle = i % 2 ? '#4fae4f' : '#5cbf58'; g.fillRect(0, y, W, 38); }
      g.strokeStyle = '#e8f7e4'; g.lineWidth = 1;
      g.strokeRect(2, 2, W - 4, H - 4); g.strokeRect(2, H / 2, W - 4, 0.3);
      g.beginPath(); g.arc(W / 2, H / 2, 34, 0, 7); g.stroke();
      [[2, 1], [H - 2, -1]].forEach(([y, d]) => {
        g.strokeRect(W / 2 - 66, y, 132, 58 * d); g.strokeRect(W / 2 - 34, y, 68, 22 * d);
        g.strokeStyle = '#fff'; g.lineWidth = 2; g.strokeRect(W / 2 - 24, y, 48, -10 * d);
        g.lineWidth = 0.4; for (let x = W / 2 - 24; x <= W / 2 + 24; x += 4) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - 10 * d); g.stroke(); }
        g.strokeStyle = '#e8f7e4'; g.lineWidth = 1;
      });
    }

    function dibujar(t) {
      const d = canvas.width / Math.max(1, canvas.clientWidth);
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.fillStyle = '#2b2552'; g.fillRect(0, 0, canvas.width, canvas.height);
      g.setTransform(d * cam.k, 0, 0, d * cam.k, canvas.width / 2 - cam.x * d * cam.k, canvas.height / 2 - cam.y * d * cam.k);
      g.imageSmoothingEnabled = false;
      campo();
      const linea = (pts, color) => {
        g.strokeStyle = color; g.lineWidth = 1.5; g.setLineDash([4, 3]);
        g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)); g.stroke(); g.setLineDash([]);
        const [a, b] = pts.slice(-2), ang = Math.atan2(b.y - a.y, b.x - a.x);
        g.fillStyle = color; g.beginPath(); g.moveTo(b.x + Math.cos(ang) * 5, b.y + Math.sin(ang) * 5);
        g.lineTo(b.x + Math.cos(ang + 2.5) * 5, b.y + Math.sin(ang + 2.5) * 5); g.lineTo(b.x + Math.cos(ang - 2.5) * 5, b.y + Math.sin(ang - 2.5) * 5); g.fill();
      };
      s.jugadores.forEach(p => { if (p.ruta && !p.lado) linea([p, ...p.ruta], '#fff'); });
      if (est.gesto && est.gesto.quien && est.gesto.largo > 18 && est.gesto.ruta.length > 1) linea(est.gesto.ruta, '#ffd04a');
      s.jugadores.slice().sort((a, b) => a.y - b.y).forEach(p => {
        g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(p.x, p.y + 6, 8, 3, 0, 0, 7); g.fill();
        g.strokeStyle = p.lado ? '#e0303f' : '#1f7bf0'; g.lineWidth = 1.6;
        g.beginPath(); g.ellipse(p.x, p.y + 5, 8, 4, 0, 0, 7); g.stroke();
        if (p.inmune && p === s.dueno) { g.strokeStyle = '#fff'; g.beginPath(); g.ellipse(p.x, p.y + 5, 11, 6, 0, 0, 7); g.stroke(); }
        const salto = p.parado ? 0 : Math.abs(Math.sin(t / 130 + p.n)) * (s.estado === 'juego' ? 1.2 : 0);
        g.globalAlpha = p.parado ? 0.5 : 1;
        const lado = window.Dex.especie(p.bicho.especie).tux ? 24 : 18;
        const dibujo = foto(p.bicho);
        g.imageSmoothingEnabled = dibujo.src.startsWith('https:');
        g.drawImage(dibujo, p.x - lado / 2, p.y + 6 - lado - salto, lado, lado);
        g.imageSmoothingEnabled = false;
        g.globalAlpha = 1;
        if (p.por) { g.fillStyle = '#ffd04a'; g.fillRect(p.x - 5, p.y + 8, 10, 1.6); }
        if (p === s.dueno) {
          g.font = '7px Pixel, monospace'; g.textAlign = 'center';
          const w = g.measureText(p.bicho.nombre).width + 4;
          g.fillStyle = '#2a1c3f'; g.fillRect(p.x - w / 2, p.y - 22, w, 8);
          g.fillStyle = '#fff'; g.fillText(p.bicho.nombre, p.x, p.y - 16);
        }
      });
      const v = s.vuelo;
      const alto = v && v.alto ? Math.sin(Math.PI * Math.min(1, Math.hypot(s.balon.x - v.origen.x, s.balon.y - v.origen.y) / v.largo)) : 0;
      const r = 3 + alto * 2.5;
      if (v && v.tipo === 'tiro' && v.tecnica) { g.fillStyle = M.TIPOS[v.tecnica.tipo].color; g.globalAlpha = 0.6; g.beginPath(); g.arc(s.balon.x, s.balon.y, r + 6 + Math.sin(t / 60) * 2, 0, 7); g.fill(); g.globalAlpha = 1; }
      g.fillStyle = '#2a1c3f'; g.beginPath(); g.arc(s.balon.x, s.balon.y - alto * 20, r + 0.8, 0, 7); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.arc(s.balon.x, s.balon.y - alto * 20, r, 0, 7); g.fill();

      /* sobre la pantalla: carteles y barra */
      const w = canvas.clientWidth, h = canvas.clientHeight;
      g.setTransform(d, 0, 0, d, 0, 0);
      const cartel = (texto, y, tam, color) => {
        g.font = `${tam}px Pixel, monospace`; g.textAlign = 'center';
        g.lineWidth = 5; g.strokeStyle = '#2a1c3f'; g.lineJoin = 'round';
        g.strokeText(texto, w / 2, y, w - 16); g.fillStyle = color || '#ffd04a'; g.fillText(texto, w / 2, y, w - 16);
      };
      if (s.barra) {
        const y = h * 0.62, x = 24, an = w - 48;
        cartel(s.barra.titulo, y - 26, 24, '#fff');
        g.fillStyle = '#2a1c3f'; g.fillRect(x - 6, y - 8, an + 12, 46);
        g.fillStyle = '#453577'; g.fillRect(x, y, an, 30);
        g.fillStyle = '#f08a2a'; g.fillRect(x + an * 0.39, y, an * 0.22, 30);
        g.fillStyle = '#55c75a'; g.fillRect(x + an * 0.46, y, an * 0.08, 30);
        g.fillStyle = '#fff'; g.fillRect(x + s.barra.pos * (an - 6), y - 4, 6, 38);
        cartel('Toca la pantalla', y + 58, 16, '#fff');
      }
      if (est.pausa) {
        g.fillStyle = 'rgba(26,20,64,.82)'; g.fillRect(0, 0, w, h);
        cartel(`${equipos[0].nombre} (azul) ataca hacia arriba`, h * 0.2, 24);
        ['Arrastra un jugador: carrera', 'Toca compañero o césped: pase', 'Mantén pulsado: pase alto', 'Toca la portería rival: tiro', 'Sin balón, toca un rival: presión', 'Nadie se mueve hasta tu primer pase']
          .forEach((x, i) => cartel(x, h * 0.3 + i * 34, 19, '#fff'));
        cartel('TOCA PARA SALIR AL CAMPO', h * 0.72, 24);
      } else if (s.estado === 'gol') cartel(s.texto, h * 0.4, 34);
      else if (s.estado === 'saque' && s.ladoSaque === 0) cartel('Toca a un compañero para sacar', h * 0.25, 20, '#fff');
    }

    function minimapa() {
      gm.fillStyle = '#2e6b41'; gm.fillRect(0, 0, 60, 95);
      gm.strokeStyle = '#a9d3b0'; gm.lineWidth = 1; gm.strokeRect(0.5, 47.5, 59, 0.1);
      s.jugadores.forEach(p => { gm.fillStyle = p.lado ? '#ff5468' : '#5cc0ff'; gm.fillRect(p.x / 4 - 2, p.y / 4 - 2, 4, 4); });
      gm.fillStyle = '#fff'; gm.fillRect(s.balon.x / 4 - 1.5, s.balon.y / 4 - 1.5, 3, 3);
      const vw = canvas.clientWidth / cam.k, vh = canvas.clientHeight / cam.k;
      gm.strokeStyle = '#ffd04a'; gm.strokeRect((cam.x - vw / 2) / 4, (cam.y - vh / 2) / 4, vw / 4, vh / 4);
    }

    let previo = {};
    const poner = (clave, valor, f) => { if (previo[clave] !== valor) { previo[clave] = valor; f(valor); } };
    function hud() {
      poner('res', s.goles[0] + ' - ' + s.goles[1], v => { $('.res strong').textContent = v; });
      poner('min', `${s.minuto()}' · ${s.parte}ª`, v => { $('.res small').textContent = v; });
      poner('r0', Math.round(s.rugido[0]), v => { $('.azul u').style.width = v + '%'; });
      poner('r1', Math.round(s.rugido[1]), v => { $('.roja u').style.width = v + '%'; });
      poner('txt', s.estado === 'gol' ? '' : s.texto, v => { const n = $('.noticia'); n.textContent = v; n.style.display = v ? 'block' : 'none'; });
      const p = s.dueno || (s.vuelo && s.vuelo.receptor);
      const clave = p && s.estado !== 'decision' ? [p.n, p.bicho.id, Math.round(p.pe / 4), Math.round(p.fis / 4)].join() : '';
      poner('por', clave, v => {
        const c = $('.portador');
        c.style.display = v ? 'flex' : 'none';
        if (v) { c.className = 'portador ' + (p.lado ? 'roja' : 'azul'); c.innerHTML = `<img alt="" src="${A.criatura(p.bicho)}"><div><b>${esc(p.bicho.nombre)}</b><span>${p.puesto} · ${p.bicho.media} ${etiquetas(p.bicho, 'em')}</span><span>PE <i class="pe"><u style="width:${p.pe}%"></u></i></span><span>Fís <i class="fis"><u style="width:${p.fis}%"></u></i></span></div>`; }
      });
    }

    function cuadro(t) {
      if (actual !== est) return;
      const dt = antes === null ? 0 : Math.min(0.05, (t - antes) / 1000);
      antes = t;
      medir();
      if (!est.pausa && !est.menu && !document.hidden) s.actualizar(dt);
      encuadrar(dt);
      dibujar(t);
      minimapa();
      hud();
      pintarPanel();
      est.id = requestAnimationFrame(cuadro);
    }
    medir(); encuadrar(0);
    est.id = requestAnimationFrame(cuadro);
    est.partido = s;
    return s;
  }

  window.Jugable = { jugar, parar, menu };
})();

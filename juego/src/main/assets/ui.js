(function () {
  'use strict';
  const M = window.Motor, A = window.Arte, P = window.Partido, G = window.Jugable;
  const CLAVE = 'faunagol.v1';
  const app = document.getElementById('app'), modal = document.getElementById('modal');
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  let mundo = cargar();
  let yo = null;          // id del equipo con la sesión abierta
  let pantalla = 'cuentas';
  let entrando = null;    // cuenta que está pidiendo PIN
  let confirmando = '';   // acción peligrosa a la espera de un segundo toque
  let ultima = null;      // partidos de la última jornada
  let viendo = null;      // partido que se está viendo
  let control = null;
  let enJuego = null;     // partido que se está jugando a mano

  function cargar() {
    try {
      const m = M.migrar(JSON.parse(localStorage.getItem(CLAVE)));
      if (m) return m;
    } catch (e) { /* partida dañada: se empieza otra */ }
    return M.nuevoMundo(Date.now() | 0);
  }
  const guardar = () => localStorage.setItem(CLAVE, JSON.stringify(mundo));

  let reloj;
  function avisar(texto) {
    const a = document.getElementById('aviso');
    a.textContent = texto;
    a.style.display = 'block';
    clearTimeout(reloj);
    reloj = setTimeout(() => { a.style.display = 'none'; }, 2500);
  }

  const boton = (texto, accion, dato, clase, apagado) =>
    `<button class="${clase || ''}" data-a="${accion}" data-d="${dato === undefined ? '' : dato}" ${apagado ? 'disabled' : ''}>${texto}</button>`;
  const rareza = b => b.media >= 75 ? 'oro' : b.media >= 65 ? 'plata' : 'bronce';
  const animo = b => b.moral >= 60 ? '◡' : b.moral >= 35 ? '–' : '︵';

  function carta(b, o) {
    o = o || {};
    return `<div class="carta ${rareza(b)}">${o.capitan ? '<span class="cap">C</span>' : ''}<div class="cab"><span>${b.media}</span><small>${o.et || b.puesto}</small></div>` +
      `<div class="foto"><img alt="" src="${A.criatura(b)}"></div><span class="cara">${animo(b)}</span><div class="nom">${esc(b.nombre)}</div>` +
      `<div class="precio">${M.valor(b)} €</div><div class="energia" style="width:${b.energia}%"></div></div>`;
  }
  const mejorDe = e => e.plantilla.reduce((a, b) => b.media > a.media ? b : a);

  const mascota = (texto, extra) => `<div class="panel globo"><div class="retrato-mascota">${A.icono('mascota', 52)}</div><div class="crece">` +
    `<span class="etiqueta">Chispa</span><div>${texto}</div>${extra || ''}</div></div>`;
  const titulo = (icono, texto) => `<h1>${A.icono(icono, 40)}${texto}</h1>`;

  function cabecera(e) {
    return `<div class="barra"><div class="club" style="background:${esc(A.tono(e.color, -0.15))}"><b>${esc(e.nombre)}</b><span>Temporada ${mundo.temporada} · Jornada ${mundo.jornada + 1}</span></div>` +
      `<div class="dato">${A.icono('moneda', 18)}${e.dinero} €</div>` +
      boton(A.icono('sobre', 20) + e.sobres, 'sobre', '', 'amarillo') + boton('Salir', 'salir') + '</div>';
  }

  function vistaCuentas() {
    const humanos = mundo.equipos.filter(e => e.humano);
    let h = titulo('partido', 'FaunaGol') + mascota(humanos.length ? '¿Quién juega ahora? Cuando todas las cuentas estén listas, se juega la jornada.' : 'Bienvenido. Crea tu primer equipo para empezar la liga.');
    humanos.forEach(e => {
      h += `<div class="panel"><div class="fila"><img alt="" width="48" height="48" src="${A.criatura(mejorDe(e))}" style="background:${esc(e.color)};border:3px solid #2a1c3f">` +
        `<div class="crece"><h2 style="margin:0">${esc(e.nombre)}</h2><div class="suave">${e.listo ? '✅ Listo' : '⏳ Pendiente'} · media ${M.fuerza(e).media} · ${e.titulos} títulos</div></div>` +
        `${boton('Entrar', 'entrar', e.id, 'amarillo')}</div>`;
      if (entrando === e.id) h += `<input id="pinEntrar" type="password" inputmode="numeric" maxlength="4" placeholder="PIN">${boton('Abrir', 'abrir', e.id, 'verde ancho')}`;
      h += '</div>';
    });
    if (humanos.length) h += boton(M.todosListos(mundo) ? '▶ Jugar jornada ' + (mundo.jornada + 1) : 'Faltan cuentas por marcarse listas', 'jugar', '', 'verde ancho', !M.todosListos(mundo));
    if (humanos.length < M.MAX_PERFILES) {
      h += `<div class="panel"><h2>Nueva cuenta</h2><input id="nombre" maxlength="24" placeholder="Nombre del equipo">` +
        `<input id="color" type="color" value="#e8603c"><input id="pin" type="password" inputmode="numeric" maxlength="4" placeholder="PIN de 4 cifras (opcional)">` +
        `${boton('Crear equipo', 'crear', '', 'rosa ancho')}</div>`;
    }
    if (mundo.historial.length) {
      h += '<div class="panel"><h2>Campeones</h2>' + mundo.historial.map(x => `<div>Temporada ${x.temporada}: <b>${esc(x.campeon)}</b></div>`).join('') + '</div>';
    }
    h += boton(confirmando === 'reiniciar' ? 'Toca otra vez para borrarlo TODO' : 'Empezar de cero', 'reiniciar', '', 'rojo ancho');
    return h;
  }

  const resumen = r => `${esc(mundo.equipos[r.local].nombre)} ${r.goles[0]} - ${r.goles[1]} ${esc(mundo.equipos[r.visitante].nombre)}`;

  function vistaJugando() {
    const e = mundo.equipos[enJuego.id], r = mundo.equipos[enJuego.rival];
    return `<div class="panel"><div class="marcador">${esc(e.nombre)} <span id="goles">0 - 0</span> ${esc(r.nombre)}</div><div class="marcador suave" id="minuto">0'</div></div>` +
      '<canvas id="cancha" class="jugable" width="540" height="810"></canvas><div id="duelo"></div>' +
      boton(confirmando === 'abandonar' ? 'Toca otra vez: el partido no contará' : 'Abandonar', 'abandonar', '', 'rojo ancho');
  }

  function vistaInicio(e) {
    const { rival, casa } = M.rivalDe(mundo, e.id);
    const r = mundo.equipos[rival];
    let h = titulo('inicio', 'Inicio') + mascota(e.avisos.length ? e.avisos.map(esc).join('<br>') : 'Revisa la formación, ficha lo que te falte y márcate como listo.',
      e.sobres ? boton(`Abrir sobre (${e.sobres})`, 'sobre', '', 'rosa') : '');
    if (e.evento) {
      h += `<div class="panel"><h2>📣 Vestuario</h2><p>${esc(M.textoEvento(e))}</p>` +
        M.EVENTOS[e.evento.tipo].opciones.map((o, i) => boton(o.texto, 'evento', i, 'ancho')).join('') + '</div>';
    }
    h += `<div class="panel"><h2>Próximo partido (${casa ? 'en casa' : 'fuera'})</h2><div class="fila"><div class="crece marcador">${esc(e.nombre)}<div class="suave">media ${M.fuerza(e).media}</div></div>` +
      `<b class="pf">VS</b><div class="crece marcador">${esc(r.nombre)}<div class="suave">media ${M.fuerza(r).media}</div></div></div>` +
      `<select id="tactica">${Object.entries(M.TACTICAS).map(([k, t]) => `<option value="${k}" ${k === e.tactica ? 'selected' : ''}>Táctica ${t.nombre.toLowerCase()}</option>`).join('')}</select>` +
      (M.partidoJugado(mundo, e.id)
        ? `<p class="marcador">Jugado: ${resumen(M.partidoJugado(mundo, e.id))}</p><div class="suave">Se anota cuando se juegue la jornada.</div>`
        : boton('⚽ Jugar el partido', 'jugarMio', '', 'amarillo ancho') +
          boton(e.listo ? '✅ Listo para simular (tocar para cambiar)' : 'Simular: marcar como listo', 'listo', '', 'verde ancho')) + '</div>';
    h += boton(confirmando === 'borrar' ? 'Toca otra vez para borrar esta cuenta' : 'Borrar cuenta', 'borrar', '', 'rojo ancho');
    return h;
  }

  function campo(e) {
    const hs = M.huecos(e), cap = mejorDe(e).id;
    let lineas = '<g stroke="#eaffea" stroke-width=".6" fill="none" opacity=".8"><rect x="3" y="3" width="94" height="134"/><path d="M3 70h94"/><circle cx="50" cy="70" r="13"/>' +
      '<rect x="24" y="3" width="52" height="22"/><rect x="24" y="115" width="52" height="22"/></g>';
    M.quimica(e).forEach(([a, b]) => { lineas += `<path d="M${hs[a].x} ${hs[a].y * 1.4}L${hs[b].x} ${hs[b].y * 1.4}" stroke="#ffd04a" stroke-width="1.6"/>`; });
    let h = `<div class="campo"><svg viewBox="0 0 100 140" preserveAspectRatio="none">${lineas}</svg>`;
    hs.forEach((x, i) => {
      const b = e.plantilla.find(p => p.id === e.titulares[i]);
      h += `<button class="puesto" style="left:${x.x}%;top:${x.y}%" data-a="hueco" data-d="${i}">${b ? carta(b, { et: x.et, capitan: b.id === cap }) : `<i>${x.et}</i>?`}</button>`;
    });
    return h + '</div>';
  }

  function vistaFormacion(e) {
    const f = M.fuerza(e);
    const reservas = e.plantilla.filter(b => !e.titulares.includes(b.id));
    return titulo('formacion', 'Formación') +
      `<div class="panel"><div class="fila"><select id="formacion" class="crece">${Object.keys(M.FORMACIONES).map(k => `<option ${k === e.formacion ? 'selected' : ''}>${k}</option>`).join('')}</select>${boton('Mejor once', 'auto', '', 'amarillo')}</div>` +
      `<div class="fila pf"><span class="crece">Media ${f.media}</span><span class="crece">Ataque ${Math.round(f.ataque)}</span><span class="crece">Defensa ${Math.round(f.defensa)}</span><span>Química ${M.quimica(e).length}</span></div></div>` +
      campo(e) + '<p class="panel suave">Toca un puesto para elegir quién juega. Las líneas doradas unen compañeros del mismo tipo.</p>' +
      `<div class="panel"><h2>Reservas</h2><div class="rejilla">${reservas.map(b => boton(carta(b), 'ficha', b.id, 'sinmarco')).join('')}</div></div>`;
  }

  function vistaPlantilla(e) {
    const orden = ['POR', 'DEF', 'MED', 'DEL'];
    const lista = e.plantilla.slice().sort((a, b) => orden.indexOf(a.puesto) - orden.indexOf(b.puesto) || b.media - a.media);
    return titulo('plantilla', 'Plantilla') + `<div class="panel"><div class="suave">${e.plantilla.length}/${M.MAX_PLANTILLA} · toca una carta para ver su ficha</div><br>` +
      `<div class="rejilla">${lista.map(b => boton(carta(b), 'ficha', b.id, 'sinmarco')).join('')}</div></div>`;
  }

  function vistaEntreno(e) {
    return titulo('entreno', 'Entreno') + mascota(`Cada entrenamiento sube 1 de media y gasta energía. Tienes ${e.dinero} €.`) +
      e.plantilla.slice().sort((a, b) => b.media - a.media).map(b =>
        `<div class="panel fila"><img alt="" width="48" height="48" src="${A.criatura(b)}"><div class="crece"><b>${esc(b.nombre)}</b> <span class="pf">${b.media}</span><div class="suave">${M.PUESTOS[b.puesto]} · energía ${b.energia} · tope ${b.potencial}</div></div>` +
        boton(b.media >= b.potencial ? 'Tope' : `${M.costeEntreno(b)} €`, 'entrenar', b.id, 'amarillo', b.media >= b.potencial) + '</div>').join('');
  }

  function vistaMercado(e) {
    const cuantos = p => e.plantilla.filter(b => b.puesto === p).length;
    const falta = { POR: 2, DEF: 6, MED: 5, DEL: 4 };
    return titulo('mercado', 'Mercado') + mascota(`Tienes <b>${e.dinero} €</b>. El mercado cambia cada jornada y lo comparten todas las cuentas. Marco en rosa los puestos donde vas corto.`) +
      mundo.mercado.map(b => {
        const n = cuantos(b.puesto) < falta[b.puesto], [atq, def, vel] = M.atributos(b);
        return `<div class="panel oferta ${n ? 'necesita' : ''}">${n ? '<span class="cinta">Lo necesitas</span>' : ''}${carta(b)}<div><h2>${esc(b.nombre)}</h2>` +
          `<div class="suave">${M.TIPOS[b.tipo].nombre} · ${M.PUESTOS[b.puesto]} · ${b.edad} años<br>ATQ ${atq} · DEF ${def} · VEL ${vel} · sueldo ${M.sueldo(b)}</div>` +
          boton(`Fichar · ${M.valor(b)} €`, 'fichar', b.id, 'amarillo ancho', e.dinero < M.valor(b)) + '</div></div>';
      }).join('');
  }

  function tabla() {
    let h = '<div class="panel"><table><tr><th>#</th><th class="nom-t">Equipo</th><th>PJ</th><th>G</th><th>E</th><th>P</th><th>DG</th><th>Pts</th></tr>';
    M.clasificacion(mundo).forEach((f, i) => {
      const e = mundo.equipos[f.id];
      h += `<tr class="${e.humano ? 'humano' : ''}"><td>${i + 1}</td><td class="nom-t">${esc(e.nombre)}</td><td>${f.pj}</td><td>${f.g}</td><td>${f.emp}</td><td>${f.p}</td><td>${f.gf - f.gc}</td><td><b>${f.pts}</b></td></tr>`;
    });
    return h + '</table></div>';
  }

  function vistaLiga(e) {
    const nombre = id => esc(mundo.equipos[id].nombre);
    const cal = mundo.calendario.slice(mundo.jornada, mundo.jornada + 5).map((j, k) => {
      const p = j.find(x => x.includes(e.id));
      return `<div>Jornada ${mundo.jornada + k + 1}: <b>${nombre(p[0])}</b> - <b>${nombre(p[1])}</b></div>`;
    }).join('');
    return titulo('liga', 'Liga') + tabla() + `<div class="panel"><h2>Tus próximos partidos</h2>${cal}</div>`;
  }

  function vistaResultados() {
    let h = titulo('partido', 'Resultados');
    const nombre = id => esc(mundo.equipos[id].nombre);
    ultima.forEach((r, i) => {
      const mio = mundo.equipos[r.local].humano || mundo.equipos[r.visitante].humano;
      h += `<div class="panel"><div class="marcador">${nombre(r.local)} ${r.goles[0]} - ${r.goles[1]} ${nombre(r.visitante)}</div>`;
      if (mio) h += r.cronica.map(g => `<div class="suave">${g.minuto}' ⚽ ${esc(g.autor)} (${nombre(g.equipo)})</div>`).join('') + boton('▶ Ver partido', 'ver', i, 'verde ancho');
      h += '</div>';
    });
    return h + tabla() + boton('Continuar', 'salir', '', 'amarillo ancho');
  }

  function vistaPartido() {
    const r = ultima[viendo], nombre = id => esc(mundo.equipos[id].nombre);
    return `<div class="panel"><div class="marcador">${nombre(r.local)} <span id="goles">0 - 0</span> ${nombre(r.visitante)}</div><div class="marcador suave" id="minuto">0'</div></div>` +
      `<canvas id="cancha" width="180" height="270"></canvas><div class="fila">${boton('Rápido x4', 'rapido', '', 'amarillo ancho')}${boton('Al final', 'saltar', '', 'ancho')}</div>` + boton('Volver', 'volver', '', 'verde ancho');
  }

  const DOCK = [['inicio', 'Inicio'], ['formacion', 'Formación'], ['plantilla', 'Plantilla'], ['entreno', 'Entreno'], ['mercado', 'Mercado'], ['liga', 'Liga']];

  function pintar() {
    P.parar();
    G.parar();
    const e = yo === null ? null : mundo.equipos[yo];
    let h;
    if (pantalla === 'jugando') h = vistaJugando();
    else if (pantalla === 'partido') h = vistaPartido();
    else if (pantalla === 'resultados') h = vistaResultados();
    else if (!e) h = vistaCuentas();
    else {
      const vistas = { inicio: vistaInicio, formacion: vistaFormacion, plantilla: vistaPlantilla, entreno: vistaEntreno, mercado: vistaMercado, liga: vistaLiga };
      h = cabecera(e) + vistas[pantalla](e) + '<nav>' + DOCK.map(([k, t]) => boton(A.icono(k, 30) + t, 'ir', k, k === pantalla ? 'activo' : '')).join('') + '</nav>';
    }
    const nav = app.querySelector('nav'), desliz = nav ? nav.scrollLeft : 0;
    app.innerHTML = h;
    const nuevo = app.querySelector('nav');
    if (nuevo) nuevo.scrollLeft = desliz;
    if (pantalla === 'jugando') {
      const partida = enJuego;
      G.jugar(app, mundo, partida.id, partida.rival, s => { partida.final = s; });
    }
    if (pantalla === 'partido') {
      control = P.ver(document.getElementById('cancha'), mundo, ultima[viendo], (min, goles, fin) => {
        document.getElementById('minuto').textContent = fin ? 'Final' : min + "'";
        document.getElementById('goles').textContent = goles[0] + ' - ' + goles[1];
      });
    }
  }

  const abrirModal = h => { modal.innerHTML = `<div>${h}</div>`; modal.style.display = 'block'; modal.scrollTop = 0; };
  const cerrarModal = () => { modal.style.display = 'none'; modal.innerHTML = ''; };

  function fichaModal(e, b) {
    const [atq, def, vel] = M.atributos(b);
    abrirModal(`<div class="panel"><div class="revelar">${carta(b)}</div><h2>${esc(b.nombre)}</h2>` +
      `<div>${M.TIPOS[b.tipo].nombre} · ${M.PUESTOS[b.puesto]} · ${b.edad} años · ${b.goles} goles<br>ATQ ${atq} · DEF ${def} · VEL ${vel}<br>Energía ${b.energia} · Moral ${b.moral} · Sueldo ${M.sueldo(b)} €</div>` +
      boton(confirmando === 'vender' + b.id ? '¿Seguro? Toca otra vez' : `Vender · ${Math.round(M.valor(b) * 0.8)} €`, 'vender', b.id, 'rojo ancho') +
      boton('Cerrar', 'cerrar', '', 'ancho') + '</div>');
  }

  function elegirModal(e, i) {
    const x = M.huecos(e)[i];
    const lista = e.plantilla.slice().sort((a, b) => (b.puesto === x.puesto) - (a.puesto === x.puesto) || b.media - a.media);
    abrirModal(`<div class="panel"><h2>Elige ${x.et}</h2><div class="rejilla">` +
      lista.map(b => boton(carta(b) + (e.titulares.includes(b.id) ? '<div class="suave">titular</div>' : ''), 'poner', i + ':' + b.id, 'sinmarco')).join('') +
      '</div>' + boton('Cerrar', 'cerrar', '', 'ancho') + '</div>');
  }

  const abrirSesion = id => { yo = id; pantalla = 'inicio'; entrando = null; };
  const cerrarSesion = () => { yo = null; pantalla = 'cuentas'; entrando = null; };
  const valorDe = id => document.getElementById(id).value;

  document.addEventListener('click', ev => {
    const b = ev.target.closest('button[data-a]');
    if (!b) return;
    const a = b.dataset.a, d = b.dataset.d, id = Number(d);
    const e = yo === null ? null : mundo.equipos[yo];
    const clave = a === 'vender' ? a + d : a;
    if (['reiniciar', 'borrar', 'vender'].includes(a) && confirmando !== clave) {
      confirmando = clave;
      if (a === 'vender') fichaModal(e, e.plantilla.find(x => x.id === id)); else pintar();
      return;
    }
    if (a === 'abandonar' && confirmando !== 'abandonar') {   // sin repintar: el partido sigue
      confirmando = a;
      b.textContent = 'Toca otra vez: el partido no contará';
      return;
    }
    confirmando = '';
    let error = '', arriba = false;
    switch (a) {
      case 'jugarMio': enJuego = { id: yo, rival: M.rivalDe(mundo, yo).rival }; pantalla = 'jugando'; arriba = true; break;
      case 'abandonar': pantalla = 'inicio'; arriba = true; break;
      case 'acabar':
        M.registrarPartido(mundo, enJuego.id, enJuego.final.goles, enJuego.final.cronica);
        pantalla = 'inicio'; arriba = true; break;
      case 'cerrar': cerrarModal(); return;
      case 'rapido': b.textContent = control.acelerar() === 4 ? 'Normal' : 'Rápido x4'; return;
      case 'saltar': control.saltar(); return;
      case 'ficha': fichaModal(e, e.plantilla.find(x => x.id === id)); return;
      case 'hueco': elegirModal(e, id); return;
      case 'poner': { const [i, quien] = d.split(':').map(Number); M.ponerTitular(e, i, quien); cerrarModal(); break; }
      case 'sobre': {
        const r = M.abrirSobre(mundo, e);
        if (r.error) { error = r.error; break; }
        abrirModal(`<div class="panel" style="text-align:center"><h2>¡Nuevo fichaje!</h2><div class="revelar">${carta(r.bicho)}</div>${boton('¡Genial!', 'cerrar', '', 'rosa ancho')}</div>`);
        break;
      }
      case 'crear': {
        const r = M.crearPerfil(mundo, valorDe('nombre'), valorDe('color'), valorDe('pin'));
        if (r.error) error = r.error; else { abrirSesion(r.equipo.id); arriba = true; }
        break;
      }
      case 'entrar': if (mundo.equipos[id].pin) entrando = id; else { abrirSesion(id); arriba = true; } break;
      case 'abrir': if (valorDe('pinEntrar') === mundo.equipos[id].pin) { abrirSesion(id); arriba = true; } else error = 'PIN incorrecto.'; break;
      case 'salir': cerrarSesion(); arriba = true; break;
      case 'ir': pantalla = d; arriba = true; break;
      case 'listo': e.listo = !e.listo; break;
      case 'evento': M.resolverEvento(mundo, e, id); break;
      case 'auto': M.autoAlinear(e); break;
      case 'entrenar': error = M.entrenar(mundo, e, id); break;
      case 'fichar': error = M.fichar(mundo, e, id); if (!error) avisar('¡Fichado!'); break;
      case 'vender': error = M.vender(mundo, e, id); cerrarModal(); break;
      case 'borrar': M.borrarPerfil(mundo, yo); cerrarSesion(); arriba = true; break;
      case 'reiniciar': mundo = M.nuevoMundo(Date.now() | 0); cerrarSesion(); arriba = true; break;
      case 'jugar': ultima = M.jugarJornada(mundo); if (ultima) { pantalla = 'resultados'; arriba = true; } break;
      case 'ver': viendo = id; pantalla = 'partido'; arriba = true; break;
      case 'volver': pantalla = 'resultados'; arriba = true; break;
    }
    if (error) { avisar(error); return; }
    guardar();
    pintar();
    if (arriba) window.scrollTo(0, 0);
  });

  app.addEventListener('change', ev => {
    const e = yo === null ? null : mundo.equipos[yo];
    if (!e) return;
    if (ev.target.id === 'tactica') e.tactica = ev.target.value;
    else if (ev.target.id === 'formacion') M.cambiarFormacion(e, ev.target.value);
    else return;
    guardar();
    pintar();
  });

  /* Botón Atrás de Android. Devuelve true si el juego lo ha usado. */
  window.atras = () => {
    if (modal.style.display === 'block') { cerrarModal(); return true; }
    if (pantalla === 'jugando') { avisar('Usa «Abandonar» para salir del partido.'); return true; }
    if (pantalla === 'partido') pantalla = 'resultados';
    else if (yo === null && pantalla !== 'resultados') return false;
    else if (yo !== null && pantalla !== 'inicio') pantalla = 'inicio';
    else cerrarSesion();
    pintar();
    return true;
  };

  A.estadio();
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(pintar);
})();

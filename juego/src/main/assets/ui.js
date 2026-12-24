(function () {
  'use strict';
  const M = window.Motor;
  const CLAVE = 'faunagol.v1';
  const app = document.getElementById('app');
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  let mundo = cargar();
  let yo = null;          // id del equipo con la sesión abierta
  let pantalla = 'cuentas';
  let entrando = null;    // cuenta que está pidiendo PIN
  let confirmando = '';   // acción peligrosa a la espera de un segundo toque
  let ultima = null;      // partidos de la última jornada

  function cargar() {
    try {
      const m = JSON.parse(localStorage.getItem(CLAVE));
      if (m && m.version === 1) return m;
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

  /* Cada criatura se dibuja a partir de su número de aspecto. */
  function dibujo(b) {
    const n = b.aspecto, color = M.TIPOS[b.tipo].color;
    const orejas = [
      '<path d="M12 22L8 4l16 11zM52 22l4-18-16 11z"/>',
      '<ellipse cx="17" cy="11" rx="6" ry="12"/><ellipse cx="47" cy="11" rx="6" ry="12"/>',
      '<circle cx="14" cy="16" r="9"/><circle cx="50" cy="16" r="9"/>',
      '<path d="M32 2l7 16H25z"/>'
    ][n % 4];
    const rx = 21 + (n >> 2) % 6, ry = 19 + (n >> 5) % 7;
    const ojo = 3 + (n >> 8) % 3;
    const boca = ['M24 45q8 8 16 0', 'M25 46h14', 'M24 44l4 5 4-5 4 5 4-5'][(n >> 10) % 3];
    return `<svg class="bicho" viewBox="0 0 64 64"><g fill="${color}">${orejas}<ellipse cx="32" cy="36" rx="${rx}" ry="${ry}"/></g>` +
      `<g fill="#fff"><circle cx="23" cy="32" r="${ojo + 2}"/><circle cx="41" cy="32" r="${ojo + 2}"/></g>` +
      `<g fill="#111"><circle cx="23" cy="33" r="${ojo}"/><circle cx="41" cy="33" r="${ojo}"/></g>` +
      `<path d="${boca}" fill="none" stroke="#111" stroke-width="2.5" stroke-linecap="round"/></svg>`;
  }

  function ficha(b, extra) {
    const t = M.TIPOS[b.tipo];
    return `<div class="caja"><div class="fila">${dibujo(b)}<div class="crece"><b>${esc(b.nombre)}</b> ` +
      `<span class="tipo" style="background:${t.color}">${t.nombre}</span>` +
      `<div class="peque">${M.PUESTOS[b.puesto]} · ${b.edad} años · energía ${b.energia} · moral ${b.moral} · ${b.goles} goles</div></div>` +
      `<div class="media">${b.media}</div></div>${extra || ''}</div>`;
  }

  const boton = (texto, accion, dato, clase, apagado) =>
    `<button class="${clase || ''}" data-a="${accion}" data-d="${dato === undefined ? '' : dato}" ${apagado ? 'disabled' : ''}>${texto}</button>`;

  function vistaCuentas() {
    const humanos = mundo.equipos.filter(e => e.humano);
    let h = `<h1>⚽ FaunaGol</h1><p class="sub">Temporada ${mundo.temporada} · Jornada ${mundo.jornada + 1} de ${mundo.calendario.length}</p><h2>Tus cuentas</h2>`;
    if (!humanos.length) h += '<p class="sub">Crea tu primer equipo para empezar.</p>';
    humanos.forEach(e => {
      h += `<div class="caja"><div class="fila"><span class="escudo" style="background:${esc(e.color)}"></span>` +
        `<div class="crece"><b>${esc(e.nombre)}</b><div class="peque">${e.listo ? '✅ Listo para la jornada' : '⏳ Pendiente'} · ${e.titulos} títulos</div></div>` +
        `${boton('Entrar', 'entrar', e.id)}</div>`;
      if (entrando === e.id) h += `<input id="pinEntrar" type="password" inputmode="numeric" maxlength="4" placeholder="PIN">${boton('Abrir', 'abrir', e.id, 'ancho')}`;
      h += '</div>';
    });
    if (humanos.length < M.MAX_PERFILES) {
      h += `<h2>Nueva cuenta</h2><div class="caja"><input id="nombre" maxlength="24" placeholder="Nombre del equipo">` +
        `<input id="color" type="color" value="#e8603c"><input id="pin" type="password" inputmode="numeric" maxlength="4" placeholder="PIN de 4 cifras (opcional)">` +
        `${boton('Crear equipo', 'crear', '', 'ancho')}</div>`;
    }
    if (humanos.length) {
      h += boton(M.todosListos(mundo) ? '▶ Jugar jornada' : 'Faltan cuentas por marcarse listas', 'jugar', '', 'ancho', !M.todosListos(mundo));
    }
    if (mundo.historial.length) {
      h += '<h2>Campeones</h2><div class="caja">' + mundo.historial.map(x => `<div>Temporada ${x.temporada}: <b>${esc(x.campeon)}</b></div>`).join('') + '</div>';
    }
    h += boton(confirmando === 'reiniciar' ? 'Toca otra vez para borrarlo TODO' : 'Empezar de cero', 'reiniciar', '', 'rojo ancho');
    return h;
  }

  function vistaInicio(e) {
    const { rival, casa } = M.rivalDe(mundo, e.id);
    const r = mundo.equipos[rival];
    let h = `<h1>${esc(e.nombre)}</h1><p class="sub">${e.dinero} € · Temporada ${mundo.temporada}, jornada ${mundo.jornada + 1}</p>`;
    e.avisos.forEach(a => { h += `<div class="caja">${esc(a)}</div>`; });
    if (e.evento) {
      h += `<div class="caja"><b>📣 Vestuario</b><p>${esc(M.textoEvento(e))}</p>` +
        M.EVENTOS[e.evento.tipo].opciones.map((o, i) => boton(o.texto, 'evento', i, 'gris ancho')).join('') + '</div>';
    }
    h += `<div class="caja"><b>Próximo partido</b> (${casa ? 'en casa' : 'fuera'})<p>Contra <b>${esc(r.nombre)}</b> · media ${M.fuerza(r).media} (la tuya: ${M.fuerza(e).media})</p>` +
      `Táctica<select id="tactica">${Object.entries(M.TACTICAS).map(([k, t]) => `<option value="${k}" ${k === e.tactica ? 'selected' : ''}>${t.nombre}</option>`).join('')}</select>` +
      boton(e.listo ? '✅ Listo (tocar para cambiar)' : 'Marcar como listo', 'listo', '', 'ancho') + '</div>';
    h += boton('Cambiar de cuenta', 'salir', '', 'gris ancho');
    h += boton(confirmando === 'borrar' ? 'Toca otra vez para borrar esta cuenta' : 'Borrar cuenta', 'borrar', '', 'rojo ancho');
    return h;
  }

  function vistaPlantilla(e) {
    let h = '<h2>Titulares</h2>' + boton('Alinear a los mejores', 'auto', '', 'gris ancho') + '<div class="caja">';
    M.ALINEACION.forEach((puesto, i) => {
      h += `<div class="fila"><span style="width:84px">${M.PUESTOS[puesto]}</span><select data-hueco="${i}">` +
        e.plantilla.map(b => `<option value="${b.id}" ${e.titulares[i] === b.id ? 'selected' : ''}>${esc(b.nombre)} (${b.puesto} ${b.media}, ⚡${b.energia})</option>`).join('') +
        '</select></div>';
    });
    h += `</div><p class="sub">Tipos: Fuego gana a Hoja, Hoja a Agua, Agua a Fuego; Rayo a Viento, Viento a Roca, Roca a Rayo.</p><h2>Plantilla (${e.plantilla.length}/${M.MAX_PLANTILLA})</h2>`;
    e.plantilla.forEach(b => {
      h += ficha(b, '<div class="fila" style="margin-top:8px">' +
        boton(b.media >= b.potencial ? 'Al máximo' : `Entrenar ${M.costeEntreno(b)} €`, 'entrenar', b.id, 'gris crece', b.media >= b.potencial) +
        boton(confirmando === 'vender' + b.id ? '¿Seguro?' : `Vender ${Math.round(M.valor(b) * 0.8)} €`, 'vender', b.id, 'rojo crece') + '</div>');
    });
    return h;
  }

  function vistaMercado(e) {
    let h = `<h2>Mercado</h2><p class="sub">Tienes ${e.dinero} €. Cambia cada jornada y lo comparten todas tus cuentas.</p>`;
    mundo.mercado.forEach(b => {
      h += ficha(b, boton(`Fichar por ${M.valor(b)} € (sueldo ${M.sueldo(b)})`, 'fichar', b.id, 'ancho', e.dinero < M.valor(b)));
    });
    return h;
  }

  function tabla() {
    let h = '<div class="caja"><table><tr><th>#</th><th class="nom">Equipo</th><th>PJ</th><th>G</th><th>E</th><th>P</th><th>DG</th><th>Pts</th></tr>';
    M.clasificacion(mundo).forEach((f, i) => {
      const e = mundo.equipos[f.id];
      h += `<tr class="${e.humano ? 'humano' : ''}"><td>${i + 1}</td><td class="nom">${esc(e.nombre)}</td><td>${f.pj}</td><td>${f.g}</td><td>${f.emp}</td><td>${f.p}</td><td>${f.gf - f.gc}</td><td><b>${f.pts}</b></td></tr>`;
    });
    return h + '</table></div>';
  }

  function vistaResultados() {
    let h = '<h1>Resultados</h1>';
    const nombre = id => esc(mundo.equipos[id].nombre);
    ultima.forEach(r => {
      const mio = mundo.equipos[r.local].humano || mundo.equipos[r.visitante].humano;
      h += `<div class="caja"><div class="marcador">${nombre(r.local)} ${r.goles[0]} - ${r.goles[1]} ${nombre(r.visitante)}</div>`;
      if (mio) h += r.cronica.map(g => `<div class="peque">${g.minuto}' ⚽ ${esc(g.autor)} (${nombre(g.equipo)})</div>`).join('');
      h += '</div>';
    });
    return h + '<h2>Clasificación</h2>' + tabla() + boton('Continuar', 'salir', '', 'ancho');
  }

  function pintar() {
    const e = yo === null ? null : mundo.equipos[yo];
    let h;
    if (pantalla === 'resultados') h = vistaResultados();
    else if (!e) h = vistaCuentas();
    else {
      h = { inicio: () => vistaInicio(e), plantilla: () => vistaPlantilla(e), mercado: () => vistaMercado(e), liga: () => '<h2>Liga</h2>' + tabla() }[pantalla]();
      h += '<nav>' + [['inicio', 'Inicio'], ['plantilla', 'Plantilla'], ['mercado', 'Mercado'], ['liga', 'Liga']]
        .map(([k, t]) => boton(t, 'ir', k, k === pantalla ? 'activo' : '')).join('') + '</nav>';
    }
    app.innerHTML = h;
  }

  const abrirSesion = id => { yo = id; pantalla = 'inicio'; entrando = null; };
  const cerrarSesion = () => { yo = null; pantalla = 'cuentas'; entrando = null; };
  const valorDe = id => document.getElementById(id).value;

  app.addEventListener('click', ev => {
    const b = ev.target.closest('button[data-a]');
    if (!b) return;
    const a = b.dataset.a, d = b.dataset.d, id = Number(d);
    const e = yo === null ? null : mundo.equipos[yo];
    const clave = a === 'vender' ? a + d : a;
    if (['reiniciar', 'borrar', 'vender'].includes(a) && confirmando !== clave) { confirmando = clave; pintar(); return; }
    confirmando = '';
    let error = '';
    let arriba = false;
    switch (a) {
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
      case 'vender': error = M.vender(mundo, e, id); break;
      case 'borrar': M.borrarPerfil(mundo, yo); cerrarSesion(); arriba = true; break;
      case 'reiniciar': mundo = M.nuevoMundo(Date.now() | 0); cerrarSesion(); arriba = true; break;
      case 'jugar': ultima = M.jugarJornada(mundo); if (ultima) { pantalla = 'resultados'; arriba = true; } break;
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
    else if (ev.target.dataset.hueco !== undefined) M.ponerTitular(e, Number(ev.target.dataset.hueco), Number(ev.target.value));
    else return;
    guardar();
    pintar();
  });

  /* Botón Atrás de Android. Devuelve true si el juego lo ha usado. */
  window.atras = () => {
    if (yo === null && pantalla !== 'resultados') return false;
    if (yo !== null && pantalla !== 'inicio') pantalla = 'inicio'; else cerrarSesion();
    pintar();
    return true;
  };

  pintar();
})();

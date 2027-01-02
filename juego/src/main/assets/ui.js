(function () {
  'use strict';
  const M = window.Motor, A = window.Arte, P = window.Partido, G = window.Jugable;
  const CLAVE = 'faunagol.v1';
  const app = document.getElementById('app'), modal = document.getElementById('modal');
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const PROPIAS = 'faunagol.propias';   // aparte de la partida: no se borran al empezar de cero
  let propias = [];
  try { propias = JSON.parse(localStorage.getItem(PROPIAS)) || []; } catch (e) { /* lista dañada */ }
  window.Dex.propias(propias);
  let borrador = null;                  // criatura que se está creando o cambiando
  const AJUSTES = 'faunagol.ajustes';   // rango y precio por criatura
  let ajustes = {};
  try { ajustes = JSON.parse(localStorage.getItem(AJUSTES)) || {}; } catch (e) { /* dañados */ }
  window.Dex.ajustes(ajustes);
  let busca = '';                       // buscador de «Mis criaturas»
  let informe = null;                   // resultado de la última carga de archivos
  let ajustando = null;                 // especie elegida en el editor
  let mundo = cargar();
  let yo = null;          // id del equipo con la sesión abierta
  let pantalla = 'cuentas';
  let entrando = null;    // cuenta que está pidiendo PIN
  const fechasDe = c => mundo.calendario.length > 18 ? c.largas : c.fechas;
  let visto = 0;           // jugador rival por el que se ha abierto una plantilla
  let confirmando = '';   // acción peligrosa a la espera de un segundo toque
  let ultima = null;      // partidos de la última jornada
  let viendo = null;      // partido que se está viendo
  let control = null;
  let enJuego = null;     // partido que se está jugando a mano
  let sub = '';           // pestaña o filtro dentro de un apartado
  let entrenoId = null, entrenoStat = 'atq', barraEntreno = null;
  const I = window.Importar, E = window.Eventos, D = window.Dex, H = window.Historias, C = window.Copas, N = window.Mini;
  let porRestaurar = null;              // copia leída, pendiente de confirmar
  let pestana = 'partidos';             // pestaña del calendario

  function cargar() {
    try {
      const m = M.migrar(JSON.parse(localStorage.getItem(CLAVE)));
      if (m) return m;
    } catch (e) { /* partida dañada: se empieza otra */ }
    return M.nuevoMundo(Date.now() | 0);
  }
  const ANTES = 'faunagol.antesReinicio';   // la partida tal como estaba antes de quitar fichajes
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
  /* Los colores de carta, con las medias de la referencia: oro desde 75 y morada desde 90. */
  const rareza = b => b.media >= 90 ? 'leyenda' : b.media >= 75 ? 'oro' : b.media >= 70 ? 'plata' : 'bronce';
  /* Las fotos de los objetos, que pones tú con enlaces. */
  const FOTOS = 'faunagol.objetos';
  let fotos = null;
  const fotosObjetos = () => { if (!fotos) { try { fotos = JSON.parse(localStorage.getItem(FOTOS)) || {}; } catch (x) { fotos = {}; } } return fotos; };
  const nombreObjeto = k => k === 'teraorbe' ? 'Orbe Teracristal' : (M.datoObjeto(k) || {}).nombre || (M.MEDICINAS[k] || [])[0] || (k === 'megapiedra' ? 'Megapiedra' : '');
  function fotoObjeto(k, clase) {
    const url = fotosObjetos()[k] || (M.esMega(k) ? fotosObjetos().megapiedra : '');     // sin foto propia, la genérica
    return url && D.imagenValida(url) ? `<img class="${clase}" alt="${esc(nombreObjeto(k))}" title="${esc(nombreObjeto(k))}" src="${esc(url)}">` : '';
  }
  /* Lee la hoja (Excel o CSV) con columnas nombre y enlace. */
  async function ponerFotosObjetos(archivo) {
    const bytes = new Uint8Array(await new Response(archivo).arrayBuffer());
    let filas;
    try {
      filas = bytes[0] === 0x50 && bytes[1] === 0x4b ? await I.hoja(bytes) : I.celdas(await leerTexto(archivo));
    } catch (x) { avisar('No se puede leer ese archivo. Guárdalo como .xlsx o .csv.'); return; }
    const { pares, sinEnlace, desconocidos } = I.objetos(filas, Object.keys(M.OBJETOS).concat(Object.keys(M.MEDICINAS), M.todasLasMegas(), 'megapiedra', 'teraorbe').map(k => [k, nombreObjeto(k)]));
    const nuevos = Object.assign({}, fotosObjetos()), mal = [];
    await Promise.all(pares.map(async ([k, url]) => { if (D.imagenValida(url) && await carga(url)) nuevos[k] = url; else mal.push(nombreObjeto(k)); }));
    try { localStorage.setItem(FOTOS, JSON.stringify(nuevos)); } catch (x) { avisar('No queda sitio para más imágenes.'); return; }
    fotos = nuevos;
    informeObjetos = [`${pares.length - mal.length} foto(s) puestas.`].concat(
      mal.length ? [`El enlace no abre una imagen: ${mal.join(', ')}.`] : [],
      desconocidos.length ? [`Nombres que no conozco: ${desconocidos.join(', ')}.`] : [],
      sinEnlace ? [`${sinEnlace} sin enlace.`] : []);
    pintar();
  }
  let informeObjetos = null;
  const animo = b => b.moral >= 60 ? '◡' : b.moral >= 35 ? '–' : '︵';
  const tono = b => b.moral >= 75 ? 'feliz' : b.moral >= 55 ? 'bien' : b.moral >= 35 ? 'serio' : 'enfadado';
  const HUMOR = { feliz: 'Muy feliz', bien: 'Contento', serio: 'Molesto', enfadado: 'Enfadado' };

  /* La barra entera es el máximo; se pone naranja a la mitad y roja cuando queda un cuarto. */
  const barraEnergia = b => `<div class="energia${b.energia <= 25 ? ' roja' : b.energia <= 50 ? ' naranja' : ''}" title="Energía ${b.energia} de 100"><u style="width:${b.energia}%"></u></div>`;
  function carta(b, o) {
    o = o || {};
    return `<div class="carta ${rareza(b)}">${b.variocolor ? '<span class="vario">★</span>' : ''}${o.capitan ? '<span class="cap">C</span>' : ''}<div class="cab"><span${o.media < b.media ? ' class="fuera"' : ''}>${o.media || b.media}</span><small>${o.et || M.rolDe(b)}</small></div>` +
      `<div class="foto"><img alt="" src="${A.criatura(b)}"><span class="tipos">${M.tiposDe(b).map(A.tipo).join('')}</span></div>${b.objeto && M.datoObjeto(b.objeto) ? fotoObjeto(b.objeto, 'obj') || `<i class="obj" title="${esc(nombreObjeto(b.objeto))}">✦</i>` : ''}<span class="cara ${tono(b)}">${animo(b)}</span>${b.forma ? `<span class="racha ${b.forma > 0 ? 'sube' : 'baja-forma'}">${b.forma > 0 ? '▲' : '▼'}${Math.abs(b.forma)}</span>` : ''}<div class="nom${b.nombre.length > 10 ? ' largo muylargo' : ''}">${esc(b.nombre)}</div>` +
      `<div class="precio">${eur(M.valor(b))}</div>${b.baja ? `<span class="baja">${b.baja.motivo === 'lesión' ? '✚' : '⛔'} ${b.baja.n}</span>` : ''}${barraEnergia(b)}</div>`;
  }
  const mejorDe = e => e.plantilla.reduce((a, b) => b.media > a.media ? b : a);

  const mascota = (texto, extra) => `<div class="panel globo"><div class="retrato-mascota">${A.icono('mascota', 52)}</div><div class="crece">` +
    `<span class="etiqueta">Chispa</span><div>${texto}</div>${extra || ''}</div></div>`;
  const titulo = (icono, texto) => `<h1>${A.icono(icono, 40)}${texto}</h1>`;

  let apertura = null;                  // sesión de sobres: cuántos hay y cuántas cartas van
  /* La ronda de copa que toca, con el nombre de la competición que juega esta cuenta. */
  function nombreRonda(e) {
    const r = mundo.ronda;
    if (!r) return '';
    const i = e ? r.cruces.findIndex(p => p.includes(e.id)) : -1;
    if (i < 0) return `${r.nombre} · ${r.fase}`;
    const comp = C.compDe(r, i);
    return `${C.COPAS[comp].nombre} · ${r.fases ? r.fases[comp] : r.fase}`;
  }
  const sobresDe = e => e.sobres + ((e.porVer || []).length ? 1 : 0);

  function sinSobresModal(e) {
    const falta = Math.ceil(M.sobreGratis(e, Date.now()) / 60000);
    abrirModal(`<div class="vacio-sobres"><h1>No te quedan sobres</h1><p>Próximo sobre gratis en</p><div class="cuenta">${Math.floor(falta / 60)}h ${falta % 60}m</div>` +
      `<div class="fila">${boton(`Comprar · ${eur(M.PRECIO_SOBRE)}`, 'comprarSobre', '', 'amarillo ancho', e.dinero < M.PRECIO_SOBRE)}${boton('Ir al menú', 'dejarSobre', '', 'ancho')}</div></div>`);
    modal.className = 'gala sobre';
  }

  function sobreModal(e, aviso) {
    e.porVer = e.porVer || [];
    if (!e.porVer.length && apertura.abiertos < apertura.sobres && e.sobres) { M.abrirSobre(mundo, e); apertura.abiertos++; guardar(); }
    const b = e.porVer[0];
    if (!b) { apertura = null; cerrarModal(); pintar(); return; }
    const total = apertura.total, numero = total - e.porVer.length - (apertura.sobres - apertura.abiertos) * 3 + 1;
    const quedan = total - numero + 1, nuevo = !e.plantilla.some(x => x.especie === b.especie);
    abrirModal(`<span class="rotulo">Sobre ${Math.max(1, apertura.abiertos)} de ${Math.max(1, apertura.sobres)} · Carta ${numero} de ${total}</span><h1>${esc(b.nombre)}</h1>` +
      `<p>⬅ Desliza a la izquierda para <b>fichar</b> · a la derecha para <b>triturar</b> ➡</p><p>${nuevo ? '⭐ No lo tienes todavía' : 'Ya tienes uno igual'}</p>` +
      `<div class="deslizable">${carta(b)}</div>${aviso ? `<p class="aviso-sobre">${esc(aviso)}</p>` : ''}` +
      `<div class="fila">${boton('⬅ Fichar', 'quedarse', '', 'amarillo ancho')}${boton(`Triturar +${eur(M.triturado(b))} ➡`, 'triturar', '', 'rojo ancho')}</div>` +
      `<p>Quedan ${quedan} carta${quedan === 1 ? '' : 's'}</p><div class="fila">${boton('Fichar todas las que quedan', 'quedarTodas', '', 'ancho')}${boton('Ir al menú', 'dejarSobre', '', 'ancho')}</div>`);
    modal.className = 'gala sobre';
  }

  function decidir(e, fichar) {
    const error = M.decidirCarta(mundo, e, fichar);
    guardar();
    sobreModal(e, error);
  }

  /* Arrastrar la carta: izquierda ficha, derecha tritura. */
  let arrastre = null;
  document.addEventListener('pointerdown', ev => {
    const c = ev.target.closest && ev.target.closest('.deslizable');
    if (c) { arrastre = { c, x: ev.clientX, dx: 0 }; c.setPointerCapture(ev.pointerId); }
  });
  document.addEventListener('pointermove', ev => {
    if (!arrastre) return;
    arrastre.dx = ev.clientX - arrastre.x;
    arrastre.c.style.transform = `translateX(${arrastre.dx}px) rotate(${arrastre.dx / 18}deg)`;
  });
  const soltar = ev => {
    if (!arrastre) return;
    const { c, dx } = arrastre;
    arrastre = null;
    c.style.transform = '';
    if (ev.type === 'pointerup' && Math.abs(dx) > 80 && yo !== null) decidir(mundo.equipos[yo], dx < 0);
  };
  document.addEventListener('pointerup', soltar);
  document.addEventListener('pointercancel', soltar);

  /* Formación: dejar pulsada una criatura y soltarla sobre otra las cambia (en el campo o desde las reservas). */
  const MOVIBLE = '[data-a=hueco], .reservas [data-a=ficha]';
  let mudanza = null, recienSoltada = 0;
  const debajo = ev => { const el = document.elementFromPoint(ev.clientX, ev.clientY); return el && el.closest(MOVIBLE); };
  function finMudanza() {
    if (!mudanza) return null;
    const m = mudanza;
    mudanza = null;
    clearTimeout(m.espera);
    if (m.sombra) { m.sombra.remove(); m.origen.classList.remove('cogida'); document.querySelectorAll('.destino').forEach(x => x.classList.remove('destino')); }
    return m;
  }
  const llevar = ev => { mudanza.sombra.style.left = ev.clientX + 'px'; mudanza.sombra.style.top = ev.clientY + 'px'; };
  document.addEventListener('pointerdown', ev => {
    const origen = ev.target.closest && ev.target.closest(MOVIBLE);
    finMudanza();
    if (!origen || !origen.querySelector('.carta') || yo === null || ev.button > 0) return;
    mudanza = { origen, x: ev.clientX, y: ev.clientY, sombra: null };
    mudanza.espera = setTimeout(() => {
      const carta = origen.querySelector('.carta'), r = carta.getBoundingClientRect(), s = document.createElement('div');
      s.className = 'arrastrada';
      s.style.width = r.width + 'px';
      s.style.height = r.height + 'px';
      s.appendChild(carta.cloneNode(true));
      document.body.appendChild(s);
      mudanza.sombra = s;
      origen.classList.add('cogida');
      llevar(ev);
      if (navigator.vibrate) navigator.vibrate(30);
    }, 350);
  });
  document.addEventListener('pointermove', ev => {
    if (!mudanza) return;
    // Si se mueve antes de tiempo es que está desplazando la pantalla.
    if (!mudanza.sombra) { if (Math.hypot(ev.clientX - mudanza.x, ev.clientY - mudanza.y) > 10) finMudanza(); return; }
    llevar(ev);
    const d = debajo(ev);
    document.querySelectorAll('.destino').forEach(x => x.classList.remove('destino'));
    if (d && d !== mudanza.origen) d.classList.add('destino');
  });
  document.addEventListener('touchmove', ev => {
    if (!mudanza || !mudanza.sombra) return;
    ev.preventDefault();                           // mientras se arrastra, la pantalla no se desplaza sola
    const y = ev.touches[0].clientY;               // salvo en los bordes, para llegar a las reservas
    if (y > window.innerHeight - 110) window.scrollBy(0, 14); else if (y < 70) window.scrollBy(0, -14);
  }, { passive: false });
  document.addEventListener('contextmenu', ev => { if (ev.target.closest && ev.target.closest(MOVIBLE)) ev.preventDefault(); });
  document.addEventListener('pointercancel', finMudanza);
  document.addEventListener('pointerup', ev => {
    const m = finMudanza();
    if (!m || !m.sombra) return;
    recienSoltada = Date.now();
    const d = debajo(ev);
    if (!d || d === m.origen) return;
    const e = mundo.equipos[yo], hueco = x => x.dataset.a === 'hueco' ? Number(x.dataset.d) : null;
    const de = hueco(m.origen), a = hueco(d);
    if (de !== null && a !== null) {
      const t = e.titulares;
      [t[de], t[a]] = [t[a], t[de]];
    } else if (a !== null) M.ponerTitular(e, a, Number(m.origen.dataset.d));
    else if (de !== null) M.ponerTitular(e, de, Number(d.dataset.d));
    else if (!M.moverReserva(e, Number(m.origen.dataset.d), Number(d.dataset.d))) return;
    guardar();
    pintar();
  });
  // Soltar no cuenta como toque.
  document.addEventListener('click', ev => {
    if (Date.now() - recienSoltada < 400 && ev.target.closest(MOVIBLE)) { ev.stopPropagation(); ev.preventDefault(); }
  }, true);

  function cabecera(e) {
    return `<div class="barra"><div class="club" style="background:${esc(A.tono(e.color, -0.15))}"><b>${escudo(e, 18)} ${esc(e.nombre)}</b><span>Temporada ${mundo.temporada} · Jornada ${mundo.jornada + 1}</span></div>` +
      `<div class="dato">${A.icono('moneda', 18)}${eur(e.dinero)}</div>` +
      boton(A.icono('sobre', 20) + sobresDe(e), 'sobre', '', 'amarillo') + boton('Salir', 'salir') + '</div>';
  }

  let verIconos = false;
  function vistaCuentas() {
    const humanos = mundo.equipos.filter(e => e.humano);
    const turno = e => M.enTurno(mundo, e.id);
    let h = titulo('partido', 'FaunaGol') + mascota(humanos.length ? '¿Quién juega ahora? Cada partido se juega al momento; la jornada se cierra cuando han jugado todas las cuentas.' : 'Bienvenido. Crea tu primer equipo para empezar la liga.');
    h += boton(verIconos ? '🖼 Cerrar las imágenes de los tipos' : '🖼 Imágenes de los tipos', 'verIconos', '', 'amarillo ancho') + (verIconos ? panelIconos() : '');
    h += boton('✎ Mis criaturas: nombre, tipo y rango', 'ir', 'editor', 'amarillo ancho');
    humanos.forEach(e => {
      h += `<div class="panel"><div class="fila"><img alt="" width="48" height="48" src="${A.criatura(mejorDe(e))}" style="background:${esc(e.color)};border:3px solid #2a1c3f">` +
        `<div class="crece"><h2 style="margin:0">${escudo(e, 24)} ${esc(e.nombre)}</h2><div class="suave">${!turno(e) ? '💤 Descansa' : e.listo || M.partidoJugado(mundo, e.id) ? '✅ Listo' : '⏳ Pendiente'} · media ${M.fuerza(e).media} · ${e.titulos} títulos</div></div>` +
        `${boton('Entrar', 'entrar', e.id, 'amarillo')}</div>`;
      // Con PIN solo se borra desde dentro de la cuenta.
      if (!e.pin) h += boton(confirmando === 'borrar' + e.id ? '¿Seguro? Toca otra vez para borrar ' + esc(e.nombre) : '🗑 Borrar cuenta', 'borrar', e.id, 'rojo ancho');
      if (entrando === e.id) h += `<input id="pinEntrar" type="password" inputmode="numeric" maxlength="4" placeholder="PIN">${boton('Abrir', 'abrir', e.id, 'verde ancho')}`;
      h += '</div>';
    });
    if (humanos.length) h += boton(M.todosListos(mundo) ? '▶ Jugar ' + (mundo.ronda ? `${mundo.ronda.nombre} · ${mundo.ronda.fase}` : 'jornada ' + (mundo.jornada + 1)) : 'Faltan cuentas por marcarse listas', 'jugar', '', 'verde ancho', !M.todosListos(mundo));
    if (M.nacionales(mundo).length < 20) h += `<div class="panel"><p>Tu liga todavía es de ${M.nacionales(mundo).length} equipos. Pasará a 20 al acabar esta temporada, o ya si la empiezas de nuevo (conservas plantillas y dinero; se borra la clasificación actual).</p>${boton(confirmando === 'liga20' ? '¿Seguro? Toca otra vez' : 'Empezar ya la liga de 20', 'liga20', '', 'amarillo ancho')}</div>`;
    if (humanos.length < M.MAX_PERFILES) {
      h += `<div class="panel"><h2>Nueva cuenta</h2><p class="suave">Todas tus cuentas juegan en la misma liga.</p><input id="nombre" maxlength="24" placeholder="Nombre del equipo">` +
        `<input id="mediaIni" type="number" inputmode="numeric" min="1" max="150" placeholder="Media de la plantilla (opcional)">` +
        `<select id="formacionIni">${Object.keys(M.FORMACIONES).map(f => `<option value="${f}" ${f === '4-3-3' ? 'selected' : ''}>Formación ${f}</option>`).join('')}</select>` +
        `<input id="color" type="color" value="#e8603c"><input id="pin" type="password" inputmode="numeric" maxlength="4" placeholder="PIN de 4 cifras (opcional)">` +
        (propias.some(p => !p.oculta) ? '<label class="casilla"><input id="conPropias" type="checkbox" checked> Empezar con mis criaturas</label>' : '') +
        `${boton('Crear equipo', 'crear', '', 'rosa ancho')}</div>`;
    }
    if (mundo.historial.length) {
      h += '<div class="panel"><h2>Campeones</h2>' + mundo.historial.map(x => `<div>Temporada ${x.temporada}: <b>${esc(x.campeon)}</b></div>`).join('') + '</div>';
    }
    h += `<div class="panel"><h2>Cambiar de móvil</h2><p class="suave">Guarda una copia con tus cuentas y criaturas (por ejemplo en Google Drive) y ábrela en el otro móvil.</p>` +
      boton('💾 Guardar copia', 'exportar', '', 'verde ancho') +
      (porRestaurar
        ? `<p><b>La copia trae: ${esc(porRestaurar.cuentas.join(', ') || 'ninguna cuenta')}</b> (${esc(String(porRestaurar.copia.fecha || '').slice(0, 10))}). Sustituirá todo lo que hay en este móvil.</p>` +
          boton('Sí, restaurar', 'restaurar', '', 'rojo ancho') + boton('Cancelar', 'noRestaurar', '', 'ancho')
        : '<label>Restaurar una copia</label><input id="copia" type="file">') + '</div>';
    h += `<div class="panel suave">${D.especies.filter(x => x.tux).length} criaturas son del proyecto <b>Tuxemon</b> (tuxemon.org), con licencias Creative Commons (creativecommons.org/licenses), recortadas.` +
      `<details><summary>Ver autores</summary>${window.Tux.map(x => `<div>${esc(x.n)}: ${esc(x.autor)} (${x.lic})</div>`).join('')}</details></div>`;
    if (mundo.equipos.some(e => e.humano)) h += `<div class="panel"><h2>Reiniciar todo</h2><div class="suave">Liga nueva desde la jornada 1 con tus mismas cuentas: plantillas nuevas, dinero inicial, 4 sobres y sin objetos ni mejoras.</div>` +
      boton('Reiniciar todo', 'verReinicio', '', 'rojo ancho') +
      (localStorage.getItem(ANTES) ? boton(confirmando === 'deshacerReinicio' ? 'Toca otra vez: vuelve todo a como estaba antes' : 'Deshacer el último reinicio', 'deshacerReinicio', '', 'ancho') : '') + '</div>';
    h += boton(confirmando === 'reiniciar' ? 'Toca otra vez para borrarlo TODO' : 'Empezar de cero', 'reiniciar', '', 'rojo ancho');
    return h;
  }

  const resumen = r => `${esc(mundo.equipos[r.local].nombre)} ${r.goles[0]} - ${r.goles[1]} ${esc(mundo.equipos[r.visitante].nombre)}`;

  function vistaInicio(e) {
    const { rival, casa } = M.rivalDe(mundo, e.id);
    const r = mundo.equipos[rival];
    const ronda = nombreRonda(e);
    let h = titulo('inicio', 'Inicio') + mascota(e.avisos.length ? e.avisos.map(esc).join('<br>') : 'Revisa la formación, ficha lo que te falte y márcate como listo.',
      sobresDe(e) ? boton(`Abrir sobre (${sobresDe(e)})`, 'sobre', '', 'rosa') : '');
    (mundo.traspasos || []).filter(t => t.de === e.id || t.a === e.id).forEach(t => {
      const de = mundo.equipos[t.de], b = de.plantilla.find(x => x.id === t.id);
      if (!b) return;
      const cabeza = `<div class="fila">${foto(b, 56)}<div class="crece"><b>${esc(b.nombre)}</b><div class="suave">${M.rolDe(b)} · ${b.media} · vale ${eur(M.valor(b))}${t.de === e.id ? ' · ' + papelEnOnce(e, b) : ''}</div></div></div>`;
      if (t.de === e.id) {
        const destino = t.a === null ? null : mundo.equipos[t.a];
        h += `<div class="panel"><h2>🚪 Pide el traspaso</h2>${cabeza}<p>${destino ? `Quiere irse al <b>${esc(destino.nombre)}</b>.` : 'Quiere salir, le da igual adónde.'}</p>` +
          (t.liberado ? `<p class="suave">Le has dado permiso: falta que ${esc(destino.nombre)} lo fiche.</p>` :
            boton(`Dejarle ir (+${eur(M.valor(b))})`, 'traspaso', b.id + ':salir', 'verde ancho') +
            (t.hablado ? '' : boton('Convencerle (+20 % de sueldo)', 'traspaso', b.id + ':convencer', 'ancho')) +
            boton('Negarse', 'traspaso', b.id + ':no', 'rojo ancho')) + '</div>';
      } else {
        h += `<div class="panel"><h2>✉ Quiere jugar en tu equipo</h2>${cabeza}<p>Ahora está en el <b>${esc(de.nombre)}</b>.</p>` +
          (t.liberado ? boton(`Ficharle (${eur(M.valor(b))})`, 'llegada', b.id + ':si', 'verde ancho', e.dinero < M.valor(b)) : '<p class="suave">Su club todavía no ha contestado.</p>') +
          boton('No, gracias', 'llegada', b.id + ':no', 'ancho') + '</div>';
      }
    });
    (mundo.ofertas || []).filter(o => o.de === e.id).forEach(o => {
      const b = e.plantilla.find(x => x.id === o.id), q = mundo.equipos[o.a];
      if (!b) return;
      const origen = { liga: 'de tu liga', champions: 'de la Champions', fuera: 'de otra liga' }[o.origen];
      h += `<div class="panel"><h2>💰 Oferta por ${esc(b.nombre)}</h2><div class="fila">${foto(b, 56)}<div class="crece"><b>${esc(b.nombre)}</b><div class="suave">${M.rolDe(b)} · ${b.media} · vale ${eur(M.valor(b))} · ${papelEnOnce(e, b)}</div></div></div>` +
        `<p>${escudo(q, 20)} El <b>${esc(q.nombre)}</b> (${origen}) ofrece <b>${eur(o.precio)}</b>.</p><p class="suave">Si no contestas, caduca en ${Math.min(M.PLAZO_OFERTA, Math.max(1, M.PLAZO_OFERTA - ((mundo.temporada * 100 + mundo.jornada) - o.desde)))} jornada(s).</p>` +
        boton(`Vender (+${eur(o.precio)})`, 'oferta', b.id + ':vender', 'verde ancho', e.plantilla.length <= 11) +
        (o.regateada ? '' : boton('Pedir un 15 % más', 'oferta', b.id + ':pedir', 'amarillo ancho')) +
        boton('Rechazar', 'oferta', b.id + ':no', 'rojo ancho') + '</div>';
    });
    if (sinRol(e).length) h += `<div class="panel"><h2>🗣 Roles de la plantilla</h2><div class="suave">Negocia con cada uno qué papel tendrá.</div>${botonRoles(e)}</div>`;
    const exige = e.plantilla.find(b => e.exige && b.id === e.exige.id);
    if (exige) h += `<div class="panel"><h2>🗣 ${esc(exige.nombre)} quiere hablar de su rol</h2><div class="fila">${foto(exige, 56)}<div class="crece"><b>${esc(exige.nombre)}</b><div class="suave">${M.rolDe(exige)} · ${exige.media} · ego ${egoTexto(exige)}</div></div></div>` +
      `<p>Pide ser <b>${M.PAPELES[M.exigencia(e, exige).papel].nombre}</b>.</p>${boton('Negociar', 'rol', exige.id, 'amarillo ancho')}</div>`;
    const pide = e.pide && e.plantilla.find(b => b.id === e.pide.id);
    if (pide) h += `<div class="panel"><h2>💶 ${esc(pide.nombre)} pide una subida</h2><p>Quiere un ${e.pide.pct} % más: de ${eur(M.sueldo(pide))} a ${eur(Math.round(M.sueldo(pide) * (1 + e.pide.pct / 100)))} por jornada. Si no contestas antes del próximo partido de liga, lo toma como un no.</p>` +
      boton('Aceptar', 'subida', 'si', 'verde ancho') + boton('Ofrecerle la mitad', 'subida', 'medio', 'ancho') + boton('Negarse', 'subida', 'no', 'rojo ancho') + '</div>';
    if (e.evento) {
      h += `<div class="panel"><h2>📣 Vestuario</h2><p>${esc(M.textoEvento(e))}</p>` +
        M.EVENTOS[e.evento.tipo].opciones.map((o, i) => boton(o.texto, 'evento', i, 'ancho')).join('') + '</div>';
    }
    if (!r) h += `<div class="panel"><h2>🏆 ${ronda}</h2><p>Se juega sin ti. Sal a la pantalla de cuentas y pulsa jugar.</p></div>`;
    else h += `<div class="panel"><h2>${ronda ? '🏆 ' + ronda : 'Próximo partido'} (${casa ? 'en casa' : 'fuera'})</h2><div class="fila"><div class="crece marcador">${escudo(e, 48)}<br>${esc(e.nombre)}<div class="suave">media ${M.fuerza(e).media}</div></div>` +
      `<b class="pf">VS</b><div class="crece marcador">${escudo(r, 48)}<br>${esc(r.nombre)}<div class="suave">media ${M.fuerza(r).media}</div>${boton('Ver jugadores', 'rival', r.id)}</div></div>` +
      `<select id="tactica">${Object.entries(M.TACTICAS).map(([k, t]) => `<option value="${k}" ${k === e.tactica ? 'selected' : ''}>Táctica ${t.nombre.toLowerCase()}</option>`).join('')}</select>` +
      (M.partidoJugado(mundo, e.id)
        ? `<p class="marcador">Jugado: ${resumen(M.partidoJugado(mundo, e.id))}</p><div class="suave">El siguiente partido, cuando jueguen las demás cuentas. Faltan: ${sinJugar().map(q => esc(q.nombre)).join(', ') || 'ninguna'}.</div>${boton('Ver notas, dinero y resumen', 'verResumen', '', 'amarillo ancho')}`
        : boton('⚽ Jugar el partido', 'previa', '', 'amarillo ancho') +
          boton(e.listo ? `✅ Esperando a ${esc(r.nombre)} (tocar para cancelar)` : r.humano && !r.listo ? `Simular (cuando ${esc(r.nombre)} también quiera)` : '⏩ Simular el partido', 'listo', '', 'verde ancho')) + '</div>';
    const posicion = M.clasificacion(mundo).findIndex(f => f.id === e.id) + 1;
    const meta = M.metaLikes(e);
    const objetivo = M.objetivoDe(mundo, e);
    h += `<div class="panel"><h2>🎯 Objetivo de la temporada</h2><div>Quedar ${objetivo}º o mejor${mundo.resultados.length ? ` · vas ${posicion}º` : ''}. Premio por acabar ahí: <b>${eur(M.premioObjetivo(mundo, objetivo))}</b>, y más por cada puesto por encima.</div></div>`;
    h += `<div class="panel"><h2>♥ Meta de me gusta</h2><div class="suave">${Math.min(meta.lleva, meta.total)} / ${meta.total} · premio: ${meta.premio}. Se consiguen jugando partidos.</div><div class="progreso"><u style="width:${Math.min(100, meta.lleva * 100 / meta.total)}%"></u></div>` +
      (meta.lleva >= meta.total ? boton('🎁 Recoger premio', 'meta', '', 'amarillo ancho') : '') + '</div>';
    h += `<div class="panel"><h2>El club</h2><div>${posicion}º en la liga · ${M.fase(e)} · afición ${e.aficion}/100<br>Álbum ${e.album.length}/${visibles()}</div></div>`;
    h += `<div class="panel" style="text-align:center"><h2>Escudo</h2>${escudo(e, 96)}<label>Elegir una imagen</label><input id="escudo" type="file" accept="image/*">` +
      (e.escudo ? boton('Quitar imagen', 'quitarEscudo', '', 'ancho') : '') + '</div>';
    h += boton(confirmando === 'borrar' ? 'Toca otra vez para borrar esta cuenta' : 'Borrar cuenta', 'borrar', '', 'rojo ancho');
    return h;
  }

  const capitanDe = e => (e.plantilla.find(b => b.id === e.capitan) || mejorDe(e)).id;
  const eur = n => M.eur(n);
  const foto = (b, lado, sombra) => `<img alt="" loading="lazy" class="${sombra ? 'sombra' : ''}" width="${lado}" height="${lado}" src="${A.criatura(b, sombra)}">`;
  const comoBicho = esp => ({ especie: esp.id });
  const pestanas = lista => `<div class="pestanas">${lista.map(([k, t]) => boton(t, 'sub', k, (sub || lista[0][0]) === k ? 'amarillo' : '')).join('')}</div>`;
  const lista = l => l.map(k => M.TIPOS[k].nombre).join(', ') || 'ninguno';
  const nombreTipo = b => M.tiposDe(b).map(t => A.tipo(t) + ' ' + M.TIPOS[t].nombre).join(' / ');
  const ventajas = (tipo, tipo2) => {
    const mios = M.tiposDe({ tipo, tipo2 }), todos = Object.keys(M.TIPOS);
    const dano = k => mios.reduce((n, t) => n * (M.TIPOS[k].gana.includes(t) ? 2 : M.TIPOS[k].nulo.includes(t) ? 0 : M.TIPOS[k].poco.includes(t) ? 0.5 : 1), 1);
    return `<div class="suave">Fuerte contra: <b>${lista(todos.filter(k => mios.some(t => M.TIPOS[t].gana.includes(k))))}</b><br>Débil contra: <b>${lista(todos.filter(k => dano(k) > 1))}</b></div>`;
  };
  const forma = b => {
    const f = b.forma || 0;
    return f ? `${f >= 3 ? 'en racha' : f > 0 ? 'buena' : f <= -3 ? 'muy baja' : 'floja'} (${f > 0 ? '+' : ''}${f} de media)` : 'normal';
  };
  const STATS = { atq: 'Ataque', def: 'Defensa', vel: 'Velocidad', reg: 'Regate' };

  function campo(e) {
    const hs = M.huecos(e), cap = capitanDe(e);
    let lineas = '<g stroke="#eaffea" stroke-width=".6" fill="none" opacity=".8"><rect x="3" y="3" width="94" height="134"/><path d="M3 70h94"/><circle cx="50" cy="70" r="13"/>' +
      '<rect x="24" y="3" width="52" height="22"/><rect x="24" y="115" width="52" height="22"/></g>';
    // Entre vecinos: dorada si hay química y negra si no.
    const con = new Set(M.quimica(e).map(([a, b]) => a + '-' + b));
    const uniones = [];
    hs.forEach((a, i) => hs.forEach((b, j) => { if (j > i && M.vecinos(a, b)) uniones.push([i, j, con.has(i + '-' + j)]); }));
    uniones.sort((x, y) => x[2] - y[2]).forEach(([a, b, hay]) => { lineas += `<path d="M${hs[a].x} ${hs[a].y * 1.4}L${hs[b].x} ${hs[b].y * 1.4}" stroke="${hay ? '#ffd04a' : '#111111'}" stroke-width="${hay ? 1.6 : 0.6}" class="${hay ? 'con' : 'sin'}"/>`; });
    let h = `<div class="campo"><svg viewBox="0 0 100 140" preserveAspectRatio="none">${lineas}</svg>`;
    hs.forEach((x, i) => {
      const b = e.plantilla.find(p => p.id === e.titulares[i]);
      h += `<button class="puesto" style="left:${x.x}%;top:${x.y}%" data-a="hueco" data-d="${i}">${b ? carta(b, { et: x.et, capitan: b.id === cap, media: M.mediaEn(b, x.puesto, x.et) }) : `<i>${x.et}</i>?`}</button>`;
    });
    return h + '</div>';
  }

  function vistaFormacion(e) {
    const f = M.fuerza(e);
    const reservas = M.banquillo(e);
    return titulo('formacion', 'Formación') +
      `<div class="panel">${boton('Mejor once', 'auto', '', 'verde ancho')}` +
      `<div class="fila pf"><span class="crece">Media ${f.media}</span><span class="crece">Ataque ${Math.round(f.ataque)}</span><span class="crece">Defensa ${Math.round(f.defensa)}</span><span>Química ${M.nivelQuimica(e)}/100</span></div>` +
      `<select id="capitan">${M.once(e).map(x => `<option value="${x.b.id}" ${x.b.id === capitanDe(e) ? 'selected' : ''}>Capitán: ${esc(x.b.nombre)}</option>`).join('')}</select></div>` +
      `<div class="campo-caja"><select id="formacion" class="esquina" aria-label="Formación">${Object.keys(M.FORMACIONES).map(k => `<option ${k === e.formacion ? 'selected' : ''}>${k}</option>`).join('')}</select>${campo(e)}</div>` +
      `<div class="panel reservas"><h2>Reservas</h2><div class="suave">${e.ordenManual ? 'En tu orden.' : 'De mayor a menor media.'} Mantén pulsado y arrastra para ordenarlas a tu gusto.</div>${e.ordenManual ? boton('Ordenar de mayor a menor', 'porMedia', '', 'ancho') : ''}<br><div class="rejilla">${reservas.map(b => boton(carta(b), 'ficha', b.id, 'sinmarco')).join('')}</div></div>`;
  }

  function vistaPlantilla(e) {
    const lista = e.plantilla.slice().sort((a, b) => b.media - a.media);
    return titulo('plantilla', 'Plantilla') + `<div class="panel"><div class="suave">${e.plantilla.length}/${M.MAX_PLANTILLA} · toca una carta para ver su ficha</div>${botonRoles(e)}<br>` +
      `<div class="rejilla">${lista.map(b => boton(carta(b) + `<div class="suave">${b.papel ? M.PAPELES[b.papel].nombre : 'Pide ' + M.PAPELES[M.papelDe(e, b)].nombre}<br>cobra ${eur(M.sueldo(b))}${b.cedido ? '<br>cedido' : ''}</div>`, 'ficha', b.id, 'sinmarco')).join('')}</div></div>` +
      tablaEstadisticas(e) +
      (M.prestadosDe(mundo, e).length ? `<div class="panel"><h2>Cedidos fuera</h2><div class="suave">Vuelven al acabar la temporada.</div>${M.prestadosDe(mundo, e).map(x => `<div class="fila linea">${foto(x.b, 32)}<span class="crece">${esc(x.b.nombre)} <span class="suave">${esc(x.en.nombre)}</span></span><b>${x.b.media}</b></div>`).join('')}</div>` : '') +
      `<div class="panel"><h2>Cofre ${(e.cofre || []).length}/${M.MAX_COFRE}</h2><div class="suave">No juegan ni cobran. Toca una carta para sacarla a la plantilla. También puedes mandarla a la cantera, cederla o venderla. También puedes guardar a alguien desde su ficha.</div><br>` +
      `<div class="rejilla">${(e.cofre || []).slice().sort((a, b) => b.media - a.media).map(b => `<div>${boton(carta(b), 'sacar', b.id, 'sinmarco')}${boton('Cantera', 'aCantera', b.id, 'ancho peq')}` +
        boton(confirmando === 'prestar' + b.id ? '¿Seguro?' : `Ceder ${eur(M.cuotaPrestamo(b))}`, 'prestar', b.id, 'ancho peq') +
        `${boton(confirmando === 'vender' + b.id ? '¿Seguro?' : `Vender ${eur(M.venta(b))}`, 'vender', b.id, 'rojo ancho peq')}</div>`).join('')}</div></div>`;
  }

  function vistaEntreno(e) {
    const hecho = b => b.entrenado === M.claveJornada(mundo);
    return titulo('entreno', 'Entreno') + mascota('Cada línea entrena junta con su minijuego, y además cada jugador puede entrenar solo. Una vez por jornada, gratis.') +
      `<div class="panel">${boton('Simular todos los entrenos', 'simularEntrenos', '', 'verde ancho', Object.keys(N.LINEAS).every(k => (e.lineas || {})[k] === M.claveJornada(mundo)) && e.plantilla.every(hecho))}<div class="suave">Sin minijuegos: entrena las líneas y a cada jugador en lo que tengas elegido en «Qué entrenar».</div></div>` +
      `<div class="panel"><h2>Por líneas</h2>${Object.entries(N.LINEAS).map(([k, x]) => {
        const ya = (e.lineas || {})[k] === M.claveJornada(mundo);
        return `<div class="fila linea"><span class="crece"><b>${x.nombre}</b> <span class="suave">${x.juego} · +${STATS[x.stat].toLowerCase()}</span></span>${boton(ya ? 'Hecho' : 'Entrenar', 'linea', k, 'verde', ya)}</div>`;
      }).join('')}</div>` +
      `<div class="panel"><label>Qué entrenar</label><select id="stat">${Object.entries(STATS).map(([k, t]) => `<option value="${k}" ${k === entrenoStat ? 'selected' : ''}>${t}</option>`).join('')}</select></div>` +
      e.plantilla.slice().sort((a, b) => hecho(a) - hecho(b) || b.media - a.media).map(b => {
        const [atq, def, vel, reg] = M.atributos(b);
        return `<div class="panel fila">${foto(b, 48)}<div class="crece"><b>${esc(b.nombre)}</b> <span class="pf">${b.media}</span><div class="suave">ATQ ${atq} · DEF ${def} · VEL ${vel} · REG ${reg} · tope ${b.potencial}</div></div>` +
          boton(hecho(b) ? 'Hecho' : 'Entrenar', 'entrenar', b.id, 'amarillo', hecho(b)) + '</div>';
      }).join('');
  }

  function vistaMercado(e) {
    const t = sub || 'fichar';
    const cuantos = p => e.plantilla.filter(b => b.puesto === p).length;
    const falta = { POR: 2, DEF: 6, MED: 5, DEL: 4 };
    let h = titulo('mercado', 'Mercado') + mascota(`Tienes <b>${eur(e.dinero)}</b>. El mercado cambia cada jornada y cada cuenta tiene el suyo.`) +
      pestanas([['fichar', 'Fichar'], ['puja', 'Puja'], ['vender', 'Vender']]);
    if (t === 'vender') {
      return h + `<div class="panel">${e.plantilla.slice().sort((a, b) => a.media - b.media).map(b =>
        `<div class="fila linea">${foto(b, 40)}<div class="crece"><b>${esc(b.nombre)}</b><div class="suave">${M.rolDe(b)} · ${b.media}</div></div>` +
        boton(confirmando === 'vender' + b.id ? '¿Seguro?' : eur(M.venta(b)), 'vender', b.id, 'rojo') + '</div>').join('')}</div>`;
    }
    if (t === 'puja') h += '<p class="panel suave">Puja a ciegas: se resuelve al jugar tu partido de liga. Si pierdes, recuperas el dinero.</p>';
    return h + (e.mercado || []).map(b => {
      const n = cuantos(b.puesto) < falta[b.puesto], [atq, def, vel, reg] = M.atributos(b);
      const puja = mundo.pujas.find(p => p.equipo === e.id && p.id === b.id);
      return `<div class="panel oferta ${n ? 'necesita' : ''}">${n ? '<span class="cinta">Lo necesitas</span>' : ''}${carta(b)}<div><h2>${esc(b.nombre)}</h2>` +
        `<div class="suave">${nombreTipo(b)} · ${M.PUESTOS[b.puesto]} (${M.rolDe(b)}) · ${b.edad} años<br>ATQ ${atq} · DEF ${def} · VEL ${vel} · REG ${reg} · sueldo ${M.sueldo(b)}</div>` +
        (t === 'fichar' ? boton(`Fichar · ${eur(M.compra(b))}`, 'fichar', b.id, 'amarillo ancho', e.dinero < M.compra(b))
          : `<input id="puja${b.id}" type="number" inputmode="numeric" value="${puja ? puja.cantidad : M.valor(b)}">` +
            boton(puja ? `Cambiar puja (${eur(puja.cantidad)})` : 'Pujar', 'pujar', b.id, 'amarillo ancho')) + '</div></div>';
    }).join('');
  }

  /* Lo que puede salir en cada carta, ahora mismo. */
  function tablaSobre(e) {
    if (e.suerte !== undefined) return `<p>Ahora: <b>${e.suerte} %</b> de cartas buenas (puesto por ti).</p>`;
    const p = M.probabilidadesSobre(mundo), pc = v => String(Math.round(v * 10) / 10).replace('.', ',') + ' %';
    return [['comun', 'Común', '40–70'], ['inicial', 'Buena', '70–80'], ['epico', 'Épica', '75–80'], ['leyenda', 'Leyenda', '90–99']]
      .map(([k, n, medias]) => `<div class="fila linea"><span class="crece">${n} <span class="suave">media ${medias}</span></span><b>${pc(p[k])}</b></div>`).join('') +
      '<div class="suave">Por carta; cada sobre trae 3. Mejora según avanzan las jornadas y las temporadas.</div>';
  }

  /* La tienda, con los apartados y el orden de la referencia: tarjetas con su imagen, lo que tienes y el botón. */
  const PIEDRAS = k => k.startsWith('piedra');
  const ESPECIALES = ['pocion', 'superpocion', 'hiperpocion', 'zidra', 'revivir', 'cristalz'];
  function vistaTienda(e) {
    const producto = (nombre, efecto, precio, clase, k, tienes, foto) => `<div class="panel articulo">${foto || fotoObjeto(k, 'foto-tienda') || '<span class="foto-tienda hueco">✦</span>'}<h4>${esc(nombre)}</h4><p>${esc(efecto)}</p>` +
      `<span class="suave">Tienes: ${tienes || 0}</span>` + boton('Comprar · ' + eur(precio), 'comprar', clase + ':' + k, 'amarillo ancho', e.dinero < precio) + '</div>';
    const seccion = (nombre, articulos, nota) => `<h2 class="suelto">${nombre}</h2>` + (nota ? `<div class="panel suave">${nota}</div>` : '') + `<div class="estante">${articulos.join('')}</div>`;
    const medicina = ([k, x]) => producto(x[0], x[1], x[2], 'medicina', k, e.medicinas[k]);
    const objeto = k => { const x = M.datoObjeto(k); return producto(x.nombre, x.efecto, x.precio, 'objeto', k, e.objetos[k]); };
    const medicinas = Object.entries(M.MEDICINAS);
    const megas = [...new Set(e.plantilla.concat(e.cantera || [], e.cofre || []).reduce((l, b) => l.concat(M.megasDe(b).map((f, k) => M.claveMega(b.especie, k))), []).concat(Object.keys(e.objetos).filter(M.esMega)))].filter(M.datoObjeto);
    return titulo('tienda', 'Tienda') + mascota(`Tienes <b>${eur(e.dinero)}</b>. Las medicinas y los objetos se usan desde la ficha de cada jugador. A los variocolor ★ las medicinas les hacen el triple.`) +
      seccion('Medicinas', medicinas.filter(([k]) => !PIEDRAS(k) && !ESPECIALES.includes(k)).map(medicina)) +
      seccion('Piedras evolutivas', [producto('Piedra lunar', 'Hace evolucionar a un jugador', M.PRECIO_PIEDRA, 'piedra', '', e.piedras)].concat(medicinas.filter(([k]) => PIEDRAS(k)).map(medicina))) +
      seccion('Objetos equipables', Object.keys(M.OBJETOS).map(objeto)) +
      seccion('Objetos especiales', [producto('Orbe Teracristal', e.teraOrbe ? 'Ya es tuyo: dáselo a un jugador desde su ficha' : 'Solo hay uno. Quien lo lleve gana el tipo que elijas, para formar más química', M.PRECIO_TERA, 'tera', 'teraorbe', e.teraOrbe)].concat(medicinas.filter(([k]) => ESPECIALES.includes(k)).map(medicina))) +
      seccion('Megapiedras', megas.map(objeto), megas.length ? 'Se equipan desde la ficha y solo puede haber una puesta en el equipo.' : 'Aquí salen las de tus criaturas que pueden megaevolucionar.') +
      seccion('Sobres', [producto('Sobre de 3 cartas', 'De común a leyenda', M.PRECIO_SOBRE, 'sobre', '', e.sobres, '<span class="foto-tienda hueco">🎴</span>')]) +
      `<div class="panel"><h2>Probabilidades del sobre</h2>${tablaSobre(e)}<div class="suave">Si quieres otra cosa, pon tu porcentaje de cartas buenas. Déjalo vacío para que sea como arriba.</div><input id="porcentaje" type="number" min="0" max="100" inputmode="numeric" placeholder="Vacío: lo normal" value="${e.suerte === undefined ? '' : e.suerte}">${boton('Guardar', 'suerte', '', 'verde ancho')}</div><div class="panel"><h2>Código secreto</h2><input id="codigo" maxlength="16" placeholder="Escribe un código">${boton('Canjear', 'canjear', '', 'amarillo ancho')}</div>` +
      `<div class="panel"><h2>Fotos de los objetos</h2><div class="suave">Carga la hoja de Excel (o CSV) con las columnas «nombre» y «enlace». Los enlaces tienen que ser https y abrir la imagen; se ven con internet.</div><input id="fotosObjetos" type="file">${informeObjetos ? `<div class="informe">${informeObjetos.map(esc).join('<br>')}</div>` : ''}</div>`;
  }

  function dibujoEstadio(e) {
    const x = e.estadio;
    let g = `<rect width="120" height="70" fill="#231c52"/><rect y="50" width="120" height="20" fill="#3c7a3f"/>`;
    g += `<rect x="30" y="46" width="60" height="20" fill="${x.cesped > 2 ? '#5cc157' : x.cesped ? '#4ea84d' : '#8a8a4a'}" stroke="#eaffea" stroke-width=".8"/><path d="M60 46v20" stroke="#eaffea" stroke-width=".8"/>`;
    for (let i = 0; i < x.gradas; i++) {
      g += `<rect x="${30 - i * 3}" y="${40 - i * 6}" width="${60 + i * 6}" height="6" fill="${i % 2 ? '#d9505a' : '#3f8fe0'}" stroke="#2a1c3f" stroke-width=".6"/>`;
      for (let p = 0; p < 18; p++) g += `<rect x="${31 - i * 3 + p * (58 + i * 6) / 18}" y="${42 - i * 6}" width="1.6" height="2" fill="#fff8e7"/>`;
    }
    if (x.instalaciones) [6, 112].forEach(px => { g += `<rect x="${px}" y="${30 - x.instalaciones * 3}" width="1.5" height="${22 + x.instalaciones * 3}" fill="#9aa0b8"/><rect x="${px - 3}" y="${27 - x.instalaciones * 3}" width="8" height="4" fill="#fff6b8"/>`; });
    if (x.tienda) g += `<rect x="96" y="${56 - x.tienda}" width="16" height="${8 + x.tienda}" fill="#d6468c" stroke="#2a1c3f"/>`;
    if (x.infraestructura) for (let i = 0; i < x.infraestructura * 2; i++) g += `<rect x="${3 + i * 2.6}" y="62" width="2" height="4" fill="#ffd04a"/>`;
    return `<svg class="estadio" viewBox="0 0 120 70" shape-rendering="crispEdges">${g}</svg>`;
  }

  function vistaEstadio(e) {
    return titulo('estadio', 'Estadio') + `<div class="panel">${dibujoEstadio(e)}<h2>${M.fase(e)}</h2><div class="suave">Aforo ${M.aforo(e).toLocaleString('es-ES')} · afición ${e.aficion}/100 · tienes ${eur(e.dinero)}</div></div>` +
      Object.entries(M.AREAS).map(([k, [nombre, para]]) => `<div class="panel fila"><div class="crece"><b>${nombre}</b> <span class="pf">${'■'.repeat(e.estadio[k])}${'□'.repeat(M.NIVEL_MAX - e.estadio[k])}</span><div class="suave">${para}</div></div>` +
        boton(e.estadio[k] >= M.NIVEL_MAX ? 'Máximo' : eur(M.costeArea(e, k)), 'obra', k, 'amarillo', e.estadio[k] >= M.NIVEL_MAX || e.dinero < M.costeArea(e, k)) + '</div>').join('');
  }

  function vistaFinanzas(e) {
    const [marca, , paga] = M.patrocinador(e);
    const nomina = e.plantilla.reduce((s, b) => s + M.sueldo(b), 0);
    return titulo('finanzas', 'Finanzas') + `<div class="panel"><h2>${eur(e.dinero)}</h2><div>Patrocinador: <b>${marca}</b> (${eur(paga)} por jornada)<br>Sueldos: ${eur(nomina)} por jornada<br>${M.reparto(mundo, e) < 0 ? 'Gastos del club' : 'Derechos de TV'}: ${eur(Math.abs(M.reparto(mundo, e)))} por jornada<br>Por tu plantilla se espera que acabes ${M.esperado(mundo, e)}º: si cumples, ni ganas ni pierdes<br>Valor de la plantilla: ${eur(e.plantilla.reduce((s, b) => s + M.valor(b), 0))}</div></div>` +
      `<div class="panel"><h2>Sueldos</h2><div class="suave">Toca un jugador para negociar con él.</div>${e.plantilla.slice().sort((a, b) => M.sueldo(b) - M.sueldo(a)).map(b => `<button class="fila linea tocable" data-a="ficha" data-d="${b.id}">${foto(b, 32)}<span class="crece">${esc(b.nombre)}</span><b>${eur(M.sueldo(b))}</b></button>`).join('')}</div>` +
      `<div class="panel"><h2>Movimientos</h2>${e.libro.map(x => `<div class="fila linea"><span class="suave">${x.t}</span><span class="crece">${esc(x.concepto)}</span><b class="${x.cantidad < 0 ? 'menos' : 'mas'}">${x.cantidad > 0 ? '+' : ''}${eur(x.cantidad)}</b></div>`).join('') || '<div class="suave">Todavía no hay movimientos.</div>'}</div>`;
  }

  /* La fase de liga de una competición europea: tus partidos y la clasificación. */
  let tablaAbierta = '';
  function faseDeLiga(c, yo) {
    const t = C.clasificacion(c), mio = t.findIndex(x => x.id === yo), nom = id => esc(mundo.equipos[id].nombre);
    const mios = mio < 0 ? '' : '<div class="panel"><b>Tus partidos</b>' + c.liga.map((j, k) => {
      const [a, b] = j.find(x => x.includes(yo)), r = c.partidos.find(x => x.liga && x.local === a && x.visitante === b);
      return `<div class="fila linea"><span class="pf">J${k + 1}</span><span class="crece">${nom(a)} - ${nom(b)}</span><b>${r ? r.goles.join(' - ') : ''}</b></div>`;
    }).join('') + '</div>';
    const todo = tablaAbierta === c.id;
    const filas = t.map((x, i) => ({ x, i })).filter(f => todo || f.i < 8 || f.x.id === yo);
    return mios + `<div class="panel"><div class="suave">Del 1.º al 8.º, a octavos (azul) · del 9.º al 24.º, al play-off (naranja).</div><table class="clasi"><tr><th>#</th><th class="nom-t">Club</th><th>PJ</th><th>G</th><th>E</th><th>P</th><th>GF</th><th>GC</th><th>DG</th><th>Pts</th></tr>` +
      filas.map(({ x, i }) => `<tr class="${x.id === yo ? 'mia' : ''}" style="--club:${esc(mundo.equipos[x.id].color)}"><td><i class="pos ${i < 8 ? 'z-ch' : i < 24 ? 'z-eu' : 'z-de'}">${i + 1}</i></td><td class="nom-t">${escudo(mundo.equipos[x.id], 14)} ${nom(x.id)}</td><td>${x.pj}</td><td>${x.g}</td><td>${x.emp}</td><td>${x.p}</td><td>${x.gf}</td><td>${x.gc}</td><td>${x.gf - x.gc}</td><td><b>${x.pts}</b></td></tr>`).join('') +
      '</table>' + boton(todo ? 'Ver menos' : 'Ver los 36', 'tablaEuropa', c.id, 'ancho') + '</div>';
  }

  /* Los mejores de una competición. */
  function podios(k) {
    const panel = (t, dato) => `<div class="panel"><h2>${t}</h2>${M.lideres(mundo, k, dato, 5).map((x, i) => `<div class="fila linea"><span>${i + 1}.</span>${foto(x.b, 28)}<span class="crece">${esc(x.b.nombre)} <span class="suave">${esc(x.e.nombre)}</span></span><b>${x.v}</b></div>`).join('') || '<div class="suave">Todavía nadie.</div>'}</div>`;
    return panel('⚽ Goleadores', 'goles') + panel('👟 Asistencias', 'asis') + panel('🧤 Porterías a cero', 'cero') + panel('🟨 Amarillas', 'am') + panel('🟥 Rojas', 'ro') +
      boton('Ver estadísticas de los jugadores', 'statsDe', k, 'amarillo ancho');
  }
  /* La competición con lo que ya se ha jugado de la ronda en curso. */
  function alDiaCopa(c) {
    const hechos = (mundo.jugados || []).filter(r => r.copa === c.id);
    if (!hechos.length) return c;
    const sig = C.siguiente(c), liga = hechos[0].liga;
    const fase = mundo.ronda.fases ? mundo.ronda.fases[c.id] : mundo.ronda.fase;
    const cruces = liga ? hechos.map(r => [r.local, r.visitante]) : sig.cruces;
    return Object.assign({}, c, { partidos: c.partidos.concat(cruces.map(([local, visitante]) => {
      const r = hechos.find(x => x.local === local && x.visitante === visitante);
      return Object.assign({ fase, local, visitante }, r ? { goles: r.goles, penaltis: r.penaltis } : {}, liga ? { liga: true } : {});
    })) });
  }
  function competicion(e, c) {
    const x = C.COPAS[c.id], europea = !!C.PLAZAS[c.id];
    const fechas = europea ? (mundo.calendario.length > 18 ? C.EUROPA.largas : C.EUROPA.fechas).slice(-(x.liga + 5)) : fechasDe(x);
    const texto = europea ? `Fase de liga de ${x.liga} jornadas y eliminatorias. ${C.PLAZAS[c.id]} de tu liga y ${36 - C.PLAZAS[c.id]} clubes extranjeros.` :
      c.id === 'rey' ? 'Juegan todos los equipos de la liga y los de segunda.' : 'Cuatro equipos: semifinales y final.';
    return `<div class="gala-panel"><span class="rotulo">${x.nombre}</span>` +
      `<p>Tras las jornadas ${fechas.join(', ')} · ${eur(x.ronda)} por ${europea ? 'victoria' : 'ronda'}, ${eur(x.titulo)} al campeón</p><p>${texto}</p>` +
      (c.liga ? faseDeLiga(alDiaCopa(c), e.id) : '') + (c.liga && c.ronda < c.liga.length ? '' : window.Gala.cuadro(mundo, alDiaCopa(c), e.id)) + '</div>' + podios(c.id);
  }
  /* Una pestaña por competición; de entrada, la que juega tu club. */
  function porCompeticion(e, lista) {
    const juego = c => (c.equipos || []).includes(e.id) || (c.vivos || []).includes(e.id);
    const c = lista.find(x => x.id === sub) || lista.find(juego) || lista[0];
    if (!c) return '<div class="panel suave">Todavía no se ha sorteado.</div>';
    return `<div class="pestanas">${lista.map(x => boton(C.COPAS[x.id].nombre, 'sub', x.id, x === c ? 'amarillo' : '')).join('')}</div>` + competicion(e, c);
  }
  const vistaEuropa = e => titulo('liga', 'Europa') + porCompeticion(e, mundo.copas.filter(c => C.PLAZAS[c.id]));

  function vistaCopas(e) {
    return titulo('liga', 'Copas') + porCompeticion(e, mundo.copas.filter(c => !C.PLAZAS[c.id])) +
      `<div class="panel"><h2>Tu vitrina</h2>${(e.copas || []).map(t => `<div>🏆 ${t.nombre} · temporada ${t.temporada}</div>`).join('') || '<div class="suave">Todavía vacía.</div>'}</div>` +
      ((mundo.premios || []).length ? `<div class="panel"><h2>Gala de premios</h2>${mundo.premios.map(p => `<div class="linea">T${p.temporada}: Balón de Oro ${esc(p.balon)} · Bota de Oro ${esc(p.bota)} (${p.goles})${p.nominados ? `<div class="suave">Nominados: ${p.nominados.map(x => esc(x.nombre)).join(', ')}</div>` : ''}${p.once ? `<div class="suave">Once ideal: ${p.once.map(x => esc(x.nombre)).join(', ')}</div>` : ''}</div>`).join('')}</div>` : '');
  }

  /* Estadísticas de los jugadores de un club, en una competición o en todas. */
  let statsComp = 'todo', statsClub = null, statsOrden = 'nota';
  const COLUMNAS = [['media', 'Med'], ['nota', 'Nota'], ['pj', 'PJ'], ['goles', '⚽'], ['asis', '👟'], ['am', '🟨'], ['ro', '🟥'], ['enc', 'GC'], ['cero', 'P0']];
  function vistaStats(e) {
    const club = mundo.equipos[statsClub] || e;
    const comps = [['todo', 'Todo'], ['liga', 'Liga']].concat(Object.entries(C.COPAS).map(([k, x]) => [k, x.nombre]));
    const filas = club.plantilla.map(b => ({ b, d: Object.assign(M.datosDe(b, statsComp), { media: b.media }) }))
      .sort((x, y) => (y.d[statsOrden] || 0) - (x.d[statsOrden] || 0) || y.b.media - x.b.media);
    return titulo('finanzas', 'Estadísticas') +
      `<div class="pestanas">${comps.map(([k, t]) => boton(t, 'statsComp', k, k === statsComp ? 'amarillo' : '')).join('')}</div>` +
      `<select id="statsClub">${mundo.equipos.slice().sort((a, b) => (b === e) - (a === e) || b.humano - a.humano || a.nombre.localeCompare(b.nombre)).map(q => `<option value="${q.id}" ${q === club ? 'selected' : ''}>${q === e ? '★ ' : ''}${esc(q.nombre)}</option>`).join('')}</select>` +
      `<div class="panel stats"><table class="clasi"><tr><th class="nom-t">Jugador</th>${COLUMNAS.map(([k, t]) => `<th><button class="enlace ${k === statsOrden ? 'puesto-orden' : ''}" data-a="statsOrden" data-d="${k}">${t}</button></th>`).join('')}</tr>` +
      filas.map(({ b, d }) => `<tr><td class="nom-t">${esc(b.nombre)} <span class="suave">${M.rolDe(b)}</span></td>${COLUMNAS.map(([k]) => `<td${k === statsOrden ? ' class="orden"' : ''}>${k === 'nota' ? (d.nota === null ? '–' : String(d.nota).replace('.', ',')) : d[k]}</td>`).join('')}</tr>`).join('') +
      '</table><div class="suave">Toca una columna para ordenar. Nota: media de sus partidos · GC: goles encajados estando en el campo · P0: porterías a cero (porteros y defensas).</div></div>';
  }

  function premio(r, goles) {
    if (r.error) { avisar(r.error); return; }
    const partes = [r.dinero ? eur(r.dinero) : '', r.sobres ? `${r.sobres} sobre(s)` : ''].filter(Boolean);
    avisar(`${goles ? goles.join(' - ') + ' · ' : ''}${r.dif > 0 ? '¡Ganado!' : r.dif < 0 ? 'Perdido' : 'Empate'}${partes.length ? ' Premio: ' + partes.join(' y ') : ''}`);
  }

  function vistaEventos(e) {
    const r = E.elegirRival(mundo, e);
    const clubes = mundo.equipos.filter(q => q !== e && !q.extranjero).sort((a, b) => Number(b.humano) - Number(a.humano));
    return titulo('liga', 'Eventos') +
      `<div class="panel"><h2>Tu gran rival</h2><div class="suave">Contra él juegas el Clásico, también en liga (taquilla doble).</div>` +
      `<select id="granRival">${clubes.map(q => `<option value="${q.id}" ${q.id === r.id ? 'selected' : ''}>${q.humano ? '★ ' : ''}${esc(q.nombre)} · media ${M.fuerza(q).media}${q.humano ? ' (cuenta tuya)' : ''}</option>`).join('')}</select>` +
      (r.humano ? '' : `<input id="nombreClub" maxlength="24" placeholder="Cambiarle el nombre" value="${esc(r.nombre)}">` +
      boton('Cambiar nombre', 'nombreRival', '', 'ancho') + boton('⭐ Llenarlo de estrellas', 'granRival', '', 'amarillo ancho')) + '</div>' +
      E.disponibles(mundo, e).map(x => `<div class="gala-panel"><span class="rotulo">${x.nombre}</span><h1>${esc(x.equipo)}</h1><p>${x.texto}</p>` +
        `<p>Premio: ${eur(x.dinero)}${x.sobres ? ` y ${x.sobres} sobre(s)` : ''}${x.media ? ` · media ${x.media}` : ''}</p>` +
        (x.hecho ? `<p><b>Jugado: ${x.hecho.goles.join(' - ')}</b></p>` : boton('⚽ Jugar', 'jugarEvento', x.id, 'amarillo ancho') + boton('Simular', 'simularEvento', x.id, 'verde ancho')) + '</div>').join('') +
      '<div class="panel suave">Cada jornada salen eventos distintos.</div>';
  }

  function vistaCantera(e) {
    const f = e.filial;
    return titulo('cantera', 'Cantera') + mascota('Entrenan y juegan su partido cada jornada de liga. No cobran. Para bajar a alguien, abre su ficha.') +
      `<div class="panel"><h2>Último partido</h2>${f ? `<p><b>${f.goles.join(' - ')}</b> contra ${esc(f.rival)}</p>${f.autores.length ? `<div class="suave">Goles: ${esc(f.autores.join(', '))}</div>` : ''}` : '<div class="suave">Juegan al terminar la próxima jornada de liga.</div>'}<div class="suave">${e.cantera.length}/${M.MAX_CANTERA} en la cantera</div></div>` +
      (e.cantera.map(b => `<div class="panel oferta">${carta(b)}<div><h2>${esc(b.nombre)}</h2><div class="suave">${M.PUESTOS[b.puesto]} (${M.rolDe(b)}) · ${b.edad} años · puede llegar a ${b.potencial}<br>${b.partidos || 0} partido${b.partidos === 1 ? '' : 's'} · ${b.golesFilial || 0} gol${b.golesFilial === 1 ? '' : 'es'}${b.baja ? ` · de baja ${b.baja.n} jornada(s)` : ''}</div>${boton('Subir al primer equipo', 'subir', b.id, 'verde ancho')}${boton(confirmando === 'echar' + b.id ? '¿Seguro? Toca otra vez' : 'Echar', 'echar', b.id, 'rojo ancho')}</div></div>`).join('') ||
        '<div class="panel suave">No queda nadie. Baja a alguien o espera a la temporada que viene.</div>');
  }

  function vistaAlbum(e) {
    const tipo = sub || 'fuego', vistos = new Set(e.album);
    return titulo('album', 'Álbum') + `<div class="panel"><b class="pf">${e.album.length} / ${visibles()}</b> criaturas conseguidas<div class="progreso"><u style="width:${e.album.length / visibles() * 100}%"></u></div></div>` +
      pestanas(Object.entries(M.TIPOS).map(([k, t]) => [k, t.nombre])) +
      `<div class="panel">${ventajas(tipo)}</div>` +
      `<div class="panel album">${D.especies.filter(x => !x.oculta && (x.tipo === tipo || x.tipo2 === tipo)).sort((a, b) => !!b.tux - !!a.tux).map(x => boton(foto(comoBicho(x), 56, !vistos.has(x.id)) + `<small>${x.propia ? '' : x.id + '. '}${vistos.has(x.id) ? x.nombre : '???'}</small>`, 'especie', x.id, 'sinmarco')).join('')}</div>`;
  }

  /* ---- editor de criaturas ---- */
  const nueva = () => ({ id: 0, nombre: '', tipo: 'fuego', tipo2: '', puesto: 'DEL', base: 70, min: 65, max: 75, a: 0, img: '' });
  const rango = p => { const a = ajustes[p.id]; return a && a.min ? (a.min === a.max ? String(a.min) : `${a.min}-${a.max}`) : String(p.base); };
  const opciones = (lista, actual) => lista.map(([k, t]) => `<option value="${k}" ${String(k) === String(actual) ? 'selected' : ''}>${t}</option>`).join('');
  function vistaEditor() {
    const x = borrador || (borrador = nueva());
    const vista = x.img || (x.id ? A.criatura({ especie: x.id }) : '');
    // Solo puede evolucionar a otra que no tenga ya una anterior ni lleve de vuelta a esta.
    const vuelve = id => { for (let y = propias.find(p => p.id === id); y; y = propias.find(p => p.id === y.a)) if (y.id === x.id) return true; return false; };
    const destinos = propias.filter(p => !p.oculta && p.id !== x.id && !(x.id && vuelve(p.id)) && !propias.some(q => q.a === p.id && q.id !== x.id));
    const mias = propias.filter(p => !p.oculta), halladas = mias.filter(p => p.nombre.toLowerCase().includes(busca.toLowerCase()));
    return titulo('album', 'Editor') + mascota('Crea tus propias criaturas y fija la valoración y el precio de cualquiera.') + panelImportar() + panelIconos() + panelSolo() + panelAjuste() +
      `<div class="panel"><h2>${x.id ? 'Cambiar criatura' : 'Nueva criatura'}</h2>` +
      `<label>Nombre</label><input data-e="nombre" maxlength="16" value="${esc(x.nombre)}" placeholder="Nombre">` +
      `<label>Tipo</label><select data-e="tipo">${opciones(Object.entries(M.TIPOS).map(([k, t]) => [k, t.nombre]), x.tipo)}</select>` +
      `<label>Segundo tipo</label><select data-e="tipo2">${opciones([['', 'Ninguno'], ...Object.entries(M.TIPOS).map(([k, t]) => [k, t.nombre])], x.tipo2 || '')}</select>` +
      
      `<div class="fila"><div class="crece"><label>Rango: mínima (1-150)</label><input data-e="min" type="number" inputmode="numeric" value="${x.min}"></div>` +
      `<div class="crece"><label>Máxima (1-150)</label><input data-e="max" type="number" inputmode="numeric" value="${x.max}"></div></div>` +
      `<label>Evoluciona a</label><select data-e="a">${opciones([[0, 'Nadie'], ...destinos.map(p => [p.id, esc(p.nombre)])], x.a)}</select>` +
      `<label>Dibujo (si no pones ninguno, se inventa uno)</label><input data-e="img" type="file" accept="image/*">` +
      `<input id="enlace" type="url" placeholder="…o pega un enlace https://">` +
      (vista ? `<div style="text-align:center"><img alt="" width="96" height="96" src="${vista}"></div>` : '') +
      boton('Guardar', 'guardarCriatura', '', 'verde ancho') + (x.id ? boton('Cancelar', 'nuevaCriatura', '', 'ancho') : '') + '</div>' +
      `<div class="panel"><h2>Mis criaturas${mias.length ? ` (${mias.length})` : ''}</h2>` +
      (mias.length > 40 || busca ? `<input id="busca" placeholder="Buscar por nombre" value="${esc(busca)}">` : '') + `${halladas.slice(0, 40).map(p =>
        `<div class="fila linea">${foto({ especie: p.id }, 40)}<div class="crece"><b>${esc(p.nombre)}</b><div class="suave">${nombreTipo(D.especie(p.id))} · ${rango(p)}</div></div>` +
        (yo === null ? '' : boton('Fichar', 'ficharPropia', p.id, 'amarillo')) + boton('✎', 'editarCriatura', p.id) +
        boton(confirmando === 'retirar' + p.id ? '¿Seguro?' : '✕', 'retirar', p.id, 'rojo') + '</div>').join('') || `<div class="suave">${busca ? 'Ninguna se llama así.' : 'Todavía no has creado ninguna.'}</div>`}` +
      (halladas.length > 40 ? `<div class="suave">Se ven 40 de ${halladas.length}: usa el buscador.</div>` : '') + '</div>';
  }

  const MINIMO = 30;                    // con menos no da para montar una liga
  const visibles = () => D.especies.filter(x => !x.oculta).length;
  const cuantasMias = () => propias.filter(p => !p.oculta).length;
  function usarSolo(si) {
    ajustes.solo = { on: si ? 1 : 0 };
    localStorage.setItem(AJUSTES, JSON.stringify(ajustes));
    D.ajustes(ajustes);
    if (si) M.soloPropias(mundo);
    guardar();
  }
  /* La primera vez que hay suficientes criaturas propias, las del juego se quitan solas. */
  const revisarSolo = () => { if (!ajustes.solo && cuantasMias() >= MINIMO) { usarSolo(true); return true; } return false; };

  function panelIconos() {
    const puestos = A.iconosTipo();
    return `<div class="panel"><h2>Imágenes de los tipos</h2><div class="suave">Toca un tipo para elegir su imagen. O elige varias a la vez, llamadas como el tipo (fuego.png, agua.png…).</div>` +
      `<input id="icoVarios" type="file" accept="image/*" multiple><div class="rejilla-tipos">${Object.entries(M.TIPOS).map(([k, t]) =>
        `<label>${A.tipo(k)}<span>${t.nombre}</span><input type="file" accept="image/*" data-tipo="${k}"></label>`).join('')}</div>` +
      (Object.keys(puestos).length ? boton('Quitar todas las imágenes', 'quitarIconos', '', 'ancho') : '') + '</div>';
  }

  /* Cada imagen se guarda pequeña, a 64 píxeles. */
  async function ponerIconos(pares) {
    const nuevos = Object.assign({}, A.iconosTipo()), mal = [];
    for (const [tipo, archivo] of pares) {
      const img = await new Promise(listo => {
        const url = URL.createObjectURL(archivo), i = new Image();
        i.onload = () => {
          const c = document.createElement('canvas'), k = Math.min(64 / i.width, 64 / i.height);
          c.width = c.height = 64;
          c.getContext('2d').drawImage(i, (64 - i.width * k) / 2, (64 - i.height * k) / 2, i.width * k, i.height * k);
          URL.revokeObjectURL(url);
          listo(c.toDataURL('image/png'));
        };
        i.onerror = () => { URL.revokeObjectURL(url); listo(''); };
        i.src = url;
      });
      if (img) nuevos[tipo] = img; else mal.push(archivo.name);
    }
    try { A.ponerIconos(nuevos); } catch (e) { avisar('No queda sitio para más imágenes.'); return; }
    avisar(mal.length ? 'No se puede leer: ' + mal.join(', ') : 'Imágenes guardadas.');
    pintar();
  }

  function iconosPorNombre(archivos) {
    const llano = t => I.clave(t);
    const porNombre = new Map(Object.entries(M.TIPOS).map(([k, t]) => [llano(t.nombre), k]));
    const pares = [], sin = [];
    archivos.forEach(f => { const k = porNombre.get(llano(f.name)); if (k) pares.push([k, f]); else sin.push(f.name); });
    if (sin.length) avisar('No sé a qué tipo corresponde: ' + sin.join(', '));
    if (pares.length) ponerIconos(pares);
  }

  function panelSolo() {
    const on = ajustes.solo && ajustes.solo.on;
    return `<div class="panel"><h2>Criaturas del juego</h2><div class="suave">${on ? 'Quitadas: solo salen las tuyas.' : `Salen junto a las tuyas. Para quitarlas necesitas al menos ${MINIMO} criaturas propias (tienes ${cuantasMias()}).`}</div>` +
      boton(on ? 'Volver a ponerlas' : 'Quitarlas y usar solo las mías', 'solo', on ? 0 : 1, 'ancho', !on && cuantasMias() < MINIMO) + '</div>';
  }

  function panelImportar() {
    return `<div class="panel"><h2>Cargar desde archivos</h2><div class="suave">Elige a la vez la tabla (.csv) y las imágenes (mantén pulsado para marcar varias). Columnas:</div>` +
      `<pre class="formato">nombre;tipo;imagen;mega;mega_tipo;mega_imagen\nRayito;Eléctrico;rayito.png;;;\nRayazo;Eléctrico/Volador;rayazo.png;Mega Rayazo;Eléctrico/Dragón;mega.png</pre>` +
      `<div class="suave">Obligatorias: nombre, y tipo si es nueva. «imagen» puede ser un archivo o un enlace https (con internet). Si la dejas vacía, se busca un archivo que se llame como la criatura. Las columnas «mega» son solo para las que megaevolucionan: se activa sola en todos los partidos.</div>` +
      `<input id="importar" type="file" multiple>` +
      (informe ? `<div class="informe">${informe.map(esc).join('<br>')}</div>` : '') + '</div>';
  }

  const leerImagen = archivo => new Promise(listo => {
    const url = URL.createObjectURL(archivo), img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = c.height = 64;
      const k = Math.min(64 / img.width, 64 / img.height);
      c.getContext('2d').drawImage(img, (64 - img.width * k) / 2, 64 - img.height * k, img.width * k, img.height * k);
      URL.revokeObjectURL(url);
      listo(c.toDataURL('image/png'));
    };
    img.onerror = () => { URL.revokeObjectURL(url); listo(''); };
    img.src = url;
  });

  /* Excel suele guardar el CSV en Windows-1252: si UTF-8 falla, se prueba con ese. */
  const leerTexto = async archivo => {
    const bytes = await new Response(archivo).arrayBuffer();
    const t = new TextDecoder('utf-8').decode(bytes);
    return t.includes('\ufffd') ? new TextDecoder('windows-1252').decode(bytes) : t;
  };

  const carga = url => new Promise(listo => { const i = new Image(); i.onload = () => listo(true); i.onerror = () => listo(false); i.src = url; });
  /* Comprueba que el enlace lleve a una imagen antes de guardarlo. */
  async function leerEnlace(texto) {
    const url = texto.trim();
    if (D.imagenValida(url) && await carga(url)) return url;
    avisar('Ese enlace no abre una imagen. Tiene que ser https y acabar en la propia imagen, no en una página.');
    return '';
  }

  async function ponerImagen(id, archivo) {
    const img = typeof archivo === 'string' ? await leerEnlace(archivo) : await leerImagen(archivo);
    if (!img) { if (typeof archivo !== 'string') avisar('No se puede leer esa imagen.'); return; }
    const nuevos = Object.assign({}, ajustes, { [id]: Object.assign({}, ajustes[id], { img }) });
    try { localStorage.setItem(AJUSTES, JSON.stringify(nuevos)); } catch (e) { avisar('No queda sitio para más imágenes.'); return; }
    ajustes = nuevos;
    D.ajustes(ajustes);
    avisar('Imagen guardada.');
    pintar();
  }

  async function importar(archivos) {
    const esImagen = f => /^image\//.test(f.type) || /\.(png|jpe?g|gif|webp|bmp)$/i.test(f.name);
    const tablas = archivos.filter(f => !esImagen(f)), imagenes = {}, mal = [];
    for (const f of archivos.filter(esImagen)) {
      const d = await leerImagen(f);
      if (d) imagenes[I.clave(f.name)] = d; else mal.push(`No se puede leer la imagen «${f.name}».`);
    }
    let filas = [];
    for (const f of tablas) {
      const r = I.leer(await leerTexto(f), M.TIPOS);
      filas = filas.concat(r.filas);
      mal.push(...r.errores);
    }
    const tipos = new Map(D.especies.map(x => [x.id, x.tipo]));
    const r = I.aplicar(filas, propias, ajustes, D.especies, imagenes);
    const antes = propias;
    propias = r.propias;
    try {
      guardarPropias();
      localStorage.setItem(AJUSTES, JSON.stringify(r.ajustes));
    } catch (e) {
      propias = antes; D.propias(propias);
      informe = ['No queda sitio en el móvil: carga menos imágenes a la vez.'];
      pintar();
      return;
    }
    ajustes = r.ajustes;
    D.ajustes(ajustes);
    r.tocadas.forEach(id => M.aplicarAjuste(mundo, id, tipos.get(id)));
    mundo.equipos.forEach(q => q.plantilla.concat(q.cantera || []).concat(M.enVenta(mundo)).forEach(b => {
      const p = r.tocadas.includes(b.especie) && propias.find(x => x.id === b.especie);
      if (p) Object.assign(b, { tipo: p.tipo, tipo2: p.tipo2 || '', nombre: b.apodo || p.nombre });
    }));
    guardar();
    for (const url of [...new Set(filas.map(x => x.imagen).filter(x => /^https:/i.test(x || '')))].slice(0, 3)) {
      if (!await carga(url)) r.avisos.push(`No se abre el enlace ${url}`);
    }
    const quitadas = revisarSolo();
    informe = [`${r.tocadas.length} criatura(s) cargadas, ${r.nuevas} nuevas.`].concat(quitadas ? ['Las criaturas del juego se han quitado: ahora solo salen las tuyas.'] : []).concat(mal, r.avisos).slice(0, 30);
    borrador = null;
    pintar();
  }

  function panelAjuste() {
    const lista = D.especies.filter(x => !x.oculta).slice().sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
    const x = D.especie(ajustando) || lista[0], a = ajustes[x.id] || {};
    ajustando = x.id;
    return `<div class="panel" id="ajuste"><h2>Tipo, rango y precio</h2>` +
      `<select id="especie">${lista.map(y => `<option value="${y.id}" ${y.id === x.id ? 'selected' : ''}>${esc(y.nombre)}${ajustes[y.id] ? ' ✔' : ''}</option>`).join('')}</select>` +
      `<div class="fila">${foto({ especie: x.id }, 56)}<div class="suave">${nombreTipo(x)} · media habitual ${x.base}</div></div>` +
      `<label>Tipo</label><select id="ajTipo"><option value="">Como venga de serie (${M.TIPOS[x.tipoSerie || x.tipo].nombre})</option>${opciones(Object.entries(M.TIPOS).map(([k, t]) => [k, t.nombre]), a.tipo)}</select>` +
      `<label>Segundo tipo (si cambias el primero)</label><select id="ajTipo2">${opciones([['', 'Ninguno'], ...Object.entries(M.TIPOS).map(([k, t]) => [k, t.nombre])], a.tipo2 || '')}</select>` +
      `<div class="fila"><div class="crece"><label>Mínima (1-150)</label><input id="ajMin" type="number" inputmode="numeric" value="${a.min || ''}" placeholder="auto"></div>` +
      `<div class="crece"><label>Máxima (1-150)</label><input id="ajMax" type="number" inputmode="numeric" value="${a.max || ''}" placeholder="auto"></div></div>` +
      `<label>Precio en miles de € (vacío = según su media)</label><input id="ajPrecio" type="number" inputmode="numeric" value="${a.precio === undefined || a.precio === null ? '' : a.precio}" placeholder="auto">` +
      [['ajDe', 'Preevolución (de qué criatura evoluciona)', a.de], ['ajA', 'Evolución (a qué criatura evoluciona)', a.a]].map(([campo, rotulo, actual]) =>
        `<label>${rotulo}</label><select id="${campo}"><option value="">Como venga de serie</option><option value="0" ${actual === 0 ? 'selected' : ''}>Ninguna</option>` +
        lista.filter(y => y.id !== x.id).map(y => `<option value="${y.id}" ${actual === y.id ? 'selected' : ''}>${esc(y.nombre)}</option>`).join('') + '</select>').join('') +
      `<div class="suave">${cadenaDe(x)}</div>` +
      `<label>Imagen (se guarda al elegirla)</label><input id="ajImg" data-d="${x.id}" type="file" accept="image/*">` +
      `<input id="ajUrl" data-d="${x.id}" type="url" placeholder="…o pega un enlace https://">` +
      boton('Guardar', 'guardarAjuste', x.id, 'verde ancho') + (ajustes[x.id] ? boton('Volver a lo automático', 'quitarAjuste', x.id, 'ancho') : '') + '</div>';
  }

  /* La cadena evolutiva por etapas; en una etapa puede haber varias a elegir. */
  function etapasDe(x) {
    while (x.de) x = D.especie(x.de);
    const etapas = [];
    for (let l = [x]; l.length && etapas.length < 10; l = l.flatMap(y => (y.ramas || [y.a]).map(id => D.especie(id)).filter(Boolean))) etapas.push(l);
    return etapas;
  }
  function cadenaDe(x) {
    const nombres = etapasDe(x).map(l => l.map(y => esc(y.nombre)).join(' / '));
    return nombres.length > 1 ? 'Cadena: ' + nombres.join(' ▶ ') : 'No evoluciona.';
  }

  function guardarAjuste(id) {
    const num = k => { const v = valorDe(k).trim(); return v === '' ? null : Math.round(Number(v)); };
    let min = num('ajMin'), max = num('ajMax');
    const precio = num('ajPrecio');
    if (min !== null || max !== null) {
      min = min === null ? max : min;
      max = max === null ? min : max;
      if (!(min >= 1 && max <= 150 && min <= max)) return 'La media va de 1 a 150, y la mínima no puede pasar a la máxima.';
    }
    if (precio !== null && !(precio >= 0)) return 'El precio no puede ser negativo.';
    const elegido = k => valorDe(k) === '' ? null : Number(valorDe(k));
    const de = elegido('ajDe'), a = elegido('ajA');
    const nuevos = JSON.parse(JSON.stringify(ajustes));
    // Lo último que se guarda manda: se olvidan las elecciones de otras criaturas que lo contradigan.
    Object.entries(nuevos).forEach(([k, f]) => {
      const otra = Number(k);
      if (otra === id) return;
      if (f.a === id && de !== null && de !== otra) f.a = null;
      if (f.de === id && a !== null && a !== otra) f.de = null;
      if (a && f.a === a) f.a = null;
      if (de && f.de === de) f.de = null;
      if (otra === a && f.de !== id) f.de = null;
      if (otra === de && f.a !== id) f.a = null;
    });
    nuevos[id] = { min, max, precio, de, a, tipo: valorDe('ajTipo') || null, tipo2: valorDe('ajTipo') && valorDe('ajTipo2') || null, img: (ajustes[id] || {}).img || null, mega: (ajustes[id] || {}).mega || null, comodin: (ajustes[id] || {}).comodin || false, ramas: a && a === (ajustes[id] || {}).a ? ajustes[id].ramas || null : null };
    const tipoAntes = D.especie(id).tipo;
    Object.keys(nuevos).forEach(k => { if (Object.values(nuevos[k]).every(v => v === null || v === undefined)) delete nuevos[k]; });
    D.ajustes(nuevos);
    if ((de && D.especie(id).de !== de) || (a && D.especie(id).a !== a)) { D.ajustes(ajustes); return 'Esa evolución haría un círculo.'; }
    ajustes = nuevos;
    localStorage.setItem(AJUSTES, JSON.stringify(ajustes));
    M.aplicarAjuste(mundo, id, tipoAntes);
    return '';
  }

  function guardarPropias() {
    localStorage.setItem(PROPIAS, JSON.stringify(propias));
    D.propias(propias);
  }
  function guardarCriatura() {
    const x = borrador;
    x.nombre = x.nombre.trim();
    if (!x.nombre) return 'Ponle un nombre.';
    const min = Math.round(Number(x.min)), max = Math.round(Number(x.max));
    if (!(min >= 1 && max <= 150 && min <= max)) return 'El rango va de 1 a 150, y la mínima no puede pasar a la máxima.';
    x.base = Math.round((min + max) / 2);
    if (!x.id) x.id = propias.reduce((n, p) => Math.max(n, p.id), 10000) + 1;
    const i = propias.findIndex(p => p.id === x.id), antes = propias.slice();
    const guardada = Object.assign({}, x);
    delete guardada.min; delete guardada.max;
    if (i < 0) propias.push(guardada); else propias[i] = guardada;
    try { guardarPropias(); } catch (e) { propias = antes; D.propias(propias); return 'No queda sitio: usa menos dibujos.'; }
    ajustes[x.id] = Object.assign({}, ajustes[x.id], { min, max, tipo: null, tipo2: null, img: null });
    D.ajustes(ajustes);
    localStorage.setItem(AJUSTES, JSON.stringify(ajustes));
    M.aplicarAjuste(mundo, x.id);
    // Los jugadores que ya la tienen se actualizan (salvo el apodo que les hayas puesto).
    mundo.equipos.forEach(q => q.plantilla.concat(q.cantera || []).concat(M.enVenta(mundo)).forEach(b => {
      if (b.especie === x.id) Object.assign(b, { tipo: x.tipo, tipo2: x.tipo2 || '', nombre: b.apodo || x.nombre });
    }));
    borrador = null;
    return '';
  }

  const escudo = (e, t) => window.Gala.escudo(e, t);

  /* Guarda la imagen elegida como escudo de la cuenta, a 96x96 como mucho. */
  function leerEscudo(archivo, e) {
    const lector = new FileReader();
    lector.onload = () => {
      const img = new Image();
      img.onload = () => {
        const c = document.createElement('canvas');
        c.width = c.height = 96;
        const k = Math.min(96 / img.width, 96 / img.height);
        c.getContext('2d').drawImage(img, (96 - img.width * k) / 2, (96 - img.height * k) / 2, img.width * k, img.height * k);
        e.escudo = c.toDataURL('image/png');
        guardar();
        pintar();
      };
      img.onerror = () => avisar('No se puede leer esa imagen.');
      img.src = lector.result;
    };
    lector.readAsDataURL(archivo);
  }

  /* Reduce la foto elegida a 64x64 para que ocupe poco. */
  function leerDibujo(archivo) {
    const lector = new FileReader();
    lector.onload = () => {
      const img = new Image();
      img.onload = () => {
        const c = document.createElement('canvas');
        c.width = c.height = 64;
        const k = Math.min(64 / img.width, 64 / img.height);
        c.getContext('2d').drawImage(img, (64 - img.width * k) / 2, 64 - img.height * k, img.width * k, img.height * k);
        borrador.img = c.toDataURL('image/png');
        pintar();
      };
      img.onerror = () => avisar('No se puede leer esa imagen.');
      img.src = lector.result;
    };
    lector.readAsDataURL(archivo);
  }

  function vistaRedes(e) {
    return titulo('redes', 'Redes') + (e.tema ? `<div class="panel">📈 Tendencia: <b>${esc(e.tema)}</b> · ♥ ${e.likes} en total</div>` : '') + `<div class="panel">Afición: <b>${e.aficion < 25 ? 'furiosa' : e.aficion < 45 ? 'inquieta' : e.aficion < 65 ? 'expectante' : e.aficion < 85 ? 'contenta' : 'entusiasmada'}</b><div class="progreso"><u style="width:${e.aficion}%"></u></div></div>` +
      (e.redes.map(x => `<div class="panel"><b>${esc(x.autor)}</b><div>${esc(x.texto)}</div><div class="suave">♥ ${x.likes}${x.rt !== undefined ? ` · 🔁 ${x.rt} · 💬 ${x.resp}` : ''}</div></div>`).join('') || '<div class="panel suave">Juega un partido y la afición hablará.</div>') +
      (mundo.noticias.length ? `<div class="panel"><h2>Noticias de la liga</h2>${mundo.noticias.slice(0, 12).map(n => `<div class="linea">${esc(n)}</div>`).join('')}</div>` : '');
  }

  function vistaCorreo(e) {
    return titulo('correo', 'Correo') + relaciones(e) + (e.correo.map((x, i) => `<button class="mensaje ancho ${x.leido ? '' : 'nuevo'}" data-a="leer" data-d="${i}"><b>${esc(x.de)}</b> · ${esc(x.asunto)}</button>`).join('') || '<div class="panel suave">No tienes mensajes.</div>');
  }

  /* Fecha de cada jornada: un sábado por semana desde septiembre. */
  function fecha(k) {
    const d = new Date(Date.UTC(2025 + mundo.temporada, 8, 5));
    d.setUTCDate(d.getUTCDate() + ((6 - d.getUTCDay() + 7) % 7) + k * 7);
    return d.toLocaleDateString('es-ES', { day: 'numeric', month: 'short', timeZone: 'UTC' }) + ' · ' + ['12:00', '16:15', '18:30', '21:00'][k % 4];
  }

  function vistaCalendario(e) {
    const nombre = id => boton(esc(mundo.equipos[id].nombre), 'rival', id, 'nombre-equipo' + (id === e.id ? ' mio' : ''));
    const pestanas = '<div class="pestanas">' + [['partidos', 'Partidos'], ['resultados', 'Resultados'], ['tabla', 'Clasificación']].map(([k, t]) => boton(t, 'pestana', k, k === pestana ? 'activo' : '')).join('') + '</div><br>';
    let h;
    if (pestana === 'tabla') h = tabla();
    else if (pestana === 'resultados') {
      h = mundo.calendario.slice(0, mundo.jornada + 1).map((j, k) => { const filas = j.map(([a, b]) => {
        const r = mundo.resultados.find(x => x.local === a && x.visitante === b);
        return r ? `<div class="fila linea"><span class="crece">${nombre(a)} - ${nombre(b)}</span><b>${r.goles[0]} - ${r.goles[1]}</b></div>` : '';
      }).join(''); return filas ? `<div class="panel"><h2>Jornada ${k + 1}</h2>${filas}</div>` : ''; }).reverse().join('') || '<div class="panel suave">Todavía no se ha jugado nada.</div>';
    } else {
      h = mundo.calendario.map((j, k) => {
        const [a, b] = j.find(x => x.includes(e.id));
        const r = k <= mundo.jornada ? mundo.resultados.filter(r => r.local === a && r.visitante === b).pop() : null;
        const copas = [C.COPAS.rey, C.COPAS.supercopa].filter(c => fechasDe(c).includes(k + 1)).map(c => c.nombre)
          .concat((mundo.calendario.length > 18 ? C.EUROPA.largas : C.EUROPA.fechas).includes(k + 1) ? ['Europa'] : [])
          .map(n => `<div class="suave">🏆 Después: ${n}</div>`).join('');
        return `<div class="panel ${k === mundo.jornada ? 'ahora' : ''}"><div class="fila"><span class="pf">J${k + 1}</span><span class="crece">${nombre(a)} - ${nombre(b)}</span><b>${r ? r.goles[0] + ' - ' + r.goles[1] : k === mundo.jornada ? 'Próximo' : ''}</b></div><div class="suave">${fecha(k)}</div>${copas}</div>`;
      }).join('');
    }
    return titulo('calendario', 'Calendario') + pestanas + h;
  }

  function relaciones(e) {
    const vivo = id => e.plantilla.find(b => b.id === id), filas = [];
    const cap = vivo(capitanDe(e));
    if (cap) filas.push(`⭐ <b>${esc(cap.nombre)}</b> lleva el brazalete.`);
    (e.parejas || []).forEach(([a, b]) => { if (vivo(a) && vivo(b)) filas.push(`💞 <b>${esc(vivo(a).nombre)}</b> y <b>${esc(vivo(b).nombre)}</b> son pareja.`); });
    const once = M.once(e);
    M.quimica(e).slice(0, 4).forEach(q => { const [x, y] = q.map(h => once.find(z => z.hueco === h)); filas.push(`🤝 ${esc(x.b.nombre)} y ${esc(y.b.nombre)} se entienden en el campo.`); });
    e.plantilla.filter(b => b.moral < 40).slice(0, 4).forEach(b => filas.push(`😠 <b>${esc(b.nombre)}</b> está de mal humor.`));
    const media = Math.round(e.plantilla.reduce((s, b) => s + b.moral, 0) / e.plantilla.length);
    return `<div class="panel"><h2>Vestuario</h2><div class="suave">Ambiente: ${media >= 70 ? 'excelente' : media >= 45 ? 'normal' : 'tenso'} (${media}/100)</div>${filas.map(f => `<div class="linea">${f}</div>`).join('')}</div>`;
  }

  const NOTAS = [
    ['118.0', 'Negocia el rol de toda la plantilla (si no ceden, se quedan con lo que piden) y cada cuenta recibe sus propios sucesos.'],
    ['117.0', 'Al jugar Champions u otra copa, en los resultados sale su clasificación o su cuadro, no la de liga.'],
    ['116.0', 'Los roles ya no se ponen a mano: cada jugador tiene su ego, pide un rol y lo negocias con él.'],
    ['115.0', 'Al jugar tu partido se actualizan al momento la clasificación, tu mercado, pujas, cantera, ofertas y copas.'],
    ['114.0', 'Los partidos simulados antes de actualizar ya muestran su dinero y sus notas, y junto a Ver partido está Ver estadísticas.'],
    ['113.0', 'Europa separada de las copas, estadísticas por competición y el descanso sin partido recupera como un partido.'],
    ['112.0', 'Al jugar un partido salen al momento las notas, el dinero y el resumen.'],
    ['111.0', 'La barra de energía enseña el máximo y se pone naranja o roja según el cansancio.'],
    ['110.0', 'Los partidos se simulan al momento y los equipos de la máquina también se cansan, se lesionan y ven rojas.'],
    ['109.0', 'El Caramelo Raro y el Cristal Z suben la media aunque pase su límite.'],
    ['108.0', 'En los equipos rivales se ve la posición exacta de cada jugador.'],
    ['107.0', 'Un lateral ya no sale fuera de sitio al cambiar de formación.'],
    ['106.0', 'Plantilla de 26, cantera de 15 y los fichajes van al cofre si no caben.'],
    ['105.0', 'La media del equipo es la de las cartas de tu once.'],
    ['104.0', 'En las ofertas se ve lo que vale el jugador y si es titular.'],
    ['103.0', 'Arreglado: las lesiones y sanciones descuentan desde el primer partido.'],
    ['102.0', 'Se puede vender y ceder a los del cofre.'],
    ['101.0', 'Las plantillas pueden tener hasta 24 jugadores.'],
    ['100.0', 'El objeto se ve fuera de la carta, abajo a la izquierda.'],
    ['99.0', 'Otros clubes hacen ofertas por tus jugadores.'],
    ['98.0', 'La tienda, con el orden y las tarjetas de la referencia.'],
    ['97.0', 'Regate, Orbe Teracristal, megapiedras de pago y objetos que cuentan en los partidos simulados.'],
    ['96.0', 'Los objetos de la referencia y muchos más, consumibles y megapiedras.'],
    ['95.0', 'Cartas de oro y moradas con las medias de la referencia, y objetos con foto.'],
    ['94.0', 'Asistencias, también las de los partidos ya jugados.'],
    ['93.0', 'Europa con el formato nuevo, Copa del Rey con la segunda, Supercopa a elegir y clasificación a colores.'],
    ['92.0', 'Champions, Europa League y Conference, con 5, 2 y 1 plazas de la liga.'],
    ['91.0', 'Los partidos que ya habías jugado ahora tienen nota.'],
    ['90.0', 'La plantilla se ve de mayor a menor media.'],
    ['89.0', 'Notas de 0 a 10 según el partido, y cambios en los partidos simulados.'],
    ['88.0', 'Estadísticas de cada jugador y cuadros de copa a la vista desde el principio.'],
    ['87.0', 'Las posiciones CI y CD ahora son LI y LD.'],
    ['86.0', 'Al cambiar un jugador salen primero los de ese puesto, y el banquillo se ordena por media.'],
    ['85.0', 'Tu once ya no se cambia solo: si falta alguien, solo se rellena su puesto.'],
    ['84.0', 'Puedes echar a los de la cantera.'],
    ['83.0', 'Del cofre se puede pasar a la cantera.'],
    ['82.0', 'La cantera entrena y juega cada jornada, y puedes bajar jugadores a ella.'],
    ['81.0', 'Los clubes de la máquina pelean por el título, el 4.º, el 8.º y la permanencia.'],
    ['80.0', 'Ordena el banquillo arrastrando las reservas. El archivo ya lee las evoluciones; si hay varias, toca una al azar.'],
    ['79.0', 'Al reiniciar, cada cuenta conserva la media que le pusiste.'],
    ['78.0', 'Reiniciar todo manteniendo tus cuentas, y el MCO ya no va en línea con los MC.'],
    ['77.0', 'Botón para quitar fichajes, volver al dinero inicial y dar 4 sobres a todas las cuentas.'],
    ['76.0', 'Precios, sobres y colores de las cartas ajustados a medias de 0 a 125.'],
    ['75.0', 'Los sobres reparten como en los grandes mánager, y la Tienda enseña las probabilidades.'],
    ['74.0', 'Los jugadores pueden pedir el traspaso y elegir equipo.'],
    ['73.0', 'Cesiones, y toca cualquier equipo para ver sus jugadores.'],
    ['72.0', 'Mira lo que cobra cada jugador, negocia su sueldo y contesta a quien pida una subida.'],
    ['71.0', 'En Liga, toca un goleador para ver su equipo y ficharlo.'],
    ['70.0', 'Cada cuenta tiene su propio mercado de fichajes.'],
    ['69.0', 'Puedes simular todos los entrenos de la jornada con un botón.'],
    ['68.0', 'El dinero va en millones, con precios, premios e ingresos como en los grandes mánager.'],
    ['67.0', 'Criaturas comodín y la química suma a la media del equipo.'],
    ['66.0', 'Química ajustada y clasificación completa, con goles a favor y en contra.'],
    ['65.0', 'Al jugar a mano contra otra cuenta tuya, la jornada ya no se queda atascada.'],
    ['64.0', 'Cada jugador solo se une con los que tiene alrededor.'],
    ['63.0', 'Cartas al tamaño de antes en un campo más grande.'],
    ['62.0', 'Las cartas ya no tapan las líneas.'],
    ['61.0', 'Líneas de química ordenadas en todas las formaciones.'],
    ['60.0', 'Elige formación al crear la cuenta y cobra por cumplir el objetivo de la temporada.'],
    ['59.0', 'El gran rival del Clásico puede ser otra cuenta tuya.'],
    ['58.0', 'Más sorpresas: el equipo débil tiene más opciones.'],
    ['57.0', 'La liga es de 20 equipos: 38 jornadas.'],
    ['56.0', 'Cada jugador tiene un papel (estrella, titular, rotación, promesa o suplente) que cuenta para su ánimo.'],
    ['55.0', 'El ánimo depende de la química, la posición y los minutos; las lesiones se notan más.'],
    ['54.0', 'Se quita la Copa de la Liga.'],
    ['53.0', 'Se quita la etiqueta roja de las cartas.'],
    ['52.0', 'Formación sin el texto de ayuda.'],
    ['51.0', 'Cada jugador tiene su posición concreta y baja si juega fuera de ella.'],
    ['50.0', 'Deja pulsada una criatura y arrástrala sobre otra para cambiarlas.'],
    ['49.0', 'Las imágenes de los tipos se pueden poner desde la primera pantalla.'],
    ['48.0', 'Formación en la esquina del campo y tus imágenes para los tipos.'],
    ['47.0', 'La línea negra, más fina.'],
    ['46.0', 'Líneas negras sin química y botones para cambiar de formación.'],
    ['45.0', 'Fuera de su puesto rinden menos, medias variadas y la edad hace mejorar o decaer.'],
    ['44.0', 'Nueva economía: sueldos y precios según cada jugador, y borrar cuentas.'],
    ['43.0', 'Al crear una cuenta puedes elegir la media de la plantilla.'],
    ['42.0', 'Medias de 1 a 150 y media propia para cada megaevolución.'],
    ['41.0', 'Los nombres de las cartas se ven enteros.'],
    ['40.0', 'Varias megaevoluciones por criatura: se elige en su ficha.'],
    ['39.0', 'Llega la Supercopa.'],
    ['38.0', 'Llega la Copa del Rey.'],
    ['37.0', 'Once ideal de cada copa y de la temporada.'],
    ['36.0', 'Gala del Balón de Oro al acabar la temporada, con cinco nominados.'],
    ['35.0', 'Química de 0 a 100 y tiros en dúo.'],
    ['34.0', 'La megaevolución se activa sola en todos los partidos.'],
    ['33.0', 'Megaevoluciones definidas desde el archivo.'],
    ['32.0', 'Criaturas con dos tipos. Con 30 o más propias, las que venían con el juego se quitan.'],
    ['31.0', 'Se pueden cargar archivos con cientos de criaturas y tipos dobles.'],
    ['30.0', 'La imagen de una criatura puede ser un enlace.'],
    ['29.0', 'El archivo de criaturas es más corto: nombre, tipo, evolución e imagen.'],
    ['28.0', 'Todos pueden jugar en cualquier posición y puedes poner la imagen a cualquier criatura.'],
    ['27.0', 'Carga tus criaturas desde una tabla CSV y sus imágenes.'],
    ['26.0', 'Crea tus criaturas con su tipo y rango antes de crear el equipo, y cambia el tipo de cualquiera.'],
    ['25.0', 'Los objetos cambian de nombre; lo que ya tenías se conserva.'],
    ['24.0', 'Muchos objetos nuevos en la tienda, con una gema para cada tipo.'],
    ['23.0', 'Estado de forma: la media sube y baja según cómo rinde cada jugador.'],
    ['22.0', 'Eventos especiales, Clásico contra tu gran rival y suerte de los sobres a tu gusto. Se va el Mundial.'],
    ['21.0', 'Poderes en el partido y meta de me gusta.'],
    ['20.0', 'Los 18 tipos clásicos, con resistencias e inmunidades.'],
    ['19.0', '18 tipos con su tabla de ventajas.'],
    ['18.0', 'Pon tu propia imagen como escudo.'],
    ['17.0', 'Copia de seguridad para cambiar de móvil.'],
    ['16.0', 'Entreno por líneas, cofre, vestuario, calendario con fechas, códigos secretos y guía de Chispa.'],
    ['15.0', 'Sobre gratis cada 6 horas y nuevo precio.'],
    ['14.0', 'Sobres carta a carta: desliza para fichar o triturar.'],
    ['13.0', 'Sorteo, cuadro y campeón de las copas.'],
    ['12.0', 'Copa de Campeones y Copa de la Liga.'],
    ['11.0', 'Valoración, precio y evoluciones a tu gusto.']
  ];
  const vistaNovedades = () => titulo('correo', 'Novedades') + NOTAS.map(([v, t]) => `<div class="panel"><span class="etiqueta">v${v}</span><p>${t}</p></div>`).join('');

  /* Primeros pasos de una cuenta nueva. */
  const PASOS = [
    ['plantilla', '¡Hola! Soy Chispa. Estos son tus jugadores: ve a Plantilla y conócelos.'],
    ['formacion', 'Ahora elige cómo juegan. Entra en Formación.'],
    ['entreno', 'Los que entrenan mejoran. Pásate por Entreno.'],
    ['mercado', '¿Te falta alguien? Mira el Mercado.'],
    ['estadio', 'Con dinero se crece. Echa un ojo al Estadio.'],
    ['inicio', 'Todo listo. Vuelve a Inicio y juega tu primer partido.']
  ];
  function guia(e) {
    if (e.guia === null || e.guia === undefined) return '';
    // Cada paso se da por hecho al visitar su pantalla; el último es la despedida.
    if (e.guia < PASOS.length - 1 && pantalla === PASOS[e.guia][0]) e.guia++;
    const [destino, texto] = PASOS[e.guia];
    const ultimo = e.guia === PASOS.length - 1;
    return `<div class="guia">${A.icono('mascota', 40)}<div class="crece">${texto}<div class="fila">${ultimo && pantalla === 'inicio' ? '' : boton('Ir', 'ir', destino, 'amarillo')}${boton(ultimo ? '¡Vale!' : 'Saltar guía', 'saltarGuia', '', '')}</div></div></div>`;
  }

  /* Champions en azul, Europa League en naranja, Conference en verde y los tres últimos en rojo. */
  const zona = (i, n) => i >= n - 3 ? 'z-de' : i < 5 ? 'z-ch' : i < 7 ? 'z-eu' : i < 8 ? 'z-co' : '';
  function tabla() {
    const n = M.clasificacion(mundo).length;
    let h = '<div class="panel"><div class="leyenda suave"><i class="pos z-ch"></i> Champions <i class="pos z-eu"></i> Europa League <i class="pos z-co"></i> Conference <i class="pos z-de"></i> Últimos</div><table class="clasi"><tr><th>#</th><th class="nom-t">Club</th><th>PJ</th><th>G</th><th>E</th><th>P</th><th>GF</th><th>GC</th><th>DG</th><th>Pts</th></tr>';
    M.clasificacion(mundo).forEach((f, i) => {
      const e = mundo.equipos[f.id], dg = f.gf - f.gc, mia = f.id === yo;
      // Tu fila, con los colores de tu club; las otras cuentas tuyas, resaltadas; a un rival se le puede abrir la plantilla.
      const nombre = `${escudo(e, 14)} <span>${esc(e.nombre)}</span>`;
      h += `<tr class="${mia ? 'mia' : e.humano ? 'humano' : ''}"${mia ? ` style="--club:${esc(e.color)}"` : ''}><td><i class="pos ${zona(i, n)}">${i + 1}</i></td>` +
        `<td class="nom-t">${yo !== null ? boton(nombre, 'rival', e.id, 'enlace') : nombre}</td>` +
        `<td>${f.pj}</td><td>${f.g}</td><td>${f.emp}</td><td>${f.p}</td><td>${f.gf}</td><td>${f.gc}</td><td>${dg > 0 ? '+' : ''}${dg}</td><td><b>${f.pts}</b></td></tr>`;
    });
    return h + '</table></div>';
  }

  function vistaLiga(e) {
    const goleadores = M.goleadores(mundo);
    return titulo('liga', 'Liga') + tabla() +
      `<div class="panel"><h2>Goleadores</h2><div class="suave">Toca un jugador para ver su equipo y fichar.</div>${goleadores.map((x, i) => `<button class="fila linea tocable" data-a="goleador" data-d="${x.e.id}:${x.b.id}"><span>${i + 1}.</span>${foto(x.b, 32)}<span class="crece">${esc(x.b.nombre)} <span class="suave">${esc(x.e.nombre)}</span></span><b>${x.b.goles}</b></button>`).join('') || '<div class="suave">Aún no ha marcado nadie.</div>'}</div>` +
      `<div class="panel"><h2>Asistencias</h2>${M.asistentes(mundo).map((x, i) => `<button class="fila linea tocable" data-a="goleador" data-d="${x.e.id}:${x.b.id}"><span>${i + 1}.</span>${foto(x.b, 32)}<span class="crece">${esc(x.b.nombre)} <span class="suave">${esc(x.e.nombre)}</span></span><b>${x.b.asis}</b></button>`).join('') || '<div class="suave">Todavía no hay ninguna.</div>'}</div>` +
      `<div class="panel"><h2>Plantillas rivales</h2><div class="suave">Compra un jugador pagando su cláusula o pídelo cedido hasta final de temporada.</div>${mundo.equipos.filter(x => !x.humano && !x.extranjero).map(x => boton(esc(x.nombre) + ' · ' + M.fuerza(x).media, 'rival', x.id, 'ancho')).join('')}</div>`;
  }

  const sinJugar = () => mundo.equipos.filter(q => q.humano && M.enTurno(mundo, q.id) && !M.partidoJugado(mundo, q.id));
  /* Cuando ya han jugado todas las cuentas, la jornada se cierra sola. */
  function cerrarSiTodos() {
    if (!M.todosListos(mundo)) return false;
    ultima = M.jugarJornada(mundo);
    if (ultima) pantalla = 'resultados';
    return !!ultima;
  }

  function verPartidos(r) {
    if (!r) return false;
    ultima = [r];
    pantalla = 'resultados';
    return true;
  }

  function vistaResultados() {
    let h = titulo('partido', 'Resultados');
    const nombre = id => esc(mundo.equipos[id].nombre);
    ultima.forEach((r, i) => {
      // En las copas hay decenas de partidos: solo se enseñan los de tus cuentas.
      if (r.copa && !mundo.equipos[r.local].humano && !mundo.equipos[r.visitante].humano) return;
      const mio = mundo.equipos[r.local].humano || mundo.equipos[r.visitante].humano;
      h += `<div class="panel">${r.comp ? `<div class="suave">🏆 ${r.comp}</div>` : ''}<div class="marcador">${nombre(r.local)} ${r.goles[0]} - ${r.goles[1]} ${nombre(r.visitante)}</div>` +
        (r.penaltis ? `<div class="marcador suave">Penaltis ${r.penaltis[0]} - ${r.penaltis[1]} · pasa ${nombre(r.pasa)}</div>` : '');
      if (mio) h += r.cronica.map(g => [g.minuto, `⚽ ${esc(g.autor)} (${nombre(g.equipo)})${g.nAsist ? ` · 👟 ${esc(g.nAsist)}` : ''}`]).concat((r.cambios || []).map(c => [c.minuto, `🔁 Entra ${esc(c.nEntra)} por ${esc(c.nSale)} (${nombre(c.equipo)})`]))
        .sort((a, b) => a[0] - b[0]).map(([min, t]) => `<div class="suave">${min}' ${t}</div>`).join('') +
        (r.relato ? boton('📊 Ver estadísticas', 'relato', i, 'amarillo ancho') : '') + boton('▶ Ver partido', 'ver', i, 'verde ancho');
      h += '</div>';
    });
    const resumenes = mundo.equipos.filter(e => e.humano && e.resumen && ultima.some(r => r.local === e.id || r.visitante === e.id)).map(e => {
      const x = e.resumen;
      return `<div class="panel">${x.copa ? `<b>🏆 ${x.copa}</b>` : ''}<h2>${esc(e.nombre)}: ${x.dif > 0 ? '¡Victoria!' : x.dif < 0 ? 'Derrota' : 'Empate'} ${x.marcador}</h2>` +
        x.movimientos.map(([c, n]) => `<div class="fila linea"><span class="crece">${esc(c)}</span><b class="${n < 0 ? 'menos' : 'mas'}">${n > 0 ? '+' : ''}${eur(n)}</b></div>`).join('') +
        `<div class="fila"><span class="crece"><b>Total</b></span><b class="${x.total < 0 ? 'menos' : 'mas'}">${eur(x.total)}</b></div>` +
        ((x.formas || []).length ? `<div class="suave">Forma: ${x.formas.map(f => `<b class="${f.real > 0 ? 'mas' : 'menos'}">${esc(f.nombre)} ${f.real > 0 ? '▲' : '▼'}${Math.abs(f.real)}</b>`).join(' · ')}</div>` : '') +
        ((x.notas || []).length ? `<div class="suave">Notas: ${x.notas.map(n => `${esc(n.nombre)} <b>${nota(n.nota)}</b>${n.goles ? ' ⚽'.repeat(n.goles) : ''}${n.asist ? ' 👟'.repeat(n.asist) : ''}`).join(' · ')}</div>` : '') +
        (x.aMano ? '<div class="suave">Jugado por ti: 30 % más de taquilla.</div>' : '') + (x.regalo ? `<div>🎁 Regalo: <b>${x.regalo}</b></div>` : '') + '</div>';
    }).join('');
    return h.replace('</h1>', '</h1>' + resumenes) + clasificacionJugada() + boton('Continuar', 'salir', '', 'amarillo ancho');
  }

  /* Debajo de los resultados, la clasificación o el cuadro de lo que se acaba de jugar: si era Champions, la de la Champions. */
  function clasificacionJugada() {
    const juega = (r, id) => r.local === id || r.visitante === id;
    const mios = ultima.some(r => juega(r, yo)) ? ultima.filter(r => juega(r, yo)) : ultima.filter(r => mundo.equipos[r.local].humano || mundo.equipos[r.visitante].humano);
    const copas = [...new Set(mios.filter(r => r.copa).map(r => r.copa))];
    if (!copas.length) return tabla();
    return copas.map(k => {
      const c = alDiaCopa(mundo.copas.find(x => x.id === k)), deLiga = c && mios.some(r => r.copa === k && r.liga);
      if (!c) return '';
      return `<div class="gala-panel"><span class="rotulo">${C.COPAS[k].nombre}</span>${deLiga ? faseDeLiga(c, yo) : window.Gala.cuadro(mundo, c, yo)}</div>`;
    }).join('');
  }

  function vistaPartido() {
    const r = ultima[viendo], nombre = id => esc(mundo.equipos[id].nombre);
    return `<div class="panel"><div class="marcador">${nombre(r.local)} <span id="goles">0 - 0</span> ${nombre(r.visitante)}</div><div class="marcador suave" id="minuto">0'</div></div>` +
      `<canvas id="cancha" width="180" height="270"></canvas><div class="fila">${boton('Rápido x4', 'rapido', '', 'amarillo ancho')}${boton('Al final', 'saltar', '', 'ancho')}</div>` + boton('Volver', 'volver', '', 'verde ancho');
  }

  const VISTAS = {
    inicio: ['Inicio', vistaInicio], formacion: ['Formación', vistaFormacion], plantilla: ['Plantilla', vistaPlantilla], entreno: ['Entreno', vistaEntreno],
    calendario: ['Calendario', vistaCalendario], liga: ['Liga', vistaLiga], europa: ['Europa', vistaEuropa], copas: ['Copas', vistaCopas], estadisticas: ['Estadísticas', vistaStats], eventos: ['Eventos', vistaEventos], mercado: ['Mercado', vistaMercado], tienda: ['Tienda', vistaTienda],
    estadio: ['Estadio', vistaEstadio], finanzas: ['Finanzas', vistaFinanzas], cantera: ['Cantera', vistaCantera], album: ['Álbum', vistaAlbum],
    redes: ['Redes', vistaRedes], correo: ['Correo', vistaCorreo], novedades: ['Novedades', vistaNovedades], editor: ['Editor', vistaEditor]
  };

  function pintar() {
    P.parar();
    G.parar();
    const cambiados = M.ajustarRivales(mundo);     // al empezar temporada o al sumarse una cuenta
    const atrasadas = [M.ponerNotasAtrasadas(mundo), M.ponerAsistenciasAtrasadas(mundo), M.cobrarMegapiedras(mundo), M.devolverCaramelos(mundo), M.ponerStatsAtrasadas(mundo), M.olvidarRolesAMano(mundo), M.asentarPendientes(mundo)].some(Boolean);
    if (M.sortearCopas(mundo) || cambiados || atrasadas) guardar();
    const e = yo === null ? null : mundo.equipos[yo];
    if (e) { M.sobreGratis(e, Date.now()); guardar(); }
    let h;
    if (pantalla === 'jugando') h = '';
    else if (pantalla === 'partido') h = vistaPartido();
    else if (pantalla === 'resultados') h = vistaResultados();
    else if (!e && pantalla === 'editor') h = boton('← Volver', 'ir', 'inicio', 'ancho') + vistaEditor();
    else if (!e) h = vistaCuentas();
    else {
      const sinLeer = e.correo.filter(x => !x.leido).length;
      h = cabecera(e) + VISTAS[pantalla][1](e) + guia(e) + '<nav>' + Object.entries(VISTAS).map(([k, [t]]) =>
        boton(A.icono({ editor: 'album', europa: 'liga', estadisticas: 'finanzas', copas: 'liga', eventos: 'liga', novedades: 'correo' }[k] || k, 30) + t + (k === 'correo' && sinLeer ? `<i class="globito">${sinLeer}</i>` : ''), 'ir', k, k === pantalla ? 'activo' : '')).join('') + '</nav>';
    }
    const nav = app.querySelector('nav'), desliz = nav ? nav.scrollLeft : 0;
    app.innerHTML = h;
    const nuevo = app.querySelector('nav');
    if (nuevo) nuevo.scrollLeft = desliz;
    if (e && pantalla === 'inicio' && modal.style.display !== 'block' && !cartelModal(e)) escenaModal(e);
    if (pantalla === 'jugando') {
      const partida = enJuego;
      G.jugar(app, partida.mundo || mundo, partida.id, partida.rival, s => { partida.final = s; }, () => { pantalla = 'inicio'; pintar(); window.scrollTo(0, 0); });
    }
    if (pantalla === 'partido') {
      control = P.ver(document.getElementById('cancha'), mundo, ultima[viendo], (min, goles, fin) => {
        document.getElementById('minuto').textContent = fin ? 'Final' : min + "'";
        document.getElementById('goles').textContent = goles[0] + ' - ' + goles[1];
      });
    }
  }

  const abrirModal = h => { modal.innerHTML = `<div>${h}</div>`; modal.style.display = 'block'; modal.scrollTop = 0; };
  const cerrarModal = () => { modal.style.display = 'none'; modal.innerHTML = ''; modal.className = ''; };

  function cartelModal(e) {
    const x = window.Gala.pendiente(mundo, M, e);
    if (!x) return false;
    abrirModal(x.html + boton('Continuar', 'cartel', x.clave, 'amarillo ancho'));
    modal.className = 'gala';
    return true;
  }

  const nota = v => v === null ? '—' : v.toFixed(1).replace('.', ',');
  function fichaEstadisticas(b) {
    const s = M.estadisticas(b), atras = b.puesto === 'POR' || b.puesto === 'DEF';
    return `<div class="estadisticas"><h2>Estadísticas</h2><table class="clasi"><tr><th></th><th>Partidos</th><th>Goles</th><th>Asist.</th><th>Nota media</th></tr>` +
      `<tr><td>Temporada</td><td>${s.pj}</td><td>${s.goles}</td><td>${s.asis}</td><td>${nota(s.nota)}</td></tr><tr><td>Total</td><td>${s.total.pj}</td><td>${s.total.goles}</td><td>${s.total.asis}</td><td>${nota(s.total.nota)}</td></tr></table>` +
      `<div class="suave">Valoración: media ${b.media}${s.ult.length ? ` · últimas notas: ${s.ult.map(nota).join(' · ')}` : ''}${atras ? ` · porterías a cero: ${s.cero}` : ''}</div></div>`;
  }
  /* La tabla de toda tu plantilla, de mayor a menor media. */
  function tablaEstadisticas(e) {
    const l = e.plantilla.map(b => ({ b, s: M.estadisticas(b) })).sort((x, y) => y.b.media - x.b.media || y.s.goles - x.s.goles);
    return `<div class="panel"><h2>Estadísticas de la temporada</h2><div class="suave">Toca un nombre para ver su ficha.</div><table class="clasi"><tr><th class="nom-t">Jugador</th><th>Media</th><th>PJ</th><th>Gol</th><th>Asi</th><th>Nota</th></tr>` +
      l.map(({ b, s }) => `<tr><td class="nom-t">${boton(esc(b.nombre), 'ficha', b.id, 'nombre-equipo')}</td><td>${b.media}</td><td>${s.pj}</td><td>${s.goles}</td><td>${s.asis}</td><td>${nota(s.nota)}</td></tr>`).join('') + '</table></div>';
  }

  const egoTexto = b => `${'★'.repeat(M.egoDe(b))}${'☆'.repeat(5 - M.egoDe(b))} ${M.EGOS[M.egoDe(b)]}`;
  function bloqueRol(e, b) {
    const x = M.exigencia(e, b), nombre = k => M.PAPELES[k].nombre, puede = M.puedeHablarRol(mundo, b);
    return `<p>Ego: <b>${egoTexto(b)}</b><br>Pide ser <b>${nombre(x.papel)}</b> <span class="suave">(${x.motivos.join(', ')})</span><br>` +
      (b.papel ? `Pactado: <b>${nombre(b.papel)}</b>. Espera ${M.PAPELES[b.papel].espera}.` : '<span class="menos">Todavía no habéis pactado su rol.</span>') + '</p>' +
      boton(puede ? 'Negociar su rol' : 'Rol: ya habéis hablado hace poco', 'rol', b.id, 'amarillo ancho', !puede);
  }
  const sinRol = e => e.plantilla.filter(b => !b.papel).sort((a, b) => b.media - a.media);
  let enCola = false;
  const botonRoles = e => { const n = sinRol(e).length; return n ? boton(`🗣 Negociar roles (${n} sin rol)`, 'roles', '', 'amarillo ancho') : ''; };
  function rolModal(e, b) {
    const x = M.exigencia(e, b);
    const ganas = p => p >= 1 ? 'seguro' : p >= 0.6 ? 'probable' : p >= 0.3 ? 'difícil' : 'casi imposible';
    abrirModal(`<div class="panel"><h2>Rol de ${esc(b.nombre)}</h2><p>Ego: <b>${egoTexto(b)}</b><br>Pide ser <b>${M.PAPELES[x.papel].nombre}</b>: ${x.motivos.join(', ')}.<br><span class="suave">Si no cede, se queda con lo que pide.</span></p>` +
      Object.entries(M.PAPELES).filter(([k]) => k !== 'promesa' || b.edad <= 21).map(([k, p]) => {
        const sin = M.ganasDeRol(e, b, k), con = M.ganasDeRol(e, b, k, true);
        return boton(`${p.nombre} <small>· ${ganas(sin)}</small>`, 'pactar', `${b.id}:${k}`, 'ancho') +
          (sin < 1 ? boton(`${p.nombre} + 10 % de sueldo <small>· ${ganas(con)}</small>`, 'pactar', `${b.id}:${k}:s`, 'ancho') : '');
      }).join('') + boton('Cerrar', 'cerrar', '', 'verde ancho') + '</div>');
  }

  function fichaModal(e, b) {
    const [atq, def, vel, reg] = M.atributos(b);
    const esp = D.especie(b.especie), sig = D.especie(esp.a);
    const usos = Object.entries(M.MEDICINAS).filter(([k]) => e.medicinas[k]).map(([k, x]) => boton(`${x[0]} (${e.medicinas[k]})`, 'medicina', b.id + ':' + k, 'ancho')).join('') +
      (e.piedras && sig ? boton(`Usar piedra lunar (${e.piedras})`, 'piedra', b.id, 'ancho') : '');
    const susMegas = M.megasDe(b).map((f, k) => M.claveMega(b.especie, k));
    const objetos = susMegas.concat(Object.keys(M.OBJETOS)).filter(k => e.objetos[k] || b.objeto === k);
    abrirModal(`<div class="panel"><div class="revelar">${carta(b)}</div><h2>${esc(b.nombre)}${b.variocolor ? ' ★' : ''}</h2>` +
      `<div>${nombreTipo(b)} · ${M.PUESTOS[b.puesto]} (${M.rolDe(b)}) · ${b.edad} años · ${b.goles} goles · ${b.asis || 0} asistencias<br>ATQ ${atq} · DEF ${def} · VEL ${vel} · REG ${reg}<br>Energía ${b.energia}/100 ${barraEnergia(b)}Moral ${b.moral} · Sueldo ${eur(M.sueldo(b))} por jornada${b.pacto && b.pacto !== 1 ? ` (${b.pacto > 1 ? '+' : ''}${Math.round((b.pacto - 1) * 100)} %)` : ''}` +
      (sig ? `<br>Evoluciona ${esp.ramas ? 'al azar a ' : 'a '}${(esp.ramas || [sig.id]).map(id => e.album.includes(id) ? D.especie(id).nombre : '???').join(', ')} al llegar a ${[...new Set(M.umbrales(b.especie))].join('–')}` : '') + '</div>' +
      boton(M.puedeHablar(mundo, b) ? 'Negociar sueldo' : 'Sueldo: ya habéis hablado hace poco', 'negociar', b.id, 'amarillo ancho', !M.puedeHablar(mundo, b)) +
      `<input id="apodo" maxlength="16" value="${esc(b.nombre)}">` + boton('Cambiar nombre', 'apodo', b.id, 'ancho') + boton('Valoración y precio', 'ajustar', b.especie, 'ancho') + boton('Guardar en el cofre', 'alCofre', b.id, 'ancho') + (b.cedido ? '' : boton('Bajar a la cantera', 'bajar', b.id, 'ancho')) +
      (e.prismas ? `<select id="prisma" data-b="${b.id}"><option value="">Usar prisma: cambiar de tipo…</option>${Object.entries(M.TIPOS).map(([k, t]) => `<option value="${k}">${t.nombre}</option>`).join('')}</select>` : '') +
      bloqueRol(e, b) +
      `<label class="casilla"><input id="comodin" type="checkbox" data-b="${b.id}" ${M.esComodin(b) ? 'checked' : ''}> Comodín: tiene química con todos</label>` +
      `<div class="humor"><p>Ánimo: <b>${HUMOR[tono(b)]}</b> (${b.moral}/100)</p>${M.animoDe(e, b).razones.map(([t, n]) => `<div class="${n < 0 ? 'menos' : 'mas'}">${t} (${n > 0 ? '+' : ''}${n} por partido)</div>`).join('')}</div>` +
      (M.rango(b) ? `<p class="suave">Rango a su edad: ${M.rango(b).join('–')}</p>` : '') +
      `<p class="${b.forma > 0 ? 'mas' : b.forma < 0 ? 'menos' : 'suave'}">Forma: <b>${forma(b)}</b></p>` + ventajas(b.tipo, b.tipo2) +
      M.megasDe(b).map((f, k) => {
        const puesta = b.objeto === M.claveMega(b.especie, k);
        return `<p>${puesta ? '✔ Megaevoluciona en cada partido' : 'Puede megaevolucionar con la ' + esc(M.nombreMega(b.especie, k))}: <b>${esc(f.nombre)}</b>${f.valor ? ' · media ' + f.valor : ''}</p>`;
      }).join('') +
      fichaEstadisticas(b) +
      (b.baja ? `<p class="menos">De baja por ${b.baja.motivo}: ${b.baja.n} jornada(s).</p>` : '') +
      (b.objeto && M.datoObjeto(b.objeto) ? `<p class="fila">${fotoObjeto(b.objeto, 'foto-objeto')}<span>Lleva: <b>${esc(nombreObjeto(b.objeto))}</b></span></p>` : '') +
      (objetos.length ? `<select id="objeto" data-b="${b.id}"><option value="">Sin objeto</option>${objetos.map(k => `<option value="${k}" ${b.objeto === k ? 'selected' : ''}>${M.datoObjeto(k).nombre}</option>`).join('')}</select>` : '') +
      (e.teraOrbe ? (b.tera ? `<p class="fila">${fotoObjeto('teraorbe', 'foto-objeto')}<span>Teracristalizado: <b>${M.TIPOS[b.tera].nombre}</b></span></p>` : '') +
        `<select id="tera" data-b="${b.id}"><option value="">${b.tera ? 'Quitarle el Tera' : 'Darle el Orbe Teracristal…'}</option>${Object.entries(M.TIPOS).map(([k, t]) => `<option value="${k}" ${b.tera === k ? 'selected' : ''}>Tera ${t.nombre}</option>`).join('')}</select>` : '') +
      (b.cedido ? `<p class="suave">Cedido por ${esc(mundo.equipos[b.cedido.de].nombre)} hasta final de temporada.</p>` :
        boton(confirmando === 'prestar' + b.id ? '¿Seguro? Toca otra vez' : `Ceder a otro club (+${eur(M.cuotaPrestamo(b))})`, 'prestar', b.id, 'ancho')) +
      usos + boton(confirmando === 'vender' + b.id ? '¿Seguro? Toca otra vez' : `Vender · ${eur(M.venta(b))}`, 'vender', b.id, 'rojo ancho') +
      boton('Cerrar', 'cerrar', '', 'ancho') + '</div>');
  }

  function especieModal(e, id) {
    let x = D.especie(id);
    if (!e.album.includes(id)) { avisar('Aún no la has conseguido.'); return; }
    const elegida = x;
    const cadena = etapasDe(x);
    abrirModal(`<div class="panel" style="text-align:center"><div class="revelar">${foto(comoBicho(elegida), 160)}</div><h2>${elegida.id}. ${elegida.nombre}</h2>` + (elegida.tux ? `<div class="suave">Dibujo de ${esc(elegida.autor)} (Tuxemon)</div>` : '') +
      `<div>${nombreTipo(elegida)} · ${D.RAREZAS[elegida.rareza]} · media ${elegida.base}</div>` +
      (cadena.length > 1 ? `<div class="cadena">${cadena.map(l => l.map(c => `<div>${foto(comoBicho(c), 56, !e.album.includes(c.id))}<small>${e.album.includes(c.id) ? c.nombre : '???'}</small></div>`).join('')).join('<b>▶</b>')}</div>` : '') +
      boton('Valoración y precio', 'ajustar', elegida.id, 'ancho') + boton('Cerrar', 'cerrar', '', 'ancho') + '</div>');
  }

  /* La plantilla de cualquier equipo. A los de la máquina se les puede comprar o pedir cedidos; el jugador por el que has entrado sale el primero. */
  function rivalModal(e, x) {
    const acciones = b => {
      if (x === e || x.humano || b.cedido) return b.cedido ? `<span class="suave">cedido</span>` : '';
      const clave = x.id + ':' + b.id;
      return `<div class="tratos">${boton(confirmando === 'clausula' + clave ? '¿Seguro?' : `Comprar ${eur(M.clausula(b))}`, 'clausula', clave, 'amarillo', e.dinero < M.clausula(b))}` +
        (M.cedible(x, b) ? boton(confirmando === 'cesion' + clave ? '¿Seguro?' : `Cesión ${eur(M.cuotaCesion(b))}`, 'cesion', clave, '', e.dinero < M.cuotaCesion(b)) : '') + '</div>';
    };
    abrirModal(`<div class="panel"><h2>${escudo(x, 20)} ${esc(x.nombre)}</h2><div class="suave">Media ${M.fuerza(x).media}${x === e || x.humano ? '' : ' · una cláusula por jornada, y hasta tres cedidos hasta final de temporada'}</div>${x.plantilla.slice().sort((a, b) => (b.id === visto) - (a.id === visto) || b.media - a.media).map(b =>
      `<div class="fila linea ${b.id === visto ? 'visto' : ''}">${foto(b, 40)}<div class="crece"><b>${esc(b.nombre)}</b><div class="suave">${M.rolDe(b)} · ${b.media} · ${M.estadisticas(b).pj} PJ · ${M.estadisticas(b).goles} goles · ${M.estadisticas(b).asis} asist. · nota ${nota(M.estadisticas(b).nota)}</div></div>` +
      (x === e ? boton('Ficha', 'ficha', b.id) : acciones(b)) + '</div>').join('')}` +
      boton('Cerrar', 'cerrar', '', 'ancho') + '</div>');
  }

  /* Minijuego de entrenamiento: parar la marca lo más cerca del centro. */
  const posBarra = () => { const t = (performance.now() - barraEntreno) / 700 % 2; return t > 1 ? 2 - t : t; };
  function entrenoModal(b) {
    barraEntreno = performance.now();
    abrirModal(`<div class="panel" style="text-align:center">${foto(b, 96)}<h2>${esc(b.nombre)}: ${STATS[entrenoStat]}</h2>` +
      '<div class="punteria"><b></b><s></s><u id="marca"></u></div>' + boton('¡Ahora!', 'golpe', '', 'rosa ancho') + boton('Cerrar', 'cerrar', '', 'ancho') + '</div>');
    const mover = () => { const m = document.getElementById('marca'); if (!m) return; m.style.left = posBarra() * 96 + '%'; requestAnimationFrame(mover); };
    mover();
  }

  function sueldoModal(e, b) {
    const oferta = (tipo, texto, factor) => boton(`${texto}: ${eur(Math.round(M.sueldo(b) * factor))} (${Math.round(M.ganasDeAceptar(e, b, tipo) * 100)} % de que acepte)`, 'ofrecer', b.id + ':' + tipo, 'ancho');
    abrirModal(`<div class="panel" style="text-align:center">${foto(b, 96)}<h2>${esc(b.nombre)}</h2><p>Cobra ${eur(M.sueldo(b))} por jornada. Ánimo ${b.moral}/100.</p>` +
      oferta('poco', 'Pedirle un 10 % menos', 0.9) + oferta('mucho', 'Pedirle un 25 % menos', 0.75) +
      '<p class="suave">Si dice que no, se molesta, y puede que pida más.</p>' + boton('Cancelar', 'ficha', b.id, 'ancho') + '</div>');
  }

  function reinicioModal() {
    abrirModal(`<div class="panel"><h2>¿Reiniciar todo?</h2><p>${mundo.equipos.filter(e => e.humano).map(e => esc(e.nombre)).join(', ')}: empezáis de cero con 25M y 4 sobres. Se pierden jugadores, dinero, estadio, objetos y clasificación.</p>` +
      mundo.equipos.filter(e => e.humano).map(e => `<label>Media de la plantilla nueva de ${esc(e.nombre)}</label><input id="media${e.id}" class="mediaReinicio" data-b="${e.id}" type="number" inputmode="numeric" min="1" max="150" value="${M.mediaPedida(e)}">`).join('') +
      '<p class="suave">Sale la media que tenía cada cuenta; cámbiala si no es la que quieres.</p>' +
      boton('Sí, reiniciar todo', 'aplicarReinicio', '', 'rojo ancho') + boton('Cancelar', 'cerrar', '', 'ancho') + '</div>');
  }

  /* De quién se habla: media, puesto, si es titular y lo que vale. */
  const papelEnOnce = (e, b) => (e.titulares.includes(b.id) ? '<b>Titular</b>' : 'Suplente') + (b.baja ? ` (${b.baja.motivo})` : '');
  function fichaCorta(e, b, oferta) {
    return `<div class="fila" style="text-align:left">${foto(b, 56)}<div class="crece"><b>${esc(b.nombre)}</b> <span class="pf">${b.media}</span><div class="suave">${M.PUESTOS[b.puesto]} (${M.rolDe(b)}) · ${b.edad} años · ${papelEnOnce(e, b)}<br>` +
      `Vale ${eur(M.valor(b))} · sueldo ${eur(M.sueldo(b))}${oferta ? `<br>Ofrecen el ${Math.round(oferta / M.valor(b) * 100)} % de su valor` : ''}</div></div></div>`;
  }
  const alCofreSi = (e, antes) => (e.cofre || []).length > antes ? ' La plantilla está llena: va al cofre.' : '';
  function escenaModal(e) {
    const x = H.actual(e);
    if (!x) return false;
    abrirModal(`<div class="panel escena" style="text-align:center">${x.quien ? foto(x.quien, 96) : `<div class="retrato-mascota">${A.icono('mascota', 72)}</div>`}` +
      `<div><span class="etiqueta">${esc(x.nombre)}</span></div><p>${esc(x.texto)}</p>${x.sujeto ? fichaCorta(e, x.sujeto, x.oferta) : ''}${x.opciones.map((t, i) => boton(t, 'escena', i, 'ancho')).join('')}</div>`);
    return true;
  }

  function previaModal(e) {
    const { rival, casa } = M.rivalDe(mundo, e.id), r = mundo.equipos[rival];
    const bajas = e.plantilla.filter(b => b.baja);
    abrirModal(`<div class="panel"><h2>Previa · ${casa ? 'en casa' : 'fuera'}</h2><div class="marcador">${esc(e.nombre)} (${M.fuerza(e).media}) VS ${esc(r.nombre)} (${M.fuerza(r).media})</div>` +
      (bajas.length ? `<p class="menos">Bajas: ${bajas.map(b => `${esc(b.nombre)} (${b.baja.motivo})`).join(', ')}</p>` : '') +
      `<select id="formacion">${Object.keys(M.FORMACIONES).map(k => `<option ${k === e.formacion ? 'selected' : ''}>${k}</option>`).join('')}</select>` +
      `<h2>Alineación rival</h2>${M.once(r).map(({ b, et }) => `<div class="fila linea">${foto(b, 32)}<span class="crece">${et} · ${esc(b.nombre)}</span><b>${b.media}</b></div>`).join('')}` +
      boton('⚽ ¡Que empiece!', 'jugarMio', '', 'amarillo ancho') + boton('Cerrar', 'cerrar', '', 'ancho') + '</div>');
  }

  function relatoModal(r) {
    const s = r.relato.stats, fila = (t, v, pct) => `<div class="fila linea"><b>${v[0]}${pct ? '%' : ''}</b><span class="crece" style="text-align:center">${t}</span><b>${v[1]}${pct ? '%' : ''}</b></div>`;
    abrirModal(`<div class="panel"><div class="marcador">${esc(mundo.equipos[r.local].nombre)} ${r.goles[0]} - ${r.goles[1]} ${esc(mundo.equipos[r.visitante].nombre)}</div>` +
      fila('Posesión', s.posesion, true) + fila('Tiros', s.tiros) + fila('A puerta', s.puerta) + fila('Córners', s.corners) + fila('Faltas', s.faltas) + fila('Amarillas', s.amarillas) + fila('Rojas', s.rojas) +
      `<h2>Minuto a minuto</h2>${r.relato.lineas.map(l => `<div class="linea ${l.tipo === 'GOL' ? 'gol' : ''}"><b class="pf">${l.min}' ${l.tipo}</b> ${esc(l.texto)}</div>`).join('')}` +
      boton('Cerrar', 'cerrar', '', 'ancho') + '</div>');
  }

  function elegirModal(e, i) {
    const x = M.huecos(e)[i];
    const lista = M.paraPuesto(e.plantilla, x.puesto, x.et);
    abrirModal(`<div class="panel"><h2>Elige ${x.et}</h2><div class="rejilla">` +
      lista.map(b => boton(carta(b, { media: M.mediaEn(b, M.huecos(e)[i].puesto, M.huecos(e)[i].et) }) + (e.titulares.includes(b.id) ? '<div class="suave">titular</div>' : ''), 'poner', i + ':' + b.id, 'sinmarco')).join('') +
      '</div>' + boton('Cerrar', 'cerrar', '', 'ancho') + '</div>');
  }

  const abrirSesion = id => { yo = id; pantalla = 'inicio'; entrando = null; sub = ''; statsClub = null; };
  const cerrarSesion = () => { yo = null; pantalla = 'cuentas'; entrando = null; };
  const valorDe = id => document.getElementById(id).value;

  document.addEventListener('click', ev => {
    const b = ev.target.closest('button[data-a]');
    if (!b) return;
    const a = b.dataset.a, d = b.dataset.d, id = Number(d);
    const e = yo === null ? null : mundo.equipos[yo];
    const clave = a === 'vender' || a === 'clausula' || a === 'cesion' || a === 'prestar' || a === 'retirar' || (a === 'borrar' && d !== '') ? a + d : a;
    if (['reiniciar', 'borrar', 'vender', 'clausula', 'cesion', 'prestar', 'retirar', 'liga20', 'deshacerReinicio', 'echar'].includes(a) && confirmando !== clave) {
      confirmando = clave;
      if (a === 'clausula' || a === 'cesion') rivalModal(e, mundo.equipos[Number(d.split(':')[0])]);
      else if ((a === 'vender' || a === 'prestar') && modal.style.display === 'block') fichaModal(e, e.plantilla.find(x => x.id === id));
      else pintar();
      return;
    }
    confirmando = '';
    let error = '', arriba = false;
    switch (a) {
      case 'previa': previaModal(e); return;
      case 'cartel': e.carteles.push(d); e.carteles = e.carteles.slice(-20); guardar(); cerrarModal(); if (!cartelModal(e) && !escenaModal(e)) pintar(); return;
      case 'relato': relatoModal(ultima[id]); return;
      case 'escena': {
        const respuesta = H.resolver(mundo, e, id);
        guardar(); pintar();
        abrirModal(`<div class="panel escena" style="text-align:center"><p>${esc(respuesta)}</p>${boton('Continuar', 'seguirEscena', '', 'verde ancho')}</div>`);
        return;
      }
      case 'seguirEscena': cerrarModal(); if (!escenaModal(e)) pintar(); return;
      case 'jugarMio': cerrarModal(); enJuego = { id: yo, rival: M.rivalDe(mundo, yo).rival }; pantalla = 'jugando'; arriba = true; break;
      case 'acabar':
        if (enJuego.evento) { premio(E.resolver(mundo, e, enJuego.evento, enJuego.final.goles)); pantalla = 'eventos'; }
        else { const r = M.registrarPartido(mundo, enJuego.id, enJuego.final.goles, enJuego.final.cronica); pantalla = 'inicio'; if (!cerrarSiTodos()) verPartidos(r); }
        arriba = true; break;
      case 'simularEvento': { const r = E.simular(mundo, e, d); if (r.error) error = r.error; else premio(r, r.goles); break; }
      case 'jugarEvento': {
        const x = E.disponibles(mundo, e).find(y => y.id === d);
        if (!x || x.hecho) return;
        enJuego = { evento: d, mundo: { equipos: [e, E.rival(mundo, e, x)] }, id: 0, rival: 1 };
        pantalla = 'jugando'; arriba = true; break;
      }
      case 'nombreRival': error = M.renombrarClub(mundo, E.elegirRival(mundo, e).id, valorDe('nombreClub')); if (!error) avisar('Nombre cambiado.'); break;
      case 'granRival': error = M.hacerGrande(mundo, E.elegirRival(mundo, e).id); if (!error) avisar('¡Ha fichado a las estrellas!'); break;
      case 'suerte': {
        if (valorDe('porcentaje').trim() === '') { delete e.suerte; avisar('Sobres con las probabilidades normales.'); break; }
        const v = Math.round(Number(valorDe('porcentaje')));
        if (!(v >= 0 && v <= 100)) { error = 'Pon un número entre 0 y 100.'; break; }
        e.suerte = v; avisar(`Ahora el ${v} % de las cartas serán buenas.`); break;
      }
      case 'solo': usarSolo(id === 1); avisar(id ? 'Ahora solo salen tus criaturas.' : 'Vuelven las criaturas del juego.'); break;
      case 'meta': { const r = M.cobrarMeta(e); if (r.error) error = r.error; else avisar('¡Has ganado ' + r.premio + '!'); break; }
      case 'cerrar': cerrarModal(); return;
      case 'rapido': b.textContent = control.acelerar() === 4 ? 'Normal' : 'Rápido x4'; return;
      case 'saltar': control.saltar(); return;
      case 'ficha': fichaModal(e, e.plantilla.find(x => x.id === id)); return;
      case 'hueco': elegirModal(e, id); return;
      case 'tablaEuropa': tablaAbierta = tablaAbierta === d ? '' : d; break;
      case 'porMedia': delete e.ordenManual; break;
      case 'poner': { const [i, quien] = d.split(':').map(Number); M.ponerTitular(e, i, quien); cerrarModal(); break; }
      case 'sobre': {
        const pendientes = (e.porVer || []).length;
        if (!pendientes && !e.sobres) { sinSobresModal(e); return; }
        // Las cartas que se dejaron sin decidir van primero.
        apertura = { sobres: e.sobres + (pendientes ? 1 : 0), abiertos: pendientes ? 1 : 0, total: pendientes + e.sobres * 3 };
        sobreModal(e);
        return;
      }
      case 'comprarSobre': {
        error = M.comprar(mundo, e, 'sobre');
        if (error) break;
        guardar(); cerrarModal(); pintar();
        apertura = { sobres: e.sobres, abiertos: 0, total: e.sobres * 3 };
        sobreModal(e);
        return;
      }
      case 'exportar': guardar(); window.Copia.guardar(`faunagol-copia-${new Date().toISOString().slice(0, 10)}.json`, window.Copia.crear(localStorage)); return;
      case 'noRestaurar': porRestaurar = null; break;
      case 'restaurar': if (!porRestaurar) return; window.Copia.restaurar(localStorage, porRestaurar.copia); location.reload(); return;
      case 'quitarEscudo': delete e.escudo; break;
      case 'saltarGuia': e.guia = null; break;
      case 'pestana': pestana = d; break;
      case 'sacar': error = M.delCofre(e, id); break;
      case 'alCofre': error = M.alCofre(e, id); if (!error) cerrarModal(); break;
      case 'aCantera': error = M.cofreACantera(e, id); if (!error) avisar('A la cantera.'); break;
      case 'echar': error = M.echarDeCantera(e, id); if (!error) avisar('Ya no está en el club.'); break;
      case 'bajar': error = M.bajarACantera(mundo, e, id); if (!error) { cerrarModal(); avisar('A la cantera.'); } break;
      case 'canjear': {
        const r = M.canjear(e, valorDe('codigo'));
        if (r.error) error = r.error; else avisar('¡' + r.premio + '!');
        break;
      }
      case 'simularEntrenos': {
        const r = M.simularEntrenos(mundo, e, entrenoStat);
        avisar(`Entrenado: ${r.lineas} líneas y ${r.jugadores} jugadores. ${r.subidas} suben de media.`);
        break;
      }
      case 'linea': {
        abrirModal(`<div class="panel" style="text-align:center"><div id="minijuego"></div>${boton('Cerrar', 'cerrar', '', 'ancho')}</div>`);
        const puesto = d, cuenta = e;
        N.jugar(document.getElementById('minijuego'), puesto, acierto => {
          const r = M.entrenarLinea(mundo, cuenta, puesto, acierto);
          guardar(); cerrarModal(); pintar();
          avisar(r.error || `${N.LINEAS[puesto].nombre}: +${r.puntos} para ${r.jugadores}${r.subidas ? `, ${r.subidas} suben de media` : ''}.`);
        });
        return;
      }
      case 'quedarse': decidir(e, true); return;
      case 'triturar': decidir(e, false); return;
      case 'quedarTodas': {
        let aviso = '';
        while (!aviso && ((e.porVer || []).length || apertura.abiertos < apertura.sobres && e.sobres)) {
          if (!(e.porVer || []).length) { M.abrirSobre(mundo, e); apertura.abiertos++; }
          aviso = M.decidirCarta(mundo, e, true);
        }
        guardar(); sobreModal(e, aviso); return;
      }
      case 'dejarSobre': apertura = null; cerrarModal(); pintar(); return;
      case 'crear': {
        const casilla = document.getElementById('conPropias');
        const mias = casilla && casilla.checked ? propias.filter(p => !p.oculta).sort(() => Math.random() - 0.5).sort((a, b) => b.base - a.base).map(p => p.id) : [];
        const media = valorDe('mediaIni').trim();
        if (media && !(Number(media) >= 1 && Number(media) <= 150)) { error = 'La media va de 1 a 150.'; break; }
        // Sin cuentas todavía, la liga se rehace para que los rivales también las usen.
        if (mias.length && !mundo.equipos.some(q => q.humano)) mundo = M.nuevoMundo(Date.now() | 0);
        const forma0 = valorDe('formacionIni');
        const r = M.crearPerfil(mundo, valorDe('nombre'), valorDe('color'), valorDe('pin'));
        if (r.error) error = r.error; else { if (media) M.ponerMedia(mundo, r.equipo, media, mias.length > 0); else M.ficharPropias(mundo, r.equipo, mias); M.empezarCon(r.equipo, forma0); abrirSesion(r.equipo.id); arriba = true; }
        break;
      }
      case 'entrar': if (mundo.equipos[id].pin) entrando = id; else { abrirSesion(id); arriba = true; } break;
      case 'abrir': if (valorDe('pinEntrar') === mundo.equipos[id].pin) { abrirSesion(id); arriba = true; } else error = 'PIN incorrecto.'; break;
      case 'salir': cerrarSesion(); arriba = true; break;
      case 'ir': pantalla = d; sub = ''; arriba = true; break;
      case 'verResumen': verPartidos(M.partidoJugado(mundo, e.id)); arriba = true; break;
      case 'listo': {
        if (e.listo) { e.listo = false; break; }
        const r = M.simularMio(mundo, e.id);
        if (cerrarSiTodos() || verPartidos(r)) arriba = true;
        break;
      }
      case 'evento': M.resolverEvento(mundo, e, id); break;
      case 'auto': M.autoAlinear(e); break;
      case 'entrenar': entrenoId = id; entrenoModal(e.plantilla.find(x => x.id === id)); return;
      case 'golpe': {
        const r = M.entrenar(mundo, e, entrenoId, entrenoStat, 1 - Math.abs(posBarra() - 0.5) * 2);
        cerrarModal();
        if (r.error) error = r.error; else avisar(r.evolucion || (r.puntos ? `+${r.puntos} de ${STATS[entrenoStat].toLowerCase()}` : 'Hoy no ha salido nada.'));
        break;
      }
      case 'sub': sub = d; break;
      case 'statsComp': statsComp = d; break;
      case 'statsOrden': statsOrden = d; break;
      case 'statsDe': statsComp = d; statsClub = e.id; pantalla = 'estadisticas'; arriba = true; break;
      case 'guardarAjuste': error = guardarAjuste(id); if (!error) avisar('Guardado.'); break;
      case 'quitarAjuste': { const antes = D.especie(id).tipo; delete ajustes[id]; localStorage.setItem(AJUSTES, JSON.stringify(ajustes)); D.ajustes(ajustes); M.aplicarAjuste(mundo, id, antes); break; }
      case 'ajustar': ajustando = id; cerrarModal(); pantalla = 'editor'; arriba = true; break;
      case 'guardarCriatura': error = guardarCriatura(); if (!error) avisar('Guardada.'); break;
      case 'nuevaCriatura': borrador = null; break;
      case 'editarCriatura': { const p = propias.find(q => q.id === id), a = ajustes[id] || {}; borrador = Object.assign({}, p, { min: a.min || p.base, max: a.max || p.base }); } arriba = true; break;
      case 'retirar': {
        propias.find(p => p.id === id).oculta = true;
        propias.forEach(p => { if (p.a === id) p.a = 0; });
        borrador = null;
        guardarPropias();
        break;
      }
      case 'ficharPropia': error = M.anadirPropia(mundo, e, id); if (!error) avisar('¡En tu plantilla!'); break;
      case 'elegirMega': {
        const [bid, k] = d.split(':').map(Number);
        const b2 = e.plantilla.find(x => x.id === bid);
        b2.megaVar = k;
        fichaModal(e, b2);
        break;
      }
      case 'quitarIconos': A.ponerIconos({}); break;
      case 'verIconos': verIconos = !verIconos; break;
      case 'apodo': {
        const b2 = e.plantilla.find(x => x.id === id);
        M.renombrar(b2, valorDe('apodo'));
        fichaModal(e, b2);
        break;
      }
      case 'comprar': { const [clase, k] = d.split(':'); error = M.comprar(mundo, e, clase, k); if (!error) avisar('Comprado.'); break; }
      case 'medicina': case 'piedra': {
        const [quien, k] = d.split(':');
        const r = a === 'piedra' ? M.usarPiedra(e, Number(quien)) : M.usarMedicina(e, Number(quien), k);
        if (r.error) { error = r.error; break; }
        avisar(r.evolucion || '¡Mejorado!');
        fichaModal(e, e.plantilla.find(x => x.id === Number(quien)));
        break;
      }
      case 'obra': error = M.mejorarEstadio(mundo, e, d); break;
      case 'subir': error = M.subirJuvenil(mundo, e, id); if (!error) avisar('¡Al primer equipo!'); break;
      case 'pujar': error = M.pujar(mundo, e, id, Number(valorDe('puja' + d))); if (!error) avisar('Puja enviada.'); break;
      case 'especie': especieModal(e, id); return;
      case 'rival': visto = 0; rivalModal(e, mundo.equipos[id]); return;
      case 'roles': enCola = true; if (sinRol(e).length) rolModal(e, sinRol(e)[0]); return;
      case 'rol': enCola = false; rolModal(e, e.plantilla.find(x => x.id === id)); return;
      case 'pactar': {
        const [quien, k, s] = d.split(':'), r = M.negociarRol(mundo, e, Number(quien), k, !!s);
        cerrarModal();
        if (r.error) { error = r.error; break; }
        if (!enCola) { avisar(r.texto); break; }
        guardar(); pintar();
        const quedan = sinRol(e);
        abrirModal(`<div class="panel" style="text-align:center"><p>${esc(r.texto)}</p>${quedan.length ? boton(`Siguiente (quedan ${quedan.length})`, 'roles', '', 'amarillo ancho') : '<p><b>Todos tienen ya su rol.</b></p>'}${boton('Cerrar', 'cerrar', '', 'ancho')}</div>`);
        return;
      }
      case 'negociar': sueldoModal(e, e.plantilla.find(x => x.id === id)); return;
      case 'ofrecer': {
        const [quien, tipo] = d.split(':'), r = M.negociar(mundo, e, Number(quien), tipo);
        if (r.error) error = r.error; else { cerrarModal(); avisar(r.texto); }
        break;
      }
      case 'subida': { const r = M.responderSubida(mundo, e, d); if (r.error) error = r.error; else avisar(r.texto); break; }
      case 'cesion': { const [de, quien] = d.split(':').map(Number); error = M.pedirCesion(mundo, e, de, quien); if (!error) { cerrarModal(); avisar('¡Cedido hasta final de temporada!'); } break; }
      case 'prestar': { const r = M.prestar(mundo, e, id); if (r.error) error = r.error; else { cerrarModal(); avisar(`Cedido al ${r.destino.nombre}. Cobras ${eur(r.cuota)}.`); } break; }
      case 'oferta': {
        const [quien, como] = d.split(':');
        const r = M.responderOferta(mundo, e, Number(quien), como);
        if (r.error) error = r.error; else avisar(r.texto);
        break;
      }
      case 'traspaso': case 'llegada': {
        const [quien, como] = d.split(':');
        const n = (e.cofre || []).length;
        const r = a === 'traspaso' ? M.responderTraspaso(mundo, e, Number(quien), como) : M.ficharTraspaso(mundo, e, Number(quien), como === 'si');
        if (r.error) error = r.error; else avisar(r.texto + alCofreSi(e, n));
        break;
      }
      case 'verReinicio': reinicioModal(); return;
      case 'aplicarReinicio': {
        const medias = [...document.querySelectorAll('#modal input.mediaReinicio')].map(x => [Number(x.dataset.b), x.value.trim()]);
        if (medias.some(([, v]) => v && !(Number(v) >= 1 && Number(v) <= 150))) { avisar('La media va de 1 a 150.'); return; }
        try { localStorage.setItem(ANTES, JSON.stringify(mundo)); } catch (x) { error = 'No hay sitio para guardar la copia de antes: no he tocado nada.'; break; }
        mundo = M.reiniciarTodo(mundo, Date.now() | 0);
        medias.filter(([, v]) => v).forEach(([quien, v]) => { const q = mundo.equipos[quien]; M.ponerMedia(mundo, q, v, true); M.empezarCon(q, q.formacion); });
        cerrarModal(); cerrarSesion(); avisar('Todo reiniciado. Cada cuenta tiene 4 sobres.'); arriba = true; break;
      }
      case 'deshacerReinicio': {
        const antes = M.migrar(JSON.parse(localStorage.getItem(ANTES)));
        if (!antes) { error = 'No se ha podido recuperar.'; break; }
        mundo = antes; localStorage.removeItem(ANTES); avisar('Todo vuelve a estar como antes.'); break;
      }
      case 'goleador': {
        const [de, quien] = d.split(':').map(Number), equipo = mundo.equipos[de];
        if (equipo === e) fichaModal(e, e.plantilla.find(x => x.id === quien));
        else if (equipo.humano) avisar(`Es de ${equipo.nombre}, otra cuenta tuya: no se le puede fichar.`);
        else { visto = quien; rivalModal(e, equipo); }
        return;
      }
      case 'clausula': { const [de, quien] = d.split(':').map(Number); const n = (e.cofre || []).length; error = M.pagarClausula(mundo, e, de, quien); if (!error) { cerrarModal(); avisar('¡Cláusula pagada!' + alCofreSi(e, n)); } break; }
      case 'leer': {
        const x = e.correo[id];
        x.leido = true;
        abrirModal(`<div class="panel"><h2>${esc(x.asunto)}</h2><div class="suave">De ${esc(x.de)}</div><p>${esc(x.texto)}</p>${boton('Cerrar', 'cerrar', '', 'ancho')}</div>`);
        break;
      }
      case 'fichar': { const n = (e.cofre || []).length; error = M.fichar(mundo, e, id); if (!error) avisar('¡Fichado!' + alCofreSi(e, n)); break; }
      case 'vender': error = M.vender(mundo, e, id); cerrarModal(); break;
      case 'borrar': M.borrarPerfil(mundo, d === '' ? yo : id); cerrarSesion(); arriba = true; break;
      case 'reiniciar': mundo = M.nuevoMundo(Date.now() | 0); cerrarSesion(); arriba = true; break;
      case 'liga20': M.empezarLiga20(mundo); avisar('¡Liga de 20 equipos!'); arriba = true; break;
      case 'jugar': ultima = M.jugarJornada(mundo); if (ultima) { pantalla = 'resultados'; arriba = true; } break;
      case 'ver': viendo = id; pantalla = 'partido'; arriba = true; break;
      case 'volver': pantalla = 'resultados'; arriba = true; break;
    }
    if (error) { avisar(error); return; }
    guardar();
    pintar();
    if (arriba) window.scrollTo(0, 0);
  });

  // El borrador se va guardando según se escribe.
  document.addEventListener('input', ev => {
    const campo = ev.target.dataset.e;
    if (campo && campo !== 'img' && borrador) borrador[campo] = campo === 'a' ? Number(ev.target.value) : ev.target.value;
  });
  document.addEventListener('change', ev => {
    if (ev.target.id === 'copia' && ev.target.files[0]) {
      const lector = new FileReader();
      lector.onload = () => {
        const r = window.Copia.leer(lector.result);
        if (r.error) avisar(r.error); else { porRestaurar = r; pintar(); }
      };
      lector.readAsText(ev.target.files[0]);
      return;
    }
    if (ev.target.id === 'escudo' && ev.target.files[0] && yo !== null) { leerEscudo(ev.target.files[0], mundo.equipos[yo]); return; }
    if (ev.target.id === 'ajImg' && ev.target.files[0]) { ponerImagen(Number(ev.target.dataset.d), ev.target.files[0]); return; }
    if (ev.target.id === 'ajUrl' && ev.target.value.trim()) { ponerImagen(Number(ev.target.dataset.d), ev.target.value); return; }
    if (ev.target.id === 'enlace' && ev.target.value.trim()) { leerEnlace(ev.target.value).then(url => { if (url && borrador) { borrador.img = url; pintar(); } }); return; }
    if (ev.target.id === 'fotosObjetos' && ev.target.files[0]) { ponerFotosObjetos(ev.target.files[0]); return; }
    if (ev.target.id === 'importar' && ev.target.files.length) { importar([...ev.target.files]); return; }
    if (ev.target.dataset.tipo && ev.target.files[0]) { ponerIconos([[ev.target.dataset.tipo, ev.target.files[0]]]); return; }
    if (ev.target.id === 'icoVarios' && ev.target.files.length) { iconosPorNombre([...ev.target.files]); return; }
    if (ev.target.dataset.e === 'img' && ev.target.files[0]) { leerDibujo(ev.target.files[0]); return; }
    const t = ev.target;
    if (t.id === 'especie') { ajustando = Number(t.value); pintar(); return; }
    if (t.id === 'busca') { busca = t.value.trim(); pintar(); return; }
    const e = yo === null ? null : mundo.equipos[yo];
    if (!e) return;
    if (t.id === 'tactica') e.tactica = t.value;
    else if (t.id === 'formacion') { M.cambiarFormacion(e, t.value); if (modal.style.display === 'block') previaModal(e); }
    else if (t.id === 'prisma') { const id = Number(t.dataset.b); if (M.usarPrisma(e, id, t.value)) return; fichaModal(e, e.plantilla.find(x => x.id === id)); }
    else if (t.id === 'capitan') e.capitan = Number(t.value);
    else if (t.id === 'stat') entrenoStat = t.value;
    else if (t.id === 'granRival') e.rival = Number(t.value);
    else if (t.id === 'statsClub') statsClub = Number(t.value);
    else if (t.id === 'comodin') {
      // Vale para la especie entera: todos los que tengas de ella, en cualquier cuenta.
      const b2 = e.plantilla.find(x => x.id === Number(t.dataset.b));
      ajustes[b2.especie] = Object.assign({}, ajustes[b2.especie], { comodin: t.checked });
      localStorage.setItem(AJUSTES, JSON.stringify(ajustes)); D.ajustes(ajustes);
      fichaModal(e, b2);
    }
    else if (t.id === 'tera') { const id = Number(t.dataset.b); if (t.value) M.darTera(e, id, t.value); else M.quitarTera(e); fichaModal(e, e.plantilla.find(x => x.id === id)); }
    else if (t.id === 'objeto') { const id = Number(t.dataset.b); M.equipar(e, id, t.value); fichaModal(e, e.plantilla.find(x => x.id === id)); }
    else return;
    guardar();
    pintar();
  });

  /* Botón Atrás de Android. Devuelve true si el juego lo ha usado. */
  window.atras = () => {
    if (modal.style.display === 'block') { cerrarModal(); return true; }
    if (pantalla === 'jugando') { G.menu(); return true; }
    if (pantalla === 'partido') pantalla = 'resultados';
    else if (yo === null && pantalla === 'editor') pantalla = 'inicio';
    else if (yo === null && pantalla !== 'resultados') return false;
    else if (yo !== null && pantalla !== 'inicio') pantalla = 'inicio';
    else cerrarSesion();
    pintar();
    return true;
  };

  A.estadio();
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(pintar);
})();

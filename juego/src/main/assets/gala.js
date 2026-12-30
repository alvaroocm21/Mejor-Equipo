/* Cómo se presentan las copas: escudos, sorteo, cruces, cuadro y campeón. */
(function (root) {
  'use strict';
  const C = root.Copas, A = root.Arte;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const COLORES = ['#d9283f', '#2f7fe0', '#2e9e58', '#8a46c9', '#ee7b1d', '#0f9aa8', '#c4357f', '#5b6472'];
  const color = e => e.humano ? e.color : COLORES[[...e.nombre].reduce((s, c) => s + c.charCodeAt(0), 0) % COLORES.length];
  const siglas = e => e.nombre.split(/\s+/).filter(p => p.length > 1).map(p => p[0]).join('').slice(0, 3).toUpperCase() || e.nombre.slice(0, 2).toUpperCase();
  /* Solo se admiten imágenes incrustadas (la copia de seguridad viene de un archivo). */
  const propio = e => /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(e.escudo || '');
  const escudo = (e, t) => propio(e) ? `<img alt="" class="escudo-propio" width="${t}" height="${t}" src="${e.escudo}">` : `<span class="escudo" style="background:${color(e)};width:${t}px;height:${Math.round(t * 1.1)}px;font-size:${Math.round(t * 0.34)}px">${esc(siglas(e))}</span>`;
  const dibujo = (b, t) => `<img alt="" width="${t}" height="${t}" src="${A.criatura(b)}">`;
  const estrellas = (e, n) => e.plantilla.slice().sort((a, b) => b.media - a.media).slice(0, n);

  const tarjeta = (M, e, mia, n) => `<div class="equipo-copa ${mia ? 'mia' : ''}">${escudo(e, 34)}<b>${esc(e.nombre)}</b><small>Media ${M.fuerza(e).media}</small>` +
    `<span class="figuras">${estrellas(e, n).map(b => `<span>${dibujo(b, 30)}<i>${b.media}</i></span>`).join('')}</span></div>`;

  /* Árbol del torneo: una columna por ronda, hasta la final. */
  const RONDAS = [['Dieciseisavos', 16], ['Play-off', 8], ['Octavos de final', 8], ['Cuartos de final', 4], ['Semifinal', 2], ['Final', 1]];
  function cuadro(m, c, yo) {
    const sig = C.siguiente(c), deLiga = sig && c.liga && c.ronda < c.liga.length;
    const primera = c.liga ? 'Play-off' : (c.partidos[0] || sig || {}).fase;
    const desde = Math.max(0, RONDAS.findIndex(r => r[0] === primera));
    const columnas = RONDAS.slice(desde).filter(([f]) => c.liga || f !== 'Play-off').map(([fase, huecos]) => {
      let cruces = c.partidos.filter(p => p.fase === fase);
      // La ronda que viene ya está sorteada: se ve quién juega contra quién.
      if (!cruces.length && sig && !deLiga && sig.fase === fase) cruces = sig.cruces.map(([local, visitante]) => ({ local, visitante }));
      let h = '';
      for (let k = 0; k < huecos; k++) {
        const p = cruces[k];
        const fila = lado => {
          if (!p) return '<div class="lado vacio">?</div>';
          const id = lado ? p.visitante : p.local, e = m.equipos[id];
          const pen = p.penaltis ? p.penaltis[lado] : null;
          const gana = p.goles && (p.goles[lado] > p.goles[1 - lado] || p.goles[0] === p.goles[1] && pen > p.penaltis[1 - lado]);
          return `<div class="lado ${gana ? 'gana' : p.goles ? 'pierde' : ''} ${id === yo ? 'mia' : ''}">${escudo(e, 16)}<span>${esc(e.nombre)}</span>` +
            `<b>${p.goles ? p.goles[lado] : ''}${pen !== null && pen !== undefined ? `<sup>${pen}</sup>` : ''}</b></div>`;
        };
        h += `<div class="llave">${fila(0)}${fila(1)}</div>`;
      }
      return `<div class="columna"><small>${fase}</small>${h}</div>`;
    }).join('');
    return `<div class="cuadro">${columnas}</div>` + (c.campeon !== null ? `<div class="coronado">🏆 ${esc(m.equipos[c.campeon].nombre)}</div>` : '');
  }

  const participa = (m, c, id) => c.partidos.some(p => p.local === id || p.visitante === id) ||
    !!(m.ronda && m.ronda.cruces.some((p, i) => p.includes(id) && C.compDe(m.ronda, i) === c.id));

  /* Los once mejores colocados en el campo. */
  const campo = (m, once, yo) => `<div class="once-ideal">${once.map(x => `<span class="${x.equipo === yo ? 'mia' : ''}" style="left:${x.x}%;top:${x.y}%">` +
    `${dibujo(x, 40)}<b>${esc(x.nombre)}</b><small>${x.puesto} · ${x.media}${x.goles ? ' · ' + x.goles + ' g' : ''}</small>${escudo(m.equipos[x.equipo], 13)}</span>`).join('')}</div>`;

  /* Gala del Balón de Oro: primero los nominados (por orden alfabético) y luego el ganador. */
  function balonDeOro(m, e) {
    const p = (m.premios || [])[0];
    if (!p || !p.nominados) return null;
    const ficha = (x, n) => {
      const club = m.equipos[x.equipo];
      return `<div class="nominado ${x.equipo === e.id ? 'mia' : ''}">${n ? `<b class="orden">${n}.</b>` : ''}${dibujo(x, 48)}<span><b>${esc(x.nombre)}</b>` +
        `<small>${esc(club.nombre)} · media ${x.media} · ${x.goles} goles</small></span></div>`;
    };
    const rotulo = `<span class="rotulo">Balón de Oro · temporada ${p.temporada}</span>`;
    if (!e.carteles.includes(`${p.temporada}-nominados`)) {
      return { clave: `${p.temporada}-nominados`, html: rotulo + '<h1>Los nominados</h1>' +
        p.nominados.slice().sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')).map(x => ficha(x)).join('') };
    }
    if (e.carteles.includes(`${p.temporada}-balon`)) {
      if (!p.once || e.carteles.includes(`${p.temporada}-once`)) return null;
      return { clave: `${p.temporada}-once`, html: `<span class="rotulo">Temporada ${p.temporada}</span><h1>Once ideal</h1>` + campo(m, p.once, e.id) };
    }
    const gana = p.nominados[0], mio = gana.equipo === e.id;
    return { clave: `${p.temporada}-balon`, html: rotulo + `<h1>${esc(gana.nombre)}</h1><div class="trofeo balon">${dibujo(gana, 110)}</div>` +
      `<p>${mio ? '¡El Balón de Oro es de tu equipo! El club se lleva €1,0M.' : 'Gana el Balón de Oro con ' + esc(m.equipos[gana.equipo].nombre) + '.'}</p>` +
      p.nominados.map((x, i) => ficha(x, i + 1)).join('') };
  }

  /* El cartel a pantalla completa que toca enseñar a esta cuenta, o null. */
  function pendiente(m, M, e) {
    e.carteles = e.carteles || [];
    const nuevo = clave => !e.carteles.includes(clave);
    const gala = balonDeOro(m, e);
    if (gala) return gala;
    for (const c of m.copas) {
      const clave = `${m.temporada}-${c.id}-campeon`;
      if (c.campeon === null || !nuevo(clave) || !participa(m, c, e.id)) continue;
      const g = m.equipos[c.campeon], mio = c.campeon === e.id;
      return { clave, html: `<span class="rotulo">${C.COPAS[c.id].nombre}</span><h1>${mio ? '¡CAMPEONES!' : 'Tenemos campeón'}</h1>` +
        `<div class="trofeo">${A.icono('liga', 96)}</div><div class="lluvia">${Array.from({ length: mio ? 40 : 12 }, (_, i) =>
          `<i style="left:${(i * 37) % 100}%;background:${COLORES[i % 8]};animation-delay:${(i % 13) / 5}s"></i>`).join('')}</div>` +
        `<div class="solo">${tarjeta(M, g, mio, 3)}</div>` + cuadro(m, c, e.id) +
        (c.once ? '<h2>Once ideal del torneo</h2>' + campo(m, c.once, e.id) : '') };
    }
    const r = m.ronda;
    if (!r) return null;
    const i = r.cruces.findIndex(p => p.includes(e.id)), cruce = r.cruces[i];
    if (!cruce) return null;
    const comp = C.compDe(r, i), fase = r.fases ? r.fases[comp] : r.fase, c = m.copas.find(x => x.id === comp);
    const clave = `${m.temporada}-${comp}-${fase}`, deLiga = !!(c.liga && c.ronda < c.liga.length);
    if (!nuevo(clave) || deLiga && c.ronda > 0) return null;       // en la fase de liga basta con el sorteo
    const vs = `<div class="sorteado grande">${tarjeta(M, m.equipos[cruce[0]], cruce[0] === e.id, 3)}<em>VS</em>${tarjeta(M, m.equipos[cruce[1]], cruce[1] === e.id, 3)}</div>`;
    let cuerpo;
    if (deLiga) {
      cuerpo = `<p>36 equipos y ${c.liga.length} partidos cada uno. Los 8 primeros van a octavos; del 9.º al 24.º, al play-off.</p><h2>Tus rivales</h2>` +
        c.liga.map((j, k) => { const p = j.find(x => x.includes(e.id)), otro = m.equipos[p[0] === e.id ? p[1] : p[0]]; return `<div>${k + 1}. ${escudo(otro, 16)} ${esc(otro.nombre)} (${p[0] === e.id ? 'en casa' : 'fuera'})</div>`; }).join('');
    } else cuerpo = `<p>Partido único: si hay empate, penaltis.</p>` + vs + cuadro(m, c, e.id);
    return { clave, html: `<span class="rotulo">${C.COPAS[comp].nombre}</span><h1>${fase}</h1>${cuerpo}` };
  }

  root.Gala = { pendiente, cuadro, escudo, campo };
})(this);

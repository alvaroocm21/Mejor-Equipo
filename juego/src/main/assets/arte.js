/* Todo el dibujo del juego: criaturas, iconos y el estadio, en pixel art generado aquí. */
(function () {
  'use strict';
  const lienzo = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
  const tono = (hex, k) => '#' + [1, 3, 5].map(i => {
    const v = parseInt(hex.slice(i, i + 2), 16);
    return Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k).toString(16).padStart(2, '0');
  }).join('');

  /* ---- tipos: la imagen que pone el usuario; si no, una chapa de color con sus tres primeras letras ---- */
  const ICONOS = 'faunagol.iconos';
  let iconos = null;
  const iconosTipo = () => { if (!iconos) { try { iconos = JSON.parse(localStorage.getItem(ICONOS)) || {}; } catch (e) { iconos = {}; } } return iconos; };
  function ponerIconos(nuevos) { localStorage.setItem(ICONOS, JSON.stringify(nuevos)); iconos = nuevos; }
  function tipo(t) {
    const x = window.Motor.TIPOS[t], img = iconosTipo()[t];
    return /^data:image\/[a-z]+;base64,[A-Za-z0-9+/=]+$/.test(img || '') ? `<img class="ico-tipo" alt="${x.nombre}" title="${x.nombre}" src="${img}">`
      : `<i class="ico-tipo" title="${x.nombre}" style="background:${x.color}">${x.nombre.slice(0, 3)}</i>`;
  }

  /* ---- criaturas de 32x32: seis cuerpos y muchos rasgos, fijos por especie ---- */
  const cache = {};
  const CONTRASTE = { fuego: '#ffd04a', hoja: '#f28fc0', agua: '#9be8ff', rayo: '#3b3b58', viento: '#ffffff', roca: '#6fbf73', hielo: '#ffffff', tierra: '#5a3d1e', metal: '#e8b923', veneno: '#7fe06a', insecto: '#e8603c', fuerza: '#ffd08a', mente: '#7fc7f0', espectro: '#c9f07f', sombra: '#d9283f', dragon: '#ffcb3d', luz: '#ffffff', sonido: '#3b8ee0' };
  function criatura(b, sombraSola) {
    const esp = window.Dex.especie(b.especie);
    if (b.imgMega) return b.imgMega;
    if (esp.img) return esp.img;
    if (esp.tux) return 'tux/' + esp.tux + '.png';
    const clave = esp.id + (b.variocolor ? 's' : '') + (sombraSola ? 'x' : '');
    if (cache[clave]) return cache[clave];
    const N = 32, R = Array.from({ length: N }, () => Array(N).fill(null));
    let s = (esp.rasgos + 1) * 7919;
    const al = n => { s = (s * 1103515245 + 12345) % 2147483648; return Math.floor(s / 65536) % n; };
    let base = window.Motor.TIPOS[esp.tipo].color;
    base = [base, tono(base, 0.18), tono(base, -0.18), base][al(4)];
    let extra = al(3) ? CONTRASTE[esp.tipo] : tono(base, 0.5);
    if (b.variocolor) [base, extra] = [extra === '#ffffff' ? '#b77cf0' : extra, base];
    const claro = tono(base, 0.55), sombra = tono(base, -0.28), T = '#1d1433';
    const pon = (x, y, c) => { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < N && y < N) R[y][x] = c; };
    const elipse = (cx, cy, rx, ry, c) => { for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) pon(x, y, c); };
    const par = f => { f(1); f(-1); };
    const tri = (cx, y0, y1, ancho, inclina, c) => {
      for (let y = y0; y <= y1; y++) { const k = (y - y0) / Math.max(1, y1 - y0), x = cx + inclina * (1 - k); for (let d = -Math.round(ancho * k); d <= Math.round(ancho * k); d++) pon(x + d, y, c); }
    };
    const etapa = esp.rareza === 3 ? 2 : esp.etapas === 1 ? 1 : esp.etapa;   // las crías son más cabezonas y pequeñas
    const g = [0.8, 0.93, 1.05][etapa];
    let cy = 15, rx = 10 * g, ry = 9 * g, ojoY = 14;

    // alas, colas y melenas van detrás del cuerpo
    if (etapa === 2 || (esp.forma === 1 && etapa)) par(k => { for (let i = 0; i < 4; i++) tri(15.5 + k * (10 + i), 8 + i * 4, 15 + i * 4, 3, k * 5, i % 2 ? extra : sombra); });
    if (esp.forma === 2) for (let i = 0; i < 12; i++) elipse(25 + Math.sin(i / 2) * 3, 28 - i, 2.5 - i * 0.12, 2.5 - i * 0.12, i % 3 ? base : extra);
    if (esp.rareza === 3) for (let a = 0; a < 12; a++) tri(15.5 + Math.cos(a / 12 * 6.28) * 12, 3 + Math.round(Math.sin(a / 12 * 6.28) * 11) + 8, 3 + Math.round(Math.sin(a / 12 * 6.28) * 11) + 13, 2, Math.cos(a / 12 * 6.28) * 3, extra);

    if (esp.forma === 0) { elipse(15.5, 28, 9 * g, 8 * g, base); }                                  // bípedo
    if (esp.forma === 1) { cy = 16; rx = 8 * g; ry = 8 * g; elipse(15.5, 27, 7 * g, 7 * g, base); }     // ave
    if (esp.forma === 2) { elipse(15.5, 27, 8 * g, 6 * g, base); elipse(15.5, 22, 5, 6, base); cy = 13; rx = 9 * g; ry = 7.5 * g; ojoY = 12; }   // serpiente
    if (esp.forma === 3) { elipse(15.5, 25, 12 * g, 7 * g, base); par(k => { elipse(15.5 + k * 8 * g, 29, 3, 3, base); }); cy = 14; }              // cuadrúpedo
    if (esp.forma === 4) { cy = 19; rx = 12 * g; ry = 11 * g; ojoY = 17; par(k => elipse(15.5 + k * 11 * g, 26, 3, 4, extra)); }                  // bola
    if (esp.forma === 5) { cy = 17; rx = 9 * g; ry = 10 * g; ojoY = 16; par(k => { elipse(15.5 + k * 11 * g, 20, 2.5, 5, base); }); elipse(15.5, 29, 6, 4, sombra); }  // gólem/pez

    const orejas = al(8), alto = cy - ry;
    if (orejas === 0) par(k => tri(15.5 + k * rx * 0.75, alto - 5, alto + 4, 4, k * 3, base));
    if (orejas === 1) par(k => { elipse(15.5 + k * 5, alto - 1, 2.6, 6 * g, base); elipse(15.5 + k * 5, alto - 1, 1, 4 * g, extra); });
    if (orejas === 2) par(k => { elipse(15.5 + k * rx * 0.85, alto + 2, 4.2, 4.2, base); elipse(15.5 + k * rx * 0.85, alto + 2, 2, 2, extra); });
    if (orejas === 3) tri(15.5, alto - 7, alto + 3, 3 + etapa, 0, extra);
    if (orejas === 4) par(k => tri(15.5 + k * 6, alto - 5, alto + 3, 2, k * (4 + etapa), '#f4e6c1'));
    if (orejas === 5) [-7, 0, 7].forEach((d, i) => tri(15.5 + d, alto - (i === 1 ? 6 : 3), alto + 3, 3, d / 4, extra));
    if (orejas === 6) par(k => { for (let i = 0; i < 6; i++) pon(15.5 + k * (3 + i), alto - i + 1, T); elipse(15.5 + k * 9, alto - 5, 2, 2, extra); });
    if (orejas === 7) { elipse(12, alto, 2, 4, extra); elipse(16, alto - 1, 2, 5, extra); elipse(20, alto, 2, 4, extra); }

    elipse(15.5, cy, rx, ry, base);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (R[y][x] === base && (x - 15.5) + (y - cy) * 1.3 > rx * 1.1) R[y][x] = sombra;
    elipse(15.5 - rx * 0.45, cy - ry * 0.55, 2, 1.2, tono(base, 0.3));
    if (esp.forma !== 4) elipse(15.5, 30, 5 * g, 5 * g, claro); else elipse(15.5, cy + 7, 7 * g, 4 * g, claro);

    const marca = al(6);
    if (marca === 1) par(k => elipse(15.5 + k * rx * 0.72, ojoY + 4, 1.6, 1.2, '#f07a90'));
    if (marca === 2) tri(15.5, alto + 2, alto + 5, 2, 0, extra);
    if (marca === 3) [-5, 0, 5].forEach(d => { pon(15 + d, alto + 2, sombra); pon(16 + d, alto + 2, sombra); pon(15 + d, alto + 3, sombra); });
    if (marca === 4) par(k => { elipse(15.5 + k * 4.5, ojoY, 4, 4.5, claro); });
    if (marca === 5) par(k => [0, 2].forEach(d => { pon(15.5 + k * (rx - 1), ojoY + 3 + d, T); pon(15.5 + k * (rx - 2), ojoY + 3 + d, T); }));

    const morro = al(4), bocaY = ojoY + 6;
    if (morro === 0) elipse(15.5, bocaY - 1, 6 * g, 3.4 * g, claro);
    if (morro === 1) { tri(15.5, bocaY - 4, bocaY + 1, 4, 0, '#f2a93b'); for (let x = 12; x < 20; x++) pon(x, bocaY - 1, '#a96a1c'); }

    const ojos = al(5), sep = 4 + al(2);
    par(k => {
      const x = Math.round(15.5 + k * sep - 0.5 * k), y = ojoY;
      if (ojos === 0 || (ojos === 4 && !etapa)) { elipse(x, y, 2.2, 2.8, '#fff'); [[0, 0], [0, 1], [-k, 0], [-k, 1]].forEach(([d, e]) => pon(x + d, y + e, T)); pon(x - k, y, '#fff'); }
      else if (ojos === 1) { elipse(x, y, 1.6, 2.4, T); pon(x, y - 1, '#fff'); }
      else if (ojos === 2) { elipse(x, y + 0.5, 2.4, 1.9, '#fff'); pon(x, y, T); pon(x, y + 1, T); [-2, -1, 0, 1, 2].forEach(d => pon(x + d, y - 2 + (d * k < 0 ? 0 : -1), T)); }
      else if (ojos === 3) { [-1, 0, 1].forEach(d => pon(x + d, y + Math.abs(d), T)); }
      else { elipse(x, y, 2.4, 2, '#ffe25a'); pon(x, y - 1, T); pon(x, y, T); pon(x, y + 1, T); [-2, -1, 0, 1, 2].forEach(d => pon(x + d, y - 3 + (d * k < 0 ? 0 : -1), T)); }
    });
    if (morro !== 1) {
      const boca = al(4);
      if (morro === 0) { pon(15, bocaY - 3, T); pon(16, bocaY - 3, T); }
      if (boca === 3) elipse(15.5, bocaY, 2, 1.6, T);
      else [[13, -1], [14, 0], [15, 0], [16, 0], [17, 0], [18, -1]].forEach(([x, d]) => pon(x, bocaY + (boca === 1 ? 0 : d), T));
      if (boca === 2 || (etapa === 2 && boca !== 3)) { pon(14, bocaY + 1, '#fff'); pon(17, bocaY + 1, '#fff'); }
    }

    const c = lienzo(N, N), ctx = c.getContext('2d');
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      let color = R[y][x];
      if (!color && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => (R[y + dy] || [])[x + dx])) color = '#2a1c3f';
      if (color) { ctx.fillStyle = sombraSola ? '#4a3d66' : color; ctx.fillRect(x, y, 1, 1); }
    }
    return (cache[clave] = c.toDataURL());
  }

  /* ---- iconos ---- */
  const COL = { n: '#2a1c3f', w: '#fff8e7', r: '#e0455a', y: '#ffd04a', g: '#55c75a', b: '#4aa3f0', m: '#b06a3c', p: '#ff8fc0', s: '#9aa0b8' };
  const DIBUJOS = {
    inicio: ['.....nn.....', '....nrrn....', '...nrrrrn...', '..nrrrrrrn..', '.nrrrrrrrrn.', 'nnnnnnnnnnnn', '.nwwwwwwwwn.', '.nwbbwwmmwn.', '.nwbbwwmmwn.', '.nwwwwwmmwn.', '.nnnnnnnnnn.'],
    formacion: ['nnnnnnnnnnnn', 'ngggwwwwgggn', 'ngrgggggggrn', 'nggggwwggggn', 'nwwwwwwwwwwn', 'nggggwwggggn', 'ngbgggggggbn', 'ngggwwwwgggn', 'nggggggggggn', 'nnnnnnnnnnnn'],
    plantilla: ['....nnnn....', '.nnnnyynnnn.', '.nmmmmmmmmn.', '.nwwwwwwwwn.', '.nwrwssswwn.', '.nwwwwwwwwn.', '.nwbwssswwn.', '.nwwwwwwwwn.', '.nwgwssswwn.', '.nwwwwwwwwn.', '.nnnnnnnnnn.'],
    entreno: ['............', '.nn......nn.', 'nrrn....nrrn', 'nrrn....nrrn', 'nrrnnnnnnrrn', 'nrrssssssrrn', 'nrrnnnnnnrrn', 'nrrn....nrrn', 'nrrn....nrrn', '.nn......nn.'],
    partido: ['....nnnn....', '..nnwwwwnn..', '.nwwwnnwwwn.', '.nwwnnnnwwn.', 'nnwwwnnwwwnn', 'nnnwwwwwwnnn', 'nnwwwwwwwwnn', '.nwwnwwnwwn.', '.nwnnnnnnwn.', '..nnwnnwnn..', '....nnnn....'],
    liga: ['.nnnnnnnnnn.', 'nnyyyyyyyynn', 'n.nyyyyyyn.n', 'n.nywyyyyn.n', '.nnyyyyyynn.', '...nyyyyn...', '....nyyn....', '....nyyn....', '...nmmmmn...', '..nmmmmmmn..', '..nnnnnnnn..'],
    mercado: ['.nnnnnnnnnn.', 'nrrwwrrwwrrn', 'nrrwwrrwwrrn', 'nnnnnnnnnnnn', '.nwwwwwwwwn.', '.nwbbwwmmwn.', '.nwbbwwmmwn.', '.nwwwwwmmwn.', '.nwwwwwmmwn.', '.nnnnnnnnnn.'],
    moneda: ['...nnnnnn...', '..nyyyyyyn..', '.nyymmmmyyn.', 'nyymyyyyyyyn', 'nyymmmmyyyyn', 'nyymmmmyyyyn', 'nyymyyyyyyyn', '.nyymmmmyyn.', '..nyyyyyyn..', '...nnnnnn...'],
    sobre: ['..nnnnnnnn..', '..nrrrrrrn..', '..nwwwwwwn..', '..nrrrrrrn..', '..nrrwwrrn..', '..nrwyywrn..', '..nrrwwrrn..', '..nrrrrrrn..', '..nwwwwwwn..', '..nnnnnnnn..'],
    calendario: ['..n......n..', '.nnnnnnnnnn.', '.nrrrrrrrrn.', '.nrrrrrrrrn.', '.nwwwwwwwwn.', '.nwnwnwnwwn.', '.nwwwwwwwwn.', '.nwnwnwrrwn.', '.nwwwwwrrwn.', '.nnnnnnnnnn.'],
    tienda: ['....nnnn....', '....nssn....', '.....nn.....', '....nwwn....', '...nwwwwn...', '..nwppppwn..', '.nppppppppn.', '.npwppppppn.', '.nppppppppn.', '..nnnnnnnn..'],
    estadio: ['.n........n.', 'nyn......nyn', '.n.nnnnnn.n.', '.nnssssssnn.', 'nssggggggssn', 'nsgggwwgggsn', 'nssggggggssn', '.nnssssssnn.', '...nnnnnn...'],
    finanzas: ['.........nn.', '........nggn', '....nn..nggn', '...nyynnnggn', '...nyynnnggn', '.nnnyynnnggn', 'nrrnyynnnggn', 'nrrnyynnnggn', 'nnnnnnnnnnnn'],
    redes: ['..nnnnnnnn..', '.nbbbbbbbbn.', 'nbbbbbbbbbbn', 'nbwwbwwbwwbn', 'nbwwbwwbwwbn', 'nbbbbbbbbbbn', '.nbbbbbbbbn.', '..nbbnnnnn..', '..nbn.......', '..nn........'],
    correo: ['............', 'nnnnnnnnnnnn', 'nmwwwwwwwwmn', 'nwmwwwwwwmwn', 'nwwmwrrwmwwn', 'nwwwmrrmwwwn', 'nwwwwmmwwwwn', 'nwwwwwwwwwwn', 'nnnnnnnnnnnn'],
    album: ['.nnnnnnnnnn.', '.nrrrrrrrrn.', '.nrbbnrrrrn.', '.nrbbnrggrn.', '.nrnnrrrrrn.', '.nrrrrrrrrn.', '.nrwwwwwwrn.', '.nrwwwwwwrn.', '.nrrrrrrrrn.', '.nnnnnnnnnn.'],
    cantera: ['.....nn.....', '....nggn....', '.nnnnggnnnn.', 'nggggnngggn.', '.ngggnnggggn', '..nnnggnnnn.', '.....nn.....', '...nnnnnn...', '..nmmmmmmn..', '...nnnnnn...'],
    mascota: ['.....nn.....', '.....ny.....', '...nnnnnn...', '..nbbbbbbn..', '.nbwwbbwwbn.', 'nnbwnbbwnbnn', 'nsbbbbbbbbsn', 'nnbbnnnnbbnn', '.nbbbwwbbbn.', '..nnbbbbnn..', '....nnnn....']
  };
  function icono(nombre, lado) {
    const d = DIBUJOS[nombre];
    let r = '';
    d.forEach((fila, y) => [...fila].forEach((l, x) => { if (l !== '.') r += `<rect x="${x}" y="${y}" width="1.02" height="1.02" fill="${COL[l]}"/>`; }));
    return `<svg class="pix" width="${lado || 32}" height="${lado || 32}" viewBox="0 0 12 ${d.length}" shape-rendering="crispEdges">${r}</svg>`;
  }

  /* ---- estadio de noche ---- */
  function estadio() {
    const W = 200, H = Math.max(300, Math.round(W * window.innerHeight / Math.max(1, window.innerWidth)));
    const c = lienzo(W, H), g = c.getContext('2d');
    let s = 5;
    const al = n => { s = (s * 16807) % 2147483647; return s % n; };
    const caja = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
    const suelo = Math.round(H * 0.7), grada = Math.round(H * 0.45);
    ['#1a1440', '#231c52', '#2e2964', '#3d3a76', '#535288'].forEach((col, i) => caja(0, i * grada / 5, W, grada / 5 + 1, col));
    for (let i = 0; i < 70; i++) caja(al(W), al(grada - 20), 1, 1, al(3) ? '#8d87c4' : '#fff');
    for (let y = -9; y <= 9; y++) { const a = Math.round(Math.sqrt(81 - y * y)); caja(160 - a, 40 + y, a * 2, 1, '#f1e9c9'); }
    [[20, 34], [78, 62], [140, 22]].forEach(([x, y]) => { caja(x, y, 30, 5, '#39356f'); caja(x + 6, y - 3, 16, 3, '#39356f'); });
    [24, 176].forEach(x => { caja(x, grada - 45, 2, 45, '#232048'); caja(x - 8, grada - 50, 18, 8, '#232048'); for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) caja(x - 6 + i * 4, grada - 48 + j * 3, 2, 2, '#fff6b8'); });
    caja(0, grada, W, suelo - grada, '#2b2552');
    for (let y = grada + 3; y < suelo - 6; y += 4) for (let x = (y % 8) / 4; x < W; x += 4)
      if (al(5)) caja(x, y, 2, 2, ['#d9556a', '#4a90d9', '#e2b443', '#5cae63', '#cfc8dd', '#7d5fc4'][al(6)]);
    for (let x = 0; x < W; x += 20) caja(x, suelo - 5, 20, 5, ['#d9505a', '#3f8fe0', '#e0dbd2', '#4aa84e', '#7a5ce0', '#e0ab3a'][(x / 20) % 6]);
    for (let y = suelo, i = 0; y < H; y += 9, i++) caja(0, y, W, 9, i % 2 ? '#2e7a45' : '#276b3d');
    caja(0, suelo + 6, W, 1, '#a9d3b0');
    document.body.style.backgroundImage = `url(${c.toDataURL()})`;
  }

  window.Arte = { tipo, iconosTipo, ponerIconos, criatura, icono, estadio, tono };
})();

/* Todo el dibujo del juego: criaturas, iconos y el estadio, en pixel art generado aquí. */
(function () {
  'use strict';
  const lienzo = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
  const tono = (hex, k) => '#' + [1, 3, 5].map(i => {
    const v = parseInt(hex.slice(i, i + 2), 16);
    return Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k).toString(16).padStart(2, '0');
  }).join('');

  /* ---- criaturas de 32x32 ---- */
  const cache = {};
  function criatura(b) {
    const clave = b.tipo + b.aspecto;
    if (cache[clave]) return cache[clave];
    const N = 32, rejilla = Array.from({ length: N }, () => Array(N).fill(null));
    let s = b.aspecto * 7919 + 13;
    const al = n => { s = (s * 1103515245 + 12345) % 2147483648; return Math.floor(s / 65536) % n; };
    const base = window.Motor.TIPOS[b.tipo].color;
    const claro = tono(base, 0.55), sombra = tono(base, -0.25);
    const pon = (x, y, c) => { if (x >= 0 && y >= 0 && x < N && y < N) rejilla[y][x] = c; };
    const elipse = (cx, cy, rx, ry, c) => {
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++)
        if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) pon(x, y, c);
    };
    const par = f => { f(1); f(-1); };               // dibuja a los dos lados
    const tri = (cx, y0, y1, ancho, inclina, c) => {
      for (let y = y0; y <= y1; y++) {
        const k = (y - y0) / Math.max(1, y1 - y0), x = cx + inclina * (1 - k);
        for (let d = -Math.round(ancho * k); d <= Math.round(ancho * k); d++) pon(Math.round(x) + d, y, c);
      }
    };

    const orejas = al(6), cabeza = al(3), cuerpoAncho = 9 + al(4);
    const rx = [10, 11, 9][cabeza], ry = [9, 8, 10][cabeza], cy = 15;
    elipse(15.5, 29, cuerpoAncho, 8, base);
    if (orejas === 0) par(k => tri(15.5 + k * 8, 1, 10, 4, k * 3, base));
    if (orejas === 1) par(k => { elipse(15.5 + k * 6, 6, 2.6, 7, base); elipse(15.5 + k * 6, 6, 1, 5, claro); });
    if (orejas === 2) par(k => { elipse(15.5 + k * 9, 8, 4.5, 4.5, base); elipse(15.5 + k * 9, 8, 2, 2, claro); });
    if (orejas === 3) { tri(15.5, 0, 9, 4, 0, claro); par(k => tri(15.5 + k * 9, 6, 12, 3, k * 2, base)); }
    if (orejas === 4) par(k => tri(15.5 + k * 7, 1, 9, 2, k * 5, '#f4e6c1'));
    if (orejas === 5) [-7, 0, 7].forEach((d, i) => tri(15.5 + d, i === 1 ? 0 : 3, 10, 3, d / 4, sombra));
    elipse(15.5, cy, rx, ry, base);
    // sombra abajo a la derecha y brillo arriba a la izquierda
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++)
      if (rejilla[y][x] === base && ((x - 15.5) + (y - cy) * 1.3 > 11)) rejilla[y][x] = sombra;
    elipse(10.5, 9.5, 2, 1.2, tono(base, 0.3));
    elipse(15.5, 30, cuerpoAncho - 5, 6, claro);

    const morro = al(3);
    if (morro === 0) elipse(15.5, 19.5, 6, 3.6, claro);
    if (morro === 1) { elipse(15.5, 19, 4, 3, '#f2a93b'); for (let x = 12; x < 20; x++) pon(x, 19, '#a96a1c'); }
    const marca = al(4);
    if (marca === 1) par(k => elipse(15.5 + k * 7.5, 18, 1.6, 1.2, tono('#e8556d', 0.15)));
    if (marca === 2) tri(15.5, 7, 10, 2, 0, claro);
    if (marca === 3) [-5, 0, 5].forEach(d => { pon(15 + d, 7, sombra); pon(16 + d, 7, sombra); pon(15 + d, 8, sombra); });

    const ojos = al(3), sep = 4 + al(2);
    par(k => {
      const x = Math.round(15.5 + k * sep - 0.5 * k);
      if (ojos === 0) { elipse(x, 14, 2.2, 2.8, '#fff'); [[0, 14], [0, 15], [-k, 14], [-k, 15]].forEach(([d, y]) => pon(x + d, y, '#1d1433')); pon(x, 13, '#1d1433'); pon(x - k, 14, '#fff'); }
      if (ojos === 1) { elipse(x, 14, 1.6, 2.4, '#1d1433'); pon(x, 13, '#fff'); }
      if (ojos === 2) { elipse(x, 14.5, 2.4, 1.9, '#fff'); pon(x, 14, '#1d1433'); pon(x, 15, '#1d1433'); [-2, -1, 0, 1, 2].forEach(d => pon(x + d, 12 + (d * k < 0 ? 0 : -1), '#1d1433')); }
    });
    if (morro !== 1) {
      const boca = al(3);
      if (morro === 0) { pon(15, 18, '#1d1433'); pon(16, 18, '#1d1433'); }
      [[13, 20], [14, 21], [15, 21], [16, 21], [17, 21], [18, 20]].forEach(([x, y]) => pon(x, boca === 1 ? 21 : y, '#1d1433'));
      if (boca === 2) { pon(14, 22, '#fff'); pon(17, 22, '#fff'); }
    }

    const c = lienzo(N, N), g = c.getContext('2d');
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      let color = rejilla[y][x];
      if (!color && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => (rejilla[y + dy] || [])[x + dx])) color = '#2a1c3f';
      if (color) { g.fillStyle = color; g.fillRect(x, y, 1, 1); }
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

  window.Arte = { criatura, icono, estadio, tono };
})();

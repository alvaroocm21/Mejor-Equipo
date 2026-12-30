/* Lee una tabla de criaturas (CSV) y la mezcla con las criaturas y ajustes que ya hay. */
(function (root) {
  'use strict';
  const llano = t => String(t || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const COLUMNAS = { nombre: 'nombre', tipo: 'tipo', puesto: 'puesto', posicion: 'puesto', minima: 'min', min: 'min', maxima: 'max', max: 'max',
    precio: 'precio', evoluciona_a: 'a', 'evoluciona a': 'a', evolucion: 'a', imagen: 'imagen', mega: 'mega', mega_tipo: 'mtipo', 'mega tipo': 'mtipo', mega_imagen: 'mimagen', 'mega imagen': 'mimagen', mega_valor: 'mvalor', 'mega valor': 'mvalor' };
  const PUESTOS = { por: 'POR', portero: 'POR', def: 'DEF', defensa: 'DEF', med: 'MED', mediocentro: 'MED', del: 'DEL', delantero: 'DEL' };
  const PUESTO = ['POR', 'DEF', 'MED', 'DEL'];       // se reparte al azar: todos valen para todo
  const clave = archivo => llano(String(archivo).replace(/\.[a-z0-9]+$/i, ''));

  /* Separa en celdas; vale «;» o «,», con comillas opcionales. */
  function celdas(texto) {
    texto = String(texto).replace(/^\ufeff/, '');
    const primera = texto.split(/\r?\n/)[0], sep = primera.includes(';') ? ';' : primera.includes('\t') ? '\t' : ',';
    const filas = [[]];
    let celda = '', dentro = false;
    for (let i = 0; i < texto.length; i++) {
      const c = texto[i];
      if (dentro) { if (c !== '"') celda += c; else if (texto[i + 1] === '"') { celda += '"'; i++; } else dentro = false; }
      else if (c === '"' && !celda.trim()) { dentro = true; celda = ''; }
      else if (c === sep) { filas[filas.length - 1].push(celda); celda = ''; }
      else if (c === '\n') { filas[filas.length - 1].push(celda); filas.push([]); celda = ''; }
      else if (c !== '\r') celda += c;
    }
    filas[filas.length - 1].push(celda);
    return filas.map(f => f.map(x => x.trim()));
  }

  function leer(texto, tipos) {
    const filas = celdas(texto), errores = [], res = [];
    const cabecera = filas[0].map(x => COLUMNAS[llano(x)]);
    if (!cabecera.includes('nombre')) return { filas: [], errores: ['La primera línea tiene que ser la cabecera, con «nombre» entre las columnas.'] };
    const porNombre = new Map(Object.entries(tipos).map(([k, t]) => [llano(t.nombre), k]));
    filas.slice(1).forEach((f, i) => {
      if (f.every(x => !x)) return;
      const x = {}, mal = t => errores.push(`Línea ${i + 2}: ${t}`);
      cabecera.forEach((c, j) => { if (c && f[j]) x[c] = f[j]; });
      if (!x.nombre) return mal('falta el nombre.');
      x.nombre = x.nombre.slice(0, 16);
      const dos = texto => {                       // «Planta/Veneno» → dos tipos
        const t = texto.split('/').map(n => porNombre.get(llano(n)));
        return t.some(k => !k) || t.length > 2 ? null : [t[0], t[1] && t[1] !== t[0] ? t[1] : ''];
      };
      if (x.tipo) {
        const t = dos(x.tipo);
        if (!t) return mal(`el tipo «${x.tipo}» no existe.`);
        [x.tipo, x.tipo2] = t;
      }
      if (x.mega || x.mtipo || x.mimagen || x.mvalor) {        // varias megas en la misma fila: separadas por comas
        const partes = c => String(x[c] || '').split(',').map(v => v.trim());
        const nombres = partes('mega'), suTipo = partes('mtipo'), dibujos = partes('mimagen'), valores = partes('mvalor');
        x.megas = [];
        for (let k = 0; k < Math.max(nombres.length, suTipo.length, dibujos.length, valores.length); k++) {
          const t = suTipo[k] ? dos(suTipo[k]) : ['', ''];
          if (!t) return mal(`el tipo «${suTipo[k]}» no existe.`);
          const valor = Math.round(Number(valores[k] || 0));
          if (!(valor >= 0 && valor <= 150)) return mal(`el valor de la mega «${valores[k]}» no vale (de 1 a 150).`);
          x.megas.push({ valor, nombre: nombres[k] || '', tipo: t[0], tipo2: t[1], imagen: dibujos[k] || '' });
        }
      }
      if (x.puesto) { const p = PUESTOS[llano(x.puesto)]; if (!p) return mal(`la posición «${x.puesto}» no existe (POR, DEF, MED o DEL).`); x.puesto = p; }
      if (x.min || x.max) {
        const min = Math.round(Number(x.min || x.max)), max = Math.round(Number(x.max || x.min));
        if (!(min >= 0 && max <= 150 && min <= max)) return mal('el rango va de 1 a 150, y la mínima no puede pasar a la máxima.');
        x.min = Math.max(1, min); x.max = Math.max(1, max);
      }
      if (x.precio !== undefined) {
        const n = Number(String(x.precio).replace(/[€\s.]/g, ''));
        if (!(n >= 0)) return mal(`el precio «${x.precio}» no es un número.`);
        x.precio = n;
      }
      res.push(x);
    });
    return { filas: res, errores };
  }

  /* Devuelve copias nuevas de «propias» y «ajustes». «imagenes» va de nombre de archivo (sin extensión) a dibujo. */
  function aplicar(filas, propias, ajustes, especies, imagenes) {
    propias = propias.map(p => Object.assign({}, p));
    ajustes = JSON.parse(JSON.stringify(ajustes));
    const avisos = [], tocadas = new Set(), usadas = new Set();
    let nuevas = 0;
    const propia = n => propias.find(p => !p.oculta && llano(p.nombre) === llano(n));
    const id = n => { const p = propia(n) || especies.find(e => !e.propia && !e.oculta && llano(e.nombre) === llano(n)); return p ? p.id : 0; };
    const dibujo = (x, nombre) => {
      if (/^http/i.test(x.imagen || '')) {
        if (/^https:\/\/[^"'<>\s\\]+$/i.test(x.imagen)) return x.imagen;
        avisos.push(`${nombre}: el enlace tiene que empezar por https:// y no llevar espacios.`);
        return undefined;
      }
      const k = clave(x.imagen || nombre), img = imagenes[k];
      if (img) usadas.add(k); else if (x.imagen) avisos.push(`${nombre}: no has elegido la imagen «${x.imagen}».`);
      return img;
    };
    filas.forEach(x => {
      let p = propia(x.nombre);
      const deSerie = !p && id(x.nombre);
      if (!p && !deSerie) {
        if (!x.tipo) { avisos.push(`${x.nombre}: es nueva y le falta el tipo.`); return; }
        const min = x.min || 65, max = x.max || 75;
        p = { id: propias.reduce((n, q) => Math.max(n, q.id), 10000) + 1, nombre: x.nombre, tipo: x.tipo, tipo2: x.tipo2, puesto: x.puesto || PUESTO[Math.floor(Math.random() * 4)], base: Math.round((min + max) / 2), a: 0, img: '' };
        propias.push(p);
        x = Object.assign({ min, max }, x);
        nuevas++;
      }
      const n = p ? p.id : deSerie, a = Object.assign({}, ajustes[n]);
      if (p) {
        if (x.tipo) { p.tipo = x.tipo; p.tipo2 = x.tipo2; a.tipo = null; a.tipo2 = null; }
        if (x.puesto) p.puesto = x.puesto;
        if (x.min) p.base = Math.round((x.min + x.max) / 2);
        const img = dibujo(x, x.nombre);
        if (img) { p.img = img; delete a.img; }
      } else {
        if (x.tipo) { a.tipo = x.tipo; a.tipo2 = x.tipo2 || null; }
        const img = dibujo(x, x.nombre);
        if (img) a.img = img;
      }
      if (x.megas) {
        const antes = a.mega ? [a.mega].concat(a.mega.otras || []) : [];
        const formas = x.megas.map((m, k) => {
          const previa = antes[k] || {}, nombre = (m.nombre || previa.nombre || 'Mega ' + x.nombre).slice(0, 30);
          const img = m.imagen ? dibujo({ imagen: m.imagen }, nombre) : imagenes[clave(nombre)];
          if (imagenes[clave(nombre)]) usadas.add(clave(nombre));
          return { nombre, valor: m.valor || previa.valor || 0, tipo: m.tipo || previa.tipo || '', tipo2: m.tipo ? m.tipo2 : previa.tipo2 || '', img: img || previa.img || '' };
        });
        a.mega = Object.assign(formas[0], formas.length > 1 ? { otras: formas.slice(1) } : {});
      }
      if (x.min) { a.min = x.min; a.max = x.max; }
      if (x.precio !== undefined) a.precio = x.precio;
      if (Object.keys(a).length) ajustes[n] = a;
      tocadas.add(n);
    });
    // Evoluciones, cuando ya existen todas. «Vaporeon,Jolteon»: evoluciona a una de ellas al azar.
    filas.filter(x => x.a).forEach(x => {
      const n = id(x.nombre);
      if (!n) return;
      const destinos = [...new Set(String(x.a).split(/[,|]/).map(v => id(v.trim().slice(0, 16))).filter(v => v && v !== n))];
      const a = Object.assign({}, ajustes[n]);
      delete a.a; delete a.ramas;
      if (destinos.length) {
        a.a = destinos[0];
        if (destinos.length > 1) a.ramas = destinos;
        destinos.forEach(v => { if (ajustes[v]) delete ajustes[v].de; });
        tocadas.add(n);
      }
      if (Object.keys(a).length) ajustes[n] = a; else delete ajustes[n];
    });
    // Imágenes sueltas cuyo nombre coincide con una criatura tuya.
    Object.keys(imagenes).filter(k => !usadas.has(k)).forEach(k => {
      const p = propias.find(q => !q.oculta && llano(q.nombre) === k);
      if (p) { p.img = imagenes[k]; tocadas.add(p.id); } else avisos.push(`La imagen «${k}» no coincide con ninguna criatura.`);
    });
    return { propias, ajustes, avisos, nuevas, tocadas: [...tocadas] };
  }

  /* La primera hoja de un .xlsx (un zip con XML), como filas de celdas. */
  async function hoja(bytes) {
    const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), texto = new TextDecoder();
    let fin = bytes.length - 22;
    while (fin >= 0 && v.getUint32(fin, true) !== 0x06054b50) fin--;
    if (fin < 0) throw new Error('No es un zip');
    const archivos = {};
    for (let p = v.getUint32(fin + 16, true), n = v.getUint16(fin + 10, true); n > 0; n--) {
      const metodo = v.getUint16(p + 10, true), tam = v.getUint32(p + 20, true), largo = v.getUint16(p + 28, true), local = v.getUint32(p + 42, true);
      const nombre = texto.decode(bytes.subarray(p + 46, p + 46 + largo));
      const de = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true);
      archivos[nombre] = { metodo, datos: bytes.subarray(de, de + tam) };
      p += 46 + largo + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
    }
    const abrir = async nombre => {
      const a = archivos[nombre];
      if (!a) return '';
      if (!a.metodo) return texto.decode(a.datos);
      return new Response(new Blob([a.datos]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
    };
    const llano = s => s.replace(/&(lt|gt|quot|apos|amp|#(\d+));/g, (t, x, n) => n ? String.fromCharCode(Number(n)) : { lt: '<', gt: '>', quot: '"', apos: "'", amp: '&' }[x]);
    const textos = x => llano((x.match(/<t(?:\s[^>]*)?>[^<]*<\/t>/g) || []).map(t => t.replace(/<[^>]*>/g, '')).join(''));
    const comunes = ((await abrir('xl/sharedStrings.xml')).match(/<si>[\s\S]*?<\/si>/g) || []).map(textos);
    const xml = await abrir(Object.keys(archivos).filter(n => /^xl\/worksheets\/[^/]+\.xml$/.test(n)).sort()[0]);
    if (!xml) throw new Error('Sin hojas');
    return (xml.match(/<row[\s>][\s\S]*?<\/row>/g) || []).map(fila => {
      const celdasFila = [];
      (fila.match(/<c\s[^>]*?(\/>|>[\s\S]*?<\/c>)/g) || []).forEach(c => {
        const col = /\sr="([A-Z]+)/.exec(c), valor = /<v>([^<]*)<\/v>/.exec(c);
        const i = col ? [...col[1]].reduce((s, l) => s * 26 + l.charCodeAt(0) - 64, 0) - 1 : celdasFila.length;
        celdasFila[i] = /t="s"/.test(c) ? comunes[Number(valor && valor[1])] || '' : /t="inlineStr"/.test(c) ? textos(c) : llano(valor ? valor[1] : '');
      });
      return Array.from(celdasFila, x => x || '');
    });
  }

  /* De las filas, qué enlace le toca a cada objeto. «lista» son pares [clave, nombre]. */
  function objetos(filas, lista) {
    const porNombre = new Map(lista.map(([k, n]) => [clave(n), k]));
    const cabecera = (filas[0] || []).map(x => clave(x));
    const iN = Math.max(0, cabecera.indexOf(clave('nombre'))), iE = cabecera.indexOf(clave('enlace'));
    const pares = [], desconocidos = [];
    let sinEnlace = 0;
    filas.slice(1).forEach(f => {
      const nombre = String(f[iN] || '').trim(), url = String(f[iE < 0 ? f.length - 1 : iE] || '').trim();
      if (!nombre) return;
      const k = porNombre.get(clave(nombre));
      if (!k) desconocidos.push(nombre); else if (!url) sinEnlace++; else pares.push([k, url]);
    });
    return { pares, sinEnlace, desconocidos };
  }

  const api = { celdas, leer, aplicar, clave, hoja, objetos };
  if (typeof module !== 'undefined') module.exports = api; else root.Importar = api;
})(this);

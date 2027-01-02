/* Reglas de FaunaGol. Sin nada de pantalla, para poder probarlas con Node. */
(function (root) {
  'use strict';
  const C = typeof module !== 'undefined' ? require('./copas.js') : root.Copas;
  const H = typeof module !== 'undefined' ? require('./historias.js') : root.Historias;
  const D = typeof module !== 'undefined' ? require('./dex.js') : root.Dex;

  /* Los 18 tipos clásicos: muy eficaz (gana), poco eficaz (poco) y sin efecto (nulo). Las claves internas son de versiones anteriores. */
  const TIPOS = {
    sonido: { nombre: 'Normal', color: '#a8a77a', gana: [], poco: ['roca', 'metal'], nulo: ['espectro'] },
    fuego: { nombre: 'Fuego', color: '#ee8130', gana: ['hoja', 'hielo', 'insecto', 'metal'], poco: ['fuego', 'agua', 'roca', 'dragon'], nulo: [] },
    agua: { nombre: 'Agua', color: '#6390f0', gana: ['fuego', 'tierra', 'roca'], poco: ['agua', 'hoja', 'dragon'], nulo: [] },
    hoja: { nombre: 'Planta', color: '#7ac74c', gana: ['agua', 'tierra', 'roca'], poco: ['fuego', 'hoja', 'veneno', 'viento', 'insecto', 'dragon', 'metal'], nulo: [] },
    rayo: { nombre: 'Eléctrico', color: '#f2c81e', gana: ['agua', 'viento'], poco: ['rayo', 'hoja', 'dragon'], nulo: ['tierra'] },
    hielo: { nombre: 'Hielo', color: '#96d9d6', gana: ['hoja', 'tierra', 'viento', 'dragon'], poco: ['fuego', 'agua', 'hielo', 'metal'], nulo: [] },
    fuerza: { nombre: 'Lucha', color: '#c22e28', gana: ['sonido', 'hielo', 'roca', 'sombra', 'metal'], poco: ['veneno', 'viento', 'mente', 'insecto', 'luz'], nulo: ['espectro'] },
    veneno: { nombre: 'Veneno', color: '#a33ea1', gana: ['hoja', 'luz'], poco: ['veneno', 'tierra', 'roca', 'espectro'], nulo: ['metal'] },
    tierra: { nombre: 'Tierra', color: '#e2bf65', gana: ['fuego', 'rayo', 'veneno', 'roca', 'metal'], poco: ['hoja', 'insecto'], nulo: ['viento'] },
    viento: { nombre: 'Volador', color: '#a98ff3', gana: ['hoja', 'fuerza', 'insecto'], poco: ['rayo', 'roca', 'metal'], nulo: [] },
    mente: { nombre: 'Psíquico', color: '#f95587', gana: ['fuerza', 'veneno'], poco: ['mente', 'metal'], nulo: ['sombra'] },
    insecto: { nombre: 'Bicho', color: '#a6b91a', gana: ['hoja', 'mente', 'sombra'], poco: ['fuego', 'fuerza', 'veneno', 'viento', 'espectro', 'metal', 'luz'], nulo: [] },
    roca: { nombre: 'Roca', color: '#b6a136', gana: ['fuego', 'hielo', 'viento', 'insecto'], poco: ['fuerza', 'tierra', 'metal'], nulo: [] },
    espectro: { nombre: 'Fantasma', color: '#735797', gana: ['mente', 'espectro'], poco: ['sombra'], nulo: ['sonido'] },
    dragon: { nombre: 'Dragón', color: '#6f35fc', gana: ['dragon'], poco: ['metal'], nulo: ['luz'] },
    sombra: { nombre: 'Siniestro', color: '#705746', gana: ['mente', 'espectro'], poco: ['fuerza', 'sombra', 'luz'], nulo: [] },
    metal: { nombre: 'Acero', color: '#8f8fb0', gana: ['hielo', 'roca', 'luz'], poco: ['fuego', 'agua', 'rayo', 'metal'], nulo: [] },
    luz: { nombre: 'Hada', color: '#d685ad', gana: ['fuerza', 'dragon', 'sombra'], poco: ['fuego', 'veneno', 'metal'], nulo: [] }
  };
  const PUESTOS = { POR: 'Portero', DEF: 'Defensa', MED: 'Medio', DEL: 'Delantero' };
  // Cada hueco: puesto que cuenta, etiqueta y sitio en el campo (% del ancho y del alto; se ataca hacia arriba).
  const hueco = (puesto, et, x, y) => ({ puesto, et, x, y });
  const POR = hueco('POR', 'POR', 50, 91);
  const DEFENSA4 = [hueco('DEF', 'LI', 11, 69), hueco('DEF', 'DFC', 36, 73), hueco('DEF', 'DFC', 64, 73), hueco('DEF', 'LD', 89, 69)];
  const FORMACIONES = {
    '4-3-3': [POR, ...DEFENSA4, hueco('MED', 'MC', 25, 46), hueco('MED', 'MCD', 50, 53), hueco('MED', 'MC', 75, 46),
      hueco('DEL', 'EI', 16, 22), hueco('DEL', 'DC', 50, 12), hueco('DEL', 'ED', 84, 22)],
    '4-4-2': [POR, ...DEFENSA4, hueco('MED', 'MI', 12, 42), hueco('MED', 'MC', 37, 47), hueco('MED', 'MC', 63, 47), hueco('MED', 'MD', 88, 42),
      hueco('DEL', 'DC', 34, 16), hueco('DEL', 'DC', 66, 16)],
    '3-5-2': [POR, hueco('DEF', 'DFC', 21, 72), hueco('DEF', 'DFC', 50, 72), hueco('DEF', 'DFC', 79, 72),
      hueco('MED', 'LI', 10, 44), hueco('MED', 'MC', 32, 48), hueco('MED', 'MCO', 50, 32), hueco('MED', 'MC', 68, 48), hueco('MED', 'LD', 90, 44),
      hueco('DEL', 'DC', 30, 14), hueco('DEL', 'DC', 70, 14)]
  };
  /* El resto de dibujos, línea a línea: [puesto, altura, etiquetas]. */
  const linea = (puesto, y, etiquetas) => etiquetas.map((et, i) => {
    const n = etiquetas.length;
    const x = n === 1 ? 50 : n === 2 ? 33 + i * 34 : n === 3 ? 21 + i * 29 : n === 4 ? 11 + i * 26 : 9 + i * 20.5;
    return hueco(puesto, et, Math.round(x * 10) / 10, y);
  });
  const D4 = ['LI', 'DFC', 'DFC', 'LD'], D5 = ['LI', 'DFC', 'DFC', 'DFC', 'LD'], D3 = ['DFC', 'DFC', 'DFC'];
  Object.assign(FORMACIONES, {
    '4-3-3 ofensiva': [POR, ...linea('DEF', 73, D4), hueco('MED', 'MC', 21, 49), hueco('MED', 'MCO', 50, 33), hueco('MED', 'MC', 79, 49), ...linea('DEL', 16, ['EI', 'DC', 'ED'])],
    '4-2-3-1': [POR, ...linea('DEF', 73, D4), ...linea('MED', 53, ['MCD', 'MCD']), ...linea('MED', 32, ['MI', 'MCO', 'MD']), ...linea('DEL', 12, ['DC'])],
    '4-1-4-1': [POR, ...linea('DEF', 73, D4), ...linea('MED', 54, ['MCD']), ...linea('MED', 34, ['MI', 'MC', 'MC', 'MD']), ...linea('DEL', 12, ['DC'])],
    '4-5-1': [POR, ...linea('DEF', 73, D4), ...linea('MED', 44, ['MI', 'MC', 'MCD', 'MC', 'MD']), ...linea('DEL', 14, ['DC'])],
    '5-3-2': [POR, ...linea('DEF', 70, D5), ...linea('MED', 44, ['MC', 'MCD', 'MC']), ...linea('DEL', 16, ['DC', 'DC'])],
    '5-4-1': [POR, ...linea('DEF', 70, D5), ...linea('MED', 42, ['MI', 'MC', 'MC', 'MD']), ...linea('DEL', 14, ['DC'])],
    '3-2-5': [POR, ...linea('DEF', 72, D3), ...linea('MED', 50, ['MC', 'MC']), hueco('DEL', 'EI', 9, 23), hueco('DEL', 'DC', 29.5, 15), hueco('DEL', 'DC', 50, 15), hueco('DEL', 'DC', 70.5, 15), hueco('DEL', 'ED', 91, 23)],
    '3-4-3': [POR, ...linea('DEF', 72, D3), ...linea('MED', 46, ['MI', 'MC', 'MC', 'MD']), ...linea('DEL', 16, ['EI', 'DC', 'ED'])],
    '4-3-1-2': [POR, ...linea('DEF', 73, D4), ...linea('MED', 51, ['MC', 'MCD', 'MC']), ...linea('MED', 32, ['MCO']), ...linea('DEL', 10, ['DC', 'DC'])],
    '4-1-2-1-2': [POR, ...linea('DEF', 73, D4), ...linea('MED', 54, ['MCD']), hueco('MED', 'MC', 20, 41), hueco('MED', 'MC', 80, 41), ...linea('MED', 27, ['MCO']), ...linea('DEL', 9, ['DC', 'DC'])]
  });
  /* Quién está unido con quién en cada dibujo: dos puestos son vecinos si no hay otro en medio (en el círculo
     que los tiene por extremos). Así las líneas no se cruzan, no pasan bajo otra carta y nadie queda suelto. */
  Object.keys(FORMACIONES).forEach(k => {
    const f = FORMACIONES[k] = FORMACIONES[k].map((h, n) => Object.assign({}, h, { n, junto: [] }));
    const d2 = (ax, ay, b) => (ax - b.x) ** 2 + (ay - b.y * 1.4) ** 2;         // el campo mide 5 × 7
    const cand = [];
    f.forEach(a => f.forEach(b => {
      if (b.n <= a.n) return;
      const x = (a.x + b.x) / 2, y = (a.y + b.y) * 0.7, r2 = d2(x, y, a);
      if (f.every(c => c === a || c === b || d2(x, y, c) > r2 * 0.9)) cand.push([a, b, r2]);
    }));
    // De las que se cruzan en aspa se queda una sola: la más corta y, a igualdad, la que va hacia fuera.
    const giro = (p, q, r) => Math.sign((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x));
    const cruzan = (a, b, c, d) => giro(a, b, c) * giro(a, b, d) < 0 && giro(c, d, a) * giro(c, d, b) < 0;
    const fuera = (a, b) => Math.abs((a.x + b.x) / 2 - 50);
    const puestas = [];
    cand.sort((p, q) => p[2] - q[2] || fuera(q[0], q[1]) - fuera(p[0], p[1]));
    cand.forEach(([a, b]) => {
      if (puestas.some(([c, d]) => cruzan(a, b, c, d))) return;
      puestas.push([a, b]); a.junto.push(b.n); b.junto.push(a.n);
    });
    // Sobran las diagonales largas: si los dos ya tienen a alguien mucho más de frente en esa fila, no están «al lado».
    const fila = (p, q) => Math.abs(p.y - q.y) <= 6;
    const mejor = (a, b) => a.junto.some(n => n !== b.n && fila(f[n], b) && Math.abs(f[n].x - a.x) <= Math.abs(b.x - a.x) * 0.5);
    puestas.filter(([a, b]) => !fila(a, b) && mejor(a, b) && mejor(b, a)).forEach(([a, b]) => {
      a.junto.splice(a.junto.indexOf(b.n), 1); b.junto.splice(b.junto.indexOf(a.n), 1);
    });
    // Ni las que cruzan medio campo (el delantero centro con el pivote), si ambos ya tienen con quién.
    puestas.forEach(([a, b]) => {
      if (Math.abs(a.y - b.y) <= 38 || !a.junto.includes(b.n) || a.junto.length < 3 || b.junto.length < 3) return;
      a.junto.splice(a.junto.indexOf(b.n), 1); b.junto.splice(b.junto.indexOf(a.n), 1);
    });
  });
  const huecos = e => FORMACIONES[e.formacion] || FORMACIONES['4-3-3'];
  const BANQUILLO = ['POR', 'DEF', 'DEF', 'MED', 'DEL'];
  const TACTICAS = {
    defensiva:  { nombre: 'Defensiva',  ataque: 0.85, defensa: 1.15 },
    equilibrada:{ nombre: 'Equilibrada',ataque: 1,    defensa: 1 },
    ofensiva:   { nombre: 'Ofensiva',   ataque: 1.18, defensa: 0.85 }
  };
  const INICIOS = ['Bra', 'Chis', 'Tor', 'Mo', 'Pin', 'Zar', 'Lu', 'Gor', 'Fle', 'Ru', 'Ni', 'Car', 'Ves', 'Ola', 'Tru', 'Pa', 'Quim', 'Sil'];
  const FINALES = ['zón', 'pín', 'gor', 'lin', 'bu', 'cuerno', 'fante', 'rix', 'melo', 'ka', 'duno', 'pache', 'vol', 'tuga', 'nejo'];
  const CLUBES = ['Atlético Ribera', 'Deportivo Cumbre', 'Real Marisma', 'Unión Pinar', 'CF Volcán', 'Racing Niebla',
    'Sporting Dunas', 'CD Glaciar', 'Olímpico Sauce', 'Juventud Faro',
    'Atlético Encinar', 'Real Cascada', 'CD Alameda', 'Unión Cantera', 'Sporting Brisa', 'Racing Cobre', 'Deportivo Trigal', 'CF Arrecife', 'Olímpico Cierzo', 'Juventud Lucero'];
  const MAX_PERFILES = CLUBES.length;
  const MAX_PLANTILLA = 26;
  /* Con la plantilla llena, los fichajes van al cofre. */
  const sinSitio = e => e.plantilla.length >= MAX_PLANTILLA && (e.cofre || []).length >= MAX_COFRE;
  const incorporar = (e, b) => { if (e.plantilla.length < MAX_PLANTILLA) e.plantilla.push(b); else (e.cofre = e.cofre || []).push(b); };

  // Aleatorio con semilla guardada en el mundo, para que las pruebas sean repetibles.
  function azar(m) {
    m.semilla = (m.semilla + 0x6D2B79F5) | 0;
    let t = Math.imul(m.semilla ^ (m.semilla >>> 15), 1 | m.semilla);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  const entero = (m, a, b) => a + Math.floor(azar(m) * (b - a + 1));
  const elegir = (m, lista) => lista[Math.floor(azar(m) * lista.length)];
  const acotar = (v, a, b) => Math.max(a, Math.min(b, v));

  // Con el Orbe Teracristal se gana un tipo más.
  const tiposDe = b => { const l = b.tipo2 ? [b.tipo, b.tipo2] : [b.tipo]; return b.tera && !l.includes(b.tera) ? l.concat(b.tera) : l; };
  const poner = (b, esp) => Object.assign(b, { especie: esp.id, tipo: esp.tipo, tipo2: esp.tipo2 || '', nombre: b.apodo || esp.nombre });

  /* Media mínima, máxima y habitual de una especie, con lo que haya fijado el usuario. */
  const centro = e => { const a = D.ajuste(e.id); return a && a.min ? Math.round((a.min + a.max) / 2) : e.base; };
  const minimo = e => { const a = D.ajuste(e.id); return a && a.min || e.base; };
  /* El rango de la criatura, desplazado por lo que este jugador ha crecido o perdido con la edad. */
  const rango = b => {
    const a = D.ajuste(b.especie);
    return a && a.min ? [acotar(a.min + (b.anos || 0), 1, 150), acotar(a.max + (b.anos || 0) + (b.dulces || 0), 1, 150)] : null;
  };
  /* Sube la media aunque pase del límite de su criatura. */
  function endulzar(b, n) {
    const antes = b.media;
    b.media = acotar(b.media + n, 1, 150);
    b.dulces = (b.dulces || 0) + b.media - antes;
    b.potencial = Math.max(b.potencial || 0, b.media);
  }
  const tope = b => { const r = rango(b); return r && r[1] > 125 ? r[1] : 125; };
  /* Al nacer: los muy jóvenes aún no han llegado a su nivel y los veteranos ya lo van perdiendo. */
  const porEdad = edad => edad <= 20 ? -4 : edad <= 22 ? -2 : edad >= 35 ? -4 : edad >= 33 ? -2 : 0;
  const tramoEdad = edad => edad <= 21 ? [0, 0.5] : edad <= 29 ? [0.35, 1] : edad <= 31 ? [0.25, 0.85] : [0, 0.6];
  /* Una temporada más: de joven mejora (más si es titular y coge experiencia) y de veterano decae. Se mueven la media y el rango. */
  function cumplirAnos(m, b, titular) {
    const x = b.edad;
    let d = x <= 21 ? entero(m, 3, 5) : x <= 24 ? entero(m, 2, 3) : x <= 27 ? entero(m, 0, 2) : x <= 30 ? 0 : x <= 32 ? -entero(m, 1, 2) : x <= 34 ? -entero(m, 2, 4) : -entero(m, 3, 5);
    if (d > 0 && !titular) d = Math.max(0, d - 2);
    if (!d) return;
    b.anos = (b.anos || 0) + d;
    b.media = acotar(b.media + d, 1, tope(b));
    b.potencial = acotar(b.potencial + d, b.media, 150);
    ceñir(b);
  }
  /* Mete la media y el tope de un jugador dentro del rango de su criatura. */
  function ceñir(b) {
    const r = rango(b);
    if (!r) return;
    b.media = acotar(b.media, r[0], r[1]);
    b.potencial = acotar(b.potencial, b.media, r[1]);
  }
  /* Estado de forma, de -5 a +5: se suma a la media y se deshace cuando la forma vuelve a cero. */
  const FORMA_MAX = 5;
  function cambiarForma(b, delta) {
    const antes = b.media, forma = b.forma || 0;
    b.media = acotar(b.media + acotar(forma + delta, -FORMA_MAX, FORMA_MAX) - forma, 1, tope(b));
    ceñir(b);
    b.forma = forma + b.media - antes;
    return b.media - antes;
  }
  /* Cómo sale cada jugador de un partido. */
  function formaTrasPartido(m, e, dif, goles, entraron) {
    const titulares = new Set(e.titulares.concat(entraron || [])), cambios = [];
    e.plantilla.forEach(b => {
      let d = 0;
      const jugo = titulares.has(b.id) && !b.baja, suerte = azar(m);
      if (jugo) {
        if (dif > 0 && suerte < 0.4) d++; else if (dif < 0 && suerte < 0.4) d--;
        d += Math.min(2, goles.filter(id => id === b.id).length * 2);
        if (b.energia < 40) d--;
      } else if (suerte < 0.25) d--;
      const otra = azar(m);
      if (!d && otra < 0.12) d = otra < 0.06 ? 1 : -1;
      else if (!d && otra < 0.35) d = -Math.sign(b.forma || 0);          // con el tiempo vuelve a su nivel
      const real = d && !(d < 0 && objetoDe(b).racha) ? cambiarForma(b, d) : 0;
      if (real) cambios.push({ nombre: b.nombre, real });
    });
    return cambios.sort((a, b) => Math.abs(b.real) - Math.abs(a.real));
  }

  /* Al cambiar un ajuste, los jugadores que ya existen se adaptan. */
  function aplicarAjuste(m, id, tipoAntes) {
    const a = D.ajuste(id), esp = D.especie(id);
    m.equipos.reduce((l, e) => l.concat(e.plantilla, e.cantera || []), enVenta(m).concat(...m.equipos.map(e => (e.porVer || []).concat(e.cofre || [])))).forEach(b => {
      if (b.especie !== id) return;
      if (tipoAntes && esp && b.tipo === tipoAntes) { b.tipo = esp.tipo; b.tipo2 = esp.tipo2 || ''; }      // si usó un prisma, se respeta
      if (!a || !a.min) return;
      b.potencial = rango(b)[1];
      ceñir(b);
    });
  }

  /* Sustituye en toda la partida las criaturas del juego (ocultas) por las del usuario. */
  function soloPropias(m) {
    let n = 0;
    const cambiar = b => {
      const esp = D.especie(b.especie);
      if (esp && (esp.propia || !esp.oculta)) return;
      const nueva = especiePara(m, b.media, b.puesto);
      poner(b, nueva);
      b.aspecto = nueva.rasgos;
      ceñir(b);
      n++;
    };
    m.equipos.forEach(e => {
      e.plantilla.concat(e.cantera || [], e.porVer || [], e.cofre || []).forEach(cambiar);
      if (e.album) e.album = [...new Set(e.album.concat(e.plantilla.map(b => b.especie)))].filter(id => D.especie(id) && !D.especie(id).oculta);
    });
    (m.mercado || []).concat(enVenta(m)).forEach(cambiar);
    return n;
  }

  /* Megaevoluciones: solo existen si alguna criatura las tiene definidas. */
  const hayMegas = () => D.especies.some(e => e.mega && !e.oculta);
  const megasDe = b => { return formasDe(D.especie(b.especie)); };
  // Solo megaevoluciona quien lleva su megapiedra.
  const megaDe = b => megasDe(b).find((f, k) => b.objeto === claveMega(b.especie, k)) || null;

  /* Mete en la plantilla las criaturas del usuario; si no caben, salen las más flojas que no sean suyas. */
  function ficharPropias(m, e, ids) {
    let n = 0;
    if (!ids.length) return n;
    // Las copias que le hubieran tocado por azar se cambian por otras, para que cada una salga una vez.
    const mias = D.especies.filter(x => x.propia && !x.oculta);
    if (!D.especies.some(x => !x.propia && !x.oculta)) return n;          // ya está todo el equipo hecho con las suyas
    mias.forEach(x => { x.oculta = true; });
    e.plantilla = e.plantilla.map(b => D.especie(b.especie).propia ? crearBicho(m, b.puesto, b.media) : b);
    mias.forEach(x => { x.oculta = false; });
    ids.forEach(id => {
      const esp = D.especie(id);
      if (!esp) return;
      if (e.plantilla.length >= MAX_PLANTILLA) {
        const fuera = e.plantilla.filter(b => !D.especie(b.especie).propia && (b.puesto !== 'POR' || e.plantilla.filter(x => x.puesto === 'POR').length > 1)).sort((a, b) => a.media - b.media)[0];
        if (!fuera) return;
        e.plantilla.splice(e.plantilla.indexOf(fuera), 1);
      }
      anadirPropia(m, e, id);
      n++;
    });
    autoAlinear(e);
    fijarRoles(e);
    return n;
  }

  /* Una especie cuya media ronde la pedida (las leyendas solo si se pide muy alto). */
  function especiePara(m, objetivo, puesto) {
    const vale = e => !e.oculta && (e.rareza === 3) === (objetivo >= 105) && Math.abs(centro(e) - objetivo) <= 6;
    // Las creadas por el usuario salen la mitad de las veces que encajan.
    const mias = D.especies.filter(e => e.propia && !e.oculta && Math.abs(centro(e) - objetivo) <= 12);
    if (mias.length && azar(m) < 0.5) return elegir(m, mias);
    let lista = D.especies.filter(e => vale(e) && e.puesto === puesto);
    if (lista.length < 3 || azar(m) < 0.25) lista = D.especies.filter(vale);
    // Nueve de cada diez veces, una de Tuxemon (aunque su media se aleje algo más).
    if (objetivo < 105 && azar(m) < 0.9) {
      const tux = D.especies.filter(e => e.tux && !e.oculta && Math.abs(centro(e) - objetivo) <= 9);
      const suyas = tux.filter(e => e.puesto === puesto);
      if (tux.length) return elegir(m, suyas.length >= 3 ? suyas : tux);
    }
    if (lista.length) return elegir(m, lista);
    // Con pocas medias donde escoger, las que más se acerquen.
    const visibles = D.especies.filter(e => !e.oculta);
    const cerca = Math.min(...visibles.map(e => Math.abs(centro(e) - objetivo)));
    return elegir(m, visibles.filter(e => Math.abs(centro(e) - objetivo) <= cerca + 5));
  }

  /* Con «exacta», la media es esa (dentro del rango que hayas puesto a la criatura), sin azar ni edad. */
  function crearBicho(m, puesto, base, suerte, exacta) {
    const objetivo = exacta || acotar(base + entero(m, -7, 7), 44, 125);
    const esp = especiePara(m, objetivo, puesto);
    const b = poner({ id: ++m.ultimoId, puesto, media: acotar(esp.base + entero(m, -3, 3), 1, 150), edad: entero(m, 17, 32),
      energia: 100, moral: 70, goles: 0, mas: { atq: 0, def: 0, vel: 0, est: 0 }, objeto: '', entrenado: '',
      variocolor: azar(m) < (suerte || 0.015), aspecto: esp.rasgos }, esp);
    b.potencial = acotar(b.media + Math.max(4, entero(m, 6, 30) - (b.edad - 17)), b.media, 125);
    const a = D.ajuste(esp.id);
    if (a && a.min) {
      const [de, hasta] = tramoEdad(b.edad);
      b.media = exacta ? acotar(exacta, a.min, a.max) : a.min + Math.round((de + azar(m) * (hasta - de)) * (a.max - a.min));
    } else b.media = exacta || acotar(b.media + porEdad(b.edad), 1, 150);
    if (exacta) b.potencial = Math.max(b.potencial, b.media);
    ceñir(b);
    return b;
  }

  /* Ficha directamente una criatura concreta (las del editor). */
  function anadirPropia(m, e, idEspecie) {
    const esp = D.especie(idEspecie);
    if (!esp) return 'No existe.';
    if (e.plantilla.length >= MAX_PLANTILLA) return 'Plantilla llena: vende a alguien.';
    const b = poner(crearBicho(m, elegir(m, Object.keys(PUESTOS)), esp.base), esp);
    const suya = acotar(centro(esp) + porEdad(b.edad), 1, 150);
    Object.assign(b, { media: suya, potencial: acotar(suya + 10, suya, 125), aspecto: esp.rasgos, variocolor: false });
    ceñir(b);
    e.plantilla.push(b);
    anotarAlbum(e, b);
    return '';
  }
  function renombrar(b, nombre) {
    nombre = String(nombre || '').trim().slice(0, 16);
    b.apodo = nombre;
    b.nombre = nombre || D.especie(b.especie).nombre;
  }

  function usarPrisma(e, id, tipo) {
    const b = e.plantilla.find(x => x.id === id);
    if (!b || !e.prismas || !TIPOS[tipo]) return 'No puedes usarlo.';
    e.prismas--;
    b.tipo = tipo;
    b.tipo2 = '';
    return '';
  }

  /* Cambia de forma cuando su media alcanza la de la siguiente etapa. */
  function evolucionar(b, forzar) {
    const esp = D.especie(b.especie);
    // Con varias evoluciones, a cada jugador le toca una al azar y se le queda apuntada.
    if (esp && esp.ramas && !esp.ramas.includes(b.rama)) b.rama = esp.ramas[Math.floor(Math.random() * esp.ramas.length)];
    const sig = esp && D.especie(esp.ramas ? b.rama : esp.a);
    if (!sig || (!forzar && b.media - (b.forma || 0) < minimo(sig) - 2)) return null;
    const antes = b.nombre;
    poner(b, sig);
    delete b.rama;
    if (forzar) b.media = acotar(Math.max(b.media + 3, sig.base - 2), 1, tope(b));
    b.potencial = Math.max(b.potencial, b.media);
    ceñir(b);
    return `¡${antes} ha evolucionado a ${b.nombre}!`;
  }

  /* La media a la que evoluciona en cada caso; con varias posibles, de la más temprana a la más tardía. */
  function umbrales(especie) {
    const esp = D.especie(especie);
    const v = (esp && (esp.ramas || [esp.a]) || []).map(id => D.especie(id)).filter(Boolean).map(s => minimo(s) - 2);
    return v.length ? [Math.min(...v), Math.max(...v)] : null;
  }

  /* El dinero se guarda en miles de euros: 25000 son 25 millones. */
  const eur = n => n < 0 ? '−' + eur(-n) : n >= 100000 ? '€' + Math.round(n / 1000) + 'M' : n >= 1000 ? '€' + (n / 1000).toFixed(1).replace('.', ',') + 'M' : '€' + Math.round(n) + 'K';
  const valor = b => {
    const a = D.ajuste(b.especie);
    return a && a.precio >= 0 && a.precio !== null && a.precio !== undefined ? a.precio : valorNormal(b);
  };
  /* Precio: la media es la base; suben la juventud, el margen de mejora, poder evolucionar, tener mega, la buena forma y ser variocolor. */
  /* Aquí las medias van de 0 a 125; estos puntos las pasan a la escala de la referencia (hasta 99) para poner precios. */
  const ESCALA = [[0, 40], [40, 60], [70, 70], [90, 80], [105, 90], [125, 99]];
  function enReferencia(media) {
    let i = 1;
    while (i < ESCALA.length - 1 && media > ESCALA[i][0]) i++;
    const [a, x] = ESCALA[i - 1], [b, y] = ESCALA[i];
    return x + (media - a) * (y - x) / (b - a);
  }
  const valorNormal = b => {
    const esp = D.especie(b.especie) || {};
    const edad = b.edad <= 20 ? 1.45 : b.edad <= 23 ? 1.3 : b.edad <= 27 ? 1.1 : b.edad <= 30 ? 1 : b.edad <= 32 ? 0.7 : b.edad <= 34 ? 0.5 : 0.35;
    const potencial = 1 + acotar((b.potencial || b.media) - b.media, 0, 40) / 100;
    const extras = (esp.a ? 1.15 : 1) * (esp.mega ? 1.2 : 1) * (1 + (b.forma || 0) * 0.04) * (b.variocolor ? 2 : 1);
    // El precio crece con la media: 0,3 M con 40, 1,9 M con 70, 71 M con 105. Los comodines valen el triple.
    return Math.max(100, Math.round(Math.pow(1.2, enReferencia(b.media) - 60) * 30 * edad * potencial * extras * (esComodin(b) ? 3 : 1)) * 10);
  };
  /* Lo que cobra cada jornada, según lo bueno que es. */
  const sueldoNormal = b => Math.max(5, Math.round(valorNormal(b) / 20));
  /* Lo que cobra de verdad: lo normal por lo que hayáis pactado. */
  const sueldo = b => Math.max(1, Math.round(sueldoNormal(b) * (b.pacto || 1)));

  function crearEquipo(m, nombre, base) {
    const e = { id: m.equipos.length, nombre, humano: false, color: '#888888', pin: '', dinero: 25000,
      tactica: 'equilibrada', formacion: '4-3-3', sobres: 0, plantilla: [], titulares: [], listo: false, avisos: [], evento: null, titulos: 0 };
    huecos(e).map(h => h.puesto).concat(BANQUILLO).forEach(p => e.plantilla.push(crearBicho(m, p, base)));
    huecos(e).forEach((h, i) => { e.plantilla[i].rol = comoRol(h.et); });
    autoAlinear(e);
    prepararClub(m, e);
    return e;
  }

  /* Clubes de fuera: solo juegan la Copa de Campeones. */
  function crearExtranjeros(m) {
    C.EXTRANJEROS.forEach(n => m.equipos.push(Object.assign(crearEquipo(m, n, entero(m, 60, 72)), { extranjero: true })));
  }
  const nacionales = m => m.equipos.filter(e => !e.extranjero);

  /* Equipo suelto para un evento; «filtro» limita las especies que puede usar. */
  function crearEspecial(m, nombre, media, filtro) {
    const r = crearEquipo(m, nombre, media);
    const lista = filtro ? D.especies.filter(x => !x.oculta && filtro(x)).sort((a, b) => Math.abs(a.base - media) - Math.abs(b.base - media)).slice(0, 24) : [];
    if (lista.length) r.plantilla.forEach(b => poner(b, elegir(m, lista)));
    r.plantilla.forEach(b => { b.media = acotar(media + entero(m, -4, 4), 1, tope(b)); b.potencial = Math.max(b.potencial, b.media); });
    autoAlinear(r);
    return r;
  }

  /* Convierte un club de la máquina en un grande lleno de estrellas. */
  function hacerGrande(m, id) {
    const r = m.equipos[id];
    if (!r || r.humano) return 'Solo se puede con clubes de la máquina.';
    r.plantilla = huecos(r).map(h => h.puesto).concat(BANQUILLO).map(p => crearBicho(m, p, 88));
    autoAlinear(r);
    return '';
  }
  function renombrarClub(m, id, nombre) {
    const r = m.equipos[id];
    nombre = String(nombre).trim().slice(0, 24);
    if (!r || r.humano) return 'Solo se puede con clubes de la máquina.';
    if (!nombre) return 'Ponle un nombre.';
    if (m.equipos.some(q => q !== r && q.nombre.toLowerCase() === nombre.toLowerCase())) return 'Ese nombre ya existe.';
    r.nombre = nombre;
    return '';
  }

  /* Metas de «me gusta»: cada una da un premio al recogerla. */
  const METAS = [[500, 'un sobre', e => { e.sobres++; }], [1500, '€1,0M', e => { e.dinero += 1000; }], [3000, 'un sobre', e => { e.sobres++; }],
    [6000, '€2,0M', e => { e.dinero += 2000; }], [10000, 'dos sobres', e => { e.sobres += 2; }]];
  function metaLikes(e) {
    const n = e.metas || 0;
    const [total, premio] = n < METAS.length ? METAS[n] : [10000 + (n - METAS.length + 1) * 5000, 'un sobre'];
    return { total, premio, lleva: e.likes || 0 };
  }
  function cobrarMeta(e) {
    const x = metaLikes(e), n = e.metas || 0;
    if (x.lleva < x.total) return { error: 'Todavía no llegas.' };
    (n < METAS.length ? METAS[n][2] : q => { q.sobres++; })(e);
    e.metas = n + 1;
    return { premio: x.premio };
  }

  function nuevoMundo(semilla) {
    const m = { version: 7, enMiles: true, sobresRef: true, copas: C.nuevas(), megasDePago: true, rolesPactados: true, caramelos: true, statsComp: true, turnos: [], ronda: null, noticias: [], pujas: [], semilla: semilla | 0, ultimoId: 0, temporada: 1, jornada: 0, equipos: [],
      calendario: [], resultados: [], historial: [] };
    CLUBES.forEach(n => m.equipos.push(crearEquipo(m, n, entero(m, 50, 60))));
    m.calendario = crearCalendario(m.equipos.map(q => q.id));
    crearExtranjeros(m);
    renovarMercado(m);
    m.roles = 1;
    return m;
  }

  /* Liga a ida y vuelta por el método del círculo. */
  function crearCalendario(equipos) {
    const n = equipos.length;
    let ids = equipos.slice();
    const ida = [];
    for (let j = 0; j < n - 1; j++) {
      const partidos = [];
      for (let i = 0; i < n / 2; i++) {
        const par = [ids[i], ids[n - 1 - i]];
        partidos.push(j % 2 ? [par[1], par[0]] : par);
      }
      ida.push(partidos);
      ids = [ids[0], ids[n - 1]].concat(ids.slice(1, n - 1));
    }
    return ida.concat(ida.map(j => j.map(([a, b]) => [b, a])));
  }

  /* Completa la liga hasta los 20 clubes y rehace el calendario. Solo al empezar una temporada. */
  function ampliarLiga(m) {
    const libres = CLUBES.filter(n => !m.equipos.some(q => q.nombre.toLowerCase() === n.toLowerCase()));
    while (nacionales(m).length < CLUBES.length) {
      const nuevo = crearEquipo(m, libres.shift() || 'Club ' + (m.equipos.length + 1), entero(m, 50, 60));
      fijarRoles(nuevo);
      m.equipos.push(nuevo);
    }
    m.calendario = crearCalendario(nacionales(m).map(q => q.id));
  }
  /* Para no esperar al final: la temporada en curso vuelve a empezar, ya con 20 equipos. */
  function empezarLiga20(m) {
    devolverCesiones(m, false);
    Object.assign(m, { jornada: 0, resultados: [], copas: C.nuevas(), turnos: [], ronda: null, jugados: [] });
    m.equipos.forEach(q => { q.listo = false; });
    ampliarLiga(m);
  }

  /* Cada cuenta tiene su propio mercado: nadie te quita lo que ves. */
  function mercadoNuevo(m) {
    const l = [];
    for (let i = 0; i < 10; i++) l.push(crearBicho(m, elegir(m, Object.keys(PUESTOS)), entero(m, 48, 72)));
    return l;
  }
  const renovarMercado = m => { delete m.mercado; m.equipos.forEach(e => { if (e.humano) e.mercado = mercadoNuevo(m); }); };
  const enVenta = m => m.equipos.reduce((l, e) => l.concat(e.mercado || []), []);

  /* Pone un club de la máquina a nombre de una cuenta, como recién empezada. */
  function estrenar(m, e, nombre, color, pin) {
    Object.assign(e, { objetivo: null, likes: 0, metas: 0, eventos: {}, rival: null, guia: 0, cofre: [], codigos: [], lineas: {}, gratis: 0, porVer: [], nombre, color, pin: pin || '', humano: true, listo: false, dinero: 25000, avisos: [], titulos: 0, sobres: 3 });
    prepararClub(m, e);
    e.mercado = mercadoNuevo(m);
    carta(e, 'La directiva', 'Bienvenido', `El ${nombre} es tuyo. Coloca tu once, ficha y mejora el estadio. ¡Suerte!`);
  }

  /* Crear una cuenta = quedarse con uno de los equipos de la máquina. */
  function crearPerfil(m, nombre, color, pin) {
    nombre = String(nombre || '').trim().slice(0, 24);
    if (!nombre) return { error: 'Ponle nombre al equipo.' };
    if (m.equipos.some(e => e.nombre.toLowerCase() === nombre.toLowerCase())) return { error: 'Ese nombre ya existe.' };
    if (pin && !/^\d{4}$/.test(pin)) return { error: 'El PIN son 4 cifras (o nada).' };
    const e = m.equipos.find(x => !x.humano && !x.extranjero);
    if (!e) return { error: 'No quedan plazas en la liga.' };
    estrenar(m, e, nombre, color, pin);
    return { equipo: e };
  }

  /* Plantilla nueva con la media pedida: se buscan criaturas cuyo rango la admita (o las que más se acerquen). */
  function ponerMedia(m, e, media, soloMias) {
    media = Math.round(Number(media));
    if (!(media >= 1 && media <= 150)) return 'La media va de 1 a 150.';
    const margen = x => { const a = D.ajuste(x.id); return a && a.min ? [a.min, a.max] : null; };
    let visibles = D.especies.filter(x => !x.oculta);
    if (soloMias && visibles.some(x => x.propia)) visibles = visibles.filter(x => x.propia);
    const usadas = new Set();
    // Los once titulares promedian la media pedida; los suplentes quedan algo por debajo.
    const bajar = l => l.map(v => [azar(m), v]).sort((x, y) => x[0] - y[0]).map(x => x[1]);
    const desvios = bajar([-4, -3, -2, -1, 0, 0, 0, 1, 2, 3, 4]).concat(bajar([-4, -5, -6, -7, -8]));
    e.plantilla = huecos(e).map(h => h.puesto).concat(BANQUILLO).map((puesto, i) => {
      const suya = acotar(media + desvios[i], 1, 150);
      const lejosDe = x => { const r = margen(x); return r ? Math.max(0, r[0] - suya, suya - r[1]) : 0; };
      const libres = visibles.filter(x => !usadas.has(x.id)), lista = libres.length ? libres : visibles;
      const cerca = Math.min(...lista.map(lejosDe));
      const esp = elegir(m, lista.filter(x => lejosDe(x) === cerca));
      usadas.add(esp.id);
      const b = poner(crearBicho(m, puesto, suya), esp), r = margen(esp);
      b.media = r ? acotar(suya, r[0], r[1]) : suya;
      Object.assign(b, { aspecto: esp.rasgos, potencial: acotar(b.media + (b.edad < 24 ? 12 : b.edad < 29 ? 5 : 0), b.media, tope(b)) });
      anotarAlbum(e, b);
      return b;
    });
    huecos(e).forEach((h, i) => { e.plantilla[i].rol = comoRol(h.et); });
    e.mediaPuesta = media;
    autoAlinear(e);
    return '';
  }

  /* Puesto que le toca a un club en la liga por la media de sus once mejores. */
  const nivel = e => e.plantilla.map(b => enMega(b).media).sort((a, b) => b - a).slice(0, 11).reduce((s, v) => s + v, 0) / 11;
  const esperado = (m, e) => 1 + nacionales(m).filter(x => x !== e && nivel(x) > nivel(e)).length;
  const taquillaDe = (e, gradas, enCasa) => enCasa ? Math.round((8000 + gradas * 7000) * 0.05 * (0.5 + e.aficion / 100)) : 150;
  const camisetasDe = (e, enCasa) => Math.round((50 + e.estadio.tienda * 150) * (0.5 + e.aficion / 100) * (enCasa ? 1 : 0.6));
  /* Lo que ingresa de más (o paga) cada jornada para que, quedando donde se espera, ni gane ni pierda.
     Cubre los sueldos de los once titulares y un banquillo como ellos; lo que pase de ahí sale de la caja.
     Se calcula sin mejoras del estadio: lo que se gane con ellas es beneficio. */
  function reparto(m, e) {
    // El club cubre los sueldos de una plantilla de 16; a partir de ahí los pagas tú.
    const cubierto = e.plantilla.map(sueldoNormal).sort((a, b) => b - a).slice(0, 16).reduce((s, v) => s + v, 0);
    const victorias = 0.65 - (esperado(m, e) - 1) * 0.405 / (nacionales(m).length - 1);
    // Lo que entra de media por partido sin contar mejoras: taquilla, tienda, patrocinio, patrocinador, goles y porterías a cero.
    const fijo = (taquillaDe(e, 0, true) + taquillaDe(e, 0, false)) / 2 + 0.8 * 50 * (0.5 + e.aficion / 100) +
      victorias * 500 + 0.25 * 250 + (0.75 - victorias) * 100 + PATROCINADORES[0][2] + 380 * victorias + 20;
    return Math.round(cubierto - fijo + 110);
  }

  function borrarPerfil(m, id) {
    const e = m.equipos[id];
    devolverCesiones(m, false, id);
    m.traspasos = (m.traspasos || []).filter(t => t.de !== id && t.a !== id);
    m.ofertas = (m.ofertas || []).filter(o => o.de !== id);
    delete e.escudo;
    delete e.mediaPuesta;
    delete e.mercado;
    e.plantilla = huecos(e).map(h => h.puesto).concat(BANQUILLO).map(p => crearBicho(m, p, entero(m, 50, 60)));
    huecos(e).forEach((h, i) => { e.plantilla[i].rol = comoRol(h.et); });
    autoAlinear(e);
    m.pujas = m.pujas.filter(p => p.equipo !== id);
    const libre = CLUBES.find(n => !m.equipos.some(x => x.nombre === n));
    Object.assign(e, { humano: false, pin: '', listo: false, avisos: [], evento: null, nombre: libre || 'Club ' + (id + 1) });
  }

  /* El jugador tal y como sale al campo cuando su mega tiene media propia. */
  const enMega = b => { const f = megaDe(b); return f && f.valor ? Object.assign({}, b, { media: f.valor }) : b; };
  /* Cada jugador tiene su posición concreta (lateral, central, extremo…). Fuera de ella rinde menos:
     3 en otro sitio de su línea, 5 en la línea de al lado, 10 a dos líneas y 20 si entra en juego la portería. */
  const LINEA = { POR: 0, DEF: 1, MED: 2, DEL: 3 };
  const ROLES = { POR: ['POR'], DEF: ['DFC', 'LI', 'DFC', 'LD'], MED: ['MC', 'MCD', 'MC', 'MCO', 'MI', 'MD'], DEL: ['DC', 'EI', 'DC', 'ED'] };
  const comoRol = et => et;
  // En algunas formaciones el carrilero juega de medio.
  const rolDe = b => b.rol && (ROLES[b.puesto].includes(b.rol) || b.puesto === 'MED' && (b.rol === 'LI' || b.rol === 'LD')) ? b.rol : ROLES[b.puesto][b.id % ROLES[b.puesto].length];
  // El lateral lo es juegue la formación que juegue: en unas cuenta como defensa y en otras como medio.
  const lateral = r => r === 'LI' || r === 'LD';
  const castigo = (b, puesto, et) => !puesto || b.objeto === 'orbe' ? 0 : lateral(et) && lateral(rolDe(b)) ? (et === rolDe(b) ? 0 : 3) : puesto === b.puesto ? (et && comoRol(et) !== rolDe(b) ? 3 : 0) :
    puesto === 'POR' || b.puesto === 'POR' ? 20 : Math.abs(LINEA[puesto] - LINEA[b.puesto]) * 5;
  /* Los titulares nacen con la posición del hueco que ocupan. */
  const fijarRoles = e => once(e).forEach(x => { if (x.b.puesto === x.puesto && !x.b.rol) x.b.rol = comoRol(x.et); });
  const mediaEn = (b, puesto, et) => Math.max(1, b.media - castigo(b, puesto, et));
  const rendimiento = (b, puesto, et) =>
    mediaEn(b, puesto, et) * (0.6 + 0.4 * b.energia / 100) * (0.9 + b.moral / 700);

  /* Lo que suma su objeto en un partido simulado: la media de lo que sube en las cuatro estadísticas. */
  const empuje = (b, puesto) => { const x = objetoDe(b, puesto).mult; return x ? [0, 1, 2, 3].reduce((s, i) => s + (x[i] || 1), 0) / 4 : 1; };

  /* Se reparten los huecos empezando por la mejor pareja de jugador y puesto. */
  function autoAlinear(e) {
    const h = huecos(e), parejas = [], sitios = h.map(() => null), puestos = new Set();
    e.plantilla.forEach(b => h.forEach((x, i) => parejas.push({ b, i, v: rendimiento(enMega(b), x.puesto, x.et) - (b.baja ? 1000 : 0), propio: b.puesto === x.puesto })));
    parejas.sort((x, y) => y.v - x.v || y.propio - x.propio).forEach(p => { if (!sitios[p.i] && !puestos.has(p.b)) { sitios[p.i] = p.b; puestos.add(p.b); } });
    e.titulares = sitios.map(b => (b || {}).id || null);
  }

  /* Tras una baja en la plantilla. A tus cuentas no se les toca el once: solo se rellena lo que quede libre. */
  function recomponer(e) {
    const h = huecos(e);
    if (!e.humano || !e.titulares || e.titulares.length !== h.length) return autoAlinear(e);
    const vale = id => e.plantilla.some(b => b.id === id), puestos = new Set();
    e.titulares = e.titulares.map(id => vale(id) && !puestos.has(id) ? (puestos.add(id), id) : null);
    e.titulares.forEach((id, i) => {
      if (id) return;
      const b = e.plantilla.filter(x => !puestos.has(x.id))
        .sort((x, y) => !!x.baja - !!y.baja || rendimiento(enMega(y), h[i].puesto, h[i].et) - rendimiento(enMega(x), h[i].puesto, h[i].et))[0];
      if (b) { e.titulares[i] = b.id; puestos.add(b.id); }
    });
  }

  function once(e) {
    const h = huecos(e), usados = new Set(e.titulares);
    return e.titulares.map((id, i) => {
      let b = e.plantilla.find(x => x.id === id);
      if (!b || b.baja) {                       // juega el mejor suplente disponible
        const s = e.plantilla.filter(x => !x.baja && !usados.has(x.id)).sort((a, c) => rendimiento(enMega(c), h[i].puesto, h[i].et) - rendimiento(enMega(a), h[i].puesto, h[i].et))[0];
        if (s) { usados.add(s.id); b = s; }
      }
      return { b, puesto: h[i].puesto, et: h[i].et, hueco: i };
    }).filter(x => x.b);
  }

  function ponerTitular(e, hueco, id) {
    const otro = e.titulares.indexOf(id);
    if (otro >= 0) e.titulares[otro] = e.titulares[hueco];
    e.titulares[hueco] = id;
  }

  /* El banquillo sale de mayor a menor media, salvo que lo hayas ordenado a mano. */
  const porMedia = (a, b) => b.media - a.media;
  const banquillo = e => { const l = e.plantilla.filter(b => !e.titulares.includes(b.id)); return e.ordenManual ? l : l.sort(porMedia); };
  /* Para ponerlos en un puesto: primero los de ese puesto exacto, luego los de la línea y luego el resto. */
  function paraPuesto(lista, puesto, et) {
    const grupo = b => !castigo(b, puesto, et) ? 0 : b.puesto === puesto ? 1 : 2;
    return lista.slice().sort((a, b) => !!a.baja - !!b.baja || grupo(a) - grupo(b) || mediaEn(b, puesto, et) - mediaEn(a, puesto, et));
  }
  /* A mano: el que se arrastra ocupa el sitio de aquel sobre el que se suelta. */
  function moverReserva(e, id, sobre) {
    if (!e.ordenManual) { e.plantilla.sort(porMedia); e.ordenManual = true; }
    const de = e.plantilla.findIndex(b => b.id === id), a = e.plantilla.findIndex(b => b.id === sobre);
    if (de < 0 || a < 0 || de === a) return false;
    e.plantilla.splice(a, 0, e.plantilla.splice(de, 1)[0]);
    return true;
  }

  function fuerza(e) {
    const t = TACTICAS[e.tactica];
    const suma = { POR: 0, DEF: 0, MED: 0, DEL: 0 };
    let base = 0;
    // La media que se enseña es la de las cartas del once; la energía, la moral y la química cuentan en ataque y defensa.
    once(e).forEach(({ b, puesto, et }) => { suma[puesto] += rendimiento(enMega(b), puesto, et) * empuje(b, puesto); base += mediaEn(b, puesto, et); });
    const n = puesto => huecos(e).filter(h => h.puesto === puesto).length;
    const por = suma.POR, def = suma.DEF / n('DEF'), med = suma.MED / n('MED'), del = suma.DEL / n('DEL');
    // Cada titular con megaevolución empuja al equipo, igual que en los partidos jugados.
    const q = 1 + 0.2 * once(e).filter(x => megaDe(x.b) && !megaDe(x.b).valor).length / 11, mas = extraQuimica(e);
    // Más delanteros atacan más; más defensas defienden mejor.
    return {
      ataque: (del * 0.65 + med * 0.35 + mas) * (1 + (n('DEL') - 2.5) * 0.04) * q * t.ataque,
      defensa: (def * 0.45 + por * 0.35 + med * 0.2 + mas) * (1 + (n('DEF') - 3.5) * 0.04) * q * t.defensa,
      media: Math.round(base / (once(e).length || 1))
    };
  }

  /* Química: líneas entre puestos vecinos cuyos jugadores comparten tipo o son pareja. Nivel de 0 a 100. */
  const vecinos = (a, b) => a.junto.includes(b.n);
  /* Un comodín tiene química con cualquiera. Lo marcas tú en la ficha de la criatura. */
  const esComodin = b => !!(D.ajuste(b.especie) || {}).comodin;
  const seEntienden = (e, a, b) => esComodin(a) || esComodin(b) || (e.parejas || []).some(p => p.includes(a.id) && p.includes(b.id)) || tiposDe(a).some(t => tiposDe(b).includes(t));
  function quimica(e) {
    const h = huecos(e), t = once(e), lineas = [];
    for (let i = 0; i < t.length; i++) for (let j = i + 1; j < t.length; j++)
      if (vecinos(h[t[i].hueco], h[t[j].hueco]) && seEntienden(e, t[i].b, t[j].b)) lineas.push([t[i].hueco, t[j].hueco]);
    return lineas;
  }
  /* Con algo menos de la mitad de las líneas basta para el máximo. En su puesto suman más. */
  function nivelQuimica(e) {
    const h = huecos(e), titulares = once(e).reduce((s, x) => s + ({ 0: 1, 3: 0.7 }[castigo(x.b, x.puesto, x.et)] || 0), 0);
    let posibles = 0;
    for (let i = 0; i < h.length; i++) for (let j = i + 1; j < h.length; j++) if (vecinos(h[i], h[j])) posibles++;
    return Math.round(Math.min(1, quimica(e).length / posibles * 2.2) * 55 + titulares / h.length * 45);
  }
  const extraQuimica = e => nivelQuimica(e) / 100 * 4;        // puntos que suma a cada jugador


  function cambiarFormacion(e, f) {
    if (!FORMACIONES[f]) return;
    e.formacion = f;
    autoAlinear(e);
  }

  /* Al estrenar la cuenta: la plantilla se reparte para la formación elegida, cada titular en su posición. */
  function empezarCon(e, f) {
    if (!FORMACIONES[f]) return;
    e.formacion = f;
    const libres = e.titulares.map(id => e.plantilla.find(b => b.id === id)).filter(Boolean);
    e.plantilla.filter(b => !libres.includes(b)).sort((a, b) => b.media - a.media).forEach(b => { if (libres.length < 11) libres.push(b); });
    const hs = huecos(e), elegidos = hs.map(h => { const i = libres.findIndex(b => b.puesto === h.puesto); return i < 0 ? null : libres.splice(i, 1)[0]; });
    hs.forEach((h, i) => { const b = elegidos[i] || libres.shift(); b.puesto = h.puesto; b.rol = comoRol(h.et); elegidos[i] = b; });
    e.titulares = elegidos.map(b => b.id);
  }

  /* Ataque, defensa y velocidad para enseñar en la carta. */
  /* «puesto» es el hueco en el que juega; fuera de un partido, el que trae. */
  /* El papel de cada uno en la plantilla: decide cuánto espera jugar. Sale solo por la media y la edad,
     salvo que se lo fijes tú. De más a menos exigente. */
  const PAPELES = {
    estrella: { nombre: 'Estrella', espera: 'jugar siempre', juega: 3, fuera: -8 },
    titular: { nombre: 'Titular', espera: 'ser titular', juega: 3, fuera: -5 },
    rotacion: { nombre: 'Rotación', espera: 'jugar de vez en cuando', juega: 4, fuera: -2 },
    promesa: { nombre: 'Promesa', espera: 'aprender, sin prisa', juega: 5, fuera: 0 },
    suplente: { nombre: 'Suplente', espera: 'esperar su oportunidad', juega: 5, fuera: 0 }
  };
  function papelNatural(e, b) {
    const puesto = e.plantilla.slice().sort((x, y) => y.media - x.media || x.id - y.id).findIndex(x => x.id === b.id);
    return puesto < 3 ? 'estrella' : puesto < 11 ? 'titular' : b.edad <= 21 ? 'promesa' : puesto < 15 ? 'rotacion' : 'suplente';
  }
  const papelDe = (e, b) => PAPELES[b.papel] ? b.papel : exigencia(e, b).papel;

  /* ---- el ego y lo que exige cada uno ---- */
  const EGOS = ['', 'Muy humilde', 'Humilde', 'Normal', 'Ambicioso', 'Estrella caprichosa'];
  // Va con cada jugador: sale de su número, así no cambia nunca.
  const egoDe = b => { const n = (Math.imul(b.id + 7, 2654435761) >>> 8) % 100; return n < 12 ? 1 : n < 37 ? 2 : n < 67 ? 3 : n < 88 ? 4 : 5; };
  const ORDEN_ROL = ['estrella', 'titular', 'rotacion', 'suplente'];
  const altura = k => ORDEN_ROL.indexOf(k === 'promesa' ? 'suplente' : k);
  /* El rol que pide: según lo bueno que es en tu plantilla, los que hay en su puesto, su edad y su ego. */
  function exigencia(e, b) {
    const ego = egoDe(b), natural = papelNatural(e, b), motivos = [];
    const mejores = e.plantilla.filter(x => x !== b && x.puesto === b.puesto && x.media > b.media).length;
    const sitios = huecos(e).filter(h => h.puesto === b.puesto).length;
    let n = altura(natural);
    motivos.push(natural === 'estrella' ? 'es de los tres mejores de la plantilla' : natural === 'titular' ? 'está entre los once mejores' : 'hay once mejores que él');
    if (!mejores) { motivos.push('es el mejor en su puesto'); if (n > 1) n = 1; }
    else if (mejores >= sitios) { motivos.push(`tiene ${mejores} por delante en su puesto`); if (ego <= 3) n++; }
    else motivos.push(`en su puesto hay sitio para él`);
    if (ego >= 4) { n--; motivos.push('tiene mucho ego'); }
    if (ego === 1) { n++; motivos.push('no le importa esperar'); }
    if (b.edad >= 33 && ego <= 3) { n++; motivos.push('ya es veterano'); }
    n = acotar(n, 0, 3);
    const papel = n === 3 && b.edad <= 21 ? 'promesa' : ORDEN_ROL[n];
    return { papel, ego, motivos };
  }
  const puedeHablarRol = (m, b) => !b.papel || !b.hablaRol || momento(m) - b.hablaRol >= 3;
  /* Las posibilidades de que acepte ese rol. Lo que pide o más, siempre. */
  function ganasDeRol(e, b, k, conSubida) {
    const x = exigencia(e, b), baja = altura(k) - altura(x.papel);
    if (baja <= 0) return 1;
    return acotar(0.75 - 0.3 * (baja - 1) - 0.14 * (x.ego - 3) + (b.moral - 60) / 200 + (conSubida ? 0.25 : 0), 0.03, 0.95);
  }
  function negociarRol(m, e, id, k, conSubida) {
    const b = e.plantilla.find(x => x.id === id);
    if (!b || !PAPELES[k]) return { error: 'No está en tu plantilla.' };
    if (!puedeHablarRol(m, b)) return { error: 'Ya habéis hablado hace poco.' };
    const x = exigencia(e, b), baja = altura(k) - altura(x.papel), p = ganasDeRol(e, b, k, conSubida);
    b.hablaRol = momento(m);
    if (e.exige && e.exige.id === id) delete e.exige;
    if (azar(m) < p) {
      b.papel = k;
      delete b.rechazos;
      if (conSubida && baja > 0) pactar(b, 1.1);
      b.moral = acotar(b.moral + (baja < 0 ? 8 : baja === 0 ? 4 : conSubida ? 0 : -3 * baja), 0, 100);
      return { acepta: true, texto: `«Trato hecho, míster». ${b.nombre} queda como ${PAPELES[k].nombre.toLowerCase()}${conSubida && baja > 0 ? ` y pasa a cobrar ${eur(sueldo(b))}` : ''}.` };
    }
    b.moral = acotar(b.moral - 6 * baja - 2 * Math.max(0, x.ego - 3), 0, 100);
    b.rechazos = (b.rechazos || 0) + 1;
    b.papel = x.papel;                                     // si no cede, hay que hacerle caso
    if (x.ego >= 4 && b.rechazos >= 2 && !quiereIrse(m, b.id) && !b.cedido) {
      abrirTraspaso(m, b, e, null);
      return { acepta: false, texto: `«Así no sigo aquí». ${b.nombre} se queda como ${PAPELES[x.papel].nombre.toLowerCase()}, pero pide el traspaso.` };
    }
    return { acepta: false, texto: `«Ni hablar, quiero ser ${PAPELES[x.papel].nombre.toLowerCase()}». ${b.nombre} no cede: se queda como ${PAPELES[x.papel].nombre.toLowerCase()}.` };
  }
  /* Tras un partido de liga, a veces alguien viene a hablar de su rol. */
  function pedirRol(m, e) {
    if (e.exige && e.plantilla.some(b => b.id === e.exige.id)) return;
    delete e.exige;
    const candidatos = e.plantilla.filter(b => !b.cedido && puedeHablarRol(m, b) && (!b.papel || altura(exigencia(e, b).papel) < altura(b.papel)))
      .sort((a, b) => egoDe(b) * b.media - egoDe(a) * a.media);
    if (!candidatos.length || azar(m) >= 0.4) return;
    e.exige = { id: candidatos[Math.floor(azar(m) * Math.min(3, candidatos.length))].id };
  }
  /* Los roles puestos a mano dejan de valer: ahora se pactan. */
  function olvidarRolesAMano(m) {
    if (m.rolesPactados) return false;
    m.rolesPactados = true;
    m.equipos.forEach(e => e.plantilla.concat(e.cofre || [], e.cantera || []).forEach(b => { delete b.papel; }));
    return true;
  }
  /* Se lo comunicas: si le bajas de categoría, le duele en el momento. */
  function darPapel(e, b, k) {
    const orden = Object.keys(PAPELES), antes = orden.indexOf(papelDe(e, b));
    if (k && !PAPELES[k]) return false;
    if (k) b.papel = k; else delete b.papel;
    if (orden.indexOf(papelDe(e, b)) > antes) b.moral = acotar(b.moral - 8, 0, 100);
    return true;
  }

  /* Cómo le sienta a un jugador su situación en el equipo: cuánto sube o baja su ánimo cada partido y por qué. */
  function animoDe(e, b) {
    const x = once(e).find(y => y.b.id === b.id), razones = [], papel = PAPELES[papelDe(e, b)];
    const suma = (texto, n) => razones.push([texto, n]);
    if (x) {
      suma(`Juega, y es ${papel.nombre.toLowerCase()}`, papel.juega - 3);
      const k = castigo(b, x.puesto, x.et);
      if (!k) suma('Juega en su posición', 3); else if (k === 3) suma('No juega en su sitio exacto', -2); else suma('Juega fuera de su posición', -6);
      if (quimica(e).some(p => p.includes(x.hueco))) suma('Tiene química con sus vecinos', 3); else suma('No tiene química con sus vecinos', -3);
    } else if (!b.baja) suma(papel.fuera ? `Es ${papel.nombre.toLowerCase()} y no juega` : `No juega, pero como ${papel.nombre.toLowerCase()} lo entiende`, papel.fuera);
    if (b.baja && b.baja.motivo === 'lesión') suma('Está lesionado', -2);
    return { razones: razones.filter(r => r[1] || !x), delta: razones.reduce((s, r) => s + r[1], 0) };
  }

  function atributos(b, puesto, et) {
    puesto = puesto || b.puesto;
    const extra = { POR: [-20, 8, -8, -20], DEF: [-8, 9, -3, -6], MED: [1, -2, 3, 4], DEL: [9, -12, 5, 7] }[puesto];      // ataque, defensa, velocidad, regate
    const mas = b.mas || {};
    return extra.map((x, i) => {
      const base = mediaEn(b, puesto, et) + x + ((b.aspecto >> (i * 3)) % 7) - 3 + (mas[['atq', 'def', 'vel', 'reg'][i]] || 0);
      const mult = objetoDe(b, puesto).mult;
      return Math.round(acotar(base * (mult && mult[i] || 1), 1, 180));
    });
  }

  /* Como en la referencia: cuatro niveles de carta, y las buenas van apareciendo según avanza la partida. */
  const NIVELES_SOBRE = { comun: [40, 70], inicial: [70, 80], epico: [75, 80], leyenda: [90, 99] };
  function probabilidadesSobre(m) {
    if (m.temporada <= 1) {
      if (m.jornada < 5) return { comun: 100, inicial: 0, epico: 0, leyenda: 0 };
      if (m.jornada < 26) return { comun: 70, inicial: 30, epico: 0, leyenda: 0 };
      return { comun: 60, inicial: 30, epico: 10, leyenda: 0 };
    }
    const leyenda = m.temporada === 2 ? 0.3 : m.temporada === 3 ? 0.6 : 0.9;
    return { comun: 60 - leyenda, inicial: 30, epico: 10, leyenda };
  }
  function sortearNivel(m) {
    const p = probabilidadesSobre(m);
    let tirada = azar(m) * 100;
    return Object.keys(p).find(k => (tirada -= p[k]) < 0) || 'comun';
  }

  /* El sobre deja sus cartas por decidir: cada una se ficha o se tritura. */
  function abrirSobre(m, e) {
    if (!e.sobres) return { error: 'No te quedan sobres.' };
    e.sobres--;
    const cartas = [];
    for (let i = 0; i < 3; i++) {
      const puesto = elegir(m, Object.keys(PUESTOS));
      if (e.suerte === undefined) {
        const nivel = sortearNivel(m), [de, hasta] = NIVELES_SOBRE[nivel];
        const b = crearBicho(m, puesto, de, 0.0001, entero(m, de, hasta));
        if (nivel === 'inicial') b.carta = 'plata';        // una «inicial» es de plata aunque llegue a 80
        cartas.push(b);
      } else {
        // Si pones tu porcentaje: esas cartas salen buenas, y una de cada cinco buenas es una estrella.
        const buena = azar(m) * 100 < e.suerte, tirada = azar(m);
        const [de, hasta] = buena ? NIVELES_SOBRE[tirada < 0.2 ? 'leyenda' : 'inicial'] : NIVELES_SOBRE.comun;
        // Las buenas, por la parte alta de su tramo.
        cartas.push(crearBicho(m, puesto, de, 0.04, entero(m, buena ? Math.ceil((de + hasta) / 2) : de, hasta)));
      }
    }
    e.porVer = (e.porVer || []).concat(cartas);
    return { cartas, bicho: cartas[0] };
  }
  const triturado = b => Math.max(200, Math.round(valor(b) * 0.35));
  const venta = b => Math.max(300, Math.round(valor(b) * 0.6));
  const compra = b => Math.round(valor(b) * 1.15);
  /* Decide la primera carta pendiente. */
  function decidirCarta(m, e, fichar) {
    const b = (e.porVer || [])[0];
    if (!b) return 'No quedan cartas.';
    if (fichar) {
      if (e.plantilla.length < MAX_PLANTILLA) e.plantilla.push(b);
      else if ((e.cofre || []).length < MAX_COFRE) (e.cofre = e.cofre || []).push(b);
      else return 'Plantilla y cofre llenos: tritura la carta.';
      anotarAlbum(e, b);
    } else {
      e.dinero += triturado(b);
      apunte(m, e, 'Carta triturada', triturado(b));
    }
    e.porVer.shift();
    return '';
  }


  /* Partidas de la primera versión (equipos de 7). */
  function migrar(m) {
    if (!m || ![1, 2, 3, 4, 5, 6, 7].includes(m.version)) return null;
    if (!m.sobresRef) { m.equipos.forEach(e => { if (e.suerte === 10) delete e.suerte; }); m.sobresRef = true; }
    if (!m.enMiles) {
      m.equipos.forEach(e => { e.dinero = Math.round((e.dinero || 0) * 25 / 3); });
      (m.pujas || []).forEach(p => { p.cantidad = Math.round(p.cantidad * 25 / 3); });
      m.enMiles = true;
    }
    if (m.version === 1) {
      m.equipos.forEach(e => {
        const base = Math.round(e.plantilla.reduce((s, b) => s + b.media, 0) / e.plantilla.length);
        e.formacion = '4-3-3';
        e.sobres = e.humano ? 3 : 0;
        ['DEF', 'DEF', 'DEF', 'MED', 'DEL'].forEach(p => e.plantilla.push(crearBicho(m, p, base)));
        autoAlinear(e);
      });
      m.version = 2;
    }
    if (m.version === 2) {
      m.semilla = m.semilla | 0;
      const adaptar = b => {
        const nombre = b.nombre, tipo = b.tipo;
        const esp = D.especies.filter(x => x.tipo === tipo && x.rareza < 3).sort((a, c) => Math.abs(a.base - b.media) - Math.abs(c.base - b.media))[b.aspecto % 6];
        poner(b, esp);
        b.nombre = nombre;
        b.aspecto = esp.rasgos;
        Object.assign(b, { mas: { atq: 0, def: 0, vel: 0, est: 0 }, objeto: '', entrenado: '', variocolor: false });
      };
      m.equipos.forEach(e => { e.plantilla.forEach(adaptar); prepararClub(m, e); });
      (m.mercado || []).forEach(adaptar);
      m.noticias = []; m.pujas = []; m.jugados = m.jugados || [];
      m.version = 3;
    }
    if (m.version === 3) {                                // los jugadores pasan a ser criaturas de Tuxemon
      const cambiar = b => {
        const tux = D.especies.filter(x => x.tux).sort((a, c) => (c.tipo === b.tipo) - (a.tipo === b.tipo) || Math.abs(a.base - b.media) - Math.abs(c.base - b.media));
        const esp = tux[b.aspecto % 4];
        poner(b, esp);
        b.aspecto = esp.rasgos;
      };
      m.equipos.forEach(e => { e.plantilla.forEach(cambiar); (e.cantera || []).forEach(cambiar); e.plantilla.forEach(b => anotarAlbum(e, b)); });
      (m.mercado || []).forEach(cambiar);
      m.version = 4;
    }
    // Ya no existe la Copa de la Liga: se retira de las partidas empezadas.
    if (m.copas) {
      m.copas = m.copas.filter(c => c.id !== 'copa');
      m.turnos = (m.turnos || []).filter(t => t.copa !== 'copa');
      if (m.ronda && m.ronda.copa === 'copa') { m.ronda = m.turnos.shift() || null; m.jugados = []; m.equipos.forEach(q => { q.listo = false; }); }
    }
    if (m.copas) m.copas.push(...C.nuevas().filter(n => !m.copas.some(c => c.id === n.id)));      // copas nuevas
    if (m.version === 4) {                                // llegan las copas
      crearExtranjeros(m);
      Object.assign(m, { copas: C.nuevas(), turnos: [], ronda: null, version: 5 });
    }
    if (m.version === 5) {                                // de 6 a 18 tipos (quien usó un prisma conserva el suyo)
      m.equipos.reduce((l, e) => l.concat(e.plantilla, e.cantera || [], e.porVer || [], e.cofre || []), (m.mercado || []).slice()).forEach(b => {
        const esp = D.especie(b.especie);
        if (esp && b.tipo === esp.tipo0) b.tipo = esp.tipo;
      });
      m.version = 6;
    }
    if (m.version === 6) {                                // las criaturas normales de Tuxemon pasan a tipo Normal
      m.equipos.reduce((l, e) => l.concat(e.plantilla, e.cantera || [], e.porVer || [], e.cofre || []), (m.mercado || []).slice()).forEach(b => {
        const esp = D.especie(b.especie);
        if (esp && esp.tipo1 && b.tipo === esp.tipo1) b.tipo = esp.tipo;
      });
      m.version = 7;
    }
    if (!m.roles) { m.equipos.forEach(fijarRoles); m.roles = 1; }
    if (nacionales(m).length < CLUBES.length && m.jornada === 0 && !m.ronda && !(m.jugados || []).length) ampliarLiga(m);
    if (m.mercado) {
      m.equipos.filter(e => e.humano).forEach((e, n) => {
        e.mercado = m.mercado.map(x => {
          const copia = JSON.parse(JSON.stringify(x));
          if (n) { copia.id = ++m.ultimoId; (m.pujas || []).forEach(p => { if (p.equipo === e.id && p.id === x.id) p.id = copia.id; }); }
          return copia;
        });
      });
      delete m.mercado;
    }
    return m;
  }

  function ventajaTipos(a, b) {
    const rivales = once(b).map(x => tiposDe(x.b));
    let v = 0;
    once(a).forEach(({ b: x }) => { v += rivales.filter(r => tiposDe(x).some(mio => r.some(t => TIPOS[mio].gana.includes(t)))).length; });
    return 1 + Math.min(v, 40) * 0.003;
  }

  /* El entrenador hace dos o tres cambios en la segunda parte: sale el más cansado y entra el mejor suplente de su puesto. */
  function cambiarUno(m, v) {
    const dentro = once(v), usados = new Set(dentro.map(x => x.b.id).concat(v.fuera));
    const salen = dentro.filter(x => x.puesto !== 'POR' && !v.entrados.has(x.b.id))
      .map(x => [x.b.energia - azar(m) * 25, x]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
    for (const x of salen) {
      const banco = v.plantilla.filter(b => !b.baja && !usados.has(b.id) && b.puesto === x.puesto)
        .sort((a, b) => rendimiento(enMega(b), x.puesto, x.et) - rendimiento(enMega(a), x.puesto, x.et));
      if (!banco.length) continue;
      v.titulares[x.hueco] = banco[0].id;
      v.fuera.push(x.b.id);
      v.entrados.add(banco[0].id);
      return { sale: x.b, entra: banco[0] };
    }
    return null;
  }

  function simularPartido(m, local, visitante) {
    const eq = [local, visitante];
    // Copia de cada equipo sobre la que se hacen los cambios: tu once no se toca.
    const v = eq.map(e => {
      const titulares = e.titulares.slice();
      once(e).forEach(x => { titulares[x.hueco] = x.b.id; });
      return Object.assign({}, e, { titulares, fuera: [], entrados: new Set() });
    });
    const f = [fuerza(v[0]), fuerza(v[1])];
    const vt = [ventajaTipos(local, visitante), ventajaTipos(visitante, local)];
    const plan = v.map(() => { const l = [55, 60, 65, 70, 75, 80], n = 2 + entero(m, 0, 1); return Array.from({ length: n }, () => l.splice(entero(m, 0, l.length - 1), 1)[0]); });
    const goles = [0, 0], cronica = [], cambios = [];
    for (let minuto = 5; minuto <= 90; minuto += 5) {
      for (let i = 0; i < 2; i++) {
        if (!plan[i].includes(minuto)) continue;
        const c = cambiarUno(m, v[i]);
        if (!c) continue;
        cambios.push({ minuto, equipo: eq[i].id, sale: c.sale.id, entra: c.entra.id, nSale: c.sale.nombre, nEntra: c.entra.nombre });
        f[i] = fuerza(v[i]);
      }
      for (let i = 0; i < 2; i++) {
        const o = 1 - i;
        const ataque = f[i].ataque * vt[i] * (i === 0 ? 1.05 + (local.estadio ? local.estadio.cesped * 0.012 : 0) : 1);
        const p = acotar(0.075 * Math.pow(ataque / Math.max(1, f[o].defensa), 1.5), 0.01, 0.3);
        if (azar(m) >= p) continue;
        const rematadores = once(v[i]).filter(x => x.puesto === 'DEL' || (x.puesto === 'MED' && azar(m) < 0.4));
        const autor = rematadores.length ? elegir(m, rematadores).b : null;
        goles[i]++;
        if (autor) autor.goles++;
        cronica.push({ minuto: minuto - entero(m, 0, 4), equipo: eq[i].id, autor: autor ? autor.nombre : 'En propia', id: autor && autor.id });
      }
    }
    cronica.sort((a, b) => a.minuto - b.minuto);
    return { local: local.id, visitante: visitante.id, goles, cronica, cambios };
  }

  const EVENTOS = [
    { texto: '{a} y {b} se han peleado en el vestuario.', opciones: [
      { texto: 'Multar a los dos (+€200K)', dinero: 200, moral: -12 },
      { texto: 'Cena de equipo (-€200K)', dinero: -200, moral: 8 } ] },
    { texto: '{a} dice que está enamorado y no rinde en los entrenamientos.', opciones: [
      { texto: 'Darle el día libre', energia: 15, moral: 8 },
      { texto: 'Que entrene el doble', media: 1, moral: -15, energia: -20 } ] },
    { texto: 'Un rival intenta convencer a {a} para que se vaya.', opciones: [
      { texto: 'Subirle la prima (-€300K)', dinero: -300, moral: 20 },
      { texto: 'Ignorarlo', moral: -20 } ] },
    { texto: 'Un patrocinador quiere a {a} en un anuncio.', opciones: [
      { texto: 'Aceptar (+€400K)', dinero: 400, energia: -30 },
      { texto: 'Rechazar y descansar', energia: 10 } ] }
  ];

  function resolverEvento(m, e, i) {
    const ev = e.evento;
    if (!ev) return;
    const op = EVENTOS[ev.tipo].opciones[i];
    e.dinero += op.dinero || 0;
    ev.ids.forEach(id => {
      const b = e.plantilla.find(x => x.id === id);
      if (!b) return;
      b.moral = acotar(b.moral + (op.moral || 0), 0, 100);
      b.energia = acotar(b.energia + (op.energia || 0), 0, 100);
      b.media = acotar(b.media + (op.media || 0), 1, tope(b));
    });
    e.evento = null;
  }

  const textoEvento = (e) => {
    const nombres = e.evento.ids.map(id => (e.plantilla.find(b => b.id === id) || { nombre: 'Alguien' }).nombre);
    return EVENTOS[e.evento.tipo].texto.replace('{a}', nombres[0]).replace('{b}', nombres[1]);
  };

  function fichar(m, e, id) {
    const i = e.mercado.findIndex(b => b.id === id);
    if (i < 0) return 'Ya no está disponible.';
    const b = e.mercado[i];
    if (sinSitio(e)) return 'Plantilla y cofre llenos: vende a alguien.';
    if (e.dinero < compra(b)) return 'No te llega el dinero.';
    e.dinero -= compra(b);
    apunte(m, e, 'Fichaje de ' + b.nombre, -compra(b));
    incorporar(e, b);
    anotarAlbum(e, b);
    e.mercado.splice(i, 1);
    return '';
  }

  const delCofreDe = (e, id) => (e.cofre || []).find(b => b.id === id);
  function vender(m, e, id) {
    const guardado = delCofreDe(e, id), lista = guardado ? e.cofre : e.plantilla, i = lista.findIndex(b => b.id === id);
    if (i < 0) return 'No está en tu plantilla.';
    if (!guardado && e.plantilla.length <= 11) return 'Necesitas al menos 11.';
    if (lista[i].cedido) return 'Está cedido: no es tuyo.';
    const [b] = lista.splice(i, 1);
    delete b.pacto; delete b.hablado; delete b.tera;
    if (e.teraDe === b.id) delete e.teraDe;
    if (esMega(b.objeto)) { e.objetos[b.objeto] = (e.objetos[b.objeto] || 0) + 1; b.objeto = ''; }
    e.dinero += venta(b);
    apunte(m, e, 'Venta de ' + b.nombre, venta(b));
    recomponer(e);
    return '';
  }

  /* ---- club: estadio, afición, álbum, correo, dinero ---- */
  const AREAS = {
    gradas: ['Gradas', 'Más aforo y más taquilla'], personal: ['Personal', 'El entrenamiento rinde más'],
    infraestructura: ['Infraestructura', 'Atrae mejores patrocinadores'], instalaciones: ['Instalaciones', 'Se recupera antes la energía'],
    cesped: ['Césped', 'Más ventaja en casa'], tienda: ['Tienda oficial', 'Ingresos por camisetas']
  };
  const NIVEL_MAX = 5;
  const FASES = ['Campo en ruinas', 'Campo de barrio', 'Estadio municipal', 'Estadio moderno', 'Gran estadio', 'Estadio de élite'];
  const PATROCINADORES = [['Bicis Colibrí', 0, 200], ['Lácteos La Vega', 4, 400], ['Talleres Orbital', 9, 700], ['Banco Faro', 16, 1100], ['Aerolíneas Cumbre', 23, 1600]];
  const nivelEstadio = e => Object.values(e.estadio).reduce((a, b) => a + b, 0);
  const fase = e => FASES[Math.min(5, Math.floor(nivelEstadio(e) / 6))];
  const aforo = e => 8000 + e.estadio.gradas * 6000;
  const patrocinador = e => PATROCINADORES.filter(p => nivelEstadio(e) + e.estadio.infraestructura + Math.floor(e.aficion / 25) >= p[1] + 2).pop() || PATROCINADORES[0];
  const BASE_AREA = { gradas: 2000, personal: 1500, infraestructura: 3000, instalaciones: 2500, cesped: 1200, tienda: 1800 };
  const costeArea = (e, k) => { const n = e.estadio[k]; return BASE_AREA[k] * [1, 2, 3.5, 6, 10, 10][n] + [10000, 20000, 30000, 35000, 40000, 40000][n]; };

  const anotarAlbum = (e, b) => { if (e.album && !e.album.includes(b.especie)) e.album.push(b.especie); };
  function carta(e, de, asunto, texto) {
    e.correo.unshift({ de, asunto, texto, leido: false });
    e.correo.length = Math.min(e.correo.length, 30);
  }
  function apunte(m, e, concepto, cantidad) {
    if (!e.libro) return;
    e.libro.unshift({ t: `T${m.temporada} J${m.jornada + 1}`, concepto, cantidad });
    e.libro.length = Math.min(e.libro.length, 60);
  }
  function prepararClub(m, e) {
    Object.assign(e, { estadio: { gradas: 0, personal: 0, infraestructura: 0, instalaciones: 0, cesped: 0, tienda: 0 }, aficion: 30,
      album: [], correo: [], redes: [], libro: [], cantera: [], medicinas: {}, objetos: {}, piedras: 0 });
    e.plantilla.forEach(b => anotarAlbum(e, b));
    for (let i = 0; i < 3; i++) e.cantera.push(juvenil(m));
  }
  function juvenil(m) {
    const b = crearBicho(m, elegir(m, Object.keys(PUESTOS)), 48);
    b.edad = entero(m, 15, 17);
    b.potencial = acotar(b.media + entero(m, 18, 38), b.media, 125);
    return b;
  }
  const MAX_CANTERA = 15;
  function bajarACantera(m, e, id) {
    const i = e.plantilla.findIndex(b => b.id === id);
    if (i < 0) return 'No está en tu plantilla.';
    if (e.plantilla[i].cedido) return 'Está cedido: no es tuyo.';
    if (e.plantilla.length <= 11) return 'Necesitas al menos 11.';
    if (e.cantera.length >= MAX_CANTERA) return 'La cantera está llena.';
    const [b] = e.plantilla.splice(i, 1);
    e.cantera.push(b);
    b.bajado = true;                              // no se va al cambiar de temporada
    recomponer(e);
    m.traspasos = (m.traspasos || []).filter(t => t.id !== id);
    return '';
  }

  function cofreACantera(e, id) {
    const i = (e.cofre || []).findIndex(b => b.id === id);
    if (i < 0) return 'No está en el cofre.';
    if (e.cantera.length >= MAX_CANTERA) return 'La cantera está llena.';
    const [b] = e.cofre.splice(i, 1);
    b.bajado = true;
    e.cantera.push(b);
    return '';
  }

  function echarDeCantera(e, id) {
    const i = e.cantera.findIndex(b => b.id === id);
    if (i < 0) return 'Ya no está en la cantera.';
    e.cantera.splice(i, 1);
    return '';
  }

  /* Cada jornada de liga la cantera entrena y juega su partido. Si no llegan a once, completan chavales sin ficha. */
  const RIVALES_FILIAL = ['Juvenil Marisma', 'Filial del Puerto', 'Cadetes del Valle', 'Atlético Promesas', 'Escuela Sierra', 'Juvenil Faro'];
  function jornadaFilial(m, e) {
    if (!e.cantera.length) return;
    e.cantera.forEach(b => { if (b.baja && --b.baja.n <= 0) delete b.baja; });
    const juegan = e.cantera.filter(b => !b.baja).sort((a, b) => b.media - a.media).slice(0, 11);
    const nivel = (juegan.reduce((s, b) => s + b.media, 0) + 48 * (11 - juegan.length)) / 11, rival = entero(m, 45, 60);
    const marcar = fuerza => { let n = 0; for (let i = 0; i < 6; i++) if (azar(m) < acotar(0.22 + fuerza / 100, 0.05, 0.6)) n++; return n; };
    const goles = [marcar(nivel - rival), marcar(rival - nivel)], dif = goles[0] - goles[1], autores = [];
    const rematan = juegan.filter(b => b.puesto === 'DEL' || b.puesto === 'MED');
    for (let i = 0; i < goles[0]; i++) if (rematan.length && azar(m) < 0.75) { const b = elegir(m, rematan); b.golesFilial = (b.golesFilial || 0) + 1; autores.push(b.nombre); }
    e.cantera.forEach(b => {
      const jugo = juegan.includes(b);
      if (jugo) { b.partidos = (b.partidos || 0) + 1; if (dif && azar(m) < 0.25) cambiarForma(b, Math.sign(dif)); }
      b.energia = 100;
      b.mas[elegir(m, ['atq', 'def', 'vel'])] += 1;                        // el entreno de la semana
      // Los jóvenes que juegan son los que más suben; los veteranos apenas.
      const sube = (b.edad < 22 ? 0.3 : b.edad < 26 ? 0.15 : 0.03) * (jugo ? 1 : 0.4);
      if (b.media - (b.forma || 0) < b.potencial && azar(m) < sube) b.media++;
      ceñir(b);
      if (evolucionar(b)) anotarAlbum(e, b);
    });
    e.filial = { rival: elegir(m, RIVALES_FILIAL), goles, autores };
  }

  /* Al acabar la temporada siguen los que bajaste y los jóvenes de 21 o menos; llega una hornada nueva. */
  function renovarCantera(m, e) {
    e.cantera.forEach(b => { b.edad++; cambiarForma(b, -(b.forma || 0)); b.golesFilial = b.partidos = 0; cumplirAnos(m, b, true); evolucionar(b); });
    const siguen = e.cantera.filter(b => b.bajado ? b.edad <= 36 : b.edad <= 21);
    const orden = siguen.sort((a, b) => !!b.bajado - !!a.bajado || b.potencial - a.potencial);
    e.cantera = orden.slice(0, MAX_CANTERA);
    for (let i = 0; i < 3 && e.cantera.length < MAX_CANTERA; i++) e.cantera.push(juvenil(m));
  }

  function subirJuvenil(m, e, id) {
    const i = e.cantera.findIndex(b => b.id === id);
    if (i < 0) return 'Ya no está en la cantera.';
    if (e.plantilla.length >= MAX_PLANTILLA) return 'Plantilla llena: vende a alguien.';
    const [b] = e.cantera.splice(i, 1);
    delete b.bajado;
    e.plantilla.push(b);
    anotarAlbum(e, b);
    return '';
  }
  function mejorarEstadio(m, e, k) {
    if (e.estadio[k] >= NIVEL_MAX) return 'Ya está al máximo.';
    const c = costeArea(e, k);
    if (e.dinero < c) return 'No te llega el dinero.';
    e.dinero -= c;
    e.estadio[k]++;
    e.aficion = acotar(e.aficion + 3, 0, 100);
    apunte(m, e, 'Obras: ' + AREAS[k][0], -c);
    return '';
  }

  /* ---- entrenamiento: una vez por jornada, gratis, según lo bien que salga el minijuego ---- */
  const claveJornada = m => m.temporada + '-' + m.jornada;
  function entrenar(m, e, id, stat, acierto) {
    const b = e.plantilla.find(x => x.id === id);
    if (!b) return { error: 'No está en tu plantilla.' };
    if (b.entrenado === claveJornada(m)) return { error: 'Ya ha entrenado esta jornada.' };
    b.entrenado = claveJornada(m);
    const puntos = acierto > 0.85 ? 3 : acierto > 0.6 ? 2 : acierto > 0.3 ? 1 : 0;
    b.mas[stat] = (b.mas[stat] || 0) + puntos;
    if (puntos >= 2) cambiarForma(b, 1);
    if (puntos && b.media - (b.forma || 0) < b.potencial && azar(m) < 0.25 * puntos + e.estadio.personal * 0.06) b.media++;
    ceñir(b);
    return { puntos, evolucion: evolucionar(b) };
  }

  /* Toda una línea entrena junta, una vez por jornada. */
  const STAT_LINEA = { POR: 'def', DEF: 'def', MED: 'vel', DEL: 'atq' };
  function entrenarLinea(m, e, puesto, acierto) {
    e.lineas = e.lineas || {};
    if (e.lineas[puesto] === claveJornada(m)) return { error: 'Esa línea ya ha entrenado esta jornada.' };
    e.lineas[puesto] = claveJornada(m);
    const puntos = acierto > 0.85 ? 3 : acierto > 0.55 ? 2 : acierto > 0.15 ? 1 : 0;
    const linea = e.plantilla.filter(b => b.puesto === puesto);
    let subidas = 0;
    linea.forEach(b => {
      b.mas[STAT_LINEA[puesto]] += puntos;
      if (puntos === 3) cambiarForma(b, 1);
      if (puntos && b.media - (b.forma || 0) < b.potencial && azar(m) < 0.08 * puntos) { b.media++; subidas++; }
      ceñir(b);
      if (evolucionar(b)) anotarAlbum(e, b);
    });
    return { puntos, jugadores: linea.length, subidas };
  }

  /* Entrena sin jugar todo lo que quede de la jornada: las líneas y cada jugador. El resultado sale a suertes, entre regular y muy bien. */
  function simularEntrenos(m, e, stat) {
    const suerte = () => 0.3 + azar(m) * 0.65;
    let lineas = 0, jugadores = 0, puntos = 0, subidas = 0;
    const antes = new Map(e.plantilla.map(b => [b.id, b.media]));
    Object.keys(STAT_LINEA).forEach(p => { if (!entrenarLinea(m, e, p, suerte()).error) lineas++; });
    e.plantilla.forEach(b => {
      const r = entrenar(m, e, b.id, stat, suerte());
      if (!r.error) { jugadores++; puntos += r.puntos; }
    });
    e.plantilla.forEach(b => { if (b.media > antes.get(b.id)) subidas++; });
    return { lineas, jugadores, puntos, subidas };
  }

  /* ---- cofre: reservas que no cobran ni juegan ---- */
  const MAX_COFRE = 40;
  /* ---- sueldos: negociar a la baja y peticiones de subida ---- */
  const pactar = (b, f) => { b.pacto = Math.round(acotar((b.pacto || 1) * f, 0.5, 2) * 100) / 100; };
  const momento = m => m.temporada * 100 + m.jornada;
  const puedeHablar = (m, b) => !b.hablado || momento(m) - b.hablado >= 5;
  const OFERTAS = { poco: { factor: 0.9, base: 0.6, enfado: 8, pena: 3 }, mucho: { factor: 0.75, base: 0.3, enfado: 16, pena: 8 } };
  /* Las posibilidades de que acepte cobrar menos: ayudan el buen ánimo, la edad y jugar poco. */
  function ganasDeAceptar(e, b, tipo) {
    const papel = papelDe(e, b);
    return acotar(OFERTAS[tipo].base + (b.moral - 70) / 100 + (b.edad >= 31 ? 0.2 : b.edad <= 21 ? 0.1 : 0) +
      (papel === 'suplente' || papel === 'rotacion' ? 0.15 : papel === 'estrella' ? -0.15 : 0), 0.05, 0.9);
  }
  function negociar(m, e, id, tipo) {
    const b = e.plantilla.find(x => x.id === id), o = OFERTAS[tipo];
    if (!b || !o) return { error: 'No está en tu plantilla.' };
    if (b.cedido) return { error: 'Está cedido: su sueldo no se negocia.' };
    if (!puedeHablar(m, b)) return { error: 'Ya habéis hablado hace poco.' };
    b.hablado = momento(m);
    if (azar(m) < ganasDeAceptar(e, b, tipo)) {
      pactar(b, o.factor);
      b.moral = acotar(b.moral - o.pena, 0, 100);
      return { acepta: true, texto: `«De acuerdo, míster. Por el equipo». ${b.nombre} pasa a cobrar ${eur(sueldo(b))}.` };
    }
    b.moral = acotar(b.moral - o.enfado, 0, 100);
    if (!e.pide && azar(m) < 0.3) {
      e.pide = { id: b.id, pct: 15, desde: momento(m) };
      return { acepta: false, texto: `«¿Que cobre menos? Todo lo contrario». ${b.nombre} pide ahora una subida del 15 %.` };
    }
    return { acepta: false, texto: `«Ni hablar». A ${b.nombre} no le ha sentado bien.` };
  }
  /* Contestar a quien pide una subida: 'si', 'medio' (proponer la mitad) o 'no'. */
  function responderSubida(m, e, como) {
    const p = e.pide, b = p && e.plantilla.find(x => x.id === p.id);
    delete e.pide;
    if (!b) return { error: 'Ya no está en el equipo.' };
    b.hablado = momento(m);
    if (como === 'si') { pactar(b, 1 + p.pct / 100); b.moral = acotar(b.moral + 12, 0, 100); return { texto: `${b.nombre} firma encantado: cobra ${eur(sueldo(b))}.` }; }
    if (como === 'medio' && azar(m) < 0.6) { pactar(b, 1 + p.pct / 200); b.moral = acotar(b.moral + 3, 0, 100); return { texto: `${b.nombre} acepta la mitad: cobra ${eur(sueldo(b))}.` }; }
    b.moral = acotar(b.moral - (como === 'medio' ? 10 : 15), 0, 100);
    return { texto: `${b.nombre} se marcha enfadado del despacho.` };
  }
  /* Tras cada jornada de liga, a veces alguien que está jugando bien llama a la puerta. */
  function pedirSubida(m, e) {
    if (e.pide) { responderSubida(m, e, 'no'); return; }
    if (azar(m) >= 0.15) return;
    const candidatos = e.plantilla.filter(b => !b.cedido && b.objeto !== 'escama' && e.titulares.includes(b.id) && puedeHablar(m, b) && (b.moral >= 70 || b.forma > 0 || b.goles > 2));
    if (!candidatos.length) return;
    const b = candidatos[Math.floor(azar(m) * candidatos.length)];
    e.pide = { id: b.id, pct: [10, 15, 20, 30][Math.floor(azar(m) * 4)], desde: momento(m) };
  }

  /* ---- cesiones: hasta final de temporada ---- */
  const MAX_CESIONES = 3;
  const cuotaCesion = b => Math.max(50, Math.round(valor(b) * 0.1));
  const cuotaPrestamo = b => Math.max(50, Math.round(valor(b) * 0.05));
  const cedidosA = e => e.plantilla.filter(b => b.cedido);
  const prestadosDe = (m, e) => m.equipos.reduce((l, q) => l.concat(q.plantilla.filter(b => b.cedido && b.cedido.de === e.id).map(b => ({ b, en: q }))), []);
  /* Los rivales no ceden a sus tres mejores ni se quedan con menos de trece. */
  function cedible(rival, b) {
    return !rival.humano && !b.cedido && rival.plantilla.length > 12 &&
      rival.plantilla.slice().sort((x, y) => y.media - x.media).indexOf(b) >= 3;
  }
  function pedirCesion(m, e, deId, id) {
    const rival = m.equipos[deId], b = rival && rival.plantilla.find(x => x.id === id);
    if (!b || rival.humano) return 'No se puede.';
    if (!cedible(rival, b)) return 'Su club no quiere cederlo.';
    if (cedidosA(e).length >= MAX_CESIONES) return 'Ya tienes tres cedidos.';
    if (e.plantilla.length >= MAX_PLANTILLA) return 'Plantilla llena: vende a alguien.';
    const cuota = cuotaCesion(b);
    if (e.dinero < cuota) return 'No te llega el dinero.';
    e.dinero -= cuota;
    rival.plantilla.splice(rival.plantilla.indexOf(b), 1);
    autoAlinear(rival);
    delete b.pacto; delete b.hablado;
    b.cedido = { de: deId };
    e.plantilla.push(b); anotarAlbum(e, b);
    apunte(m, e, 'Cesión: ' + b.nombre, -cuota);
    return '';
  }
  /* Prestar un jugador tuyo a un club de la máquina: no cobra de ti y vuelve más hecho. */
  function prestar(m, e, id) {
    const guardado = delCofreDe(e, id), b = guardado || e.plantilla.find(x => x.id === id);
    if (!b) return { error: 'No está en tu plantilla.' };
    if (b.cedido) return { error: 'Está cedido: no es tuyo.' };
    if (!guardado && e.plantilla.length <= 11) return { error: 'Necesitas al menos 11.' };
    if (prestadosDe(m, e).length >= MAX_CESIONES) return { error: 'Ya tienes tres jugadores cedidos.' };
    const destinos = nacionales(m).filter(q => !q.humano && q.plantilla.length < MAX_PLANTILLA);
    if (!destinos.length) return { error: 'Nadie lo quiere ahora.' };
    const destino = destinos[Math.floor(azar(m) * destinos.length)], cuota = cuotaPrestamo(b);
    const lista = guardado ? e.cofre : e.plantilla;
    lista.splice(lista.indexOf(b), 1);
    if (e.titulares.includes(b.id)) recomponer(e);
    delete b.pacto; delete b.hablado;
    b.cedido = guardado ? { de: e.id, cofre: true } : { de: e.id };
    destino.plantilla.push(b);
    autoAlinear(destino);
    e.dinero += cuota;
    apunte(m, e, 'Cedido: ' + b.nombre, cuota);
    return { destino, cuota };
  }
  /* Cada cedido vuelve a su club. Con «mejora», los que estaban fuera vuelven con más media. */
  function devolverCesiones(m, mejora, solo) {
    const vuelven = [];
    m.equipos.forEach(q => q.plantilla.forEach(b => { if (b.cedido && (solo === undefined || q.id === solo || b.cedido.de === solo)) vuelven.push({ b, q }); }));
    vuelven.forEach(({ b, q }) => {
      const dueno = m.equipos[b.cedido.de];
      q.plantilla.splice(q.plantilla.indexOf(b), 1);
      if (q.titulares.includes(b.id)) recomponer(q);
      // Quien salió del cofre vuelve a él, si queda sitio.
      const alCofreOtraVez = b.cedido.cofre && (dueno.cofre || []).length < MAX_COFRE;
      delete b.cedido; delete b.pacto; delete b.hablado;
      (alCofreOtraVez ? (dueno.cofre = dueno.cofre || []) : dueno.plantilla).push(b);
      if (!dueno.humano) { autoAlinear(dueno); return; }
      if (!mejora) return;
      const antes = b.media;
      const sube = b.edad <= 23 ? 1 + Math.floor(azar(m) * 3) : b.edad <= 29 ? Math.floor(azar(m) * 2) : 0;
      b.media = Math.max(b.media, Math.min(b.potencial, b.media + sube));
      ceñir(b);
      carta(dueno, q.nombre, 'Vuelve ' + b.nombre, b.media > antes ? `Vuelve de la cesión con ${b.media} de media (antes ${antes}).` : 'Vuelve de la cesión.');
    });
  }

  /* ---- peticiones de traspaso: el jugador pide salir y, si quiere, elige destino ---- */
  const PLAZO_TRASPASO = 3;
  const quiereIrse = (m, id) => (m.traspasos || []).find(t => t.id === id);
  const nivelDe = e => e.plantilla.reduce((s, b) => s + b.media, 0) / e.plantilla.length;
  const jugadorDe = (m, t) => m.equipos[t.de].plantilla.find(b => b.id === t.id);
  /* Quita a un jugador de un club y lo pone en otro. */
  function mover(m, b, de, a) {
    de.plantilla.splice(de.plantilla.indexOf(b), 1);
    if (!de.humano || de.titulares.includes(b.id)) recomponer(de);
    delete b.pacto; delete b.hablado; delete b.papel; delete b.hablaRol; delete b.rechazos;
    a.plantilla.push(b);
    if (a.humano) anotarAlbum(a, b); else autoAlinear(a);
  }
  /* Anota la petición y avisa al que le toca: a su club y al que quiere ir. */
  function abrirTraspaso(m, b, de, a) {
    m.traspasos = m.traspasos || [];
    const t = { id: b.id, de: de.id, a: a ? a.id : null, desde: momento(m), liberado: !de.humano };
    m.traspasos.push(t);
    if (de.humano) carta(de, b.nombre, 'Quiero salir', a ? `Míster, quiero irme al ${a.nombre}. Le pido que me deje salir.` : 'Míster, necesito un cambio de aires. Pido el traspaso.');
    if (a && a.humano) carta(a, b.nombre, 'Quiero jugar en tu equipo', `Juego en el ${de.nombre} y quiero irme con vosotros. Cuesto ${eur(valor(b))}.`);
    return t;
  }
  const elegible = (m, b) => !b.cedido && b.objeto !== 'escama' && !quiereIrse(m, b.id);
  /* Tras cada jornada de liga: caducan las viejas y puede llegar alguna nueva. */
  function pedirTraspasos(m, quienes) {
    m.traspasos = m.traspasos || [];
    if (!quienes || !quienes.length) m.traspasos = m.traspasos.filter(t => {
      const b = jugadorDe(m, t);
      if (!b || b.cedido) return false;
      if (momento(m) - t.desde < PLAZO_TRASPASO) return true;
      if (m.equipos[t.de].humano) b.moral = acotar(b.moral - 15, 0, 100);
      return false;
    });
    const suerte = l => l[Math.floor(azar(m) * l.length)];
    (quienes || nacionales(m).filter(e => e.humano)).forEach(e => {
      // Uno de los tuyos pide salir: casi siempre porque está a disgusto, a veces porque se le queda pequeño el club.
      if (!m.traspasos.some(t => t.de === e.id) && e.plantilla.length > 11) {
        const mios = e.plantilla.filter(b => elegible(m, b));
        const hartos = mios.filter(b => b.moral < 40), grandes = mios.filter(b => b.media >= nivelDe(e) + 6);
        const b = hartos.length && azar(m) < 0.3 ? suerte(hartos) : grandes.length && azar(m) < 0.05 ? suerte(grandes) : null;
        if (b) {
          const otros = nacionales(m).filter(q => q !== e), mejores = otros.filter(q => nivelDe(q) > nivelDe(e));
          abrirTraspaso(m, b, e, azar(m) < 0.7 ? suerte(mejores.length ? mejores : otros) : null);
        }
      }
      // Alguien de fuera quiere venir a tu equipo.
      if (!m.traspasos.some(t => t.a === e.id && !m.equipos[t.de].humano) && azar(m) < 0.1) {
        const clubes = nacionales(m).filter(q => !q.humano && q.plantilla.length > 12 && nivelDe(q) < nivelDe(e) + 8);
        if (!clubes.length) return;
        const de = suerte(clubes), suyos = de.plantilla.filter(b => elegible(m, b) && b.media <= nivelDe(e) + 12);
        if (suyos.length) abrirTraspaso(m, suerte(suyos), de, e);
      }
    });
  }
  /* Contesta el dueño: 'salir', 'convencer' o 'no'. */
  function responderTraspaso(m, e, id, como) {
    const t = quiereIrse(m, id), b = t && t.de === e.id && jugadorDe(m, t);
    if (!b) return { error: 'Esa petición ya no está.' };
    const quitar = () => { m.traspasos.splice(m.traspasos.indexOf(t), 1); };
    if (como === 'convencer') {
      if (t.hablado) return { error: 'Ya lo has intentado.' };
      t.hablado = true;
      if (azar(m) < 0.6) {
        pactar(b, 1.2); b.moral = acotar(b.moral + 15, 0, 100); quitar();
        return { texto: `${b.nombre} se queda. Ahora cobra ${eur(sueldo(b))}.` };
      }
      b.moral = acotar(b.moral - 5, 0, 100);
      return { texto: `${b.nombre} no cambia de idea.` };
    }
    if (como === 'no') {
      b.moral = acotar(b.moral - 25, 0, 100); quitar();
      return { texto: `${b.nombre} se queda a la fuerza, y muy molesto.` };
    }
    if (e.plantilla.length <= 11) return { error: 'Necesitas al menos 11.' };
    const destino = t.a === null ? null : m.equipos[t.a];
    if (destino && destino.humano) {
      t.liberado = true; t.desde = momento(m);
      carta(destino, e.nombre, 'Puedes ficharlo', `Dejamos salir a ${b.nombre} por ${eur(valor(b))}. La decisión es vuestra.`);
      return { texto: `Has avisado al ${destino.nombre}: se irá cuando lo fiche.` };
    }
    const libres = nacionales(m).filter(q => !q.humano && q.plantilla.length < MAX_PLANTILLA);
    const nuevo = destino || libres[Math.floor(azar(m) * libres.length)];
    if (!nuevo) return { error: 'Nadie lo quiere ahora.' };
    const precio = valor(b);
    quitar(); mover(m, b, e, nuevo);
    e.dinero += precio; apunte(m, e, 'Traspaso: ' + b.nombre, precio);
    return { texto: `${b.nombre} se va al ${nuevo.nombre} por ${eur(precio)}.` };
  }
  /* Contesta el club al que quiere ir: ficharlo o decir que no. */
  function ficharTraspaso(m, e, id, fichar) {
    const t = quiereIrse(m, id), b = t && t.a === e.id && jugadorDe(m, t);
    if (!b) return { error: 'Ya no está disponible.' };
    if (!fichar) { m.traspasos.splice(m.traspasos.indexOf(t), 1); return { texto: `Le has dicho que no a ${b.nombre}.` }; }
    if (!t.liberado) return { error: 'Su club todavía no le deja salir.' };
    if (sinSitio(e)) return { error: 'Plantilla y cofre llenos: vende a alguien.' };
    const precio = valor(b), dueno = m.equipos[t.de];
    if (e.dinero < precio) return { error: 'No te llega el dinero.' };
    if (dueno.humano && dueno.plantilla.length <= 11) return { error: 'Su club se quedaría sin once.' };
    m.traspasos.splice(m.traspasos.indexOf(t), 1);
    mover(m, b, dueno, e);
    if (e.plantilla.length > MAX_PLANTILLA) { e.plantilla.splice(e.plantilla.indexOf(b), 1); (e.cofre = e.cofre || []).push(b); }
    e.dinero -= precio; apunte(m, e, 'Fichaje: ' + b.nombre, -precio);
    if (dueno.humano) { dueno.dinero += precio; apunte(m, dueno, 'Traspaso: ' + b.nombre, precio); carta(dueno, e.nombre, 'Traspaso cerrado', `${b.nombre} ya es nuestro. Os ingresamos ${eur(precio)}.`); }
    b.moral = 90;
    return { texto: `¡${b.nombre} ya es tuyo!` };
  }

  /* ---- ofertas de otros clubes por tus jugadores ---- */
  const PLAZO_OFERTA = 3;
  const ORIGEN = { liga: { de: 0.9, a: 1.15, texto: 'de tu liga' }, champions: { de: 1.1, a: 1.4, texto: 'de la Champions' }, fuera: { de: 1, a: 1.25, texto: 'de otra liga' } };
  const origenDe = q => !q.extranjero ? 'liga' : C.DE_FUERA.champions.includes(q.nombre) ? 'champions' : 'fuera';
  /* Un club quiere a un jugador si le mejora ese puesto y está a su alcance: ni le sobra ni le queda enorme. */
  function loNecesita(q, b) {
    const suyos = once(q).filter(x => x.puesto === b.puesto).map(x => x.b.media);
    return suyos.length > 0 && b.media > Math.min(...suyos) && b.media <= nivelDe(q) + 12 && b.media >= nivelDe(q) - 4;
  }
  function llegarOfertas(m, quienes) {
    m.ofertas = m.ofertas || [];
    if (!quienes || !quienes.length) m.ofertas = m.ofertas.filter(o => momento(m) - o.desde < PLAZO_OFERTA && m.equipos[o.de].plantilla.some(b => b.id === o.id));
    (quienes || m.equipos.filter(e => e.humano)).forEach(e => {
      // De vez en cuando, y nunca dos a la vez para la misma cuenta.
      if (m.ofertas.some(o => o.de === e.id) || e.plantilla.length <= 11 || azar(m) >= 0.1) return;
      const compradores = m.equipos.filter(q => !q.humano && !q.segunda);
      const tipos = [...new Set(compradores.map(origenDe))], origen = tipos[Math.floor(azar(m) * tipos.length)];
      const posibles = [];
      compradores.filter(q => origenDe(q) === origen).forEach(q => e.plantilla.forEach(b => {
        if (!b.cedido && b.objeto !== 'escama' && !quiereIrse(m, b.id) && loNecesita(q, b)) posibles.push([q, b]);
      }));
      if (!posibles.length) return;
      const [q, b] = posibles[Math.floor(azar(m) * posibles.length)], r = ORIGEN[origen];
      const precio = Math.max(300, Math.round(valor(b) * (r.de + azar(m) * (r.a - r.de)) / 100) * 100);
      m.ofertas.push({ id: b.id, de: e.id, a: q.id, precio, origen, desde: momento(m) });
      carta(e, q.nombre, 'Oferta por ' + b.nombre, `Somos un club ${r.texto} y necesitamos a alguien como ${b.nombre}. Ofrecemos ${eur(precio)}.`);
    });
  }
  /* Contesta el dueño: 'vender', 'pedir' (un 15 % más, una sola vez) o 'no'. */
  function responderOferta(m, e, id, como) {
    const o = (m.ofertas || []).find(x => x.id === id && x.de === e.id), b = o && e.plantilla.find(x => x.id === id);
    if (!b) return { error: 'Esa oferta ya no está.' };
    const q = m.equipos[o.a], quitar = () => { m.ofertas.splice(m.ofertas.indexOf(o), 1); };
    if (como === 'no') { quitar(); return { texto: `Has rechazado la oferta del ${q.nombre}.` }; }
    if (como === 'pedir') {
      if (o.regateada) return { error: 'Ya has pedido más.' };
      o.regateada = true;
      const nuevo = Math.round(o.precio * 1.15 / 100) * 100;
      // Cuanto más por encima de su valor, menos probable que traguen.
      if (azar(m) < (nuevo <= valor(b) * 1.25 ? 0.7 : nuevo <= valor(b) * 1.45 ? 0.45 : 0.2)) { o.precio = nuevo; return { texto: `El ${q.nombre} sube a ${eur(nuevo)}.` }; }
      quitar();
      return { texto: `Al ${q.nombre} le parece demasiado y retira la oferta.` };
    }
    if (e.plantilla.length <= 11) return { error: 'Necesitas al menos 11.' };
    if (b.cedido) return { error: 'Está cedido: no es tuyo.' };
    quitar();
    if (b.objeto) { e.objetos[b.objeto] = (e.objetos[b.objeto] || 0) + 1; b.objeto = ''; }
    delete b.tera; if (e.teraDe === b.id) delete e.teraDe;
    m.traspasos = (m.traspasos || []).filter(t => t.id !== b.id);
    // El comprador deja libre al peor de ese puesto para hacerle sitio.
    const sale = q.plantilla.filter(x => x.puesto === b.puesto && !x.cedido).sort((x, y) => x.media - y.media)[0];
    if (sale && q.plantilla.length >= 16) q.plantilla.splice(q.plantilla.indexOf(sale), 1);
    mover(m, b, e, q);
    e.dinero += o.precio; apunte(m, e, 'Traspaso: ' + b.nombre, o.precio);
    m.noticias.unshift(`El ${q.nombre} ficha a ${b.nombre} (${e.nombre}) por ${eur(o.precio)}.`);
    return { texto: `${b.nombre} se va al ${q.nombre} por ${eur(o.precio)}.` };
  }

  /* ---- el nivel de los clubes de la máquina ----
     Uno pelea el título, otro el 4.º puesto, otro el 8.º y dos la permanencia, medidos contra tus cuentas.
     «sitio» es cuántas cuentas deberían quedar por delante; «aparte», lo mínimo que se separa de la cuenta
     del medio, para que también haya diferencias cuando todas tenéis la misma media. */
  const NIVELES_IA = [
    { meta: 'el título', sitio: 0, mas: 3, aparte: 6 }, { meta: 'el 4.º puesto', sitio: 2, mas: 0, aparte: 3 }, { meta: 'el 8.º puesto', sitio: 5, mas: 0, aparte: 1 },
    { meta: 'no descender', sitio: 12, mas: -1, aparte: -5 }, { meta: 'no descender', sitio: 13, mas: -2, aparte: -6 }];
  const mediaOnce = e => { const l = once(e); return l.reduce((s, x) => s + x.b.media, 0) / (l.length || 1); };
  function ajustarRivales(m) {
    const cuentas = m.equipos.filter(e => e.humano).map(mediaOnce).sort((a, b) => b - a);
    const clave = m.temporada + ':' + cuentas.length;
    if (!cuentas.length || m.rivalesDe === clave) return false;
    m.rivalesDe = clave;
    // Con menos cuentas que puestos, el sitio se reparte en proporción.
    const de = sitio => Math.min(cuentas.length - 1, Math.round(sitio * Math.min(1, (cuentas.length - 1) / 14)));
    // El que ya era más fuerte sigue siendo el que va a por el título.
    nacionales(m).filter(e => !e.humano).sort((a, b) => mediaOnce(b) - mediaOnce(a) || a.id - b.id).slice(0, NIVELES_IA.length).forEach((e, i) => {
      const n = NIVELES_IA[i], cedidos = e.plantilla.filter(b => b.cedido);
      const porSitio = cuentas[de(n.sitio)] + n.mas, porMedio = cuentas[Math.floor(cuentas.length / 2)] + n.aparte;
      ponerMedia(m, e, acotar(Math.round((n.aparte > 0 ? Math.max : Math.min)(porSitio, porMedio)), 1, 125), true);
      delete e.mediaPuesta;
      e.plantilla.push(...cedidos);
      autoAlinear(e);
      fijarRoles(e);
      e.meta = n.meta;
      m.traspasos = (m.traspasos || []).filter(t => t.de !== e.id);
    });
    return true;
  }

  /* ---- reiniciar todo: liga nueva con las mismas cuentas ---- */
  /* La media que se pidió al crear la cuenta. Si es de antes de apuntarse, la de sus once mejores de salida:
     no se guarda quiénes eran, pero nacieron seguidos, así que son el tramo de 16 números con más jugadores. */
  function mediaPedida(e) {
    if (e.mediaPuesta) return e.mediaPuesta;
    const l = e.plantilla.concat(e.cofre || []).sort((a, b) => a.id - b.id);
    let salida = [];
    l.forEach(x => { const tramo = l.filter(b => b.id >= x.id && b.id < x.id + 16); if (tramo.length > salida.length) salida = tramo; });
    const once = salida.map(b => b.media).sort((a, b) => b - a).slice(0, 11);
    return Math.round(once.reduce((s, v) => s + v, 0) / once.length);
  }
  const SOBRES_REINICIO = 4;
  function reiniciarTodo(m, semilla) {
    const n = nuevoMundo(semilla);
    // Los clubes de la máquina conservan el nombre y el escudo que les hayas puesto.
    m.equipos.forEach(q => {
      const d = n.equipos[q.id];
      if (d && !q.humano && !q.extranjero) Object.assign(d, { nombre: q.nombre, color: q.color }, q.escudo ? { escudo: q.escudo } : {});
    });
    const cuentas = m.equipos.filter(q => q.humano);
    cuentas.forEach(q => {
      const d = n.equipos[q.id];
      estrenar(n, d, q.nombre, q.color, q.pin);
      if (q.escudo) d.escudo = q.escudo;
      if (q.suerte !== undefined) d.suerte = q.suerte;
      empezarCon(d, q.formacion);
      d.sobres = SOBRES_REINICIO;
    });
    cuentas.forEach(q => {
      const gran = q.rival === null || q.rival === undefined ? null : m.equipos[q.rival];
      const nuevo = gran && n.equipos.find(x => x.nombre === gran.nombre);
      if (nuevo) n.equipos[q.id].rival = nuevo.id;
    });
    return n;
  }

  function alCofre(e, id) {
    const i = e.plantilla.findIndex(b => b.id === id);
    if (i < 0) return 'No está en tu plantilla.';
    if (e.plantilla[i].cedido) return 'Está cedido: no es tuyo.';
    if (e.plantilla.length <= 11) return 'Necesitas al menos 11.';
    if ((e.cofre || []).length >= MAX_COFRE) return 'El cofre está lleno.';
    (e.cofre = e.cofre || []).push(e.plantilla.splice(i, 1)[0]);
    recomponer(e);
    return '';
  }
  function delCofre(e, id) {
    const i = (e.cofre || []).findIndex(b => b.id === id);
    if (i < 0) return 'No está en el cofre.';
    if (e.plantilla.length >= MAX_PLANTILLA) return 'Plantilla llena: guarda a alguien antes.';
    e.plantilla.push(e.cofre.splice(i, 1)[0]);
    return '';
  }

  /* ---- códigos secretos: una vez por cuenta ---- */
  const CODIGOS = {
    VESTUARIO: ['€1,0M para el club', e => { e.dinero += 1000; }],
    ARBITRO: ['Un sobre de regalo', e => { e.sobres++; }],
    BOTIQUIN: ['Lesiones curadas', e => { e.plantilla.forEach(b => { delete b.baja; b.energia = 100; }); }],
    FAUNAGOL: ['La afición se vuelca', e => { e.aficion = 100; e.plantilla.forEach(b => { b.moral = 100; }); }]
  };
  function canjear(e, texto) {
    const k = String(texto).trim().toUpperCase();
    if (!CODIGOS[k]) return { error: 'Ese código no existe.' };
    e.codigos = e.codigos || [];
    if (e.codigos.includes(k)) return { error: 'Ya lo has usado.' };
    e.codigos.push(k);
    CODIGOS[k][1](e);
    return { premio: CODIGOS[k][0] };
  }

  /* ---- tienda ---- */
  /* nombre, efecto, precio y lo que hace al usarlo. Las cinco primeras suben estadísticas para siempre. */
  /* nombre, efecto, precio y lo que hace al usarlo. Las cinco primeras suben estadísticas para siempre. */
  const MEDICINAS = {
    proteina: ['Proteína', '+3 de ataque', 5000, { atq: 3 }], hierro: ['Hierro', '+3 de defensa', 5000, { def: 3 }],
    carburante: ['Carburante', '+3 de velocidad', 5000, { vel: 3 }], vitamina: ['Más PS', '+3 de estamina', 5000, { est: 3 }],
    zinc: ['Zinc', '+3 de regate', 5000, { reg: 3 }],
    caramelo: ['Caramelo Raro', '+1 de media, aunque pase su límite', 10000, { atq: 1, def: 1, vel: 1, est: 1 }],
    pocion: ['Poción', 'Recupera un 25 % de energía', 3000, { energia: 25 }],
    superpocion: ['Superpoción', 'Recupera un 50 % de energía', 5000, { energia: 50 }],
    hiperpocion: ['Hiperpoción', 'Recupera toda la energía', 9000, { energia: 100 }],
    zidra: ['Baya Zidra', 'Quita una jornada de lesión', 3000, { cura: 1 }],
    revivir: ['Revivir', 'Cura del todo una lesión', 8000, { cura: 99 }],
    cristalz: ['Cristal Z', '+10 de media', 50000, { media: 10 }],
    piedrafuego: ['Piedra Fuego', 'Evoluciona a una criatura de tipo Fuego', 10000, { piedra: 'fuego' }],
    piedraagua: ['Piedra Agua', 'Evoluciona a una criatura de tipo Agua', 10000, { piedra: 'agua' }],
    piedratrueno: ['Piedra Trueno', 'Evoluciona a una criatura de tipo Eléctrico', 10000, { piedra: 'rayo' }],
    piedrahoja: ['Piedra Hoja', 'Evoluciona a una criatura de tipo Planta', 10000, { piedra: 'hoja' }],
    piedrahielo: ['Piedra Hielo', 'Evoluciona a una criatura de tipo Hielo', 10000, { piedra: 'hielo' }]
  };
  const DE_ESTADISTICA = ['proteina', 'hierro', 'carburante', 'vitamina', 'zinc', 'caramelo'];
  /* mult: [ataque, defensa, velocidad]; puesto: solo rinde en ese puesto; el resto son efectos de partido. */
  const ob = (nombre, efecto, precio, extra) => Object.assign({ nombre, efecto, precio }, extra);
  const OBJETOS = {
    // Los de la referencia, con sus efectos.
    panuelo: ob('Pañuelo Elección', '+10 % de velocidad', 10000, { mult: [1, 1, 1.1] }),
    casco: ob('Casco Dentado', '+10 % de defensa', 10000, { mult: [1, 1.1, 1] }),
    cinta: ob('Cinta Elección', '+10 % de ataque', 10000, { mult: [1.1, 1, 1] }),
    guantes: ob('Guante de Boxeo', 'Portero: +10 % de paradas', 10000, { mult: [1, 1.1, 1], puesto: 'POR' }),
    hierbamental: ob('Hierba Mental', '+10 % de regate', 10000, { mult: [1, 1, 1, 1.1] }),
    botasgruesas: ob('Botas Gruesas', '+10 % de regate', 10000, { mult: [1, 1, 1, 1.1] }),
    orbe: ob('Vidasfera', 'Juega en cualquier posición sin perder valoración, pero se cansa un 20 % más', 10000, { libre: true, gasto: 1.2 }),
    coraza: ob('Chaleco Asalto', '+10 % de defensa', 10000, { mult: [1, 1.1, 1] }),
    tarjetaroja: ob('Tarjeta Roja', 'Nunca le expulsan', 10000, {}),
    lente: ob('Gafas Elección', 'Más puntería en las tandas de penaltis (+5 %)', 10000, { penaltis: 0.05 }),
    espinilleras: ob('Banda Focus', 'No se lesiona nunca', 10000, { sano: true }),
    tentempie: ob('Restos', 'Gasta un 50 % menos de energía', 10000, { gasto: 0.5 }),
    escama: ob('Escama Corazón', 'Nunca pide irse ni una subida de sueldo', 15000, { fiel: true }),
    // Más objetos, con funciones parecidas.
    brazalete: ob('Cinta Fuerte', '+8 % de ataque', 8000, { mult: [1.08, 1, 1] }),
    gafassabias: ob('Gafas Especiales', '+8 % de ataque', 8000, { mult: [1.08, 1, 1] }),
    garraafilada: ob('Garra Afilada', '+7 % de ataque', 7000, { mult: [1.07, 1, 1] }),
    rocarey: ob('Roca del Rey', '+6 % de ataque', 6000, { mult: [1.06, 1, 1] }),
    lupa: ob('Lupa', '+5 % de ataque', 5000, { mult: [1.05, 1, 1] }),
    lentezoom: ob('Telescopio', '+7 % de ataque', 7000, { mult: [1.07, 1, 1] }),
    punteras: ob('Periscopio', 'Delantero: +16 % de ataque', 12000, { mult: [1.16, 1, 1], puesto: 'DEL' }),
    brujula: ob('Cinta Experto', 'Mediocentro: +8 % a todo', 12000, { mult: [1.08, 1.08, 1.08, 1.08], puesto: 'MED' }),
    muralla: ob('Gafas Protectoras', 'Defensa: +16 % de defensa', 12000, { mult: [1, 1.16, 1], puesto: 'DEF' }),
    polvometal: ob('Polvo Metálico', 'Portero: +16 % de defensa', 12000, { mult: [1, 1.16, 1], puesto: 'POR' }),
    seguro: ob('Seguro Debilidad', '+6 % de defensa y +4 % de ataque', 9000, { mult: [1.04, 1.06, 1] }),
    bolaferrea: ob('Bola Férrea', '+15 % de defensa, -10 % de velocidad', 9000, { mult: [1, 1.15, 0.9] }),
    garra: ob('Garra Rápida', '+7 % de velocidad', 7000, { mult: [1, 1, 1.07] }),
    polvoveloz: ob('Polvo Veloz', '+12 % de velocidad, -5 % de defensa', 9000, { mult: [1, 0.95, 1.12] }),
    botas: ob('Botón Escape', '+15 % de velocidad, -8 % de defensa', 10000, { mult: [1, 0.92, 1.15] }),
    amuleto: ob('Mineral Evolutivo', '+5 % a todo', 14000, { mult: [1.05, 1.05, 1.05, 1.05] }),
    toxisfera: ob('Toxisfera', '+15 % de ataque, pero se cansa un 50 % más', 9000, { mult: [1.15, 1, 1], gasto: 1.5 }),
    llamasfera: ob('Llamasfera', '+15 % de defensa, pero se cansa un 50 % más', 9000, { mult: [1, 1.15, 1], gasto: 1.5 }),
    lodonegro: ob('Lodo Negro', 'Gasta un 35 % menos de energía', 8000, { gasto: 0.65 }),
    campanaconcha: ob('Cascabel Concha', 'Recupera un 50 % más en el descanso', 6000, { descanso: 1.5 }),
    cantimplora: ob('Baya Aranja', 'Recupera el doble en el descanso', 8000, { descanso: 2 }),
    pila: ob('Baya Zanama', 'Sus técnicas cuestan un 30 % menos', 10000, { coste: 0.7 }),
    hierbaunica: ob('Hierba Única', 'Sus técnicas cuestan un 20 % menos', 7000, { coste: 0.8 }),
    metronomo: ob('Metrónomo', 'Sus técnicas son un 12 % más fuertes', 9000, { fuerza: 1.12 }),
    hierbapoder: ob('Hierba Poder', 'Sus técnicas son un 15 % más fuertes', 11000, { fuerza: 1.15 }),
    talisman: ob('Campana Alivio', 'Su forma nunca baja', 12000, { racha: true }),
    libro: ob('Huevo Suerte', 'Mejora el doble de rápido', 12000, { estudio: 2 }),
    repartir: ob('Repartir Experiencia', 'Mejora un 50 % más rápido', 8000, { estudio: 1.5 })
  };
  // Un potenciador por tipo (las claves «gema_» se mantienen por las partidas guardadas).
  const POTENCIADORES = { fuego: 'Carbón', agua: 'Agua Mística', hoja: 'Semilla Milagro', rayo: 'Imán', viento: 'Pico Afilado', roca: 'Piedra Dura', hielo: 'Antiderretir', tierra: 'Arena Fina', metal: 'Revestimiento Metálico', veneno: 'Flecha Venenosa', insecto: 'Polvo Plata', fuerza: 'Cinturón Negro', mente: 'Cuchara Torcida', espectro: 'Hechizo', sombra: 'Gafas de Sol', dragon: 'Colmillo Dragón', luz: 'Pluma Feérica', sonido: 'Pañuelo Seda' };
  Object.entries(TIPOS).forEach(([k, t]) => { OBJETOS['gema_' + k] = ob(POTENCIADORES[k], `Tipo ${t.nombre}: técnicas un 10 % más fuertes`, 10000, { fuerza: 1.1, tipo: k }); });

  /* Megapiedras: una por cada forma mega de cada especie. La clave es «mega:especie:forma». */
  const PRECIO_MEGAPIEDRA = 50000;
  const esMega = k => String(k || '').startsWith('mega:');
  const claveMega = (especie, k) => `mega:${especie}:${k || 0}`;
  const formasDe = esp => esp && esp.mega ? [esp.mega, ...(esp.mega.otras || [])] : [];
  function nombreMega(especie, k) {
    const esp = D.especie(especie), forma = formasDe(esp)[k || 0];
    if (!forma) return 'Megapiedra';
    const letra = / ([XYZ])$/.exec(forma.nombre || '');
    return esp.nombre.replace(/[aeiou]+$/i, '') + 'ita' + (letra ? ' ' + letra[1] : '') + (k && !letra ? ' ' + (Number(k) + 1) : '');
  }
  function datoObjeto(k) {
    if (!esMega(k)) return OBJETOS[k] || null;
    const [, especie, forma] = k.split(':'), id = Number.isNaN(Number(especie)) ? especie : Number(especie), esp = D.especie(id);
    return formasDe(esp)[forma] ? ob(nombreMega(id, Number(forma)), `${esp.nombre} megaevoluciona en los partidos`, PRECIO_MEGAPIEDRA, { mega: true }) : null;
  }
  const todasLasMegas = () => D.especies.filter(x => x.mega && !x.oculta).reduce((l, x) => l.concat(formasDe(x).map((f, k) => claveMega(x.id, k))), []);
  /* El objeto que de verdad le sirve a este jugador. */
  const objetoDe = (b, puesto) => {
    const o = OBJETOS[b.objeto];
    return o && (!o.puesto || o.puesto === (puesto || b.puesto)) && (!o.tipo || tiposDe(b).includes(o.tipo)) ? o : {};
  };
  const PRECIO_PIEDRA = 10000, PRECIO_SOBRE = 15000, ESPERA_GRATIS = 6 * 3600 * 1000;
  /* Un sobre gratis cada 6 horas de reloj; no se acumulan. Devuelve lo que falta para el siguiente. */
  function sobreGratis(e, ahora) {
    if (!e.gratis || e.gratis - ahora > ESPERA_GRATIS) e.gratis = ahora + ESPERA_GRATIS;
    else if (ahora >= e.gratis) { e.sobres++; e.gratis = ahora + ESPERA_GRATIS; }
    return e.gratis - ahora;
  }
  function comprar(m, e, clase, k) {
    const precio = clase === 'medicina' ? MEDICINAS[k][2] : clase === 'objeto' ? datoObjeto(k).precio : clase === 'piedra' ? PRECIO_PIEDRA : clase === 'tera' ? PRECIO_TERA : PRECIO_SOBRE;
    if (clase === 'tera' && e.teraOrbe) return 'Ya lo tienes: solo hay uno.';
    if (e.dinero < precio) return 'No te llega el dinero.';
    e.dinero -= precio;
    if (clase === 'medicina') e.medicinas[k] = (e.medicinas[k] || 0) + 1;
    else if (clase === 'objeto') e.objetos[k] = (e.objetos[k] || 0) + 1;
    else if (clase === 'piedra') e.piedras++;
    else if (clase === 'tera') e.teraOrbe = 1;
    else e.sobres++;
    apunte(m, e, 'Tienda', -precio);
    return '';
  }
  function usarMedicina(e, id, k) {
    const x = e.plantilla.find(y => y.id === id), hace = (MEDICINAS[k] || [])[3];
    if (x && hace && e.medicinas[k] && !DE_ESTADISTICA.includes(k)) {
      if (hace.energia) { if (x.energia >= 100) return { error: 'Ya tiene toda la energía.' }; x.energia = Math.min(100, x.energia + hace.energia); }
      else if (hace.cura) {
        if (!x.baja || x.baja.motivo !== 'lesión') return { error: 'No está lesionado.' };
        x.baja.n -= hace.cura;
        if (x.baja.n <= 0) x.baja = null;
      } else if (hace.media) {
        if (x.media >= 150) return { error: 'No puede subir más.' };
        endulzar(x, hace.media); ceñir(x);
      } else if (hace.piedra) {
        if (!tiposDe(x).includes(hace.piedra)) return { error: 'Esa piedra no es de su tipo.' };
        const evolucion = evolucionar(x, true);
        if (!evolucion) return { error: x.nombre + ' no puede evolucionar.' };
        e.medicinas[k]--; anotarAlbum(e, x);
        return { evolucion };
      }
      e.medicinas[k]--;
      return { evolucion: hace.media ? evolucionar(x) : null };
    }
    const b = e.plantilla.find(x => x.id === id);
    if (!b || !e.medicinas[k]) return { error: 'No te queda.' };
    e.medicinas[k]--;
    const veces = b.variocolor ? 3 : 1;
    Object.entries(MEDICINAS[k][3]).forEach(([s, n]) => { b.mas[s] = (b.mas[s] || 0) + n * veces; });
    if (k === 'caramelo') endulzar(b, veces);
    ceñir(b);
    return { evolucion: evolucionar(b) };
  }
  function usarPiedra(e, id) {
    const b = e.plantilla.find(x => x.id === id);
    if (!b || !e.piedras) return { error: 'No tienes piedras.' };
    const evolucion = evolucionar(b, true);
    if (!evolucion) return { error: b.nombre + ' no puede evolucionar.' };
    e.piedras--;
    anotarAlbum(e, b);
    return { evolucion };
  }
  function equipar(e, id, k) {
    const b = e.plantilla.find(x => x.id === id);
    if (!b) return 'No está en tu plantilla.';
    if (k && !e.objetos[k]) return 'No te queda.';
    if (esMega(k)) {
      if (!megasDe(b).some((f, i) => k === claveMega(b.especie, i))) return 'Esa megapiedra no es suya.';
      // Solo puede haber una megaevolución en el equipo: la otra piedra vuelve a la bolsa.
      e.plantilla.filter(x => x !== b && esMega(x.objeto)).forEach(x => { e.objetos[x.objeto] = (e.objetos[x.objeto] || 0) + 1; x.objeto = ''; });
    }
    if (b.objeto) e.objetos[b.objeto] = (e.objetos[b.objeto] || 0) + 1;
    b.objeto = k;
    if (k) e.objetos[k]--;
    return '';
  }

  /* A los clubes de la máquina les da la piedra su mejor criatura con mega. */
  function megaDeLaMaquina(e) {
    const con = e.plantilla.filter(b => megasDe(b).length);
    if (!con.length) return;
    const mejor = con.reduce((a, b) => b.media > a.media ? b : a);
    con.forEach(b => { if (b !== mejor && esMega(b.objeto)) b.objeto = ''; });
    if (!megaDe(mejor)) mejor.objeto = claveMega(mejor.especie, 0);
  }
  /* Las megapiedras se compran. A quien las recibió gratis en la versión 96 se le retira una de cada. */
  function cobrarMegapiedras(m) {
    if (m.megasDePago) return false;
    m.megasDePago = true;
    if (!m.megapiedras) return true;
    m.equipos.filter(e => e.humano).forEach(e => {
      const claves = new Set(Object.keys(e.objetos).filter(esMega).concat(e.plantilla.map(b => b.objeto).filter(esMega)));
      claves.forEach(k => {
        if (e.objetos[k]) { if (!--e.objetos[k]) delete e.objetos[k]; return; }
        const b = e.plantilla.find(x => x.objeto === k);
        if (b) b.objeto = '';
      });
    });
    return true;
  }

  /* Caramelos gastados cuando el límite se comía la media. Se reconocen por la estamina: solo ellos la suben de uno en uno. */
  function devolverCaramelos(m) {
    if (m.caramelos) return false;
    m.caramelos = true;
    m.equipos.filter(e => e.humano).forEach(e => e.plantilla.forEach(b => {
      const r = rango(b), n = ((b.mas || {}).est || 0) % 3;
      if (n && r && b.media >= r[1] && !b.dulces) endulzar(b, n);
    }));
    return true;
  }

  /* ---- Orbe Teracristal: uno por cuenta; quien lo lleva gana el tipo que elijas. ---- */
  const PRECIO_TERA = 25000;
  const quitarTera = e => { e.plantilla.concat(e.cantera || [], e.cofre || []).forEach(b => { delete b.tera; }); delete e.teraDe; };
  function darTera(e, id, tipo) {
    const b = e.plantilla.find(x => x.id === id);
    if (!e.teraOrbe) return 'No tienes el Orbe Teracristal.';
    if (!b || !TIPOS[tipo]) return 'No puedes dárselo.';
    quitarTera(e);
    b.tera = tipo; e.teraDe = id;
    return '';
  }
  /* Si el que lo llevaba se ha ido, el orbe vuelve a la bolsa. */
  const limpiarTera = m => m.equipos.forEach(e => e.plantilla.forEach(b => { if (b.tera && (!e.teraOrbe || e.teraDe !== b.id)) delete b.tera; }));

  /* ---- pujas a ciegas y cláusulas ---- */
  function pujar(m, e, id, cantidad) {
    const b = (e.mercado || []).find(x => x.id === id);
    cantidad = Math.floor(cantidad);
    if (!b) return 'Ya no está disponible.';
    const previa = m.pujas.find(p => p.equipo === e.id && p.id === id);
    if (!(cantidad > 0) || cantidad > e.dinero + (previa ? previa.cantidad : 0)) return 'No te llega el dinero.';
    if (previa) { e.dinero += previa.cantidad; m.pujas.splice(m.pujas.indexOf(previa), 1); }
    e.dinero -= cantidad;
    m.pujas.push({ equipo: e.id, id, cantidad });
    return '';
  }
  function resolverPujas(m, quienes) {
    const porBicho = {};
    const toca = p => !quienes || quienes.some(q => q.id === p.equipo);
    m.pujas.filter(toca).forEach(p => { (porBicho[p.id] = porBicho[p.id] || []).push(p); });
    Object.entries(porBicho).forEach(([id, ofertas]) => {
      const mercado = m.equipos[ofertas[0].equipo].mercado, i = mercado.findIndex(b => b.id === Number(id));
      if (i < 0) return;
      const b = mercado[i];
      const rival = Math.round(valor(b) * (0.75 + azar(m) * 0.45));
      ofertas.sort((x, y) => y.cantidad - x.cantidad);
      const gana = ofertas[0].cantidad >= rival && !sinSitio(m.equipos[ofertas[0].equipo]) ? ofertas[0] : null;
      ofertas.forEach(o => {
        const e = m.equipos[o.equipo];
        if (o === gana) {
          incorporar(e, b); anotarAlbum(e, b); apunte(m, e, 'Puja ganada: ' + b.nombre, -o.cantidad);
          carta(e, 'Mercado', 'Puja ganada', `${b.nombre} es tuyo por ${eur(o.cantidad)}.${(e.cofre || []).includes(b) ? ' La plantilla está llena: lo tienes en el cofre.' : ''}`);
        } else { e.dinero += o.cantidad; carta(e, 'Mercado', 'Puja perdida', `Otro club se llevó a ${b.nombre}. Recuperas ${eur(o.cantidad)}.`); }
      });
      if (gana) mercado.splice(i, 1);
    });
    m.pujas = m.pujas.filter(p => !toca(p));
  }
  const clausula = b => Math.round(valor(b) * 1.2);
  function pagarClausula(m, e, deId, id) {
    const rival = m.equipos[deId], i = rival.plantilla.findIndex(b => b.id === id);
    if (i < 0 || rival.humano) return 'No se puede.';
    const b = rival.plantilla[i];
    if (b.cedido) return 'Está cedido: su club no puede venderlo.';
    if (sinSitio(e)) return 'Plantilla y cofre llenos: vende a alguien.';
    if (e.dinero < clausula(b)) return 'No te llega el dinero.';
    if (e.clausulado === claveJornada(m)) return 'Solo una cláusula por jornada.';
    e.clausulado = claveJornada(m);
    delete b.pacto; delete b.hablado;
    e.dinero -= clausula(b);
    apunte(m, e, 'Cláusula: ' + b.nombre, -clausula(b));
    rival.plantilla.splice(i, 1);
    incorporar(e, b);
    anotarAlbum(e, b);
    rival.plantilla.push(crearBicho(m, b.puesto, b.media - 6));
    autoAlinear(rival);
    m.noticias.unshift(`${e.nombre} paga la cláusula de ${b.nombre} (${rival.nombre}).`);
    return '';
  }
  function asistentes(m) {
    const l = [];
    nacionales(m).forEach(e => e.plantilla.forEach(b => { if (b.asis) l.push({ b, e }); }));
    return l.sort((a, b) => b.b.asis - a.b.asis || a.b.id - b.b.id).slice(0, 10);
  }
  function goleadores(m) {
    const l = [];
    nacionales(m).forEach(e => e.plantilla.forEach(b => { if (b.goles) l.push({ b, e }); }));
    return l.sort((a, b) => b.b.goles - a.b.goles).slice(0, 10);
  }

  function clasificacion(m) {
    const t = m.equipos.map(e => ({ id: e.id, pj: 0, g: 0, emp: 0, p: 0, gf: 0, gc: 0, pts: 0 }));
    m.resultados.forEach(r => {
      [[r.local, 0], [r.visitante, 1]].forEach(([id, i]) => {
        const x = t[id], f = r.goles[i], c = r.goles[1 - i];
        x.pj++; x.gf += f; x.gc += c;
        if (f > c) { x.g++; x.pts += 3; } else if (f === c) { x.emp++; x.pts++; } else x.p++;
      });
    });
    return t.filter(x => !m.equipos[x.id].extranjero).sort((a, b) => b.pts - a.pts || (b.gf - b.gc) - (a.gf - a.gc) || b.gf - a.gf || a.id - b.id);
  }

  const partidoJugado = (m, id) => (m.jugados || []).find(r => r.local === id || r.visitante === id);

  /* Simula ya el partido de una cuenta. Contra otra cuenta hace falta que las dos lo hayan pedido; la máquina siempre está lista.
     Devuelve el partido, o null si hay que esperar. La jornada se anota cuando están jugados todos los de las cuentas. */
  function simularMio(m, id) {
    sortearCopas(m);
    if (!enTurno(m, id) || partidoJugado(m, id)) return null;
    m.equipos[id].listo = true;
    const { rival, casa } = rivalDe(m, id), q = m.equipos[rival];
    if (q.humano && !q.listo) return null;
    limpiarTera(m);
    if (!q.humano) { megaDeLaMaquina(q); autoAlinear(q); q.tactica = 'equilibrada'; }
    const r = simularPartido(m, m.equipos[casa ? id : rival], m.equipos[casa ? rival : id]);
    (m.jugados = m.jugados || []).push(r);
    asentar(m, r, cruces(m).findIndex(p => p.includes(id)));
    return r;
  }

  /* Guarda un partido jugado a mano. `goles` y `cronica` van por lado: 0 = el equipo `id`. */
  function registrarPartido(m, id, goles, cronica) {
    if (partidoJugado(m, id) || !enTurno(m, id)) return null;
    const { rival, casa } = rivalDe(m, id);
    const local = casa ? id : rival, visitante = casa ? rival : id;
    const r = { local, visitante, jugado: true, goles: casa ? goles.slice() : [goles[1], goles[0]],
      cronica: cronica.map(g => Object.assign({ minuto: g.minuto, equipo: g.lado ? rival : id, autor: g.autor, id: g.id }, g.asist === undefined ? {} : { asist: g.asist, nAsist: g.nAsist })) };
    cronica.forEach(g => {
      const b = m.equipos[g.lado ? rival : id].plantilla.find(x => x.id === g.id);
      if (b) b.goles++;
    });
    (m.jugados = m.jugados || []).push(r);
    m.equipos[id].listo = true;
    r.aMano = true;
    asentar(m, r, cruces(m).findIndex(p => p.includes(id)));
    return r;
  }

  const cruces = m => m.ronda ? m.ronda.cruces : m.calendario[m.jornada];
  const enTurno = (m, id) => cruces(m).some(p => p.includes(id));
  // Si el partido ya se jugó a mano (aunque lo jugara el rival), esa cuenta no tiene nada más que hacer.
  const todosListos = m => m.equipos.filter(e => e.humano).every(e => e.listo || !enTurno(m, e.id) || !!partidoJugado(m, e.id));
  const rivalDe = (m, id) => {
    const p = cruces(m).find(x => x.includes(id));
    if (!p) return { rival: null, casa: false };
    return { rival: p[0] === id ? p[1] : p[0], casa: p[0] === id };
  };

  /* ---- copas: clubes de fuera y de segunda, y sorteos ---- */
  const mejorMedia = m => Math.max(...nacionales(m).map(mediaOnce));
  /* Los de fuera son más fuertes cuanto más alta la competición; los de segunda, muy flojos. */
  const NIVEL_FUERA = { champions: [2, -8], europa: [-3, -12], conferencia: [-8, -18], segunda: [-18, -28] };
  function prepararClubes(m) {
    const clave = m.temporada + ':' + m.equipos.filter(e => e.humano).length;
    if (m.clubesDe === clave) return;
    m.clubesDe = clave;
    const mejor = mejorMedia(m);
    const poner = (nombre, comp, k, de) => {
      let e = m.equipos.find(x => x.extranjero && x.nombre === nombre);
      if (!e) { e = crearEquipo(m, nombre, 50); e.extranjero = true; m.equipos.push(e); }
      if (comp === 'segunda') e.segunda = true;
      const [alto, bajo] = NIVEL_FUERA[comp];
      ponerMedia(m, e, acotar(Math.round(mejor + alto + (bajo - alto) * k / Math.max(1, de - 1)), 1, 125), true);
      delete e.mediaPuesta;
      fijarRoles(e);
    };
    Object.keys(C.PLAZAS).forEach(comp => C.DE_FUERA[comp].forEach((nombre, k) => poner(nombre, comp, k, C.DE_FUERA[comp].length)));
    C.SEGUNDA.forEach((nombre, k) => poner(nombre, 'segunda', k, C.SEGUNDA.length));
  }
  const tablaPorFuerza = m => nacionales(m).map(e => [fuerza(e).media, e.id]).sort((a, b) => b[0] - a[0] || a[1] - b[1]).map(x => x[1]);
  const plazasEuropa = m => C.plazas(m, m.ultimaTabla || tablaPorFuerza(m));
  const plazasSupercopa = m => C.supercopa(m, m.ultimaTabla || tablaPorFuerza(m));
  const copaEmpezada = (m, c) => !!(c.partidos.length || (m.ronda && C.juega(m.ronda, c.id)) || (m.turnos || []).some(t => C.juega(t, c.id)));
  const europaEmpezada = m => m.copas.some(c => C.PLAZAS[c.id] && copaEmpezada(m, c));
  const supercopaEmpezada = m => m.copas.some(c => c.id === 'supercopa' && copaEmpezada(m, c));
  /* Cambiar quién ocupa una plaza; si ese equipo ya tenía otra, se intercambian. */
  function ponerPlaza(m, comp, i, equipo) {
    if (europaEmpezada(m)) return 'Europa ya ha empezado: se podrá cambiar la temporada que viene.';
    const actual = plazasEuropa(m), p = { temporada: m.temporada };
    Object.keys(C.PLAZAS).forEach(k => { p[k] = actual[k].slice(); });
    const sale = p[comp][i];
    Object.keys(C.PLAZAS).forEach(k => p[k].forEach((id, j) => { if (id === equipo) p[k][j] = sale; }));
    p[comp][i] = equipo;
    m.plazas = p;
    return '';
  }
  /* La primera temporada no hay clasificación ni copa anterior: la Supercopa la eliges tú. */
  function ponerSupercopa(m, i, equipo) {
    if (m.ultimaTabla) return 'Desde la segunda temporada se entra por clasificación y Copa del Rey.';
    if (supercopaEmpezada(m)) return 'La Supercopa ya ha empezado.';
    const ids = plazasSupercopa(m).slice(), j = ids.indexOf(equipo);
    if (j >= 0) ids[j] = ids[i];
    ids[i] = equipo;
    m.super = { temporada: m.temporada, ids };
    return '';
  }

  /* Los cuadros se sortean al empezar la temporada (o al sumarse una cuenta), mientras la copa no haya empezado. */
  function sortearCopas(m) {
    let hecho = false;
    C.nuevas().forEach(n => { if (!m.copas.some(c => c.id === n.id)) { m.copas.push(n); hecho = true; } });
    const base = 'v2:' + m.temporada + ':' + m.equipos.filter(e => e.humano).length;
    let tabla = null;
    m.copas.forEach(c => {
      const elegido = C.PLAZAS[c.id] ? m.plazas : c.id === 'supercopa' ? m.super : null;
      const clave = base + ':' + JSON.stringify(elegido || 0);
      if (c.sorteo === clave || c.campeon !== null || copaEmpezada(m, c)) return;
      // Sin liga jugada todavía, los cabezas de serie son los más fuertes.
      tabla = tabla || tablaPorFuerza(m);
      prepararClubes(m);
      C.sortear(m, c, tabla, () => azar(m));
      c.sorteo = clave;
      hecho = true;
    });
    return hecho;
  }

  /* ---- estadísticas de cada jugador ---- */
  /* Quién jugó y cuándo: los once de salida y los que entraron, con su minuto de entrada y de salida. */
  function participantes(e, r) {
    const l = once(e).map(x => ({ b: x.b, puesto: x.puesto, de: 0, a: 90 }));
    (r.cambios || []).filter(c => c.equipo === e.id).forEach(c => {
      const sale = l.find(x => x.b.id === c.sale), entra = e.plantilla.find(b => b.id === c.entra);
      if (!sale || !entra) return;
      sale.a = c.minuto;
      l.push({ b: entra, puesto: sale.puesto, de: c.minuto, a: 90 });
    });
    return l;
  }
  /* Quién dio el pase de cada gol. En los partidos a mano ya viene apuntado; en el resto se reparte entre los que
     estaban en el campo, sobre todo centrocampistas. No gasta el azar de la partida. */
  const PESO_PASE = { MED: 5, DEL: 3, DEF: 2, POR: 0.2 };
  function asistir(m, r) {
    r.cronica.forEach((g, k) => {
      const e = m.equipos[g.equipo];
      if (!g.id || !e) return;
      if (g.asist === undefined) {
        const otros = participantes(e, r).filter(x => x.b.id !== g.id && g.minuto >= x.de && g.minuto <= x.a);
        let h = (g.id * 7919 + g.minuto * 104729 + (r.local + 1) * 1299709 + (r.visitante + 1) * 15485863 + m.temporada * 31 + (m.reloj || 0) * 613 + k * 97) >>> 0;
        h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0;
        h = (h ^ (h >>> 13)) >>> 0;
        let n = h % 1000 / 1000 * otros.reduce((s, x) => s + PESO_PASE[x.puesto], 0);
        const x = h % 7 && otros.find(o => (n -= PESO_PASE[o.puesto]) < 0);     // uno de cada siete goles, sin asistencia
        g.asist = x ? x.b.id : 0; g.nAsist = x ? x.b.nombre : '';
      }
      const b = g.asist && e.plantilla.find(x => x.id === g.asist);
      if (b) b.asis = (b.asis || 0) + 1;
    });
  }
  /* Las asistencias de lo que ya se había jugado esta temporada: la liga y los goles de copa. */
  function ponerAsistenciasAtrasadas(m) {
    if (m.asistencias) return false;
    m.asistencias = true;
    m.resultados.forEach(r => asistir(m, r));
    (m.copas || []).forEach(c => Object.entries(c.goleadores || {}).forEach(([id, veces]) => {
      const e = m.equipos.find(q => q.plantilla.some(b => b.id === Number(id)));
      if (!e) return;
      for (let k = 0; k < veces; k++) asistir(m, { local: e.id, visitante: e.id, cronica: [{ equipo: e.id, id: Number(id), minuto: 7 + k * 13 % 83 }] });
    }));
    return true;
  }

  /* La nota de 0 a 10 sale de lo que ha pasado en el partido mientras estaba en el campo. */
  function anotarPartido(m, r, solo) {
    const notas = {};
    [r.local, r.visitante].forEach((id, i) => {
      if (solo !== undefined && id !== solo) return;
      const e = m.equipos[id], jugaron = participantes(e, r), dif = r.goles[i] - r.goles[1 - i];
      const nivel = jugaron.reduce((s, x) => s + x.b.media, 0) / (jugaron.length || 1);
      notas[id] = jugaron.map(({ b, puesto, de, a }) => {
        const s = b.est || (b.est = { pj: 0, goles: 0, nota: 0, cero: 0, ult: [] });
        const min = a - de, atras = puesto === 'POR' || puesto === 'DEF';
        const goles = r.cronica.filter(g => g.id === b.id).length;
        const asist = r.cronica.filter(g => g.asist === b.id).length;
        const encajados = r.cronica.filter(g => g.equipo !== id && g.minuto > de && g.minuto <= a).length;
        const inspiracion = ((b.id * 37 + ((m.reloj || 0) + 1) * 101) % 31 - 15) / 10;   // no gasta el azar de la partida
        const juego = Math.sign(dif) + acotar(dif, -3, 3) * 0.3 + (atras ? (encajados ? -0.6 * encajados : min >= 60 ? 1.5 : 0.5) : 0) + (b.media - nivel) / 12 + inspiracion;
        const nota = Math.round(acotar(5.5 + juego * (0.4 + 0.6 * min / 90) + goles * 1.7 + asist * 0.8, 0, 10) * 10) / 10;
        const cero = atras && !encajados && min >= 60 ? 1 : 0;
        s.pj++; s.goles += goles; s.nota += nota; s.cero += cero; s.enc = (s.enc || 0) + encajados;
        const t = deComp(b, r.copa || 'liga');
        t.pj++; t.goles += goles; t.asis += asist; t.nota += nota; t.cero += cero; t.enc += encajados;
        s.ult = [nota].concat(s.ult).slice(0, 5);
        return { nombre: b.nombre, nota, goles, asist, min };
      });
    });
    return notas;
  }
  /* Los partidos de liga jugados antes de que se apuntaran las notas. No se guardó quién jugó: se toma el once de ahora. */
  function ponerNotasAtrasadas(m) {
    if (m.notasAtrasadas) return false;
    m.notasAtrasadas = true;
    nacionales(m).forEach(e => {
      const jugados = m.resultados.filter(r => r.local === e.id || r.visitante === e.id);
      // Los más antiguos son los que faltan: los de después ya se apuntaron solos.
      const faltan = jugados.length - Math.max(0, ...e.plantilla.map(b => b.est ? b.est.pj : 0));
      jugados.slice(0, Math.max(0, faltan)).forEach(r => anotarPartido(m, r, e.id));
    });
    return true;
  }

  /* Lo de esta temporada y lo acumulado desde que se apunta. */
  const VACIA = () => ({ pj: 0, goles: 0, asis: 0, nota: 0, cero: 0, enc: 0, am: 0, ro: 0 });
  const deComp = (b, k) => (b.comp = b.comp || {})[k] || (b.comp[k] = VACIA());
  /* Lo de esta temporada en una competición ('todo' las junta). */
  function datosDe(b, k) {
    const s = !k || k === 'todo' ? Object.assign(VACIA(), b.est, { goles: b.goles || 0, asis: b.asis || 0 }) : Object.assign(VACIA(), (b.comp || {})[k]);
    return Object.assign(s, { nota: s.pj ? Math.round(s.nota / s.pj * 10) / 10 : null });
  }
  /* Los primeros de una competición en un dato, contando todos los clubes. */
  function lideres(m, k, dato, n) {
    const l = [];
    m.equipos.forEach(e => e.plantilla.forEach(b => { const v = datosDe(b, k)[dato]; if (v) l.push({ b, e, v }); }));
    return l.sort((x, y) => y.v - x.v || y.b.media - x.b.media || x.b.id - y.b.id).slice(0, n || 10);
  }
  /* Goles y asistencias por competición de lo jugado antes de apuntarlos aparte. */
  function ponerStatsAtrasadas(m) {
    if (m.statsComp) return false;
    m.statsComp = true;
    const quien = new Map();
    m.equipos.forEach(e => e.plantilla.forEach(b => quien.set(b.id, b)));
    m.resultados.forEach(r => r.cronica.forEach(g => {
      if (quien.has(g.id)) deComp(quien.get(g.id), 'liga').goles++;
      if (quien.has(g.asist)) deComp(quien.get(g.asist), 'liga').asis++;
    }));
    (m.copas || []).forEach(c => Object.entries(c.goleadores || {}).forEach(([id, n]) => { const b = quien.get(Number(id)); if (b) deComp(b, c.id).goles = n; }));
    return true;
  }

  function estadisticas(b) {
    const s = b.est || { pj: 0, goles: 0, nota: 0, cero: 0, ult: [] }, h = b.hist || { pj: 0, goles: 0, nota: 0 };
    const media = (suma, n) => n ? Math.round(suma / n * 10) / 10 : null;
    return { pj: s.pj, goles: b.goles, asis: b.asis || 0, cero: s.cero, nota: media(s.nota, s.pj), ult: s.ult,
      total: { pj: h.pj + s.pj, goles: h.goles + b.goles, asis: (h.asis || 0) + (b.asis || 0), nota: media(h.nota + s.nota, h.pj + s.pj) } };
  }

  /* Lo que le toca a una cuenta al jugar su partido de liga: pujas, cantera, mercado, peticiones y ofertas. */
  function ponerAlDia(m, e) {
    if (e.alDia === momento(m)) return false;
    e.alDia = momento(m);
    resolverPujas(m, [e]);
    jornadaFilial(m, e);
    e.mercado = mercadoNuevo(m);
    const antes = new Set((m.traspasos || []).concat(m.ofertas || []));
    pedirTraspasos(m, [e]);
    llegarOfertas(m, [e]);
    // El plazo cuenta desde que se cierra esta jornada.
    m.traspasos.concat(m.ofertas).forEach(x => { if (!antes.has(x)) x.desde = momento(m) + 1; });
    return true;
  }

  /* Todo lo que trae un partido para los dos clubes: notas, cansancio, lesiones, dinero y resumen. */
  function asentar(m, r, i) {
    const copa = m.ronda, dado = () => azar(m);
    let final = false;
    if (copa) {
      C.decidir(m, r, i, dado);
      const c = m.copas.find(x => x.id === r.copa);
      final = !r.liga && !c.directos && c.vivos.length === 2;
    }
    m.equipos.forEach(q => { if (q.humano && (q.id === r.local || q.id === r.visitante) && (!q.objetivo || q.objetivo.temporada !== m.temporada)) q.objetivo = { temporada: m.temporada, puesto: esperado(m, q) }; });
    asistir(m, r);
    const notas = new Map(Object.entries(anotarPartido(m, r)).map(([id, l]) => [Number(id), l]));    // antes de lesiones y cansancio
    if (!copa) m.resultados.push(r);
    [r.local, r.visitante].forEach((id, i) => {
        const e = m.equipos[id], dif = r.goles[i] - r.goles[1 - i];
        const titulares = new Set(e.titulares);
        // Parte del partido que ha jugado cada uno, contando los cambios.
        const ratos = new Map();
        (r.cambios || []).filter(c => c.equipo === id).forEach(c => { ratos.set(c.sale, c.minuto / 90); ratos.set(c.entra, 1 - c.minuto / 90); titulares.add(c.entra); });
        const animos = new Map(e.plantilla.map(b => [b.id, animoDe(e, b).delta]));
        e.plantilla.forEach(b => {
          const gasto = titulares.has(b.id) ? -18 * (ratos.has(b.id) ? ratos.get(b.id) : 1) * (objetoDe(b).gasto || 1) / (1 + (b.mas.est || 0) / 40) : 30;
          b.energia = Math.round(acotar(b.energia + gasto + 8 + e.estadio.instalaciones * 2, 0, 100));
          // El resultado, su situación y una ligera vuelta a la normalidad.
          b.moral = acotar(b.moral + (dif > 0 ? 6 : dif < 0 ? -6 : 0) + animos.get(b.id) + Math.round((60 - b.moral) * 0.08), 0, 100);
          if (titulares.has(b.id) && b.media - (b.forma || 0) < b.potencial && azar(m) < (b.edad < 24 ? 0.18 : 0.04) * (objetoDe(b).estudio || 1)) b.media++;
          ceñir(b);
          const ev = evolucionar(b);
          if (ev) { anotarAlbum(e, b); if (e.humano) carta(e, b.nombre, 'Evolución', ev); }
        });
        const formas = formaTrasPartido(m, e, dif, r.cronica.filter(g => g.equipo === e.id).map(g => g.id), (r.cambios || []).map(c => c.entra));
        if (!e.humano) { e.plantilla.forEach(b => { if (b.baja && --b.baja.n <= 0) delete b.baja; }); return; }
        H.trasPartido(m, e, dif, dado, valor);
        recomponer(e);                        // alguien puede haberse ido del club
        if (!copa) { pedirSubida(m, e); pedirRol(m, e); }
        const rival = m.equipos[i ? r.local : r.visitante];
        e.aficion = acotar(e.aficion + (dif > 0 ? 5 : dif < 0 ? -4 : 1), 0, 100);
        const taquilla = Math.round(taquillaDe(e, e.estadio.gradas, i === 0) * (r.aMano ? 1.3 : 1));
        const prima = Math.round((dif > 0 ? 500 : dif === 0 ? 250 : 100) * (1 + e.estadio.infraestructura * 0.3 + e.estadio.instalaciones * 0.15 + e.estadio.cesped * 0.1));
        const [marca, , paga] = patrocinador(e);
        const camisetas = camisetasDe(e, i === 0);
        const goles = r.goles[i] * 100, cero = r.goles[1 - i] ? 0 : 200, mantenimiento = i === 0 ? -20 * nivelEstadio(e) : 0;
        const nomina = e.plantilla.reduce((s, b) => s + sueldo(b), 0);
        const tele = copa ? 0 : reparto(m, e);
        const datos = copa && C.COPAS[r.copa], fase = copa && (copa.fases ? copa.fases[r.copa] : copa.fase);
        const gana = copa && (r.liga ? dif > 0 : r.pasa === e.id), titulo = final && r.pasa === e.id;
        const premio = !copa ? 0 : gana ? (titulo ? datos.titulo : datos.ronda) : r.liga && !dif ? Math.round(datos.ronda / 3) : 0;
        // En las copas no se pagan sueldos; se cobra por pasar de ronda.
        const movimientos = copa
          ? [['Taquilla', taquilla], ['Camisetas', camisetas], [datos.nombre + ': premio', premio]]
          : [['Taquilla', taquilla], ['Patrocinio', prima], ['Patrocinador ' + marca, paga], ['Camisetas', camisetas], ['Prima por goles', goles], ['Portería a cero', cero], ['Mantenimiento del estadio', mantenimiento], [tele < 0 ? 'Gastos del club' : 'Derechos de TV', tele], ['Sueldos', -nomina]];
        const clasico = !copa && rival.id === e.rival;
        if (clasico) {
          movimientos.push(['Taquilla extra del Clásico', taquilla]);
          e.aficion = acotar(e.aficion + (dif > 0 ? 8 : dif < 0 ? -6 : 0), 0, 100);
          H.avisar(e, dif > 0 ? 'clasicoGanado' : dif < 0 ? 'clasicoPerdido' : 'clasicoEmpate', { rival: rival.nombre });
        }
        // En las copas, la plantilla se lleva en primas casi todo lo ingresado: así los títulos no disparan la caja.
        if (copa) movimientos.push(['Primas a la plantilla', -Math.round(movimientos.reduce((s, x) => s + x[1], 0) * 0.8)]);
        movimientos.filter(x => x[1]).forEach(([c, n]) => apunte(m, e, c, n));
        const total = movimientos.reduce((s, x) => s + x[1], 0);
        e.dinero = Math.max(0, e.dinero + total);
        e.avisos = [`${r.goles[i]}-${r.goles[1 - i]} contra ${rival.nombre}. Balance del partido: ${total >= 0 ? '+' : ''}${eur(total)}.`];
        let regalo = '';
        if (dif > 0 && azar(m) < 0.35) {
          const k = elegir(m, DE_ESTADISTICA);
          e.medicinas[k] = (e.medicinas[k] || 0) + 1;
          regalo = MEDICINAS[k][0];
        }
        e.resumen = { dif, marcador: `${r.goles[i]} - ${r.goles[1 - i]}`, rival: rival.nombre, movimientos: movimientos.filter(x => x[1]), total, regalo, aMano: !!r.aMano, formas: formas.slice(0, 6), notas: notas.get(e.id),
          copa: copa ? `${datos.nombre} · ${fase}${r.penaltis ? ` (penaltis ${r.penaltis[i]}-${r.penaltis[1 - i]})` : ''}: ${r.liga ? (dif > 0 ? 'victoria' : dif < 0 ? 'derrota' : 'empate') : gana ? (titulo ? '¡CAMPEONES!' : 'pasáis de ronda') : 'eliminados'}` : '' };
        if (titulo) {
          e.copas = (e.copas || []).concat({ temporada: m.temporada, nombre: datos.nombre });
          e.aficion = acotar(e.aficion + 15, 0, 100);
          e.sobres += 2;
          H.avisar(e, 'campeon', { rival: datos.nombre });
        }
        redactar(m, e, rival, dif, r, i);
        if (!copa && (m.jornada + 1) % 3 === 0) { e.sobres++; e.avisos.push('Has ganado un sobre.'); }
        e.evento = null;
        if (azar(m) < 0.35) {
          const a = elegir(m, e.plantilla);
          const b = elegir(m, e.plantilla.filter(x => x !== a));
          e.evento = { tipo: entero(m, 0, EVENTOS.length - 1), ids: [a.id, b.id] };
        }
      });
    const eq = [m.equipos[r.local], m.equipos[r.visitante]];
    const relato = H.relato(m, r, eq, dado);  // también reparte lesiones y rojas, a la máquina igual que a ti
    (relato.tarjetas || []).forEach(t => {
      const b = eq[0].plantilla.concat(eq[1].plantilla).find(x => x.id === t.id);
      if (!b) return;
      const k = t.roja ? 'ro' : 'am';
      [b.est || (b.est = { pj: 0, goles: 0, nota: 0, cero: 0, ult: [] }), deComp(b, r.copa || 'liga')].forEach(s => { s[k] = (s[k] || 0) + 1; });
    });
    if (eq.some(x => x.humano)) r.relato = relato;
    else delete r.cambios;                   // para que la partida no engorde
    if (!copa) eq.filter(q => q.humano).forEach(q => ponerAlDia(m, q));
    r.asentado = true;
  }

  /* Partidos ya jugados que se quedaron sin anotar (de antes de anotarse al momento). */
  function asentarPendientes(m) {
    const pendientes = (m.jugados || []).filter(r => !r.asentado);
    pendientes.forEach(r => {
      delete r.onces;
      asentar(m, r, cruces(m).findIndex(p => p.includes(r.local)));
    });
    let puestos = 0;
    if (!m.ronda) (m.jugados || []).forEach(r => [r.local, r.visitante].forEach(id => { if (m.equipos[id].humano && ponerAlDia(m, m.equipos[id])) puestos++; }));
    return pendientes.length + puestos > 0;
  }

  function jugarJornada(m) {
    if (!todosListos(m)) return null;
    m.equipos.forEach(e => { if (e.humano && (!e.objetivo || e.objetivo.temporada !== m.temporada)) e.objetivo = { temporada: m.temporada, puesto: esperado(m, e) }; });
    sortearCopas(m);
    ponerAsistenciasAtrasadas(m);
    const copa = m.ronda;
    cobrarMegapiedras(m);
    m.equipos.filter(e => !e.humano).forEach(e => {
      megaDeLaMaquina(e);
      autoAlinear(e);
      e.tactica = 'equilibrada';
    });
    limpiarTera(m);
    const jugados = m.jugados || [];
    const partidos = cruces(m).map(([a, b]) =>
      jugados.find(r => r.local === a && r.visitante === b) || simularPartido(m, m.equipos[a], m.equipos[b]));
    m.jugados = [];
    m.reloj = (m.reloj || 0) + 1;
    const dado = () => azar(m);
    const notas = new Map();
    const emparejados = cruces(m);
    // Los de las cuentas ya están anotados; faltan los que juega la máquina entre sí.
    partidos.forEach((r, i) => { if (!r.asentado) asentar(m, r, i); delete r.asentado; });
    const campeones = copa ? C.avanzar(m, partidos, dado) : [];
    if (copa) m.copas.filter(c => C.juega(copa, c.id)).forEach(c => {
      c.goleadores = c.goleadores || {};
      partidos.filter(r => r.copa === c.id).forEach(r => r.cronica.forEach(g => { c.goleadores[g.id] = (c.goleadores[g.id] || 0) + 1; }));
      if (c.campeon !== null) c.once = onceDeCopa(m, c);
    });
    m.equipos.forEach(q => { if (!emparejados.some(p => p.includes(q.id))) delete q.resumen; });
    // Quien no juega este turno descansa.
    const juegan = new Set([].concat(...cruces(m)));
    m.equipos.forEach(e => { if (!juegan.has(e.id)) e.plantilla.forEach(b => {
      b.energia = Math.min(100, b.energia + 38 + (e.estadio ? e.estadio.instalaciones * 2 : 0));
      if (b.baja && b.baja.motivo === 'lesión' && --b.baja.n <= 0) delete b.baja;       // las sanciones se cumplen jugando
    }); });
    m.equipos.forEach(e => { e.listo = false; });
    if (copa) {
      campeones.forEach(x => m.noticias.unshift(`¡${m.equipos[x.equipo].nombre} gana la ${C.COPAS[x.id].nombre}!`));
    } else {
      m.equipos.filter(q => q.humano).forEach(q => ponerAlDia(m, q));    // quien no lo tuviera ya
      m.jornada++;
      delete m.mercado;
      pedirTraspasos(m, []);
      llegarOfertas(m, []);
      m.turnos = C.programar(m);
    }
    // Si quedan copas a medias al acabar la liga (partidas empezadas), se juegan antes de cerrar la temporada.
    if (copa && !m.turnos.length && m.jornada >= m.calendario.length) m.turnos = C.programar(m);
    m.ronda = m.turnos.shift() || null;
    if (m.ronda) {                                        // avisos antes de una ronda grande
      m.ronda.cruces.forEach((p, i) => p.forEach(id => {
        const e = m.equipos[id], comp = C.compDe(m.ronda, i), fase = m.ronda.fases ? m.ronda.fases[comp] : m.ronda.fase;
        if (e.humano && fase === 'Final') H.avisar(e, 'final', { rival: C.COPAS[comp].nombre });
        else if (e.humano && comp === 'champions' && fase === 'Jornada 1') H.avisar(e, 'debutCampeones');
      }));
    } else if (m.jornada >= m.calendario.length) finTemporada(m);
    else m.equipos.filter(e => e.humano && e.rival !== null && e.rival !== undefined).forEach(e => {
      if (rivalDe(m, e.id).rival === e.rival) H.avisar(e, 'clasico', { rival: m.equipos[e.rival].nombre });
    });
    return partidos;
  }

  /* Premios individuales de la temporada. */
  /* Once ideal en 4-3-3: en cada puesto, los de mejor nota; si faltan, los mejores que queden. */
  function onceIdeal(candidatos) {
    const orden = candidatos.slice().sort((x, y) => y.puntos - x.puntos || y.goles - x.goles), usados = new Set();
    const coger = puesto => { const x = orden.find(c => !usados.has(c.b.id) && (!puesto || c.b.puesto === puesto)); if (x) usados.add(x.b.id); return x; };
    const sitios = FORMACIONES['4-3-3'], elegidos = sitios.map(h => coger(h.puesto));
    return sitios.map((h, i) => [h, elegidos[i] || coger()]).filter(([, x]) => x).map(([h, x]) => ({
      id: x.b.id, nombre: x.b.nombre, equipo: x.e.id, especie: x.b.especie, variocolor: x.b.variocolor, media: x.b.media, goles: x.goles, puesto: h.et, x: h.x, y: h.y }));
  }

  /* El de una copa: goles en el torneo, media y lo lejos que llegó su equipo. */
  function onceDeCopa(m, c) {
    const ids = [...new Set([].concat(...c.partidos.map(p => [p.local, p.visitante])))];
    const rondas = id => c.partidos.filter(p => p.local === id || p.visitante === id).length + (c.campeon === id ? 1 : 0);
    return onceIdeal([].concat(...ids.map(id => {
      const eq = m.equipos[id];
      return once(eq).map(({ b }) => { const goles = (c.goleadores || {})[b.id] || 0; return { b, e: eq, goles, puntos: goles * 4 + b.media + rondas(id) * 4 }; });
    })));
  }

  function gala(m) {
    const todos = [];
    nacionales(m).forEach(e => e.plantilla.forEach(b => todos.push({ b, e })));
    const bota = todos.slice().sort((x, y) => y.b.goles - x.b.goles)[0];
    // Balón de Oro: cuentan los goles, la media y dónde acaba el equipo. Se nominan cinco.
    const puestos = clasificacion(m).map(f => f.id);
    const puntos = x => Math.round(x.b.goles * 2 + x.b.media + Math.max(0, 10 - puestos.indexOf(x.e.id)));
    const nominados = todos.slice().sort((x, y) => puntos(y) - puntos(x) || y.b.goles - x.b.goles).slice(0, 5);
    const balon = nominados[0];
    const ideal = onceIdeal(todos.map(x => ({ b: x.b, e: x.e, goles: x.b.goles, puntos: puntos(x) })));
    [['Balón de Oro', balon], ['Bota de Oro', bota]].forEach(([premio, x]) => {
      m.noticias.unshift(`${premio}: ${x.b.nombre} (${x.e.nombre}).`);
      if (!x.e.humano) return;
      x.e.dinero += 1000;
      x.b.moral = 100;
      apunte(m, x.e, premio, 1000);
      carta(x.e, x.b.nombre, premio, `¡Me han dado el ${premio}! La gala ha sido increíble. El club se lleva €1,0M.`);
    });
    m.premios = [{ temporada: m.temporada, once: ideal, balon: balon.b.nombre,
      nominados: nominados.map(x => ({ nombre: x.b.nombre, equipo: x.e.id, especie: x.b.especie, variocolor: x.b.variocolor, media: x.b.media, goles: x.b.goles, puntos: puntos(x) })), bota: bota.b.nombre, goles: bota.b.goles }].concat(m.premios || []);
  }

  /* Lo que se comenta después de cada partido. */
  function redactar(m, e, rival, dif, r, lado) {
    const marcador = `${r.goles[lado]}-${r.goles[1 - lado]}`;
    const frases = dif > 0
      ? ['¡Qué partidazo! Así sí.', `El ${rival.nombre} no ha olido el balón.`, 'Ya estoy sacando el abono del año que viene.', 'Este míster me gusta.']
      : dif < 0 ? ['Fichad un portero, por favor.', 'Míster, ¿tú has visto el partido?', 'Yo ya no vuelvo… hasta el domingo.', `Perder contra ${rival.nombre} duele.`]
        : ['Un punto es un punto.', 'Me he dormido en el descanso.', 'Faltó pegada.'];
    const autores = ['@grada_sur', '@la_peña_del_bombo', '@abuela_ultra', '@tactico_de_sofá', '@odio_todo', '@canterano07'];
    const tema = '#' + e.nombre.replace(/[^A-Za-zÀ-ÿ0-9]/g, '') + (dif > 0 ? 'Imparable' : dif < 0 ? 'Despierta' : 'SumaYSigue');
    const nuevos = [0, 1, 2].map(() => {
      const likes = entero(m, 3, 300) + (dif > 0 ? 150 : 0);
      return { autor: elegir(m, autores), texto: `${marcador}. ${elegir(m, frases)} ${tema}`, likes, rt: Math.round(likes / entero(m, 4, 9)), resp: entero(m, 0, 40) };
    });
    e.likes = (e.likes || 0) + nuevos.reduce((s, x) => s + x.likes, 0);
    e.tema = tema;
    e.redes = nuevos.concat(e.redes).slice(0, 24);
    const goleador = r.cronica.find(g => g.equipo === e.id);
    const b = elegir(m, e.plantilla);
    const suplente = !e.titulares.includes(b.id);
    carta(e, b.nombre, suplente ? 'Quiero jugar' : dif > 0 ? '¡Vamos!' : 'Sobre el partido',
      suplente ? 'Llevo demasiado en el banquillo. Dame minutos.' : dif > 0 ? `El vestuario está feliz${goleador ? `, y ${goleador.autor} no para de contar su gol` : ''}.` : 'Tenemos que entrenar más. Cuenta conmigo.');
    m.noticias.unshift(`${m.equipos[r.local].nombre} ${r.goles[0]}-${r.goles[1]} ${m.equipos[r.visitante].nombre}`);
    m.noticias.length = Math.min(m.noticias.length, 40);
  }

  /* El objetivo de la temporada se fija antes de la primera jornada; cumplirlo tiene premio. */
  const objetivoDe = (m, e) => e.objetivo && e.objetivo.temporada === m.temporada ? e.objetivo.puesto : esperado(m, e);
  const PREMIOS = [40000, 28000, 20000, 15000, 12000, 10000, 8000, 6000, 5000, 4000, 3000, 2500, 2000, 1500];
  const premioObjetivo = (m, puesto) => PREMIOS[puesto - 1] || 1000;

  function finTemporada(m) {
    const tabla = clasificacion(m);
    gala(m);
    devolverCesiones(m, true);
    m.ultimaTabla = tabla.map(f => f.id);
    const campeon = m.equipos[tabla[0].id];
    campeon.titulos++;
    m.historial.push({ temporada: m.temporada, campeon: campeon.nombre });
    const previsto = new Map(tabla.map(f => [f.id, objetivoDe(m, m.equipos[f.id])]));
    tabla.forEach((fila, puesto) => {
      const e = m.equipos[fila.id];
      const cumple = puesto + 1 <= previsto.get(fila.id);
      const premio = premioObjetivo(m, puesto + 1);
      if (e.humano) {
        e.dinero += premio;
        if (premio) apunte(m, e, 'Premios de fin de temporada', premio);
        e.avisos.push(`Fin de temporada: ${puesto + 1}º puesto. ${cumple ? '¡Objetivo cumplido!' : `El objetivo era el ${previsto.get(fila.id)}º.`} Premio: ${eur(premio)}. Campeón: ${campeon.nombre}.`);
      }
      e.plantilla.forEach((b, i) => {
        const titular = e.titulares.includes(b.id);
        b.edad++;
        if (b.est) { const h = b.hist || { pj: 0, goles: 0, nota: 0 }; b.hist = { pj: h.pj + b.est.pj, goles: h.goles + b.goles, asis: (h.asis || 0) + (b.asis || 0), nota: h.nota + b.est.nota }; delete b.est; }
        delete b.comp;
        b.asis = 0;
        cambiarForma(b, -(b.forma || 0));
        b.goles = 0;
        b.energia = 100;
        cumplirAnos(m, b, titular);
        if (b.edad > 36) e.plantilla[i] = crearBicho(m, b.puesto, 50);
        else evolucionar(b);
      });
      recomponer(e);
      if (e.humano) renovarCantera(m, e); else e.cantera = [];
    });
    m.equipos.filter(e => e.extranjero).forEach(e => { e.plantilla.forEach(b => { b.energia = 100; b.goles = 0; b.asis = 0; }); });
    const final = m.copas.find(c => c.id === 'rey').partidos.find(p => p.fase === 'Final');
    m.ultimaRey = final ? [final.local, final.visitante] : [];
    m.copas = C.nuevas();
    m.temporada++;
    m.jornada = 0;
    m.resultados = [];
    if (nacionales(m).length < CLUBES.length) ampliarLiga(m);
  }

  const api = { TIPOS, PUESTOS, FORMACIONES, huecos, vecinos, quimica, nivelQuimica, extraQuimica, seEntienden, cambiarFormacion, atributos, crearEspecial, hacerGrande, renombrarClub, autoAlinear, simularPartido, METAS, metaLikes, cobrarMeta, cambiarForma, entrenarLinea, alCofre, delCofre, canjear, CODIGOS, MAX_COFRE, claveJornada, abrirSobre, sobreGratis, decidirCarta, triturado, migrar, TACTICAS, EVENTOS, MAX_PERFILES, nacionales, empezarLiga20, MAX_PLANTILLA, nuevoMundo, crearPerfil, borrarPerfil,
    autoAlinear, ponerTitular, once, fuerza, valor, sueldo, fichar, vender, entrenar, simularEntrenos, enVenta, evolucionar, crearBicho,
    aplicarAjuste, usarPrisma, anadirPropia, ficharPropias, soloPropias, tiposDe, ponerMedia, rango, PAPELES, EGOS, egoDe, exigencia, ganasDeRol, negociarRol, puedeHablarRol, pedirRol, olvidarRolesAMano, papelDe, papelNatural, darPapel, animoDe, ponerNotasAtrasadas, ponerAsistenciasAtrasadas, simularMio, asentarPendientes, datosDe, lideres, ponerStatsAtrasadas, cobrarMegapiedras, devolverCaramelos, darTera, quitarTera, PRECIO_TERA, datoObjeto, nombreMega, claveMega, esMega, todasLasMegas, PRECIO_MEGAPIEDRA, asistentes, sortearCopas, plazasEuropa, ponerPlaza, europaEmpezada, plazasSupercopa, ponerSupercopa, supercopaEmpezada, estadisticas, banquillo, paraPuesto, ajustarRivales, umbrales, moverReserva, reiniciarTodo, mediaPedida, probabilidadesSobre, llegarOfertas, responderOferta, PLAZO_OFERTA, pedirTraspasos, abrirTraspaso, responderTraspaso, ficharTraspaso, quiereIrse, pedirCesion, prestar, devolverCesiones, prestadosDe, cedible, cuotaCesion, cuotaPrestamo, sueldoNormal, negociar, responderSubida, pedirSubida, puedeHablar, ganasDeAceptar, esComodin, eur, venta, compra, empezarCon, objetivoDe, premioObjetivo, castigo, rolDe, fijarRoles, mediaEn, cumplirAnos, esperado, reparto, hayMegas, megaDe, megasDe, renombrar, AREAS, NIVEL_MAX, MEDICINAS, OBJETOS, objetoDe, PRECIO_PIEDRA, PRECIO_SOBRE, nivelEstadio, fase, aforo, patrocinador, costeArea, mejorarEstadio,
    comprar, usarMedicina, usarPiedra, equipar, pujar, clausula, pagarClausula, subirJuvenil, bajarACantera, cofreACantera, echarDeCantera, MAX_CANTERA, goleadores, claveJornada, clasificacion,
    todosListos, enTurno, rivalDe, partidoJugado, registrarPartido, jugarJornada, resolverEvento, textoEvento };
  if (typeof module !== 'undefined') module.exports = api; else root.Motor = api;
})(this);
